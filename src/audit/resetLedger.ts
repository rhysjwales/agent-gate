import { csvEscape } from './auditorEngine';
import type {
  LedgerVerificationResult,
  ResetCheckInput,
  ResetEvaluationResult,
  ResetLedgerRecord,
  ResetRiskFlag,
  ResetTier,
  VerificationMethod,
} from './types';

export const GENESIS_PREV_HASH = '0'.repeat(64);
export const GENESIS_TICKET_ID = 'GENESIS';
export const GENESIS_OPERATOR_ID = 'system-init';
export const GENESIS_USER_ID = '00000000-0000-4000-8000-000000000000';
export const GENESIS_UPN = 'genesis@severnvalleylogistics.example';

export interface ResetTierRuleSummary {
  tier: ResetTier;
  label: string;
  description: string;
  min_independent_checks: number;
  required_all: readonly VerificationMethod[];
  required_any_one_of: readonly VerificationMethod[];
  require_directory_contact_confirmation: boolean;
}

export const DEFAULT_RESET_POLICY: Record<ResetTier, ResetTierRuleSummary> = {
  standard: {
    tier: 'standard',
    label: 'Standard Staff & Contractors',
    description:
      'At least 2 independent out-of-band checks (Entra Verified ID or out-of-band token, plus independent line-manager callback) and directory contact confirmation from Entra ID or HRIS.',
    min_independent_checks: 2,
    required_all: ['manager_callback'],
    required_any_one_of: ['entra_verified_id', 'out_of_band_token'],
    require_directory_contact_confirmation: true,
  },
  privileged: {
    tier: 'privileged',
    label: 'Privileged Admins, Finance & AI Sponsors',
    description:
      'All 3 checks required (Entra Verified ID with FaceCheck/liveness, independent manager or peer-admin callback, and FIDO2/hardware step-up) plus directory contact confirmation. Weak step-up methods (SMS, voice, email, TOTP) are rejected.',
    min_independent_checks: 3,
    required_all: ['entra_verified_id', 'fido2_step_up'],
    required_any_one_of: ['manager_callback', 'peer_admin_callback'],
    require_directory_contact_confirmation: true,
  },
};

export const VERIFICATION_METHOD_LABELS: Record<VerificationMethod, string> = {
  entra_verified_id: 'Entra Verified ID (FaceCheck)',
  out_of_band_token: 'Out-of-Band Token',
  manager_callback: 'Line-Manager Callback',
  peer_admin_callback: 'Peer-Admin Callback',
  fido2_step_up: 'FIDO2 / Hardware Passkey Step-Up',
};

const STEP_UP_ALIASES: Record<string, VerificationMethod> = {
  fido2: 'fido2_step_up',
  fido2_step_up: 'fido2_step_up',
  'fido2-step-up': 'fido2_step_up',
  hardware: 'fido2_step_up',
  hardware_key: 'fido2_step_up',
  security_key: 'fido2_step_up',
  passkey: 'fido2_step_up',
  out_of_band_token: 'out_of_band_token',
  'out-of-band-token': 'out_of_band_token',
  out_of_band: 'out_of_band_token',
  oob: 'out_of_band_token',
};

// Pure TypeScript SHA-256 (FIPS 180-4) for synchronous deterministic offline hash chaining
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8ToBytes(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

export function sha256Hex(message: string): string {
  const bytes = utf8ToBytes(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function canonicalStringify(record: Omit<ResetLedgerRecord, 'entry_hash'>): string {
  const keys = Object.keys(record).sort();
  const ordered: Record<string, unknown> = {};
  for (const key of keys) {
    ordered[key] = (record as Record<string, unknown>)[key];
  }
  return JSON.stringify(ordered);
}

export function computeRecordHash(
  record: Omit<ResetLedgerRecord, 'entry_hash'>
): string {
  return sha256Hex(canonicalStringify(record));
}

export function normaliseStepUpMethod(
  raw: string | undefined
): { method: VerificationMethod | null; rejected: string | null } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'none') {
    return { method: null, rejected: null };
  }
  const key = trimmed.toLowerCase();
  const resolved = STEP_UP_ALIASES[key];
  if (resolved) {
    return { method: resolved, rejected: null };
  }
  return { method: null, rejected: trimmed };
}

function orderedUniqueMethods(methods: readonly VerificationMethod[]): VerificationMethod[] {
  const seen = new Set<VerificationMethod>();
  const out: VerificationMethod[] = [];
  for (const method of methods) {
    if (!seen.has(method)) {
      seen.add(method);
      out.push(method);
    }
  }
  return out;
}

export function evaluateResetCheck(input: ResetCheckInput): ResetEvaluationResult {
  const tierRule = DEFAULT_RESET_POLICY[input.policy_tier];
  const rawCompleted: VerificationMethod[] = [];

  if (input.entra_verified_id) rawCompleted.push('entra_verified_id');
  if (input.out_of_band_token) rawCompleted.push('out_of_band_token');
  if (input.manager_callback) rawCompleted.push('manager_callback');
  if (input.peer_admin_callback) rawCompleted.push('peer_admin_callback');

  const { method: stepUpMethod, rejected: rejectedStepUp } = normaliseStepUpMethod(
    input.step_up_method
  );
  if (stepUpMethod) {
    rawCompleted.push(stepUpMethod);
  }

  const checksCompleted = orderedUniqueMethods(rawCompleted);
  const completedSet = new Set(checksCompleted);
  const checksRequired = orderedUniqueMethods([
    ...tierRule.required_all,
    ...tierRule.required_any_one_of,
  ]);

  const failures: string[] = [];

  if (
    tierRule.require_directory_contact_confirmation &&
    !input.directory_contact_confirmed
  ) {
    failures.push(
      'Directory contact confirmation is required (callback details must be sourced from Entra ID or HRIS, never from the caller).'
    );
  }

  if (rejectedStepUp !== null) {
    failures.push(
      `Unsupported or phishable step-up method '${rejectedStepUp}' is not permitted.`
    );
  }

  const missingAll = tierRule.required_all.filter((m) => !completedSet.has(m));
  if (missingAll.length > 0) {
    failures.push(`Missing mandatory check(s): ${missingAll.join(', ')}.`);
  }

  if (
    tierRule.required_any_one_of.length > 0 &&
    !tierRule.required_any_one_of.some((m) => completedSet.has(m))
  ) {
    failures.push(
      `At least one of [${tierRule.required_any_one_of.join(' or ')}] is required.`
    );
  }

  if (completedSet.size < tierRule.min_independent_checks) {
    failures.push(
      `Tier '${input.policy_tier}' requires at least ${tierRule.min_independent_checks} independent out-of-band check(s); only ${completedSet.size} completed.`
    );
  }

  if (failures.length > 0) {
    const highRiskSocialEngineering =
      !input.directory_contact_confirmed ||
      rejectedStepUp !== null ||
      (input.policy_tier === 'privileged' && completedSet.size <= 1);
    const riskFlag: ResetRiskFlag = highRiskSocialEngineering
      ? 'high-risk-social-engineering'
      : 'policy-gap';

    return {
      outcome: 'DENIED',
      risk_flag: riskFlag,
      checks_required: checksRequired,
      checks_completed: checksCompleted,
      denial_reason: failures.join(' '),
    };
  }

  return {
    outcome: 'APPROVED',
    risk_flag: 'none',
    checks_required: checksRequired,
    checks_completed: checksCompleted,
    denial_reason: null,
  };
}

function deriveSyntheticUserId(upn: string, sequence: number): string {
  const hash = sha256Hex(`${upn.toLowerCase()}:${sequence}`);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function createSignedRecord(
  payload: Omit<ResetLedgerRecord, 'entry_hash'>
): ResetLedgerRecord {
  const entry_hash = computeRecordHash(payload);
  return {
    ...payload,
    entry_hash,
  };
}

export function createSampleResetLedger(): ResetLedgerRecord[] {
  const records: ResetLedgerRecord[] = [];

  const genesis = createSignedRecord({
    schema_version: '1.0.0',
    sequence: 1,
    timestamp_utc: '2026-06-15T08:00:00Z',
    ticket_id: GENESIS_TICKET_ID,
    operator_id: GENESIS_OPERATOR_ID,
    target_user_id: GENESIS_USER_ID,
    target_upn: GENESIS_UPN,
    staff_name: 'Ledger Genesis',
    policy_tier: 'standard',
    checks_required: [],
    checks_completed: [],
    directory_contact_confirmed: true,
    verified_id_presentation_ref: null,
    manager_callback_ref: null,
    peer_admin_callback_ref: null,
    step_up_ref: null,
    outcome: 'APPROVED',
    risk_flag: 'none',
    denial_reason: null,
    prev_hash: GENESIS_PREV_HASH,
  });
  records.push(genesis);

  const sampleInputs: ResetCheckInput[] = [
    {
      staff_name: 'Hannah Evans (Operations Analyst)',
      target_upn: 'analyst.ops@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0411',
      operator_id: 'helpdesk.op01',
      policy_tier: 'standard',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: true,
      peer_admin_callback: false,
      directory_contact_confirmed: true,
      step_up_method: 'none',
      verified_id_presentation_ref: 'vid-pres-4410a',
      manager_callback_ref: 'cb-mgr-20260615-0901',
      timestamp_utc: '2026-06-15T09:01:00Z',
    },
    {
      staff_name: 'Gareth Davies (Operations Global Admin)',
      target_upn: 'admin.ops@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0412',
      operator_id: 'helpdesk.op01',
      policy_tier: 'privileged',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: false,
      peer_admin_callback: true,
      directory_contact_confirmed: true,
      step_up_method: 'fido2_step_up',
      verified_id_presentation_ref: 'vid-pres-9f3a2c11',
      peer_admin_callback_ref: 'cb-secadmin-20260615-0912',
      step_up_ref: 'fido2-assert-7741',
      timestamp_utc: '2026-06-15T09:12:00Z',
    },
    {
      staff_name: 'Claire Owen (Finance Director)',
      target_upn: 'finance.director@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0419',
      operator_id: 'helpdesk.op02',
      policy_tier: 'privileged',
      entra_verified_id: false,
      out_of_band_token: false,
      manager_callback: false,
      peer_admin_callback: false,
      directory_contact_confirmed: false,
      step_up_method: 'sms',
      timestamp_utc: '2026-06-15T11:42:00Z',
    },
    {
      staff_name: 'Owen Pritchard (Cloud Platform Admin)',
      target_upn: 'admin.cloud@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0424',
      operator_id: 'helpdesk.op02',
      policy_tier: 'privileged',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: true,
      peer_admin_callback: false,
      directory_contact_confirmed: true,
      step_up_method: 'none',
      verified_id_presentation_ref: 'vid-pres-81cc02',
      manager_callback_ref: 'cb-mgr-20260615-1408',
      timestamp_utc: '2026-06-15T14:08:00Z',
    },
  ];

  let current = records;
  for (const input of sampleInputs) {
    current = appendResetLedgerEntry(current, input).entries;
  }
  return current;
}

export function appendResetLedgerEntry(
  entries: readonly ResetLedgerRecord[],
  input: ResetCheckInput
): { entries: ResetLedgerRecord[]; record: ResetLedgerRecord; evaluation: ResetEvaluationResult } {
  const evaluation = evaluateResetCheck(input);
  const last = entries[entries.length - 1];
  const sequence = last ? last.sequence + 1 : 1;
  const prevHash = last ? last.entry_hash : GENESIS_PREV_HASH;
  const timestamp =
    input.timestamp_utc && input.timestamp_utc.trim().length > 0
      ? input.timestamp_utc.trim()
      : `${new Date().toISOString().slice(0, 19)}Z`;

  const cleanUpn = input.target_upn.trim() || 'staff.member@severnvalleylogistics.example';
  const cleanStaff = input.staff_name.trim() || cleanUpn;
  const cleanTicket = input.ticket_id.trim() || `INC-2026-${String(430 + sequence).padStart(4, '0')}`;
  const cleanOperator = input.operator_id.trim() || 'helpdesk.op01';

  const record = createSignedRecord({
    schema_version: '1.0.0',
    sequence,
    timestamp_utc: timestamp,
    ticket_id: cleanTicket,
    operator_id: cleanOperator,
    target_user_id: deriveSyntheticUserId(cleanUpn, sequence),
    target_upn: cleanUpn,
    staff_name: cleanStaff,
    policy_tier: input.policy_tier,
    checks_required: evaluation.checks_required,
    checks_completed: evaluation.checks_completed,
    directory_contact_confirmed: input.directory_contact_confirmed,
    verified_id_presentation_ref: input.verified_id_presentation_ref?.trim() || null,
    manager_callback_ref: input.manager_callback_ref?.trim() || null,
    peer_admin_callback_ref: input.peer_admin_callback_ref?.trim() || null,
    step_up_ref: input.step_up_ref?.trim() || null,
    outcome: evaluation.outcome,
    risk_flag: evaluation.risk_flag,
    denial_reason: evaluation.denial_reason,
    prev_hash: prevHash,
  });

  return {
    entries: [...entries, record],
    record,
    evaluation,
  };
}

export function verifyResetLedger(
  entries: readonly ResetLedgerRecord[]
): LedgerVerificationResult {
  if (entries.length === 0) {
    return {
      is_valid: false,
      records_checked: 0,
      first_sequence: null,
      last_sequence: null,
      latest_hash: null,
      issues: [{ sequence: 1, reason: 'Ledger is empty; expected genesis record at sequence 1.' }],
    };
  }

  let expectedSeq = 1;
  let expectedPrevHash = GENESIS_PREV_HASH;
  const issues: { sequence: number; reason: string }[] = [];
  let recordsChecked = 0;
  let lastHash: string | null = null;

  for (const record of entries) {
    if (record.sequence !== expectedSeq) {
      issues.push({
        sequence: record.sequence,
        reason: `Sequence mismatch: expected ${expectedSeq}, found ${record.sequence}.`,
      });
      break;
    }
    if (record.prev_hash !== expectedPrevHash) {
      issues.push({
        sequence: record.sequence,
        reason: `Broken prev_hash linkage at sequence ${record.sequence}.`,
      });
      break;
    }
    const { entry_hash, ...withoutHash } = record;
    const recomputed = computeRecordHash(withoutHash);
    if (entry_hash !== recomputed) {
      issues.push({
        sequence: record.sequence,
        reason: `SHA-256 entry_hash mismatch at sequence ${record.sequence}.`,
      });
      break;
    }
    expectedPrevHash = entry_hash;
    lastHash = entry_hash;
    expectedSeq += 1;
    recordsChecked += 1;
  }

  return {
    is_valid: issues.length === 0,
    records_checked: recordsChecked,
    first_sequence: entries[0]?.sequence ?? null,
    last_sequence: entries[recordsChecked - 1]?.sequence ?? null,
    latest_hash: lastHash,
    issues,
  };
}

export function exportResetLedgerJson(
  entries: readonly ResetLedgerRecord[]
): string {
  const verification = verifyResetLedger(entries);
  const payload = {
    schema_version: '1.0.0',
    source_mode: 'in-memory-sample',
    integrity_verified: verification.is_valid,
    records_count: entries.length,
    latest_hash: verification.latest_hash,
    entries,
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function exportResetLedgerCsv(
  entries: readonly ResetLedgerRecord[]
): string {
  const header = [
    'sequence',
    'timestamp_utc',
    'ticket_id',
    'operator_id',
    'staff_name',
    'target_upn',
    'policy_tier',
    'directory_contact_confirmed',
    'checks_completed',
    'outcome',
    'risk_flag',
    'denial_reason',
    'prev_hash',
    'entry_hash',
  ].join(',');

  const rows = entries.map((r) =>
    [
      String(r.sequence),
      r.timestamp_utc,
      r.ticket_id,
      r.operator_id,
      r.staff_name,
      r.target_upn,
      r.policy_tier,
      String(r.directory_contact_confirmed),
      r.checks_completed.join('; '),
      r.outcome,
      r.risk_flag,
      r.denial_reason ?? '',
      r.prev_hash,
      r.entry_hash,
    ]
      .map(csvEscape)
      .join(',')
  );

  return `${[header, ...rows].join('\n')}\n`;
}
