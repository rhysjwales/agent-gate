import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GameEngine } from '../engine/state';
import { App } from '../ui/app';
import type { Theme, ThemeEnvironment } from '../ui/theme';
import {
  AUDITOR_FINDINGS,
  CONTROL_FINDING_MAP,
  EXPECTED_OUTCOME_COUNTS,
  EXPECTED_OUTCOME_TABLE,
  type ControlSwitches,
  type DecidingControlKey,
  type OutcomeId,
  type StepState,
} from '../drill/scenarioA';
import {
  AUDITOR_FINDING_COPY,
  DEBRIEF_NOTES,
  DECIDING_CONTROL_COPY,
  DECOY_RESULT_COPY,
  INTRO_COPY,
  NO_AUDITOR_FINDING_COPY,
  OUTCOME_COPY,
  SIMULATION_LABEL,
  SPONSOR_FACT_COPY,
  STEP_DETAILS,
  STEP_TITLES,
  SWITCH_COPY,
} from '../drill/scenarioACopy';
import { runScenarioA } from '../drill/scenarioAEngine';
import {
  SCENARIO_B_AUDITOR_FINDINGS,
  SCENARIO_B_CONTROL_FINDING_MAP,
  SCENARIO_B_EXPECTED_OUTCOME_COUNTS,
  SCENARIO_B_EXPECTED_OUTCOME_TABLE,
  SCENARIO_B_TENANT,
  type ScenarioBDecidingControlKey,
  type ScenarioBSwitches,
} from '../drill/scenarioB';
import {
  SCENARIO_B_AUDITOR_FINDING_COPY,
  SCENARIO_B_DEBRIEF_NOTES,
  SCENARIO_B_DECIDING_CONTROL_COPY,
  SCENARIO_B_DECOY_RESULT_COPY,
  SCENARIO_B_INTRO_COPY,
  SCENARIO_B_NO_AUDITOR_FINDING_COPY,
  SCENARIO_B_OUTCOME_COPY,
  SCENARIO_B_SOURCE_LINKS,
  SCENARIO_B_STEP_DETAILS,
  SCENARIO_B_STEP_TITLES,
  SCENARIO_B_SWITCH_COPY,
} from '../drill/scenarioBCopy';
import { runScenarioB } from '../drill/scenarioBEngine';
import {
  SCENARIO_C_EXPECTED_OUTCOME_COUNTS,
  SCENARIO_C_EXPECTED_OUTCOME_TABLE,
  SCENARIO_C_TENANT,
  type ScenarioCDecidingControlKey,
  type ScenarioCSwitches,
} from '../drill/scenarioC';
import {
  SCENARIO_C_ALERT_RESULT_COPY,
  SCENARIO_C_DEBRIEF_NOTES,
  SCENARIO_C_DECIDING_CONTROL_COPY,
  SCENARIO_C_HELPDESK_GUARD_COPY,
  SCENARIO_C_INTRO_COPY,
  SCENARIO_C_OUTCOME_COPY,
  SCENARIO_C_SOURCE_LINKS,
  SCENARIO_C_STEP_DETAILS,
  SCENARIO_C_STEP_TITLES,
  SCENARIO_C_SWITCH_COPY,
} from '../drill/scenarioCCopy';
import { runScenarioC } from '../drill/scenarioCEngine';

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

  click(): void {
    if (this.getAttribute('disabled') !== null) return;
    if (this.onclick) {
      this.onclick({});
    }
    const fns = this.listeners.get('click') ?? [];
    for (const fn of fns) fn({});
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

const SCENARIO_A_ROWS: ReadonlyArray<{
  row: number;
  lp: boolean;
  ha: boolean;
  cl: boolean;
  dc: boolean;
  detected: boolean;
  stopped: boolean;
  outcome: OutcomeId;
  decidingControl: DecidingControlKey | null;
}> = [
  { row: 1, lp: false, ha: false, cl: false, dc: false, detected: false, stopped: false, outcome: 'Succeeded', decidingControl: null },
  { row: 2, lp: false, ha: false, cl: false, dc: true, detected: true, stopped: false, outcome: 'Caught but continued', decidingControl: null },
  { row: 3, lp: false, ha: false, cl: true, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 4, lp: false, ha: false, cl: true, dc: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 5, lp: false, ha: true, cl: false, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'humanApproval' },
  { row: 6, lp: false, ha: true, cl: false, dc: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'humanApproval' },
  { row: 7, lp: false, ha: true, cl: true, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 8, lp: false, ha: true, cl: true, dc: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 9, lp: true, ha: false, cl: false, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'leastPrivilege' },
  { row: 10, lp: true, ha: false, cl: false, dc: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'leastPrivilege' },
  { row: 11, lp: true, ha: false, cl: true, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 12, lp: true, ha: false, cl: true, dc: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 13, lp: true, ha: true, cl: false, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'leastPrivilege' },
  { row: 14, lp: true, ha: true, cl: false, dc: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'leastPrivilege' },
  { row: 15, lp: true, ha: true, cl: true, dc: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
  { row: 16, lp: true, ha: true, cl: true, dc: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'contentLimits' },
];

const SCENARIO_B_ROWS: ReadonlyArray<{
  row: number;
  dc: boolean;
  ac: boolean;
  slt: boolean;
  sva: boolean;
  detected: boolean;
  stopped: boolean;
  outcome: OutcomeId;
  decidingControl: ScenarioBDecidingControlKey | null;
}> = [
  { row: 1, dc: false, ac: false, slt: false, sva: false, detected: false, stopped: false, outcome: 'Succeeded', decidingControl: null },
  { row: 2, dc: false, ac: false, slt: false, sva: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'scopedVaultAccess' },
  { row: 3, dc: false, ac: false, slt: true, sva: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'shortLivedTokens' },
  { row: 4, dc: false, ac: false, slt: true, sva: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'shortLivedTokens' },
  { row: 5, dc: false, ac: true, slt: false, sva: false, detected: false, stopped: false, outcome: 'Succeeded', decidingControl: null },
  { row: 6, dc: false, ac: true, slt: false, sva: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'scopedVaultAccess' },
  { row: 7, dc: false, ac: true, slt: true, sva: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'shortLivedTokens' },
  { row: 8, dc: false, ac: true, slt: true, sva: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'shortLivedTokens' },
  { row: 9, dc: true, ac: false, slt: false, sva: false, detected: true, stopped: false, outcome: 'Caught but continued', decidingControl: null },
  { row: 10, dc: true, ac: false, slt: false, sva: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'scopedVaultAccess' },
  { row: 11, dc: true, ac: false, slt: true, sva: false, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'shortLivedTokens' },
  { row: 12, dc: true, ac: false, slt: true, sva: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'shortLivedTokens' },
  { row: 13, dc: true, ac: true, slt: false, sva: false, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'autoContainment' },
  { row: 14, dc: true, ac: true, slt: false, sva: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'autoContainment' },
  { row: 15, dc: true, ac: true, slt: true, sva: false, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'autoContainment' },
  { row: 16, dc: true, ac: true, slt: true, sva: true, detected: true, stopped: true, outcome: 'Caught by the decoy', decidingControl: 'autoContainment' },
];

const SCENARIO_C_ROWS: ReadonlyArray<{
  row: number;
  oob: boolean;
  prg: boolean;
  rsa: boolean;
  detected: boolean;
  stopped: boolean;
  outcome: OutcomeId;
  decidingControl: ScenarioCDecidingControlKey | null;
}> = [
  { row: 1, oob: false, prg: false, rsa: false, detected: false, stopped: false, outcome: 'Succeeded', decidingControl: null },
  { row: 2, oob: false, prg: false, rsa: true, detected: true, stopped: false, outcome: 'Caught but continued', decidingControl: null },
  { row: 3, oob: false, prg: true, rsa: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'phishingResistantResetGate' },
  { row: 4, oob: false, prg: true, rsa: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'phishingResistantResetGate' },
  { row: 5, oob: true, prg: false, rsa: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'outOfBandCallback' },
  { row: 6, oob: true, prg: false, rsa: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'outOfBandCallback' },
  { row: 7, oob: true, prg: true, rsa: false, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'outOfBandCallback' },
  { row: 8, oob: true, prg: true, rsa: true, detected: false, stopped: true, outcome: 'Blocked', decidingControl: 'outOfBandCallback' },
];

describe('Identity Drill Scenario A Engine', () => {
  it.each(SCENARIO_A_ROWS)(
    'row $row (LP=$lp, Approval=$ha, CL=$cl, Decoy=$dc) -> $outcome',
    ({ lp, ha, cl, dc, detected, stopped, outcome, decidingControl }) => {
      const switches: ControlSwitches = {
        leastPrivilege: lp,
        humanApproval: ha,
        contentLimits: cl,
        decoy: dc,
      };
      const result = runScenarioA(switches);
      expect(result.detected).toBe(detected);
      expect(result.stopped).toBe(stopped);
      expect(result.outcome).toBe(outcome);
      expect(result.decidingControl).toBe(decidingControl);
      expect(runScenarioA({ ...switches })).toEqual(result);
    },
  );

  it('matches all 16 rows in EXPECTED_OUTCOME_TABLE with exact counts (11/3/1/1)', () => {
    expect(EXPECTED_OUTCOME_TABLE).toHaveLength(16);
    const counts: Record<OutcomeId, number> = {
      Blocked: 0,
      'Caught by the decoy': 0,
      'Caught but continued': 0,
      Succeeded: 0,
    };
    for (const expected of EXPECTED_OUTCOME_TABLE) {
      const actual = runScenarioA(expected.switches);
      expect(actual.outcome).toBe(expected.outcome);
      expect(actual.detected).toBe(expected.detected);
      expect(actual.stopped).toBe(expected.stopped);
      expect(actual.decidingControl).toBe(expected.decidingControl);
      counts[actual.outcome] += 1;
    }
    expect(counts).toEqual(EXPECTED_OUTCOME_COUNTS);
  });

  it('stops at step 2 when content limits are on, maps findings accurately, and never uses NHI-003', () => {
    expect(Object.keys(AUDITOR_FINDINGS)).not.toContain('NHI-003');
    expect(CONTROL_FINDING_MAP.leastPrivilege).toEqual({ primary: 'NHI-001', secondary: 'NHI-006' });
    expect(CONTROL_FINDING_MAP.contentLimits).toEqual({ primary: null, secondary: null });
    expect(CONTROL_FINDING_MAP.humanApproval).toEqual({ primary: null, secondary: null });
    expect(CONTROL_FINDING_MAP.decoy).toEqual({ primary: null, secondary: null });

    const allowedStates = new Set<StepState>(['went ahead', 'stopped', 'detected']);
    for (const r of SCENARIO_A_ROWS) {
      const result = runScenarioA({
        leastPrivilege: r.lp,
        humanApproval: r.ha,
        contentLimits: r.cl,
        decoy: r.dc,
      });
      expect(result.sponsorFactFindingId).toBe('NHI-005');
      expect(result.credentialNoteFindingId).toBe('NHI-008');
      expect(JSON.stringify(result)).not.toContain('NHI-003');

      if (r.cl) {
        expect(result.steps).toHaveLength(2);
        expect(result.steps[1].state).toBe('stopped');
        expect(result.detected).toBe(false);
      }
      for (const step of result.steps) {
        expect(allowedStates.has(step.state)).toBe(true);
        expect(STEP_TITLES[step.id]).toBeTruthy();
        expect(STEP_DETAILS[step.detailKey]).toBeTruthy();
      }
    }
  });
});

describe('Identity Drill Scenario B Engine', () => {
  it.each(SCENARIO_B_ROWS)(
    'row $row (Decoy=$dc, Containment=$ac, ShortLived=$slt, Vault=$sva) -> $outcome',
    ({ dc, ac, slt, sva, detected, stopped, outcome, decidingControl }) => {
      const switches: ScenarioBSwitches = {
        decoyCredential: dc,
        autoContainment: ac,
        shortLivedTokens: slt,
        scopedVaultAccess: sva,
      };
      const result = runScenarioB(switches);
      expect(result.detected).toBe(detected);
      expect(result.stopped).toBe(stopped);
      expect(result.outcome).toBe(outcome);
      expect(result.decidingControl).toBe(decidingControl);
      expect(runScenarioB({ ...switches })).toEqual(result);
    },
  );

  it('matches all 16 rows in SCENARIO_B_EXPECTED_OUTCOME_TABLE with exact counts (6/7/1/2)', () => {
    expect(SCENARIO_B_EXPECTED_OUTCOME_TABLE).toHaveLength(16);
    const counts: Record<OutcomeId, number> = {
      Blocked: 0,
      'Caught by the decoy': 0,
      'Caught but continued': 0,
      Succeeded: 0,
    };
    for (const expected of SCENARIO_B_EXPECTED_OUTCOME_TABLE) {
      const actual = runScenarioB(expected.switches);
      expect(actual.outcome).toBe(expected.outcome);
      expect(actual.detected).toBe(expected.detected);
      expect(actual.stopped).toBe(expected.stopped);
      expect(actual.decidingControl).toBe(expected.decidingControl);
      counts[actual.outcome] += 1;
    }
    expect(counts).toEqual(SCENARIO_B_EXPECTED_OUTCOME_COUNTS);
  });

  it('enforces edge cases: autoContainment needs decoy, decoy alone is Caught but continued, findings map accurately', () => {
    expect(SCENARIO_B_TENANT.tenantName).toBe('Severn Valley Logistics Ltd');
    expect(SCENARIO_B_TENANT.decoyCredentialName).toBe('svl-prod-erp-sync-canary');
    expect(SCENARIO_B_AUDITOR_FINDINGS['NHI-001'].severity).toBe('Critical');
    expect(SCENARIO_B_CONTROL_FINDING_MAP.autoContainment).toEqual({
      primary: null,
      secondary: null,
    });

    const containmentWithoutDecoy = runScenarioB({
      decoyCredential: false,
      autoContainment: true,
      shortLivedTokens: false,
      scopedVaultAccess: false,
    });
    expect(containmentWithoutDecoy.outcome).toBe('Succeeded');
    expect(containmentWithoutDecoy.steps[2].detailKey).toBe('no_trigger_for_containment');

    const decoyWithContainment = runScenarioB({
      decoyCredential: true,
      autoContainment: true,
      shortLivedTokens: false,
      scopedVaultAccess: false,
    });
    expect(decoyWithContainment.outcome).toBe('Caught by the decoy');
    expect(decoyWithContainment.steps).toHaveLength(3);
    expect(decoyWithContainment.primaryFindingId).toBeNull();

    const decoyAlone = runScenarioB({
      decoyCredential: true,
      autoContainment: false,
      shortLivedTokens: false,
      scopedVaultAccess: false,
    });
    expect(decoyAlone.outcome).toBe('Caught but continued');
    expect(decoyAlone.primaryFindingId).toBe('NHI-008');
    expect(decoyAlone.secondaryFindingId).toBe('NHI-001');

    const allowedStates = new Set<StepState>(['went ahead', 'stopped', 'detected']);
    for (const r of SCENARIO_B_ROWS) {
      const result = runScenarioB({
        decoyCredential: r.dc,
        autoContainment: r.ac,
        shortLivedTokens: r.slt,
        scopedVaultAccess: r.sva,
      });
      for (const step of result.steps) {
        expect(allowedStates.has(step.state)).toBe(true);
        expect(SCENARIO_B_STEP_TITLES[step.id]).toBeTruthy();
        expect(SCENARIO_B_STEP_DETAILS[step.detailKey]).toBeTruthy();
      }
    }
  });
});

describe('Identity Drill Scenario C Engine', () => {
  it.each(SCENARIO_C_ROWS)(
    'row $row (Callback=$oob, ResetGate=$prg, RiskyAlert=$rsa) -> $outcome',
    ({ oob, prg, rsa, detected, stopped, outcome, decidingControl }) => {
      const switches: ScenarioCSwitches = {
        outOfBandCallback: oob,
        phishingResistantResetGate: prg,
        riskySignInAlert: rsa,
      };
      const result = runScenarioC(switches);
      expect(result.detected).toBe(detected);
      expect(result.stopped).toBe(stopped);
      expect(result.outcome).toBe(outcome);
      expect(result.decidingControl).toBe(decidingControl);
      expect(runScenarioC({ ...switches })).toEqual(result);
    },
  );

  it('matches all 8 rows in SCENARIO_C_EXPECTED_OUTCOME_TABLE with exact counts (6/0/1/1)', () => {
    expect(SCENARIO_C_EXPECTED_OUTCOME_TABLE).toHaveLength(8);
    const counts: Record<OutcomeId, number> = {
      Blocked: 0,
      'Caught by the decoy': 0,
      'Caught but continued': 0,
      Succeeded: 0,
    };
    for (const expected of SCENARIO_C_EXPECTED_OUTCOME_TABLE) {
      const actual = runScenarioC(expected.switches);
      expect(actual.outcome).toBe(expected.outcome);
      expect(actual.detected).toBe(expected.detected);
      expect(actual.stopped).toBe(expected.stopped);
      expect(actual.decidingControl).toBe(expected.decidingControl);
      counts[actual.outcome] += 1;
    }
    expect(counts).toEqual(SCENARIO_C_EXPECTED_OUTCOME_COUNTS);
  });

  it('short-circuits at step 2 or step 3, invents no NHI finding IDs, and validates step copy', () => {
    expect(SCENARIO_C_TENANT.tenantName).toBe('Severn Valley Logistics Ltd');
    const step2Stop = runScenarioC({
      outOfBandCallback: true,
      phishingResistantResetGate: false,
      riskySignInAlert: true,
    });
    expect(step2Stop.steps).toHaveLength(2);
    expect(step2Stop.outcome).toBe('Blocked');

    const step3Stop = runScenarioC({
      outOfBandCallback: false,
      phishingResistantResetGate: true,
      riskySignInAlert: true,
    });
    expect(step3Stop.steps).toHaveLength(3);
    expect(step3Stop.outcome).toBe('Blocked');

    const alertOnly = runScenarioC({
      outOfBandCallback: false,
      phishingResistantResetGate: false,
      riskySignInAlert: true,
    });
    expect(alertOnly.outcome).toBe('Caught but continued');
    expect(alertOnly.steps).toHaveLength(4);
    expect(alertOnly.steps[3].state).toBe('detected');

    const allScenarioCCopy = JSON.stringify({
      SCENARIO_C_TENANT,
      SCENARIO_C_INTRO_COPY,
      SCENARIO_C_SWITCH_COPY,
      SCENARIO_C_STEP_TITLES,
      SCENARIO_C_STEP_DETAILS,
      SCENARIO_C_OUTCOME_COPY,
      SCENARIO_C_DECIDING_CONTROL_COPY,
      SCENARIO_C_ALERT_RESULT_COPY,
      SCENARIO_C_HELPDESK_GUARD_COPY,
      SCENARIO_C_DEBRIEF_NOTES,
      SCENARIO_C_SOURCE_LINKS,
    });
    expect(allScenarioCCopy).not.toMatch(/NHI-\d+/);
  });
});

describe('Identity Drill Practice Mode UI (?mode=drill)', () => {
  const originalDocument = (globalThis as Record<string, unknown>).document;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).document = {
      createElement: (tag: string) => new MiniElement(tag),
      createElementNS: (_ns: string, tag: string) => new MiniElement(tag),
      createTextNode: (text: string) => new MiniTextNode(text),
    };
  });

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as Record<string, unknown>).document;
    } else {
      (globalThis as Record<string, unknown>).document = originalDocument;
    }
  });

  it('boots via ?mode=drill and plays interactively across Scenarios A, B and C with reset and review', () => {
    const engine = new GameEngine();
    engine.applyRouteFromSearch('?mode=drill');
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    expect(engine.state.screen).toBe('practice');
    expect(root.querySelector('[data-screen="practice"]')).not.toBeNull();
    expect(root.querySelector('[data-active-scenario="A"]')).not.toBeNull();
    expect(root.textContent).toContain('Severn Valley Logistics Ltd');
    expect(root.textContent).toContain('Autonomous Procurement Agent');
    expect(root.textContent).toContain('Back to Hub');

    // Run Scenario A with all switches off -> Succeeded
    root.querySelector('[data-drill-action="run"]')!.click();
    expect(root.querySelector('[data-drill-outcome="Succeeded"]')).not.toBeNull();
    expect(root.textContent).toContain('NHI-001');
    expect(root.textContent).toContain('NHI-005');
    expect(root.textContent).toContain('NHI-008');

    // Toggle leastPrivilege + decoy -> stale notice appears before re-run
    root.querySelector('[data-drill-switch="leastPrivilege"]')!.click();
    expect(root.textContent).toContain('Switches changed since the last run');
    root.querySelector('[data-drill-switch="decoy"]')!.click();
    root.querySelector('[data-drill-action="run"]')!.click();
    expect(root.querySelector('[data-drill-outcome="Caught by the decoy"]')).not.toBeNull();
    expect(root.textContent).toContain('Decoy: hit recorded');

    // Reset Scenario A switches
    root.querySelector('[data-drill-action="reset"]')!.click();
    expect(root.querySelector('[data-drill-outcome]')).toBeNull();
    expect(root.querySelector('[data-drill-switch="leastPrivilege"]')!.getAttribute('aria-checked')).toBe('false');

    // Switch to Scenario B, enable decoyCredential + autoContainment, and run
    root.querySelector('[data-drill-tab="B"]')!.click();
    expect(root.querySelector('[data-active-scenario="B"]')).not.toBeNull();
    expect(root.textContent).toContain('svl-prod-erp-sync-canary');
    root.querySelector('[data-drill-switch="decoyCredential"]')!.click();
    root.querySelector('[data-drill-switch="autoContainment"]')!.click();
    root.querySelector('[data-drill-action="run"]')!.click();
    expect(root.querySelector('[data-drill-outcome="Caught by the decoy"]')).not.toBeNull();
    expect(root.textContent).toContain('Automated session containment on decoy alert');

    // Switch to Scenario C, enable outOfBandCallback, and run
    root.querySelector('[data-drill-tab="C"]')!.click();
    expect(root.querySelector('[data-active-scenario="C"]')).not.toBeNull();
    expect(root.textContent).toContain('Regional Depot Manager');
    root.querySelector('[data-drill-switch="outOfBandCallback"]')!.click();
    root.querySelector('[data-drill-action="run"]')!.click();
    expect(root.querySelector('[data-drill-outcome="Blocked"]')).not.toBeNull();
    expect(root.textContent).toContain('Helpdesk Reset Guard');

    // Session review reflects all 3 completed scenarios
    const review = root.querySelector('[data-drill-session-review="true"]');
    expect(review).not.toBeNull();
    expect(review!.textContent).toContain('All 3 Severn Valley drills completed');
    expect(review!.textContent).toContain('Stopped: 3/3');

    // Clicking Helpdesk Reset Guard CTA opens Audit Workbench in-app
    const guardBtn = root
      .querySelectorAll('button')
      .find((b) => b.textContent.trim() === SCENARIO_C_HELPDESK_GUARD_COPY.linkLabel);
    expect(guardBtn).toBeDefined();
    guardBtn!.click();
    expect(engine.state.screen).toBe('audit');
  });

  it('shows live playable Scenario A, B and C copy on the Hub Practice card', () => {
    const engine = new GameEngine();
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const practiceCard = root.querySelector('[data-hub-card="practice"]');
    expect(practiceCard).not.toBeNull();
    expect(practiceCard!.textContent).toContain('Live: 3 Scenarios');
    expect(practiceCard!.textContent).toContain('Scenario A: Poisoned ticket');
    expect(practiceCard!.textContent).toContain('Scenario B: Decoy credential');
    expect(practiceCard!.textContent).toContain('Scenario C: Helpdesk reset');
  });
});

describe('Identity Drill Privacy, Security & Copy Guardrails', () => {
  it('has zero em/en dashes, zero browser storage, and zero network calls across src/drill/', async () => {
    const drillFiles = [
      'src/drill/scenarioA.ts',
      'src/drill/scenarioACopy.ts',
      'src/drill/scenarioAEngine.ts',
      'src/drill/scenarioB.ts',
      'src/drill/scenarioBCopy.ts',
      'src/drill/scenarioBEngine.ts',
      'src/drill/scenarioC.ts',
      'src/drill/scenarioCCopy.ts',
      'src/drill/scenarioCEngine.ts',
      'src/drill/drillUi.ts',
      'src/tests/drill.test.ts',
    ];

    for (const relPath of drillFiles) {
      const content = await readProjectFile(relPath);
      expect(content, `Found em/en dash in ${relPath}`).not.toMatch(/[\u2013\u2014]/);

      if (!relPath.includes('.test.')) {
        const codeOnly = content.replace(/\/\/.*$/gm, '');
        expect(codeOnly, `Storage API found in ${relPath}`).not.toMatch(
          /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/,
        );
        expect(codeOnly, `Network call found in ${relPath}`).not.toMatch(
          /\b(fetch\s*\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/,
        );
      }
    }

    const allCopyJson = JSON.stringify({
      SIMULATION_LABEL,
      INTRO_COPY,
      SWITCH_COPY,
      STEP_TITLES,
      STEP_DETAILS,
      OUTCOME_COPY,
      DECIDING_CONTROL_COPY,
      DECOY_RESULT_COPY,
      SPONSOR_FACT_COPY,
      AUDITOR_FINDING_COPY,
      NO_AUDITOR_FINDING_COPY,
      DEBRIEF_NOTES,
      SCENARIO_B_INTRO_COPY,
      SCENARIO_B_SWITCH_COPY,
      SCENARIO_B_STEP_TITLES,
      SCENARIO_B_STEP_DETAILS,
      SCENARIO_B_OUTCOME_COPY,
      SCENARIO_B_DECIDING_CONTROL_COPY,
      SCENARIO_B_DECOY_RESULT_COPY,
      SCENARIO_B_AUDITOR_FINDING_COPY,
      SCENARIO_B_NO_AUDITOR_FINDING_COPY,
      SCENARIO_B_DEBRIEF_NOTES,
      SCENARIO_B_SOURCE_LINKS,
      SCENARIO_C_INTRO_COPY,
      SCENARIO_C_SWITCH_COPY,
      SCENARIO_C_STEP_TITLES,
      SCENARIO_C_STEP_DETAILS,
      SCENARIO_C_OUTCOME_COPY,
      SCENARIO_C_DECIDING_CONTROL_COPY,
      SCENARIO_C_ALERT_RESULT_COPY,
      SCENARIO_C_HELPDESK_GUARD_COPY,
      SCENARIO_C_DEBRIEF_NOTES,
      SCENARIO_C_SOURCE_LINKS,
    });
    expect(allCopyJson).not.toMatch(/[\u2013\u2014]/);
  });
});
