import { ControlDefinition } from './types';

export const CONTROLS_CATALOGUE: ControlDefinition[] = [
  {
    id: 'agent-permission-guardrails',
    name: 'AI Helper Guardrails',
    cost: 3,
    effect: 'Flags year-long access passes and blocks company-wide admin edits for AI helpers unless you override it.',
    stageOneNote: 'Active in Week 1: highlights long passes in the Access Pass tab, trims Mission 1 mistake risk by 3, and removes delays when narrowing access.',
    activeInStageOne: true,
  },
  {
    id: 'identity-threat-detection',
    name: 'Sign-In Threat Alerts',
    cost: 3,
    effect: 'Unlocks sign-in activity logs (telemetry) on suspicious requests and warns you if Sentry is being tricked.',
    stageOneNote: 'Active in Week 1: adds Sign-In Activity logs to requests and shows a live warning when outside text misleads Sentry.',
    activeInStageOne: true,
  },
  {
    id: 'helpdesk-verification',
    name: 'Helpdesk Callback Kit',
    cost: 2,
    effect: 'Makes callback and identity checks fast, so verify choices add 0 work delays in helpdesk requests.',
    stageOneNote: 'Active in Week 1: holding a reset to call back or verify in Mission 3 adds 0 work delays.',
    activeInStageOne: true,
  },
  {
    id: 'passkeys-admins',
    name: 'Device Login Keys (Passkeys)',
    cost: 3,
    effect: 'Protects admin accounts with phishing-proof device login keys, halving risk from helpdesk takeover mistakes.',
    stageOneNote: 'Active in Week 1: cuts any risk increase in half if a fake helpdesk reset slips through in Mission 3.',
    activeInStageOne: true,
  },
  {
    id: 'pim',
    name: 'Short-Term Admin Access (PIM)',
    cost: 3,
    effect: 'Replaces permanent admin rights with short-term access (just-in-time, or JIT) and removes delays on time-limited rulings.',
    stageOneNote: 'Removes work delays on time-limited rulings now and clears any always-on admin risk.',
    activeInStageOne: true,
  },
  {
    id: 'access-review-automation',
    name: 'Auto Access Checks',
    cost: 2,
    effect: 'Spots unused accounts and flags when a setup asks for more access than its owner\'s job needs.',
    stageOneNote: 'Adds an owner and access check note on AI helper forms now, and helps with Week 2 access reviews.',
    activeInStageOne: false,
  },
  {
    id: 'secrets-scanning',
    name: 'Leaked Password Scanner',
    cost: 2,
    effect: 'Finds exposed app passwords and shows which accounts used them.',
    stageOneNote: 'Gets password monitoring ready ahead of later leaked-password missions.',
    activeInStageOne: false,
  },
];

export function getControlById(id: ControlDefinition['id']): ControlDefinition | undefined {
  return CONTROLS_CATALOGUE.find((c) => c.id === id);
}
