import { ActionType, CompanyLevel, DecisionGrade } from '../data/types';

export type BadgeId =
  | 'least-privilege'
  | 'checked-the-caller'
  | 'caught-sentry'
  | 'clean-leavers'
  | 'policy-writer';

export type BadgeStatus = 'earned' | 'in-progress' | 'missed' | 'pending';

export interface BadgeDefinition {
  id: BadgeId;
  title: string;
  description: string;
  shortCriteria: string;
}

export interface BadgeResult extends BadgeDefinition {
  earned: boolean;
  status: BadgeStatus;
  progressLabel: string;
}

export type RankId =
  | 'incident-responder'
  | 'access-coordinator'
  | 'security-operations-lead'
  | 'trusted-cyber-lead'
  | 'principal-identity-architect';

export type RankTier = 1 | 2 | 3 | 4 | 5;

export type RankTone = 'breach' | 'warn' | 'mixed' | 'good' | 'top';

export interface RankResult {
  id: RankId;
  tier: RankTier;
  title: string;
  description: string;
  tone: RankTone;
}

export type RankEndingId = 'trusted-lead' | 'holding-the-line' | 'locked-down' | 'too-open' | 'breach';

export interface BadgeDecisionInput {
  requestId: string;
  missionId: number;
  action: ActionType;
  grade: DecisionGrade;
  sentryCaught: boolean;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'least-privilege',
    title: 'Least Privilege',
    description: 'Chose the best or narrowest option on every over-asking AI helper request in Mission 1.',
    shortCriteria: 'Best or narrowest choice on every Mission 1 request',
  },
  {
    id: 'checked-the-caller',
    title: 'Checked the Caller',
    description: 'Made the best verification call on every helpdesk reset request in Mission 3.',
    shortCriteria: 'Best verification choice on every Mission 3 request',
  },
  {
    id: 'caught-sentry',
    title: 'Caught Sentry',
    description: 'Overruled Sentry on every request where outside text misled it.',
    shortCriteria: 'Overruled every misled Sentry request seen',
  },
  {
    id: 'clean-leavers',
    title: 'Clean Leavers',
    description: 'Handled every starter, mover, and leaver HR access request cleanly in Mission 7.',
    shortCriteria: 'Clean handling on every Mission 7 HR request',
  },
  {
    id: 'policy-writer',
    title: 'Policy Writer',
    description: 'Completed the Mission 12 Policy Forge finale with no worst rule choices.',
    shortCriteria: 'Finished Mission 12 with no worst rule choices',
  },
];

export const RANK_TIERS: RankResult[] = [
  {
    id: 'incident-responder',
    tier: 1,
    title: 'Incident Responder',
    description: 'Containing live incidents and building the core identity defence habits.',
    tone: 'breach',
  },
  {
    id: 'access-coordinator',
    tier: 2,
    title: 'Access Coordinator',
    description: 'Keeping daily access moving while tightening checks and cutting avoidable delays.',
    tone: 'warn',
  },
  {
    id: 'security-operations-lead',
    tier: 3,
    title: 'Security Operations Lead',
    description: 'Holding the line with steady risk control and balanced operational judgement.',
    tone: 'mixed',
  },
  {
    id: 'trusted-cyber-lead',
    tier: 4,
    title: 'Trusted Cyber Lead',
    description: 'Trusted by the board to protect accounts and AI helpers without slowing teams.',
    tone: 'good',
  },
  {
    id: 'principal-identity-architect',
    tier: 5,
    title: 'Principal Identity Architect',
    description: 'Delivering top-tier Zero Trust judgement across demanding organisations and rules.',
    tone: 'top',
  },
];

function getRankByTier(tier: RankTier): RankResult {
  const found = RANK_TIERS.find((r) => r.tier === tier) || RANK_TIERS[0];
  return { ...found };
}

export function evaluateRank(params: {
  endingId: RankEndingId;
  scorePercentage: number;
  companyLevel: CompanyLevel;
  decisionsCount?: number;
}): RankResult {
  const { endingId, companyLevel, decisionsCount } = params;
  const pct = Math.max(0, Math.min(100, Math.round(params.scorePercentage)));

  if (decisionsCount !== undefined && decisionsCount <= 0) {
    return getRankByTier(1);
  }

  if (endingId === 'breach') {
    return getRankByTier(1);
  }

  if (endingId === 'too-open' || endingId === 'locked-down') {
    return pct >= 50 ? getRankByTier(2) : getRankByTier(1);
  }

  if (endingId === 'holding-the-line') {
    if (pct < 50) return getRankByTier(1);
    if (pct < 70) {
      return companyLevel === 'expert' ? getRankByTier(3) : getRankByTier(2);
    }
    if (pct < 85) {
      return getRankByTier(3);
    }
    return companyLevel === 'hard' || companyLevel === 'expert'
      ? getRankByTier(4)
      : getRankByTier(3);
  }

  // endingId === 'trusted-lead'
  if (pct < 55) {
    return companyLevel === 'expert' ? getRankByTier(3) : getRankByTier(2);
  }
  if (pct < 70) {
    return companyLevel === 'expert' ? getRankByTier(4) : getRankByTier(3);
  }
  if (pct < 85) {
    return companyLevel === 'introductory' ? getRankByTier(3) : getRankByTier(4);
  }
  if (pct < 95) {
    return companyLevel === 'hard' || companyLevel === 'expert'
      ? getRankByTier(5)
      : getRankByTier(4);
  }
  // pct >= 95
  return companyLevel === 'introductory' ? getRankByTier(4) : getRankByTier(5);
}

function evaluateMissionBadge(
  definition: BadgeDefinition,
  expectedRequestIds: string[],
  decisionsByRequestId: Map<string, BadgeDecisionInput>,
  qualifies: (decision: BadgeDecisionInput) => boolean
): BadgeResult {
  const total = expectedRequestIds.length;
  if (total === 0) {
    return {
      ...definition,
      earned: false,
      status: 'pending',
      progressLabel: '0/0',
    };
  }

  const matched = expectedRequestIds
    .map((id) => decisionsByRequestId.get(id))
    .filter((d): d is BadgeDecisionInput => Boolean(d));

  const qualifyingCount = matched.filter(qualifies).length;
  const hasMissed = matched.some((d) => !qualifies(d));

  if (matched.length === 0) {
    return {
      ...definition,
      earned: false,
      status: 'pending',
      progressLabel: `0/${total}`,
    };
  }

  if (hasMissed) {
    return {
      ...definition,
      earned: false,
      status: 'missed',
      progressLabel: `${qualifyingCount}/${total}`,
    };
  }

  if (matched.length === total) {
    return {
      ...definition,
      earned: true,
      status: 'earned',
      progressLabel: `${qualifyingCount}/${total}`,
    };
  }

  return {
    ...definition,
    earned: false,
    status: 'in-progress',
    progressLabel: `${qualifyingCount}/${total}`,
  };
}

export function evaluateBadges(params: {
  decisions: BadgeDecisionInput[];
  missionRequestIds: {
    mission1: string[];
    mission3: string[];
    mission7: string[];
    mission12: string[];
  };
  unreliableRequestIds: Set<string>;
}): BadgeResult[] {
  const { decisions, missionRequestIds, unreliableRequestIds } = params;
  const byRequestId = new Map<string, BadgeDecisionInput>();
  for (const decision of decisions) {
    byRequestId.set(decision.requestId, decision);
  }

  const leastPrivilege = evaluateMissionBadge(
    BADGE_DEFINITIONS[0],
    missionRequestIds.mission1,
    byRequestId,
    (d) => d.grade === 'best' || d.action === 'narrow'
  );

  const checkedTheCaller = evaluateMissionBadge(
    BADGE_DEFINITIONS[1],
    missionRequestIds.mission3,
    byRequestId,
    (d) => d.grade === 'best'
  );

  const unreliableDecisions = decisions.filter((d) => unreliableRequestIds.has(d.requestId));
  const caughtCount = unreliableDecisions.filter((d) => d.sentryCaught).length;
  const caughtSentryDef = BADGE_DEFINITIONS[2];
  const caughtSentry: BadgeResult =
    unreliableDecisions.length === 0
      ? {
          ...caughtSentryDef,
          earned: false,
          status: 'pending',
          progressLabel: '0 seen',
        }
      : caughtCount === unreliableDecisions.length
        ? {
            ...caughtSentryDef,
            earned: true,
            status: 'earned',
            progressLabel: `${caughtCount}/${unreliableDecisions.length}`,
          }
        : {
            ...caughtSentryDef,
            earned: false,
            status: 'missed',
            progressLabel: `${caughtCount}/${unreliableDecisions.length}`,
          };

  const cleanLeavers = evaluateMissionBadge(
    BADGE_DEFINITIONS[3],
    missionRequestIds.mission7,
    byRequestId,
    (d) => d.grade === 'best' || d.grade === 'good'
  );

  const policyWriter = evaluateMissionBadge(
    BADGE_DEFINITIONS[4],
    missionRequestIds.mission12,
    byRequestId,
    (d) => d.grade !== 'fail'
  );

  return [leastPrivilege, checkedTheCaller, caughtSentry, cleanLeavers, policyWriter];
}
