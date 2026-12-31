import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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

describe('Agent Gate Hub Home Screen & Workbench Navigation', () => {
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

  it('renders the Hub home screen with all 4 workbench sections, 4 companies, and Recruiter Mode', () => {
    const engine = new GameEngine();
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const fullText = root.textContent;
    expect(fullText).toContain('Agent Gate');
    expect(fullText).toContain('100% client-side with sample data');

    // 1. Campaign card with all 4 UK companies and Recruiter Mode
    const campaignCard = root.querySelector('[data-hub-card="campaign"]');
    expect(campaignCard).not.toBeNull();
    expect(campaignCard!.textContent).toContain('Campaign');
    expect(campaignCard!.textContent).toContain('Severn Valley Logistics');
    expect(campaignCard!.textContent).toContain('Taff Vale Housing');
    expect(campaignCard!.textContent).toContain('North Quay Payments');
    expect(campaignCard!.textContent).toContain('Cambrian Water');
    expect(campaignCard!.textContent).toContain('Choose Company');
    expect(campaignCard!.textContent).toContain('2-Minute Recruiter Mode');

    // 2. Practice (Identity Drill) card
    const practiceCard = root.querySelector('[data-hub-card="practice"]');
    expect(practiceCard).not.toBeNull();
    expect(practiceCard!.textContent).toContain('Practice (Identity Drill)');
    expect(practiceCard!.textContent).toContain('Scenarios A, B and C');
    expect(practiceCard!.textContent).toContain('Open Identity Drill');

    // 3. Audit card
    const auditCard = root.querySelector('[data-hub-card="audit"]');
    expect(auditCard).not.toBeNull();
    expect(auditCard!.textContent).toContain('Audit');
    expect(auditCard!.textContent).toContain('Entra AI Identity Auditor');
    expect(auditCard!.textContent).toContain('AI Identity Risk Check');
    expect(auditCard!.textContent).toContain('dry-run PowerShell');
    expect(auditCard!.textContent).toContain('reset ledger');
    expect(auditCard!.textContent).toContain('Open Audit Workbench');

    // 4. Case Files card
    const caseFilesCard = root.querySelector('[data-hub-card="case-files"]');
    expect(caseFilesCard).not.toBeNull();
    expect(caseFilesCard!.textContent).toContain('Case Files');
    expect(caseFilesCard!.textContent).toContain('MGM Resorts');
    expect(caseFilesCard!.textContent).toContain('Microsoft Midnight Blizzard');
    expect(caseFilesCard!.textContent).toContain('Snowflake UNC5537');
    expect(caseFilesCard!.textContent).toContain('Open Case Files');
  });

  it('navigates cleanly between Hub cards, Recruiter Mode, Practice, Audit, and Case Files', () => {
    const engine = new GameEngine();
    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const findButton = (label: string) =>
      root.querySelectorAll('button').find((b) => b.textContent.trim() === label);

    // Open Practice (Identity Drill) and return to Hub
    findButton('Open Identity Drill')!.click();
    expect(engine.state.screen).toBe('practice');
    expect(root.textContent).toContain('Practice (Identity Drill)');
    expect(root.textContent).toContain('Scenario A');
    expect(root.textContent).toContain('Scenario B');
    expect(root.textContent).toContain('Scenario C');

    findButton('Back to Hub')!.click();
    expect(engine.state.screen).toBe('title');

    // Open Audit Workbench and return to Hub
    findButton('Open Audit Workbench')!.click();
    expect(engine.state.screen).toBe('audit');
    expect(root.textContent).toContain('Entra AI Identity Auditor');
    expect(root.textContent).toContain('AI Identity Risk Check');

    findButton('Back to Hub')!.click();
    expect(engine.state.screen).toBe('title');

    // Open Case Files and return to Hub
    findButton('Open Case Files')!.click();
    expect(engine.state.screen).toBe('case-files');
    expect(root.textContent).toContain('MGM Resorts');

    findButton('Back to Hub')!.click();
    expect(engine.state.screen).toBe('title');

    // Launch 2-Minute Recruiter Mode directly from the Hub
    findButton('2-Minute Recruiter Mode')!.click();
    expect(engine.state.screen).toBe('desk');
    expect(engine.state.mode).toBe('recruiter');
  });

  it('boots directly into Practice, Audit, or Case Files when routed via query parameters', () => {
    const drillEngine = new GameEngine();
    drillEngine.applyRouteFromSearch('?mode=drill');
    const drillRoot = new MiniElement('div');
    new App(drillEngine, drillRoot as unknown as HTMLElement, createMockThemeEnv('light'));
    expect(drillEngine.state.screen).toBe('practice');
    expect(drillRoot.querySelector('[data-screen="practice"]')).not.toBeNull();
    expect(drillRoot.textContent).toContain('Back to Hub');

    const auditEngine = new GameEngine();
    auditEngine.applyRouteFromSearch('?tab=audit');
    const auditRoot = new MiniElement('div');
    new App(auditEngine, auditRoot as unknown as HTMLElement, createMockThemeEnv('light'));
    expect(auditEngine.state.screen).toBe('audit');
    expect(auditRoot.querySelector('[data-screen="audit"]')).not.toBeNull();
    expect(auditRoot.textContent).toContain('Back to Hub');

    const casesEngine = new GameEngine();
    casesEngine.applyRouteFromSearch('?tab=case-files');
    const casesRoot = new MiniElement('div');
    new App(casesEngine, casesRoot as unknown as HTMLElement, createMockThemeEnv('light'));
    expect(casesEngine.state.screen).toBe('case-files');
    expect(casesEngine.state.caseFilesReturnScreen).toBe('title');
    expect(casesRoot.textContent).toContain('Back to Hub');
  });
});

describe('URL Query Parameter Routing Helper', () => {
  it('resolves ?mode=drill, ?tab=audit, and ?tab=case-files cleanly to their respective screens', () => {
    expect(resolveInitialScreenFromSearch('')).toBe('title');
    expect(resolveInitialScreenFromSearch('?')).toBe('title');
    expect(resolveInitialScreenFromSearch('?mode=drill')).toBe('practice');
    expect(resolveInitialScreenFromSearch('mode=drill')).toBe('practice');
    expect(resolveInitialScreenFromSearch('?MODE=DRILL')).toBe('practice');
    expect(resolveInitialScreenFromSearch('?utm=recruiter&mode=drill')).toBe('practice');
    expect(resolveInitialScreenFromSearch('?tab=audit')).toBe('audit');
    expect(resolveInitialScreenFromSearch('?tab=AUDIT')).toBe('audit');
    expect(resolveInitialScreenFromSearch('?tab=case-files')).toBe('case-files');
    expect(resolveInitialScreenFromSearch('?tab=unknown')).toBe('title');
  });

  it('builds canonical query strings and safely no-ops syncUrlQueryForScreen outside a browser', () => {
    expect(buildSearchForScreen('practice')).toBe('?mode=drill');
    expect(buildSearchForScreen('audit')).toBe('?tab=audit');
    expect(buildSearchForScreen('case-files')).toBe('?tab=case-files');
    expect(buildSearchForScreen('title')).toBe('');
    expect(buildSearchForScreen('companies')).toBe('');

    expect(() => syncUrlQueryForScreen('practice')).not.toThrow();
    expect(() => syncUrlQueryForScreen('audit')).not.toThrow();
    expect(() => syncUrlQueryForScreen('title')).not.toThrow();
  });
});

describe('Hub Security, Privacy & Copy Guardrails', () => {
  it('keeps zero em/en dashes, zero browser storage, zero network calls, and strict CSP untouched', async () => {
    const filesToCheck = [
      'index.html',
      'src/main.ts',
      'src/engine/routing.ts',
      'src/engine/state.ts',
      'src/ui/app.ts',
      'src/styles/main.css',
      'src/tests/hub.test.ts',
    ];

    for (const relPath of filesToCheck) {
      const content = await readProjectFile(relPath);
      expect(content, `Found em/en dash in ${relPath}`).not.toMatch(/[\u2013\u2014]/);

      if (relPath.endsWith('.ts') && !relPath.includes('.test.')) {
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
    expect(indexHtml).toContain('href="/"');
    expect(indexHtml).toContain('href="/future/"');
    expect(indexHtml).toContain('href="/tools/"');
    expect(indexHtml).toContain('href="https://github.com/rhysjwales/agent-gate"');
  });
});
