import { el } from '../ui/utils';
import type { Theme } from '../ui/theme';
import {
  SEVERN_VALLEY_AUDIT_DATASET,
  SEVERN_VALLEY_BASELINE_DIFF,
} from './auditorData';
import {
  buildAuditMarkdownReport,
  buildFindingsCsvExport,
  buildFindingsJsonExport,
  countFindingsBySeverity,
  filterAuditorFindings,
  PACK_LABELS,
  SEVERITY_ORDER,
} from './auditorEngine';
import {
  buildPowerShellFilename,
  generateFindingPowerShell,
  generateFullRemediationPack,
  REMEDIATION_SPECS,
} from './powershellRemediation';
import {
  appendResetLedgerEntry,
  createSampleResetLedger,
  DEFAULT_RESET_POLICY,
  exportResetLedgerCsv,
  exportResetLedgerJson,
  VERIFICATION_METHOD_LABELS,
  verifyResetLedger,
} from './resetLedger';
import {
  analyseEntraExport,
  generateEntraJsonReport,
  generateEntraMarkdownReport,
  type RiskSeverity,
} from './entraRiskRules';
import {
  ALL_PII_CATEGORY_IDS,
  restorePiiTokens,
  sanitiseUkPii,
  type PiiCategoryId,
} from './piiRules';
import {
  SAMPLE_ENTRA_HARDENED_EXPORT,
  SAMPLE_ENTRA_TENANT_EXPORT,
  SAMPLE_INCIDENT_LOG,
  SAMPLE_UK_SME_PROMPT,
} from './samples';
import type {
  AuditFinding,
  AuditPackId,
  AuditSeverity,
  AuditSubTab,
  ResetCheckInput,
  ResetLedgerRecord,
  ResetTier,
} from './types';

export interface AuditWorkbenchState {
  activeSubTab: AuditSubTab;
  pendingFocusTab: boolean;

  // Sub-tab 1: Entra AI Identity Auditor
  auditorSeverityFilter: AuditSeverity | 'ALL';
  auditorPackFilter: AuditPackId | 'ALL';
  auditorSearchQuery: string;
  auditorExportFilteredOnly: boolean;
  auditorStatusMessage: string;

  // Dry-Run PowerShell panel
  psMode: 'single' | 'pack';
  selectedFindingId: string;
  psCopyStatus: 'idle' | 'copied' | 'error';

  // Helpdesk Reset Guard Ledger (strictly in memory)
  resetLedger: ResetLedgerRecord[];
  resetForm: {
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
  };
  lastResetBanner: {
    tone: 'ok' | 'danger' | 'warn';
    message: string;
  } | null;

  // Sub-tab 2: Entra Risk Check
  riskRawInput: string;
  riskLocalFileName: string | null;
  riskSeverityFilter: RiskSeverity | 'All';
  riskSearchQuery: string;
  riskCopyStatus: 'idle' | 'copied' | 'error';

  // Sub-tab 3: PII Sanitiser
  piiRawInput: string;
  piiEnabledCategories: Set<PiiCategoryId>;
  piiRestoreInput: string;
  piiCopyStatus: 'idle' | 'copied' | 'error';
  piiRestoreCopyStatus: 'idle' | 'copied' | 'error';
}

export const AUDIT_SUB_TABS: ReadonlyArray<{
  id: AuditSubTab;
  label: string;
  shortDesc: string;
}> = [
  {
    id: 'auditor',
    label: 'Entra AI Auditor',
    shortDesc: 'Demo findings, exports, dry-run PowerShell & reset ledger',
  },
  {
    id: 'risk-check',
    label: 'Entra Risk Check',
    shortDesc: 'Paste or load Entra JSON/CSV exports locally',
  },
  {
    id: 'pii-sanitiser',
    label: 'PII Sanitiser',
    shortDesc: 'Redact UK PII & API tokens locally in browser',
  },
];

export function createInitialAuditState(): AuditWorkbenchState {
  return {
    activeSubTab: 'auditor',
    pendingFocusTab: false,

    auditorSeverityFilter: 'ALL',
    auditorPackFilter: 'ALL',
    auditorSearchQuery: '',
    auditorExportFilteredOnly: false,
    auditorStatusMessage: '',

    psMode: 'single',
    selectedFindingId: SEVERN_VALLEY_AUDIT_DATASET.findings[0]?.finding_id ?? '',
    psCopyStatus: 'idle',

    resetLedger: createSampleResetLedger(),
    resetForm: {
      staff_name: 'Rhiannon Thomas (Payroll Lead)',
      target_upn: 'payroll.lead@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0435',
      operator_id: 'helpdesk.op01',
      policy_tier: 'standard',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: true,
      peer_admin_callback: false,
      directory_contact_confirmed: true,
      step_up_method: 'none',
    },
    lastResetBanner: null,

    riskRawInput: SAMPLE_ENTRA_TENANT_EXPORT,
    riskLocalFileName: 'sample-cymru-tenant-export.json',
    riskSeverityFilter: 'All',
    riskSearchQuery: '',
    riskCopyStatus: 'idle',

    piiRawInput: SAMPLE_UK_SME_PROMPT,
    piiEnabledCategories: new Set<PiiCategoryId>(ALL_PII_CATEGORY_IDS),
    piiRestoreInput: '',
    piiCopyStatus: 'idle',
    piiRestoreCopyStatus: 'idle',
  };
}

export interface AuditWorkbenchCallbacks {
  theme: Theme;
  onToggleTheme: () => void;
  onBackToHub: () => void;
  onRender: () => void;
}

function triggerClientDownload(
  content: string,
  filename: string,
  mimeType: string
): boolean {
  if (
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof document === 'undefined'
  ) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.setAttribute('href', url);
  anchor.setAttribute('download', filename);
  if (document.body && typeof document.body.appendChild === 'function') {
    document.body.appendChild(anchor);
    if (typeof anchor.click === 'function') {
      anchor.click();
    }
    if (typeof document.body.removeChild === 'function') {
      document.body.removeChild(anchor);
    }
  } else if (typeof anchor.click === 'function') {
    anchor.click();
  }
  if (typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
  return true;
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== 'function'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function setControlValue(node: HTMLElement, value: string): void {
  if ('value' in node) {
    (node as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value = value;
  }
  node.setAttribute('value', value);
}

function setCheckboxState(node: HTMLElement, checked: boolean): void {
  if ('checked' in node) {
    (node as HTMLInputElement).checked = checked;
  }
  if (checked) {
    node.setAttribute('checked', '');
  }
}

function severityChipClass(severity: AuditSeverity | RiskSeverity): string {
  const upper = severity.toUpperCase();
  switch (upper) {
    case 'CRITICAL':
      return 'audit-chip audit-chip-critical';
    case 'HIGH':
      return 'audit-chip audit-chip-high';
    case 'MEDIUM':
      return 'audit-chip audit-chip-medium';
    default:
      return 'audit-chip audit-chip-low';
  }
}

function severityCardClass(severity: AuditSeverity | RiskSeverity): string {
  const upper = severity.toUpperCase();
  switch (upper) {
    case 'CRITICAL':
      return 'audit-finding-card audit-finding-critical';
    case 'HIGH':
      return 'audit-finding-card audit-finding-high';
    case 'MEDIUM':
      return 'audit-finding-card audit-finding-medium';
    default:
      return 'audit-finding-card audit-finding-low';
  }
}

function renderAuditorSubTab(
  state: AuditWorkbenchState,
  callbacks: AuditWorkbenchCallbacks
): HTMLElement {
  const dataset = SEVERN_VALLEY_AUDIT_DATASET;
  const diff = SEVERN_VALLEY_BASELINE_DIFF;
  const allFindings = dataset.findings;
  const allCounts = countFindingsBySeverity(allFindings);

  const filteredFindings = filterAuditorFindings(allFindings, {
    severity: state.auditorSeverityFilter,
    pack: state.auditorPackFilter,
    searchQuery: state.auditorSearchQuery,
  });

  const exportFindings = state.auditorExportFilteredOnly
    ? filteredFindings
    : allFindings;
  const exportScopeLabel = state.auditorExportFilteredOnly
    ? `Filtered view (${filteredFindings.length} of ${allFindings.length} findings)`
    : `Full demo tenant audit (${allFindings.length} findings)`;

  const selectedFinding: AuditFinding =
    allFindings.find((f) => f.finding_id === state.selectedFindingId) ??
    allFindings[0];

  const activePowerShell =
    state.psMode === 'single'
      ? generateFindingPowerShell(selectedFinding, dataset)
      : generateFullRemediationPack(
          filteredFindings.length > 0 ? filteredFindings : allFindings,
          dataset
        );

  const selectedSpec = REMEDIATION_SPECS[selectedFinding.remediation_id];

  const searchInput = el('input', {
    id: 'audit-findings-search',
    type: 'search',
    className: 'audit-input',
    placeholder: 'Search rule ID (e.g. NHI-001), subject, scope, or framework...',
    oninput: (ev: Event) => {
      const target = ev.target as HTMLInputElement | null;
      state.auditorSearchQuery = target?.value ?? '';
      callbacks.onRender();
    },
  });
  setControlValue(searchInput, state.auditorSearchQuery);

  const exportScopeCheckbox = el('input', {
    id: 'audit-export-filtered-only',
    type: 'checkbox',
    onchange: (ev: Event) => {
      const target = ev.target as HTMLInputElement | null;
      state.auditorExportFilteredOnly = Boolean(target?.checked);
      callbacks.onRender();
    },
  });
  setCheckboxState(exportScopeCheckbox, state.auditorExportFilteredOnly);

  const psFindingSelect = el(
    'select',
    {
      id: 'audit-ps-finding-select',
      className: 'audit-select',
      'aria-label': 'Choose finding for dry-run PowerShell script',
      onchange: (ev: Event) => {
        const target = ev.target as HTMLSelectElement | null;
        if (target?.value) {
          state.selectedFindingId = target.value;
          state.psMode = 'single';
          state.psCopyStatus = 'idle';
          callbacks.onRender();
        }
      },
    },
    allFindings.map((f) => {
      const option = el(
        'option',
        {
          value: f.finding_id,
          selected: f.finding_id === selectedFinding.finding_id,
        },
        [`[${f.severity}] ${f.rule_id} (${f.remediation_id}) - ${f.subject_name}`]
      );
      return option;
    })
  );
  setControlValue(psFindingSelect, selectedFinding.finding_id);

  // Reset Guard Ledger state & verification
  const ledgerVerification = verifyResetLedger(state.resetLedger);
  const approvedCount = state.resetLedger.filter(
    (r) => r.ticket_id !== 'GENESIS' && r.outcome === 'APPROVED'
  ).length;
  const deniedCount = state.resetLedger.filter(
    (r) => r.outcome === 'DENIED'
  ).length;
  const highRiskCount = state.resetLedger.filter(
    (r) => r.risk_flag === 'high-risk-social-engineering'
  ).length;

  // Reset form inputs
  const rf = state.resetForm;
  const staffNameInput = el('input', {
    id: 'reset-staff-name',
    type: 'text',
    className: 'audit-input',
    placeholder: 'e.g. Rhiannon Thomas (Payroll Lead)',
    oninput: (ev: Event) => {
      rf.staff_name = (ev.target as HTMLInputElement | null)?.value ?? '';
    },
  });
  setControlValue(staffNameInput, rf.staff_name);

  const upnInput = el('input', {
    id: 'reset-target-upn',
    type: 'text',
    className: 'audit-input mono',
    placeholder: 'staff@severnvalleylogistics.example',
    oninput: (ev: Event) => {
      rf.target_upn = (ev.target as HTMLInputElement | null)?.value ?? '';
    },
  });
  setControlValue(upnInput, rf.target_upn);

  const ticketInput = el('input', {
    id: 'reset-ticket-id',
    type: 'text',
    className: 'audit-input mono',
    placeholder: 'INC-2026-0435',
    oninput: (ev: Event) => {
      rf.ticket_id = (ev.target as HTMLInputElement | null)?.value ?? '';
    },
  });
  setControlValue(ticketInput, rf.ticket_id);

  const operatorInput = el('input', {
    id: 'reset-operator-id',
    type: 'text',
    className: 'audit-input mono',
    placeholder: 'helpdesk.op01',
    oninput: (ev: Event) => {
      rf.operator_id = (ev.target as HTMLInputElement | null)?.value ?? '';
    },
  });
  setControlValue(operatorInput, rf.operator_id);

  const tierSelect = el(
    'select',
    {
      id: 'reset-policy-tier',
      className: 'audit-select',
      onchange: (ev: Event) => {
        const val = (ev.target as HTMLSelectElement | null)?.value;
        rf.policy_tier = val === 'privileged' ? 'privileged' : 'standard';
        callbacks.onRender();
      },
    },
    [
      el('option', { value: 'standard', selected: rf.policy_tier === 'standard' }, [
        'Standard (Staff & Contractors)',
      ]),
      el('option', { value: 'privileged', selected: rf.policy_tier === 'privileged' }, [
        'Privileged (Admins, Finance & AI Sponsors)',
      ]),
    ]
  );
  setControlValue(tierSelect, rf.policy_tier);

  const stepUpSelect = el(
    'select',
    {
      id: 'reset-step-up',
      className: 'audit-select',
      onchange: (ev: Event) => {
        rf.step_up_method = (ev.target as HTMLSelectElement | null)?.value ?? 'none';
      },
    },
    [
      el('option', { value: 'none', selected: rf.step_up_method === 'none' }, [
        'None supplied',
      ]),
      el(
        'option',
        { value: 'fido2_step_up', selected: rf.step_up_method === 'fido2_step_up' },
        ['FIDO2 / Hardware Passkey (Phishing-Resistant)']
      ),
      el('option', { value: 'sms', selected: rf.step_up_method === 'sms' }, [
        'SMS Code (Weak / Phishable - Auto-Flagged)',
      ]),
      el('option', { value: 'voice', selected: rf.step_up_method === 'voice' }, [
        'Voice Recognition / Caller Number (Rejected - Deepfake Risk)',
      ]),
    ]
  );
  setControlValue(stepUpSelect, rf.step_up_method);

  const makeResetCheckbox = (
    id: string,
    label: string,
    checked: boolean,
    onChange: (next: boolean) => void
  ): HTMLElement => {
    const cb = el('input', {
      id,
      type: 'checkbox',
      onchange: (ev: Event) => {
        onChange(Boolean((ev.target as HTMLInputElement | null)?.checked));
      },
    });
    setCheckboxState(cb, checked);
    return el('label', { className: 'audit-check-item', for: id }, [
      cb,
      el('span', {}, [label]),
    ]);
  };

  const handleSubmitResetCheck = (ev: Event) => {
    if (ev && typeof ev.preventDefault === 'function') {
      ev.preventDefault();
    }
    const checkInput: ResetCheckInput = {
      staff_name: rf.staff_name,
      target_upn: rf.target_upn,
      ticket_id: rf.ticket_id,
      operator_id: rf.operator_id,
      policy_tier: rf.policy_tier,
      entra_verified_id: rf.entra_verified_id,
      out_of_band_token: rf.out_of_band_token,
      manager_callback: rf.manager_callback,
      peer_admin_callback: rf.peer_admin_callback,
      directory_contact_confirmed: rf.directory_contact_confirmed,
      step_up_method: rf.step_up_method,
    };
    const { entries, record } = appendResetLedgerEntry(state.resetLedger, checkInput);
    state.resetLedger = entries;
    const nextTicketNum = 430 + entries.length + 1;
    rf.ticket_id = `INC-2026-${String(nextTicketNum).padStart(4, '0')}`;
    if (record.outcome === 'APPROVED') {
      state.lastResetBanner = {
        tone: 'ok',
        message: `Sequence #${record.sequence} APPROVED for ${record.staff_name} (${record.ticket_id}). Hash-chained in memory (${record.entry_hash.slice(0, 12)}...).`,
      };
    } else if (record.risk_flag === 'high-risk-social-engineering') {
      state.lastResetBanner = {
        tone: 'danger',
        message: `Sequence #${record.sequence} DENIED & FLAGGED HIGH-RISK for ${record.staff_name}: ${record.denial_reason ?? 'Policy violation.'} Escalate to SOC.`,
      };
    } else {
      state.lastResetBanner = {
        tone: 'warn',
        message: `Sequence #${record.sequence} DENIED (Policy Gap) for ${record.staff_name}: ${record.denial_reason ?? 'Incomplete checks.'}`,
      };
    }
    callbacks.onRender();
  };

  return el(
    'div',
    {
      id: 'audit-panel-auditor',
      role: 'tabpanel',
      'aria-labelledby': 'audit-tab-auditor',
      'data-audit-panel': 'auditor',
      className: 'audit-panel',
    },
    [
      // 1. Tenant Overview & Scorecards
      el('section', { className: 'audit-card audit-card-accent' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('p', { className: 'audit-kicker mono' }, [
              'Entra AI Identity Auditor // Demo Tenant Showcase',
            ]),
            el('h2', { className: 'audit-section-title' }, [
              `${dataset.tenant_display_name} (${dataset.primary_domain})`,
            ]),
            el('p', { className: 'audit-muted' }, [
              `Synthetic UK SME tenant snapshot as of ${dataset.as_of_date.slice(0, 10)}. Covers ${dataset.rules_evaluated}/${dataset.rules_total} deterministic identity rules across AI/NHI, Groups, PIM, and Conditional Access.`,
            ]),
          ]),
          el('div', { className: 'audit-grade-box' }, [
            el('span', { className: 'audit-grade-label mono' }, ['Risk Score']),
            el('strong', { className: 'audit-grade-score mono' }, [
              `${dataset.risk_score} / 100`,
            ]),
            el('span', { className: 'audit-chip audit-chip-critical' }, [
              `Grade ${dataset.grade} (${dataset.posture_rating})`,
            ]),
          ]),
        ]),

        el('div', { className: 'audit-kpi-grid' }, [
          el('div', { className: 'audit-kpi audit-kpi-critical' }, [
            el('span', { className: 'audit-kpi-label' }, ['Critical']),
            el('strong', { className: 'audit-kpi-value mono' }, [
              String(allCounts.CRITICAL),
            ]),
          ]),
          el('div', { className: 'audit-kpi audit-kpi-high' }, [
            el('span', { className: 'audit-kpi-label' }, ['High']),
            el('strong', { className: 'audit-kpi-value mono' }, [
              String(allCounts.HIGH),
            ]),
          ]),
          el('div', { className: 'audit-kpi audit-kpi-medium' }, [
            el('span', { className: 'audit-kpi-label' }, ['Medium']),
            el('strong', { className: 'audit-kpi-value mono' }, [
              String(allCounts.MEDIUM),
            ]),
          ]),
          el('div', { className: 'audit-kpi audit-kpi-low' }, [
            el('span', { className: 'audit-kpi-label' }, ['Low']),
            el('strong', { className: 'audit-kpi-value mono' }, [
              String(allCounts.LOW),
            ]),
          ]),
          el('div', { className: 'audit-kpi' }, [
            el('span', { className: 'audit-kpi-label' }, ['Total Findings']),
            el('strong', { className: 'audit-kpi-value mono' }, [
              String(allFindings.length),
            ]),
          ]),
        ]),

        // Baseline vs Current Diff Summary
        el('div', { className: 'audit-diff-banner', 'data-audit-diff': 'true' }, [
          el('div', { className: 'audit-diff-head' }, [
            el('div', {}, [
              el('span', { className: 'audit-kicker mono' }, [
                'Baseline vs Hardened Diff Summary',
              ]),
              el('h3', { className: 'audit-sub-title' }, [
                `Risk Score Delta: ${diff.baseline_score} (Grade ${diff.baseline_grade}) -> ${diff.current_score} (Grade ${diff.current_grade}) (${diff.score_delta} pts)`,
              ]),
              el('p', { className: 'audit-muted' }, [
                `Baseline ${diff.baseline_as_of.slice(0, 10)} (${diff.baseline_findings} findings) compared against post-remediation snapshot ${diff.current_as_of.slice(0, 10)} (${diff.current_findings} findings).`,
              ]),
            ]),
            el('div', { className: 'audit-diff-chips' }, [
              el('span', { className: 'audit-chip audit-chip-ok' }, [
                `Remediated: ${diff.remediated_count}`,
              ]),
              el('span', { className: 'audit-chip audit-chip-medium' }, [
                `New: ${diff.newly_introduced_count}`,
              ]),
              el('span', { className: 'audit-chip audit-chip-low' }, [
                `Persistent: ${diff.persistent_count}`,
              ]),
            ]),
          ]),
          el('details', { className: 'audit-details' }, [
            el('summary', {}, [
              'View per-pack hygiene delta, newly introduced & persistent findings',
            ]),
            el('div', { className: 'audit-table-wrap' }, [
              el('table', { className: 'audit-table' }, [
                el('thead', {}, [
                  el('tr', {}, [
                    el('th', {}, ['Hygiene Pack']),
                    el('th', {}, ['Baseline']),
                    el('th', {}, ['Current']),
                    el('th', {}, ['Findings']),
                    el('th', {}, ['Delta']),
                  ]),
                ]),
                el(
                  'tbody',
                  {},
                  diff.pack_deltas.map((row) =>
                    el('tr', {}, [
                      el('td', {}, [`${row.pack_name} (${row.weight_pct}%)`]),
                      el('td', { className: 'mono' }, [
                        `${row.baseline_score} (Grade ${row.baseline_grade})`,
                      ]),
                      el('td', { className: 'mono' }, [
                        `${row.current_score} (Grade ${row.current_grade})`,
                      ]),
                      el('td', { className: 'mono' }, [
                        `${row.baseline_findings} -> ${row.current_findings}`,
                      ]),
                      el('td', { className: 'mono audit-text-ok' }, [
                        `${row.delta_points} pts`,
                      ]),
                    ])
                  )
                ),
              ]),
            ]),
            el('div', { className: 'audit-diff-notes' }, [
              el('p', { className: 'audit-small-heading' }, [
                `Newly Introduced (${diff.newly_introduced.length}):`,
              ]),
              ...diff.newly_introduced.map((item) =>
                el('p', { className: 'audit-muted' }, [
                  `[${item.severity}] ${item.rule_id} (${item.subject_name}): ${item.summary}`,
                ])
              ),
              el('p', { className: 'audit-small-heading' }, [
                `Persistent (${diff.persistent.length}):`,
              ]),
              ...diff.persistent.map((item) =>
                el('p', { className: 'audit-muted' }, [
                  `[${item.severity}] ${item.rule_id} (${item.subject_name}): ${item.summary}`,
                ])
              ),
            ]),
          ]),
        ]),

        // Export Bar
        el('div', { className: 'audit-export-bar', 'data-audit-exports': 'true' }, [
          el('div', { className: 'audit-export-info' }, [
            el('strong', {}, ['Client-Side Audit Exports (Zero Network Calls)']),
            el('label', { className: 'audit-inline-check', for: 'audit-export-filtered-only' }, [
              exportScopeCheckbox,
              el('span', {}, [`Export filtered set only (${exportScopeLabel})`]),
            ]),
          ]),
          el('div', { className: 'audit-btn-group' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-audit-export': 'json',
                onclick: () => {
                  const content = buildFindingsJsonExport(
                    dataset,
                    exportFindings,
                    exportScopeLabel
                  );
                  triggerClientDownload(
                    content,
                    'findings.json',
                    'application/json;charset=utf-8'
                  );
                  state.auditorStatusMessage = `Prepared findings.json (${exportFindings.length} findings).`;
                  callbacks.onRender();
                },
              },
              ['Download findings.json']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-audit-export': 'csv',
                onclick: () => {
                  const content = buildFindingsCsvExport(exportFindings);
                  triggerClientDownload(
                    content,
                    'findings.csv',
                    'text/csv;charset=utf-8'
                  );
                  state.auditorStatusMessage = `Prepared findings.csv (${exportFindings.length} findings).`;
                  callbacks.onRender();
                },
              },
              ['Download findings.csv']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'primary',
                'data-audit-export': 'md',
                onclick: () => {
                  const content = buildAuditMarkdownReport(
                    dataset,
                    exportFindings,
                    diff,
                    exportScopeLabel
                  );
                  triggerClientDownload(
                    content,
                    'report.md',
                    'text/markdown;charset=utf-8'
                  );
                  state.auditorStatusMessage = `Prepared report.md (${exportFindings.length} findings).`;
                  callbacks.onRender();
                },
              },
              ['Download report.md']
            ),
          ]),
        ]),
        state.auditorStatusMessage
          ? el('p', { className: 'audit-status-note', role: 'status' }, [
              state.auditorStatusMessage,
            ])
          : null,
      ]),

      // 2. Findings Filter & Cards
      el('section', { className: 'audit-card' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('h3', { className: 'audit-section-title' }, [
              `Demo Tenant Findings (${filteredFindings.length} of ${allFindings.length})`,
            ]),
            el('p', { className: 'audit-muted' }, [
              'Filter by severity, hygiene pack, or keyword. Every finding includes plain-English impact, affected identity, framework mappings, and a one-click dry-run PowerShell preview.',
            ]),
          ]),
        ]),

        el('div', { className: 'audit-filter-bar' }, [
          el(
            'div',
            {
              className: 'audit-pill-group',
              role: 'group',
              'aria-label': 'Filter findings by severity',
            },
            (['ALL', ...SEVERITY_ORDER] as const).map((sev) => {
              const count = sev === 'ALL' ? allFindings.length : allCounts[sev];
              const active = state.auditorSeverityFilter === sev;
              const label =
                sev === 'ALL'
                  ? 'All'
                  : sev.charAt(0) + sev.slice(1).toLowerCase();
              return el(
                'button',
                {
                  type: 'button',
                  className: `audit-filter-pill ${active ? 'active' : ''}`.trim(),
                  'aria-pressed': String(active),
                  'data-severity-filter': sev,
                  onclick: () => {
                    state.auditorSeverityFilter = sev;
                    callbacks.onRender();
                  },
                },
                [`${label} (${count})`]
              );
            })
          ),
          el(
            'div',
            {
              className: 'audit-pill-group',
              role: 'group',
              'aria-label': 'Filter findings by hygiene pack',
            },
            (['ALL', 'nhi', 'groups', 'pim', 'ca'] as const).map((packId) => {
              const active = state.auditorPackFilter === packId;
              const label =
                packId === 'ALL' ? 'All Packs' : PACK_LABELS[packId];
              return el(
                'button',
                {
                  type: 'button',
                  className: `audit-filter-pill ${active ? 'active' : ''}`.trim(),
                  'aria-pressed': String(active),
                  'data-pack-filter': packId,
                  onclick: () => {
                    state.auditorPackFilter = packId;
                    callbacks.onRender();
                  },
                },
                [label]
              );
            })
          ),
          el('div', { className: 'audit-search-wrap' }, [
            el('label', { for: 'audit-findings-search', className: 'sr-only' }, [
              'Search demo tenant findings',
            ]),
            searchInput,
          ]),
        ]),

        filteredFindings.length === 0
          ? el('div', { className: 'audit-empty-state' }, [
              'No findings match your active severity, pack, or keyword filter.',
            ])
          : el(
              'div',
              { className: 'audit-findings-list', 'data-audit-findings-list': 'true' },
              filteredFindings.map((finding) =>
                el(
                  'article',
                  {
                    className: severityCardClass(finding.severity),
                    'data-finding-rule': finding.rule_id,
                  },
                  [
                    el('div', { className: 'audit-finding-head' }, [
                      el('div', { className: 'audit-finding-badges' }, [
                        el('span', { className: severityChipClass(finding.severity) }, [
                          finding.severity,
                        ]),
                        el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
                          finding.rule_id,
                        ]),
                        el('span', { className: 'audit-chip audit-chip-info' }, [
                          PACK_LABELS[finding.pack],
                        ]),
                      ]),
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'ghost audit-small-btn',
                          onclick: () => {
                            state.selectedFindingId = finding.finding_id;
                            state.psMode = 'single';
                            state.psCopyStatus = 'idle';
                            callbacks.onRender();
                            if (typeof document !== 'undefined') {
                              const psSection = document.getElementById('audit-ps-panel');
                              if (psSection && typeof psSection.scrollIntoView === 'function') {
                                psSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }
                            }
                          },
                        },
                        [`Dry-Run ${finding.remediation_id}`]
                      ),
                    ]),
                    el('h4', { className: 'audit-finding-title' }, [finding.title]),
                    el('p', { className: 'audit-finding-subject' }, [
                      el('strong', {}, ['Affected identity: ']),
                      `${finding.subject_name} `,
                      el('span', { className: 'mono audit-muted-inline' }, [
                        `(${finding.subject_type})`,
                      ]),
                    ]),
                    el('p', { className: 'audit-finding-body' }, [
                      el('strong', {}, ['Why it matters: ']),
                      finding.plain_english_risk,
                    ]),
                    el('p', { className: 'audit-finding-body' }, [
                      el('strong', {}, ['Plain-English fix: ']),
                      finding.plain_english_fix,
                    ]),
                    finding.attack_path.length > 0
                      ? el('div', { className: 'audit-attack-path mono' }, [
                          `Attack path: ${finding.attack_path.join(' -> ')}`,
                        ])
                      : null,
                    el(
                      'div',
                      { className: 'audit-framework-row', 'aria-label': 'Framework mappings' },
                      finding.control_mappings.map((m) =>
                        el('span', { className: 'audit-framework-tag' }, [
                          m.framework.startsWith('OWASP')
                            ? `OWASP ${m.control_id}: ${m.control_name}`
                            : m.framework.startsWith('NIST')
                              ? `NIST NCCoE: ${m.control_name}`
                              : `UK Cyber Essentials: ${m.control_name}`,
                        ])
                      )
                    ),
                  ]
                )
              )
            ),
      ]),

      // 3. Dry-Run PowerShell Remediation Panel
      el(
        'section',
        {
          id: 'audit-ps-panel',
          className: 'audit-card audit-card-ps',
          'data-audit-powershell': 'true',
        },
        [
          el('div', { className: 'audit-card-head' }, [
            el('div', {}, [
              el('div', { className: 'audit-inline-badges' }, [
                el('span', { className: 'audit-chip audit-chip-high mono' }, [
                  'DRY-RUN ONLY (-WhatIf)',
                ]),
                el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
                  'PowerShell 7.2+',
                ]),
              ]),
              el('h3', { className: 'audit-section-title' }, [
                'Dry-Run PowerShell Remediation Preview',
              ]),
              el('p', { className: 'audit-muted' }, [
                'Ported from Entra AI Identity Auditor remediation templates. Every script defaults to $WhatIfPreference = $true and verifies $ExpectedTenantId before touching Microsoft Graph. No live tenant connection runs in the browser.',
              ]),
            ]),
            el('div', { className: 'audit-btn-group' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: state.psMode === 'single' ? 'primary' : 'ghost',
                  onclick: () => {
                    state.psMode = 'single';
                    state.psCopyStatus = 'idle';
                    callbacks.onRender();
                  },
                },
                ['Single Finding']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: state.psMode === 'pack' ? 'primary' : 'ghost',
                  onclick: () => {
                    state.psMode = 'pack';
                    state.psCopyStatus = 'idle';
                    callbacks.onRender();
                  },
                },
                ['Full Remediation Pack']
              ),
            ]),
          ]),

          state.psMode === 'single'
            ? el('div', { className: 'audit-ps-controls' }, [
                el('label', { for: 'audit-ps-finding-select', className: 'audit-field-label' }, [
                  'Select Finding Script',
                ]),
                psFindingSelect,
                selectedSpec
                  ? el('div', { className: 'audit-ps-meta' }, [
                      el('p', {}, [
                        el('strong', {}, ['Required Graph Scopes: ']),
                        el('span', { className: 'mono' }, [
                          selectedSpec.required_scopes.join(', '),
                        ]),
                      ]),
                      el('p', {}, [
                        el('strong', {}, ['Pre-Flight Impact: ']),
                        selectedSpec.impact_summary,
                      ]),
                      el('p', {}, [
                        el('strong', {}, ['Rollback Notes: ']),
                        selectedSpec.rollback_summary,
                      ]),
                    ])
                  : null,
              ])
            : el('p', { className: 'audit-muted' }, [
                `Combined dry-run script covering ${filteredFindings.length > 0 ? filteredFindings.length : allFindings.length} finding(s) in current scope.`,
              ]),

          el('div', { className: 'audit-code-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-ps-action': 'copy',
                onclick: () => {
                  void copyToClipboard(activePowerShell).then((ok) => {
                    state.psCopyStatus = ok ? 'copied' : 'error';
                    callbacks.onRender();
                  });
                },
              },
              [
                state.psCopyStatus === 'copied'
                  ? 'Copied Script'
                  : state.psCopyStatus === 'error'
                    ? 'Clipboard Unavailable'
                    : 'Copy PowerShell',
              ]
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'primary',
                'data-ps-action': 'download',
                onclick: () => {
                  const filename = buildPowerShellFilename(
                    state.psMode === 'single' ? selectedFinding : null
                  );
                  triggerClientDownload(
                    activePowerShell,
                    filename,
                    'text/plain;charset=utf-8'
                  );
                },
              },
              ['Download .ps1']
            ),
          ]),

          el('pre', { className: 'audit-code-block mono', tabindex: '0' }, [
            el('code', {}, [activePowerShell]),
          ]),
        ]
      ),

      // 4. Helpdesk Reset Guard Ledger
      el(
        'section',
        {
          id: 'audit-reset-ledger',
          className: 'audit-card audit-card-ledger',
          'data-audit-reset-ledger': 'true',
        },
        [
          el('div', { className: 'audit-card-head' }, [
            el('div', {}, [
              el('div', { className: 'audit-inline-badges' }, [
                el('span', { className: 'audit-chip audit-chip-ok mono' }, [
                  ledgerVerification.is_valid
                    ? `SHA-256 Chain Intact (${ledgerVerification.records_checked}/${state.resetLedger.length})`
                    : 'Chain Integrity Warning',
                ]),
                el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
                  'IN-MEMORY ONLY (ZERO STORAGE)',
                ]),
              ]),
              el('h3', { className: 'audit-section-title' }, [
                'Helpdesk Reset Guard Ledger',
              ]),
              el('p', { className: 'audit-muted' }, [
                'Deepfake-resistant verification ledger ported from Entra AI Identity Auditor. Voice recognition and caller-supplied telephone numbers are never accepted. Every APPROVED and DENIED attempt is SHA-256 hash-chained in browser memory.',
              ]),
            ]),
            el('div', { className: 'audit-btn-group' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  'data-ledger-export': 'json',
                  onclick: () => {
                    triggerClientDownload(
                      exportResetLedgerJson(state.resetLedger),
                      'reset-guard-ledger.json',
                      'application/json;charset=utf-8'
                    );
                  },
                },
                ['Export Ledger JSON']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  'data-ledger-export': 'csv',
                  onclick: () => {
                    triggerClientDownload(
                      exportResetLedgerCsv(state.resetLedger),
                      'reset-guard-ledger.csv',
                      'text/csv;charset=utf-8'
                    );
                  },
                },
                ['Export Ledger CSV']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  onclick: () => {
                    state.resetLedger = createSampleResetLedger();
                    state.lastResetBanner = null;
                    callbacks.onRender();
                  },
                },
                ['Reset Sample Ledger']
              ),
            ]),
          ]),

          el('div', { className: 'audit-ledger-stats' }, [
            el('div', { className: 'audit-kpi' }, [
              el('span', { className: 'audit-kpi-label' }, ['Approved Resets']),
              el('strong', { className: 'audit-kpi-value mono audit-text-ok' }, [
                String(approvedCount),
              ]),
            ]),
            el('div', { className: 'audit-kpi' }, [
              el('span', { className: 'audit-kpi-label' }, ['Denied Checks']),
              el('strong', { className: 'audit-kpi-value mono' }, [
                String(deniedCount),
              ]),
            ]),
            el('div', { className: 'audit-kpi audit-kpi-critical' }, [
              el('span', { className: 'audit-kpi-label' }, ['High-Risk Flagged']),
              el('strong', { className: 'audit-kpi-value mono' }, [
                String(highRiskCount),
              ]),
            ]),
          ]),

          el('div', { className: 'audit-policy-grid' }, [
            el('div', { className: 'audit-policy-box' }, [
              el('strong', {}, [`Standard Tier: ${DEFAULT_RESET_POLICY.standard.label}`]),
              el('p', { className: 'audit-muted' }, [
                DEFAULT_RESET_POLICY.standard.description,
              ]),
            ]),
            el('div', { className: 'audit-policy-box' }, [
              el('strong', {}, [`Privileged Tier: ${DEFAULT_RESET_POLICY.privileged.label}`]),
              el('p', { className: 'audit-muted' }, [
                DEFAULT_RESET_POLICY.privileged.description,
              ]),
            ]),
          ]),

          // Record Simulated Reset Check Form
          el(
            'form',
            {
              className: 'audit-reset-form',
              'data-reset-form': 'true',
              onsubmit: handleSubmitResetCheck,
            },
            [
              el('h4', { className: 'audit-sub-title' }, [
                'Record Simulated Reset Check (In Memory)',
              ]),
              el('div', { className: 'audit-form-grid' }, [
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-staff-name', className: 'audit-field-label' }, [
                    'Staff Member',
                  ]),
                  staffNameInput,
                ]),
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-target-upn', className: 'audit-field-label' }, [
                    'Target Entra UPN',
                  ]),
                  upnInput,
                ]),
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-ticket-id', className: 'audit-field-label' }, [
                    'Ticket Reference',
                  ]),
                  ticketInput,
                ]),
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-operator-id', className: 'audit-field-label' }, [
                    'Helpdesk Operator',
                  ]),
                  operatorInput,
                ]),
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-policy-tier', className: 'audit-field-label' }, [
                    'Policy Tier',
                  ]),
                  tierSelect,
                ]),
                el('div', { className: 'audit-field' }, [
                  el('label', { for: 'reset-step-up', className: 'audit-field-label' }, [
                    'Step-Up Verification Method',
                  ]),
                  stepUpSelect,
                ]),
              ]),

              el('fieldset', { className: 'audit-fieldset' }, [
                el('legend', { className: 'audit-field-label' }, [
                  'Out-of-Band Verification & Anti-Deepfake Controls',
                ]),
                el('div', { className: 'audit-check-grid' }, [
                  makeResetCheckbox(
                    'reset-chk-dir',
                    'Directory contact confirmed (number pulled from Entra ID / HRIS, never caller-supplied)',
                    rf.directory_contact_confirmed,
                    (v) => {
                      rf.directory_contact_confirmed = v;
                    }
                  ),
                  makeResetCheckbox(
                    'reset-chk-vid',
                    VERIFICATION_METHOD_LABELS.entra_verified_id,
                    rf.entra_verified_id,
                    (v) => {
                      rf.entra_verified_id = v;
                    }
                  ),
                  makeResetCheckbox(
                    'reset-chk-oob',
                    VERIFICATION_METHOD_LABELS.out_of_band_token,
                    rf.out_of_band_token,
                    (v) => {
                      rf.out_of_band_token = v;
                    }
                  ),
                  makeResetCheckbox(
                    'reset-chk-mgr',
                    VERIFICATION_METHOD_LABELS.manager_callback,
                    rf.manager_callback,
                    (v) => {
                      rf.manager_callback = v;
                    }
                  ),
                  makeResetCheckbox(
                    'reset-chk-peer',
                    VERIFICATION_METHOD_LABELS.peer_admin_callback,
                    rf.peer_admin_callback,
                    (v) => {
                      rf.peer_admin_callback = v;
                    }
                  ),
                ]),
              ]),

              el('div', { className: 'audit-btn-group' }, [
                el(
                  'button',
                  {
                    type: 'submit',
                    className: 'primary',
                    'data-reset-submit': 'true',
                  },
                  ['Evaluate & Append to Ledger']
                ),
              ]),

              state.lastResetBanner
                ? el(
                    'div',
                    {
                      role: 'status',
                      className: `audit-banner audit-banner-${state.lastResetBanner.tone}`,
                    },
                    [state.lastResetBanner.message]
                  )
                : null,
            ]
          ),

          // Ledger Entries Table
          el('div', { className: 'audit-table-wrap' }, [
            el('table', { className: 'audit-table', 'data-reset-table': 'true' }, [
              el('thead', {}, [
                el('tr', {}, [
                  el('th', {}, ['#']),
                  el('th', {}, ['Ticket & Staff']),
                  el('th', {}, ['Tier']),
                  el('th', {}, ['Checks & Directory Confirm']),
                  el('th', {}, ['Outcome & Flag']),
                  el('th', {}, ['SHA-256 Hash']),
                ]),
              ]),
              el(
                'tbody',
                {},
                [...state.resetLedger].reverse().map((rec) =>
                  el('tr', {}, [
                    el('td', { className: 'mono' }, [String(rec.sequence)]),
                    el('td', {}, [
                      el('div', { className: 'audit-cell-strong' }, [
                        `${rec.ticket_id} - ${rec.staff_name}`,
                      ]),
                      el('div', { className: 'mono audit-cell-sub' }, [
                        `${rec.target_upn} (${rec.operator_id})`,
                      ]),
                    ]),
                    el('td', { className: 'mono' }, [rec.policy_tier]),
                    el('td', {}, [
                      el('div', {}, [
                        rec.ticket_id === 'GENESIS'
                          ? 'Genesis anchor record'
                          : rec.checks_completed.length > 0
                            ? rec.checks_completed.join(', ')
                            : 'No valid checks completed',
                      ]),
                      el('div', { className: 'audit-cell-sub' }, [
                        `Directory contact: ${rec.directory_contact_confirmed ? 'Confirmed' : 'UNCONFIRMED'}`,
                      ]),
                      rec.denial_reason
                        ? el('div', { className: 'audit-denial-text' }, [
                            rec.denial_reason,
                          ])
                        : null,
                    ]),
                    el('td', {}, [
                      el(
                        'span',
                        {
                          className:
                            rec.outcome === 'APPROVED'
                              ? 'audit-chip audit-chip-ok'
                              : 'audit-chip audit-chip-critical',
                        },
                        [rec.outcome]
                      ),
                      rec.risk_flag === 'high-risk-social-engineering'
                        ? el('span', { className: 'audit-chip audit-chip-high' }, [
                            'High-Risk Flag',
                          ])
                        : rec.risk_flag === 'policy-gap'
                          ? el('span', { className: 'audit-chip audit-chip-medium' }, [
                              'Policy Gap',
                            ])
                          : null,
                    ]),
                    el('td', { className: 'mono audit-hash-cell' }, [
                      rec.entry_hash.slice(0, 14),
                    ]),
                  ])
                )
              ),
            ]),
          ]),
        ]
      ),
    ]
  );
}

function renderRiskCheckSubTab(
  state: AuditWorkbenchState,
  callbacks: AuditWorkbenchCallbacks
): HTMLElement {
  const analysis = state.riskRawInput.trim()
    ? analyseEntraExport(state.riskRawInput)
    : null;

  const filteredFindings = analysis && !analysis.error
    ? analysis.findings.filter((f) => {
        if (
          state.riskSeverityFilter !== 'All' &&
          f.severity !== state.riskSeverityFilter
        ) {
          return false;
        }
        const q = state.riskSearchQuery.trim().toLowerCase();
        if (!q) return true;
        return [
          f.title,
          f.appName,
          f.appId ?? '',
          f.evidence,
          f.ruleId,
          f.explanation,
          f.remediation,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
    : [];

  const fileInput = el('input', {
    id: 'risk-check-file-input',
    type: 'file',
    accept: '.json,.csv,application/json,text/csv,text/plain',
    className: 'sr-only',
    onchange: (ev: Event) => {
      const target = ev.target as HTMLInputElement | null;
      const file = target?.files?.[0];
      if (!file) return;
      if (typeof FileReader !== 'undefined') {
        const reader = new FileReader();
        reader.onload = () => {
          state.riskRawInput = typeof reader.result === 'string' ? reader.result : '';
          state.riskLocalFileName = file.name;
          state.riskSeverityFilter = 'All';
          state.riskSearchQuery = '';
          state.riskCopyStatus = 'idle';
          callbacks.onRender();
        };
        reader.readAsText(file);
      } else if (typeof file.text === 'function') {
        void file.text().then((text) => {
          state.riskRawInput = text;
          state.riskLocalFileName = file.name;
          state.riskSeverityFilter = 'All';
          state.riskSearchQuery = '';
          state.riskCopyStatus = 'idle';
          callbacks.onRender();
        });
      }
    },
  });

  const exportTextarea = el('textarea', {
    id: 'risk-check-textarea',
    rows: '9',
    spellcheck: 'false',
    className: 'audit-textarea mono',
    placeholder:
      'Paste Microsoft Graph JSON (array, { "value": [...] }, or combined export) or CSV rows here...',
    oninput: (ev: Event) => {
      state.riskRawInput = (ev.target as HTMLTextAreaElement | null)?.value ?? '';
      state.riskLocalFileName = null;
      state.riskCopyStatus = 'idle';
      callbacks.onRender();
    },
  });
  setControlValue(exportTextarea, state.riskRawInput);

  const searchInput = el('input', {
    id: 'risk-findings-search',
    type: 'search',
    className: 'audit-input',
    placeholder: 'Filter findings by app, scope, GUID, or rule...',
    oninput: (ev: Event) => {
      state.riskSearchQuery = (ev.target as HTMLInputElement | null)?.value ?? '';
      callbacks.onRender();
    },
  });
  setControlValue(searchInput, state.riskSearchQuery);

  return el(
    'div',
    {
      id: 'audit-panel-risk-check',
      role: 'tabpanel',
      'aria-labelledby': 'audit-tab-risk-check',
      'data-audit-panel': 'risk-check',
      className: 'audit-panel',
    },
    [
      el('section', { className: 'audit-card audit-card-accent' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('p', { className: 'audit-kicker mono' }, [
              'AI Identity Risk Check // Deterministic Entra Export Triage',
            ]),
            el('h2', { className: 'audit-section-title' }, [
              'Entra & OAuth Consent Risk Check',
            ]),
            el('p', { className: 'audit-muted' }, [
              'Paste JSON or CSV exports of Microsoft Entra servicePrincipals, oauth2PermissionGrants, or appRoleAssignments, or load a local file via FileReader. Everything stays strictly in browser memory.',
            ]),
          ]),
          el('div', { className: 'audit-btn-group' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'primary',
                'data-risk-sample': 'cymru',
                onclick: () => {
                  state.riskRawInput = SAMPLE_ENTRA_TENANT_EXPORT;
                  state.riskLocalFileName = 'sample-cymru-tenant-export.json';
                  state.riskSeverityFilter = 'All';
                  state.riskSearchQuery = '';
                  state.riskCopyStatus = 'idle';
                  callbacks.onRender();
                },
              },
              ['Load Sample Tenant Export']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-risk-sample': 'hardened',
                onclick: () => {
                  state.riskRawInput = SAMPLE_ENTRA_HARDENED_EXPORT;
                  state.riskLocalFileName = 'sample-hardened-export.json';
                  state.riskSeverityFilter = 'All';
                  state.riskSearchQuery = '';
                  state.riskCopyStatus = 'idle';
                  callbacks.onRender();
                },
              },
              ['Load Hardened Sample']
            ),
            state.riskRawInput
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'ghost',
                    onclick: () => {
                      state.riskRawInput = '';
                      state.riskLocalFileName = null;
                      state.riskSeverityFilter = 'All';
                      state.riskSearchQuery = '';
                      state.riskCopyStatus = 'idle';
                      callbacks.onRender();
                    },
                  },
                  ['Clear']
                )
              : null,
          ]),
        ]),

        el('div', { className: 'audit-file-drop' }, [
          el('div', {}, [
            el('strong', {}, [
              'Load a local .json or .csv export in browser memory (never uploaded)',
            ]),
            state.riskLocalFileName
              ? el('span', { className: 'audit-chip audit-chip-ok' }, [
                  `Loaded: ${state.riskLocalFileName}`,
                ])
              : null,
          ]),
          el('label', { className: 'audit-file-btn', for: 'risk-check-file-input' }, [
            'Select Local File',
            fileInput,
          ]),
        ]),

        el('div', { className: 'audit-field' }, [
          el('label', { for: 'risk-check-textarea', className: 'audit-field-label' }, [
            'Entra JSON or CSV Export Input',
          ]),
          exportTextarea,
        ]),
      ]),

      analysis?.error
        ? el('div', { role: 'alert', className: 'audit-banner audit-banner-danger' }, [
            `Unable to analyse export: ${analysis.error}`,
          ])
        : null,

      analysis && !analysis.error
        ? el('section', { className: 'audit-card' }, [
            el('div', { className: 'audit-card-head' }, [
              el('div', {}, [
                el('h3', { className: 'audit-section-title' }, ['Analysis Summary']),
                el('p', { className: 'audit-muted' }, [
                  `Analysed ${analysis.summary.totalRecords} record(s) (${analysis.summary.servicePrincipalsCount} service principals, ${analysis.summary.oauth2PermissionGrantsCount} OAuth grants, ${analysis.summary.appRoleAssignmentsCount} app role assignments) from ${analysis.format.toUpperCase()}.`,
                ]),
              ]),
              el('div', { className: 'audit-btn-group' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'ghost',
                    onclick: () => {
                      const md = generateEntraMarkdownReport(analysis);
                      void copyToClipboard(md).then((ok) => {
                        state.riskCopyStatus = ok ? 'copied' : 'error';
                        callbacks.onRender();
                      });
                    },
                  },
                  [
                    state.riskCopyStatus === 'copied'
                      ? 'Copied Markdown'
                      : state.riskCopyStatus === 'error'
                        ? 'Clipboard Unavailable'
                        : 'Copy Markdown',
                  ]
                ),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'ghost',
                    'data-risk-download': 'json',
                    onclick: () => {
                      const now = new Date();
                      triggerClientDownload(
                        generateEntraJsonReport(analysis, now),
                        `entra-risk-report-${now.toISOString().slice(0, 10)}.json`,
                        'application/json;charset=utf-8'
                      );
                    },
                  },
                  ['Download JSON Report']
                ),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'primary',
                    'data-risk-download': 'md',
                    onclick: () => {
                      const now = new Date();
                      triggerClientDownload(
                        generateEntraMarkdownReport(analysis, now),
                        `entra-risk-report-${now.toISOString().slice(0, 10)}.md`,
                        'text/markdown;charset=utf-8'
                      );
                    },
                  },
                  ['Download Markdown Report']
                ),
              ]),
            ]),

            el('div', { className: 'audit-kpi-grid' }, [
              el('div', { className: 'audit-kpi' }, [
                el('span', { className: 'audit-kpi-label' }, ['Total Findings']),
                el('strong', { className: 'audit-kpi-value mono' }, [
                  String(analysis.summary.totalFindings),
                ]),
              ]),
              el('div', { className: 'audit-kpi audit-kpi-critical' }, [
                el('span', { className: 'audit-kpi-label' }, ['Critical']),
                el('strong', { className: 'audit-kpi-value mono' }, [
                  String(analysis.summary.countsBySeverity.Critical),
                ]),
              ]),
              el('div', { className: 'audit-kpi audit-kpi-high' }, [
                el('span', { className: 'audit-kpi-label' }, ['High']),
                el('strong', { className: 'audit-kpi-value mono' }, [
                  String(analysis.summary.countsBySeverity.High),
                ]),
              ]),
              el('div', { className: 'audit-kpi audit-kpi-medium' }, [
                el('span', { className: 'audit-kpi-label' }, ['Medium']),
                el('strong', { className: 'audit-kpi-value mono' }, [
                  String(analysis.summary.countsBySeverity.Medium),
                ]),
              ]),
              el('div', { className: 'audit-kpi audit-kpi-low' }, [
                el('span', { className: 'audit-kpi-label' }, ['Low']),
                el('strong', { className: 'audit-kpi-value mono' }, [
                  String(analysis.summary.countsBySeverity.Low),
                ]),
              ]),
            ]),

            analysis.summary.totalFindings > 0
              ? el('div', { className: 'audit-filter-bar' }, [
                  el(
                    'div',
                    {
                      className: 'audit-pill-group',
                      role: 'group',
                      'aria-label': 'Filter risk check findings by severity',
                    },
                    (['All', 'Critical', 'High', 'Medium', 'Low'] as const).map(
                      (sev) => {
                        const count =
                          sev === 'All'
                            ? analysis.summary.totalFindings
                            : analysis.summary.countsBySeverity[sev];
                        const active = state.riskSeverityFilter === sev;
                        return el(
                          'button',
                          {
                            type: 'button',
                            className: `audit-filter-pill ${active ? 'active' : ''}`.trim(),
                            'aria-pressed': String(active),
                            onclick: () => {
                              state.riskSeverityFilter = sev;
                              callbacks.onRender();
                            },
                          },
                          [`${sev} (${count})`]
                        );
                      }
                    )
                  ),
                  el('div', { className: 'audit-search-wrap' }, [
                    el('label', { for: 'risk-findings-search', className: 'sr-only' }, [
                      'Search risk check findings',
                    ]),
                    searchInput,
                  ]),
                ])
              : null,

            filteredFindings.length === 0
              ? el('div', { className: 'audit-banner audit-banner-ok' }, [
                  analysis.summary.totalFindings === 0
                    ? 'No risky Graph scopes, tenant-wide grants, unverified publishers, or client secret hygiene issues were detected in this export.'
                    : 'No findings match the active severity filter and search query.',
                ])
              : el(
                  'div',
                  { className: 'audit-findings-list' },
                  filteredFindings.map((finding) =>
                    el('article', { className: severityCardClass(finding.severity) }, [
                      el('div', { className: 'audit-finding-head' }, [
                        el('div', { className: 'audit-finding-badges' }, [
                          el('span', { className: severityChipClass(finding.severity) }, [
                            finding.severity,
                          ]),
                          el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
                            finding.ruleId,
                          ]),
                          el('span', { className: 'audit-chip audit-chip-info mono' }, [
                            finding.recordType,
                          ]),
                        ]),
                      ]),
                      el('h4', { className: 'audit-finding-title' }, [finding.title]),
                      el('p', { className: 'audit-finding-subject' }, [
                        el('strong', {}, ['Application: ']),
                        finding.appName,
                        finding.appId
                          ? el('span', { className: 'mono audit-muted-inline' }, [
                              ` (${finding.appId})`,
                            ])
                          : null,
                      ]),
                      el('div', { className: 'audit-attack-path mono' }, [
                        finding.evidence,
                      ]),
                      el('p', { className: 'audit-finding-body' }, [
                        el('strong', {}, ['Why it matters: ']),
                        finding.explanation,
                      ]),
                      el('p', { className: 'audit-finding-body' }, [
                        el('strong', {}, ['Plain-English fix: ']),
                        finding.remediation,
                      ]),
                    ])
                  )
                ),
          ])
        : null,
    ]
  );
}

function renderPiiSanitiserSubTab(
  state: AuditWorkbenchState,
  callbacks: AuditWorkbenchCallbacks
): HTMLElement {
  const result = sanitiseUkPii(state.piiRawInput, {
    enabledCategories: state.piiEnabledCategories,
  });
  const restoreResult = restorePiiTokens(state.piiRestoreInput, result.tokenMap);
  const allSelected =
    state.piiEnabledCategories.size === ALL_PII_CATEGORY_IDS.length;
  const noneSelected = state.piiEnabledCategories.size === 0;
  const activeTokenCount = Object.keys(result.tokenMap).length;

  const rawTextarea = el('textarea', {
    id: 'pii-raw-input',
    rows: '12',
    className: 'audit-textarea mono',
    placeholder:
      'Paste text, support tickets, logs, or draft AI prompts here to redact UK PII and secrets locally...',
    oninput: (ev: Event) => {
      state.piiRawInput = (ev.target as HTMLTextAreaElement | null)?.value ?? '';
      state.piiCopyStatus = 'idle';
      callbacks.onRender();
    },
  });
  setControlValue(rawTextarea, state.piiRawInput);

  const sanitisedTextarea = el('textarea', {
    id: 'pii-sanitised-output',
    rows: '12',
    readonly: true,
    className: 'audit-textarea audit-textarea-readonly mono',
    placeholder:
      'Sanitised output with deterministic tokens such as [UK_NINO_1] and [EMAIL_1] will appear here...',
  });
  setControlValue(sanitisedTextarea, result.sanitisedText);

  const restoreInput = el('textarea', {
    id: 'pii-restore-input',
    rows: '6',
    className: 'audit-textarea mono',
    placeholder:
      "Paste an AI reply containing tokens such as [EMAIL_1] or [UK_NINO_1] to restore original local values...",
    oninput: (ev: Event) => {
      state.piiRestoreInput = (ev.target as HTMLTextAreaElement | null)?.value ?? '';
      state.piiRestoreCopyStatus = 'idle';
      callbacks.onRender();
    },
  });
  setControlValue(restoreInput, state.piiRestoreInput);

  const restoredOutput = el('textarea', {
    id: 'pii-restored-output',
    rows: '6',
    readonly: true,
    className: 'audit-textarea audit-textarea-readonly mono',
    placeholder: 'Restored local output will appear here...',
  });
  setControlValue(restoredOutput, restoreResult.restoredText);

  return el(
    'div',
    {
      id: 'audit-panel-pii-sanitiser',
      role: 'tabpanel',
      'aria-labelledby': 'audit-tab-pii-sanitiser',
      'data-audit-panel': 'pii-sanitiser',
      className: 'audit-panel',
    },
    [
      el('section', { className: 'audit-card audit-card-accent' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('p', { className: 'audit-kicker mono' }, [
              'AI Identity Risk Check // In-Memory Prompt Redaction',
            ]),
            el('h2', { className: 'audit-section-title' }, [
              'UK PII & Secret Sanitiser',
            ]),
            el('p', { className: 'audit-muted' }, [
              'Redact emails, UK phone numbers, UK National Insurance numbers, UK postcodes, UK bank details, IPv4 addresses, Azure/Entra GUIDs, and bearer/API tokens locally into stable numbered tokens before sharing text with an AI assistant.',
            ]),
          ]),
          el('div', { className: 'audit-btn-group' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'primary',
                'data-pii-sample': 'sme',
                onclick: () => {
                  state.piiRawInput = SAMPLE_UK_SME_PROMPT;
                  state.piiCopyStatus = 'idle';
                  callbacks.onRender();
                },
              },
              ['Load UK SME Sample']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-pii-sample': 'log',
                onclick: () => {
                  state.piiRawInput = SAMPLE_INCIDENT_LOG;
                  state.piiCopyStatus = 'idle';
                  callbacks.onRender();
                },
              },
              ['Load Incident Log Sample']
            ),
            state.piiRawInput || state.piiRestoreInput
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'ghost',
                    onclick: () => {
                      state.piiRawInput = '';
                      state.piiRestoreInput = '';
                      state.piiCopyStatus = 'idle';
                      state.piiRestoreCopyStatus = 'idle';
                      callbacks.onRender();
                    },
                  },
                  ['Clear']
                )
              : null,
          ]),
        ]),

        el('div', { className: 'audit-pii-columns' }, [
          el('div', { className: 'audit-field' }, [
            el('div', { className: 'audit-field-head' }, [
              el('label', { for: 'pii-raw-input', className: 'audit-field-label' }, [
                'Original Text / Logs (Stays Local)',
              ]),
              el('span', { className: 'mono audit-muted-inline' }, [
                `${state.piiRawInput.length.toLocaleString('en-GB')} chars`,
              ]),
            ]),
            rawTextarea,
          ]),
          el('div', { className: 'audit-field' }, [
            el('div', { className: 'audit-field-head' }, [
              el('label', { for: 'pii-sanitised-output', className: 'audit-field-label' }, [
                'Sanitised Output',
              ]),
              el('div', { className: 'audit-btn-group' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'ghost audit-small-btn',
                    disabled: !result.sanitisedText,
                    'data-pii-action': 'copy',
                    onclick: () => {
                      if (!result.sanitisedText) return;
                      void copyToClipboard(result.sanitisedText).then((ok) => {
                        state.piiCopyStatus = ok ? 'copied' : 'error';
                        callbacks.onRender();
                      });
                    },
                  },
                  [
                    state.piiCopyStatus === 'copied'
                      ? 'Copied'
                      : state.piiCopyStatus === 'error'
                        ? 'Clipboard Unavailable'
                        : 'Copy',
                  ]
                ),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'primary audit-small-btn',
                    disabled: !result.sanitisedText,
                    'data-pii-action': 'download',
                    onclick: () => {
                      if (!result.sanitisedText) return;
                      triggerClientDownload(
                        result.sanitisedText,
                        'sanitised-output.txt',
                        'text/plain;charset=utf-8'
                      );
                    },
                  },
                  ['Download .txt']
                ),
              ]),
            ]),
            sanitisedTextarea,
          ]),
        ]),
      ]),

      // Category Summary & Toggles
      el('section', { className: 'audit-card' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('h3', { className: 'audit-section-title' }, [
              'Redaction Summary & Category Controls',
            ]),
            el('p', { className: 'audit-muted' }, [
              `${result.totalRedactions} redaction(s) across ${result.uniqueValuesRedacted} unique value(s). Identical values reuse the same numbered token.`,
            ]),
          ]),
          el('div', { className: 'audit-btn-group' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'ghost audit-small-btn',
                disabled: allSelected,
                onclick: () => {
                  state.piiEnabledCategories = new Set(ALL_PII_CATEGORY_IDS);
                  callbacks.onRender();
                },
              },
              ['Select All']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost audit-small-btn',
                disabled: noneSelected,
                onclick: () => {
                  state.piiEnabledCategories = new Set();
                  callbacks.onRender();
                },
              },
              ['Deselect All']
            ),
          ]),
        ]),

        el(
          'div',
          { className: 'audit-pii-cat-grid' },
          result.categories.map((cat) => {
            const enabled = state.piiEnabledCategories.has(cat.id);
            const cbId = `pii-cat-${cat.id}`;
            const cb = el('input', {
              id: cbId,
              type: 'checkbox',
              onchange: () => {
                if (state.piiEnabledCategories.has(cat.id)) {
                  state.piiEnabledCategories.delete(cat.id);
                } else {
                  state.piiEnabledCategories.add(cat.id);
                }
                callbacks.onRender();
              },
            });
            setCheckboxState(cb, enabled);

            return el(
              'label',
              {
                for: cbId,
                className: `audit-pii-cat-card ${!enabled ? 'is-off' : cat.count > 0 ? 'is-active' : ''}`.trim(),
              },
              [
                el('div', { className: 'audit-pii-cat-top' }, [
                  el('span', { className: 'audit-pii-cat-label' }, [cb, cat.label]),
                  el('span', { className: 'audit-chip audit-chip-info mono' }, [
                    String(cat.count),
                  ]),
                ]),
                el('div', { className: 'audit-pii-cat-meta mono' }, [
                  cat.tokenExample,
                  enabled && cat.count > 0 ? ` (${cat.uniqueCount} unique)` : enabled ? '' : ' (Off)',
                ]),
              ]
            );
          })
        ),
      ]),

      // Restore Tokens Section
      el('section', { className: 'audit-card' }, [
        el('div', { className: 'audit-card-head' }, [
          el('div', {}, [
            el('div', { className: 'audit-inline-badges' }, [
              el('span', { className: 'audit-chip audit-chip-ok mono' }, [
                `${activeTokenCount} session token(s) in memory`,
              ]),
              el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
                'ZERO BROWSER STORAGE',
              ]),
            ]),
            el('h3', { className: 'audit-section-title' }, ['Restore Tokens Locally']),
            el('p', { className: 'audit-muted' }, [
              'Paste an AI reply containing tokens like [EMAIL_1] or [UK_NINO_1] to restore the original values from this session. Refreshing or clicking Clear wipes all mappings.',
            ]),
          ]),
        ]),

        el('div', { className: 'audit-pii-columns' }, [
          el('div', { className: 'audit-field' }, [
            el('label', { for: 'pii-restore-input', className: 'audit-field-label' }, [
              `AI Reply with Tokens (${restoreResult.restoredCount} restored)`,
            ]),
            restoreInput,
          ]),
          el('div', { className: 'audit-field' }, [
            el('div', { className: 'audit-field-head' }, [
              el('label', { for: 'pii-restored-output', className: 'audit-field-label' }, [
                'Restored Local Output',
              ]),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost audit-small-btn',
                  disabled: !restoreResult.restoredText,
                  onclick: () => {
                    if (!restoreResult.restoredText) return;
                    void copyToClipboard(restoreResult.restoredText).then((ok) => {
                      state.piiRestoreCopyStatus = ok ? 'copied' : 'error';
                      callbacks.onRender();
                    });
                  },
                },
                [
                  state.piiRestoreCopyStatus === 'copied'
                    ? 'Copied'
                    : state.piiRestoreCopyStatus === 'error'
                      ? 'Clipboard Unavailable'
                      : 'Copy Restored',
                ]
              ),
            ]),
            restoredOutput,
          ]),
        ]),

        restoreResult.unmatchedTokens.length > 0
          ? el('div', { role: 'status', className: 'audit-banner audit-banner-warn' }, [
              `Unmatched tokens: ${restoreResult.unmatchedTokens.join(', ')}`,
            ])
          : null,
      ]),
    ]
  );
}

export function renderAuditWorkbench(
  state: AuditWorkbenchState,
  callbacks: AuditWorkbenchCallbacks
): HTMLElement {
  const tabButtons: Partial<Record<AuditSubTab, HTMLElement>> = {};

  const selectSubTab = (next: AuditSubTab, focusTab = false) => {
    state.activeSubTab = next;
    state.pendingFocusTab = focusTab;
    callbacks.onRender();
  };

  const handleTabKeyDown = (event: KeyboardEvent, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % AUDIT_SUB_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + AUDIT_SUB_TABS.length) % AUDIT_SUB_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = AUDIT_SUB_TABS.length - 1;
    }
    if (nextIndex !== null) {
      if (typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      selectSubTab(AUDIT_SUB_TABS[nextIndex].id, true);
    }
  };

  const activePanel =
    state.activeSubTab === 'auditor'
      ? renderAuditorSubTab(state, callbacks)
      : state.activeSubTab === 'risk-check'
        ? renderRiskCheckSubTab(state, callbacks)
        : renderPiiSanitiserSubTab(state, callbacks);

  const root = el('div', { className: 'screen-workbench screen-audit', 'data-screen': 'audit' }, [
    el('div', { className: 'title-topbar' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'ghost',
          onclick: callbacks.onBackToHub,
        },
        ['Back to Hub']
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'theme-toggle',
          'data-theme-toggle': 'long',
          'aria-label': `Switch to ${callbacks.theme === 'dark' ? 'light' : 'dark'} theme`,
          onclick: callbacks.onToggleTheme,
        },
        [callbacks.theme === 'dark' ? 'Light Theme' : 'Dark Theme']
      ),
    ]),

    el('header', { className: 'section-intro audit-header' }, [
      el('div', { className: 'audit-inline-badges' }, [
        el('span', { className: 'console-eyebrow' }, ['Audit Workbench // ?tab=audit']),
        el('span', { className: 'audit-chip audit-chip-ok mono' }, ['100% CLIENT-SIDE']),
        el('span', { className: 'audit-chip audit-chip-neutral mono' }, [
          'ZERO NETWORK OR STORAGE',
        ]),
      ]),
      el('h1', { className: 'page-heading' }, ['Audit Workbench']),
      el('p', { className: 'briefing-text' }, [
        'Offline Entra AI Identity Auditor and AI Identity Risk Check: inspect Severn Valley Logistics demo tenant findings, export JSON/CSV/Markdown reports, preview dry-run PowerShell (-WhatIf) remediations, track checks in an in-memory Helpdesk Reset Guard Ledger, triage Entra exports, and redact UK PII locally.',
      ]),
    ]),

    el(
      'nav',
      {
        className: 'audit-subtabs',
        role: 'tablist',
        'aria-label': 'Audit Workbench tools',
      },
      AUDIT_SUB_TABS.map((tab, idx) => {
        const selected = state.activeSubTab === tab.id;
        const btn = el(
          'button',
          {
            id: `audit-tab-${tab.id}`,
            type: 'button',
            role: 'tab',
            'aria-selected': String(selected),
            'aria-controls': `audit-panel-${tab.id}`,
            tabindex: selected ? '0' : '-1',
            'data-audit-tab': tab.id,
            className: `audit-subtab ${selected ? 'audit-subtab-active' : ''}`.trim(),
            onclick: () => selectSubTab(tab.id, false),
            onkeydown: (ev: Event) => handleTabKeyDown(ev as KeyboardEvent, idx),
          },
          [
            el('span', { className: 'audit-subtab-title' }, [tab.label]),
            el('span', { className: 'audit-subtab-desc' }, [tab.shortDesc]),
          ]
        );
        tabButtons[tab.id] = btn;
        return btn;
      })
    ),

    activePanel,
  ]);

  if (state.pendingFocusTab) {
    state.pendingFocusTab = false;
    const focusTarget = tabButtons[state.activeSubTab];
    if (focusTarget && typeof focusTarget.focus === 'function') {
      if (typeof queueMicrotask === 'function') {
        queueMicrotask(() => focusTarget.focus());
      } else {
        focusTarget.focus();
      }
    }
  }

  return root;
}
