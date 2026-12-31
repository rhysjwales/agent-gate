import { ControlDefinition } from './types';

export const CONTROLS_CATALOGUE: ControlDefinition[] = [
  {
    id: 'agent-permission-guardrails',
    name: 'AI Helper Guardrails',
    cost: 3,
    effect: 'Flags year-long access passes and blocks company-wide admin or mailbox edits for AI helpers and OAuth apps unless you override it.',
    stageOneNote: 'Active across Weeks 1 to 5: highlights long passes in the Access Pass tab, trims mistake risk in Missions 1, 5, and 12, and removes delays when narrowing access.',
    activeInStageOne: true,
  },
  {
    id: 'identity-threat-detection',
    name: 'Sign-In Threat Alerts',
    cost: 3,
    effect: 'Unlocks sign-in activity logs (telemetry) on every case, warns when hidden text tricks Sentry, and clears rogue OAuth app risk.',
    stageOneNote: 'Active across Weeks 1 to 5: shows Sign-In Activity logs on cases, warns when Sentry is misled, clears rogue OAuth app risk, and trims mistake risk on outside ticket, helpdesk, OAuth, leaver, MFA spam, secret-leak, and finale incidents.',
    activeInStageOne: true,
  },
  {
    id: 'helpdesk-verification',
    name: 'Helpdesk Callback Kit',
    cost: 2,
    effect: 'Makes callback and identity checks fast, so verify choices add 0 work delays on helpdesk, leaver, MFA spam, and finale cases.',
    stageOneNote: 'Active across Weeks 1 to 5: holding a reset or handover to check identity adds 0 work delays in Missions 3, 7, 8, and 12.',
    activeInStageOne: true,
  },
  {
    id: 'passkeys-admins',
    name: 'Device Login Keys (Passkeys)',
    cost: 3,
    effect: 'Protects admin accounts with phishing-proof device login keys, halving takeover risk, clearing weak-MFA risk, and speeding up Week 4 rollout.',
    stageOneNote: 'Active across Weeks 1 to 5: halves risk from helpdesk, MFA spam, and finale sign-in mistakes (Missions 3, 8, and 12), clears weak-MFA risk, and cuts Week 4 passkey rollout delays by 2.',
    activeInStageOne: true,
  },
  {
    id: 'pim',
    name: 'Short-Term Admin Access (PIM)',
    cost: 3,
    effect: 'Replaces permanent admin rights with short-term access (just-in-time, or JIT), clears always-on admin risk, and removes delays on time-limited rulings.',
    stageOneNote: 'Active across Weeks 1 to 5: clears any always-on admin risk immediately, trims Week 2 admin mistake risk by 2, and removes delays on all time-limited rulings.',
    activeInStageOne: true,
  },
  {
    id: 'access-review-automation',
    name: 'Auto Access Checks',
    cost: 2,
    effect: 'Spots unused accounts, HR mismatches, expired supplier guests, and conflicting payment roles (separation of duties) automatically.',
    stageOneNote: 'Active across Weeks 1 to 5: flags extra access on forms, highlights stale accounts, expired suppliers, and role conflicts in Missions 6, 7, and 10, removes clean-up delays, and clears stale-account and guest risks.',
    activeInStageOne: true,
  },
  {
    id: 'secrets-scanning',
    name: 'Leaked Password Scanner',
    cost: 2,
    effect: 'Finds exposed static service keys, shared passwords, and risky OAuth secrets across repos and tickets, and clears leaked service-secret risk.',
    stageOneNote: 'Active across Weeks 1 to 5: clears leaked service-secret risk immediately, adds credential-exposure alerts on shared, OAuth, and service accounts, and trims mistake risk by 2 in Missions 5, 6, 7, 9, 10, 11, and 12.',
    activeInStageOne: true,
  },
];

export function getControlById(id: ControlDefinition['id']): ControlDefinition | undefined {
  return CONTROLS_CATALOGUE.find((c) => c.id === id);
}
