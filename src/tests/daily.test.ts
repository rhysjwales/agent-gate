import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createDailyChallenge,
  DAILY_CHALLENGE_REQUEST_COUNT,
  formatUkDateDisplay,
  getTodayUkDateString,
} from '../engine/daily';
import { GameEngine } from '../engine/state';
import {
  buildSearchForScreen,
  resolveInitialScreenFromSearch,
  syncUrlQueryForScreen,
} from '../engine/routing';
import { getCompanyPack } from '../data/companies';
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

describe('Daily Challenge Seeding & UK Date Handling', () => {
  it('formats dates in Europe/London (including BST rollover) as YYYY-MM-DD', () => {
    // 23:30 UTC on 2026-06-15 is 00:30 BST on 2026-06-16 in Europe/London
    expect(getTodayUkDateString(new Date('2026-06-15T23:30:00Z'))).toBe('2026-06-16');
    // 23:30 UTC on 2026-01-15 is still 23:30 GMT on 2026-01-15 in Europe/London
    expect(getTodayUkDateString(new Date('2026-01-15T23:30:00Z'))).toBe('2026-01-15');
    expect(formatUkDateDisplay('2026-06-16')).toBe('16 June 2026');
  });

  it('produces the exact same company and 5 distinct requests for the same date', () => {
    const first = createDailyChallenge('2026-07-04');
    const second = createDailyChallenge('2026-07-04');

    expect(first.dateKey).toBe('2026-07-04');
    expect(first.companyId).toBe(second.companyId);
    expect(first.requestIds).toEqual(second.requestIds);
    expect(first.requestIds).toHaveLength(DAILY_CHALLENGE_REQUEST_COUNT);
    expect(new Set(first.requestIds).size).toBe(5);

    // Verify every picked request resolves cleanly with evidence, Access Pass, Sentry, and 4 options
    const engine = new GameEngine();
    engine.startDailyChallenge('2026-07-04');
    for (const reqId of first.requestIds) {
      const req = engine.getRequestById(reqId);
      expect(req).toBeDefined();
      expect(req!.options).toHaveLength(4);
      const evs = engine.getEvidenceForRequest(req!);
      expect(evs.some((e) => e.kind === 'token')).toBe(true);
    }
  });

  it('varies requests and companies across different dates', () => {
    const dates = [
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-05',
      '2026-07-06',
      '2026-07-07',
      '2026-07-08',
      '2026-07-09',
      '2026-07-10',
    ];
    const sets = dates.map((d) => createDailyChallenge(d));
    const uniqueRequestLists = new Set(sets.map((s) => s.requestIds.join(',')));
    const uniqueCompanies = new Set(sets.map((s) => s.companyId));

    expect(uniqueRequestLists.size).toBeGreaterThanOrEqual(8);
    expect(uniqueCompanies.size).toBeGreaterThanOrEqual(2);
  });
});

describe('Daily Challenge Routing, Gameplay Flow & UI', () => {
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

  it('opens the Daily Challenge via ?mode=daily with the polished desk layout', () => {
    expect(resolveInitialScreenFromSearch('?mode=daily')).toBe('daily');
    expect(resolveInitialScreenFromSearch('?MODE=DAILY')).toBe('daily');
    expect(buildSearchForScreen('daily')).toBe('?mode=daily');
    expect(buildSearchForScreen('desk', 'daily')).toBe('?mode=daily');
    expect(buildSearchForScreen('report', 'daily')).toBe('?mode=daily');
    expect(() => syncUrlQueryForScreen('desk', 'daily')).not.toThrow();

    const engine = new GameEngine();
    const resolved = engine.applyRouteFromSearch('?mode=daily', {
      dailyDateOverride: '2026-08-12',
    });
    expect(resolved).toBe('daily');
    expect(engine.state.mode).toBe('daily');
    expect(engine.state.screen).toBe('desk');
    expect(engine.getMaxPossibleScore()).toBe(500);

    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    expect(root.textContent).toContain('Daily Challenge');
    expect(root.textContent).toContain('2026-08-12');
    expect(root.textContent).toContain('Case 1 of 5');
    expect(root.textContent).toContain('0/500');

    // Polished layout preserved: Access Pass collapsed by default, choices before evidence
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

  it('shows the same case title in the case list and the heading for every daily request', () => {
    for (const date of ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2026-08-12']) {
      const engine = new GameEngine();
      engine.startDailyChallenge(date);
      for (let index = 0; index < 5; index++) {
        engine.state.currentRequestIndex = index;
        const root = new MiniElement('div');
        new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

        const items = root.querySelectorAll('.inbox-item');
        expect(items).toHaveLength(5);
        const active = items[index];
        expect(active.className).toContain('active');
        const listTitle = active.querySelector('.inbox-from')!.textContent;
        const header = root.querySelector('.request-header')!;
        const heading = header.querySelector('h2')!.textContent;
        const request = engine.getCurrentRequest()!;
        const identity = engine.getIdentityById(request.from);

        expect(heading, date + ' request ' + (index + 1)).toBe(listTitle);
        expect(heading).toBe(request.scenarioLabel || identity?.name || request.from);
        if (identity) {
          expect(header.querySelector('.request-id')!.textContent).toBe(identity.name + ' (' + request.from + ')');
        }
      }
    }
  });

  it('shows Daily Challenge as a clearly secondary entry on the Hub and launches it', () => {
    const engine = new GameEngine();
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    // Secondary strip sits outside the 4 primary hub cards
    expect(root.querySelectorAll('.hub-card')).toHaveLength(4);
    const dailyStrip = root.querySelector('[data-hub-daily="true"]');
    expect(dailyStrip).not.toBeNull();
    expect(dailyStrip!.textContent).toContain('Daily Challenge');
    expect(dailyStrip!.textContent).toContain('Start Daily Challenge');

    const startBtn = root.querySelector('[data-hub-daily-start="true"]');
    expect(startBtn).not.toBeNull();
    startBtn!.click();

    expect(engine.state.mode).toBe('daily');
    expect(engine.state.screen).toBe('desk');
    expect(engine.getMaxPossibleScore()).toBe(500);
  });

  it('completes all 5 seeded requests, scores out of 500, reaches the Daily Challenge report, and returns to Hub', () => {
    const dateOverride = '2026-09-21';
    const expectedSet = createDailyChallenge(dateOverride);
    const expectedCompany = getCompanyPack(expectedSet.companyId);

    const engine = new GameEngine();
    engine.startDailyChallenge(dateOverride);
    const root = new MiniElement('div');
    const app = new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    for (let i = 0; i < 5; i++) {
      expect(engine.state.screen).toBe('desk');
      const req = engine.getCurrentRequest();
      expect(req).toBeDefined();
      expect(req!.id).toBe(expectedSet.requestIds[i]);

      // Access Pass starts collapsed for every request
      expect(app.activeEvidenceTab).toBeNull();
      const bestOpt = req!.options.find((o) => o.grade === 'best')!;

      engine.checkEvidence('token');
      engine.makeDecision(bestOpt.action);
      expect(engine.state.screen).toBe('feedback');

      engine.pickReason(bestOpt.correctReasonIndex);
      app.render();

      if (i === 4) {
        expect(root.textContent).toContain('View Daily Report');
      }

      engine.next();
      app.render();
    }

    expect(engine.state.screen).toBe('report');
    expect(engine.state.decisions).toHaveLength(5);
    expect(engine.state.score).toBe(500);
    expect(engine.getMaxPossibleScore()).toBe(500);

    const reportEl = root.querySelector('[data-screen="daily-report"]');
    expect(reportEl).not.toBeNull();

    const reportText = root.textContent;
    expect(reportText).toContain('Daily Challenge Report');
    expect(reportText).toContain(dateOverride);
    expect(reportText).toContain('21 September 2026');
    expect(reportText).toContain(expectedCompany.name);
    expect(reportText).toContain('500');
    expect(reportText).toContain('of 500');
    expect(reportText).toContain('Final Meters');
    expect(reportText).toContain('Request Breakdown');
    expect(reportText).toContain('Case 1:');
    expect(reportText).toContain('Case 5:');
    expect(reportText).toContain('Download Report');

    // Verify markdown export includes UK date, company, and 500 score
    const md = engine.generateMarkdownReport();
    expect(md).toContain('Daily Challenge Report');
    expect(md).toContain(dateOverride);
    expect(md).toContain(expectedCompany.name);
    expect(md).toContain('500 / 500');

    // Buttons back to Hub return cleanly to the Hub screen
    const backButtons = root
      .querySelectorAll('button')
      .filter((b) => b.textContent.trim() === 'Back to Hub');
    expect(backButtons.length).toBeGreaterThanOrEqual(2);
    backButtons[0].click();
    expect(engine.state.screen).toBe('title');
    expect(engine.state.dailyChallenge).toBeNull();
  });
});

describe('Daily Challenge Privacy, Storage & Network Guardrails', () => {
  it('uses zero browser storage, zero network calls, zero em/en dashes, and keeps CSP intact', async () => {
    const files = [
      'src/engine/daily.ts',
      'src/engine/routing.ts',
      'src/engine/state.ts',
      'src/ui/app.ts',
      'src/styles/main.css',
      'src/tests/daily.test.ts',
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

    const indexHtml = await readProjectFile('index.html');
    expect(indexHtml).toContain(
      `content="default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';"`
    );
  });
});
