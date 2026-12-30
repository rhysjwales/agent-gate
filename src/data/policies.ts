import { CarryOverFlagId, CarryOverFlagMeta, PolicyDecisionArea } from './types';

export const POLICY_DECISION_AREAS: PolicyDecisionArea[] = [
  {
    id: 'agent-onboarding',
    title: 'New AI Helper Rules',
    summary: 'Set how Severn Valley Logistics gives access to new AI helpers in Buying, HR, and Finance.',
    affectedIdentities: 6,
    affectedLabel: '6 AI helpers and shared setups',
    targetMissionId: 1,
    options: [
      {
        id: 'agent-least-privilege',
        title: 'Only What Is Needed',
        ruleText: 'Every AI helper needs a named human owner, only the permissions (scopes) its job needs, and a short expiry. Send broader requests to you.',
        grade: 'best',
        routineSummary: 'Handled 3 routine AI helper renewals safely across 6 accounts, keeping access tight.',
        meterEffect: { risk: -2, friction: -1, trust: 2 },
        escalationEffectNote: 'Your rule backed tight access limits across 6 AI helper accounts.',
      },
      {
        id: 'agent-7day-trial',
        title: '7-Day Wide Trial',
        ruleText: 'Approve the software company\'s suggested permissions for 7 days so teams start quickly, then review later.',
        grade: 'good',
        routineSummary: 'Let 3 routine helpers launch fast on 7-day trials, leaving brief extra access across 6 accounts.',
        meterEffect: { risk: 2, friction: -1, trust: 0 },
        escalationEffectNote: 'Your 7-day trial rule kept launches quick, though extra access stayed open for a week.',
      },
      {
        id: 'agent-vendor-defaults',
        title: 'Approve Software Defaults',
        ruleText: 'Auto-approve the software\'s default settings without removing wide company-level permissions.',
        grade: 'fail',
        routineSummary: 'Auto-approved 3 overly wide setups across 6 accounts, creating more risky requests.',
        meterEffect: { risk: 6, friction: -2, trust: -4 },
        escalationEffectNote: 'Your loose software-default rule let overly wide requests build up.',
        setsFlag: 'wide-agent-scopes',
      },
      {
        id: 'agent-freeze-all',
        title: 'Freeze All New AI Helpers',
        ruleText: 'Block all new AI helper setups and renewals across the company until next quarter.',
        grade: 'poor',
        routineSummary: 'Blocked 3 useful team tools across 6 accounts, causing complaints about delays.',
        meterEffect: { risk: -2, friction: 6, trust: -3 },
        escalationEffectNote: 'Your blanket freeze held up genuine team work and raised delays.',
      },
    ],
  },
  {
    id: 'external-tickets',
    title: 'Outside Emails & Tickets',
    summary: 'Set how AI assistants handle emails, web forms, and tickets sent from outside the company.',
    affectedIdentities: 4,
    affectedLabel: '4 ticket-reading AI assistants',
    targetMissionId: 2,
    options: [
      {
        id: 'ticket-untrusted-verify',
        title: 'Check Sensitive Changes First',
        ruleText: 'Let AI assistants summarise outside messages, but make a human double-check bank updates, data exports, or login resets using a phone number or contact already saved by the company.',
        grade: 'best',
        routineSummary: 'Sorted 5 routine supplier emails safely while holding risky changes across 4 assistants.',
        meterEffect: { risk: -2, friction: 0, trust: 2 },
        escalationEffectNote: 'Your check-first rule stopped 4 assistants from running risky changes on their own.',
      },
      {
        id: 'ticket-readonly-escalate',
        title: 'Read-Only, Ask IT for Edits',
        ruleText: 'Let ticket-reading AI helpers read messages only, and send every requested change to IT to handle by hand.',
        grade: 'good',
        routineSummary: 'Blocked automatic edits across 4 assistants, adding a little manual sorting for routine tickets.',
        meterEffect: { risk: -2, friction: 2, trust: 1 },
        escalationEffectNote: 'Your read-only rule prevented silent abuse across 4 assistants with minor extra work.',
      },
      {
        id: 'ticket-auto-urgent',
        title: 'Auto-Run Urgent Tickets',
        ruleText: 'Let AI helpers run urgent outside requests straight away whenever Sentry sounds confident.',
        grade: 'fail',
        routineSummary: 'Let tricked urgent tickets slip past checks across 4 assistants, raising scam risk.',
        meterEffect: { risk: 6, friction: -1, trust: -4 },
        escalationEffectNote: 'Your auto-run rule magnified Sentry\'s bad advice across 4 assistants.',
        setsFlag: 'agent-payment-rights',
      },
      {
        id: 'ticket-disable-triage',
        title: 'Switch Off AI Ticket Sorting',
        ruleText: 'Turn off all AI sorting on outside emails and forms so staff read every message by hand.',
        grade: 'poor',
        routineSummary: 'Turned off AI sorting across 4 assistants, creating a backlog in Buying and HR.',
        meterEffect: { risk: -2, friction: 6, trust: -3 },
        escalationEffectNote: 'Your blanket ban removed helpful sorting and slowed down teams.',
      },
    ],
  },
  {
    id: 'helpdesk-resets',
    title: 'Helpdesk Reset Checks',
    summary: 'Set how Sam Patel checks who is asking before resetting a password or two-step sign-in (MFA).',
    affectedIdentities: 120,
    affectedLabel: '120 staff accounts (14 senior or admin)',
    targetMissionId: 4,
    options: [
      {
        id: 'helpdesk-callback-file',
        title: 'Call Back on a Number on File',
        ruleText: 'Hold high-access password and two-step sign-in resets until Sam confirms identity on a company number already on file or with a manager.',
        grade: 'best',
        routineSummary: 'Verified 4 everyday lockouts across 120 accounts while holding high-access resets for a callback.',
        meterEffect: { risk: -2, friction: 0, trust: 2 },
        escalationEffectNote: 'Your callback rule protected all 120 staff accounts and backed Sam up.',
      },
      {
        id: 'helpdesk-manager-ticket',
        title: 'Require Ticket & Manager OK',
        ruleText: 'Require both an approved IT ticket and written manager approval before resetting passwords or two-step sign-in.',
        grade: 'good',
        routineSummary: 'Blocked fake resets across 120 accounts, adding short waits for genuine lockouts.',
        meterEffect: { risk: -2, friction: 2, trust: 1 },
        escalationEffectNote: 'Your two-approval rule protected senior accounts with moderate wait times.',
      },
      {
        id: 'helpdesk-fast-track-senior',
        title: 'Fast-Track Senior Callers',
        ruleText: 'Let the helpdesk approve urgent resets for senior managers straight away if the voice sounds genuine.',
        grade: 'fail',
        routineSummary: 'Encouraged fast-track resets across 14 senior accounts, leaving helpdesk open to voice clones.',
        meterEffect: { risk: 6, friction: -1, trust: -4 },
        escalationEffectNote: 'Your fast-track rule weakened checks across 14 senior accounts.',
        setsFlag: 'unchecked-helpdesk-resets',
      },
      {
        id: 'helpdesk-in-person-only',
        title: 'Photo ID at Bristol HQ Only',
        ruleText: 'Refuse all remote password and sign-in resets; staff must show photo ID at Bristol HQ reception.',
        grade: 'poor',
        routineSummary: 'Stopped phone scams but left remote drivers and travelling staff stuck across 120 accounts.',
        meterEffect: { risk: -2, friction: 6, trust: -3 },
        escalationEffectNote: 'Your HQ-only rule caused heavy delays for staff working away from Bristol.',
      },
    ],
  },
];

export const CARRY_OVER_FLAG_META: Record<CarryOverFlagId, CarryOverFlagMeta> = {
  'wide-agent-scopes': {
    id: 'wide-agent-scopes',
    title: 'Wide AI Helper Access Still Open',
    boardSummary: 'AI helpers with overly wide permissions or year-long passes are still active, raising the damage if one is misused.',
    detail: 'Because wide AI permissions or year-long passes were approved earlier, later AI mistakes cost 25% more risk at Severn Valley Logistics.',
  },
  'agent-payment-rights': {
    id: 'agent-payment-rights',
    title: 'Exposed Payment & Staff Data Flows',
    boardSummary: 'Unchecked outside tickets gave attackers clues about how finance and HR approvals work.',
    detail: 'Attackers probing Severn Valley after an earlier ticket slip-up make later finance and helpdesk tricks 25% riskier.',
  },
  'unchecked-helpdesk-resets': {
    id: 'unchecked-helpdesk-resets',
    title: 'Easy Helpdesk Reset Reputation',
    boardSummary: 'Approving a reset without a callback showed attackers that urgent calls can slip through.',
    detail: 'Once an unchecked reset works, follow-up helpdesk scams carry higher risk and worry the company\'s insurer.',
  },
  'standing-admin': {
    id: 'standing-admin',
    title: 'Always-On Admin Access Active',
    boardSummary: 'Some accounts still hold permanent admin powers instead of turning them on only when needed.',
    detail: 'You can clear this risk by buying Short-Term Admin Access (PIM).',
  },
};

export function getPolicyArea(id: PolicyDecisionArea['id']): PolicyDecisionArea | undefined {
  return POLICY_DECISION_AREAS.find((p) => p.id === id);
}

export function getPolicyChoice(domainId: PolicyDecisionArea['id'], choiceId: string) {
  const area = getPolicyArea(domainId);
  return area?.options.find((o) => o.id === choiceId);
}
