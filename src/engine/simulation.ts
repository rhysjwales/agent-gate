import { GAME_DATA } from '../data/game-data';
import { CAMBRIAN_WATER_REQUESTS } from '../data/missions-cambrian-water';
import { ActionType, CompanyPackId, ControlId, FocusAreaId, PolicyDomainId } from '../data/types';
import { EndingId, GameEngine, MetersState } from './state';

export type SimulationStrategy =
  | 'best'
  | 'best-with-lead-setup'
  | 'always-allow'
  | 'always-deny'
  | 'mixed-cautious'
  | 'mixed-recovery'
  | 'seeded-random';

export interface SimulationResult {
  strategy: SimulationStrategy;
  companyId: CompanyPackId;
  endingId: EndingId;
  score: number;
  meters: MetersState;
  breachOccurred: boolean;
  carryOverFlags: string[];
  budgetRemaining: number;
  controlsBought: ControlId[];
  decisionsCount: number;
  boardMeetingsCount: number;
  weeksCompleted: number;
}

// Deterministic linear congruential generator (no Math.random dependency)
function createSeededRng(seed: number) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function runCampaignSimulation(
  strategy: SimulationStrategy,
  options: {
    companyId?: CompanyPackId;
    seed?: number;
    policies?: Partial<Record<PolicyDomainId, string>>;
    controls?: ControlId[];
    focusArea?: FocusAreaId;
  } = {}
): SimulationResult {
  const companyId = options.companyId || 'severn-valley-logistics';
  const rng = createSeededRng(options.seed ?? 202701);
  const engine = new GameEngine();
  engine.startCampaign(companyId);

  // Optional proactive lead setup across Weeks 1 to 5
  if (strategy === 'best-with-lead-setup') {
    engine.setPolicy('agent-onboarding', 'agent-least-privilege');
    engine.setPolicy('external-tickets', 'ticket-untrusted-verify');
    engine.setPolicy('helpdesk-resets', 'helpdesk-callback-file');
    engine.setPolicy('admin-elevation', 'admin-jit-approved');
    engine.setPolicy('oauth-governance', 'oauth-admin-review');
    engine.setPolicy('access-reviews', 'review-clean-conflicts');
    engine.setPolicy('jml-lifecycle', 'jml-hr-linked');
    engine.setPolicy('mfa-fatigue', 'mfa-number-match');
    engine.setPolicy('passkey-rollout', 'passkey-phased-fallback');
    engine.setPolicy('supplier-access', 'supplier-timed-scoped');
    engine.setPolicy('secret-hygiene', 'secret-managed-identity');
    engine.setPolicy('company-access-baseline', 'baseline-balanced-zero-trust');
    engine.buyControl('agent-permission-guardrails');
    const week1Focuses: FocusAreaId[] = ['agent-scopes', 'helpdesk-checks', 'ticket-triage'];
    engine.state.team.forEach((member, idx) => {
      engine.assignTeamFocus(member.id, week1Focuses[idx % week1Focuses.length]);
    });
  } else {
    if (options.policies) {
      for (const [domain, choice] of Object.entries(options.policies)) {
        if (choice) engine.setPolicy(domain as PolicyDomainId, choice);
      }
    }
    if (options.controls) {
      for (const ctrl of options.controls) {
        engine.buyControl(ctrl);
      }
    }
    if (options.focusArea) {
      const member = engine.getPrimaryTeamMember();
      if (member) engine.assignTeamFocus(member.id, options.focusArea);
    }
  }

  let guard = 0;
  let requestCounter = 0;
  while (
    engine.state.screen !== 'report' &&
    engine.state.screen !== 'breach' &&
    guard < 500
  ) {
    guard++;

    if (engine.state.screen === 'board-meeting') {
      if (strategy === 'best-with-lead-setup') {
        const shopOrder: ControlId[] = [
          'pim',
          'access-review-automation',
          'passkeys-admins',
          'identity-threat-detection',
          'helpdesk-verification',
          'secrets-scanning',
        ];
        for (const ctrl of shopOrder) {
          if (!engine.hasControl(ctrl)) {
            engine.buyControl(ctrl);
          }
        }
      }
      engine.next();
    } else if (
      engine.state.screen === 'command-centre' ||
      engine.state.screen === 'briefing' ||
      engine.state.screen === 'summary'
    ) {
      engine.next();
    } else if (engine.state.screen === 'desk') {
      const req = engine.getCurrentRequest();
      if (!req) break;
      requestCounter++;

      if (strategy !== 'always-allow') {
        engine.checkEvidence('token');
      }

      let action: ActionType;
      if (strategy === 'best' || strategy === 'best-with-lead-setup') {
        action = req.options.find((o) => o.grade === 'best')!.action;
      } else if (strategy === 'always-allow') {
        action = 'allow';
      } else if (strategy === 'always-deny') {
        action = 'deny';
      } else if (strategy === 'mixed-cautious') {
        // Pick overly strict 'poor' calls on a handful of cases and 'good' on a few others -> Holding the Line
        const poorOpt = req.options.find((o) => o.grade === 'poor');
        const goodOpt = req.options.find((o) => o.grade === 'good');
        const bestOpt = req.options.find((o) => o.grade === 'best')!;
        if (requestCounter % 10 === 0 && poorOpt) {
          action = poorOpt.action;
        } else if (requestCounter % 6 === 0 && goodOpt) {
          action = goodOpt.action;
        } else {
          action = bestOpt.action;
        }
      } else if (strategy === 'mixed-recovery') {
        // Poor calls in Mission 1 (triggering wide-agent-scopes) and req-m4-1 (standing-admin), then best recovery
        if (req.missionId === 1 || req.id === 'req-m4-1') {
          action = 'allow';
        } else {
          action = req.options.find((o) => o.grade === 'best')!.action;
        }
      } else {
        const idx = Math.floor(rng() * req.options.length);
        action = req.options[idx].action;
      }

      engine.makeDecision(action);
    } else if (engine.state.screen === 'feedback') {
      const req = engine.getCurrentRequest();
      const last = engine.state.lastDecision;
      if (!req || !last) break;
      if (!last.reasonPicked) {
        const opt = req.options.find((o) => o.action === last.action)!;
        const reasonIdx =
          strategy === 'always-allow'
            ? (opt.correctReasonIndex + 1) % opt.reasonOptions.length
            : opt.correctReasonIndex;
        engine.pickReason(reasonIdx);
      } else {
        engine.next();
      }
    }
  }

  return {
    strategy,
    companyId,
    endingId: engine.getEnding().id,
    score: engine.state.score,
    meters: { ...engine.state.meters },
    breachOccurred: engine.state.breachOccurred,
    carryOverFlags: [...engine.state.carryOverFlags],
    budgetRemaining: engine.state.budgetCredits,
    controlsBought: [...engine.state.ownedControls],
    decisionsCount: engine.state.decisions.length,
    boardMeetingsCount: engine.state.boardMeetings.length,
    weeksCompleted: engine.state.currentWeek,
  };
}

export function runSeededBatchSimulation(
  runs: number,
  companyId: CompanyPackId = 'severn-valley-logistics'
): Record<EndingId, number> {
  const tally: Record<EndingId, number> = {
    'trusted-lead': 0,
    'holding-the-line': 0,
    'locked-down': 0,
    'too-open': 0,
    breach: 0,
  };

  for (let i = 0; i < runs; i++) {
    const res = runCampaignSimulation('seeded-random', {
      companyId,
      seed: 1000 + i * 37,
    });
    tally[res.endingId]++;
  }

  return tally;
}

export function validateMissionRequests() {
  return [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS].every((r) =>
    r.options.some((o) => o.grade === 'best')
  );
}
