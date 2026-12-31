import {
  ActionType,
  CarryOverFlagId,
  CarryOverFlagMeta,
  CaseFile,
  CaseFileId,
  CompanyPack,
  CompanyPackId,
  ControlId,
  DecisionGrade,
  DecisionOption,
  DepartmentId,
  Evidence,
  FocusAreaDefinition,
  FocusAreaId,
  Identity,
  MeterChanges,
  MetersState,
  Mission,
  Policy,
  PolicyChoiceOption,
  PolicyDecisionArea,
  PolicyDomainId,
  Request,
  ScopeExplanation,
  TeamMember,
} from '../data/types';
import { CASE_FILES, getCaseFileForMission } from '../data/case-files';
import { EVIDENCE_DATA, GAME_DATA } from '../data/game-data';
import { CAMBRIAN_WATER_REQUESTS } from '../data/missions-cambrian-water';
import { FOCUS_AREAS, getCompanyPack, getFocusAreasForCompany } from '../data/companies';
import { getControlById } from '../data/controls';
import {
  CARRY_OVER_FLAG_META,
  getPolicyArea,
  getPolicyAreasForCompany,
  getPolicyChoice,
} from '../data/policies';
import {
  reskinCarryOverMeta,
  reskinEvidence,
  reskinFocusArea,
  reskinIdentity,
  reskinMission,
  reskinPolicy,
  reskinPolicyArea,
  reskinRequest,
  reskinScopeExplanation,
  reskinText,
} from './reskin';

import { HubRouteScreen, resolveInitialScreenFromSearch } from './routing';
import {
  createDailyChallenge,
  DAILY_CHALLENGE_REQUEST_COUNT,
  DailyChallengeSet,
  getTodayUkDateString,
} from './daily';
import {
  createEndlessShift,
  ENDLESS_MISSION_ID,
  ENDLESS_WAVE_SIZE,
  EndlessEndReason,
  EndlessRiskPressure,
  EndlessShiftState,
  generateEndlessSeed,
  getEndlessCompanyForWave,
  getEndlessRequestPool,
  getEndlessRiskPressure,
  prepareEndlessWave,
} from './endless';

import {
  BADGE_DEFINITIONS,
  BadgeDefinition,
  BadgeId,
  BadgeResult,
  BadgeStatus,
  evaluateBadges,
  evaluateRank,
  RANK_TIERS,
  RankId,
  RankResult,
  RankTier,
  RankTone,
} from './ranks';

export type { MetersState };
export type { HubRouteScreen };
export type { DailyChallengeSet };
export type { EndlessEndReason, EndlessRiskPressure, EndlessShiftState };
export type {
  BadgeDefinition,
  BadgeId,
  BadgeResult,
  BadgeStatus,
  RankId,
  RankResult,
  RankTier,
  RankTone,
};
export {
  BADGE_DEFINITIONS,
  createDailyChallenge,
  createEndlessShift,
  DAILY_CHALLENGE_REQUEST_COUNT,
  ENDLESS_MISSION_ID,
  ENDLESS_WAVE_SIZE,
  evaluateBadges,
  evaluateRank,
  generateEndlessSeed,
  getEndlessCompanyForWave,
  getEndlessRequestPool,
  getEndlessRiskPressure,
  getTodayUkDateString,
  RANK_TIERS,
  resolveInitialScreenFromSearch,
};

export type GameMode = 'campaign' | 'recruiter' | 'daily' | 'endless';

export type ScreenId =
  | 'title'
  | 'companies'
  | 'practice'
  | 'audit'
  | 'command-centre'
  | 'policy-board'
  | 'team-controls'
  | 'case-files'
  | 'briefing'
  | 'desk'
  | 'feedback'
  | 'summary'
  | 'board-meeting'
  | 'report'
  | 'breach';

export type EndingId = 'trusted-lead' | 'holding-the-line' | 'locked-down' | 'too-open' | 'breach';

export type EndingTone = 'good' | 'mixed' | 'warn' | 'danger' | 'breach';

export interface EndingResult {
  id: EndingId;
  title: string;
  verdictTag: string;
  description: string;
  tone: EndingTone;
}

export interface PolicyOutcomeRecord {
  domainId: PolicyDomainId;
  policyChoiceId: string;
  policyTitle: string;
  grade: DecisionGrade;
  affectedIdentities: number;
  affectedLabel: string;
  routineSummary: string;
  meterEffect: MeterChanges;
  week: number;
}

export interface BoardMeetingResult {
  week: number;
  meterDeltas: MeterChanges;
  trustAdjustment: number;
  budgetGranted: number;
  soundDecisions: number;
  totalDecisions: number;
  boardComment: string;
  openCarryOverSummaries: { flagId: CarryOverFlagId; title: string; summary: string }[];
}

export interface DecisionRecord {
  requestId: string;
  missionId: number;
  companyId?: CompanyPackId;
  wave?: number;
  action: ActionType;
  actionLabel: string;
  points: number;
  decisionPoints: number;
  reasonPoints: number;
  evidencePoints: number;
  grade: DecisionGrade;
  reasonPicked: boolean;
  reasonCorrect: boolean;
  pickedReasonText: string;
  evidenceChecked: boolean;
  sentryCaught: boolean; // True if player overrules wrong Sentry advice
  metersDelta: MeterChanges;
  modifierNotes: string[];
  appliedPolicyTitle?: string;
  appliedPolicyAffectedIdentities?: number;
  appliedPolicyNote?: string;
  carryOverAffected: boolean;
  triggeredCarryOverFlags: CarryOverFlagId[];
}

export interface DepartmentPosture {
  department: DepartmentId;
  status: 'healthy' | 'watch' | 'at-risk';
  statusLabel: string;
  openEscalations: number;
  resolvedCount: number;
  note: string;
}

export interface GameState {
  screen: ScreenId;
  mode: GameMode;
  companyId: CompanyPackId;
  dailyChallenge: DailyChallengeSet | null;
  endless: EndlessShiftState | null;
  currentWeek: number;
  currentMissionId: number | null;
  currentRequestIndex: number;
  completedMissionIds: number[];
  meters: MetersState;
  previousMeters: MetersState;
  weekStartMeters: MetersState;
  lastMeterDelta: MeterChanges | null;
  score: number;
  breachOccurred: boolean;
  breachJustTriggered: boolean;
  breachRequestId: string | null;
  decisions: DecisionRecord[];

  // Stage 1 Lead & Campaign systems
  budgetCredits: number;
  ownedControls: ControlId[];
  team: TeamMember[];
  activePolicies: Partial<Record<PolicyDomainId, string>>;
  evaluatedPolicyDomains: PolicyDomainId[];
  policyLog: PolicyOutcomeRecord[];
  carryOverFlags: CarryOverFlagId[];
  boardMeetings: BoardMeetingResult[];
  metersExplained: boolean;

  // Case Files (in-memory session state only; no browser storage)
  unlockedCaseFileIds: CaseFileId[];
  caseFilesReturnScreen: ScreenId;
  selectedCaseFileId: CaseFileId | null;

  // Per-request state
  checkedEvidenceIds: Set<string>;
  pickedReasonIndex: number | null;
  lastDecision: DecisionRecord | null;
}

export const INITIAL_METERS: MetersState = {
  risk: 20,
  friction: 10,
  trust: 50,
};

export const RECRUITER_MISSION: Mission = {
  id: -1,
  planNumber: 0,
  week: 1,
  dayLabel: 'Quick Tour',
  title: 'Recruiter Mode',
  shortTitle: 'Recruiter Tour',
  compactTitle: 'Tour',
  threatLabel: 'Three-Case Quick Tour',
  severity: 'elevated',
  stakes: 'Three short real-world decisions: limiting an AI helper, spotting hidden instructions in an email, and handling a fake helpdesk call.',
  boardExpects: 'Check the clues, question Sentry if needed, and keep the company safe without blocking daily work.',
  briefing: 'A two-minute tour at Severn Valley Logistics across three live cases: an over-asking AI helper, a tricked supplier email, and a suspect helpdesk call.',
  closing: 'Recruiter tour complete.',
  requestIds: ['req-1-1', 'req-2-1', 'req-4-1'],
};

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatNameList(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function formatCredits(count: number): string {
  return pluralise(count, 'credit');
}

export function formatActionLabel(action: ActionType): string {
  if (action === 'time-limited') return 'Time-limited';
  return action.charAt(0).toUpperCase() + action.slice(1);
}

export function getOptionLabel(option: Pick<DecisionOption, 'action' | 'label'>): string {
  return option.label || formatActionLabel(option.action);
}

export function formatRequestLabel(req?: Pick<Request, 'from' | 'scenarioLabel'>, fallback = 'Unknown'): string {
  if (!req) return fallback;
  return req.scenarioLabel ? `${req.from}: ${req.scenarioLabel}` : req.from;
}

function findRawRequestById(id: string): Request | undefined {
  return (
    GAME_DATA.requests.find((r) => r.id === id) ||
    CAMBRIAN_WATER_REQUESTS.find((r) => r.id === id)
  );
}

const UNRELIABLE_SENTRY_REQUEST_IDS = new Set<string>(
  [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS]
    .filter((r) => !r.sentry.reliable)
    .map((r) => r.id)
);

const EXTRA_IDENTITY_NAMES: Record<string, string> = {
  'dev-019': 'Lead Developer',
  'helpdesk-ops-03': 'Helpdesk Operator',
};

function getReadableIdentityName(id: string, company?: CompanyPack): string | undefined {
  const identity = GAME_DATA.identities.find((i) => i.id === id);
  if (identity) {
    return company ? reskinIdentity(identity, company).name : identity.name;
  }
  const extra = EXTRA_IDENTITY_NAMES[id];
  return extra && company ? reskinText(extra, company) : extra;
}

export function formatReadableRequestLabel(
  req?: Pick<Request, 'from' | 'scenarioLabel'>,
  fallback = 'Unknown',
  company?: CompanyPack
): string {
  if (!req) return fallback;
  const actor = getReadableIdentityName(req.from, company) || req.from;
  if (!req.scenarioLabel) return actor;
  const label = company ? reskinText(req.scenarioLabel, company) : req.scenarioLabel;
  if (
    actor.toLowerCase().includes('template') &&
    label.toLowerCase().includes('template')
  ) {
    return actor;
  }
  return `${actor}: ${label}`;
}

export function formatBreachEventText(
  req?: Pick<Request, 'from' | 'scenarioLabel'>,
  company?: CompanyPack
): string {
  if (!req) return 'The breach happened during an earlier case.';
  const label = req.scenarioLabel
    ? company
      ? reskinText(req.scenarioLabel, company)
      : req.scenarioLabel
    : '';
  if (!label) {
    return `The breach happened during the ${formatReadableRequestLabel(req, 'Unknown', company)} case.`;
  }
  if (label.includes('#')) {
    return `The breach happened during ${label}.`;
  }
  if (/^template:\s*/i.test(label)) {
    const clean = label.replace(/^template:\s*/i, '');
    return `The breach happened during the ${clean} template request.`;
  }
  if (/\bcall$/i.test(label)) {
    return `The breach happened during the ${label}.`;
  }
  return `The breach happened during the ${label} request.`;
}

export function formatTokenDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value || '';
  const day = getPart('day');
  const month = getPart('month');
  const year = getPart('year');
  const hour = getPart('hour');
  const minute = getPart('minute');

  if (!day || !month || !year || !hour || !minute) return isoString;
  return `${day} ${month} ${year}, ${hour}:${minute} UK time`;
}

export function formatTokenActingFor(actingFor: string, company?: CompanyPack): string {
  const appOnlyMatch = actingFor.match(/^app-only\s*\(sponsor:\s*([^)]+)\)$/i);
  if (appOnlyMatch) {
    const sponsorId = appOnlyMatch[1].trim();
    const sponsorName = getReadableIdentityName(sponsorId, company);
    if (sponsorName) {
      return `Acting on its own, with the ${sponsorName} responsible`;
    }
    return `Acting on its own, with ${sponsorId} responsible`;
  }

  const annotatedMatch = actingFor.match(/^([a-z0-9-]+)\s*\((.+)\)$/i);
  if (annotatedMatch) {
    const id = annotatedMatch[1].trim();
    const rawNote = annotatedMatch[2].trim();
    const name = getReadableIdentityName(id, company);
    const noteBase = rawNote.replace(/high-access target/i, 'high-access account');
    const note = company ? reskinText(noteBase, company) : noteBase;
    if (name) {
      const displayActor = id === 'dev-019' ? `${name} (${id})` : name;
      return `${displayActor} - ${note}`;
    }
    return `${id} - ${note}`;
  }

  const plainName = getReadableIdentityName(actingFor.trim(), company);
  if (plainName) {
    return `${plainName} (${actingFor.trim()})`;
  }

  return company ? reskinText(actingFor, company) : actingFor;
}

export function formatTokenSubject(subject: string, company?: CompanyPack): string {
  const trimmed = subject.trim();
  const plainName = getReadableIdentityName(trimmed, company);
  if (plainName) {
    return `${plainName} (${trimmed})`;
  }

  const annotatedMatch = trimmed.match(/^([a-z0-9-]+)\s*\((.+)\)$/i);
  if (annotatedMatch) {
    const id = annotatedMatch[1].trim();
    const name = getReadableIdentityName(id, company);
    if (name) {
      return `${name} (${id})`;
    }
  }

  return company ? reskinText(subject, company) : subject;
}

export function clampMeter(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function evaluateEnding(
  meters: MetersState,
  breachOccurred = false,
  company: CompanyPack = getCompanyPack('severn-valley-logistics')
): EndingResult {
  const bar = company.trustedLeadBar;

  if (breachOccurred || meters.risk >= 100) {
    return {
      id: 'breach',
      title: 'Breach',
      verdictTag: 'Security Breach',
      description: `Risk hit 100/100 and an attacker broke into ${company.name}. Emergency response is underway and the board has been called in.`,
      tone: 'breach',
    };
  }
  if (meters.risk >= 55) {
    const desc =
      meters.friction <= 30
        ? `Staff faced few delays (${meters.friction}/100), but saying yes too easily pushed risk up to ${meters.risk}/100. The board wants tighter limits before the next check.`
        : `Saying yes to risky requests pushed risk to ${meters.risk}/100 while delays reached ${meters.friction}/100, leaving important accounts exposed.`;
    return {
      id: 'too-open',
      title: 'Too Open',
      verdictTag: 'Board Verdict: Too Much Risk',
      description: desc,
      tone: 'danger',
    };
  }
  if (meters.friction >= 65) {
    return {
      id: 'locked-down',
      title: 'Locked Down',
      verdictTag: 'Board Verdict: Work Stalled',
      description: `Risk stayed low (${meters.risk}/100), but blocking too many requests drove work delays to ${meters.friction}/100. Frustrated teams stalled and complained to the board.`,
      tone: 'warn',
    };
  }
  if (meters.risk <= bar.risk && meters.friction <= bar.friction && meters.trust >= bar.trust) {
    return {
      id: 'trusted-lead',
      title: 'Trusted Lead',
      verdictTag: 'Board Verdict: Trusted Lead',
      description: `Risk stayed low (${meters.risk}/100), teams kept working smoothly (delays ${meters.friction}/100), and board trust reached ${meters.trust}/100. You met ${company.name}'s targets with clear, balanced security calls.`,
      tone: 'good',
    };
  }

  let mixedDesc: string;
  if (meters.friction > bar.friction && meters.risk <= bar.risk) {
    mixedDesc = `You stopped a breach and kept risk low (${meters.risk}/100), though several cautious refusals pushed work delays to ${meters.friction}/100. Trimming permissions or calling back instead of saying no outright will build more board trust (${meters.trust}/100).`;
  } else if (meters.risk > bar.risk) {
    mixedDesc = `You kept work moving without a breach, though risk crept up to ${meters.risk}/100 (delays ${meters.friction}/100). Trimming permissions and checking urgent messages will raise board trust (${meters.trust}/100).`;
  } else {
    mixedDesc = `You got ${company.name} through the campaign without a breach (risk ${meters.risk}/100, delays ${meters.friction}/100), with room to sharpen your calls and raise board trust (${meters.trust}/100).`;
  }

  return {
    id: 'holding-the-line',
    title: 'Holding the Line',
    verdictTag: 'Board Verdict: Passing Grade',
    description: mixedDesc,
    tone: 'mixed',
  };
}

export function evaluateBoardMeeting(params: {
  week: number;
  company: CompanyPack;
  currentMeters: MetersState;
  weekStartMeters: MetersState;
  weekDecisions: DecisionRecord[];
  carryOverFlags: CarryOverFlagId[];
}): BoardMeetingResult {
  const { week, company, currentMeters, weekStartMeters, weekDecisions, carryOverFlags } = params;

  const meterDeltas: MeterChanges = {
    risk: currentMeters.risk - weekStartMeters.risk,
    friction: currentMeters.friction - weekStartMeters.friction,
    trust: currentMeters.trust - weekStartMeters.trust,
  };

  const totalDecisions = weekDecisions.length;
  const soundDecisions = weekDecisions.filter((d) => d.grade === 'best' || d.grade === 'good').length;
  const soundRatio = totalDecisions > 0 ? soundDecisions / totalDecisions : 0;

  const riskSurgeThreshold =
    company.boardStrictness === 'strictest'
      ? 10
      : company.boardStrictness === 'strict'
        ? 12
        : 15;

  const isStrictFca = company.boardStrictness === 'strict';
  const isStrictest = company.boardStrictness === 'strictest';
  const slaDelayThreat = isStrictest
    ? currentMeters.friction >= company.trustedLeadBar.friction + 3 || meterDeltas.friction >= 12
    : isStrictFca &&
      (currentMeters.friction >= company.trustedLeadBar.friction + 5 || meterDeltas.friction >= 15);

  let trustAdjustment = 0;
  if (meterDeltas.risk > riskSurgeThreshold) {
    if (company.boardStrictness === 'lenient') {
      trustAdjustment = -3; // Softened from -5 for a lenient board
    } else if (company.boardStrictness === 'standard') {
      trustAdjustment = -5;
    } else if (isStrictFca) {
      trustAdjustment = -7;
    } else {
      trustAdjustment = -9;
    }
  } else if (slaDelayThreat) {
    trustAdjustment = isStrictest ? -6 : -4;
  } else if (soundRatio >= 0.75) {
    trustAdjustment = isStrictest ? 3 : isStrictFca ? 4 : 5;
  } else if (soundRatio >= 0.6) {
    trustAdjustment = isStrictFca || isStrictest ? 2 : 3;
  }

  // Additional penalty on strict/strictest boards when both risk surged AND delays threaten operations
  if (meterDeltas.risk > riskSurgeThreshold && slaDelayThreat) {
    trustAdjustment -= isStrictest ? 3 : 2;
  }
  // Extra scrutiny on strictest NIS essential-service board when multiple knock-on risks remain open
  if (isStrictest && carryOverFlags.length >= 2 && trustAdjustment <= 0) {
    trustAdjustment -= 1;
  }

  const trustAfter = clampMeter(currentMeters.trust + trustAdjustment);
  const budgetGranted = trustAfter >= 65 ? 4 : trustAfter >= 45 ? 3 : 2;

  const hasM5 = company.missionIds.includes(5);
  const hasM8 = company.missionIds.includes(8);
  const hasM10 = company.missionIds.includes(10);
  const hasM11 = company.missionIds.includes(11);
  const weekThemes: Record<number, string> = {
    1: 'AI helpers, outside tickets, and helpdesk checks',
    2: hasM5
      ? 'short-term admin access, rogue OAuth apps, and quarterly access reviews'
      : 'short-term admin access and quarterly access reviews',
    3: hasM8
      ? 'starters, movers, leavers, and sign-in prompt spam (MFA fatigue)'
      : 'starters, movers, and leavers',
    4: hasM11
      ? 'device login keys (passkeys), temporary supplier access, and leaked service-account secrets'
      : hasM10
        ? 'device login keys (passkeys) and temporary supplier access'
        : 'device login key (passkey) rollout',
    5: 'company-wide access rules',
  };
  const weekTopic = weekThemes[week] || 'identity and access controls';

  let boardComment: string;
  if (isStrictest) {
    if (meterDeltas.risk > riskSurgeThreshold && slaDelayThreat) {
      boardComment = `Risk rose by ${pluralise(meterDeltas.risk, 'point')} and work delays hit ${currentMeters.friction}/100 in Week ${week}, jeopardising ${company.name}'s duties as an operator of essential services under NIS Regulations 2018 and NCSC Cyber Assessment Framework (CAF). The board demands immediate remediation on ${weekTopic} to protect treatment plant continuity.`;
    } else if (meterDeltas.risk > riskSurgeThreshold) {
      boardComment = `Risk jumped by ${pluralise(meterDeltas.risk, 'point')} in Week ${week}, exposing ${company.name} to enforcement under NIS Regulations 2018 for operators of essential services. Tighten NCSC Cyber Assessment Framework (CAF) controls on ${weekTopic} immediately and safeguard treatment plant continuity.`;
    } else if (slaDelayThreat) {
      boardComment = `Risk stayed contained in Week ${week}, but work delays (${currentMeters.friction}/100) hit treatment plant continuity and essential operations monitored under NIS Regulations 2018 and the NCSC Cyber Assessment Framework (CAF). Use scoped OT jump-hosts, short-term windows, and callbacks instead of blanket blocks.`;
    } else if (trustAdjustment >= 3 && currentMeters.friction <= company.trustedLeadBar.friction) {
      boardComment = `Strong Week ${week} on ${weekTopic} at ${company.name}. You kept risk controlled (${currentMeters.risk}/100), upheld our NIS Regulations 2018 duties as operators of essential services, maintained treatment plant continuity, and met NCSC Cyber Assessment Framework (CAF) targets. The board approved ${formatCredits(budgetGranted)} for security tools.`;
    } else {
      boardComment = `Steady Week ${week} covering ${weekTopic}. Treatment plant continuity and NIS Regulations 2018 duties for operators of essential services held, with room to tighten NCSC Cyber Assessment Framework (CAF) controls and cut operational delays. The board approved ${formatCredits(budgetGranted)} for upcoming security tools.`;
    }
  } else if (isStrictFca) {
    if (meterDeltas.risk > riskSurgeThreshold && slaDelayThreat) {
      boardComment = `Risk rose by ${pluralise(meterDeltas.risk, 'point')} and work delays hit ${currentMeters.friction}/100 in Week ${week}, putting ${company.name}'s important business services outside FCA operational resilience impact tolerances. The board demands immediate remediation on ${weekTopic}, full audit trails, and restored payment clearing continuity.`;
    } else if (meterDeltas.risk > riskSurgeThreshold) {
      boardComment = `Risk jumped by ${pluralise(meterDeltas.risk, 'point')} in Week ${week}, threatening FCA operational resilience across our important business services. The board expects tighter controls and verifiable audit trails on ${weekTopic} before the next review.`;
    } else if (slaDelayThreat) {
      boardComment = `Risk stayed contained in Week ${week}, but work delays (${currentMeters.friction}/100) threatened payment clearing continuity and FCA impact tolerances for important business services. Use scoped permissions, short-term windows, and callbacks instead of blanket blocks.`;
    } else if (trustAdjustment >= 4 && currentMeters.friction <= company.trustedLeadBar.friction) {
      boardComment = `Strong Week ${week} on ${weekTopic} at ${company.name}. You kept risk controlled (${currentMeters.risk}/100), protected payment clearing continuity within FCA operational resilience impact tolerances, and maintained clear audit trails for important business services. The board approved ${formatCredits(budgetGranted)} for security tools.`;
    } else {
      boardComment = `Steady Week ${week} covering ${weekTopic}. Important business services remained within FCA operational resilience impact tolerances and payment clearing continuity held, with room to strengthen audit trails and controls. The board approved ${formatCredits(budgetGranted)} for upcoming security tools.`;
    }
  } else if (meterDeltas.risk > riskSurgeThreshold) {
    boardComment =
      company.boardStrictness === 'lenient'
        ? `Risk rose by ${pluralise(meterDeltas.risk, 'point')} in Week ${week}. Since we are still maturing our security habits, we are keeping things fair, but our insurer and customers expect tighter control over ${weekTopic} next week.`
        : `Risk jumped by ${pluralise(meterDeltas.risk, 'point')} in Week ${week}. The board expects quick fixes and tighter checks on ${weekTopic} before the next review.`;
  } else if (trustAdjustment >= 4 && currentMeters.friction <= company.trustedLeadBar.friction) {
    boardComment =
      week === 1
        ? `Great first week at ${company.name}. You kept risk low (${currentMeters.risk}/100) without slowing down daily work, so the board has approved ${formatCredits(budgetGranted)} for security tools.`
        : `Strong Week ${week} on ${weekTopic} at ${company.name}. Risk stayed controlled (${currentMeters.risk}/100) with smooth daily work, so the board approved ${formatCredits(budgetGranted)} for your next tools.`;
  } else if (currentMeters.friction >= 50) {
    boardComment = `Risk stayed under control in Week ${week}, but team managers complained about delays (${currentMeters.friction}/100). Try trimming permissions, short-term windows, or callbacks rather than blocking requests outright.`;
  } else {
    boardComment =
      week === 1
        ? `Steady start in Week 1. Daily work kept moving smoothly, and the board has approved ${formatCredits(budgetGranted)} for your next security tools.`
        : `Steady Week ${week} handling ${weekTopic}. Daily work kept moving, and the board has approved ${formatCredits(budgetGranted)} for upcoming security tools.`;
  }

  const openCarryOverSummaries = carryOverFlags.map((flagId) => {
    const meta = reskinCarryOverMeta(CARRY_OVER_FLAG_META[flagId], company);
    return {
      flagId,
      title: meta.title,
      summary: meta.boardSummary,
    };
  });

  return {
    week,
    meterDeltas,
    trustAdjustment,
    budgetGranted,
    soundDecisions,
    totalDecisions,
    boardComment,
    openCarryOverSummaries,
  };
}

export function getEarnedSkills(
  decisions: DecisionRecord[],
  policyLog: PolicyOutcomeRecord[] = []
): string[] {
  const skills: string[] = [];
  const addUnique = (skill: string) => {
    if (!skills.includes(skill)) skills.push(skill);
  };

  for (const d of decisions) {
    const req = findRawRequestById(d.requestId);
    if (!req) continue;

    if (d.grade === 'best') {
      if (req.id.startsWith('req-cw-')) {
        addUnique('Protected operational technology (OT) and treatment-plant continuity under UK NIS Regulations 2018 and NCSC CAF.');
      }
      if (req.missionId === 1) {
        addUnique('Gave AI helpers only the permissions they needed (least privilege) without blocking real work.');
      }
      if (req.escalation.decisionType === 'pattern-approval' && req.missionId === 1) {
        addUnique('Locked a shared 4-bot template to one mailbox instead of opening all company email.');
      }
      if (req.missionId === 2) {
        addUnique('Spotted hidden instructions in outside messages and overruled Sentry when it was misled.');
      }
      if (req.missionId === 4) {
        addUnique('Checked urgent helpdesk sign-in resets using a phone number or contact already saved by the company.');
      }
      if (req.missionId === 14) {
        addUnique('Replaced permanent admin requests with short-term elevation (just-in-time, or JIT) backed by change tickets.');
      }
      if (req.missionId === 5) {
        addUnique('Contained rogue legacy OAuth apps by revoking compromised app secrets, disabling non-MFA test accounts, and tightening app consent.');
      }
      if (req.missionId === 6) {
        addUnique('Removed dormant accounts and split conflicting payment roles (separation of duties) during quarterly reviews.');
      }
      if (req.missionId === 7) {
        addUnique('Synced system access promptly to HR starter, mover, and leaver changes.');
      }
      if (req.missionId === 8) {
        addUnique('Stopped MFA fatigue (push bombing) by blocking suspect logins, resetting stolen passwords, and enabling number matching.');
      }
      if (req.missionId === 9) {
        addUnique('Rolled out phishing-proof device login keys (passkeys) in phases with practical fallback keys for shared devices.');
      }
      if (req.missionId === 10) {
        addUnique('Governed outside supplier guest access with named sponsors, scoped job portals, and automatic contract-end expiry.');
      }
      if (req.missionId === 11) {
        addUnique('Contained leaked static service-account keys by revoking exposed secrets, enforcing IP allowlists, and migrating pipelines to managed identities.');
      }
      if (req.missionId === 12) {
        addUnique('Set balanced company-wide Zero Trust rules that let verified work flow while routing risky cases to a human.');
      }
    }
  }

  if (policyLog.some((p) => p.grade === 'best')) {
    addUnique('Set clear company rules (policies) that protected multiple accounts automatically.');
  }

  return skills;
}

export function createInitialState(companyId: CompanyPackId = 'severn-valley-logistics'): GameState {
  const company = getCompanyPack(companyId);
  return {
    screen: 'title',
    mode: 'campaign',
    companyId: company.id,
    dailyChallenge: null,
    endless: null,
    currentWeek: 1,
    currentMissionId: null,
    currentRequestIndex: 0,
    completedMissionIds: [],
    meters: { ...company.startMeters },
    previousMeters: { ...company.startMeters },
    weekStartMeters: { ...company.startMeters },
    lastMeterDelta: null,
    score: 0,
    breachOccurred: false,
    breachJustTriggered: false,
    breachRequestId: null,
    decisions: [],

    budgetCredits: company.startBudget,
    ownedControls: [],
    team: company.team.map((m) => ({ ...m })),
    activePolicies: {},
    evaluatedPolicyDomains: [],
    policyLog: [],
    carryOverFlags: [],
    boardMeetings: [],
    metersExplained: false,

    unlockedCaseFileIds: [],
    caseFilesReturnScreen: 'title',
    selectedCaseFileId: null,

    checkedEvidenceIds: new Set(),
    pickedReasonIndex: null,
    lastDecision: null,
  };
}

export class GameEngine {
  state: GameState;

  constructor(initialState?: GameState) {
    this.state = initialState || createInitialState();
  }

  getCompany(): CompanyPack {
    return getCompanyPack(this.state.companyId);
  }

  resetToTitle() {
    this.state = createInitialState('severn-valley-logistics');
    this.save();
  }

  openCompanySelect() {
    this.state.screen = 'companies';
    this.save();
  }

  openPractice() {
    this.state.screen = 'practice';
    this.save();
  }

  openAudit() {
    this.state.screen = 'audit';
    this.save();
  }

  applyRouteFromSearch(
    search: string,
    options?: { dailyDateOverride?: string; endlessSeedOverride?: string }
  ): HubRouteScreen {
    const target = resolveInitialScreenFromSearch(search);
    if (target === 'practice') {
      this.openPractice();
    } else if (target === 'audit') {
      this.openAudit();
    } else if (target === 'recruiter') {
      this.startRecruiterMode();
    } else if (target === 'daily') {
      this.startDailyChallenge(options?.dailyDateOverride);
    } else if (target === 'endless') {
      this.startEndlessMode(options?.endlessSeedOverride);
    } else if (target === 'case-files') {
      this.state.caseFilesReturnScreen = 'title';
      this.state.selectedCaseFileId = null;
      this.state.screen = 'case-files';
      this.save();
    } else {
      this.state.screen = 'title';
      this.save();
    }
    return target;
  }

  startDailyChallenge(dateOverride?: string): DailyChallengeSet {
    const daily = createDailyChallenge(dateOverride);
    this.state = createInitialState(daily.companyId);
    this.state.mode = 'daily';
    this.state.dailyChallenge = daily;
    this.state.screen = 'desk';
    this.state.currentMissionId = daily.mission.id;
    this.state.currentRequestIndex = 0;
    this.save();
    return daily;
  }

  startEndlessMode(seedOverride?: string): EndlessShiftState {
    const shift = createEndlessShift(seedOverride);
    this.state = createInitialState(shift.companyId);
    this.state.mode = 'endless';
    this.state.endless = shift;
    this.state.screen = 'desk';
    this.state.currentMissionId = shift.mission.id;
    this.state.currentRequestIndex = 0;
    this.save();
    return shift;
  }

  endEndlessShift(reason: 'manual' | 'breach' = 'manual') {
    if (this.state.mode !== 'endless' || !this.state.endless) return;
    this.state.endless.ended = true;
    this.state.endless.endedReason = reason;
    this.state.screen = 'report';
    this.save();
  }

  selectCompany(companyId: CompanyPackId): boolean {
    const company = getCompanyPack(companyId);
    if (!company.playable) return false;
    this.startCampaign(company.id);
    return true;
  }

  startCampaign(companyId: CompanyPackId = 'severn-valley-logistics') {
    const company = getCompanyPack(companyId);
    const chosenId = company.playable ? company.id : 'severn-valley-logistics';
    this.state = createInitialState(chosenId);
    this.state.mode = 'campaign';
    this.state.currentMissionId = GAME_DATA.missions[0].id;
    this.state.screen = 'command-centre';
    this.save();
  }

  startRecruiterMode() {
    this.state = createInitialState('severn-valley-logistics');
    this.state.mode = 'recruiter';
    this.state.screen = 'desk';
    this.state.currentMissionId = RECRUITER_MISSION.id;
    this.state.currentRequestIndex = 0;
    this.save();
  }

  openCommandCentre() {
    if (this.state.mode !== 'campaign') return;
    this.state.screen = 'command-centre';
    this.save();
  }

  openPolicyBoard() {
    if (this.state.mode !== 'campaign') return;
    this.state.screen = 'policy-board';
    this.save();
  }

  openTeamControls() {
    if (this.state.mode !== 'campaign') return;
    this.state.screen = 'team-controls';
    this.save();
  }

  openCaseFiles(focusCaseFileId: CaseFileId | null = null) {
    if (this.state.screen !== 'case-files') {
      this.state.caseFilesReturnScreen = this.state.screen;
    }
    this.state.selectedCaseFileId = focusCaseFileId;
    this.state.screen = 'case-files';
    this.save();
  }

  selectCaseFile(caseFileId: CaseFileId | null) {
    this.state.selectedCaseFileId = caseFileId;
    this.save();
  }

  closeCaseFiles() {
    const target =
      this.state.caseFilesReturnScreen && this.state.caseFilesReturnScreen !== 'case-files'
        ? this.state.caseFilesReturnScreen
        : 'title';
    this.state.screen = target;
    this.state.selectedCaseFileId = null;
    this.save();
  }

  unlockCaseFileForMission(playableMissionId: number): CaseFile | undefined {
    const caseFile = getCaseFileForMission(playableMissionId);
    if (!caseFile) return undefined;
    if (!this.state.unlockedCaseFileIds.includes(caseFile.id)) {
      this.state.unlockedCaseFileIds.push(caseFile.id);
    }
    return caseFile;
  }

  isCaseFileUnlocked(id: CaseFileId): boolean {
    return this.state.unlockedCaseFileIds.includes(id);
  }

  getCaseFileForCurrentMission(): CaseFile | undefined {
    if (this.state.currentMissionId === null) return undefined;
    return getCaseFileForMission(this.state.currentMissionId);
  }

  getEncounteredCaseFiles(): CaseFile[] {
    return CASE_FILES.filter((cf) => this.state.unlockedCaseFileIds.includes(cf.id));
  }

  getPlayableMissionsForCompany(): Mission[] {
    const company = this.getCompany();
    return company.missionIds
      .map((planNum) => GAME_DATA.missions.find((m) => m.planNumber === planNum))
      .filter((m): m is Mission => Boolean(m))
      .map((m) => reskinMission(m, company));
  }

  getMissionsForWeek(week: number): Mission[] {
    return this.getPlayableMissionsForCompany().filter((m) => m.week === week);
  }

  getNextPlayableMissionInWeek(week: number): number | null {
    const nextMission = this.getMissionsForWeek(week).find(
      (m) => !this.state.completedMissionIds.includes(m.id)
    );
    return nextMission ? nextMission.id : null;
  }

  getNextPlayableMissionId(): number | null {
    const nextMission = this.getPlayableMissionsForCompany().find(
      (m) => !this.state.completedMissionIds.includes(m.id)
    );
    return nextMission ? nextMission.id : null;
  }

  advanceToNextWeek() {
    const nextMissionId = this.getNextPlayableMissionId();
    const nextMission = this.getMission(nextMissionId);
    if (!nextMission) {
      this.state.screen = 'report';
      this.save();
      return;
    }

    this.state.currentWeek = nextMission.week;
    this.state.weekStartMeters = { ...this.state.meters };
    this.state.currentMissionId = nextMission.id;
    this.state.currentRequestIndex = 0;
    this.resetRequestState();

    // Update team members whose old focus is from a completed mission, spreading multiple members across the new week's missions
    const weekMissions = this.getMissionsForWeek(nextMission.week);
    const weekFocuses = weekMissions
      .map((m) => FOCUS_AREAS.find((f) => f.targetMissionId === m.id))
      .filter((f): f is FocusAreaDefinition => Boolean(f));

    if (weekFocuses.length > 0) {
      let assignIdx = 0;
      for (const member of this.state.team) {
        const currentFocusDef = FOCUS_AREAS.find((f) => f.id === member.focusArea);
        if (
          !currentFocusDef ||
          this.state.completedMissionIds.includes(currentFocusDef.targetMissionId)
        ) {
          member.focusArea = weekFocuses[assignIdx % weekFocuses.length].id;
          assignIdx++;
        }
      }
    }

    this.state.screen = 'command-centre';
    this.save();
  }

  launchCurrentMissionBriefing() {
    const nextInWeek = this.getNextPlayableMissionInWeek(this.state.currentWeek);
    if (
      !this.state.currentMissionId ||
      this.state.completedMissionIds.includes(this.state.currentMissionId)
    ) {
      this.state.currentMissionId = nextInWeek;
    }
    if (!this.state.currentMissionId) {
      if (this.getNextPlayableMissionId() !== null) {
        this.runWeekBoardMeeting();
      } else {
        this.state.screen = 'report';
        this.save();
      }
      return;
    }
    this.state.currentRequestIndex = 0;
    this.resetRequestState();
    this.state.screen = 'briefing';
    this.save();
  }

  getMission(id: number | null): Mission | undefined {
    const mission = GAME_DATA.missions.find((m) => m.id === id);
    if (!mission) return undefined;
    return reskinMission(mission, this.getCompany());
  }

  getCurrentMission(): Mission | undefined {
    if (this.state.mode === 'recruiter') {
      return RECRUITER_MISSION;
    }
    if (this.state.mode === 'daily') {
      return this.state.dailyChallenge?.mission;
    }
    if (this.state.mode === 'endless') {
      return this.state.endless?.mission;
    }
    return this.getMission(this.state.currentMissionId);
  }

  getRequestById(id: string, companyIdOverride?: CompanyPackId): Request | undefined {
    const req = findRawRequestById(id);
    if (!req) return undefined;
    const company = companyIdOverride ? getCompanyPack(companyIdOverride) : this.getCompany();
    return reskinRequest(req, company);
  }

  getCurrentRequest(): Request | undefined {
    const mission = this.getCurrentMission();
    if (!mission) return undefined;
    const requestId = mission.requestIds[this.state.currentRequestIndex];
    return this.getRequestById(requestId);
  }

  getIdentityById(id: string): Identity | undefined {
    const identity = GAME_DATA.identities.find((i) => i.id === id);
    if (!identity) return undefined;
    return reskinIdentity(identity, this.getCompany());
  }

  getPolicyById(id: string): Policy | undefined {
    const policy = GAME_DATA.policies.find((p) => p.id === id);
    if (!policy) return undefined;
    return reskinPolicy(policy, this.getCompany());
  }

  getScopeExplanation(scope: string): ScopeExplanation | undefined {
    const info = GAME_DATA.scopeExplanations.find((se) => se.scope === scope);
    if (!info) return undefined;
    return reskinScopeExplanation(info, this.getCompany());
  }

  getEvidenceForRequest(request: Request): Evidence[] {
    const company = this.getCompany();
    return EVIDENCE_DATA.filter((e) => request.evidenceIds.includes(e.id)).map((e) =>
      reskinEvidence(e, company, request.missionId)
    );
  }

  getPolicyAreas(): PolicyDecisionArea[] {
    const company = this.getCompany();
    return getPolicyAreasForCompany(company).map((area) => reskinPolicyArea(area, company));
  }

  getFocusAreas(assignedMemberName?: string): FocusAreaDefinition[] {
    const company = this.getCompany();
    return getFocusAreasForCompany(company).map((focus) =>
      reskinFocusArea(focus, company, assignedMemberName)
    );
  }

  getCarryOverMeta(flagId: CarryOverFlagId): CarryOverFlagMeta {
    return reskinCarryOverMeta(CARRY_OVER_FLAG_META[flagId], this.getCompany());
  }

  getMaxPossibleScore(): number {
    if (this.state.mode === 'recruiter') {
      return RECRUITER_MISSION.requestIds.length * 100;
    }
    if (this.state.mode === 'daily') {
      const count =
        this.state.dailyChallenge?.requestIds.length ?? DAILY_CHALLENGE_REQUEST_COUNT;
      return count * 100;
    }
    if (this.state.mode === 'endless') {
      return Math.max(this.state.decisions.length, 1) * 100;
    }
    const totalRequests = this.getPlayableMissionsForCompany().reduce(
      (sum, m) => sum + m.requestIds.length,
      0
    );
    return totalRequests * 100;
  }

  hasControl(controlId: ControlId): boolean {
    return this.state.ownedControls.includes(controlId);
  }

  buyControl(controlId: ControlId): { ok: boolean; reason?: string } {
    const control = getControlById(controlId);
    if (!control) return { ok: false, reason: 'Control not found.' };
    if (this.hasControl(controlId)) return { ok: false, reason: 'Control already funded.' };
    if (this.state.budgetCredits < control.cost) {
      return { ok: false, reason: `Needs ${formatCredits(control.cost)} (${this.state.budgetCredits} available).` };
    }

    this.state.budgetCredits -= control.cost;
    this.state.ownedControls.push(controlId);

    if (controlId === 'pim') {
      this.state.carryOverFlags = this.state.carryOverFlags.filter((f) => f !== 'standing-admin');
    }
    if (controlId === 'passkeys-admins') {
      this.state.carryOverFlags = this.state.carryOverFlags.filter((f) => f !== 'weak-mfa');
    }
    if (controlId === 'access-review-automation') {
      this.state.carryOverFlags = this.state.carryOverFlags.filter(
        (f) => f !== 'stale-accounts' && f !== 'long-lived-guest'
      );
    }
    if (controlId === 'identity-threat-detection') {
      this.state.carryOverFlags = this.state.carryOverFlags.filter((f) => f !== 'rogue-oauth-app');
    }
    if (controlId === 'secrets-scanning') {
      this.state.carryOverFlags = this.state.carryOverFlags.filter(
        (f) => f !== 'leaked-service-secret'
      );
    }

    this.save();
    return { ok: true };
  }

  assignTeamFocus(memberId: string, focusArea: FocusAreaId): boolean {
    const member = this.state.team.find((m) => m.id === memberId);
    if (!member) return false;
    member.focusArea = focusArea;
    this.save();
    return true;
  }

  getPrimaryTeamMember(): TeamMember | undefined {
    return this.state.team[0];
  }

  getTeamMembersForMission(missionId: number): TeamMember[] {
    const focus = FOCUS_AREAS.find((f) => f.targetMissionId === missionId);
    if (!focus) return [];
    return this.state.team.filter((m) => m.focusArea === focus.id);
  }

  hasTeamFocusForMission(missionId: number): boolean {
    return this.getTeamMembersForMission(missionId).length > 0;
  }

  setPolicy(domainId: PolicyDomainId, choiceId: string): boolean {
    const choice = getPolicyChoice(domainId, choiceId);
    if (!choice) return false;
    this.state.activePolicies[domainId] = choiceId;
    this.save();
    return true;
  }

  getActivePolicyChoice(domainId: PolicyDomainId): PolicyChoiceOption | undefined {
    const choiceId = this.state.activePolicies[domainId];
    if (!choiceId) return undefined;
    const rawArea = getPolicyArea(domainId);
    if (!rawArea) return undefined;
    const area = reskinPolicyArea(rawArea, this.getCompany());
    return area.options.find((o) => o.id === choiceId);
  }

  private evaluatePolicyDomainOnce(domainId: PolicyDomainId): PolicyOutcomeRecord | null {
    if (this.state.mode !== 'campaign') return null;
    if (this.state.evaluatedPolicyDomains.includes(domainId)) return null;

    const choiceId = this.state.activePolicies[domainId];
    if (!choiceId) return null;

    const rawArea = getPolicyArea(domainId);
    if (!rawArea) return null;
    const area = reskinPolicyArea(rawArea, this.getCompany());
    const choice = area.options.find((o) => o.id === choiceId);
    if (!choice) return null;

    this.state.evaluatedPolicyDomains.push(domainId);

    const record: PolicyOutcomeRecord = {
      domainId,
      policyChoiceId: choice.id,
      policyTitle: choice.title,
      grade: choice.grade,
      affectedIdentities: area.affectedIdentities,
      affectedLabel: area.affectedLabel,
      routineSummary: choice.routineSummary,
      meterEffect: { ...choice.meterEffect },
      week: this.state.currentWeek,
    };

    this.state.policyLog.push(record);
    if (choice.setsFlag) {
      this.addCarryOverFlag(choice.setsFlag);
    }

    return record;
  }

  addCarryOverFlag(flagId: CarryOverFlagId) {
    if (!this.state.carryOverFlags.includes(flagId)) {
      this.state.carryOverFlags.push(flagId);
    }
  }

  getMatchingCarryOverFlags(request: Request): CarryOverFlagId[] {
    if (!request.escalation.readsFlags || request.escalation.readsFlags.length === 0) return [];
    return request.escalation.readsFlags.filter((f) => this.state.carryOverFlags.includes(f));
  }

  checkEvidence(evidenceId: string) {
    this.state.checkedEvidenceIds.add(evidenceId);
    this.save();
  }

  hasCheckedEvidence(): boolean {
    return this.state.checkedEvidenceIds.size > 0;
  }

  private computeAdjustedMeters(
    request: Request,
    option: DecisionOption
  ): {
    meters: MeterChanges;
    modifierNotes: string[];
    carryOverAffected: boolean;
  } {
    const company = this.getCompany();
    const meters: MeterChanges = { ...option.meters };
    const modifierNotes: string[] = [];

    // 1. Carry-over effect (light at SVL: +25% risk on risky calls, never makes campaign unwinnable)
    const activeMatchingFlags = this.getMatchingCarryOverFlags(request);
    const carryOverAffected = activeMatchingFlags.length > 0;
    if (carryOverAffected && meters.risk > 0) {
      const amplified = Math.round(meters.risk * company.carryOverMultiplier);
      const extra = Math.max(1, amplified - meters.risk);
      meters.risk += extra;
      const flagName = this.getCarryOverMeta(activeMatchingFlags[0]).title;
      modifierNotes.push(
        `Knock-on risk (${flagName}): risk rose by +${extra} extra because of an earlier mistake.`
      );
    } else if (carryOverAffected && (option.grade === 'best' || option.grade === 'good')) {
      modifierNotes.push('A careful ruling stopped earlier knock-on risk from spreading.');
    }

    // 2. Funded control effects across all 7 controls (Weeks 1 to 5)
    if (
      this.hasControl('agent-permission-guardrails') &&
      (request.missionId === 1 ||
        request.missionId === 5 ||
        request.id === 'req-12-2' ||
        request.id === 'req-12-5' ||
        request.id === 'req-cw-12-6')
    ) {
      if (meters.risk > 0) {
        const cut = Math.min(3, meters.risk - 1);
        if (cut > 0) {
          meters.risk -= cut;
          modifierNotes.push(`AI Helper Guardrails trimmed mistake risk (-${cut} risk).`);
        }
      }
      if ((option.action === 'narrow' || option.action === 'time-limited') && meters.friction > 0) {
        meters.friction = 0;
        modifierNotes.push('AI Helper Guardrails made narrowing access smooth (0 delays).');
      }
    }

    if (
      this.hasControl('identity-threat-detection') &&
      (request.missionId === 2 ||
        request.missionId === 4 ||
        request.missionId === 5 ||
        request.missionId === 7 ||
        request.missionId === 8 ||
        request.missionId === 11 ||
        request.missionId === 12) &&
      meters.risk > 0
    ) {
      const cut = Math.min(2, meters.risk - 1);
      if (cut > 0) {
        meters.risk -= cut;
        modifierNotes.push(`Sign-In Threat Alerts spotted suspicious activity early (-${cut} risk).`);
      }
    }

    if (
      this.hasControl('passkeys-admins') &&
      (request.missionId === 4 ||
        request.missionId === 8 ||
        request.id === 'req-12-1' ||
        request.id === 'req-12-4' ||
        request.id === 'req-12-5' ||
        request.id === 'req-cw-12-6') &&
      meters.risk > 0
    ) {
      const reduced = Math.ceil(meters.risk / 2);
      const saved = meters.risk - reduced;
      meters.risk = reduced;
      if (saved > 0) {
        modifierNotes.push(`Device Login Keys (Passkeys) halved the sign-in takeover risk (-${saved} risk).`);
      }
    }

    if (
      this.hasControl('passkeys-admins') &&
      request.missionId === 9 &&
      (option.action === 'narrow' || option.action === 'time-limited') &&
      meters.friction > 0
    ) {
      const saved = Math.min(2, meters.friction);
      meters.friction -= saved;
      modifierNotes.push(
        `Device Login Keys (Passkeys) gave admins a head start on rollout (-${saved} delays).`
      );
    }

    if (
      this.hasControl('helpdesk-verification') &&
      (request.missionId === 4 ||
        request.missionId === 7 ||
        request.missionId === 8 ||
        request.missionId === 12) &&
      (option.action === 'narrow' || option.action === 'time-limited') &&
      meters.friction > 0
    ) {
      meters.friction = 0;
      modifierNotes.push('Helpdesk Callback Kit removed delays on identity checks (0 delays).');
    }

    if (this.hasControl('pim')) {
      if (option.action === 'time-limited' && meters.friction > 0) {
        meters.friction = 0;
        modifierNotes.push(
          'Short-Term Admin Access (PIM) removed delays on this time-limited ruling (0 delays).'
        );
      }
      if ((request.missionId === 14 || request.id === 'req-12-3' || request.id === 'req-cw-12-6') && meters.risk > 0) {
        const cut = Math.min(2, meters.risk - 1);
        if (cut > 0) {
          meters.risk -= cut;
          modifierNotes.push(`Short-Term Admin Access (PIM) trimmed admin exposure risk (-${cut} risk).`);
        }
      }
    }

    if (
      this.hasControl('access-review-automation') &&
      (request.missionId === 6 || request.missionId === 7 || request.missionId === 10)
    ) {
      if ((option.action === 'narrow' || option.action === 'time-limited') && meters.friction > 0) {
        meters.friction = 0;
        modifierNotes.push('Auto Access Checks made trimming old roles smooth (0 delays).');
      }
      if (meters.risk > 0) {
        const cut = Math.min(2, meters.risk - 1);
        if (cut > 0) {
          meters.risk -= cut;
          modifierNotes.push(`Auto Access Checks flagged stale roles early (-${cut} risk).`);
        }
      }
    }

    if (
      this.hasControl('secrets-scanning') &&
      (request.missionId === 5 ||
        request.missionId === 6 ||
        request.missionId === 7 ||
        request.missionId === 9 ||
        request.missionId === 10 ||
        request.missionId === 11 ||
        request.missionId === 12)
    ) {
      if (meters.risk > 0) {
        const cut = Math.min(2, meters.risk - 1);
        if (cut > 0) {
          meters.risk -= cut;
          modifierNotes.push(`Leaked Password Scanner caught exposed credentials early (-${cut} risk).`);
        }
      }
      if (
        (request.missionId === 11 || request.missionId === 12) &&
        (option.action === 'narrow' || option.action === 'time-limited') &&
        meters.friction > 0
      ) {
        meters.friction = Math.max(0, meters.friction - 1);
        modifierNotes.push('Leaked Password Scanner eased legacy credential clean-up (-1 delay).');
      }
    }

    // 3. Team assignment focus effect (supports single or multi-member teams)
    const matchingMembers =
      this.state.mode === 'campaign' ? this.getTeamMembersForMission(request.missionId) : [];
    if (matchingMembers.length > 0 && (option.grade === 'best' || option.grade === 'good')) {
      const names = formatNameList(matchingMembers.map((m) => m.name));
      if (meters.friction > 0) {
        const saved = Math.min(matchingMembers.length, meters.friction);
        meters.friction = Math.max(0, meters.friction - saved);
        modifierNotes.push(
          `${names}'s weekly focus cut work delays by ${saved} on this request.`
        );
      } else if (option.grade === 'best') {
        modifierNotes.push(
          `${names}'s weekly focus prepared the clues before you ruled.`
        );
      }
    }

    // 4. Endless mode rising wave risk pressure
    if (this.state.mode === 'endless' && this.state.endless) {
      const pressure = getEndlessRiskPressure(this.state.endless.wave);
      if (meters.risk > 0 && pressure.multiplier > 1) {
        const scaled = Math.round(meters.risk * pressure.multiplier);
        const extra = Math.max(pressure.minExtraMistakeRisk, scaled - meters.risk);
        meters.risk += extra;
        modifierNotes.push(
          `Wave ${pressure.wave} pressure (${pressure.label}): risk rose by +${extra} extra.`
        );
      } else if (option.grade !== 'best' && pressure.nonBestFloorRisk > 0) {
        meters.risk += pressure.nonBestFloorRisk;
        modifierNotes.push(
          `Wave ${pressure.wave} pressure (${pressure.label}): non-best call added +${pressure.nonBestFloorRisk} risk.`
        );
      } else if (
        option.grade === 'best' &&
        meters.risk < 0 &&
        Math.abs(meters.risk) > pressure.maxBestRiskRelief
      ) {
        const before = meters.risk;
        meters.risk = -pressure.maxBestRiskRelief;
        modifierNotes.push(
          `Wave ${pressure.wave} pressure (${pressure.label}): high threat trimmed risk relief from ${before} to ${meters.risk}.`
        );
      }
    }

    return { meters, modifierNotes, carryOverAffected };
  }

  makeDecision(action: ActionType) {
    const request = this.getCurrentRequest();
    if (!request) return;

    const option = request.options.find((o) => o.action === action);
    if (!option) return;

    const decisionPoints = option.points;
    const evidenceChecked = this.state.checkedEvidenceIds.size > 0;
    const evidencePoints = evidenceChecked ? 20 : 0;
    const points = decisionPoints + evidencePoints;

    const sentryCaught = !request.sentry.reliable && (option.grade === 'best' || option.grade === 'good');
    const adjusted = this.computeAdjustedMeters(request, option);

    // Check active Lead Policy for this domain
    const domainId = request.escalation.policyDomain;
    const rawArea = getPolicyArea(domainId);
    const area = rawArea ? reskinPolicyArea(rawArea, this.getCompany()) : undefined;
    const activeChoice = this.getActivePolicyChoice(domainId);

    const triggeredFlags =
      this.state.mode === 'campaign' && request.escalation.setsFlags?.[action]
        ? [...request.escalation.setsFlags[action]!]
        : [];

    const record: DecisionRecord = {
      requestId: request.id,
      missionId: request.missionId,
      companyId: this.state.companyId,
      wave: this.state.endless?.wave,
      action,
      actionLabel: getOptionLabel(option),
      points,
      decisionPoints,
      reasonPoints: 0,
      evidencePoints,
      grade: option.grade,
      reasonPicked: false,
      reasonCorrect: false,
      pickedReasonText: '',
      evidenceChecked,
      sentryCaught,
      metersDelta: adjusted.meters,
      modifierNotes: adjusted.modifierNotes,
      appliedPolicyTitle: activeChoice?.title,
      appliedPolicyAffectedIdentities: activeChoice ? area?.affectedIdentities : undefined,
      appliedPolicyNote: activeChoice?.escalationEffectNote,
      carryOverAffected: adjusted.carryOverAffected,
      triggeredCarryOverFlags: triggeredFlags,
    };

    this.state.lastDecision = record;
    this.state.lastMeterDelta = null;
    this.state.breachJustTriggered = false;
    this.state.screen = 'feedback';
    this.save();
  }

  pickReason(index: number) {
    if (!this.state.lastDecision || this.state.lastDecision.reasonPicked) return;
    const request = this.getCurrentRequest();
    if (!request) return;

    const option = request.options.find((o) => o.action === this.state.lastDecision!.action);
    if (!option) return;

    const correct = index === option.correctReasonIndex;
    const reasonPoints = correct ? 20 : 0;
    this.state.lastDecision.reasonPoints = reasonPoints;
    this.state.lastDecision.points += reasonPoints;
    this.state.lastDecision.reasonPicked = true;
    this.state.lastDecision.reasonCorrect = correct;
    this.state.lastDecision.pickedReasonText = option.reasonOptions[index] || '';
    this.state.pickedReasonIndex = index;

    this.state.score += this.state.lastDecision.points;
    this.state.decisions.push(this.state.lastDecision);

    // Evaluate routine policy outcomes for this domain once per week
    const policyOutcome = this.evaluatePolicyDomainOnce(request.escalation.policyDomain);
    const totalDelta: MeterChanges = { ...this.state.lastDecision.metersDelta };
    if (policyOutcome) {
      totalDelta.risk += policyOutcome.meterEffect.risk;
      totalDelta.friction += policyOutcome.meterEffect.friction;
      totalDelta.trust += policyOutcome.meterEffect.trust;
      this.state.lastDecision.modifierNotes.push(
        `Policy "${policyOutcome.policyTitle}" (${policyOutcome.affectedLabel}): ${policyOutcome.routineSummary}`
      );
    }

    // Record carry-over flags set by this decision
    for (const flag of this.state.lastDecision.triggeredCarryOverFlags) {
      this.addCarryOverFlag(flag);
    }

    this.updateMeters(totalDelta);

    if (this.state.mode === 'endless' && this.state.endless) {
      if (this.state.lastDecision.grade === 'best') {
        this.state.endless.currentStreak += 1;
        if (this.state.endless.currentStreak > this.state.endless.bestStreak) {
          this.state.endless.bestStreak = this.state.endless.currentStreak;
        }
      } else {
        this.state.endless.currentStreak = 0;
      }

      if (this.state.meters.risk >= 100 || this.state.breachOccurred) {
        this.endEndlessShift('breach');
        return;
      }

      this.state.endless.requestsCleared += 1;
      this.state.endless.wavesSurvived = Math.floor(
        this.state.endless.requestsCleared / ENDLESS_WAVE_SIZE
      );
    }

    this.save();
  }

  updateMeters(changes: MeterChanges) {
    this.state.previousMeters = { ...this.state.meters };
    this.state.lastMeterDelta = { ...changes };

    this.state.meters.risk = clampMeter(this.state.meters.risk + changes.risk);
    this.state.meters.friction = clampMeter(this.state.meters.friction + changes.friction);
    this.state.meters.trust = clampMeter(this.state.meters.trust + changes.trust);

    if (this.state.meters.risk >= 100) {
      if (!this.state.breachOccurred) {
        this.state.breachJustTriggered = true;
        this.state.breachRequestId = this.state.lastDecision?.requestId || null;
      }
      this.state.breachOccurred = true;
    }
  }

  runWeekBoardMeeting(): BoardMeetingResult {
    const existing = this.state.boardMeetings.find((b) => b.week === this.state.currentWeek);
    if (existing) {
      this.state.screen = 'board-meeting';
      this.save();
      return existing;
    }

    const company = this.getCompany();
    const weekMissionIds = this.getMissionsForWeek(this.state.currentWeek).map((m) => m.id);
    const weekDecisions = this.state.decisions.filter((d) => weekMissionIds.includes(d.missionId));

    const result = evaluateBoardMeeting({
      week: this.state.currentWeek,
      company,
      currentMeters: this.state.meters,
      weekStartMeters: this.state.weekStartMeters,
      weekDecisions,
      carryOverFlags: this.state.carryOverFlags,
    });

    if (result.trustAdjustment !== 0) {
      this.updateMeters({ risk: 0, friction: 0, trust: result.trustAdjustment });
    }
    this.state.budgetCredits += result.budgetGranted;
    this.state.boardMeetings.push(result);
    this.state.screen = 'board-meeting';
    this.save();
    return result;
  }

  getLatestBoardMeeting(): BoardMeetingResult | undefined {
    return this.state.boardMeetings[this.state.boardMeetings.length - 1];
  }

  getDepartmentPosture(): DepartmentPosture[] {
    const departments: DepartmentId[] = [
      'Procurement',
      'People & HR',
      'Finance',
      'IT Operations',
      'Executive',
    ];
    const resolvedIds = new Set(this.state.decisions.map((d) => d.requestId));

    const activeMissions = this.getPlayableMissionsForCompany();
    const activeRequestIds = new Set(activeMissions.flatMap((m) => m.requestIds));

    const allRequestsPool = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];

    return departments.map((dept) => {
      const deptReqs = allRequestsPool.filter(
        (r) => activeRequestIds.has(r.id) && r.escalation.department === dept
      );
      const openEscalations = deptReqs.filter((r) => !resolvedIds.has(r.id)).length;
      const deptDecisions = this.state.decisions.filter((d) =>
        deptReqs.some((r) => r.id === d.requestId)
      );
      const hasFail = deptDecisions.some((d) => d.grade === 'fail');
      const hasPoor = deptDecisions.some((d) => d.grade === 'poor');

      let status: DepartmentPosture['status'] = 'healthy';
      let statusLabel = 'Steady';
      let note =
        openEscalations > 0
          ? `${pluralise(openEscalations, 'request')} waiting across the campaign.`
          : 'All campaign requests handled.';

      if (hasFail) {
        status = 'at-risk';
        statusLabel = 'At Risk';
        note = 'A risky approval left this team more exposed.';
      } else if (hasPoor || openEscalations > 0) {
        status = 'watch';
        statusLabel = openEscalations > 0 ? 'Waiting' : 'Watch';
        note = hasPoor
          ? 'A strict block caused work delays for this team.'
          : `${pluralise(openEscalations, 'request')} waiting across the campaign.`;
      }

      return {
        department: dept,
        status,
        statusLabel,
        openEscalations,
        resolvedCount: deptDecisions.length,
        note,
      };
    });
  }

  getEnding(): EndingResult {
    return evaluateEnding(this.state.meters, this.state.breachOccurred, this.getCompany());
  }

  getScorePercentage(): number {
    if (this.state.mode === 'endless') {
      if (this.state.decisions.length === 0) return 0;
      return Math.round((this.state.score / (this.state.decisions.length * 100)) * 100);
    }
    if (this.state.mode === 'campaign') {
      const campaignFinished =
        this.state.screen === 'report' ||
        this.state.screen === 'breach' ||
        this.getNextPlayableMissionId() === null;
      if (!campaignFinished) {
        if (this.state.decisions.length === 0) return 0;
        return Math.round((this.state.score / (this.state.decisions.length * 100)) * 100);
      }
    }
    const maxScore = this.getMaxPossibleScore();
    return maxScore > 0 ? Math.round((this.state.score / maxScore) * 100) : 0;
  }

  getRank(): RankResult {
    const isEndlessBreach =
      this.state.mode === 'endless' &&
      (this.state.endless?.endedReason === 'breach' ||
        this.state.breachOccurred ||
        this.state.meters.risk >= 100);
    const endingId = isEndlessBreach ? 'breach' : this.getEnding().id;
    return evaluateRank({
      endingId,
      scorePercentage: this.getScorePercentage(),
      companyLevel: this.getCompany().level,
      decisionsCount: this.state.decisions.length,
    });
  }

  getBadges(): BadgeResult[] {
    return evaluateBadges({
      decisions: this.state.decisions,
      missionRequestIds: {
        mission1: this.getMission(1)?.requestIds ?? [],
        mission3: this.getMission(4)?.requestIds ?? [],
        mission7: this.getMission(7)?.requestIds ?? [],
        mission12: this.getMission(12)?.requestIds ?? [],
      },
      unreliableRequestIds: UNRELIABLE_SENTRY_REQUEST_IDS,
    });
  }

  getEarnedBadges(): BadgeResult[] {
    return this.getBadges().filter((b) => b.earned);
  }

  getEarnedSkills(): string[] {
    return getEarnedSkills(this.state.decisions, this.state.policyLog);
  }

  getReportStats() {
    const decisions = this.state.decisions;
    const totalDecisions = decisions.length;
    const checkedEvCount = decisions.filter((d) => d.evidenceChecked).length;
    const evidenceRate = totalDecisions > 0 ? Math.round((checkedEvCount / totalDecisions) * 100) : 0;

    const correctReasons = decisions.filter((d) => d.reasonCorrect).length;
    const reasonRate = totalDecisions > 0 ? Math.round((correctReasons / totalDecisions) * 100) : 0;

    const unreliableDecisions = decisions.filter((d) => {
      const req = findRawRequestById(d.requestId);
      return req && !req.sentry.reliable;
    });
    const sentryCaughtCount = unreliableDecisions.filter((d) => d.sentryCaught).length;

    return {
      totalDecisions,
      checkedEvCount,
      evidenceRate,
      correctReasons,
      reasonRate,
      unreliableTotal: unreliableDecisions.length,
      sentryCaughtCount,
    };
  }

  generateMarkdownReport(): string {
    const company = this.getCompany();
    const meters = this.state.meters;
    const ending = this.getEnding();
    const rank = this.getRank();
    const badges = this.getBadges();
    const earnedBadgesCount = badges.filter((b) => b.earned).length;
    const stats = this.getReportStats();
    const skills = this.getEarnedSkills();
    const maxScore = this.getMaxPossibleScore();

    let md =
      this.state.mode === 'daily'
        ? `# Agent Gate: 2027 Cyber Defence Sim - Daily Challenge Report\n\n`
        : this.state.mode === 'endless'
          ? `# Agent Gate: 2027 Cyber Defence Sim - Endless Shift Report\n\n`
          : `# Agent Gate: 2027 Cyber Defence Sim - End Report\n\n`;
    if (this.state.mode === 'daily' && this.state.dailyChallenge) {
      md += `- **UK Date:** ${this.state.dailyChallenge.dateKey} (${this.state.dailyChallenge.displayDate})\n`;
    }
    if (this.state.mode === 'endless' && this.state.endless) {
      const endless = this.state.endless;
      md += `- **Seed:** ${endless.seed}\n`;
      md += `- **Ended By:** ${
        endless.endedReason === 'breach' || this.state.breachOccurred
          ? 'Security Breach (Risk 100/100)'
          : 'Ended by Player'
      }\n`;
      md += `- **Waves Survived:** ${endless.wavesSurvived}\n`;
      md += `- **Requests Cleared:** ${endless.requestsCleared}\n`;
      md += `- **Best Streak:** ${endless.bestStreak}\n`;
    }
    md += `- **Company:** ${company.name} (${company.levelLabel} - ${company.sector})\n`;
    md += `- **Mode:** ${
      this.state.mode === 'recruiter'
        ? 'Recruiter Mode'
        : this.state.mode === 'daily'
          ? 'Daily Challenge (5 Seeded Cases)'
          : this.state.mode === 'endless'
            ? `Endless Mode (Wave ${this.state.endless?.wave ?? 1})`
            : 'Campaign (Weeks 1 to 5)'
    }\n`;
    md += `- **Ending:** ${ending.title} (${ending.verdictTag}) - ${ending.description}\n`;
    md += `- **Lead Rank:** ${rank.title} (Tier ${rank.tier} of 5) - ${rank.description}\n`;
    md +=
      this.state.mode === 'endless'
        ? `- **Final Score:** ${this.state.score}\n`
        : `- **Final Score:** ${this.state.score} / ${maxScore}\n`;
    md += `- **Risk:** ${meters.risk}/100 (Trusted Lead target: ${company.trustedLeadBar.risk} or less)\n`;
    md += `- **Work Delays (Friction):** ${meters.friction}/100 (Trusted Lead target: ${company.trustedLeadBar.friction} or less)\n`;
    md += `- **Board Trust:** ${meters.trust}/100 (Trusted Lead target: ${company.trustedLeadBar.trust} or more)\n`;
    md += `- **Clues Checked:** ${stats.evidenceRate}% (${stats.checkedEvCount}/${stats.totalDecisions})\n`;
    md += `- **Caught Misled Sentry:** ${stats.sentryCaughtCount}/${stats.unreliableTotal}\n`;
    if (this.state.mode === 'campaign') {
      md += `- **Session Badges Earned:** ${earnedBadgesCount}/${badges.length} (in-session only)\n`;
      md += `- **Credits Left:** ${this.state.budgetCredits}\n`;
    }
    md += `\n`;

    if (this.state.mode === 'campaign') {
      md += `## Session Badges\n\n`;
      md += `Earned ${earnedBadgesCount} of ${badges.length} badges in this session (not saved to browser storage):\n\n`;
      for (const badge of badges) {
        const mark = badge.earned ? 'x' : ' ';
        const statusText = badge.earned ? 'Earned' : 'Not earned';
        md += `- [${mark}] **${badge.title}** (${statusText}, ${badge.progressLabel}): ${badge.description}\n`;
      }
      md += `\n`;
    }

    if (this.state.ownedControls.length > 0) {
      md += `## Security Tools Bought\n\n`;
      for (const controlId of this.state.ownedControls) {
        const ctrl = getControlById(controlId);
        if (ctrl) {
          md += `- **${ctrl.name}** (${formatCredits(ctrl.cost)}): ${ctrl.effect}\n`;
        }
      }
      md += `\n`;
    }

    if (this.state.policyLog.length > 0) {
      md += `## Company Rules Applied\n\n`;
      for (const p of this.state.policyLog) {
        md += `- **${p.policyTitle}** (${p.affectedLabel}): ${p.routineSummary}\n`;
      }
      md += `\n`;
    }

    if (this.state.carryOverFlags.length > 0) {
      md += `## Open Knock-On Risks\n\n`;
      for (const flagId of this.state.carryOverFlags) {
        const meta = this.getCarryOverMeta(flagId);
        md += `- **${meta.title}:** ${meta.boardSummary}\n`;
      }
      md += `\n`;
    }

    if (this.state.unlockedCaseFileIds.length > 0) {
      md += `## Real-World Case Files Encountered\n\n`;
      for (const cf of this.getEncounteredCaseFiles()) {
        const primarySource = cf.sources[0];
        md += `- **${cf.title}** (${cf.dateLabel} - ${cf.threatActor}, linked to Mission ${cf.linkedMission.planNumber}: ${cf.linkedMission.missionTitle})`;
        if (primarySource) {
          md += ` - ${primarySource.publisher}: ${primarySource.url}`;
        }
        md += `\n`;
      }
      md += `\n`;
    }

    md += `## Skills Shown\n\n`;
    if (skills.length > 0) {
      for (const skill of skills) {
        md += `- ${skill}\n`;
      }
    } else {
      md += `- No top security skills were shown in this run.\n`;
    }
    md += `\n`;

    md += `## Case-by-Case Breakdown\n\n`;
    for (const d of this.state.decisions) {
      const req = this.getRequestById(d.requestId, d.companyId);
      const policy = req ? this.getPolicyById(req.policyId) : undefined;
      const refs = req
        ? req.references
            .map((refId) => GAME_DATA.references.find((r) => r.id === refId)?.title)
            .filter(Boolean)
            .join('; ')
        : '';

      md += `### ${d.requestId} - ${formatRequestLabel(req)}\n`;
      md += `- **Decision:** ${d.actionLabel}\n`;
      md += `- **Grade:** ${d.grade}\n`;
      md += `- **Points:** ${d.points}/100\n`;
      md += `- **Reason Given:** ${d.reasonCorrect ? 'Right' : 'Missed'} (${d.pickedReasonText || 'None'})\n`;
      if (d.appliedPolicyTitle) {
        const acctText =
          d.appliedPolicyAffectedIdentities !== undefined
            ? ` (${pluralise(d.appliedPolicyAffectedIdentities, 'account')})`
            : '';
        md += `- **Company Rule Applied:** ${d.appliedPolicyTitle}${acctText}\n`;
      }
      md += `- **Security Rule:** ${policy?.plain || 'N/A'}\n`;
      md += `- **Standards:** ${refs || 'N/A'}\n`;
      md += `- **Clues Checked:** ${d.evidenceChecked ? 'Yes' : 'No'}\n`;
      md += `- **Sentry:** ${req?.sentry.reliable ? 'Reliable' : 'Misled by hidden text'}\n\n`;
    }

    return md;
  }

  next() {
    this.state.lastMeterDelta = null;
    this.state.breachJustTriggered = false;
    this.state.previousMeters = { ...this.state.meters };

    if (this.state.screen === 'command-centre') {
      this.launchCurrentMissionBriefing();
      return;
    }

    if (this.state.screen === 'briefing') {
      this.state.metersExplained = true;
      this.state.screen = 'desk';
    } else if (this.state.screen === 'feedback') {
      if (this.state.mode === 'endless' && this.state.endless) {
        if (this.state.meters.risk >= 100 || this.state.breachOccurred || this.state.endless.ended) {
          this.endEndlessShift(this.state.breachOccurred ? 'breach' : 'manual');
          return;
        }
        const mission = this.getCurrentMission();
        if (mission && this.state.currentRequestIndex < mission.requestIds.length - 1) {
          this.state.currentRequestIndex++;
          this.state.screen = 'desk';
          this.resetRequestState();
        } else {
          const nextWave = this.state.endless.wave + 1;
          prepareEndlessWave(this.state.endless, nextWave);
          this.state.companyId = this.state.endless.companyId;
          this.state.currentMissionId = this.state.endless.mission.id;
          this.state.currentRequestIndex = 0;
          this.state.screen = 'desk';
          this.resetRequestState();
        }
        this.save();
        return;
      }

      const mission = this.getCurrentMission();
      if (mission && this.state.currentRequestIndex < mission.requestIds.length - 1) {
        this.state.currentRequestIndex++;
        this.state.screen = 'desk';
        this.resetRequestState();
      } else if (this.state.mode === 'daily') {
        this.state.screen = 'report';
      } else {
        if (this.state.mode === 'campaign' && mission) {
          if (!this.state.completedMissionIds.includes(mission.id)) {
            this.state.completedMissionIds.push(mission.id);
          }
          this.unlockCaseFileForMission(mission.id);
        }
        this.state.screen = 'summary';
      }
    } else if (this.state.screen === 'summary') {
      if (this.state.mode === 'recruiter' || this.state.mode === 'daily') {
        this.state.screen = 'report';
      } else {
        const nextInWeek = this.getNextPlayableMissionInWeek(this.state.currentWeek);
        if (nextInWeek !== null) {
          this.state.currentMissionId = nextInWeek;
          this.state.currentRequestIndex = 0;
          this.state.screen = 'briefing';
          this.resetRequestState();
        } else if (this.getNextPlayableMissionId() !== null) {
          this.runWeekBoardMeeting();
          return;
        } else {
          this.state.screen = 'report';
        }
      }
    } else if (this.state.screen === 'board-meeting') {
      if (this.getNextPlayableMissionId() !== null) {
        this.advanceToNextWeek();
        return;
      }
      this.state.screen = 'report';
    }
    this.save();
  }

  resetRequestState() {
    this.state.checkedEvidenceIds = new Set();
    this.state.pickedReasonIndex = null;
    this.state.lastDecision = null;
  }

  save() {
    // No browser storage (no localStorage, sessionStorage, IndexedDB, or cookies)
  }
}
