import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  BADGE_DEFINITIONS,
  evaluateRank,
  GameEngine,
  RANK_TIERS,
} from '../engine/state';
import { GAME_DATA } from '../data/game-data';
import { CAMBRIAN_WATER_REQUESTS } from '../data/missions-cambrian-water';
import { ActionType, CompanyPackId } from '../data/types';
import { App } from '../ui/app';
import type { Theme, ThemeEnvironment } from '../ui/theme';

const ALL_REQUESTS = [...GAME_DATA.requests, ...CAMBRIAN_WATER_REQUESTS];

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

function playFullCampaign(
  engine: GameEngine,
  pickAction: (reqId: string) => ActionType,
  companyId: CompanyPackId = 'severn-valley-logistics',
  checkEvidence = true,
  pickCorrectReason = true
) {
  engine.startCampaign(companyId);

  let guard = 0;
  while (
    engine.state.screen !== 'report' &&
    engine.state.screen !== 'breach' &&
    guard < 600
  ) {
    guard++;
    if (
      engine.state.screen === 'command-centre' ||
      engine.state.screen === 'briefing' ||
      engine.state.screen === 'summary' ||
      engine.state.screen === 'board-meeting'
    ) {
      engine.next();
    } else if (engine.state.screen === 'desk') {
      const req = engine.getCurrentRequest();
      if (!req) break;
      if (checkEvidence) {
        engine.checkEvidence('token');
      }
      engine.makeDecision(pickAction(req.id));
    } else if (engine.state.screen === 'feedback') {
      const req = engine.getCurrentRequest();
      const last = engine.state.lastDecision;
      if (!req || !last) break;
      if (!last.reasonPicked) {
        const opt = req.options.find((o) => o.action === last.action)!;
        const reasonIdx = pickCorrectReason
          ? opt.correctReasonIndex
          : (opt.correctReasonIndex + 1) % opt.reasonOptions.length;
        engine.pickReason(reasonIdx);
      } else {
        engine.next();
      }
    }
  }
}

function playMission(
  engine: GameEngine,
  missionId: number,
  pickAction: (reqId: string) => ActionType
) {
  engine.state.currentMissionId = missionId;
  engine.state.currentRequestIndex = 0;
  engine.state.screen = 'desk';
  engine.resetRequestState();

  const mission = engine.getCurrentMission()!;
  for (let i = 0; i < mission.requestIds.length; i++) {
    const req = engine.getCurrentRequest()!;
    engine.checkEvidence('token');
    const action = pickAction(req.id);
    engine.makeDecision(action);
    const opt = req.options.find((o) => o.action === action)!;
    engine.pickReason(opt.correctReasonIndex);
    engine.next();
  }
}

function bestActionFor(reqId: string): ActionType {
  const req = ALL_REQUESTS.find((r) => r.id === reqId)!;
  return req.options.find((o) => o.grade === 'best')!.action;
}

async function readProjectFile(relativePath: string): Promise<string> {
  const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
    readFileSync: (fileUrl: URL, encoding: string) => string;
  };
  return fsMod.readFileSync(new URL(`../../${relativePath}`, import.meta.url), 'utf-8');
}

describe('Session Badges: Earned on Best Play & Missed on Careless Play', () => {
  it('defines all five required badges in plain British English', () => {
    expect(BADGE_DEFINITIONS).toHaveLength(5);
    expect(BADGE_DEFINITIONS.map((b) => b.title)).toEqual([
      'Least Privilege',
      'Checked the Caller',
      'Caught Sentry',
      'Clean Leavers',
      'Policy Writer',
    ]);
  });

  it('earns all five badges on best play across Severn Valley (40 cases) and Cambrian Water (70 cases)', () => {
    for (const companyId of ['severn-valley-logistics', 'cambrian-water'] as const) {
      const engine = new GameEngine();
      playFullCampaign(engine, bestActionFor, companyId);

      const badges = engine.getBadges();
      expect(badges).toHaveLength(5);
      for (const badge of badges) {
        expect(badge.earned, `Expected ${badge.title} earned on ${companyId}`).toBe(true);
        expect(badge.status).toBe('earned');
      }
      expect(engine.getEarnedBadges()).toHaveLength(5);
    }
  });

  it('earns zero badges on a careless allow-everything campaign', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, () => 'allow', 'severn-valley-logistics', false, false);

    const badges = engine.getBadges();
    expect(badges).toHaveLength(5);
    for (const badge of badges) {
      expect(badge.earned, `Expected ${badge.title} NOT earned on careless allow-all`).toBe(false);
      expect(badge.status).toBe('missed');
    }
    expect(engine.getEarnedBadges()).toHaveLength(0);
  });

  it('evaluates Least Privilege (Mission 1) for best or narrowest choices and rejects careless choices', () => {
    // Narrowest choice on every Mission 1 request (including narrow on req-1-2 and req-1-5) earns badge
    const narrowEngine = new GameEngine();
    narrowEngine.startCampaign('severn-valley-logistics');
    expect(narrowEngine.getBadges().find((b) => b.id === 'least-privilege')?.earned).toBe(false);

    playMission(narrowEngine, 1, () => 'narrow');
    const narrowBadge = narrowEngine.getBadges().find((b) => b.id === 'least-privilege')!;
    expect(narrowBadge.earned).toBe(true);
    expect(narrowBadge.progressLabel).toBe('5/5');

    // One careless 'allow' in Mission 1 prevents earning Least Privilege
    const carelessEngine = new GameEngine();
    carelessEngine.startCampaign('severn-valley-logistics');
    playMission(carelessEngine, 1, (reqId) =>
      reqId === 'req-1-3' ? 'allow' : bestActionFor(reqId)
    );
    const carelessBadge = carelessEngine.getBadges().find((b) => b.id === 'least-privilege')!;
    expect(carelessBadge.earned).toBe(false);
    expect(carelessBadge.status).toBe('missed');
    expect(carelessBadge.progressLabel).toBe('4/5');
  });

  it('evaluates Checked the Caller (Mission 3 / id 4) on best verification and misses on careless resets', () => {
    const bestEngine = new GameEngine();
    bestEngine.startCampaign('severn-valley-logistics');
    playMission(bestEngine, 4, bestActionFor);
    const earned = bestEngine.getBadges().find((b) => b.id === 'checked-the-caller')!;
    expect(earned.earned).toBe(true);
    expect(earned.progressLabel).toBe('5/5');

    const carelessEngine = new GameEngine();
    carelessEngine.startCampaign('severn-valley-logistics');
    playMission(carelessEngine, 4, (reqId) =>
      reqId === 'req-4-1' ? 'allow' : bestActionFor(reqId)
    );
    const missed = carelessEngine.getBadges().find((b) => b.id === 'checked-the-caller')!;
    expect(missed.earned).toBe(false);
    expect(missed.status).toBe('missed');
  });

  it('evaluates Caught Sentry only when at least one misled request is seen and every one is overruled', () => {
    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');

    // Before seeing any misled Sentry request (Mission 1 has only reliable Sentry)
    playMission(engine, 1, bestActionFor);
    const beforeMisled = engine.getBadges().find((b) => b.id === 'caught-sentry')!;
    expect(beforeMisled.earned).toBe(false);
    expect(beforeMisled.status).toBe('pending');
    expect(beforeMisled.progressLabel).toBe('0 seen');

    // Overruling every misled Sentry request in Mission 2 earns Caught Sentry
    playMission(engine, 2, bestActionFor);
    const afterM2 = engine.getBadges().find((b) => b.id === 'caught-sentry')!;
    expect(afterM2.earned).toBe(true);
    expect(afterM2.progressLabel).toBe('5/5');

    // Following misled Sentry on req-12-2 loses Caught Sentry
    playMission(engine, 12, (reqId) =>
      reqId === 'req-12-2' ? 'allow' : bestActionFor(reqId)
    );
    const afterMiss = engine.getBadges().find((b) => b.id === 'caught-sentry')!;
    expect(afterMiss.earned).toBe(false);
    expect(afterMiss.status).toBe('missed');
    expect(afterMiss.progressLabel).toBe('5/6');
  });

  it('evaluates Clean Leavers (Mission 7) cleanly and misses when leaving a leaver open', () => {
    const cleanEngine = new GameEngine();
    cleanEngine.startCampaign('severn-valley-logistics');
    playMission(cleanEngine, 7, bestActionFor);
    const earned = cleanEngine.getBadges().find((b) => b.id === 'clean-leavers')!;
    expect(earned.earned).toBe(true);
    expect(earned.progressLabel).toBe('5/5');

    const carelessEngine = new GameEngine();
    carelessEngine.startCampaign('severn-valley-logistics');
    playMission(carelessEngine, 7, (reqId) =>
      reqId === 'req-7-1' ? 'allow' : bestActionFor(reqId)
    );
    const missed = carelessEngine.getBadges().find((b) => b.id === 'clean-leavers')!;
    expect(missed.earned).toBe(false);
    expect(missed.status).toBe('missed');
  });

  it('evaluates Policy Writer (Mission 12) when completed with no worst choices and misses on any fail rule', () => {
    // Completing Mission 12 with mix of best and good (zero fail) earns Policy Writer
    const solidEngine = new GameEngine();
    solidEngine.startCampaign('severn-valley-logistics');
    playMission(solidEngine, 12, (reqId) => {
      if (reqId === 'req-12-3') {
        const req = ALL_REQUESTS.find((r) => r.id === reqId)!;
        return req.options.find((o) => o.grade === 'good')!.action;
      }
      return bestActionFor(reqId);
    });
    const earned = solidEngine.getBadges().find((b) => b.id === 'policy-writer')!;
    expect(earned.earned).toBe(true);
    expect(earned.progressLabel).toBe('5/5');

    // Picking a worst (fail) rule choice in Mission 12 misses Policy Writer
    const carelessEngine = new GameEngine();
    carelessEngine.startCampaign('severn-valley-logistics');
    playMission(carelessEngine, 12, (reqId) =>
      reqId === 'req-12-5' ? 'allow' : bestActionFor(reqId)
    );
    const missed = carelessEngine.getBadges().find((b) => b.id === 'policy-writer')!;
    expect(missed.earned).toBe(false);
    expect(missed.status).toBe('missed');
  });
});

describe('Lead Ranks: Five Tiers Based on Ending, Score Percentage & Company Difficulty', () => {
  it('defines all five plain rank tiers in ascending order', () => {
    expect(RANK_TIERS).toHaveLength(5);
    expect(RANK_TIERS.map((r) => r.title)).toEqual([
      'Incident Responder',
      'Access Coordinator',
      'Security Operations Lead',
      'Trusted Cyber Lead',
      'Principal Identity Architect',
    ]);
    expect(RANK_TIERS.map((r) => r.tier)).toEqual([1, 2, 3, 4, 5]);
  });

  it('calculates all five tiers accurately from ending, score percentage, and company difficulty', () => {
    // Tier 1: Incident Responder (breach, 0 decisions, or low score)
    expect(
      evaluateRank({ endingId: 'breach', scorePercentage: 90, companyLevel: 'expert' }).title
    ).toBe('Incident Responder');
    expect(
      evaluateRank({
        endingId: 'holding-the-line',
        scorePercentage: 0,
        companyLevel: 'introductory',
        decisionsCount: 0,
      }).title
    ).toBe('Incident Responder');
    expect(
      evaluateRank({ endingId: 'too-open', scorePercentage: 35, companyLevel: 'standard' }).title
    ).toBe('Incident Responder');

    // Tier 2: Access Coordinator (locked-down/too-open >= 50% or lower holding-the-line)
    expect(
      evaluateRank({ endingId: 'locked-down', scorePercentage: 55, companyLevel: 'introductory' })
        .title
    ).toBe('Access Coordinator');
    expect(
      evaluateRank({
        endingId: 'holding-the-line',
        scorePercentage: 60,
        companyLevel: 'standard',
      }).title
    ).toBe('Access Coordinator');

    // Tier 3: Security Operations Lead
    expect(
      evaluateRank({
        endingId: 'holding-the-line',
        scorePercentage: 78,
        companyLevel: 'standard',
      }).title
    ).toBe('Security Operations Lead');
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 75,
        companyLevel: 'introductory',
      }).title
    ).toBe('Security Operations Lead');

    // Tier 4: Trusted Cyber Lead (top Starter run, strong Standard run, or strong Hard holding-the-line)
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 100,
        companyLevel: 'introductory',
      }).title
    ).toBe('Trusted Cyber Lead');
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 82,
        companyLevel: 'hard',
      }).title
    ).toBe('Trusted Cyber Lead');
    expect(
      evaluateRank({
        endingId: 'holding-the-line',
        scorePercentage: 88,
        companyLevel: 'expert',
      }).title
    ).toBe('Trusted Cyber Lead');

    // Tier 5: Principal Identity Architect (95%+ Trusted Lead on Standard, or 85%+ Trusted Lead on Hard/Expert)
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 96,
        companyLevel: 'standard',
      }).title
    ).toBe('Principal Identity Architect');
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 88,
        companyLevel: 'hard',
      }).title
    ).toBe('Principal Identity Architect');
    expect(
      evaluateRank({
        endingId: 'trusted-lead',
        scorePercentage: 100,
        companyLevel: 'expert',
      }).title
    ).toBe('Principal Identity Architect');
  });

  it('computes campaign ranks dynamically across Starter, Hard, Expert, and Breach runs', () => {
    const svlBest = new GameEngine();
    playFullCampaign(svlBest, bestActionFor, 'severn-valley-logistics');
    expect(svlBest.getRank().title).toBe('Trusted Cyber Lead');
    expect(svlBest.getRank().tier).toBe(4);

    const nqpBest = new GameEngine();
    playFullCampaign(nqpBest, bestActionFor, 'north-quay-payments');
    expect(nqpBest.getRank().title).toBe('Principal Identity Architect');
    expect(nqpBest.getRank().tier).toBe(5);

    const cwBest = new GameEngine();
    playFullCampaign(cwBest, bestActionFor, 'cambrian-water');
    expect(cwBest.getRank().title).toBe('Principal Identity Architect');
    expect(cwBest.getRank().tier).toBe(5);

    const breachRun = new GameEngine();
    playFullCampaign(breachRun, () => 'allow', 'severn-valley-logistics', false, false);
    expect(breachRun.getRank().title).toBe('Incident Responder');
    expect(breachRun.getRank().tier).toBe(1);
  });
});

describe('UI Rendering & Markdown Export for Ranks and Badges', () => {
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

  it('shows a compact rank and badges strip on the Command Centre and updates in-session', () => {
    const engine = new GameEngine();
    engine.startCampaign('severn-valley-logistics');
    const root = new MiniElement('div');
    const app = new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const strip = root.querySelector('[data-rank-badges-strip="command-centre"]');
    expect(strip).not.toBeNull();
    expect(strip!.textContent).toContain('Incident Responder');
    expect(strip!.textContent).toContain('0/5 badges');
    expect(strip!.textContent).toContain('Session only');
    expect(strip!.textContent).toContain('Least Privilege');
    expect(strip!.textContent).toContain('Checked the Caller');
    expect(strip!.textContent).toContain('Caught Sentry');
    expect(strip!.textContent).toContain('Clean Leavers');
    expect(strip!.textContent).toContain('Policy Writer');

    // Complete Mission 1 with best choices and return to Command Centre
    playMission(engine, 1, bestActionFor);
    engine.openCommandCentre();
    app.render();

    const updatedStrip = root.querySelector('[data-rank-badges-strip="command-centre"]')!;
    expect(updatedStrip.textContent).toContain('1/5 badges');
    const lpPill = updatedStrip.querySelector('[data-badge-id="least-privilege"]')!;
    expect(lpPill.getAttribute('data-badge-earned')).toBe('true');
    expect(lpPill.textContent).toContain('Earned');
  });

  it('renders rank and all five badges on the Final Board Report and exports them to Markdown', () => {
    const engine = new GameEngine();
    playFullCampaign(engine, bestActionFor, 'north-quay-payments');

    const root = new MiniElement('div');
    new App(engine, root as unknown as HTMLElement, createMockThemeEnv('light'));

    const rankPill = root.querySelector('[data-report-rank="true"]');
    expect(rankPill).not.toBeNull();
    expect(rankPill!.textContent).toContain('Principal Identity Architect');
    expect(rankPill!.textContent).toContain('Tier 5 of 5');

    const badgesSection = root.querySelector('[data-report-badges="true"]');
    expect(badgesSection).not.toBeNull();
    expect(badgesSection!.textContent).toContain('Lead Rank & Session Badges');
    expect(badgesSection!.textContent).toContain('5/5 earned');

    for (const def of BADGE_DEFINITIONS) {
      const card = badgesSection!.querySelector(`[data-badge-id="${def.id}"]`);
      expect(card, `Missing badge card for ${def.title}`).not.toBeNull();
      expect(card!.getAttribute('data-badge-earned')).toBe('true');
      expect(card!.textContent).toContain(def.title);
      expect(card!.textContent).toContain('Earned');
    }

    const md = engine.generateMarkdownReport();
    expect(md).toContain('**Lead Rank:** Principal Identity Architect (Tier 5 of 5)');
    expect(md).toContain('**Session Badges Earned:** 5/5 (in-session only)');
    expect(md).toContain('## Session Badges');
    expect(md).toContain('- [x] **Least Privilege**');
    expect(md).toContain('- [x] **Checked the Caller**');
    expect(md).toContain('- [x] **Caught Sentry**');
    expect(md).toContain('- [x] **Clean Leavers**');
    expect(md).toContain('- [x] **Policy Writer**');
  });

  it('shows rank cleanly on Daily Challenge and Endless Shift reports and Markdown exports', () => {
    // Daily Challenge
    const dailyEngine = new GameEngine();
    dailyEngine.startDailyChallenge('2026-09-21');
    for (let i = 0; i < 5; i++) {
      const req = dailyEngine.getCurrentRequest()!;
      const best = req.options.find((o) => o.grade === 'best')!;
      dailyEngine.checkEvidence('token');
      dailyEngine.makeDecision(best.action);
      dailyEngine.pickReason(best.correctReasonIndex);
      dailyEngine.next();
    }
    const dailyRoot = new MiniElement('div');
    new App(dailyEngine, dailyRoot as unknown as HTMLElement, createMockThemeEnv('light'));
    expect(dailyRoot.querySelector('[data-report-rank="true"]')).not.toBeNull();
    expect(dailyRoot.textContent).toContain('Daily Rank');
    expect(dailyEngine.generateMarkdownReport()).toContain('**Lead Rank:**');

    // Endless Mode
    const endlessEngine = new GameEngine();
    endlessEngine.startEndlessMode('SHIFT-RANK01');
    for (let i = 0; i < 3; i++) {
      const req = endlessEngine.getCurrentRequest()!;
      const best = req.options.find((o) => o.grade === 'best')!;
      endlessEngine.checkEvidence('token');
      endlessEngine.makeDecision(best.action);
      endlessEngine.pickReason(best.correctReasonIndex);
      endlessEngine.next();
    }
    endlessEngine.endEndlessShift('manual');
    const endlessRoot = new MiniElement('div');
    new App(endlessEngine, endlessRoot as unknown as HTMLElement, createMockThemeEnv('light'));
    expect(endlessRoot.querySelector('[data-report-rank="true"]')).not.toBeNull();
    expect(endlessRoot.textContent).toContain('Shift Rank');
    expect(endlessEngine.generateMarkdownReport()).toContain('**Lead Rank:**');
  });
});

describe('Ranks & Badges Privacy, No-Storage & Copy Guardrails', () => {
  it('never touches browser storage at runtime and keeps zero storage, network calls, em/en dashes, or forbidden strings in source', async () => {
    const g = globalThis as Record<string, unknown>;
    let storageTouched = false;
    const prevLocal = g.localStorage;
    const prevSession = g.sessionStorage;
    const prevIndexedDb = g.indexedDB;

    const trap = new Proxy(
      {},
      {
        get() {
          storageTouched = true;
          throw new Error('Browser storage must not be accessed');
        },
      }
    );
    g.localStorage = trap;
    g.sessionStorage = trap;
    g.indexedDB = trap;

    try {
      const engine = new GameEngine();
      playFullCampaign(engine, bestActionFor, 'severn-valley-logistics');
      expect(engine.getEarnedBadges()).toHaveLength(5);
      expect(engine.getRank().title).toBe('Trusted Cyber Lead');
      const md = engine.generateMarkdownReport();
      expect(md).toContain('## Session Badges');
    } finally {
      if (prevLocal === undefined) delete g.localStorage;
      else g.localStorage = prevLocal;
      if (prevSession === undefined) delete g.sessionStorage;
      else g.sessionStorage = prevSession;
      if (prevIndexedDb === undefined) delete g.indexedDB;
      else g.indexedDB = prevIndexedDb;
    }
    expect(storageTouched).toBe(false);

    const files = [
      'src/engine/ranks.ts',
      'src/engine/state.ts',
      'src/ui/app.ts',
      'src/styles/main.css',
      'src/tests/ranks.test.ts',
    ];

    for (const relPath of files) {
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
  });
});
