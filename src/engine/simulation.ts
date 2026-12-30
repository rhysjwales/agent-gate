import { GAME_DATA } from '../data/game-data';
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

  // Optional Week 1 lead planning setup
  if (strategy === 'best-with-lead-setup') {
    engine.setPolicy('agent-onboarding', 'agent-least-privilege');
    engine.setPolicy('external-tickets', 'ticket-untrusted-verify');
    engine.setPolicy('helpdesk-resets', 'helpdesk-callback-file');
    engine.buyControl('agent-permission-guardrails');
    const member = engine.getPrimaryTeamMember();
    if (member) engine.assignTeamFocus(member.id, 'agent-scopes');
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
  while (
    engine.state.screen !== 'report' &&
    engine.state.screen !== 'breach' &&
    guard < 160
  ) {
    guard++;

    if (
      engine.state.screen === 'command-centre' ||
      engine.state.screen === 'briefing' ||
      engine.state.screen === 'summary' ||
      engine.state.screen === 'board-meeting'
    ) {
      engine.next();
    } else if (engine.state.screen === 'desk') {
      const req = engine.getCurrentRequest();
      if (!req) break;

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
        const cautiousMap: Record<string, ActionType> = {
          'req-1-1': 'deny',
          'req-1-2': 'time-limited',
          'req-1-3': 'deny',
          'req-2-1': 'time-limited',
          'req-2-2': 'deny',
          'req-2-3': 'deny',
          'req-4-1': 'narrow',
          'req-4-2': 'narrow',
          'req-4-3': 'time-limited',
        };
        action = cautiousMap[req.id] || 'narrow';
      } else if (strategy === 'mixed-recovery') {
        // Poor calls in Mission 1 (triggering carry-over), then strong recovery in Missions 2 and 4
        if (req.missionId === 1) {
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
  return GAME_DATA.requests.every((r) => r.options.some((o) => o.grade === 'best'));
}
