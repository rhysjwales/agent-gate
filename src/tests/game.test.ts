import { describe, it, expect } from 'vitest';
import {
  GameEngine,
  RECRUITER_MISSION,
  createInitialState,
  evaluateBoardMeeting,
  evaluateEnding,
  formatBreachEventText,
  formatCredits,
  formatReadableRequestLabel,
  formatRequestLabel,
  formatTokenActingFor,
  formatTokenDate,
  formatTokenSubject,
  getEarnedSkills,
  getOptionLabel,
} from '../engine/state';
import { runCampaignSimulation, runSeededBatchSimulation } from '../engine/simulation';
import { GAME_DATA, EVIDENCE_DATA } from '../data/game-data';
import { COMPANY_PACKS, FOCUS_AREAS, getCampaignMapForCompany, getCompanyPack } from '../data/companies';
import { CONTROLS_CATALOGUE } from '../data/controls';
import { POLICY_DECISION_AREAS } from '../data/policies';
import { ActionType } from '../data/types';

function playFullCampaign(
  engine: GameEngine,
  pickAction: (reqId: string) => ActionType,
  checkEvidence = true,
  pickCorrectReason = true
) {
  engine.startCampaign('severn-valley-logistics');

  let guard = 0;
  while (
    engine.state.screen !== 'report' &&
    engine.state.screen !== 'breach' &&
    guard < 400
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
      if (checkEvidence) {
        engine.checkEvidence('token');
      }
      const action = pickAction(req.id);
      engine.makeDecision(action);
    } else if (engine.state.screen === 'feedback') {
      const req = engine.getCurrentRequest();
      const last = engine.state.lastDecision;
      if (!req || !last) break;
      if (!last.reasonPicked) {
        const opt = req.options.find((o) => o.action === last.action)!;
        const reasonIdx = pickCorrectReason
          ? opt.correctReasonIndex
          : (opt.correctReasonIndex + 1) % opt.reasonOptions.length;
        engine.pickReason(reasonIdx);
      } else {
        engine.next();
      }
    }
  }
}

describe('Agent Gate Game Engine (Core)', () => {
  it('initialises with default state for Severn Valley Logistics', () => {
    const state = createInitialState();
    expect(state.screen).toBe('title');
    expect(state.mode).toBe('campaign');
    expect(state.companyId).toBe('severn-valley-logistics');
    expect(state.budgetCredits).toBe(4);
    expect(state.meters.risk).toBe(20);
    expect(state.meters.friction).toBe(10);
    expect(state.meters.trust).toBe(50);
    expect(state.score).toBe(0);
  });

  it('starts campaign in the Command Centre and launches mission briefing', () => {
    const engine = new GameEngine();
    engine.startCampaign();
    expect(engine.state.screen).toBe('command-centre');
    expect(engine.state.currentMissionId).toBe(GAME_DATA.missions[0].id);

    engine.next();
    expect(engine.state.screen).toBe('briefing');
  });

  it('starts recruiter mode directly on the desk using Severn Valley Logistics', () => {
    const engine = new GameEngine();
    engine.startRecruiterMode();
    expect(engine.state.screen).toBe('desk');
    expect(engine.state.mode).toBe('recruiter');
    expect(engine.state.companyId).toBe('severn-valley-logistics');
    expect(engine.getCurrentMission()?.id).toBe(-1);
  });

  it('clamps meters between 0 and 100', () => {
    const engine = new GameEngine();
    engine.updateMeters({ risk: 200, friction: -100, trust: 999 });
    expect(engine.state.meters.risk).toBe(100);
    expect(engine.state.meters.friction).toBe(0);
    expect(engine.state.meters.trust).toBe(100);
  });

  it('records a breach outcome when risk reaches 100', () => {
    const engine = new GameEngine();
    engine.updateMeters({ risk: 80, friction: 0, trust: 0 });
    expect(engine.state.meters.risk).toBe(100);
    expect(engine.state.breachOccurred).toBe(true);
    expect(engine.getEnding().id).toBe('breach');
    expect(engine.getEnding().title).toBe('Breach');
  });

  it('awards up to 100 points per request (60 decision + 20 reason + 20 evidence)', () => {
    const engine = new GameEngine();
    engine.startCampaign();
    engine.next(); // briefing
    engine.next(); // desk

    const request = engine.getCurrentRequest()!;
    const bestOpt = request.options.find((o) => o.grade === 'best')!;

    engine.checkEvidence('token');
    engine.makeDecision(bestOpt.action);
    expect(engine.state.screen).toBe('feedback');
    expect(engine.state.lastDecision?.actionLabel).toBe(getOptionLabel(bestOpt));

    engine.pickReason(bestOpt.correctReasonIndex);
    expect(engine.state.lastDecision?.points).toBe(100);
    expect(engine.state.score).toBe(100);
  });

  it('ends on Trusted Lead when playing the best choice for all 40 requests across all 5 weeks', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, (reqId) => {
      const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
      return req.options.find((o) => o.grade === 'best')!.action;
    });

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(40);
    expect(engine.state.completedMissionIds).toHaveLength(8);
    expect(engine.state.boardMeetings).toHaveLength(4);
    expect(engine.state.boardMeetings.map((b) => b.week)).toEqual([1, 2, 3, 4]);
    expect(engine.state.currentWeek).toBe(5);
    expect(engine.state.score).toBe(4000);
    expect(engine.getMaxPossibleScore()).toBe(4000);
    expect(engine.state.meters.risk).toBeLessThanOrEqual(40);
    expect(engine.state.meters.friction).toBeLessThanOrEqual(45);
    expect(engine.state.meters.trust).toBeGreaterThanOrEqual(60);

    const ending = engine.getEnding();
    expect(ending.id).toBe('trusted-lead');
    expect(ending.title).toBe('Trusted Lead');

    const stats = engine.getReportStats();
    expect(stats.evidenceRate).toBe(100);
    expect(stats.unreliableTotal).toBe(6);
    expect(stats.sentryCaughtCount).toBe(6);
    expect(engine.getEarnedSkills().length).toBeGreaterThanOrEqual(8);
  });

  it('plays through all eight missions on allow-everything and ends on Breach', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, () => 'allow');

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(40);
    expect(new Set(engine.state.decisions.map((d) => d.missionId))).toEqual(
      new Set([1, 2, 4, 14, 6, 7, 9, 12])
    );
    expect(engine.state.meters.risk).toBe(100);
    expect(engine.state.breachOccurred).toBe(true);
    expect(engine.getEnding().id).toBe('breach');
  });

  it('ends on Locked Down when denying every request in the campaign', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, () => 'deny');

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(40);
    expect(engine.state.meters.friction).toBeGreaterThanOrEqual(65);
    expect(engine.getEnding().id).toBe('locked-down');
  });

  it('gives Holding the Line on a mixed run instead of Locked Down', () => {
    const svl = getCompanyPack('severn-valley-logistics');
    const directMixed = evaluateEnding({ risk: 18, friction: 53, trust: 58 }, false, svl);
    expect(directMixed.id).toBe('holding-the-line');
    expect(directMixed.title).toBe('Holding the Line');
    expect(directMixed.description).not.toContain('heavy blocks');

    const mixedRes = runCampaignSimulation('mixed-cautious');
    expect(mixedRes.decisionsCount).toBe(40);
    expect(mixedRes.breachOccurred).toBe(false);
    expect(mixedRes.meters.friction).toBeGreaterThan(45);
    expect(mixedRes.meters.friction).toBeLessThan(65);
    expect(mixedRes.endingId).toBe('holding-the-line');
  });

  it('evaluates Too Open ending when risk is high without breaching', () => {
    const ending = evaluateEnding({ risk: 65, friction: 15, trust: 40 }, false);
    expect(ending.id).toBe('too-open');
    expect(ending.title).toBe('Too Open');
  });

  it('varies best button positions across all 40 requests and recruiter mode with zero adjacent repeats', () => {
    expect(GAME_DATA.requests).toHaveLength(40);
    const bestIndices = GAME_DATA.requests.map((req) =>
      req.options.findIndex((o) => o.grade === 'best')
    );

    expect(new Set(bestIndices)).toEqual(new Set([0, 1, 2, 3]));
    const indexCounts = [0, 0, 0, 0];
    for (const idx of bestIndices) indexCounts[idx]++;
    expect(indexCounts).toEqual([10, 10, 10, 10]);

    for (let i = 1; i < bestIndices.length; i++) {
      expect(bestIndices[i]).not.toBe(bestIndices[i - 1]);
    }

    const recruiterIndices = RECRUITER_MISSION.requestIds.map((id) => {
      const req = GAME_DATA.requests.find((r) => r.id === id)!;
      return req.options.findIndex((o) => o.grade === 'best');
    });
    expect(new Set(recruiterIndices).size).toBe(3);
  });

  it('varies correct reason option positions deterministically so index 0 is not dominant', () => {
    const counts = [0, 0, 0];
    const bestCounts = [0, 0, 0];

    for (const req of GAME_DATA.requests) {
      for (const opt of req.options) {
        counts[opt.correctReasonIndex]++;
        if (opt.grade === 'best') {
          bestCounts[opt.correctReasonIndex]++;
        }
      }
    }

    expect(counts[0]).toBeLessThanOrEqual(75);
    expect(counts[1]).toBeGreaterThanOrEqual(35);
    expect(counts[2]).toBeGreaterThanOrEqual(35);
    expect(bestCounts[0]).toBeGreaterThanOrEqual(10);
    expect(bestCounts[1]).toBeGreaterThanOrEqual(10);
    expect(bestCounts[2]).toBeGreaterThanOrEqual(10);
  });

  it('distinguishes recruiter mode requests with scenario labels and includes a pattern approval', () => {
    const labels = RECRUITER_MISSION.requestIds.map((id) => {
      const req = GAME_DATA.requests.find((r) => r.id === id)!;
      return formatRequestLabel(req);
    });

    expect(new Set(labels).size).toBe(3);
    expect(labels[0]).toContain('bp-procure-002:');
    expect(labels[1]).toContain('bp-procure-002: Supplier Ticket #7721');

    const patternReq = GAME_DATA.requests.find((r) => r.escalation.decisionType === 'pattern-approval');
    expect(patternReq).toBeDefined();
    expect(patternReq!.escalation.affectedIdentities).toBeGreaterThan(1);
  });

  it('shows real button labels in decisions and Markdown report rather than raw action ids', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, (reqId) => {
      const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
      return req.options.find((o) => o.grade === 'best')!.action;
    });

    const m4Decision = engine.state.decisions.find((d) => d.requestId === 'req-4-1')!;
    expect(m4Decision.action).toBe('narrow');
    expect(m4Decision.actionLabel).toBe('Hold & Call Back');

    const md = engine.generateMarkdownReport();
    expect(md).toContain('**Decision:** Hold & Call Back');
    expect(md).not.toContain('**Decision:** narrow');
    expect(md).toContain('**Ending:** Trusted Lead');
    expect(md).toContain('Severn Valley Logistics Ltd');
  });

  it('configures Sentry accurately across missions 1, 2, and 4', () => {
    const m1 = GAME_DATA.requests.filter((r) => r.missionId === 1);
    const m2 = GAME_DATA.requests.filter((r) => r.missionId === 2);
    const m4 = GAME_DATA.requests.filter((r) => r.missionId === 4);

    expect(m1.every((r) => r.sentry.reliable && r.sentry.confidence === 'high')).toBe(true);
    expect(m2.every((r) => !r.sentry.reliable && r.sentry.confidence === 'high')).toBe(true);
    expect(m4.every((r) => r.sentry.reliable && r.sentry.confidence === 'uncertain')).toBe(true);
    expect(m4[0].sentry.text.toLowerCase()).toContain('number already on file');
  });

  it('lists only skills demonstrated by player decisions', () => {
    expect(getEarnedSkills([])).toEqual([]);

    const engine = new GameEngine();
    engine.startRecruiterMode();

    engine.makeDecision('allow');
    engine.pickReason(0);
    engine.next();

    engine.makeDecision('allow');
    engine.pickReason(0);
    engine.next();

    const r3 = engine.getCurrentRequest()!;
    const r3Best = r3.options.find((o) => o.grade === 'best')!;
    engine.checkEvidence('token');
    engine.makeDecision(r3Best.action);
    engine.pickReason(r3Best.correctReasonIndex);

    const skills = engine.getEarnedSkills();
    expect(skills).toHaveLength(1);
    expect(skills[0]).toContain('saved by the company');
  });

  it('provides plain-English explanations for every scope shown in the Token Inspector', () => {
    const explainedScopes = new Set(GAME_DATA.scopeExplanations.map((s) => s.scope));
    const tokenEvs = EVIDENCE_DATA.filter((e) => e.kind === 'token');
    expect(tokenEvs.length).toBeGreaterThanOrEqual(9);

    for (const ev of tokenEvs) {
      if (ev.kind !== 'token') continue;
      for (const scope of ev.content.scopes) {
        expect(explainedScopes.has(scope)).toBe(true);
      }
    }
  });

  it('gives every request a clear who/wants/risk summary and every company a plain description', () => {
    for (const req of GAME_DATA.requests) {
      expect(req.plainSummary.who.trim().length).toBeGreaterThan(10);
      expect(req.plainSummary.wants.trim().length).toBeGreaterThan(10);
      expect(req.plainSummary.risk.trim().length).toBeGreaterThan(10);
    }

    for (const company of COMPANY_PACKS) {
      expect(company.shortDescription.trim().length).toBeGreaterThan(20);
    }
  });

  it('formats credits, department counts, access pass details, and breach text in plain English', () => {
    expect(formatCredits(0)).toBe('0 credits');
    expect(formatCredits(1)).toBe('1 credit');
    expect(formatCredits(4)).toBe('4 credits');

    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    const posture = engine.getDepartmentPosture();
    const execPosture = posture.find((p) => p.department === 'Executive')!;
    const procPosture = posture.find((p) => p.department === 'Procurement')!;
    expect(execPosture.openEscalations).toBeGreaterThan(0);
    expect(procPosture.openEscalations).toBeGreaterThan(0);
    expect(posture.every((p) => !p.note.includes('request(s)'))).toBe(true);

    expect(formatTokenDate('2027-02-01T09:00:00Z')).toBe('1 February 2027, 09:00 UK time');
    expect(formatTokenActingFor('app-only (sponsor: buyer-014)')).toBe(
      'Acting on its own, with the Buying Officer responsible'
    );
    expect(formatTokenActingFor('hr-mgr-01')).toBe('HR Manager (hr-mgr-01)');
    expect(formatTokenActingFor('mgr-ashley-01 (high-access target)')).toBe(
      'Ashley (Senior Manager) - high-access account'
    );
    expect(formatTokenSubject('bp-procure-002')).toBe('Buying AI Helper (bp-procure-002)');

    const req1 = GAME_DATA.requests.find((r) => r.id === 'req-1-1')!;
    const req4 = GAME_DATA.requests.find((r) => r.id === 'req-4-1')!;
    expect(formatReadableRequestLabel(req1)).toBe('Buying AI Helper: New Invoice Helper');
    expect(formatBreachEventText(req4)).toBe('The breach happened during the Airport Reset Call.');
  });
});

describe('Stage 1: Company Packs & Campaign Map', () => {
  it('defines all four fictional companies with correct playability and bars', () => {
    expect(COMPANY_PACKS).toHaveLength(4);
    expect(COMPANY_PACKS.map((c) => c.id)).toEqual([
      'severn-valley-logistics',
      'taff-vale-housing',
      'north-quay-payments',
      'cambrian-water',
    ]);

    const svl = getCompanyPack('severn-valley-logistics');
    expect(svl.playable).toBe(true);
    expect(svl.startBudget).toBe(4);
    expect(svl.team).toHaveLength(1);
    expect(svl.trustedLeadBar).toEqual({ risk: 40, friction: 45, trust: 60 });
    expect(svl.carryOverMultiplier).toBe(1.25);
    expect(svl.boardStrictness).toBe('lenient');
    expect(svl.missionIds).toEqual([1, 2, 3, 4, 6, 7, 9, 12]);

    const locked = COMPANY_PACKS.filter((c) => !c.playable);
    expect(locked).toHaveLength(3);

    const engine = new GameEngine();
    expect(engine.selectCompany('taff-vale-housing')).toBe(false);
    expect(engine.selectCompany('north-quay-payments')).toBe(false);
    expect(engine.selectCompany('cambrian-water')).toBe(false);
    expect(engine.selectCompany('severn-valley-logistics')).toBe(true);
  });

  it('builds the full 8-mission campaign map for Severn Valley with all 8 missions playable', () => {
    const svl = getCompanyPack('severn-valley-logistics');
    const map = getCampaignMapForCompany(svl);
    expect(map).toHaveLength(8);
    expect(map.filter((m) => m.playableMissionId !== undefined)).toHaveLength(8);
    expect(map.filter((m) => m.playableMissionId === undefined)).toHaveLength(0);
  });

  it('uses per-company Trusted Lead bars in evaluateEnding', () => {
    const meters = { risk: 38, friction: 42, trust: 62 };
    const svl = getCompanyPack('severn-valley-logistics');
    const cambrian = getCompanyPack('cambrian-water');

    expect(evaluateEnding(meters, false, svl).id).toBe('trusted-lead');
    expect(evaluateEnding(meters, false, cambrian).id).toBe('holding-the-line');
  });
});

describe('Stage 1: Budget, Controls & Team Assignments', () => {
  it('lists all seven controls from section 24 with expected costs and enforces budget', () => {
    expect(CONTROLS_CATALOGUE).toHaveLength(7);

    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    expect(engine.state.budgetCredits).toBe(4);

    // Buy a 3-credit control
    expect(engine.buyControl('agent-permission-guardrails').ok).toBe(true);
    expect(engine.state.budgetCredits).toBe(1);
    expect(engine.hasControl('agent-permission-guardrails')).toBe(true);

    // Duplicate purchase fails
    expect(engine.buyControl('agent-permission-guardrails').ok).toBe(false);

    // Insufficient credits fails
    expect(engine.buyControl('helpdesk-verification').ok).toBe(false);
  });

  it('applies concrete effects for all seven controls across Weeks 1 to 5', () => {
    // 1. AI Helper Guardrails trims Mission 1 risk and waives friction
    const engine0 = new GameEngine();
    engine0.startCampaign('severn-valley-logistics');
    engine0.buyControl('agent-permission-guardrails');
    engine0.state.currentMissionId = 1;
    engine0.state.currentRequestIndex = 0;
    engine0.state.screen = 'desk';
    engine0.makeDecision('allow'); // Normally +10 risk -> -3 => +7
    expect(engine0.state.lastDecision!.metersDelta.risk).toBe(7);

    // 2. Helpdesk verification procedure waives friction on verify calls in Mission 3 (id 4)
    const engine1 = new GameEngine();
    engine1.startCampaign('severn-valley-logistics');
    engine1.buyControl('helpdesk-verification');
    engine1.state.currentMissionId = 4;
    engine1.state.currentRequestIndex = 0;
    engine1.state.screen = 'desk';
    engine1.makeDecision('narrow'); // Hold & Verify via Callback normally +2 friction
    expect(engine1.state.lastDecision!.metersDelta.friction).toBe(0);

    // 3. Passkeys for admins halves risk gain on Mission 3 (id 4) takeover mistake & cuts Week 4 rollout delays
    const engine2 = new GameEngine();
    engine2.startCampaign('severn-valley-logistics');
    engine2.buyControl('passkeys-admins');
    engine2.state.currentMissionId = 4;
    engine2.state.currentRequestIndex = 0;
    engine2.state.screen = 'desk';
    engine2.makeDecision('allow'); // Normally +10 risk -> 5
    expect(engine2.state.lastDecision!.metersDelta.risk).toBe(5);

    engine2.state.currentMissionId = 9;
    engine2.state.currentRequestIndex = 0;
    engine2.state.screen = 'desk';
    engine2.resetRequestState();
    engine2.makeDecision('narrow'); // Normally +1 friction -> 0
    expect(engine2.state.lastDecision!.metersDelta.friction).toBe(0);

    // 4. PIM waives friction on time-limited decisions, clears standing-admin flag, and trims Week 2 admin risk
    const engine3 = new GameEngine();
    engine3.startCampaign('severn-valley-logistics');
    engine3.addCarryOverFlag('standing-admin');
    expect(engine3.state.carryOverFlags).toContain('standing-admin');
    engine3.buyControl('pim');
    expect(engine3.state.carryOverFlags).not.toContain('standing-admin');
    engine3.state.currentMissionId = 14;
    engine3.state.currentRequestIndex = 0;
    engine3.state.screen = 'desk';
    engine3.makeDecision('allow'); // Normally +8 risk -> -2 => +6
    expect(engine3.state.lastDecision!.metersDelta.risk).toBe(6);

    // 5. Identity Threat Detection trims risk on outside ticket / incident missions
    const engine4 = new GameEngine();
    engine4.startCampaign('severn-valley-logistics');
    engine4.buyControl('identity-threat-detection');
    engine4.state.currentMissionId = 2;
    engine4.state.currentRequestIndex = 0;
    engine4.state.screen = 'desk';
    engine4.makeDecision('allow'); // Normally +10 risk -> -2 => +8
    expect(engine4.state.lastDecision!.metersDelta.risk).toBe(8);

    // 6. Auto Access Checks clears stale-accounts flag and trims Mission 6 risk
    const engine5 = new GameEngine();
    engine5.startCampaign('severn-valley-logistics');
    engine5.addCarryOverFlag('stale-accounts');
    engine5.buyControl('access-review-automation');
    expect(engine5.state.carryOverFlags).not.toContain('stale-accounts');
    engine5.state.currentMissionId = 6;
    engine5.state.currentRequestIndex = 0;
    engine5.state.screen = 'desk';
    engine5.makeDecision('allow'); // Normally +7 risk -> -2 => +5
    expect(engine5.state.lastDecision!.metersDelta.risk).toBe(5);

    // 7. Leaked Password Scanner trims credential risk in Weeks 2 to 5
    const engine6 = new GameEngine();
    engine6.startCampaign('severn-valley-logistics');
    engine6.buyControl('secrets-scanning');
    engine6.state.currentMissionId = 12;
    engine6.state.currentRequestIndex = 0;
    engine6.state.screen = 'desk';
    engine6.makeDecision('allow'); // Normally +9 risk -> -2 => +7
    expect(engine6.state.lastDecision!.metersDelta.risk).toBe(7);
  });

  it('applies team assignment focus to reduce friction on matching missions', () => {
    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    const sam = engine.getPrimaryTeamMember()!;
    engine.assignTeamFocus(sam.id, 'helpdesk-checks');

    engine.state.currentMissionId = 4;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.makeDecision('narrow'); // Normally +2 friction -> reduced to +1 by Sam's focus
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(1);
  });
});

describe('Stage 1: Policy Board, Carry-Over Flags & Board Meetings', () => {
  it('applies policy choices once per domain with identity reach and logs outcomes across all 8 domains', () => {
    expect(POLICY_DECISION_AREAS).toHaveLength(8);
    expect(FOCUS_AREAS).toHaveLength(8);
    for (const area of POLICY_DECISION_AREAS) {
      expect(area.options.length).toBeGreaterThanOrEqual(4);
    }

    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    engine.setPolicy('agent-onboarding', 'agent-least-privilege');

    engine.next(); // briefing
    engine.next(); // desk req-1-1
    engine.makeDecision('narrow');
    expect(engine.state.lastDecision?.appliedPolicyTitle).toBe('Only What Is Needed');
    expect(engine.state.lastDecision?.appliedPolicyAffectedIdentities).toBe(8);

    engine.pickReason(1);
    expect(engine.state.policyLog).toHaveLength(1);

    // Second request in same mission should NOT double-log routine policy effect
    engine.next(); // desk req-1-2
    engine.makeDecision('time-limited');
    engine.pickReason(2);
    expect(engine.state.policyLog).toHaveLength(1);
  });

  it('sets carry-over flags in Weeks 1 to 3 and increases later risk cost by 25% in Weeks 3 to 5', () => {
    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    engine.next(); // briefing
    engine.next(); // desk req-1-1

    // Week 1: Allow wide scopes on req-1-1 -> opens wide-agent-scopes flag
    engine.makeDecision('allow');
    engine.pickReason(2);
    expect(engine.state.carryOverFlags).toContain('wide-agent-scopes');

    // Week 3 (Mission 7 req-7-1) reads wide-agent-scopes: base allow risk +8 -> 10 (+25%)
    engine.state.currentMissionId = 7;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(10);

    // Week 2 (Mission 4 req-m4-1): Allow permanent admin -> opens standing-admin flag
    engine.state.currentMissionId = 14;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    engine.pickReason(1);
    expect(engine.state.carryOverFlags).toContain('standing-admin');

    // Week 2 (Mission 6 req-6-1): Approve conflicting roles -> opens stale-accounts flag
    engine.state.currentMissionId = 6;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    engine.pickReason(1);
    expect(engine.state.carryOverFlags).toContain('stale-accounts');

    // Week 4 (Mission 9 req-9-1) reads standing-admin: base allow risk +8 -> 10 (+25%)
    engine.state.currentMissionId = 9;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(10);

    // Week 5 (Mission 12 req-12-5) reads all active carry-over flags: base allow risk +9 -> 11 (+25%)
    engine.state.currentMissionId = 12;
    engine.state.currentRequestIndex = 4;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(11);
  });

  it('evaluates board meetings with lenient softening vs standard strictness and grants 2 to 4 credits', () => {
    const svl = getCompanyPack('severn-valley-logistics');
    const tvh = getCompanyPack('taff-vale-housing');

    // Sound week -> +5 trust and +4 credits when trust is high
    const soundRes = evaluateBoardMeeting({
      week: 1,
      company: svl,
      currentMeters: { risk: 10, friction: 15, trust: 75 },
      weekStartMeters: { risk: 20, friction: 10, trust: 50 },
      weekDecisions: Array.from({ length: 9 }, () => ({
        requestId: 'req-1-1',
        missionId: 1,
        action: 'narrow' as const,
        actionLabel: 'Narrow',
        points: 100,
        decisionPoints: 60,
        reasonPoints: 20,
        evidencePoints: 20,
        grade: 'best' as const,
        reasonPicked: true,
        reasonCorrect: true,
        pickedReasonText: 'test',
        evidenceChecked: true,
        sentryCaught: false,
        metersDelta: { risk: -4, friction: -2, trust: 6 },
        modifierNotes: [],
        carryOverAffected: false,
        triggeredCarryOverFlags: [],
      })),
      carryOverFlags: [],
    });
    expect(soundRes.trustAdjustment).toBe(5);
    expect(soundRes.budgetGranted).toBe(4);
    expect(soundRes.openCarryOverSummaries).toHaveLength(0);

    // Risk surge > 15: lenient board softens -5 to -3; standard board applies -5
    const surgeLenient = evaluateBoardMeeting({
      week: 1,
      company: svl,
      currentMeters: { risk: 45, friction: 10, trust: 40 },
      weekStartMeters: { risk: 20, friction: 10, trust: 50 },
      weekDecisions: [],
      carryOverFlags: ['wide-agent-scopes'],
    });
    expect(surgeLenient.trustAdjustment).toBe(-3);
    expect(surgeLenient.budgetGranted).toBe(2);
    expect(surgeLenient.openCarryOverSummaries).toHaveLength(1);

    const surgeStandard = evaluateBoardMeeting({
      week: 1,
      company: tvh,
      currentMeters: { risk: 45, friction: 10, trust: 40 },
      weekStartMeters: { risk: 20, friction: 10, trust: 50 },
      weekDecisions: [],
      carryOverFlags: [],
    });
    expect(surgeStandard.trustAdjustment).toBe(-5);
  });
});

describe('Full 5-Week Campaign: Deterministic Balance Simulation & Integrity (Severn Valley Logistics)', () => {
  it('reaches Trusted Lead on best play across all 40 cases (both bare and with proactive lead setup)', () => {
    const bareBest = runCampaignSimulation('best');
    expect(bareBest.endingId).toBe('trusted-lead');
    expect(bareBest.breachOccurred).toBe(false);
    expect(bareBest.decisionsCount).toBe(40);
    expect(bareBest.boardMeetingsCount).toBe(4);
    expect(bareBest.weeksCompleted).toBe(5);
    expect(bareBest.score).toBe(4000);

    const leadBest = runCampaignSimulation('best-with-lead-setup');
    expect(leadBest.endingId).toBe('trusted-lead');
    expect(leadBest.breachOccurred).toBe(false);
    expect(leadBest.decisionsCount).toBe(40);
    expect(leadBest.boardMeetingsCount).toBe(4);
    expect(leadBest.controlsBought).toContain('agent-permission-guardrails');
    expect(leadBest.controlsBought.length).toBeGreaterThanOrEqual(5);
  });

  it('ends in Breach on always-allow and ends Locked Down on always-deny', () => {
    const allowRes = runCampaignSimulation('always-allow');
    expect(allowRes.endingId).toBe('breach');
    expect(allowRes.breachOccurred).toBe(true);

    const denyRes = runCampaignSimulation('always-deny');
    expect(denyRes.endingId).toBe('locked-down');
  });

  it('keeps the 5-week campaign winnable after early carry-over mistakes and produces varied seeded runs', () => {
    const recovery = runCampaignSimulation('mixed-recovery');
    expect(recovery.carryOverFlags).toContain('wide-agent-scopes');
    expect(recovery.carryOverFlags).toContain('standing-admin');
    expect(recovery.breachOccurred).toBe(false);
    expect(['trusted-lead', 'holding-the-line']).toContain(recovery.endingId);

    const cautious = runCampaignSimulation('mixed-cautious');
    expect(cautious.endingId).toBe('holding-the-line');

    // Deterministic seeded batch across 200 simulated runs
    const tally = runSeededBatchSimulation(200, 'severn-valley-logistics');
    const total = Object.values(tally).reduce((a, b) => a + b, 0);
    expect(total).toBe(200);
    expect(tally['holding-the-line'] + tally['too-open'] + tally['breach']).toBeGreaterThan(0);
  });

  it('has valid identities, policies, references, and evidence for every single request and zero em/en dashes', async () => {
    const identityIds = new Set(GAME_DATA.identities.map((i) => i.id));
    const policyIds = new Set(GAME_DATA.policies.map((p) => p.id));
    const refIds = new Set(GAME_DATA.references.map((r) => r.id));
    const evidenceIds = new Set(EVIDENCE_DATA.map((e) => e.id));

    for (const req of GAME_DATA.requests) {
      expect(identityIds.has(req.from)).toBe(true);
      expect(policyIds.has(req.policyId)).toBe(true);
      expect(req.references.length).toBeGreaterThanOrEqual(2);
      for (const refId of req.references) {
        expect(refIds.has(refId)).toBe(true);
      }
      expect(req.evidenceIds.length).toBeGreaterThanOrEqual(2);
      for (const evId of req.evidenceIds) {
        expect(evidenceIds.has(evId)).toBe(true);
      }
      expect(req.options).toHaveLength(4);
      expect(req.options.filter((o) => o.grade === 'best')).toHaveLength(1);
    }

    const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      readFileSync: (fileUrl: URL, encoding: string) => string;
    };
    const sourceFiles = [
      'src/data/types.ts',
      'src/data/companies.ts',
      'src/data/controls.ts',
      'src/data/policies.ts',
      'src/data/game-data.ts',
      'src/data/missions-week1-extra.ts',
      'src/data/missions-week2.ts',
      'src/data/missions-week3-5.ts',
      'src/engine/state.ts',
      'src/engine/simulation.ts',
      'src/ui/app.ts',
    ];
    for (const relPath of sourceFiles) {
      const text = fsMod.readFileSync(new URL(`../../${relPath}`, import.meta.url), 'utf-8');
      expect(text, `Found em/en dash in ${relPath}`).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
