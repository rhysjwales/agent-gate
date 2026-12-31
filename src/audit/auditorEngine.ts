import type {
  AuditDataset,
  AuditFinding,
  AuditPackId,
  AuditSeverity,
  BaselineDiffSummary,
} from './types';

export const SEVERITY_ORDER: readonly AuditSeverity[] = [
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW',
];

export const PACK_LABELS: Record<AuditPackId, string> = {
  nhi: 'AI & NHI',
  groups: 'Groups',
  pim: 'PIM',
  ca: 'Conditional Access',
};

export interface AuditorFilterOptions {
  severity: AuditSeverity | 'ALL';
  pack: AuditPackId | 'ALL';
  searchQuery: string;
}

export function filterAuditorFindings(
  findings: readonly AuditFinding[],
  options: AuditorFilterOptions
): AuditFinding[] {
  const query = options.searchQuery.trim().toLowerCase();
  return findings.filter((finding) => {
    if (options.severity !== 'ALL' && finding.severity !== options.severity) {
      return false;
    }
    if (options.pack !== 'ALL' && finding.pack !== options.pack) {
      return false;
    }
    if (!query) {
      return true;
    }
    const haystack = [
      finding.finding_id,
      finding.rule_id,
      finding.remediation_id,
      finding.title,
      finding.subject_name,
      finding.subject_type,
      finding.category,
      finding.summary,
      finding.plain_english_risk,
      finding.plain_english_fix,
      ...finding.control_mappings.map((m) => `${m.framework} ${m.control_id} ${m.control_name}`),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function countFindingsBySeverity(
  findings: readonly AuditFinding[]
): Record<AuditSeverity, number> {
  const counts: Record<AuditSeverity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };
  for (const finding of findings) {
    counts[finding.severity] += 1;
  }
  return counts;
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function extractFrameworkSummary(
  finding: AuditFinding,
  frameworkPrefix: 'OWASP' | 'NIST' | 'UK Cyber Essentials'
): string {
  const matched = finding.control_mappings.filter((m) =>
    m.framework.startsWith(frameworkPrefix)
  );
  if (frameworkPrefix === 'OWASP') {
    return matched.map((m) => `${m.control_id}: ${m.control_name}`).join('; ');
  }
  return matched.map((m) => m.control_name).join('; ');
}

export function buildFindingsJsonExport(
  dataset: AuditDataset,
  findings: readonly AuditFinding[],
  scopeLabel = 'Full demo tenant audit'
): string {
  const severityCounts = countFindingsBySeverity(findings);
  const payload = {
    schema_version: dataset.schema_version,
    tool_version: dataset.tool_version,
    source_mode: dataset.source_mode,
    export_scope: scopeLabel,
    tenant_id: dataset.tenant_id,
    tenant_display_name: dataset.tenant_display_name,
    primary_domain: dataset.primary_domain,
    as_of_date: dataset.as_of_date,
    risk_summary: {
      risk_score: dataset.risk_score,
      grade: dataset.grade,
      posture_rating: dataset.posture_rating,
      recommended_action_window: dataset.recommended_action_window,
      total_findings: findings.length,
      severity_counts: severityCounts,
      pack_scores: dataset.pack_scores,
    },
    inventory: dataset.inventory,
    standards_note: dataset.standards_note,
    findings,
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function buildFindingsCsvExport(
  findings: readonly AuditFinding[]
): string {
  const header = [
    'finding_id',
    'rule_id',
    'severity',
    'title',
    'subject_name',
    'subject_type',
    'owasp_agentic',
    'nist_nccoe',
    'cyber_essentials',
    'remediation_id',
  ].join(',');

  const rows = findings.map((f) =>
    [
      f.finding_id,
      f.rule_id,
      f.severity,
      f.title,
      f.subject_name,
      f.subject_type,
      extractFrameworkSummary(f, 'OWASP'),
      extractFrameworkSummary(f, 'NIST'),
      extractFrameworkSummary(f, 'UK Cyber Essentials'),
      f.remediation_id,
    ]
      .map(csvEscape)
      .join(',')
  );

  return `${[header, ...rows].join('\n')}\n`;
}

export function buildAuditMarkdownReport(
  dataset: AuditDataset,
  findings: readonly AuditFinding[],
  diffSummary: BaselineDiffSummary,
  scopeLabel = 'Full demo tenant audit'
): string {
  const counts = countFindingsBySeverity(findings);
  const lines: string[] = [
    `# Entra AI Identity Threat Audit Report: ${dataset.tenant_display_name}`,
    '',
    `- **Tenant ID**: \`${dataset.tenant_id}\``,
    `- **Primary Domain**: \`${dataset.primary_domain}\``,
    `- **Evaluated As-Of (UTC)**: \`${dataset.as_of_date}\``,
    `- **Export Scope**: ${scopeLabel}`,
    `- **Source Mode**: \`${dataset.source_mode}\` (100% client-side sample data)`,
    `- **Auditor Version**: \`v${dataset.tool_version}\``,
    '',
    '## Executive Risk Summary',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| **Tenant Risk Score** | **${dataset.risk_score} / 100** |`,
    `| **Grade & Posture** | **Grade ${dataset.grade} (${dataset.posture_rating})** |`,
    `| **Recommended Action Window** | ${dataset.recommended_action_window} |`,
    `| **Included Findings** | ${findings.length} (CRITICAL: ${counts.CRITICAL}, HIGH: ${counts.HIGH}, MEDIUM: ${counts.MEDIUM}, LOW: ${counts.LOW}) |`,
    `| **Baseline Diff (After Hardening)** | ${diffSummary.baseline_score} (Grade ${diffSummary.baseline_grade}) -> ${diffSummary.current_score} (Grade ${diffSummary.current_grade}), ${diffSummary.score_delta} pts (${diffSummary.remediated_count} remediated, ${diffSummary.newly_introduced_count} new, ${diffSummary.persistent_count} persistent) |`,
    '',
    '### Modular Hygiene Pack Scorecards',
    '',
    '| Pack | Score | Grade | Weight | Findings (C/H/M/L) | Rule Coverage |',
    '| --- | ---: | --- | ---: | --- | --- |',
  ];

  for (const pack of dataset.pack_scores) {
    const sc = pack.severity_counts;
    lines.push(
      `| ${pack.pack_name} (\`${pack.pack_id}\`) | ${pack.score} / 100 | Grade ${pack.grade} | ${pack.weight_pct}% | ${pack.finding_count} (${sc.CRITICAL}C/${sc.HIGH}H/${sc.MEDIUM}M/${sc.LOW}L) | ${pack.rules_evaluated}/${pack.total_rules} (100%) |`
    );
  }

  const attackPaths = findings.filter((f) => f.attack_path.length > 0);
  if (attackPaths.length > 0) {
    lines.push('', '## Plain-Text Attack Paths', '');
    for (const f of attackPaths) {
      lines.push(`- **[${f.rule_id}]** \`${f.attack_path.join(' -> ')}\``);
    }
  }

  lines.push('', '## Detailed Findings', '');

  for (const sev of SEVERITY_ORDER) {
    const group = findings.filter((f) => f.severity === sev);
    if (group.length === 0) continue;
    lines.push(`### ${sev} (${group.length})`, '');
    for (const f of group) {
      lines.push(
        `#### [${f.severity}] ${f.rule_id} - ${f.title} (${f.subject_name})`,
        '',
        `- **Finding ID**: \`${f.finding_id}\``,
        `- **Subject**: ${f.subject_name} (\`${f.subject_type}\`, \`${f.subject_id}\`)`,
        `- **Category**: ${f.category}`,
        `- **Remediation Reference**: \`${f.remediation_id}\``,
        `- **Summary**: ${f.summary}`,
        `- **Why It Matters**: ${f.plain_english_risk}`,
        `- **Plain-English Fix**: ${f.plain_english_fix}`,
        ...(f.attack_path.length > 0
          ? [`- **Attack Path**: \`${f.attack_path.join(' -> ')}\``]
          : []),
        '- **Control Mappings**:',
        ...f.control_mappings.map(
          (m) => `  - ${m.framework}: ${m.control_id} (${m.control_name})`
        ),
        ''
      );
    }
  }

  lines.push('---', '', `> ${dataset.standards_note}`, '');
  return lines.join('\n');
}
