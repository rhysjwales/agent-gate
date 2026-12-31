import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createEndlessShift,
  ENDLESS_WAVE_SIZE,
  getEndlessCompanyForWave,
  getEndlessRequestPool,
  getEndlessRiskPressure,
  prepareEndlessWave,
} from '../engine/endless';
import { GameEngine } from '../engine/state';
import {
  buildSearchForScreen,
  resolveInitialScreenFromSearch,
  syncUrlQueryForScreen,
} from '../engine/routing';
import { App } from '../ui/app';
import type { Theme, ThemeEnvironment } from '../ui/theme';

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

function playCurrentRequest(
  engine: GameEngine,
  grade: 'best' | 'good' | 'poor' | 'fail' = 'best',
  checkEvidence = true
) {
  const req = engine.getCurrentRequest();
  expect(req).toBeDefined();
  if (checkEvidence) {
    engine.checkEvidence('token');
  }
  const opt = req!.options.find((o) => o.grade === grade) || req!.options[0];
  engine.makeDecision(opt.action);
  engine.pickReason(opt.correctReasonIndex);
}

describe('Endless Mode Seeding, Wave Escalation & Deck Cycling', () => {
  it('escalates companies across waves 1, 2, 3, and 4+ with rising risk pressure', () => {
    expect(getEndlessCompanyForWave(1)).toBe('severn-valley-logistics');
    expect(getEndlessCompanyForWave(2)).toBe('taff-vale-housing');
    expect(getEndlessCompanyForWave(3)).toBe('north-quay-payments');
    expect(getEndlessCompanyForWave(4)).toBe('cambrian-water');
    expect(getEndlessCompanyForWave(5)).toBe('cambrian-water');
    expect(getEndlessCompanyForWave(12)).toBe('cambrian-water');

    const p1 = getEndlessRiskPressure(1);
    const p2 = getEndlessRiskPressure(2);
    const p3 = getEndlessRiskPressure(3);
    const p4 = getEndlessRiskPressure(4);
    const p5 = getEndlessRiskPressure(5);

    expect(p1.multiplier).toBe(1.0);
    expect(p2.multiplier).toBeGreaterThan(p1.multiplier);
    expect(p3.multiplier).toBeGreaterThan(p2.multiplier);
    expect(p4.multiplier).toBeGreaterThan(p3.multiplier);
    expect(p5.multiplier).toBeGreaterThan(p4.multiplier);
    expect(p4.maxBestRiskRelief).toBeLessThan(p1.maxBestRiskRelief);
  });

  it('produces deterministic waves for a given seed and cycles all requests without immediate repeats before reshuffling', () => {
    const first = createEndlessShift('SHIFT-DET001');
    const second = createEndlessShift('SHIFT-DET001');

    expect(first.seed).toBe('SHIFT-DET001');
    expect(first.currentWaveRequestIds).toHaveLength(ENDLESS_WAVE_SIZE);
    expect(first.currentWaveRequestIds).toEqual(second.currentWaveRequestIds);

    // Advance both shifts through 6 waves and confirm identical wave escalation and request order
    for (let wave = 2; wave <= 6; wave++) {
      prepareEndlessWave(first, wave);
      prepareEndlessWave(second, wave);
      expect(first.companyId).toBe(getEndlessCompanyForWave(wave));
      expect(first.currentWaveRequestIds).toEqual(second.currentWaveRequestIds);
      expect(new Set(first.currentWaveRequestIds).size).toBe(ENDLESS_WAVE_SIZE);
    }

    // Cycle through the entire Cambrian Water pool (70 requests) across waves 4..30
    const cycleShift = createEndlessShift('SHIFT-CYCLE1');
    const cwPool = getEndlessRequestPool('cambrian-water');
    expect(cwPool.length).toBe(70);

    const allDrawn: string[] = [...cycleShift.currentWaveRequestIds];
    const cwDrawn: string[] = [];

    for (let wave = 2; wave <= 32; wave++) {
      prepareEndlessWave(cycleShift, wave);
      const ids = cycleShift.currentWaveRequestIds;
      expect(new Set(ids).size).toBe(ENDLESS_WAVE_SIZE);

      for (const id of ids) {
        const prev = allDrawn[allDrawn.length - 1];
        expect(id).not.toBe(prev);
        allDrawn.push(id);
        if (wave >= 4) {
          cwDrawn.push(id);
        }
      }
    }

    // First 70 Cambrian Water draws must contain all 70 unique requests with zero repeats
    const firstFullCycle = cwDrawn.slice(0, cwPool.length);
    expect(new Set(firstFullCycle).size).toBe(cwPool.length);
    // After exhausting all 70, the Cambrian Water deck reshuffles cleanly
    expect(cycleShift.decks['cambrian-water']?.reshuffles).toBeGreaterThanOrEqual(1);
    // And the very first request drawn after reshuffle is not an immediate repeat
    expect(cwDrawn[cwPool.length]).not.toBe(cwDrawn[cwPool.length - 1]);
  });

  it('escalates company packs and applies rising risk pressure during live play across waves 1 to 5', () => {
    const engine = new GameEngine();
    engine.startEndlessMode('SHIFT-WAVE01');

    const seenCompanies: string[] = [];
    const seenPools: Record<string, Set<string>> = {
      'severn-valley-logistics': new Set(getEndlessRequestPool('severn-valley-logistics')),
      'taff-vale-housing': new Set(getEndlessRequestPool('taff-vale-housing')),
      'north-quay-payments': new Set(getEndlessRequestPool('north-quay-payments')),
      'cambrian-water': new Set(getEndlessRequestPool('cambrian-water')),
    };

    for (let wave = 1; wave <= 5; wave++) {
      expect(engine.state.endless!.wave).toBe(wave);
      const expectedCompany = getEndlessCompanyForWave(wave);
      expect(engine.state.companyId).toBe(expectedCompany);
      seenCompanies.push(expectedCompany);

      for (let i = 0; i < ENDLESS_WAVE_SIZE; i++) {
        const req = engine.getCurrentRequest()!;
        expect(seenPools[expectedCompany].has(req.id)).toBe(true);
        playCurrentRequest(engine, 'best', true);
        expect(engine.state.screen).toBe('feedback');
        engine.next();
      }
    }

    expect(seenCompanies).toEqual([
      'severn-valley-logistics',
      'taff-vale-housing',
      'north-quay-payments',
      'cambrian-water',
      'cambrian-water',
    ]);
    expect(engine.state.endless!.wavesSurvived).toBe(5);
    expect(engine.state.endless!.requestsCleared).toBe(15);
    expect(engine.state.endless!.wave).toBe(6);

    // Compare mistake risk cost on Wave 1 vs Wave 5 for an identical fail call
    const w1Engine = new GameEngine();
    w1Engine.startEndlessMode('SHIFT-PRESS1');
    const w1Req = w1Engine.getCurrentRequest()!;
    const w1Fail = w1Req.options.find((o) => o.grade === 'fail')!;
    w1Engine.makeDecision(w1Fail.action);
    const w1RiskDelta = w1Engine.state.lastDecision!.metersDelta.risk;

    const w5FailReq = engine.getCurrentRequest()!;
    const w5Fail = w5FailReq.options.find((o) => o.grade === 'fail')!;
    engine.makeDecision(w5Fail.action);
    const w5RiskDelta = engine.state.lastDecision!.metersDelta.risk;

    expect(w5RiskDelta).toBeGreaterThan(w1RiskDelta);
    expect(w5RiskDelta).toBeGreaterThan(w5Fail.meters.risk);
    expect(engine.state.lastDecision!.modifierNotes.some((n) => n.includes('Wave 6 pressure'))).toBe(
      true
    );
  });

  it('tracks current streak of best calls and preserves best streak across resets', () => {
    const engine = new GameEngine();
    engine.startEndlessMode('SHIFT-STRK01');

    // 2 best calls -> streak 2, best 2
    playCurrentRequest(engine, 'best');
    expect(engine.state.endless!.currentStreak).toBe(1);
    expect(engine.state.endless!.bestStreak).toBe(1);
    engine.next();

    playCurrentRequest(engine, 'best');
    expect(engine.state.endless!.currentStreak).toBe(2);
    expect(engine.state.endless!.bestStreak).toBe(2);
    engine.next();

    // 1 good call breaks streak -> current 0, best stays 2
    playCurrentRequest(engine, 'good');
    expect(engine.state.endless!.currentStreak).toBe(0);
    expect(engine.state.endless!.bestStreak).toBe(2);
    expect(engine.state.endless!.wavesSurvived).toBe(1);
    engine.next();

    // 3 best calls in Wave 2 -> current 3, best 3
    for (let i = 0; i < 3; i++) {
      playCurrentRequest(engine, 'best');
      expect(engine.state.endless!.currentStreak).toBe(i + 1);
      expect(engine.state.endless!.bestStreak).toBe(Math.max(2, i + 1));
      engine.next();
    }

    // 1 poor call resets current streak to 0 while keeping best at 3
    playCurrentRequest(engine, 'poor');
    expect(engine.state.endless!.currentStreak).toBe(0);
    expect(engine.state.endless!.bestStreak).toBe(3);
  });
});

describe('Endless Mode Routing, HUD, Breach & Manual End Shift UI', () => {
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

  it('opens Endless Mode via ?mode=endless with compact HUD, visible seed, and polished desk layout', () => {
    expect(resolveInitialScreenFromSearch('?mode=endless')).toBe('endless');
    expect(resolveInitialScreenFromSearch('?MODE=ENDLESS')).toBe('endless');
    expect(buildSearchForScreen('endless')).toBe('?mode=endless');
    expect(buildSearchForScreen('desk', 'endless')).toBe('?mode=endless');
    expect(buildSearchForScreen('report', 'endless')).toBe('?mode=endless');
    expect(() => syncUrlQueryForScreen('desk', 'endless')).not.toThrow();

    // Seed override is test-only; URL query parameters do not override the seed
    const urlOnlyEngine = new GameEngine();
    urlOnlyEngine.applyRouteFromSearch('?mode=endless&seed=SHOULD-NOT-APPLY');
    expect(urlOnlyEngine.state.endless!.seed).not.toBe('SHOULD-NOT-APPLY');

    const engine = new GameEngine();
    const resolved = engine.applyRouteFromSearch('?mode=endless', {
      endlessSeedOverride: 'SHIFT-UI0001',
    });
    expect(resolved).toBe('endless');
    expect(engine.state.mode).toBe('endless');
    expect(engine.state.screen).toBe('desk');

    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const hud = root.querySelector('[data-endless-hud="true"]');
    expect(hud).not.toBeNull();
    expect(hud!.textContent).toContain('Wave 1');
    expect(hud!.textContent).toContain('Severn Valley Logistics');
    expect(hud!.textContent).toContain('Seed: SHIFT-UI0001');
    expect(hud!.textContent).toContain('Cleared');
    expect(hud!.textContent).toContain('Streak');
    expect(hud!.textContent).toContain('Best Streak');
    expect(hud!.textContent).toContain('Score');
    expect(root.querySelector('[data-endless-end-shift="true"]')).not.toBeNull();

    // All three meters rendered in header
    expect(root.querySelector('.meter-risk')).not.toBeNull();
    expect(root.querySelector('.meter-friction')).not.toBeNull();
    expect(root.querySelector('.meter-trust')).not.toBeNull();

    // Polished desk layout reused: choices before evidence, Access Pass collapsed by default
    const evidenceSection = root.querySelector('.evidence-section');
    expect(evidenceSection).not.toBeNull();
    expect(evidenceSection!.getAttribute('data-evidence-open')).toBe('false');
    expect(root.querySelector('.evidence-content')).toBeNull();

    const requestCard = root.querySelector('.request-card')!;
    const cardChildren = requestCard.children.filter(
      (c): c is MiniElement => c instanceof MiniElement
    );
    const decisionIdx = cardChildren.findIndex((c) => c.className.includes('decision-section'));
    const evidenceIdx = cardChildren.findIndex((c) => c.className.includes('evidence-section'));
    expect(decisionIdx).toBeGreaterThan(-1);
    expect(evidenceIdx).toBeGreaterThan(decisionIdx);
    expect(root.querySelectorAll('.decision-btn')).toHaveLength(4);
  });

  it('shows Endless Mode as a secondary entry on the Hub alongside Daily Challenge and launches it', () => {
    const engine = new GameEngine();
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    // Secondary entries sit outside the 4 primary hub cards
    expect(root.querySelectorAll('.hub-card')).toHaveLength(4);
    expect(root.querySelector('[data-hub-daily="true"]')).not.toBeNull();

    const endlessStrip = root.querySelector('[data-hub-endless="true"]');
    expect(endlessStrip).not.toBeNull();
    expect(endlessStrip!.textContent).toContain('Endless Mode');
    expect(endlessStrip!.textContent).toContain('Start Endless Mode');

    const startBtn = root.querySelector('[data-hub-endless-start="true"]');
    expect(startBtn).not.toBeNull();
    startBtn!.click();

    expect(engine.state.mode).toBe('endless');
    expect(engine.state.screen).toBe('desk');
    expect(engine.state.endless!.wave).toBe(1);
    expect(engine.state.companyId).toBe('severn-valley-logistics');
  });

  it('ends automatically on Breach when Risk reaches 100 and renders the Endless Shift Report', () => {
    const engine = new GameEngine();
    engine.startEndlessMode('SHIFT-BRCH01');
    const root = new MiniElement('div');
    const app = new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    // Clear Wave 1 cleanly (3 best calls -> 1 wave survived, best streak 3)
    for (let i = 0; i < 3; i++) {
      playCurrentRequest(engine, 'best', true);
      engine.next();
    }
    expect(engine.state.endless!.wave).toBe(2);
    expect(engine.state.endless!.wavesSurvived).toBe(1);
    expect(engine.state.endless!.requestsCleared).toBe(3);
    expect(engine.state.endless!.bestStreak).toBe(3);

    // Push Risk to 100 by repeatedly picking fail options until automatic Breach
    let guard = 0;
    while (engine.state.screen !== 'report' && guard < 30) {
      playCurrentRequest(engine, 'fail', false);
      if (engine.state.screen === 'feedback') {
        engine.next();
      }
      guard++;
    }

    expect(engine.state.meters.risk).toBe(100);
    expect(engine.state.breachOccurred).toBe(true);
    expect(engine.state.endless!.ended).toBe(true);
    expect(engine.state.endless!.endedReason).toBe('breach');
    expect(engine.state.screen).toBe('report');

    // Calling next() cannot resume past breach
    engine.next();
    expect(engine.state.screen).toBe('report');

    app.render();
    const report = root.querySelector('[data-screen="endless-report"]');
    expect(report).not.toBeNull();
    expect(report!.textContent).toContain('Endless Shift Report');
    expect(report!.textContent).toContain('Security Breach');
    expect(report!.textContent).toContain('SHIFT-BRCH01');
    expect(report!.textContent).toContain('Waves Survived');
    expect(report!.textContent).toContain('Requests Cleared');
    expect(report!.textContent).toContain('Best Streak');
    expect(report!.textContent).toContain('Score');
    expect(report!.textContent).toContain('Play Another Shift');
    expect(report!.textContent).toContain('Back to Hub');

    const md = engine.generateMarkdownReport();
    expect(md).toContain('Endless Shift Report');
    expect(md).toContain('SHIFT-BRCH01');
    expect(md).toContain('Security Breach (Risk 100/100)');
  });

  it('supports manual End Shift from HUD, shows stats, and supports Play Another Shift and Back to Hub', () => {
    const engine = new GameEngine();
    engine.startEndlessMode('SHIFT-MANU01');
    const root = new MiniElement('div');
    const app = new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    // Clear 4 requests (Wave 1 complete + 1 request in Wave 2)
    for (let i = 0; i < 4; i++) {
      playCurrentRequest(engine, 'best', true);
      engine.next();
    }
    app.render();

    expect(engine.state.endless!.wave).toBe(2);
    expect(engine.state.endless!.wavesSurvived).toBe(1);
    expect(engine.state.endless!.requestsCleared).toBe(4);
    expect(engine.state.endless!.bestStreak).toBe(4);
    expect(engine.state.score).toBe(400);

    // Click End Shift button in the compact HUD
    const endShiftBtn = root.querySelector('[data-endless-end-shift="true"]');
    expect(endShiftBtn).not.toBeNull();
    endShiftBtn!.click();

    expect(engine.state.screen).toBe('report');
    expect(engine.state.endless!.ended).toBe(true);
    expect(engine.state.endless!.endedReason).toBe('manual');

    const report = root.querySelector('[data-screen="endless-report"]');
    expect(report).not.toBeNull();
    expect(report!.textContent).toContain('Endless Shift Report');
    expect(report!.textContent).toContain('Ended by Player');
    expect(root.querySelector('[data-endless-report-stat="waves-survived"]')!.textContent).toContain(
      '1'
    );
    expect(
      root.querySelector('[data-endless-report-stat="requests-cleared"]')!.textContent
    ).toContain('4');
    expect(root.querySelector('[data-endless-report-stat="best-streak"]')!.textContent).toContain(
      '4'
    );
    expect(root.querySelector('[data-endless-report-stat="score"]')!.textContent).toContain('400');

    // Click Play Another Shift -> starts a fresh shift on Wave 1 with reset stats
    const playAgainBtn = root.querySelector('[data-endless-play-again="true"]');
    expect(playAgainBtn).not.toBeNull();
    playAgainBtn!.click();

    expect(engine.state.mode).toBe('endless');
    expect(engine.state.screen).toBe('desk');
    expect(engine.state.endless!.wave).toBe(1);
    expect(engine.state.endless!.requestsCleared).toBe(0);
    expect(engine.state.endless!.bestStreak).toBe(0);
    expect(engine.state.score).toBe(0);
    expect(engine.state.endless!.seed).not.toBe('SHIFT-MANU01');

    // End shift again and click Back to Hub
    root.querySelector('[data-endless-end-shift="true"]')!.click();
    const backBtn = root.querySelector('[data-endless-back-hub="true"]');
    expect(backBtn).not.toBeNull();
    backBtn!.click();

    expect(engine.state.screen).toBe('title');
    expect(engine.state.endless).toBeNull();
  });
});

describe('Endless Mode Privacy, Storage & Copy Guardrails', () => {
  it('uses zero browser storage, zero network calls, zero em/en dashes, no forbidden strings, and keeps CSP intact', async () => {
    const files = [
      'src/engine/endless.ts',
      'src/engine/routing.ts',
      'src/engine/state.ts',
      'src/ui/app.ts',
      'src/styles/main.css',
      'src/tests/endless.test.ts',
    ];

    for (const relPath of files) {
      const content = await readProjectFile(relPath);
      expect(content, `Em or en dash found in ${relPath}`).not.toMatch(/[\u2013\u2014]/);

      if (relPath.endsWith('.ts') && !relPath.includes('.test.')) {
        const codeOnly = content.replace(/\/\/.*$/gm, '');
        expect(codeOnly, `Browser storage found in ${relPath}`).not.toMatch(
          /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/
        );
        expect(codeOnly, `Network call found in ${relPath}`).not.toMatch(
          /\b(fetch\s*\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/
        );
      }
    }

    // Verify no browser storage APIs are invoked at runtime during a full Endless shift
    const g = globalThis as Record<string, unknown>;
    let storageTouched = false;
    const prevLocal = g.localStorage;
    const prevSession = g.sessionStorage;
    g.localStorage = new Proxy(
      {},
      {
        get() {
          storageTouched = true;
          throw new Error('localStorage must not be accessed');
        },
      }
    );
    g.sessionStorage = new Proxy(
      {},
      {
        get() {
          storageTouched = true;
          throw new Error('sessionStorage must not be accessed');
        },
      }
    );

    try {
      const engine = new GameEngine();
      engine.startEndlessMode('SHIFT-NOSTOR');
      playCurrentRequest(engine, 'best', true);
      engine.next();
      engine.endEndlessShift('manual');
      engine.generateMarkdownReport();
    } finally {
      if (prevLocal === undefined) delete g.localStorage;
      else g.localStorage = prevLocal;
      if (prevSession === undefined) delete g.sessionStorage;
      else g.sessionStorage = prevSession;
    }
    expect(storageTouched).toBe(false);

    const indexHtml = await readProjectFile('index.html');
    expect(indexHtml).toContain(
      `content="default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';"`
    );
  });
});
