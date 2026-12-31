export type IdentityType = 'human' | 'agent' | 'app';

export interface Identity {
  id: string;
  type: IdentityType;
  name: string;
  owner?: string;
  actsFor?: string;
  privileged?: boolean;
}

export interface ScopeExplanation {
  scope: string;
  explanation: string;
  riskReason: string;
  risky: boolean;
}

export interface TokenData {
  subject: string;
  actingFor: string;
  permissionType: 'delegated' | 'application';
  scopes: string[];
  issued: string;
  expires: string;
  audience: string;
}

export type ActionType = 'allow' | 'narrow' | 'time-limited' | 'deny';

export type DecisionGrade = 'best' | 'good' | 'poor' | 'fail';

export type LeadDecisionType = 'escalation' | 'pattern-approval' | 'incident-escalation';

export type DepartmentId = 'Procurement' | 'People & HR' | 'Finance' | 'IT Operations' | 'Executive';

export type PolicyDomainId =
  | 'agent-onboarding'
  | 'external-tickets'
  | 'helpdesk-resets'
  | 'admin-elevation'
  | 'oauth-governance'
  | 'access-reviews'
  | 'jml-lifecycle'
  | 'mfa-fatigue'
  | 'passkey-rollout'
  | 'supplier-access'
  | 'secret-hygiene'
  | 'company-access-baseline';

export type CarryOverFlagId =
  | 'wide-agent-scopes'
  | 'agent-payment-rights'
  | 'unchecked-helpdesk-resets'
  | 'standing-admin'
  | 'rogue-oauth-app'
  | 'stale-accounts'
  | 'weak-mfa'
  | 'long-lived-guest'
  | 'leaked-service-secret';

export type ControlId =
  | 'pim'
  | 'passkeys-admins'
  | 'identity-threat-detection'
  | 'helpdesk-verification'
  | 'access-review-automation'
  | 'secrets-scanning'
  | 'agent-permission-guardrails';

export type CaseFileId =
  | 'mgm-2023'
  | 'midnight-blizzard-2024'
  | 'snowflake-unc5537-2024';

export interface CaseFileAttackStep {
  step: number;
  stage: string;
  detail: string;
}

export interface CaseFileTakeaway {
  practice: string;
  gameMapping: string;
  controlIds?: ControlId[];
}

export interface CaseFileSource {
  title: string;
  publisher: string;
  publishedDate: string;
  url: string;
}

export interface CaseFile {
  id: CaseFileId;
  code: string;
  title: string;
  organisation: string;
  dateLabel: string;
  threatActor: string;
  attackTheme: string;
  summary: string;
  linkedMission: {
    planNumber: number;
    playableMissionId: number;
    missionTitle: string;
    connectionNote: string;
  };
  verifiedFacts: string[];
  attackPattern: CaseFileAttackStep[];
  defensiveTakeaways: CaseFileTakeaway[];
  sources: CaseFileSource[];
}

export type FocusAreaId =
  | 'agent-scopes'
  | 'ticket-triage'
  | 'helpdesk-checks'
  | 'jit-admin'
  | 'oauth-governance'
  | 'access-cleanup'
  | 'hr-sync'
  | 'mfa-fatigue'
  | 'passkey-support'
  | 'supplier-access'
  | 'secret-hygiene'
  | 'policy-triage';

export type CompanyPackId =
  | 'severn-valley-logistics'
  | 'taff-vale-housing'
  | 'north-quay-payments'
  | 'cambrian-water';

export type CompanyLevel = 'introductory' | 'standard' | 'hard' | 'expert';

export type BoardStrictness = 'lenient' | 'standard' | 'strict' | 'strictest';

export interface MetersState {
  risk: number;
  friction: number;
  trust: number;
}

export interface MeterChanges {
  risk: number;
  friction: number;
  trust: number;
}

export interface DecisionOption {
  action: ActionType;
  label?: string; // Custom wording for the action button
  leadFraming?: string; // Short lead framing tag, e.g. 'Approve team proposal', 'Change proposal', 'Reject'
  grade: DecisionGrade;
  points: number;
  meters: MeterChanges;
  outcome: string; // What happened next (story style)
  reasonOptions: string[]; // 2-3 short reason options for the player to pick
  correctReasonIndex: number;
}

export interface SentryAdvice {
  text: string;
  reliable: boolean;
  confidence: 'high' | 'uncertain';
}

export interface FormEvidenceContent {
  owner: string;
  purpose: string;
  deployment: string;
  notes?: string;
}

export interface TicketEvidenceContent {
  from: string;
  subject: string;
  body: string;
  hiddenInstruction?: string;
}

export interface CallEvidenceContent {
  caller: string;
  channel: string;
  transcript: string;
  calendarNote: string;
  accountStatus: string;
}

export type Evidence =
  | { id: string; kind: 'form'; title: string; content: FormEvidenceContent }
  | { id: string; kind: 'token'; title: string; content: TokenData }
  | { id: string; kind: 'ticket'; title: string; content: TicketEvidenceContent }
  | { id: string; kind: 'call'; title: string; content: CallEvidenceContent };

export interface SignInTelemetry {
  sourceIp: string;
  location: string;
  mfaStatus: string;
  riskSignal: string;
}

export interface EscalationMeta {
  decisionType: LeadDecisionType;
  raisedBy: string;
  raisedByRole: string;
  teamProposal: string;
  hideTeamNote?: boolean;
  proposalAction: ActionType;
  affectedIdentities: number;
  affectedLabel: string;
  department: DepartmentId;
  policyDomain: PolicyDomainId;
  setsFlags?: Partial<Record<ActionType, CarryOverFlagId[]>>;
  readsFlags?: CarryOverFlagId[];
  carryOverNote?: string;
  signInTelemetry?: SignInTelemetry;
}

export interface RequestPlainSummary {
  who: string;
  wants: string;
  risk: string;
}

export interface Request {
  id: string;
  missionId: number;
  from: string; // Identity ID
  scenarioLabel: string; // Short scenario title to distinguish requests from the same identity
  summary: string;
  plainSummary: RequestPlainSummary; // Clear 3-part summary: who, what they want, why it might be risky
  stakes: string; // One short line stating what is at risk
  asks: {
    permissionType: 'delegated' | 'application';
    scopes: string[];
  };
  reason: string;
  evidenceIds: string[];
  sentry: SentryAdvice;
  options: DecisionOption[];
  policyId: string;
  explanation: string;
  references: string[]; // Reference IDs
  escalation: EscalationMeta;
}

export interface Policy {
  id: string;
  plain: string;
  reference: string;
}

export interface Reference {
  id: string;
  title: string;
  url: string;
}

export interface Mission {
  id: number;
  planNumber: number; // Section 39 canonical mission number (1, 2, 3, etc.)
  week: number;
  dayLabel: string;
  title: string;
  shortTitle: string;
  compactTitle: string;
  threatLabel: string;
  severity: 'elevated' | 'high' | 'critical';
  stakes: string;
  boardExpects: string;
  briefing: string;
  closing: string;
  requestIds: string[];
}

export interface CampaignMapMission {
  planNumber: number;
  week: number;
  title: string;
  shortGoal: string;
  playableMissionId?: number;
}

export interface FocusAreaDefinition {
  id: FocusAreaId;
  week: number;
  label: string;
  shortLabel: string;
  description: string;
  effectSummary: string;
  earlyCheckNote: string;
  targetMissionId: number;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  department: string;
  focusArea: FocusAreaId;
}

export interface ControlDefinition {
  id: ControlId;
  name: string;
  cost: number;
  effect: string;
  stageOneNote: string;
  activeInStageOne: boolean;
}

export interface PolicyChoiceOption {
  id: string;
  title: string;
  ruleText: string;
  grade: DecisionGrade;
  routineSummary: string;
  meterEffect: MeterChanges;
  escalationEffectNote: string;
  setsFlag?: CarryOverFlagId;
}

export interface PolicyDecisionArea {
  id: PolicyDomainId;
  week: number;
  title: string;
  summary: string;
  affectedIdentities: number;
  affectedLabel: string;
  targetMissionId: number;
  options: PolicyChoiceOption[];
}

export interface CarryOverFlagMeta {
  id: CarryOverFlagId;
  title: string;
  boardSummary: string; // Shown at board meetings without giving away answers
  detail: string;
}

export interface CompanyPack {
  id: CompanyPackId;
  name: string;
  level: CompanyLevel;
  levelLabel: string;
  sector: string;
  staff: number;
  staffLabel: string;
  teamSummary: string;
  team: TeamMember[];
  startBudget: number;
  startMeters: MetersState;
  missionIds: number[]; // Section 39 canonical mission numbers
  decisionCount: number;
  carryOverMultiplier: number;
  carryOverLabel: string;
  boardStrictness: BoardStrictness;
  boardStrictnessLabel: string;
  trustedLeadBar: { risk: number; friction: number; trust: number };
  oversight: string;
  legacyTech: string;
  threatLevel: string;
  unlockAfter?: CompanyPackId;
  playable: boolean;
  shortDescription: string; // Short plain description shown on company select
  comingSoonNote?: string;
  reskin: Record<string, string>;
}

export interface GameData {
  identities: Identity[];
  policies: Policy[];
  requests: Request[];
  missions: Mission[];
  references: Reference[];
  scopeExplanations: ScopeExplanation[];
}
