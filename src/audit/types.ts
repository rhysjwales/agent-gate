export type AuditSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type AuditPackId = 'nhi' | 'groups' | 'pim' | 'ca';

export type AuditSubTab = 'auditor' | 'risk-check' | 'pii-sanitiser';

export interface ControlMapping {
  framework: string;
  control_id: string;
  control_name: string;
  citation: string;
}

export interface AuditFinding {
  finding_id: string;
  rule_id: string;
  remediation_id: string;
  pack: AuditPackId;
  severity: AuditSeverity;
  category: string;
  title: string;
  subject_id: string;
  subject_name: string;
  subject_type: string;
  summary: string;
  plain_english_risk: string;
  plain_english_fix: string;
  attack_path: string[];
  evidence: Record<string, unknown>;
  control_mappings: ControlMapping[];
}

export interface PackScoreSummary {
  pack_id: AuditPackId;
  pack_name: string;
  score: number;
  grade: string;
  weight_pct: number;
  finding_count: number;
  rules_evaluated: number;
  total_rules: number;
  severity_counts: Record<AuditSeverity, number>;
}

export interface AuditInventory {
  users: number;
  service_principals: number;
  managed_identities: number;
  agent_blueprints: number;
  oauth2_permission_grants: number;
  app_role_assignments: number;
  groups: number;
  role_assignments: number;
  conditional_access_policies: number;
  auth_methods: number;
}

export interface AuditDataset {
  schema_version: string;
  tool_version: string;
  source_mode: 'demo';
  tenant_id: string;
  tenant_display_name: string;
  primary_domain: string;
  as_of_date: string;
  risk_score: number;
  grade: string;
  posture_rating: string;
  recommended_action_window: string;
  v1_nhi_score: number;
  rules_evaluated: number;
  rules_total: number;
  standards_note: string;
  inventory: AuditInventory;
  pack_scores: PackScoreSummary[];
  findings: AuditFinding[];
}

export interface PackDiffRow {
  pack_id: AuditPackId;
  pack_name: string;
  weight_pct: number;
  baseline_score: number;
  baseline_grade: string;
  current_score: number;
  current_grade: string;
  baseline_findings: number;
  current_findings: number;
  delta_points: number;
}

export interface DiffFindingNote {
  severity: AuditSeverity;
  rule_id: string;
  subject_name: string;
  subject_type: string;
  finding_id: string;
  summary: string;
}

export interface BaselineDiffSummary {
  baseline_as_of: string;
  current_as_of: string;
  baseline_score: number;
  baseline_grade: string;
  current_score: number;
  current_grade: string;
  score_delta: number;
  baseline_findings: number;
  current_findings: number;
  remediated_count: number;
  newly_introduced_count: number;
  persistent_count: number;
  pack_deltas: PackDiffRow[];
  newly_introduced: DiffFindingNote[];
  persistent: DiffFindingNote[];
}

export interface RemediationSpec {
  remediation_id: string;
  rule_id: string;
  action_slug: string;
  required_modules: readonly string[];
  required_scopes: readonly string[];
  impact_summary: string;
  rollback_summary: string;
}

export type ResetTier = 'standard' | 'privileged';

export type VerificationMethod =
  | 'entra_verified_id'
  | 'out_of_band_token'
  | 'manager_callback'
  | 'peer_admin_callback'
  | 'fido2_step_up';

export type VerificationOutcome = 'APPROVED' | 'DENIED';

export type ResetRiskFlag = 'none' | 'policy-gap' | 'high-risk-social-engineering';

export interface ResetLedgerRecord {
  schema_version: '1.0.0';
  sequence: number;
  timestamp_utc: string;
  ticket_id: string;
  operator_id: string;
  target_user_id: string;
  target_upn: string;
  staff_name: string;
  policy_tier: ResetTier;
  checks_required: VerificationMethod[];
  checks_completed: VerificationMethod[];
  directory_contact_confirmed: boolean;
  verified_id_presentation_ref: string | null;
  manager_callback_ref: string | null;
  peer_admin_callback_ref: string | null;
  step_up_ref: string | null;
  outcome: VerificationOutcome;
  risk_flag: ResetRiskFlag;
  denial_reason: string | null;
  prev_hash: string;
  entry_hash: string;
}

export interface ResetCheckInput {
  staff_name: string;
  target_upn: string;
  ticket_id: string;
  operator_id: string;
  policy_tier: ResetTier;
  entra_verified_id: boolean;
  out_of_band_token: boolean;
  manager_callback: boolean;
  peer_admin_callback: boolean;
  directory_contact_confirmed: boolean;
  step_up_method: string;
  verified_id_presentation_ref?: string;
  manager_callback_ref?: string;
  peer_admin_callback_ref?: string;
  step_up_ref?: string;
  timestamp_utc?: string;
}

export interface ResetEvaluationResult {
  outcome: VerificationOutcome;
  risk_flag: ResetRiskFlag;
  checks_required: VerificationMethod[];
  checks_completed: VerificationMethod[];
  denial_reason: string | null;
}

export interface LedgerVerificationResult {
  is_valid: boolean;
  records_checked: number;
  first_sequence: number | null;
  last_sequence: number | null;
  latest_hash: string | null;
  issues: { sequence: number; reason: string }[];
}
