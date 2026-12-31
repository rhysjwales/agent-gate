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
import { CAMBRIAN_WATER_REQUESTS } from '../data/missions-cambrian-water';
import {
  COMPANY_PACKS,
  FOCUS_AREAS,
  getCampaignMapForCompany,
  getCompanyPack,
  getFocusAreasForCompany,
} from '../data/companies';
import { CONTROLS_CATALOGUE } from '../data/controls';
import {
  CASE_FILES,
  getCaseFileById,
  getCaseFileForMission,
  getCaseFileForPlanNumber,
} from '../data/case-files';
import { POLICY_DECISION_AREAS, getPolicyAreasForCompany } from '../data/policies';
import { ActionType, CompanyPackId } from '../data/types';

function playFullCampaign(
  engine: GameEngine,
  pickAction: (reqId: string) => ActionType,
  checkEvidence = true,
  pickCorrectReason = true,
  companyId: CompanyPackId = 'severn-valley-logistics'
) {
  engine.startCampaign(companyId);

  let guard = 0;
  while (
    engine.state.screen !== 'report' &&
    engine.state.screen !== 'breach' &&
    guard < 500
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

  it('varies best button positions across all 40 SVL requests (and all 60 total) and recruiter mode with zero adjacent repeats', () => {
    expect(GAME_DATA.requests).toHaveLength(60);
    const svlMissionIds = new Set([1, 2, 4, 14, 6, 7, 9, 12]);
    const svlRequests = GAME_DATA.requests.filter((r) => svlMissionIds.has(r.missionId));
    expect(svlRequests).toHaveLength(40);

    const svlBestIndices = svlRequests.map((req) =>
      req.options.findIndex((o) => o.grade === 'best')
    );

    expect(new Set(svlBestIndices)).toEqual(new Set([0, 1, 2, 3]));
    const indexCounts = [0, 0, 0, 0];
    for (const idx of svlBestIndices) indexCounts[idx]++;
    expect(indexCounts).toEqual([10, 10, 10, 10]);

    for (let i = 1; i < svlBestIndices.length; i++) {
      expect(svlBestIndices[i]).not.toBe(svlBestIndices[i - 1]);
    }

    const allBestIndices = GAME_DATA.requests.map((req) =>
      req.options.findIndex((o) => o.grade === 'best')
    );
    for (let i = 1; i < allBestIndices.length; i++) {
      expect(allBestIndices[i]).not.toBe(allBestIndices[i - 1]);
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

    const tvh = getCompanyPack('taff-vale-housing');
    expect(tvh.playable).toBe(true);
    expect(tvh.startBudget).toBe(6);
    expect(tvh.team).toHaveLength(2);
    expect(tvh.trustedLeadBar).toEqual({ risk: 35, friction: 40, trust: 65 });
    expect(tvh.carryOverMultiplier).toBe(1.35);
    expect(tvh.boardStrictness).toBe('standard');
    expect(tvh.missionIds).toEqual([1, 2, 3, 4, 6, 7, 8, 9, 10, 12]);
    expect(tvh.decisionCount).toBe(50);

    const nqp = getCompanyPack('north-quay-payments');
    expect(nqp.playable).toBe(true);
    expect(nqp.startBudget).toBe(7);
    expect(nqp.team).toHaveLength(4);
    expect(nqp.trustedLeadBar).toEqual({ risk: 30, friction: 40, trust: 70 });
    expect(nqp.carryOverMultiplier).toBe(1.5);
    expect(nqp.boardStrictness).toBe('strict');
    expect(nqp.missionIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(nqp.decisionCount).toBe(60);

    const cw = getCompanyPack('cambrian-water');
    expect(cw.playable).toBe(true);
    expect(cw.comingSoonNote).toBeUndefined();
    expect(cw.startBudget).toBe(6);
    expect(cw.team).toHaveLength(5);
    expect(cw.trustedLeadBar).toEqual({ risk: 30, friction: 35, trust: 70 });
    expect(cw.carryOverMultiplier).toBe(1.75);
    expect(cw.carryOverLabel).toContain('75%');
    expect(cw.boardStrictness).toBe('strictest');
    expect(cw.missionIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(cw.decisionCount).toBe(70);

    const locked = COMPANY_PACKS.filter((c) => !c.playable);
    expect(locked).toHaveLength(0);

    const engine = new GameEngine();
    expect(engine.selectCompany('taff-vale-housing')).toBe(true);
    expect(engine.selectCompany('north-quay-payments')).toBe(true);
    expect(engine.selectCompany('cambrian-water')).toBe(true);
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
  it('applies policy choices once per domain with identity reach and logs outcomes across SVL (8), TVH (10), and NQP (12) domains', () => {
    expect(POLICY_DECISION_AREAS).toHaveLength(12);
    expect(FOCUS_AREAS).toHaveLength(12);
    expect(getPolicyAreasForCompany(getCompanyPack('severn-valley-logistics'))).toHaveLength(8);
    expect(getFocusAreasForCompany(getCompanyPack('severn-valley-logistics'))).toHaveLength(8);
    expect(getPolicyAreasForCompany(getCompanyPack('taff-vale-housing'))).toHaveLength(10);
    expect(getFocusAreasForCompany(getCompanyPack('taff-vale-housing'))).toHaveLength(10);
    expect(getPolicyAreasForCompany(getCompanyPack('north-quay-payments'))).toHaveLength(12);
    expect(getFocusAreasForCompany(getCompanyPack('north-quay-payments'))).toHaveLength(12);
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

    for (const req of [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS]) {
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
      'src/data/case-files.ts',
      'src/data/policies.ts',
      'src/data/game-data.ts',
      'src/data/missions-week1-extra.ts',
      'src/data/missions-week2.ts',
      'src/data/missions-week3-5.ts',
      'src/data/missions-taff-vale.ts',
      'src/data/missions-north-quay.ts',
      'src/data/missions-cambrian-water.ts',
      'src/engine/reskin.ts',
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

describe('Checkpoint 2: Taff Vale Housing (10 Missions, 50 Cases, Standard Difficulty)', () => {
  it('builds the full 10-mission campaign map for Taff Vale Housing with all 10 missions playable', () => {
    const tvh = getCompanyPack('taff-vale-housing');
    const map = getCampaignMapForCompany(tvh);
    expect(map).toHaveLength(10);
    expect(map.filter((m) => m.playableMissionId !== undefined)).toHaveLength(10);
    expect(map.map((m) => m.planNumber)).toEqual([1, 2, 3, 4, 6, 7, 8, 9, 10, 12]);
  });

  it('completes a full 10-mission, 5-week, 4-board-check-in Taff Vale playthrough across all key endings', () => {
    // 1. Best play -> Trusted Lead with 5000/5000 (100% score)
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'taff-vale-housing'
    );

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(50);
    expect(engine.state.completedMissionIds).toHaveLength(10);
    expect(engine.state.boardMeetings).toHaveLength(4);
    expect(engine.state.boardMeetings.map((b) => b.week)).toEqual([1, 2, 3, 4]);
    expect(engine.state.currentWeek).toBe(5);
    expect(engine.state.score).toBe(5000);
    expect(engine.getMaxPossibleScore()).toBe(5000);
    expect(engine.state.meters.risk).toBeLessThanOrEqual(35);
    expect(engine.state.meters.friction).toBeLessThanOrEqual(40);
    expect(engine.state.meters.trust).toBeGreaterThanOrEqual(65);
    expect(engine.getEnding().id).toBe('trusted-lead');
    expect(engine.getEarnedSkills().length).toBeGreaterThanOrEqual(10);

    // 2. Best with proactive lead setup (10 policies, controls, 2 team members) -> Trusted Lead
    const leadBest = runCampaignSimulation('best-with-lead-setup', {
      companyId: 'taff-vale-housing',
    });
    expect(leadBest.endingId).toBe('trusted-lead');
    expect(leadBest.decisionsCount).toBe(50);
    expect(leadBest.boardMeetingsCount).toBe(4);
    expect(leadBest.score).toBe(5000);
    expect(leadBest.controlsBought.length).toBeGreaterThanOrEqual(6);

    // 3. Always allow -> Breach
    const allowRes = runCampaignSimulation('always-allow', {
      companyId: 'taff-vale-housing',
    });
    expect(allowRes.decisionsCount).toBe(50);
    expect(allowRes.breachOccurred).toBe(true);
    expect(allowRes.endingId).toBe('breach');

    // 4. Always deny -> Locked Down
    const denyRes = runCampaignSimulation('always-deny', {
      companyId: 'taff-vale-housing',
    });
    expect(denyRes.decisionsCount).toBe(50);
    expect(denyRes.meters.friction).toBeGreaterThanOrEqual(65);
    expect(denyRes.endingId).toBe('locked-down');

    // 5. Mixed runs -> pass without breach (Holding the Line or Trusted Lead)
    const cautious = runCampaignSimulation('mixed-cautious', {
      companyId: 'taff-vale-housing',
    });
    expect(cautious.decisionsCount).toBe(50);
    expect(cautious.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(cautious.endingId);

    const recovery = runCampaignSimulation('mixed-recovery', {
      companyId: 'taff-vale-housing',
    });
    expect(recovery.decisionsCount).toBe(50);
    expect(recovery.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(recovery.endingId);

    // 6. Seeded random batch simulation produces varied endings cleanly
    const tally = runSeededBatchSimulation(100, 'taff-vale-housing');
    expect(Object.values(tally).reduce((a, b) => a + b, 0)).toBe(100);
    expect(tally['holding-the-line'] + tally['too-open'] + tally['breach']).toBeGreaterThan(0);
  });

  it('supports independent 2-person team assignments and effects for Taff Vale Housing', () => {
    const engine = new GameEngine();
    engine.startCampaign('taff-vale-housing');
    expect(engine.state.team).toHaveLength(2);
    const [owen, nadia] = engine.state.team;
    expect(owen.name).toBe('Owen Pritchard');
    expect(nadia.name).toBe('Nadia Khan');

    // Assign Owen to Mission 2 (ticket-triage) and Nadia to Mission 3 (helpdesk-checks)
    expect(engine.assignTeamFocus(owen.id, 'ticket-triage')).toBe(true);
    expect(engine.assignTeamFocus(nadia.id, 'helpdesk-checks')).toBe(true);

    // Mission 2 benefits from Owen's focus (req-2-1 time-limited normally +2 friction -> +1)
    engine.state.currentMissionId = 2;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.makeDecision('time-limited');
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(1);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Owen Pritchard'))).toBe(
      true
    );

    // Mission 3 (id 4) benefits from Nadia's focus (req-4-1 narrow normally +2 friction -> +1)
    engine.state.currentMissionId = 4;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('narrow');
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(1);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Nadia Khan'))).toBe(
      true
    );

    // Assigning BOTH team members to Mission 4 reduces friction by 2 (req-4-1 narrow +2 -> 0)
    expect(engine.assignTeamFocus(owen.id, 'helpdesk-checks')).toBe(true);
    engine.state.currentMissionId = 4;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('narrow');
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(0);
    expect(
      engine.state.lastDecision!.modifierNotes.some(
        (n) => n.includes('Owen Pritchard') && n.includes('Nadia Khan')
      )
    ).toBe(true);

    // Advancing to Week 3 distributes Owen and Nadia across Missions 7 and 8
    engine.state.completedMissionIds = [1, 2, 4, 14, 6];
    engine.advanceToNextWeek();
    expect(engine.state.currentWeek).toBe(3);
    expect(new Set(engine.state.team.map((m) => m.focusArea))).toEqual(
      new Set(['hr-sync', 'mfa-fatigue'])
    );
  });

  it('reskins all Taff Vale Housing missions, requests, evidence, policies, and reports with zero leftover SVL strings', () => {
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'taff-vale-housing'
    );

    const forbidden = [/Severn Valley/i, /svl\.example/i, /\bBristol\b/i, /\bSam Patel\b/];

    const missions = engine.getPlayableMissionsForCompany();
    expect(missions).toHaveLength(10);

    let sawTvhDomain = false;
    let sawTaffValeName = false;

    for (const m of missions) {
      const mText = JSON.stringify(m);
      for (const rx of forbidden) {
        expect(mText, `Leftover ${rx} in mission ${m.id}`).not.toMatch(rx);
      }
      for (const reqId of m.requestIds) {
        const req = engine.getRequestById(reqId)!;
        const rText = JSON.stringify(req);
        if (rText.includes('tvh.example')) sawTvhDomain = true;
        if (rText.includes('Taff Vale')) sawTaffValeName = true;
        for (const rx of forbidden) {
          expect(rText, `Leftover ${rx} in request ${reqId}`).not.toMatch(rx);
        }
        for (const ev of engine.getEvidenceForRequest(req)) {
          const eText = JSON.stringify(ev);
          if (eText.includes('tvh.example')) sawTvhDomain = true;
          for (const rx of forbidden) {
            expect(eText, `Leftover ${rx} in evidence ${ev.id}`).not.toMatch(rx);
          }
        }
      }
    }

    for (const area of engine.getPolicyAreas()) {
      const aText = JSON.stringify(area);
      for (const rx of forbidden) {
        expect(aText, `Leftover ${rx} in policy area ${area.id}`).not.toMatch(rx);
      }
    }

    for (const focus of engine.getFocusAreas('Owen Pritchard')) {
      const fText = JSON.stringify(focus);
      for (const rx of forbidden) {
        expect(fText, `Leftover ${rx} in focus area ${focus.id}`).not.toMatch(rx);
      }
    }

    const md = engine.generateMarkdownReport();
    expect(md).toContain('Taff Vale Housing');
    for (const rx of forbidden) {
      expect(md, `Leftover ${rx} in Markdown report`).not.toMatch(rx);
    }

    expect(sawTvhDomain).toBe(true);
    expect(sawTaffValeName).toBe(true);
  });

  it('triggers weak-mfa in Mission 8 and long-lived-guest in Mission 10 and amplifies later risk at 1.35x', () => {
    const engine = new GameEngine();
    engine.startCampaign('taff-vale-housing');

    // Mission 8 (req-8-1): Allow push-bombing prompt -> sets weak-mfa
    engine.state.currentMissionId = 8;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.makeDecision('allow');
    engine.pickReason(2);
    expect(engine.state.carryOverFlags).toContain('weak-mfa');

    // Week 4 Mission 9 (req-9-1) reads weak-mfa: base allow risk +8 * 1.35 = 10.8 -> 11
    engine.state.currentMissionId = 9;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(11);

    // Buying passkeys-admins clears weak-mfa
    expect(engine.buyControl('passkeys-admins').ok).toBe(true);
    expect(engine.state.carryOverFlags).not.toContain('weak-mfa');

    // Fresh engine without passkeys-admins so we verify raw 1.35x long-lived-guest risk amplification
    const engine2 = new GameEngine();
    engine2.startCampaign('taff-vale-housing');

    // Mission 10 (req-10-1): Allow permanent wide guest -> sets long-lived-guest
    engine2.state.currentMissionId = 10;
    engine2.state.currentRequestIndex = 0;
    engine2.state.screen = 'desk';
    engine2.makeDecision('allow');
    engine2.pickReason(1);
    expect(engine2.state.carryOverFlags).toContain('long-lived-guest');

    // Week 5 Mission 12 (req-12-4) reads long-lived-guest: base allow risk +9 * 1.35 = 12.15 -> 12
    engine2.state.currentMissionId = 12;
    engine2.state.currentRequestIndex = 3;
    engine2.state.screen = 'desk';
    engine2.resetRequestState();
    engine2.makeDecision('allow');
    expect(engine2.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine2.state.lastDecision!.metersDelta.risk).toBe(12);

    // Buying access-review-automation clears long-lived-guest
    expect(engine2.buyControl('access-review-automation').ok).toBe(true);
    expect(engine2.state.carryOverFlags).not.toContain('long-lived-guest');
  });

  it('spreads best button positions across Missions 8 and 10 and Taff Vale playthrough order with zero adjacent repeats', () => {
    const m8Reqs = GAME_DATA.requests.filter((r) => r.missionId === 8);
    const m10Reqs = GAME_DATA.requests.filter((r) => r.missionId === 10);
    expect(m8Reqs).toHaveLength(5);
    expect(m10Reqs).toHaveLength(5);

    const newIndices = [...m8Reqs, ...m10Reqs].map((r) =>
      r.options.findIndex((o) => o.grade === 'best')
    );
    expect(new Set(newIndices)).toEqual(new Set([0, 1, 2, 3]));
    for (let i = 1; i < newIndices.length; i++) {
      expect(newIndices[i]).not.toBe(newIndices[i - 1]);
    }

    // Check full 50-request Taff Vale playthrough sequence for zero adjacent repeats
    const engine = new GameEngine();
    engine.startCampaign('taff-vale-housing');
    const orderedIds = engine.getPlayableMissionsForCompany().flatMap((m) => m.requestIds);
    expect(orderedIds).toHaveLength(50);
    const orderedBest = orderedIds.map((id) => {
      const req = GAME_DATA.requests.find((r) => r.id === id)!;
      return req.options.findIndex((o) => o.grade === 'best');
    });
    for (let i = 1; i < orderedBest.length; i++) {
      expect(orderedBest[i]).not.toBe(orderedBest[i - 1]);
    }
  });
});

describe('Checkpoint 3: North Quay Payments (12 Missions, 60 Cases, Hard Difficulty)', () => {
  it('builds the full 12-mission campaign map for North Quay Payments with all 12 missions playable', () => {
    const nqp = getCompanyPack('north-quay-payments');
    const map = getCampaignMapForCompany(nqp);
    expect(map).toHaveLength(12);
    expect(map.filter((m) => m.playableMissionId !== undefined)).toHaveLength(12);
    expect(map.map((m) => m.planNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('completes a full 12-mission, 5-week, 4-board-check-in North Quay playthrough across all key endings', () => {
    // 1. Best play -> Trusted Lead with 6000/6000 (100% score)
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'north-quay-payments'
    );

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(60);
    expect(engine.state.completedMissionIds).toHaveLength(12);
    expect(engine.state.boardMeetings).toHaveLength(4);
    expect(engine.state.boardMeetings.map((b) => b.week)).toEqual([1, 2, 3, 4]);
    expect(engine.state.currentWeek).toBe(5);
    expect(engine.state.score).toBe(6000);
    expect(engine.getMaxPossibleScore()).toBe(6000);
    expect(engine.state.meters.risk).toBeLessThanOrEqual(30);
    expect(engine.state.meters.friction).toBeLessThanOrEqual(40);
    expect(engine.state.meters.trust).toBeGreaterThanOrEqual(70);
    expect(engine.getEnding().id).toBe('trusted-lead');
    expect(engine.getEarnedSkills().length).toBeGreaterThanOrEqual(12);

    // Every strict board check-in references FCA operational resilience & important business services
    for (const meeting of engine.state.boardMeetings) {
      expect(meeting.boardComment).toMatch(/FCA operational resilience/i);
      expect(meeting.boardComment).toMatch(/important business services/i);
    }

    // 2. Best with proactive lead setup (12 policies, controls, 4 team members) -> Trusted Lead
    const leadBest = runCampaignSimulation('best-with-lead-setup', {
      companyId: 'north-quay-payments',
    });
    expect(leadBest.endingId).toBe('trusted-lead');
    expect(leadBest.decisionsCount).toBe(60);
    expect(leadBest.boardMeetingsCount).toBe(4);
    expect(leadBest.score).toBe(6000);
    expect(leadBest.controlsBought.length).toBeGreaterThanOrEqual(7);

    // 3. Always allow -> Breach
    const allowRes = runCampaignSimulation('always-allow', {
      companyId: 'north-quay-payments',
    });
    expect(allowRes.decisionsCount).toBe(60);
    expect(allowRes.breachOccurred).toBe(true);
    expect(allowRes.endingId).toBe('breach');

    // 4. Always deny -> Locked Down
    const denyRes = runCampaignSimulation('always-deny', {
      companyId: 'north-quay-payments',
    });
    expect(denyRes.decisionsCount).toBe(60);
    expect(denyRes.meters.friction).toBeGreaterThanOrEqual(65);
    expect(denyRes.endingId).toBe('locked-down');

    // 5. Mixed runs -> pass without breach (Holding the Line or Trusted Lead)
    const cautious = runCampaignSimulation('mixed-cautious', {
      companyId: 'north-quay-payments',
    });
    expect(cautious.decisionsCount).toBe(60);
    expect(cautious.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(cautious.endingId);

    const recovery = runCampaignSimulation('mixed-recovery', {
      companyId: 'north-quay-payments',
    });
    expect(recovery.decisionsCount).toBe(60);
    expect(recovery.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(recovery.endingId);

    // 6. 100 seeded random runs complete cleanly with varied endings
    const tally = runSeededBatchSimulation(100, 'north-quay-payments');
    expect(Object.values(tally).reduce((a, b) => a + b, 0)).toBe(100);
    expect(tally['breach'] + tally['too-open'] + tally['holding-the-line']).toBeGreaterThan(0);
  });

  it('is strictly harder than Taff Vale Housing, which is strictly harder than Severn Valley, under identical suboptimal/random strategies', () => {
    // 1. Strict board check-ins penalise risk surges AND settlement SLA delays harder on North Quay
    const svl = getCompanyPack('severn-valley-logistics');
    const tvh = getCompanyPack('taff-vale-housing');
    const nqp = getCompanyPack('north-quay-payments');

    const surgeSvl = evaluateBoardMeeting({
      week: 2,
      company: svl,
      currentMeters: { risk: 40, friction: 46, trust: 50 },
      weekStartMeters: { risk: 24, friction: 30, trust: 50 },
      weekDecisions: [],
      carryOverFlags: [],
    });
    const surgeTvh = evaluateBoardMeeting({
      week: 2,
      company: tvh,
      currentMeters: { risk: 40, friction: 46, trust: 50 },
      weekStartMeters: { risk: 24, friction: 30, trust: 50 },
      weekDecisions: [],
      carryOverFlags: [],
    });
    const surgeNqp = evaluateBoardMeeting({
      week: 2,
      company: nqp,
      currentMeters: { risk: 40, friction: 46, trust: 50 },
      weekStartMeters: { risk: 24, friction: 30, trust: 50 },
      weekDecisions: [],
      carryOverFlags: ['rogue-oauth-app'],
    });

    expect(surgeNqp.trustAdjustment).toBeLessThan(surgeTvh.trustAdjustment);
    expect(surgeTvh.trustAdjustment).toBeLessThan(surgeSvl.trustAdjustment);
    expect(surgeNqp.boardComment).toMatch(/FCA operational resilience/i);
    expect(surgeNqp.boardComment).toMatch(/important business services/i);
    expect(surgeNqp.boardComment).toMatch(/payment clearing continuity/i);

    // 2. Across 100 identical seeded random runs, breach/fail pressure rises strictly SVL < TVH < NQP
    const svlTally = runSeededBatchSimulation(100, 'severn-valley-logistics');
    const tvhTally = runSeededBatchSimulation(100, 'taff-vale-housing');
    const nqpTally = runSeededBatchSimulation(100, 'north-quay-payments');

    const svlBreaches = svlTally.breach + svlTally['too-open'];
    const tvhBreaches = tvhTally.breach + tvhTally['too-open'];
    const nqpBreaches = nqpTally.breach + nqpTally['too-open'];

    expect(nqpTally.breach).toBeGreaterThan(tvhTally.breach);
    expect(tvhTally.breach).toBeGreaterThan(svlTally.breach);
    expect(nqpBreaches).toBeGreaterThanOrEqual(tvhBreaches);
    expect(tvhBreaches).toBeGreaterThanOrEqual(svlBreaches);

    // 3. Under an identical suboptimal strategy (allow every 4th case, good on every 3rd, best otherwise)
    const runSuboptimal = (companyId: CompanyPackId) => {
      const eng = new GameEngine();
      let idx = 0;
      playFullCampaign(
        eng,
        (reqId) => {
          idx++;
          const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
          if (idx % 4 === 0) return 'allow';
          if (idx % 3 === 0) return (req.options.find((o) => o.grade === 'good') || req.options[0]).action;
          return req.options.find((o) => o.grade === 'best')!.action;
        },
        true,
        true,
        companyId
      );
      return eng.state.meters;
    };

    const mSvl = runSuboptimal('severn-valley-logistics');
    const mTvh = runSuboptimal('taff-vale-housing');
    const mNqp = runSuboptimal('north-quay-payments');
    expect(mNqp.risk).toBeGreaterThan(mTvh.risk);
    expect(mTvh.risk).toBeGreaterThan(mSvl.risk);
  });

  it('supports independent 4-person team assignments and weekly auto-distribution for North Quay Payments', () => {
    const engine = new GameEngine();
    engine.startCampaign('north-quay-payments');
    expect(engine.state.team).toHaveLength(4);
    const [hannah, dev, callum, priya] = engine.state.team;
    expect(hannah.name).toBe('Hannah Reid');
    expect(dev.name).toBe('Dev Malik');
    expect(callum.name).toBe('Callum Ward');
    expect(priya.name).toBe('Priya Nair');

    // Assign all 4 team members to distinct Week 2 / Week 4 missions
    expect(engine.assignTeamFocus(hannah.id, 'access-cleanup')).toBe(true);
    expect(engine.assignTeamFocus(dev.id, 'helpdesk-checks')).toBe(true);
    expect(engine.assignTeamFocus(callum.id, 'jit-admin')).toBe(true);
    expect(engine.assignTeamFocus(priya.id, 'oauth-governance')).toBe(true);

    // Priya's focus on Mission 5 (req-5-1 good option normally +1 friction -> 0)
    engine.state.currentMissionId = 5;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.makeDecision('time-limited');
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(0);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Priya Nair'))).toBe(
      true
    );

    // Callum's focus on Mission 11 (secret-hygiene) reduces friction on req-11-1 good option (+1 -> 0)
    expect(engine.assignTeamFocus(callum.id, 'secret-hygiene')).toBe(true);
    engine.state.currentMissionId = 11;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('time-limited');
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(0);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Callum Ward'))).toBe(
      true
    );

    // Advancing to Week 2 auto-distributes all 4 team members across Missions 4, 5, and 6
    const engine2 = new GameEngine();
    engine2.startCampaign('north-quay-payments');
    engine2.state.completedMissionIds = [1, 2, 4];
    engine2.advanceToNextWeek();
    expect(engine2.state.currentWeek).toBe(2);
    expect(new Set(engine2.state.team.map((m) => m.focusArea))).toEqual(
      new Set(['jit-admin', 'oauth-governance', 'access-cleanup'])
    );

    // Advancing to Week 4 auto-distributes all 4 team members across Missions 9, 10, and 11
    engine2.state.completedMissionIds = [1, 2, 4, 14, 5, 6, 7, 8];
    engine2.advanceToNextWeek();
    expect(engine2.state.currentWeek).toBe(4);
    expect(new Set(engine2.state.team.map((m) => m.focusArea))).toEqual(
      new Set(['passkey-support', 'supplier-access', 'secret-hygiene'])
    );
  });

  it('reskins all 12 North Quay Payments missions, requests, evidence, policies, and reports with zero SVL or TVH leaks', () => {
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'north-quay-payments'
    );

    const forbidden = [
      /Severn Valley/i,
      /svl\.example/i,
      /Taff Vale/i,
      /tvh\.example/i,
      /\bBristol\b/i,
      /\bSam Patel\b/,
      /\bOwen Pritchard\b/,
      /\bNadia Khan\b/,
    ];

    const missions = engine.getPlayableMissionsForCompany();
    expect(missions).toHaveLength(12);

    let sawNqpDomain = false;
    let sawNorthQuayName = false;
    const seenHelpers = new Set<string>();

    for (const m of missions) {
      const mText = JSON.stringify(m);
      for (const rx of forbidden) {
        expect(mText, `Leftover ${rx} in mission ${m.id}`).not.toMatch(rx);
      }
      for (const reqId of m.requestIds) {
        const req = engine.getRequestById(reqId)!;
        seenHelpers.add(req.escalation.raisedBy);
        const rText = JSON.stringify(req);
        if (rText.includes('nqp.example')) sawNqpDomain = true;
        if (rText.includes('North Quay')) sawNorthQuayName = true;
        for (const rx of forbidden) {
          expect(rText, `Leftover ${rx} in request ${reqId}`).not.toMatch(rx);
        }
        for (const ev of engine.getEvidenceForRequest(req)) {
          const eText = JSON.stringify(ev);
          if (eText.includes('nqp.example')) sawNqpDomain = true;
          for (const rx of forbidden) {
            expect(eText, `Leftover ${rx} in evidence ${ev.id}`).not.toMatch(rx);
          }
        }
      }
    }

    // All 4 named North Quay team members escalate cases across the 12 missions
    expect(seenHelpers.has('Hannah Reid')).toBe(true);
    expect(seenHelpers.has('Dev Malik')).toBe(true);
    expect(seenHelpers.has('Callum Ward')).toBe(true);
    expect(seenHelpers.has('Priya Nair')).toBe(true);

    for (const area of engine.getPolicyAreas()) {
      const aText = JSON.stringify(area);
      for (const rx of forbidden) {
        expect(aText, `Leftover ${rx} in policy area ${area.id}`).not.toMatch(rx);
      }
    }

    for (const focus of engine.getFocusAreas('Hannah Reid')) {
      const fText = JSON.stringify(focus);
      for (const rx of forbidden) {
        expect(fText, `Leftover ${rx} in focus area ${focus.id}`).not.toMatch(rx);
      }
    }

    const md = engine.generateMarkdownReport();
    expect(md).toContain('North Quay Payments');
    for (const rx of forbidden) {
      expect(md, `Leftover ${rx} in Markdown report`).not.toMatch(rx);
    }

    expect(sawNqpDomain).toBe(true);
    expect(sawNorthQuayName).toBe(true);
  });

  it('triggers rogue-oauth-app in Mission 5 and leaked-service-secret in Mission 11, amplifies later risk at 1.5x, and clears via controls', () => {
    const engine = new GameEngine();
    engine.startCampaign('north-quay-payments');

    // Mission 5 (req-5-1): Leave rogue test OAuth app running -> sets rogue-oauth-app
    engine.state.currentMissionId = 5;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.makeDecision('allow');
    engine.pickReason(1);
    expect(engine.state.carryOverFlags).toContain('rogue-oauth-app');

    // Week 4 Mission 9 (req-9-1) reads rogue-oauth-app: base allow risk +8 * 1.5 = 12
    engine.state.currentMissionId = 9;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(12);

    // Week 4 Mission 10 (req-10-1) reads rogue-oauth-app: base allow risk +9 * 1.5 = 13.5 -> 14
    engine.state.currentMissionId = 10;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(14);

    // Week 4 Mission 11 (req-11-1) reads rogue-oauth-app: base allow risk +10 * 1.5 = 15
    engine.state.currentMissionId = 11;
    engine.state.currentRequestIndex = 0;
    engine.state.screen = 'desk';
    engine.resetRequestState();
    engine.makeDecision('allow');
    expect(engine.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine.state.lastDecision!.metersDelta.risk).toBe(15);

    // Buying identity-threat-detection clears rogue-oauth-app
    expect(engine.buyControl('identity-threat-detection').ok).toBe(true);
    expect(engine.state.carryOverFlags).not.toContain('rogue-oauth-app');

    // Fresh engine to verify leaked-service-secret at raw 1.5x in Week 5 Mission 12
    const engine2 = new GameEngine();
    engine2.startCampaign('north-quay-payments');

    // Mission 11 (req-11-1): Wait until Friday release -> sets leaked-service-secret
    engine2.state.currentMissionId = 11;
    engine2.state.currentRequestIndex = 0;
    engine2.state.screen = 'desk';
    engine2.makeDecision('allow');
    engine2.pickReason(1);
    expect(engine2.state.carryOverFlags).toContain('leaked-service-secret');

    // Week 5 Mission 12 (req-12-1) reads leaked-service-secret: base allow risk +9 * 1.5 = 13.5 -> 14
    engine2.state.currentMissionId = 12;
    engine2.state.currentRequestIndex = 0;
    engine2.state.screen = 'desk';
    engine2.resetRequestState();
    engine2.makeDecision('allow');
    expect(engine2.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engine2.state.lastDecision!.metersDelta.risk).toBe(14);

    // Buying secrets-scanning clears leaked-service-secret
    expect(engine2.buyControl('secrets-scanning').ok).toBe(true);
    expect(engine2.state.carryOverFlags).not.toContain('leaked-service-secret');
  });

  it('spreads best button positions across Missions 5 and 11 and North Quay 60-request playthrough order with zero adjacent repeats', () => {
    const m5Reqs = GAME_DATA.requests.filter((r) => r.missionId === 5);
    const m11Reqs = GAME_DATA.requests.filter((r) => r.missionId === 11);
    expect(m5Reqs).toHaveLength(5);
    expect(m11Reqs).toHaveLength(5);

    const newIndices = [...m5Reqs, ...m11Reqs].map((r) =>
      r.options.findIndex((o) => o.grade === 'best')
    );
    expect(new Set(newIndices)).toEqual(new Set([0, 1, 2, 3]));
    for (let i = 1; i < newIndices.length; i++) {
      expect(newIndices[i]).not.toBe(newIndices[i - 1]);
    }

    // Full 60-request North Quay playthrough order has zero adjacent repeats
    const engine = new GameEngine();
    engine.startCampaign('north-quay-payments');
    const orderedIds = engine.getPlayableMissionsForCompany().flatMap((m) => m.requestIds);
    expect(orderedIds).toHaveLength(60);
    const orderedBest = orderedIds.map((id) => {
      const req = GAME_DATA.requests.find((r) => r.id === id)!;
      return req.options.findIndex((o) => o.grade === 'best');
    });
    for (let i = 1; i < orderedBest.length; i++) {
      expect(orderedBest[i]).not.toBe(orderedBest[i - 1]);
    }
  });
});

describe('Checkpoint 4: Cambrian Water (12 Missions, 70 Cases, Expert Difficulty, OT & NIS 2018)', () => {
  it('builds the full 12-mission, 70-request Cambrian Water campaign while keeping SVL (40), TVH (50), and NQP (60) intact', () => {
    const cw = getCompanyPack('cambrian-water');
    const map = getCampaignMapForCompany(cw);
    expect(map).toHaveLength(12);
    expect(map.filter((m) => m.playableMissionId !== undefined)).toHaveLength(12);
    expect(map.map((m) => m.planNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(getPolicyAreasForCompany(cw)).toHaveLength(12);
    expect(getFocusAreasForCompany(cw)).toHaveLength(12);

    const countsByCompany: [CompanyPackId, number, number][] = [
      ['severn-valley-logistics', 8, 40],
      ['taff-vale-housing', 10, 50],
      ['north-quay-payments', 12, 60],
      ['cambrian-water', 12, 70],
    ];
    for (const [cid, expectedMissions, expectedRequests] of countsByCompany) {
      const eng = new GameEngine();
      eng.startCampaign(cid);
      const missions = eng.getPlayableMissionsForCompany();
      const totalReqs = missions.reduce((sum, m) => sum + m.requestIds.length, 0);
      expect(missions).toHaveLength(expectedMissions);
      expect(totalReqs).toBe(expectedRequests);
      expect(eng.getMaxPossibleScore()).toBe(expectedRequests * 100);
    }
  });

  it('completes a full 12-mission, 70-request, 5-week, 4-board-check-in Cambrian Water playthrough across all key endings', () => {
    const allReqs = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];

    // 1. Best play -> Trusted Lead with 7000/7000 (100% score)
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = allReqs.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'cambrian-water'
    );

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(70);
    expect(engine.state.completedMissionIds).toHaveLength(12);
    expect(engine.state.boardMeetings).toHaveLength(4);
    expect(engine.state.boardMeetings.map((b) => b.week)).toEqual([1, 2, 3, 4]);
    expect(engine.state.currentWeek).toBe(5);
    expect(engine.state.score).toBe(7000);
    expect(engine.getMaxPossibleScore()).toBe(7000);
    expect(engine.state.meters.risk).toBeLessThanOrEqual(30);
    expect(engine.state.meters.friction).toBeLessThanOrEqual(35);
    expect(engine.state.meters.trust).toBeGreaterThanOrEqual(70);
    expect(engine.getEnding().id).toBe('trusted-lead');
    expect(engine.getEarnedSkills().some((s) => s.includes('NIS Regulations 2018'))).toBe(true);

    // Report stats include the 3 extra misled-Sentry OT cases
    const stats = engine.getReportStats();
    expect(stats.evidenceRate).toBe(100);
    expect(stats.unreliableTotal).toBeGreaterThanOrEqual(11);
    expect(stats.sentryCaughtCount).toBe(stats.unreliableTotal);

    // Every strictest board check-in explicitly references NIS Regulations 2018, operators of essential services, NCSC CAF, and treatment plant continuity
    for (const meeting of engine.state.boardMeetings) {
      expect(meeting.boardComment).toMatch(/NIS Regulations 2018/i);
      expect(meeting.boardComment).toMatch(/operators? of essential services/i);
      expect(meeting.boardComment).toMatch(/NCSC Cyber Assessment Framework \(CAF\)/i);
      expect(meeting.boardComment).toMatch(/treatment plant continuity/i);
    }

    // 2. Best with proactive lead setup (12 policies, controls, 5 team members) -> Trusted Lead
    const leadBest = runCampaignSimulation('best-with-lead-setup', {
      companyId: 'cambrian-water',
    });
    expect(leadBest.endingId).toBe('trusted-lead');
    expect(leadBest.decisionsCount).toBe(70);
    expect(leadBest.boardMeetingsCount).toBe(4);
    expect(leadBest.score).toBe(7000);
    expect(leadBest.controlsBought.length).toBeGreaterThanOrEqual(7);

    // 3. Always allow -> Breach
    const allowRes = runCampaignSimulation('always-allow', {
      companyId: 'cambrian-water',
    });
    expect(allowRes.decisionsCount).toBe(70);
    expect(allowRes.breachOccurred).toBe(true);
    expect(allowRes.endingId).toBe('breach');

    // 4. Always deny -> Locked Down
    const denyRes = runCampaignSimulation('always-deny', {
      companyId: 'cambrian-water',
    });
    expect(denyRes.decisionsCount).toBe(70);
    expect(denyRes.meters.friction).toBeGreaterThanOrEqual(65);
    expect(denyRes.endingId).toBe('locked-down');

    // 5. Mixed runs -> complete 70 cases cleanly without breach
    const cautious = runCampaignSimulation('mixed-cautious', {
      companyId: 'cambrian-water',
    });
    expect(cautious.decisionsCount).toBe(70);
    expect(cautious.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(cautious.endingId);

    const recovery = runCampaignSimulation('mixed-recovery', {
      companyId: 'cambrian-water',
    });
    expect(recovery.decisionsCount).toBe(70);
    expect(recovery.breachOccurred).toBe(false);
    expect(['holding-the-line', 'trusted-lead']).toContain(recovery.endingId);

    // 6. 100 seeded random runs complete cleanly
    const tally = runSeededBatchSimulation(100, 'cambrian-water');
    expect(Object.values(tally).reduce((a, b) => a + b, 0)).toBe(100);
    expect(tally['breach'] + tally['too-open']).toBeGreaterThan(0);
  });

  it('is strictly harder than North Quay Payments under identical suboptimal/random strategies and strictest board check-ins', () => {
    const nqp = getCompanyPack('north-quay-payments');
    const cw = getCompanyPack('cambrian-water');

    // 1. Strictest board check-ins penalise risk surges & essential-service delays harder than North Quay
    const surgeNqp = evaluateBoardMeeting({
      week: 2,
      company: nqp,
      currentMeters: { risk: 40, friction: 46, trust: 50 },
      weekStartMeters: { risk: 24, friction: 30, trust: 50 },
      weekDecisions: [],
      carryOverFlags: ['rogue-oauth-app', 'standing-admin'],
    });
    const surgeCw = evaluateBoardMeeting({
      week: 2,
      company: cw,
      currentMeters: { risk: 40, friction: 46, trust: 50 },
      weekStartMeters: { risk: 24, friction: 30, trust: 50 },
      weekDecisions: [],
      carryOverFlags: ['rogue-oauth-app', 'standing-admin'],
    });
    expect(surgeCw.trustAdjustment).toBeLessThan(surgeNqp.trustAdjustment);
    expect(surgeCw.boardComment).toMatch(/NIS Regulations 2018/i);
    expect(surgeCw.boardComment).toMatch(/NCSC Cyber Assessment Framework \(CAF\)/i);
    expect(surgeCw.boardComment).toMatch(/treatment plant continuity/i);

    // 2. Carry-over multiplier amplifies risk at 1.75x on Cambrian Water (vs 1.5x on NQP)
    const engCw = new GameEngine();
    engCw.startCampaign('cambrian-water');
    engCw.addCarryOverFlag('wide-agent-scopes');
    engCw.state.currentMissionId = 7;
    engCw.state.currentRequestIndex = 0;
    engCw.state.screen = 'desk';
    engCw.makeDecision('allow'); // Base +8 risk * 1.75 = 14
    expect(engCw.state.lastDecision!.carryOverAffected).toBe(true);
    expect(engCw.state.lastDecision!.metersDelta.risk).toBe(14);

    // 3. Across 100 identical seeded random runs, breach rate on Cambrian Water exceeds North Quay Payments
    const nqpTally = runSeededBatchSimulation(100, 'north-quay-payments');
    const cwTally = runSeededBatchSimulation(100, 'cambrian-water');
    expect(cwTally.breach).toBeGreaterThanOrEqual(nqpTally.breach);
    expect(cwTally.breach + cwTally['too-open']).toBeGreaterThanOrEqual(
      nqpTally.breach + nqpTally['too-open']
    );

    // 4. Under an identical suboptimal strategy (allow every 5th case, good on every 3rd, best otherwise)
    const allReqs = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];
    const runSuboptimal = (companyId: CompanyPackId) => {
      const eng = new GameEngine();
      let idx = 0;
      playFullCampaign(
        eng,
        (reqId) => {
          idx++;
          const req = allReqs.find((r) => r.id === reqId)!;
          if (idx % 5 === 0) return 'allow';
          if (idx % 3 === 0) return (req.options.find((o) => o.grade === 'good') || req.options[0]).action;
          return req.options.find((o) => o.grade === 'best')!.action;
        },
        true,
        true,
        companyId
      );
      return eng.state.meters;
    };

    const mNqp = runSuboptimal('north-quay-payments');
    const mCw = runSuboptimal('cambrian-water');
    expect(mCw.risk).toBeGreaterThan(mNqp.risk);
  });

  it('supports independent 5-person team assignments including OT Security Engineer Gareth Pugh', () => {
    const engine = new GameEngine();
    engine.startCampaign('cambrian-water');
    expect(engine.state.team).toHaveLength(5);
    const [bethan, tomos, farah, liam, gareth] = engine.state.team;
    expect(bethan.name).toBe('Bethan Evans');
    expect(tomos.name).toBe('Tomos Lloyd');
    expect(farah.name).toBe('Farah Aziz');
    expect(liam.name).toBe("Liam O'Connor");
    expect(gareth.name).toBe('Gareth Pugh');
    expect(gareth.role).toBe('OT Security Engineer');

    // Assign Gareth Pugh to helpdesk-checks (Mission 3 / id 4) and verify friction reduction on req-cw-4-6
    expect(engine.assignTeamFocus(bethan.id, 'agent-scopes')).toBe(true);
    expect(engine.assignTeamFocus(tomos.id, 'ticket-triage')).toBe(true);
    expect(engine.assignTeamFocus(farah.id, 'agent-scopes')).toBe(true);
    expect(engine.assignTeamFocus(liam.id, 'ticket-triage')).toBe(true);
    expect(engine.assignTeamFocus(gareth.id, 'helpdesk-checks')).toBe(true);

    engine.state.currentMissionId = 4;
    engine.state.currentRequestIndex = 5; // req-cw-4-6 (6th request of Mission 3)
    engine.state.screen = 'desk';
    expect(engine.getCurrentRequest()?.id).toBe('req-cw-4-6');
    engine.makeDecision('narrow'); // Normally +1 friction -> reduced to 0 by Gareth Pugh
    expect(engine.state.lastDecision!.metersDelta.friction).toBe(0);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Gareth Pugh'))).toBe(
      true
    );

    // Advancing to Week 2 auto-distributes all 5 team members across Week 2 missions (M4, M5, M6)
    engine.state.completedMissionIds = [1, 2, 4];
    engine.advanceToNextWeek();
    expect(engine.state.currentWeek).toBe(2);
    expect(new Set(engine.state.team.map((m) => m.focusArea))).toEqual(
      new Set(['jit-admin', 'oauth-governance', 'access-cleanup'])
    );
  });

  it('reskins all 12 Cambrian Water missions, 70 requests, evidence, policies, and reports with zero SVL, TVH, or NQP leaks', () => {
    const allReqs = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];
    const engine = new GameEngine();
    playFullCampaign(
      engine,
      (reqId) => {
        const req = allReqs.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'cambrian-water'
    );

    const forbidden = [
      /Severn Valley/i,
      /svl\.example/i,
      /Taff Vale/i,
      /tvh\.example/i,
      /North Quay/i,
      /nqp\.example/i,
      /\bBristol\b/i,
      /\bSam Patel\b/,
      /\bOwen Pritchard\b/,
      /\bNadia Khan\b/,
      /\bHannah Reid\b/,
      /\bDev Malik\b/,
      /\bCallum Ward\b/,
      /\bPriya Nair\b/,
    ];

    const missions = engine.getPlayableMissionsForCompany();
    expect(missions).toHaveLength(12);

    let sawCwDomain = false;
    let sawCambrianName = false;
    const seenHelpers = new Set<string>();

    for (const m of missions) {
      const mText = JSON.stringify(m);
      for (const rx of forbidden) {
        expect(mText, `Leftover ${rx} in mission ${m.id}`).not.toMatch(rx);
      }
      for (const reqId of m.requestIds) {
        const req = engine.getRequestById(reqId)!;
        seenHelpers.add(req.escalation.raisedBy);
        const rText = JSON.stringify(req);
        if (rText.includes('cambrianwater.example')) sawCwDomain = true;
        if (rText.includes('Cambrian Water')) sawCambrianName = true;
        for (const rx of forbidden) {
          expect(rText, `Leftover ${rx} in request ${reqId}`).not.toMatch(rx);
        }
        for (const ev of engine.getEvidenceForRequest(req)) {
          const eText = JSON.stringify(ev);
          if (eText.includes('cambrianwater.example')) sawCwDomain = true;
          for (const rx of forbidden) {
            expect(eText, `Leftover ${rx} in evidence ${ev.id}`).not.toMatch(rx);
          }
        }
      }
    }

    // All 5 named Cambrian Water team members escalate cases across the 12 missions
    expect(seenHelpers.has('Bethan Evans')).toBe(true);
    expect(seenHelpers.has('Tomos Lloyd')).toBe(true);
    expect(seenHelpers.has('Farah Aziz')).toBe(true);
    expect(seenHelpers.has("Liam O'Connor")).toBe(true);
    expect(seenHelpers.has('Gareth Pugh')).toBe(true);

    for (const area of engine.getPolicyAreas()) {
      const aText = JSON.stringify(area);
      for (const rx of forbidden) {
        expect(aText, `Leftover ${rx} in policy area ${area.id}`).not.toMatch(rx);
      }
    }

    for (const focus of engine.getFocusAreas('Gareth Pugh')) {
      const fText = JSON.stringify(focus);
      for (const rx of forbidden) {
        expect(fText, `Leftover ${rx} in focus area ${focus.id}`).not.toMatch(rx);
      }
    }

    const md = engine.generateMarkdownReport();
    expect(md).toContain('Cambrian Water');
    expect(md).toContain('7000 / 7000');
    for (const rx of forbidden) {
      expect(md, `Leftover ${rx} in Markdown report`).not.toMatch(rx);
    }

    expect(sawCwDomain).toBe(true);
    expect(sawCambrianName).toBe(true);
  });

  it('spreads best button positions across the 10 new Cambrian Water OT requests and full 70-request order with zero adjacent repeats', () => {
    expect(CAMBRIAN_WATER_REQUESTS).toHaveLength(10);

    // Includes moments where Sentry misses an OT risk
    const unreliableOt = CAMBRIAN_WATER_REQUESTS.filter((r) => !r.sentry.reliable);
    expect(unreliableOt.length).toBeGreaterThanOrEqual(3);

    const newIndices = CAMBRIAN_WATER_REQUESTS.map((r) =>
      r.options.findIndex((o) => o.grade === 'best')
    );
    expect(new Set(newIndices)).toEqual(new Set([0, 1, 2, 3]));
    for (let i = 1; i < newIndices.length; i++) {
      expect(newIndices[i]).not.toBe(newIndices[i - 1]);
    }

    // Varied correctReasonIndex across the 10 new OT requests
    const reasonCounts = [0, 0, 0];
    for (const req of CAMBRIAN_WATER_REQUESTS) {
      for (const opt of req.options) {
        reasonCounts[opt.correctReasonIndex]++;
      }
    }
    expect(reasonCounts[0]).toBeGreaterThanOrEqual(5);
    expect(reasonCounts[1]).toBeGreaterThanOrEqual(5);
    expect(reasonCounts[2]).toBeGreaterThanOrEqual(5);

    // Full 70-request Cambrian Water playthrough order has zero adjacent repeats
    const allReqs = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];
    const engine = new GameEngine();
    engine.startCampaign('cambrian-water');
    const orderedIds = engine.getPlayableMissionsForCompany().flatMap((m) => m.requestIds);
    expect(orderedIds).toHaveLength(70);
    const orderedBest = orderedIds.map((id) => {
      const req = allReqs.find((r) => r.id === id)!;
      return req.options.findIndex((o) => o.grade === 'best');
    });
    for (let i = 1; i < orderedBest.length; i++) {
      expect(orderedBest[i]).not.toBe(orderedBest[i - 1]);
    }
  });
});

describe('Checkpoint 5: Real-World Case Files', () => {
  it('defines all three real-world Case Files with valid https sources, linked missions, attack steps, and takeaways', () => {
    expect(CASE_FILES).toHaveLength(3);
    expect(CASE_FILES.map((cf) => cf.id)).toEqual([
      'mgm-2023',
      'midnight-blizzard-2024',
      'snowflake-unc5537-2024',
    ]);

    const missionIds = new Set(GAME_DATA.missions.map((m) => m.id));
    const controlIds = new Set(CONTROLS_CATALOGUE.map((c) => c.id));

    for (const cf of CASE_FILES) {
      expect(cf.title.trim().length).toBeGreaterThan(10);
      expect(cf.summary.trim().length).toBeGreaterThan(30);
      expect(cf.verifiedFacts.length).toBeGreaterThanOrEqual(3);
      expect(cf.attackPattern.length).toBeGreaterThanOrEqual(3);
      expect(cf.defensiveTakeaways.length).toBeGreaterThanOrEqual(3);
      expect(cf.sources.length).toBeGreaterThanOrEqual(2);

      // Linked mission matches an actual playable mission in GAME_DATA
      expect(missionIds.has(cf.linkedMission.playableMissionId)).toBe(true);
      const linked = GAME_DATA.missions.find((m) => m.id === cf.linkedMission.playableMissionId)!;
      expect(linked.planNumber).toBe(cf.linkedMission.planNumber);

      // Attack steps are sequentially numbered starting at 1
      cf.attackPattern.forEach((step, idx) => {
        expect(step.step).toBe(idx + 1);
        expect(step.stage.trim().length).toBeGreaterThan(3);
        expect(step.detail.trim().length).toBeGreaterThan(15);
      });

      // Defensive takeaways map cleanly to real Agent Gate controls
      for (const takeaway of cf.defensiveTakeaways) {
        expect(takeaway.practice.trim().length).toBeGreaterThan(5);
        expect(takeaway.gameMapping.trim().length).toBeGreaterThan(15);
        for (const cid of takeaway.controlIds || []) {
          expect(controlIds.has(cid)).toBe(true);
        }
      }

      // Every source uses https:// with non-empty title & publisher
      for (const src of cf.sources) {
        expect(src.url).toMatch(/^https:\/\/[^\s]+$/);
        expect(src.title.trim().length).toBeGreaterThan(5);
        expect(src.publisher.trim().length).toBeGreaterThan(2);
      }
    }

    // Verify exact mission links & lookup helpers
    expect(getCaseFileForPlanNumber(3)?.id).toBe('mgm-2023');
    expect(getCaseFileForMission(4)?.id).toBe('mgm-2023');
    expect(getCaseFileForPlanNumber(5)?.id).toBe('midnight-blizzard-2024');
    expect(getCaseFileForMission(5)?.id).toBe('midnight-blizzard-2024');
    expect(getCaseFileForPlanNumber(11)?.id).toBe('snowflake-unc5537-2024');
    expect(getCaseFileForMission(11)?.id).toBe('snowflake-unc5537-2024');
    expect(getCaseFileById('mgm-2023')?.threatActor).toContain('Scattered Spider');
    expect(getCaseFileById('midnight-blizzard-2024')?.threatActor).toContain('Midnight Blizzard');
    expect(getCaseFileById('snowflake-unc5537-2024')?.threatActor).toContain('UNC5537');
  });

  it('marks Case Files as encountered in session state when completing Mission 3, 5, or 11', () => {
    const completeMission = (engine: GameEngine, missionId: number) => {
      engine.state.currentMissionId = missionId;
      engine.state.currentRequestIndex = 0;
      engine.state.screen = 'desk';
      engine.resetRequestState();

      const mission = engine.getCurrentMission()!;
      for (let i = 0; i < mission.requestIds.length; i++) {
        const req = engine.getCurrentRequest()!;
        const best = req.options.find((o) => o.grade === 'best')!;
        engine.checkEvidence('token');
        engine.makeDecision(best.action);
        engine.pickReason(best.correctReasonIndex);
        engine.next();
      }
      expect(engine.state.screen).toBe('summary');
    };

    const engine = new GameEngine();
    engine.startCampaign('north-quay-payments');
    expect(engine.state.unlockedCaseFileIds).toEqual([]);

    // Completing Mission 1 does not unlock any Case File
    completeMission(engine, 1);
    expect(engine.state.unlockedCaseFileIds).toEqual([]);

    // Completing Mission 3 (playableMissionId: 4) unlocks MGM Resorts 2023
    completeMission(engine, 4);
    expect(engine.state.unlockedCaseFileIds).toEqual(['mgm-2023']);
    expect(engine.isCaseFileUnlocked('mgm-2023')).toBe(true);
    expect(engine.isCaseFileUnlocked('midnight-blizzard-2024')).toBe(false);

    // Completing Mission 5 (playableMissionId: 5) unlocks Midnight Blizzard 2024
    completeMission(engine, 5);
    expect(engine.state.unlockedCaseFileIds).toEqual(['mgm-2023', 'midnight-blizzard-2024']);
    expect(engine.isCaseFileUnlocked('midnight-blizzard-2024')).toBe(true);

    // Completing Mission 11 (playableMissionId: 11) unlocks Snowflake / UNC5537 2024
    completeMission(engine, 11);
    expect(engine.state.unlockedCaseFileIds).toEqual([
      'mgm-2023',
      'midnight-blizzard-2024',
      'snowflake-unc5537-2024',
    ]);
    expect(engine.getEncounteredCaseFiles()).toHaveLength(3);

    // Markdown report lists encountered Case Files and public source links
    const md = engine.generateMarkdownReport();
    expect(md).toContain('## Real-World Case Files Encountered');
    expect(md).toContain('MGM Resorts');
    expect(md).toContain('Midnight Blizzard');
    expect(md).toContain('Snowflake Customer Accounts');
    expect(md).toContain('https://');
  });

  it('tracks encountered Case Files accurately across SVL (MGM only) vs North Quay (all 3) full playthroughs', () => {
    const svlEngine = new GameEngine();
    playFullCampaign(
      svlEngine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'severn-valley-logistics'
    );
    expect(svlEngine.state.unlockedCaseFileIds).toEqual(['mgm-2023']);

    const nqpEngine = new GameEngine();
    playFullCampaign(
      nqpEngine,
      (reqId) => {
        const req = GAME_DATA.requests.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'best')!.action;
      },
      true,
      true,
      'north-quay-payments'
    );
    expect(nqpEngine.state.unlockedCaseFileIds).toEqual([
      'mgm-2023',
      'midnight-blizzard-2024',
      'snowflake-unc5537-2024',
    ]);
  });

  it('supports opening, filtering, and closing Case Files cleanly from Title, Command Centre, Summary, and Report', () => {
    const engine = new GameEngine();

    // From Title screen
    expect(engine.state.screen).toBe('title');
    engine.openCaseFiles();
    expect(engine.state.screen).toBe('case-files');
    expect(engine.state.caseFilesReturnScreen).toBe('title');
    expect(engine.state.selectedCaseFileId).toBeNull();

    engine.selectCaseFile('mgm-2023');
    expect(engine.state.selectedCaseFileId).toBe('mgm-2023');

    engine.closeCaseFiles();
    expect(engine.state.screen).toBe('title');
    expect(engine.state.selectedCaseFileId).toBeNull();

    // From Command Centre
    engine.startCampaign('severn-valley-logistics');
    engine.openCaseFiles('midnight-blizzard-2024');
    expect(engine.state.screen).toBe('case-files');
    expect(engine.state.caseFilesReturnScreen).toBe('command-centre');
    expect(engine.state.selectedCaseFileId).toBe('midnight-blizzard-2024');
    engine.closeCaseFiles();
    expect(engine.state.screen).toBe('command-centre');

    // From Post-Mission Summary
    engine.state.screen = 'summary';
    engine.openCaseFiles('snowflake-unc5537-2024');
    expect(engine.state.caseFilesReturnScreen).toBe('summary');
    engine.closeCaseFiles();
    expect(engine.state.screen).toBe('summary');

    // From Final Report
    engine.state.screen = 'report';
    engine.openCaseFiles('mgm-2023');
    expect(engine.state.caseFilesReturnScreen).toBe('report');
    engine.closeCaseFiles();
    expect(engine.state.screen).toBe('report');
  });

  it('uses plain British English with zero em/en dashes, zero browser storage, and zero network calls', async () => {
    const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      readFileSync: (fileUrl: URL, encoding: string) => string;
    };

    const caseFilesText = fsMod.readFileSync(
      new URL('../../src/data/case-files.ts', import.meta.url),
      'utf-8'
    );
    const stateText = fsMod.readFileSync(
      new URL('../../src/engine/state.ts', import.meta.url),
      'utf-8'
    );
    const appText = fsMod.readFileSync(
      new URL('../../src/ui/app.ts', import.meta.url),
      'utf-8'
    );
    const cssText = fsMod.readFileSync(
      new URL('../../src/styles/main.css', import.meta.url),
      'utf-8'
    );

    // Zero em/en dashes
    for (const [label, content] of [
      ['src/data/case-files.ts', caseFilesText],
      ['src/engine/state.ts', stateText],
      ['src/ui/app.ts', appText],
      ['src/styles/main.css', cssText],
    ] as const) {
      expect(content, `Found em/en dash in ${label}`).not.toMatch(/[\u2013\u2014]/);
    }

    // British English check in case-files.ts (no US spellings in prose)
    expect(caseFilesText).not.toMatch(/\borganization(s)?\b/i);
    expect(caseFilesText).not.toMatch(/\bunauthorized\b/i);
    expect(caseFilesText).not.toMatch(/\benroll(ed|ing)?\b/i);
    expect(caseFilesText).not.toMatch(/\bdefense\b/i);

    // Zero browser storage APIs or network calls in case-files.ts, state.ts, and app.ts
    for (const [label, content] of [
      ['src/data/case-files.ts', caseFilesText],
      ['src/engine/state.ts', stateText],
      ['src/ui/app.ts', appText],
    ] as const) {
      // Strip single-line comments before checking for API calls
      const codeOnly = content.replace(/\/\/.*$/gm, '');
      expect(codeOnly, `Storage call found in ${label}`).not.toMatch(
        /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/
      );
      expect(codeOnly, `Network call found in ${label}`).not.toMatch(
        /\b(fetch\s*\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/
      );
    }
  });
});
