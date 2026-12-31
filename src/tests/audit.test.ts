import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GameEngine } from '../engine/state';
import { App } from '../ui/app';
import type { Theme, ThemeEnvironment } from '../ui/theme';
import {
  SEVERN_VALLEY_AUDIT_DATASET,
  SEVERN_VALLEY_BASELINE_DIFF,
} from '../audit/auditorData';
import {
  buildAuditMarkdownReport,
  buildFindingsCsvExport,
  buildFindingsJsonExport,
  countFindingsBySeverity,
  filterAuditorFindings,
} from '../audit/auditorEngine';
import {
  buildPowerShellFilename,
  generateFindingPowerShell,
  generateFullRemediationPack,
  psCommentEscape,
  psSingleQuoteEscape,
  REMEDIATION_SPECS,
} from '../audit/powershellRemediation';
import {
  appendResetLedgerEntry,
  createSampleResetLedger,
  evaluateResetCheck,
  exportResetLedgerCsv,
  exportResetLedgerJson,
  verifyResetLedger,
} from '../audit/resetLedger';
import {
  analyseEntraExport,
  generateEntraJsonReport,
  generateEntraMarkdownReport,
  MICROSOFT_GRAPH_APP_ROLE_IDS,
  parseCsvRecords,
  resolveMicrosoftGraphAppRoleId,
} from '../audit/entraRiskRules';
import {
  restorePiiTokens,
  sanitiseUkPii,
  type PiiCategoryId,
} from '../audit/piiRules';
import {
  SAMPLE_ENTRA_HARDENED_EXPORT,
  SAMPLE_ENTRA_TENANT_EXPORT,
  SAMPLE_INCIDENT_LOG,
  SAMPLE_UK_SME_PROMPT,
} from '../audit/samples';

const FIXED_DATE = new Date('2026-12-20T12:00:00Z');

class MiniTextNode {
  nodeValue: string;
  constructor(text: string) {
    this.nodeValue = text;
  }
  get textContent(): string {
    return this.nodeValue;
  }
}

class MiniElement {
  tagName: string;
  className = '';
  attrs = new Map<string, string>();
  dataset: Record<string, string> = {};
  children: (MiniElement | MiniTextNode)[] = [];
  onclick: ((ev: unknown) => unknown) | null = null;
  listeners = new Map<string, ((ev: unknown) => unknown)[]>();
  style: Record<string, string> = {};
  value = '';
  checked = false;

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get firstChild(): MiniElement | MiniTextNode | null {
    return this.children[0] ?? null;
  }

  appendChild<T extends MiniElement | MiniTextNode>(child: T): T {
    this.children.push(child);
    return child;
  }

  removeChild<T extends MiniElement | MiniTextNode>(child: T): T {
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    return child;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') {
      this.className = value;
    } else if (name === 'value') {
      this.value = value;
    } else if (name === 'checked') {
      this.checked = true;
    } else if (name.startsWith('data-')) {
      const camel = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
      this.dataset[camel] = value;
    }
  }

  getAttribute(name: string): string | null {
    if (name === 'class') return this.className || null;
    return this.attrs.get(name) ?? null;
  }

  addEventListener(type: string, fn: (ev: unknown) => unknown): void {
    const existing = this.listeners.get(type) ?? [];
    existing.push(fn);
    this.listeners.set(type, existing);
  }

  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const eventObj = { target: this, preventDefault: () => {}, ...ev };
    const fns = this.listeners.get(type) ?? [];
    for (const fn of fns) fn(eventObj);
  }

  click(): void {
    if (this.onclick) {
      this.onclick({ target: this, preventDefault: () => {} });
    }
    this.dispatch('click');
  }

  get textContent(): string {
    return this.children.map((c) => c.textContent).join('');
  }

  private matchesSimpleSelector(selector: string): boolean {
    const attrMatch = selector.match(/^([a-z0-9]*)?\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i);
    if (attrMatch) {
      const [, tagPart, attrName, attrVal] = attrMatch;
      if (tagPart && this.tagName !== tagPart.toUpperCase()) return false;
      const actual = this.getAttribute(attrName);
      if (attrVal === undefined) return actual !== null;
      return actual === attrVal;
    }
    if (selector.startsWith('.')) {
      const classes = this.className.split(/\s+/).filter(Boolean);
      const want = selector.slice(1).split('[');
      if (!classes.includes(want[0])) return false;
      if (want.length > 1) {
        const attrName = want[1].replace(/\]$/, '');
        return this.getAttribute(attrName) !== null;
      }
      return true;
    }
    return this.tagName === selector.toUpperCase();
  }

  querySelectorAll(selector: string): MiniElement[] {
    const results: MiniElement[] = [];
    const walk = (node: MiniElement) => {
      for (const child of node.children) {
        if (child instanceof MiniElement) {
          if (child.matchesSimpleSelector(selector)) {
            results.push(child);
          }
          walk(child);
        }
      }
    };
    walk(this);
    return results;
  }

  querySelector(selector: string): MiniElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function createMockThemeEnv(initial: Theme = 'light'): ThemeEnvironment {
  let explicit: Theme | null = null;
  return {
    getThemeAttr: () => explicit,
    setThemeAttr: (next: Theme) => {
      explicit = next;
    },
    matchDarkScheme: () => ({
      matches: initial === 'dark',
    }),
  };
}

async function readProjectFile(relativePath: string): Promise<string> {
  const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
    readFileSync: (fileUrl: URL, encoding: string) => string;
  };
  return fsMod.readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf-8');
}

describe('Entra AI Identity Auditor - Findings, Filters & Exports', () => {
  it('loads authentic Severn Valley Logistics findings including NHI-001 through NHI-008 and baseline diff', () => {
    const findings = SEVERN_VALLEY_AUDIT_DATASET.findings;
    expect(findings).toHaveLength(33);
    expect(SEVERN_VALLEY_AUDIT_DATASET.risk_score).toBe(97);
    expect(SEVERN_VALLEY_AUDIT_DATASET.grade).toBe('F');

    const ruleIds = new Set(findings.map((f) => f.rule_id));
    for (const requiredRule of [
      'NHI-001',
      'NHI-002',
      'NHI-003',
      'NHI-004',
      'NHI-005',
      'NHI-006',
      'NHI-007',
      'NHI-008',
    ]) {
      expect(ruleIds.has(requiredRule), `Missing ${requiredRule}`).toBe(true);
    }

    const counts = countFindingsBySeverity(findings);
    expect(counts).toEqual({ CRITICAL: 11, HIGH: 14, MEDIUM: 7, LOW: 1 });

    expect(SEVERN_VALLEY_BASELINE_DIFF.baseline_score).toBe(97);
    expect(SEVERN_VALLEY_BASELINE_DIFF.current_score).toBe(3);
    expect(SEVERN_VALLEY_BASELINE_DIFF.score_delta).toBe(-94);
    expect(SEVERN_VALLEY_BASELINE_DIFF.remediated_count).toBe(31);
  });

  it('filters demo tenant findings by severity, pack, and keyword', () => {
    const all = SEVERN_VALLEY_AUDIT_DATASET.findings;

    const criticalOnly = filterAuditorFindings(all, {
      severity: 'CRITICAL',
      pack: 'ALL',
      searchQuery: '',
    });
    expect(criticalOnly).toHaveLength(11);
    expect(criticalOnly.every((f) => f.severity === 'CRITICAL')).toBe(true);

    const nhiHigh = filterAuditorFindings(all, {
      severity: 'HIGH',
      pack: 'nhi',
      searchQuery: '',
    });
    expect(nhiHigh).toHaveLength(5);
    expect(nhiHigh.every((f) => f.pack === 'nhi' && f.severity === 'HIGH')).toBe(true);

    const bySearch = filterAuditorFindings(all, {
      severity: 'ALL',
      pack: 'ALL',
      searchQuery: 'Autonomous Procurement Agent',
    });
    expect(bySearch.length).toBeGreaterThanOrEqual(4);
    expect(bySearch.some((f) => f.rule_id === 'NHI-001')).toBe(true);
    expect(bySearch.some((f) => f.rule_id === 'NHI-005')).toBe(true);
  });

  it('generates valid JSON, CSV, and Markdown audit exports', () => {
    const subset = filterAuditorFindings(SEVERN_VALLEY_AUDIT_DATASET.findings, {
      severity: 'CRITICAL',
      pack: 'nhi',
      searchQuery: '',
    });

    const jsonStr = buildFindingsJsonExport(
      SEVERN_VALLEY_AUDIT_DATASET,
      subset,
      'Critical NHI subset'
    );
    const parsed = JSON.parse(jsonStr);
    expect(parsed.tenant_display_name).toBe('Severn Valley Logistics Ltd');
    expect(parsed.export_scope).toBe('Critical NHI subset');
    expect(parsed.findings).toHaveLength(6);
    expect(parsed.risk_summary.severity_counts.CRITICAL).toBe(6);

    const csvStr = buildFindingsCsvExport(subset);
    const csvLines = csvStr.trim().split('\n');
    expect(csvLines[0]).toBe(
      'finding_id,rule_id,severity,title,subject_name,subject_type,owasp_agentic,nist_nccoe,cyber_essentials,remediation_id'
    );
    expect(csvLines).toHaveLength(7);
    expect(csvStr).toContain('NHI-001');
    expect(csvStr).toContain('ASI03: Identity and Privilege Abuse');

    const mdStr = buildAuditMarkdownReport(
      SEVERN_VALLEY_AUDIT_DATASET,
      subset,
      SEVERN_VALLEY_BASELINE_DIFF,
      'Critical NHI subset'
    );
    expect(mdStr).toContain('# Entra AI Identity Threat Audit Report: Severn Valley Logistics Ltd');
    expect(mdStr).toContain('97 (Grade F) -> 3 (Grade A), -94 pts');
    expect(mdStr).toContain('NHI-001');
    expect(mdStr).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('Dry-Run PowerShell (-WhatIf) Remediation Generator', () => {
  it('generates safe dry-run PowerShell scripts with -WhatIf and tenant guardrails for every finding', () => {
    for (const finding of SEVERN_VALLEY_AUDIT_DATASET.findings) {
      expect(REMEDIATION_SPECS[finding.remediation_id]).toBeDefined();
      const script = generateFindingPowerShell(finding, SEVERN_VALLEY_AUDIT_DATASET);
      expect(script).toContain('#Requires -Version 7.2');
      expect(script).toContain('$WhatIfPreference = $true');
      expect(script).toContain('DRY-RUN MODE ACTIVE (-WhatIf)');
      expect(script).toContain(SEVERN_VALLEY_AUDIT_DATASET.tenant_id);
      expect(script).toContain(finding.finding_id);
      expect(script).toContain('Tenant guardrail failed');
      expect(script).not.toMatch(/[\u2013\u2014]/);
    }

    const pack = generateFullRemediationPack(
      SEVERN_VALLEY_AUDIT_DATASET.findings.slice(0, 5),
      SEVERN_VALLEY_AUDIT_DATASET
    );
    expect(pack).toContain('DRY-RUN PACK ACTIVE (-WhatIf)');
    expect(pack).toContain('$WhatIfPreference = $true');
    expect(pack).toContain('NHI-001');

    expect(buildPowerShellFilename(null)).toBe(
      'severn-valley-dry-run-remediation-pack.ps1'
    );
    expect(buildPowerShellFilename(SEVERN_VALLEY_AUDIT_DATASET.findings[0])).toMatch(
      /^REM-001_Break-AgentDelegationChain_.*\.ps1$/
    );

    expect(psSingleQuoteEscape("O'Connor\nTest")).toBe("O''Connor Test");
    expect(psCommentEscape('Close #> Open <#')).not.toContain('#>');
  });
});

describe('Helpdesk Reset Guard Ledger (In-Memory SHA-256 Hash Chain)', () => {
  it('initialises with verified Severn Valley sample entries and detects tampering', () => {
    const ledger = createSampleResetLedger();
    expect(ledger).toHaveLength(5);
    expect(ledger[0].ticket_id).toBe('GENESIS');

    const check = verifyResetLedger(ledger);
    expect(check.is_valid).toBe(true);
    expect(check.records_checked).toBe(5);
    expect(check.issues).toHaveLength(0);

    // Tamper with record #4 outcome and ensure SHA-256 verification fails
    const tampered = ledger.map((rec, idx) =>
      idx === 3 ? { ...rec, outcome: 'APPROVED' as const } : rec
    );
    const badCheck = verifyResetLedger(tampered);
    expect(badCheck.is_valid).toBe(false);
    expect(badCheck.issues[0].sequence).toBe(4);
  });

  it('approves compliant resets and flags unverified or weak-MFA social engineering attempts', () => {
    const ledger = createSampleResetLedger();

    // 1. Valid standard reset -> APPROVED, risk_flag: none
    const standardApproved = appendResetLedgerEntry(ledger, {
      staff_name: 'Bethan Lloyd',
      target_upn: 'bethan.lloyd@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0501',
      operator_id: 'helpdesk.op01',
      policy_tier: 'standard',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: true,
      peer_admin_callback: false,
      directory_contact_confirmed: true,
      step_up_method: 'none',
      timestamp_utc: '2026-06-16T10:00:00Z',
    });
    expect(standardApproved.record.outcome).toBe('APPROVED');
    expect(standardApproved.record.risk_flag).toBe('none');
    expect(standardApproved.record.sequence).toBe(6);
    expect(verifyResetLedger(standardApproved.entries).is_valid).toBe(true);

    // 2. High-risk voice/SMS social engineering attempt -> DENIED & flagged high-risk
    const socialEngAttempt = appendResetLedgerEntry(standardApproved.entries, {
      staff_name: 'Impersonated CEO',
      target_upn: 'ceo@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0502',
      operator_id: 'helpdesk.op02',
      policy_tier: 'privileged',
      entra_verified_id: false,
      out_of_band_token: false,
      manager_callback: false,
      peer_admin_callback: false,
      directory_contact_confirmed: false,
      step_up_method: 'voice',
      timestamp_utc: '2026-06-16T10:15:00Z',
    });
    expect(socialEngAttempt.record.outcome).toBe('DENIED');
    expect(socialEngAttempt.record.risk_flag).toBe('high-risk-social-engineering');
    expect(socialEngAttempt.record.denial_reason).toContain('Directory contact confirmation');
    expect(socialEngAttempt.record.denial_reason).toContain("step-up method 'voice'");
    expect(verifyResetLedger(socialEngAttempt.entries).is_valid).toBe(true);

    // 3. Privileged policy gap (directory confirmed + Verified ID + peer callback, but missing FIDO2)
    const policyGap = evaluateResetCheck({
      staff_name: 'Cloud Admin',
      target_upn: 'admin.cloud@severnvalleylogistics.example',
      ticket_id: 'INC-2026-0503',
      operator_id: 'helpdesk.op01',
      policy_tier: 'privileged',
      entra_verified_id: true,
      out_of_band_token: false,
      manager_callback: false,
      peer_admin_callback: true,
      directory_contact_confirmed: true,
      step_up_method: 'none',
    });
    expect(policyGap.outcome).toBe('DENIED');
    expect(policyGap.risk_flag).toBe('policy-gap');
    expect(policyGap.denial_reason).toContain('fido2_step_up');

    // Exports
    const jsonExport = JSON.parse(exportResetLedgerJson(socialEngAttempt.entries));
    expect(jsonExport.integrity_verified).toBe(true);
    expect(jsonExport.records_count).toBe(7);

    const csvExport = exportResetLedgerCsv(socialEngAttempt.entries);
    expect(csvExport).toContain('INC-2026-0501');
    expect(csvExport).toContain('high-risk-social-engineering');
  });
});

describe('Ported Entra Risk Check Rules (from ai-identity-risk-check)', () => {
  it('detects Critical/High Graph scopes, appRoleId GUIDs, offline_access, AllPrincipals, unverified publishers, and secret hygiene', () => {
    expect(
      resolveMicrosoftGraphAppRoleId('{9E3F62CF-CA93-4989-B6CE-BF83C28F9FE8}')
    ).toBe('RoleManagement.ReadWrite.Directory');
    expect(Object.keys(MICROSOFT_GRAPH_APP_ROLE_IDS)).toHaveLength(8);

    const sampleResult = analyseEntraExport(SAMPLE_ENTRA_TENANT_EXPORT, {
      referenceDate: FIXED_DATE,
    });
    expect(sampleResult.error).toBeUndefined();
    expect(sampleResult.summary.countsBySeverity.Critical).toBeGreaterThan(0);
    expect(sampleResult.summary.countsBySeverity.High).toBeGreaterThan(0);
    expect(sampleResult.summary.countsBySeverity.Medium).toBeGreaterThan(0);
    expect(sampleResult.summary.countsBySeverity.Low).toBeGreaterThan(0);

    const hardenedResult = analyseEntraExport(SAMPLE_ENTRA_HARDENED_EXPORT, {
      referenceDate: FIXED_DATE,
    });
    expect(hardenedResult.error).toBeUndefined();
    expect(hardenedResult.summary.totalFindings).toBe(0);

    // CSV parsing + OData wrapper support
    const csv = [
      'displayName,consentType,scope,verifiedPublisher,secretStartDateTime,secretEndDateTime',
      '"Acme, Ltd. Mail Tool",AllPrincipals,"Mail.ReadWrite offline_access",null,2026-01-01T00:00:00Z,2028-06-01T00:00:00Z',
    ].join('\r\n');
    expect(parseCsvRecords(csv)[0].displayName).toBe('Acme, Ltd. Mail Tool');
    const csvRes = analyseEntraExport(csv, { referenceDate: FIXED_DATE });
    expect(csvRes.format).toBe('csv');
    expect(csvRes.findings.some((f) => f.ruleId === 'ENTRA-OFFLINE-ACCESS-SENSITIVE')).toBe(true);
    expect(csvRes.findings.some((f) => f.ruleId === 'ENTRA-LONG-LIVED-SECRET')).toBe(true);

    // Reports
    const md = generateEntraMarkdownReport(sampleResult, FIXED_DATE);
    expect(md).toContain('# Microsoft Entra & OAuth Consent Risk Report');
    expect(md).not.toMatch(/[\u2013\u2014]/);

    const jsonReport = JSON.parse(generateEntraJsonReport(sampleResult, FIXED_DATE));
    expect(jsonReport.summary.totalFindings).toBe(sampleResult.summary.totalFindings);
  });

  it('returns clear error messages on empty or malformed JSON/CSV exports', () => {
    expect(analyseEntraExport('').error).toBeDefined();
    expect(analyseEntraExport('{ bad json').error).toContain('Unable to parse JSON');
    expect(analyseEntraExport('DisplayName,Scope\n"Unclosed,Mail.Read').error).toContain(
      'unclosed double quote'
    );
  });
});

describe('Ported UK PII Sanitiser Rules (from ai-identity-risk-check)', () => {
  it('redacts all 8 UK PII and secret categories with zero raw leakage and supports local token restore', () => {
    const res = sanitiseUkPii(SAMPLE_UK_SME_PROMPT);
    for (const cat of res.categories) {
      expect(cat.count, `Expected redactions for ${cat.id}`).toBeGreaterThan(0);
    }

    for (const secret of [
      'alex.morgan@cymruwidgets.example',
      'JX 48 21 90 B',
      'CF10 1EP',
      '7700 900123',
      '20-45-67',
      '87654321',
      'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      '198.51.100.42',
      'sk-proj-',
      'ghp_',
      'AKIA[EXAMPLE-KEY]',
      'eyJ[REDACTED-SAMPLE]',
    ]) {
      expect(res.sanitisedText).not.toContain(secret);
    }

    const logRes = sanitiseUkPii(SAMPLE_INCIDENT_LOG);
    expect(logRes.totalRedactions).toBeGreaterThanOrEqual(8);
    expect(logRes.sanitisedText).not.toContain('finance.director@severnvalleylogistics.example');
    expect(logRes.sanitisedText).not.toContain('ghp_[REDACTED-SAMPLE]');
    const sampleForms = sanitiseUkPii('Token ghp_[REDACTED-SAMPLE] and key AKIA[EXAMPLE-KEY].');
    expect(sampleForms.sanitisedText).not.toContain('ghp_[REDACTED-SAMPLE]');
    expect(sampleForms.sanitisedText).not.toContain('AKIA[EXAMPLE-KEY]');
    expect(sampleForms.sanitisedText).toContain('[API_TOKEN_');
    expect(logRes.sanitisedText).not.toContain('CF31 1AA');

    // Category toggle
    const emailOnly = sanitiseUkPii(
      'Contact alex@example.com at CF31 1AA on 01656 123456.',
      { enabledCategories: new Set<PiiCategoryId>(['email']) }
    );
    expect(emailOnly.sanitisedText).toBe(
      'Contact [EMAIL_1] at CF31 1AA on 01656 123456.'
    );

    // False positive guards
    const benign =
      'Dates: 2026-12-20, 15-04-26. Invoice INV-20-00-00. OpenSSL 3.0.12.1.';
    expect(sanitiseUkPii(benign).totalRedactions).toBe(0);

    // Single-pass token restore
    const restored = restorePiiTokens(
      'Reply for [EMAIL_1] at [UK_POSTCODE_1] and unknown [EMAIL_9].',
      res.tokenMap
    );
    expect(restored.restoredCount).toBe(2);
    expect(restored.restoredText).toContain('alex.morgan@cymruwidgets.example');
    expect(restored.restoredText).toContain('CF10 1EP');
    expect(restored.unmatchedTokens).toEqual(['[EMAIL_9]']);
  });
});

describe('Audit Workbench UI (?tab=audit) Rendering & Sub-Tab Switching', () => {
  const originalDocument = (globalThis as Record<string, unknown>).document;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).document = {
      createElement: (tag: string) => new MiniElement(tag),
      createElementNS: (_ns: string, tag: string) => new MiniElement(tag),
      createTextNode: (text: string) => new MiniTextNode(text),
      getElementById: () => null,
    };
  });

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as Record<string, unknown>).document;
    } else {
      (globalThis as Record<string, unknown>).document = originalDocument;
    }
  });

  it('boots into ?tab=audit, renders all 3 sub-tabs, filters findings, appends reset ledger checks, and switches sub-tabs cleanly', () => {
    const engine = new GameEngine();
    engine.applyRouteFromSearch('?tab=audit');
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    expect(root.querySelector('[data-screen="audit"]')).not.toBeNull();
    expect(root.textContent).toContain('Audit Workbench');
    expect(root.textContent).toContain('Entra AI Identity Auditor');
    expect(root.textContent).toContain('AI Identity Risk Check');
    expect(root.textContent).toContain('Severn Valley Logistics Ltd');
    expect(root.textContent).toContain('NHI-001');
    expect(root.textContent).toContain('DRY-RUN ONLY (-WhatIf)');
    expect(root.textContent).toContain('Helpdesk Reset Guard Ledger');

    // Filter severity to LOW -> only 1 finding card shown
    const lowFilter = root.querySelector('[data-severity-filter="LOW"]');
    expect(lowFilter).not.toBeNull();
    lowFilter!.click();
    const lowCards = root.querySelectorAll('[data-finding-rule]');
    expect(lowCards).toHaveLength(1);
    expect(lowCards[0].getAttribute('data-finding-rule')).toBe('NHI-012');

    // Submit simulated reset check form -> ledger grows from 5 to 6 rows
    const resetForm = root.querySelector('[data-reset-form="true"]');
    expect(resetForm).not.toBeNull();
    resetForm!.dispatch('submit');
    expect(root.textContent).toContain('Sequence #6 APPROVED');

    // Switch to Sub-tab 2: Entra Risk Check
    const riskTab = root.querySelector('[data-audit-tab="risk-check"]');
    expect(riskTab).not.toBeNull();
    riskTab!.click();
    expect(root.querySelector('[data-audit-panel="risk-check"]')).not.toBeNull();
    expect(root.textContent).toContain('Entra & OAuth Consent Risk Check');
    expect(root.textContent).toContain('QuickInvoice Sync Connector');

    // Load hardened sample -> 0 findings
    const hardenedBtn = root.querySelector('[data-risk-sample="hardened"]');
    expect(hardenedBtn).not.toBeNull();
    hardenedBtn!.click();
    expect(root.textContent).toContain(
      'No risky Graph scopes, tenant-wide grants, unverified publishers, or client secret hygiene issues were detected'
    );

    // Switch to Sub-tab 3: PII Sanitiser
    const piiTab = root.querySelector('[data-audit-tab="pii-sanitiser"]');
    expect(piiTab).not.toBeNull();
    piiTab!.click();
    expect(root.querySelector('[data-audit-panel="pii-sanitiser"]')).not.toBeNull();
    expect(root.textContent).toContain('UK PII & Secret Sanitiser');
    expect(root.textContent).toContain('Restore Tokens Locally');

    // Keyboard ArrowLeft from PII Sanitiser wraps back to Entra Risk Check
    const activePiiTab = root.querySelector('[data-audit-tab="pii-sanitiser"]');
    activePiiTab!.dispatch('keydown', { key: 'ArrowLeft' });
    expect(root.querySelector('[data-audit-panel="risk-check"]')).not.toBeNull();

    // Back to Hub works
    const backBtn = root
      .querySelectorAll('button')
      .find((b) => b.textContent.trim() === 'Back to Hub');
    expect(backBtn).not.toBeUndefined();
    backBtn!.click();
    expect(engine.state.screen).toBe('title');
  });
});

describe('Audit Workbench Security, Privacy & Copy Guardrails', () => {
  it('enforces zero em/en dashes, zero browser storage, zero network calls across src/audit/', async () => {
    const auditFiles = [
      'src/audit/types.ts',
      'src/audit/auditorData.ts',
      'src/audit/auditorEngine.ts',
      'src/audit/powershellRemediation.ts',
      'src/audit/resetLedger.ts',
      'src/audit/entraRiskRules.ts',
      'src/audit/piiRules.ts',
      'src/audit/samples.ts',
      'src/audit/auditUi.ts',
      'src/tests/audit.test.ts',
    ];

    for (const relPath of auditFiles) {
      const content = await readProjectFile(relPath);
      expect(content, `Found em/en dash in ${relPath}`).not.toMatch(/[\u2013\u2014]/);

      if (!relPath.includes('.test.')) {
        const codeOnly = content.replace(/\/\/.*$/gm, '');
        expect(codeOnly, `Storage API found in ${relPath}`).not.toMatch(
          /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/
        );
        expect(codeOnly, `Network call found in ${relPath}`).not.toMatch(
          /\b(fetch\s*\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/
        );
      }
    }

    const indexHtml = await readProjectFile('index.html');
    expect(indexHtml).toContain(
      `content="default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';"`
    );
  });
});
