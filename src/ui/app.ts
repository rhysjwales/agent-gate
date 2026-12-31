import {
  BadgeId,
  BadgeResult,
  createDailyChallenge,
  EndingId,
  formatBreachEventText,
  formatCredits,
  formatNameList,
  formatReadableRequestLabel,
  formatTokenActingFor,
  formatTokenDate,
  formatTokenSubject,
  GameEngine,
  getEndlessRiskPressure,
  getOptionLabel,
  MetersState,
  pluralise,
  RankResult,
} from '../engine/state';
import { el, svgEl, clear } from './utils';
import { Theme, ThemeController, ThemeEnvironment } from './theme';
import { syncUrlQueryForScreen } from '../engine/routing';
import { GAME_DATA } from '../data/game-data';
import {
  COMPANY_PACKS,
  getCampaignMapForCompany,
  getCompanyPack,
} from '../data/companies';
import { CONTROLS_CATALOGUE, getControlById } from '../data/controls';
import {
  CASE_FILES,
  getCaseFileForMission,
  getCaseFileForPlanNumber,
} from '../data/case-files';
import { CaseFile, DecisionGrade, Request, TokenData } from '../data/types';
import {
  createInitialDrillState,
  DrillState,
  renderDrillWorkbench,
} from '../drill/drillUi';
import {
  AuditWorkbenchState,
  createInitialAuditState,
  renderAuditWorkbench,
} from '../audit/auditUi';

export class App {
  engine: GameEngine;
  root: HTMLElement;
  activeEvidenceTab: string | null = null;
  lastDeskRequestId: string | null = null;
  lastScrolledRequestKey: string | null = null;
  lastRenderedScreen: string | null = null;
  selectedScope: string | null = null;
  scrollScopeDetail = false;
  scrollEvidenceTab = false;
  showGuideDrawer = false;
  hasSeenHowItWorks = false;
  drillState: DrillState = createInitialDrillState();
  auditState: AuditWorkbenchState = createInitialAuditState();
  themeController: ThemeController;
  theme: Theme;

  constructor(engine: GameEngine, root: HTMLElement, themeEnv?: ThemeEnvironment) {
    this.engine = engine;
    this.root = root;
    this.themeController = new ThemeController(themeEnv);
    this.theme = this.themeController.getActiveTheme();
    this.themeController.onSystemThemeChange((nextTheme) => {
      this.theme = nextTheme;
      this.syncThemeButtons();
    });
    this.render();
  }

  toggleTheme() {
    this.theme = this.themeController.toggle();
    this.syncThemeButtons();
  }

  syncThemeButtons() {
    const nextLabel = this.theme === 'dark' ? 'light' : 'dark';
    const buttons = this.root.querySelectorAll<HTMLButtonElement>('button[data-theme-toggle]');
    buttons.forEach((btn) => {
      btn.setAttribute('aria-label', `Switch to ${nextLabel} theme`);
      const variant = btn.dataset.themeToggle;
      btn.textContent =
        variant === 'long'
          ? this.theme === 'dark'
            ? 'Light Theme'
            : 'Dark Theme'
          : this.theme === 'dark'
            ? 'Light'
            : 'Dark';
    });
  }

  resetDeskViewState() {
    this.activeEvidenceTab = null;
    this.selectedScope = null;
    this.lastDeskRequestId = null;
  }

  openAccessPass() {
    this.activeEvidenceTab = 'token';
    this.engine.checkEvidence('token');
    this.scrollEvidenceTab = true;
    this.render();
  }

  getDeskWhoSummary(request: Request, identityName?: string): { label: string; text: string } {
    const raw = request.plainSummary.who.trim();
    const escapedFrom = request.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const idPrefixRe = new RegExp(`^[^,]*\\(${escapedFrom}\\)\\s*,\\s*`);
    let trimmed = raw;
    let stripped = false;

    if (idPrefixRe.test(trimmed)) {
      trimmed = trimmed.replace(idPrefixRe, '');
      stripped = true;
    } else if (identityName) {
      const escapedName = identityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const namePrefixRe = new RegExp(`^${escapedName}\\s*,\\s*`, 'i');
      if (namePrefixRe.test(trimmed)) {
        trimmed = trimmed.replace(namePrefixRe, '');
        stripped = true;
      }
    }

    if (!stripped) {
      return { label: 'Who is asking', text: raw };
    }

    trimmed = trimmed
      .replace(/^whose\s+/i, '')
      .replace(/^who\s+/i, '')
      .replace(/\band whose\b/i, 'and');

    const text = trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : raw;
    const label = /^(requested|raised|sent)\s+by\b/i.test(text) ? 'Sent by' : 'Context';
    return { label, text };
  }

  shouldShowTeamNote(request: Request): boolean {
    if (request.escalation.hideTeamNote) return false;
    const note = request.escalation.teamProposal?.trim();
    if (!note) return false;
    const summary = `${request.plainSummary.who} ${request.plainSummary.wants} ${request.plainSummary.risk}`.toLowerCase();
    const stopWords = new Set([
      'about',
      'asks',
      'because',
      'flagged',
      'from',
      'have',
      'into',
      'notes',
      'says',
      'should',
      'suggests',
      'that',
      'their',
      'they',
      'this',
      'wants',
      'whether',
      'with',
    ]);
    const noteTokens = (note.toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter(
      (w) => !stopWords.has(w)
    );
    if (noteTokens.length === 0) return false;
    const summaryTokens = new Set(summary.match(/[a-z0-9]{4,}/g) || []);
    const newWords = noteTokens.filter((w) => !summaryTokens.has(w));
    return newWords.length >= 3;
  }

  render() {
    clear(this.root);

    const screen = this.engine.state.screen;
    const returnScreen = this.engine.state.caseFilesReturnScreen;
    const isCaseFilesFromMenu =
      screen === 'case-files' && (returnScreen === 'title' || returnScreen === 'companies');
    const isCaseFilesFromHub =
      screen === 'case-files' &&
      (returnScreen === 'command-centre' ||
        returnScreen === 'policy-board' ||
        returnScreen === 'team-controls');

    const isHubOrStandalone =
      screen === 'title' ||
      screen === 'breach' ||
      screen === 'companies' ||
      screen === 'practice' ||
      screen === 'audit' ||
      isCaseFilesFromMenu;

    if (!isHubOrStandalone) {
      this.root.appendChild(this.renderHeader());
    }

    const container = el('main', { className: 'container' });
    this.root.appendChild(container);

    if (this.showGuideDrawer && !isHubOrStandalone) {
      container.appendChild(this.renderGuideDrawer());
    }

    if (
      this.engine.state.mode === 'campaign' &&
      (screen === 'command-centre' ||
        screen === 'policy-board' ||
        screen === 'team-controls' ||
        isCaseFilesFromHub)
    ) {
      container.appendChild(this.renderLeadSubNav());
    }

    if (
      screen === 'briefing' ||
      screen === 'desk' ||
      screen === 'feedback' ||
      screen === 'summary'
    ) {
      container.appendChild(this.renderMissionProgress());
    }

    switch (screen) {
      case 'title':
        container.appendChild(this.renderTitle());
        break;
      case 'companies':
        container.appendChild(this.renderCompanySelect());
        break;
      case 'practice':
        container.appendChild(this.renderPractice());
        break;
      case 'audit':
        container.appendChild(this.renderAudit());
        break;
      case 'command-centre':
        container.appendChild(this.renderCommandCentre());
        break;
      case 'policy-board':
        container.appendChild(this.renderPolicyBoard());
        break;
      case 'team-controls':
        container.appendChild(this.renderTeamControls());
        break;
      case 'case-files':
        container.appendChild(this.renderCaseFiles(isCaseFilesFromMenu, isCaseFilesFromHub));
        break;
      case 'briefing':
        container.appendChild(this.renderBriefing());
        break;
      case 'desk':
        container.appendChild(this.renderDesk());
        break;
      case 'feedback':
        container.appendChild(this.renderFeedback());
        break;
      case 'summary':
        container.appendChild(this.renderSummary());
        break;
      case 'board-meeting':
        container.appendChild(this.renderBoardMeeting());
        break;
      case 'report':
        container.appendChild(this.renderReport());
        break;
      case 'breach':
        container.appendChild(this.renderBreach());
        break;
    }

    this.animateMeters();
    const state = this.engine.state;
    let scrollTop = false;
    if (screen === 'desk') {
      const req = this.engine.getCurrentRequest();
      const key = [
        state.mode,
        state.currentMissionId,
        state.currentRequestIndex,
        state.decisions.length,
        req?.id ?? '',
      ].join(':');
      if (this.lastRenderedScreen !== 'desk' || this.lastScrolledRequestKey !== key) {
        scrollTop = true;
      }
      this.lastScrolledRequestKey = key;
    } else {
      this.lastScrolledRequestKey = null;
      if (
        state.mode === 'recruiter' &&
        (screen === 'summary' || screen === 'report' || screen === 'breach') &&
        this.lastRenderedScreen !== screen
      ) {
        scrollTop = true;
      }
    }
    this.lastRenderedScreen = screen;
    if (scrollTop && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
    if (this.scrollEvidenceTab) {
      this.scrollEvidenceTab = false;
      const tabs = this.root.querySelector('.evidence-tabs');
      if (tabs && typeof tabs.scrollIntoView === 'function') {
        tabs.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    }
    if (this.scrollScopeDetail) {
      this.scrollScopeDetail = false;
      const card = this.root.querySelector('.scope-detail-card');
      if (card && typeof card.scrollIntoView === 'function') {
        card.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
    }
  }

  animateMeters() {
    const fills = this.root.querySelectorAll<HTMLElement>('.meter-fill[data-target]');
    if (fills.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof requestAnimationFrame !== 'function') {
      fills.forEach((fill) => {
        fill.style.width = `${fill.dataset.target}%`;
      });
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fills.forEach((fill) => {
          fill.style.width = `${fill.dataset.target}%`;
        });
      });
    });
  }

  renderBrandSvg(className: string): SVGElement {
    return svgEl(
      'svg',
      { class: className, viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('path', {
          d: 'M32 4L56 14V31C56 46 45.6 56.8 32 61C18.4 56.8 8 46 8 31V14L32 4Z',
          fill: 'var(--color-surface-deep)',
          stroke: 'var(--color-accent)',
          'stroke-width': '2.5',
        }),
        svgEl('path', {
          d: 'M22 44V28C22 22.5 26.5 18 32 18C37.5 18 42 22.5 42 28V44',
          stroke: 'var(--color-trust)',
          'stroke-width': '3',
          'stroke-linecap': 'round',
        }),
        svgEl('circle', { cx: '32', cy: '28', r: '4', fill: 'var(--color-accent)' }),
        svgEl('path', {
          d: 'M26 39H38',
          stroke: 'var(--color-accent)',
          'stroke-width': '2.5',
          'stroke-linecap': 'round',
        }),
      ]
    );
  }

  renderLockSvg(className: string): SVGElement {
    return svgEl(
      'svg',
      { class: className, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('rect', {
          x: '5',
          y: '11',
          width: '14',
          height: '10',
          rx: '2',
          stroke: 'currentColor',
          'stroke-width': '2',
        }),
        svgEl('path', {
          d: 'M8 11V7a4 4 0 0 1 8 0v4',
          stroke: 'currentColor',
          'stroke-width': '2',
          'stroke-linecap': 'round',
        }),
      ]
    );
  }

  renderAlertTriangleSvg(className: string): SVGElement {
    return svgEl(
      'svg',
      { class: className, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('path', {
          d: 'M12 3L22 20H2L12 3Z',
          stroke: 'currentColor',
          'stroke-width': '2',
          'stroke-linejoin': 'round',
        }),
        svgEl('path', {
          d: 'M12 9.5V14.2',
          stroke: 'currentColor',
          'stroke-width': '2',
          'stroke-linecap': 'round',
        }),
        svgEl('circle', { cx: '12', cy: '17.2', r: '1.1', fill: 'currentColor' }),
      ]
    );
  }

  renderDispatchSignalSvg(severity: 'elevated' | 'high' | 'critical'): SVGElement {
    const color =
      severity === 'critical'
        ? 'var(--color-risk)'
        : severity === 'high'
          ? 'var(--color-friction)'
          : 'var(--color-accent)';
    return svgEl(
      'svg',
      { class: 'dispatch-icon', viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('circle', { cx: '18', cy: '18', r: '15', stroke: color, 'stroke-width': '1.8', opacity: '0.45' }),
        svgEl('circle', { cx: '18', cy: '18', r: '9.5', stroke: color, 'stroke-width': '1.8', opacity: '0.75' }),
        svgEl('circle', { cx: '18', cy: '18', r: '4', fill: color }),
      ]
    );
  }

  renderSentryAvatarSvg(uncertain: boolean): SVGElement {
    const stroke = uncertain ? 'var(--color-friction)' : 'var(--color-accent)';
    const core = uncertain ? 'var(--color-friction)' : 'var(--color-trust)';
    return svgEl(
      'svg',
      { width: '26', height: '26', viewBox: '0 0 32 32', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('polygon', {
          points: '16,2 28,9 28,23 16,30 4,23 4,9',
          fill: 'var(--color-surface-deep)',
          stroke,
          'stroke-width': '2',
        }),
        svgEl('circle', { cx: '16', cy: '16', r: '5', stroke, 'stroke-width': '1.8' }),
        svgEl('circle', { cx: '16', cy: '16', r: '2.2', fill: core }),
      ]
    );
  }

  renderGradeIconSvg(grade: DecisionGrade): SVGElement {
    const colorMap: Record<DecisionGrade, string> = {
      best: 'var(--color-trust)',
      good: 'var(--color-accent)',
      poor: 'var(--color-friction)',
      fail: 'var(--color-risk)',
    };
    const stroke = colorMap[grade];
    if (grade === 'best' || grade === 'good') {
      return svgEl(
        'svg',
        { class: 'grade-icon', viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('circle', { cx: '14', cy: '14', r: '12', stroke, 'stroke-width': '2.2' }),
          svgEl('path', {
            d: 'M8.5 14.5L12.2 18.2L19.8 10.5',
            stroke,
            'stroke-width': '2.4',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        ]
      );
    }
    if (grade === 'poor') {
      return svgEl(
        'svg',
        { class: 'grade-icon', viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('path', {
            d: 'M14 4L25 23H3L14 4Z',
            stroke,
            'stroke-width': '2.2',
            'stroke-linejoin': 'round',
          }),
          svgEl('path', { d: 'M14 11V16.5', stroke, 'stroke-width': '2.2', 'stroke-linecap': 'round' }),
          svgEl('circle', { cx: '14', cy: '20', r: '1.3', fill: stroke }),
        ]
      );
    }
    return svgEl(
      'svg',
      { class: 'grade-icon', viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('circle', { cx: '14', cy: '14', r: '12', stroke, 'stroke-width': '2.2' }),
        svgEl('path', {
          d: 'M10 10L18 18M18 10L10 18',
          stroke,
          'stroke-width': '2.4',
          'stroke-linecap': 'round',
        }),
      ]
    );
  }

  renderEndingCrestSvg(endingId: EndingId): SVGElement {
    if (endingId === 'trusted-lead') {
      return svgEl(
        'svg',
        { class: 'ending-crest', viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('path', {
            d: 'M32 5L55 15V31C55 45.5 45 55.8 32 60C19 55.8 9 45.5 9 31V15L32 5Z',
            fill: 'var(--color-trust-bg)',
            stroke: 'var(--color-trust)',
            'stroke-width': '2.8',
          }),
          svgEl('path', {
            d: 'M22 33L29 40L44 24',
            stroke: 'var(--color-trust)',
            'stroke-width': '3.5',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        ]
      );
    }
    if (endingId === 'holding-the-line') {
      return svgEl(
        'svg',
        { class: 'ending-crest', viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('path', {
            d: 'M32 5L55 15V31C55 45.5 45 55.8 32 60C19 55.8 9 45.5 9 31V15L32 5Z',
            fill: 'var(--color-accent-bg)',
            stroke: 'var(--color-accent)',
            'stroke-width': '2.8',
          }),
          svgEl('path', {
            d: 'M20 32H44',
            stroke: 'var(--color-accent)',
            'stroke-width': '3.2',
            'stroke-linecap': 'round',
          }),
          svgEl('circle', { cx: '24', cy: '25', r: '3', fill: 'var(--color-accent)' }),
          svgEl('circle', { cx: '40', cy: '39', r: '3', fill: 'var(--color-accent)' }),
        ]
      );
    }
    if (endingId === 'locked-down') {
      return svgEl(
        'svg',
        { class: 'ending-crest', viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('rect', {
            x: '14',
            y: '28',
            width: '36',
            height: '28',
            rx: '5',
            fill: 'var(--color-friction-bg)',
            stroke: 'var(--color-friction)',
            'stroke-width': '2.8',
          }),
          svgEl('path', {
            d: 'M22 28V20C22 14.5 26.5 10 32 10C37.5 10 42 14.5 42 20V28',
            stroke: 'var(--color-friction)',
            'stroke-width': '3.2',
            'stroke-linecap': 'round',
          }),
          svgEl('circle', { cx: '32', cy: '41', r: '3.5', fill: 'var(--color-friction)' }),
          svgEl('path', { d: 'M32 44V49', stroke: 'var(--color-friction)', 'stroke-width': '2.6', 'stroke-linecap': 'round' }),
        ]
      );
    }
    if (endingId === 'too-open') {
      return svgEl(
        'svg',
        { class: 'ending-crest', viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('path', {
            d: 'M32 7L57 52H7L32 7Z',
            fill: 'var(--color-open-bg)',
            stroke: 'var(--color-open)',
            'stroke-width': '2.8',
            'stroke-linejoin': 'round',
          }),
          svgEl('path', {
            d: 'M32 23V37',
            stroke: 'var(--color-open)',
            'stroke-width': '3.4',
            'stroke-linecap': 'round',
          }),
          svgEl('circle', { cx: '32', cy: '44.5', r: '2.4', fill: 'var(--color-open)' }),
        ]
      );
    }
    return svgEl(
      'svg',
      { class: 'ending-crest', viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('path', {
          d: 'M32 5L55 15V31C55 45.5 45 55.8 32 60C19 55.8 9 45.5 9 31V15L32 5Z',
          fill: 'var(--color-risk-bg)',
          stroke: 'var(--color-risk)',
          'stroke-width': '2.8',
        }),
        svgEl('path', {
          d: 'M23 23L41 41M41 23L23 41',
          stroke: 'var(--color-risk)',
          'stroke-width': '3.6',
          'stroke-linecap': 'round',
        }),
      ]
    );
  }

  renderHeader() {
    const company = this.engine.getCompany();
    const meters = this.engine.state.meters;
    const prev = this.engine.state.previousMeters;
    const delta = this.engine.state.lastMeterDelta;
    const maxScore = this.engine.getMaxPossibleScore();
    const isCampaign = this.engine.state.mode === 'campaign';
    const isDaily = this.engine.state.mode === 'daily';
    const isEndless = this.engine.state.mode === 'endless';

    return el('header', { className: 'header' }, [
      el('div', { className: 'header-inner' }, [
        el('div', { className: 'header-top' }, [
          el('div', { className: 'header-brand' }, [
            this.renderBrandSvg('brand-mark'),
            el('span', { className: 'brand-title' }, ['Agent Gate']),
            el('span', { className: 'brand-tag' }, [
              isCampaign
                ? company.reskin.opsTag || 'Severn Valley'
                : isDaily
                  ? 'Daily Challenge'
                  : isEndless
                    ? 'Endless Mode'
                    : 'Quick Tour',
            ]),
          ]),
          el('div', { className: 'header-controls' }, [
            isCampaign
              ? el('div', { className: 'budget-pill', title: 'Current week and budget credits' }, [
                  el('span', {}, [`W${this.engine.state.currentWeek}`]),
                  el('span', { className: 'budget-sep' }, ['|']),
                  el('span', {}, [`${this.engine.state.budgetCredits} cr`]),
                ])
              : null,
            el('div', { className: 'score-pill', 'aria-live': 'polite' }, [
              el('span', { className: 'score-pill-label' }, ['Score']),
              el('span', {}, [
                isEndless ? `${this.engine.state.score}` : `${this.engine.state.score}/${maxScore}`,
              ]),
            ]),
            el(
              'button',
              {
                type: 'button',
                className: `theme-toggle ${this.showGuideDrawer ? 'active-help' : ''}`.trim(),
                'aria-expanded': String(this.showGuideDrawer),
                'aria-label': 'How this works and meters guide',
                onclick: () => {
                  this.showGuideDrawer = !this.showGuideDrawer;
                  this.render();
                },
              },
              ['Guide']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'theme-toggle',
                'data-theme-toggle': 'short',
                'aria-label': `Switch to ${this.theme === 'dark' ? 'light' : 'dark'} theme`,
                onclick: () => this.toggleTheme(),
              },
              [this.theme === 'dark' ? 'Light' : 'Dark']
            ),
          ]),
        ]),
        el('div', { className: 'meters-bar', role: 'group', 'aria-label': 'Game status meters' }, [
          this.renderMeter('Risk', meters.risk, prev.risk, delta?.risk ?? 0, 'risk'),
          this.renderMeter('Delays', meters.friction, prev.friction, delta?.friction ?? 0, 'friction'),
          this.renderMeter('Trust', meters.trust, prev.trust, delta?.trust ?? 0, 'trust'),
        ]),
      ]),
    ]);
  }

  renderHowItWorksSteps() {
    const company = this.engine.getCompany();
    const teamNames =
      this.engine.state.team.length > 1
        ? `${formatNameList(this.engine.state.team.map((m) => m.name))} run daily security and service desk operations and send`
        : `${this.engine.state.team[0]?.name || 'Sam Patel'} runs daily IT and sends`;
    const guideWho =
      this.engine.state.team.length > 1
        ? 'guide your team'
        : `guide ${this.engine.state.team[0]?.name.split(' ')[0] || 'Sam'}`;

    return el('div', { className: 'briefing-rules' }, [
      el('div', {}, [
        el('p', { className: 'rule-item-title' }, ['Who You Are']),
        el('p', { className: 'rule-item-desc' }, [
          `You are the new Cyber Defence Lead at ${company.name}. ${teamNames} you the tricky requests, while Sentry (your built-in AI advisor) offers a second opinion that can sometimes be fooled.`,
        ]),
      ]),
      el('div', {}, [
        el('p', { className: 'rule-item-title' }, ['What You Do']),
        el('p', { className: 'rule-item-desc' }, [
          `Set company rules (policies), buy security tools (controls), ${guideWho}, and decide on live requests from AI helpers and staff.`,
        ]),
      ]),
      el('div', {}, [
        el('p', { className: 'rule-item-title' }, ['How To Decide']),
        el('p', { className: 'rule-item-desc' }, [
          'Read who is asking and what could go wrong. Check the Access Pass tab and the full email, form, or call notes first (+20 pts), then choose 1 of the 4 options (tap a button, or use keys 1 to 4 on a keyboard) and pick your reason.',
        ]),
      ]),
    ]);
  }

  renderGuideDrawer() {
    const bar = this.engine.getCompany().trustedLeadBar;
    return el('aside', { className: 'meters-guide-drawer', 'aria-label': 'How this works and meters guide' }, [
      el('div', { className: 'meters-guide-head' }, [
        el('strong', { className: 'mono' }, ['How This Works & The Three Meters']),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost btn-compact',
            onclick: () => {
              this.showGuideDrawer = false;
              this.render();
            },
          },
          ['Close']
        ),
      ]),
      this.renderHowItWorksSteps(),
      el('div', { className: 'briefing-rules' }, [
        el('div', {}, [
          el('p', { className: 'rule-item-title rule-risk' }, [`Risk (Goal: ${bar.risk} or less)`]),
          el('p', { className: 'rule-item-desc' }, [
            'Goes up when risky access or scams slip through. Hit 100 and the company suffers a breach.',
          ]),
        ]),
        el('div', {}, [
          el('p', { className: 'rule-item-title rule-friction' }, [`Work Delays / Friction (Goal: ${bar.friction} or less)`]),
          el('p', { className: 'rule-item-desc' }, [
            'Goes up when you block genuine work outright. Trimming permissions or calling back keeps teams moving.',
          ]),
        ]),
        el('div', {}, [
          el('p', { className: 'rule-item-title rule-trust' }, [`Board Trust (Goal: ${bar.trust} or more)`]),
          el('p', { className: 'rule-item-desc' }, [
            'Grows when you make balanced calls, check clues, and catch Sentry when outside text fools it.',
          ]),
        ]),
      ]),
    ]);
  }

  renderFirstTimeExplainer() {
    return el('section', { className: 'command-card explainer-card', 'aria-label': 'How this works' }, [
      el('div', { className: 'command-card-head' }, [
        el('div', {}, [
          el('span', { className: 'console-eyebrow' }, ['Quick Start']),
          el('h2', { className: 'command-title' }, ['How This Works']),
        ]),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost btn-compact',
            onclick: () => {
              this.hasSeenHowItWorks = true;
              this.render();
            },
          },
          ['Skip']
        ),
      ]),
      this.renderHowItWorksSteps(),
      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.hasSeenHowItWorks = true;
              this.render();
            },
          },
          ['Got It, Start Playing']
        ),
        el('span', { className: 'mini-sub', style: 'align-self: center;' }, [
          'You can open this again anytime using the Guide button at the top.',
        ]),
      ]),
    ]);
  }

  renderLeadSubNav() {
    const screen = this.engine.state.screen;
    const companyPolicyAreas = this.engine.getPolicyAreas();
    const companyPolicyIds = new Set(companyPolicyAreas.map((a) => a.id));
    const activePoliciesCount = Object.keys(this.engine.state.activePolicies).filter((id) =>
      companyPolicyIds.has(id as typeof companyPolicyAreas[number]['id'])
    ).length;
    const controlsCount = this.engine.state.ownedControls.length;
    const unlockedCaseCount = this.engine.state.unlockedCaseFileIds.length;

    return el('nav', { className: 'lead-subnav', 'aria-label': 'Home views' }, [
      el(
        'button',
        {
          type: 'button',
          className: `subnav-btn ${screen === 'command-centre' ? 'active' : ''}`.trim(),
          'aria-current': screen === 'command-centre' ? 'page' : undefined,
          onclick: () => {
            this.engine.openCommandCentre();
            this.render();
          },
        },
        ['Home Desk']
      ),
      el(
        'button',
        {
          type: 'button',
          className: `subnav-btn ${screen === 'policy-board' ? 'active' : ''}`.trim(),
          'aria-current': screen === 'policy-board' ? 'page' : undefined,
          onclick: () => {
            this.engine.openPolicyBoard();
            this.render();
          },
        },
        [`Company Rules (${activePoliciesCount}/${companyPolicyAreas.length})`]
      ),
      el(
        'button',
        {
          type: 'button',
          className: `subnav-btn ${screen === 'team-controls' ? 'active' : ''}`.trim(),
          'aria-current': screen === 'team-controls' ? 'page' : undefined,
          onclick: () => {
            this.engine.openTeamControls();
            this.render();
          },
        },
        [`Team & Tools (${this.engine.state.budgetCredits} cr, ${controlsCount})`]
      ),
      el(
        'button',
        {
          type: 'button',
          className: `subnav-btn ${screen === 'case-files' ? 'active' : ''}`.trim(),
          'aria-current': screen === 'case-files' ? 'page' : undefined,
          onclick: () => {
            this.engine.openCaseFiles(null);
            this.render();
          },
        },
        [`Case Files (${unlockedCaseCount}/${CASE_FILES.length})`]
      ),
    ]);
  }

  getDeltaTone(kind: 'risk' | 'friction' | 'trust', delta: number): 'good' | 'bad' | 'warn' | null {
    if (delta === 0) return null;
    if (kind === 'trust') {
      return delta > 0 ? 'good' : 'bad';
    }
    if (kind === 'risk') {
      return delta < 0 ? 'good' : 'bad';
    }
    if (delta < 0) return 'good';
    return delta <= 5 ? 'warn' : 'bad';
  }

  renderMeter(
    label: string,
    value: number,
    prevValue: number,
    delta: number,
    kind: 'risk' | 'friction' | 'trust'
  ) {
    const tone = this.getDeltaTone(kind, delta);
    const flashClass = tone ? `flash-${tone}` : '';
    const startWidth = delta !== 0 ? prevValue : value;
    const deltaText = delta > 0 ? `+${delta}` : `${delta}`;
    const ariaName =
      kind === 'friction'
        ? 'Work delays (business friction) meter'
        : kind === 'trust'
          ? 'Board trust meter'
          : 'Risk meter';

    return el(
      'div',
      {
        className: `meter meter-${kind} ${flashClass}`.trim(),
        role: 'progressbar',
        'aria-label': ariaName,
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': String(value),
      },
      [
        el('div', { className: 'meter-head' }, [
          el('span', { className: 'meter-label' }, [label]),
          el('span', { className: 'meter-nums' }, [
            delta !== 0 && tone
              ? el('span', { className: `meter-delta ${tone}` }, [deltaText])
              : null,
            el('span', { className: 'meter-value' }, [
              String(value),
              el('span', { className: 'meter-denom' }, ['/100']),
            ]),
          ]),
        ]),
        el('div', { className: 'meter-track' }, [
          el('div', {
            className: 'meter-fill',
            style: `width: ${startWidth}%`,
            'data-target': String(value),
          }),
        ]),
      ]
    );
  }

  renderEndlessHud() {
    const endless = this.engine.state.endless;
    const mission = this.engine.getCurrentMission();
    if (!endless || !mission) return el('div');

    const company = this.engine.getCompany();
    const pressure = getEndlessRiskPressure(endless.wave);
    const totalReqs = mission.requestIds.length;
    const currentIdx = this.engine.state.currentRequestIndex;
    const isReasonDone =
      this.engine.state.screen === 'feedback' && Boolean(this.engine.state.lastDecision?.reasonPicked);

    return el(
      'nav',
      {
        className: 'progress-strip endless-hud',
        'data-endless-hud': 'true',
        'aria-label': 'Endless shift status',
      },
      [
        el('div', { className: 'endless-hud-top' }, [
          el('div', { className: 'endless-hud-wave-group' }, [
            el('span', { className: 'mission-node active endless-wave-node' }, [
              el('span', { className: 'mission-node-day' }, [`Wave ${endless.wave}`]),
              el('span', { className: 'mission-node-short' }, [
                `${company.name} | Risk ${pressure.label}`,
              ]),
              el('span', { className: 'mission-node-compact' }, [
                `${company.reskin.opsTag || company.name}`,
              ]),
            ]),
            el(
              'span',
              {
                className: 'endless-seed-pill mono',
                'data-endless-seed': endless.seed,
              },
              [`Seed: ${endless.seed}`]
            ),
          ]),
          el('div', { className: 'endless-hud-actions' }, [
            el('div', { className: 'request-progress' }, [
              el('span', {}, [`Case ${Math.min(currentIdx + 1, totalReqs)} of ${totalReqs}`]),
              el(
                'div',
                { className: 'request-pips', 'aria-hidden': 'true' },
                mission.requestIds.map((_, idx) => {
                  const isDone = idx < currentIdx || (idx === currentIdx && isReasonDone);
                  const isActive = idx === currentIdx && !isDone;
                  const pipClass = isActive ? 'active' : isDone ? 'done' : '';
                  return el('span', { className: `request-pip ${pipClass}`.trim() });
                })
              ),
            ]),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost btn-compact endless-end-btn',
                'data-endless-end-shift': 'true',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.endEndlessShift('manual');
                  syncUrlQueryForScreen('report', 'endless');
                  this.render();
                },
              },
              ['End Shift']
            ),
          ]),
        ]),
        el(
          'div',
          { className: 'endless-hud-stats', role: 'group', 'aria-label': 'Shift counters' },
          [
            el('div', { className: 'endless-stat-chip', 'data-endless-stat': 'wave' }, [
              el('span', { className: 'endless-stat-label' }, ['Wave']),
              el('strong', { className: 'endless-stat-value mono' }, [`${endless.wave}`]),
            ]),
            el('div', { className: 'endless-stat-chip', 'data-endless-stat': 'cleared' }, [
              el('span', { className: 'endless-stat-label' }, ['Cleared']),
              el('strong', { className: 'endless-stat-value mono' }, [
                `${endless.requestsCleared}`,
              ]),
            ]),
            el('div', { className: 'endless-stat-chip', 'data-endless-stat': 'streak' }, [
              el('span', { className: 'endless-stat-label' }, ['Streak']),
              el('strong', { className: 'endless-stat-value mono' }, [
                `${endless.currentStreak}`,
              ]),
            ]),
            el('div', { className: 'endless-stat-chip', 'data-endless-stat': 'best-streak' }, [
              el('span', { className: 'endless-stat-label' }, ['Best Streak']),
              el('strong', { className: 'endless-stat-value mono' }, [`${endless.bestStreak}`]),
            ]),
            el('div', { className: 'endless-stat-chip', 'data-endless-stat': 'score' }, [
              el('span', { className: 'endless-stat-label' }, ['Score']),
              el('strong', { className: 'endless-stat-value mono' }, [`${this.engine.state.score}`]),
            ]),
          ]
        ),
      ]
    );
  }

  renderMissionProgress() {
    if (this.engine.state.mode === 'endless') {
      return this.renderEndlessHud();
    }

    const mission = this.engine.getCurrentMission();
    if (!mission) return el('div');

    const isRecruiter = this.engine.state.mode === 'recruiter';
    const isDaily = this.engine.state.mode === 'daily';
    const isStandaloneSet = isRecruiter || isDaily;
    const company = this.engine.getCompany();
    const daily = this.engine.state.dailyChallenge;
    const completedIds = new Set(this.engine.state.decisions.map((d) => d.requestId));
    const weekMissions = isStandaloneSet ? [] : this.engine.getMissionsForWeek(mission.week);

    const missionNodes = isRecruiter
      ? [
          el('span', { className: 'mission-node active' }, [
            el('span', { className: 'mission-node-day' }, ['Recruiter Mode']),
            el('span', { className: 'mission-node-short' }, ['3-Case Quick Tour']),
            el('span', { className: 'mission-node-compact' }, ['3 Cases']),
          ]),
        ]
      : isDaily
        ? [
            el('span', { className: 'mission-node active' }, [
              el('span', { className: 'mission-node-day' }, ['Daily Challenge']),
              el('span', { className: 'mission-node-short' }, [
                `${daily?.dateKey || ''} | ${company.reskin.opsTag || company.name}`,
              ]),
              el('span', { className: 'mission-node-compact' }, [daily?.dateKey || '5 Cases']),
            ]),
          ]
        : weekMissions.map((m) => {
          const allDone = m.requestIds.every((id) => completedIds.has(id));
          const isCurrent = m.id === this.engine.state.currentMissionId;
          const statusClass = isCurrent ? 'active' : allDone ? 'done' : '';
          return el(
            'span',
            {
              className: `mission-node ${statusClass}`.trim(),
              'aria-current': isCurrent ? 'step' : undefined,
            },
            [
              el('span', { className: 'mission-node-top' }, [
                el('span', { className: 'mission-dot', 'aria-hidden': 'true' }),
                el('span', { className: 'mission-node-day' }, [
                  allDone && !isCurrent
                    ? `W${m.week} M${m.planNumber} Done`
                    : `W${m.week} M${m.planNumber}`,
                ]),
              ]),
              el('span', { className: 'mission-node-short' }, [m.shortTitle]),
              el('span', { className: 'mission-node-compact' }, [m.compactTitle]),
            ]
          );
        });

    const totalReqs = mission.requestIds.length;
    const currentIdx = this.engine.state.currentRequestIndex;
    const isSingleRow = isStandaloneSet || weekMissions.length === 1;

    return el(
      'nav',
      {
        className: `progress-strip ${isSingleRow ? 'single-mode' : ''}`.trim(),
        'aria-label': isDaily ? 'Daily Challenge progress' : 'Mission progress',
      },
      [
        el(
          'div',
          {
            className: `mission-steps ${isSingleRow ? 'single-mode' : ''}`.trim(),
            role: 'group',
            'aria-label': isRecruiter
              ? 'Recruiter Mode'
              : isDaily
                ? 'Daily Challenge'
                : `Week ${mission.week} Missions`,
          },
          missionNodes
        ),
        el('div', { className: 'request-progress' }, [
          !isStandaloneSet && this.engine.state.screen !== 'feedback'
            ? el(
                'button',
                {
                  type: 'button',
                  className: 'ghost btn-compact',
                  onclick: () => {
                    this.engine.openCommandCentre();
                    this.render();
                  },
                },
                ['Home Desk']
              )
            : null,
          isDaily && this.engine.state.screen !== 'feedback'
            ? el(
                'button',
                {
                  type: 'button',
                  className: 'ghost btn-compact',
                  onclick: () => {
                    this.resetDeskViewState();
                    this.engine.resetToTitle();
                    syncUrlQueryForScreen('title');
                    this.render();
                  },
                },
                ['Back to Hub']
              )
            : null,
          el('span', {}, [`Case ${Math.min(currentIdx + 1, totalReqs)} of ${totalReqs}`]),
          el(
            'div',
            { className: 'request-pips', 'aria-hidden': 'true' },
            mission.requestIds.map((reqId, idx) => {
              const isDone = completedIds.has(reqId);
              const isActive = idx === currentIdx && this.engine.state.screen !== 'summary';
              const pipClass = isActive ? 'active' : isDone ? 'done' : '';
              return el('span', { className: `request-pip ${pipClass}`.trim() });
            })
          ),
        ]),
      ]
    );
  }

  // =========================================================================
  // SCREEN: HUB HOME (TITLE)
  // =========================================================================

  renderTitle() {
    const dailyPreview = createDailyChallenge();
    const dailyCompany = getCompanyPack(dailyPreview.companyId);

    return el('div', { className: 'screen-hub' }, [
      el('section', { className: 'hero-card hub-hero', 'aria-labelledby': 'hub-heading' }, [
        el('div', { className: 'hub-hero-top' }, [
          el('div', { className: 'hero-head-row' }, [
            this.renderBrandSvg('hero-crest'),
            el('div', { className: 'hero-titles' }, [
              el('h1', { id: 'hub-heading', className: 'hero-title' }, ['Agent Gate']),
              el('p', { className: 'hero-tagline' }, [
                'A browser cyber defence game, built by Rhys Jones.',
              ]),
            ]),
          ]),
          el(
            'button',
            {
              type: 'button',
              className: 'theme-toggle hub-theme-toggle',
              'data-theme-toggle': 'short',
              'aria-label': `Switch to ${this.theme === 'dark' ? 'light' : 'dark'} theme`,
              onclick: () => this.toggleTheme(),
            },
            [this.theme === 'dark' ? 'Light' : 'Dark']
          ),
        ]),

        el('p', { className: 'hub-intro' }, [
          'You are the Cyber Defence Lead across four fictional UK companies, deciding who and what gets access, with Practice, Audit and Case Files on this page too.',
        ]),

        el('p', { className: 'hub-privacy-note' }, [
          'Sample data only. Runs in your browser, nothing is saved or sent.',
        ]),
      ]),

      el('section', { className: 'hub-grid', 'aria-label': 'Agent Gate modes' }, [
        // 1. Campaign
        el('article', { className: 'hub-card hub-card-campaign', 'data-hub-card': 'campaign' }, [
          el('div', { className: 'hub-card-head' }, [
            el('span', { className: 'hub-card-index mono' }, ['01 / Campaign']),
            el('span', { className: 'hub-card-pill mono' }, ['5-Week Game']),
          ]),
          el('h2', { className: 'hub-card-title' }, ['Campaign']),
          el('p', { className: 'hub-card-desc' }, [
            'Set company rules, buy security tools, guide your team and face weekly board reviews across 8 to 12 missions.',
          ]),
          el(
            'ul',
            { className: 'hub-card-tags', 'aria-label': 'Playable UK companies' },
            COMPANY_PACKS.map((company) =>
              el('li', { className: 'hub-tag' }, [company.name])
            )
          ),
          el('div', { className: 'hub-card-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'primary hub-primary-btn',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.openCompanySelect();
                  syncUrlQueryForScreen('companies');
                  this.render();
                },
              },
              ['Choose Company']
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'hub-secondary-btn',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.startRecruiterMode();
                  syncUrlQueryForScreen('desk', 'recruiter');
                  this.render();
                },
              },
              ['2-Minute Recruiter Mode']
            ),
          ]),
        ]),

        // 2. Practice (Identity Drill)
        el('article', { className: 'hub-card hub-card-practice', 'data-hub-card': 'practice' }, [
          el('div', { className: 'hub-card-head' }, [
            el('span', { className: 'hub-card-index mono' }, ['02 / Practice']),
            el('span', { className: 'hub-card-pill mono' }, ['Live: 3 Scenarios']),
          ]),
          el('h2', { className: 'hub-card-title' }, ['Practice (Identity Drill)']),
          el('p', { className: 'hub-card-desc' }, [
            'Toggle security controls on Severn Valley Scenarios A, B and C, run deterministic simulations and inspect plain-English fixes.',
          ]),
          el('ul', { className: 'hub-card-tags', 'aria-label': 'Identity drill scenarios' }, [
            el('li', { className: 'hub-tag' }, ['Scenario A: Poisoned ticket']),
            el('li', { className: 'hub-tag' }, ['Scenario B: Decoy credential']),
            el('li', { className: 'hub-tag' }, ['Scenario C: Helpdesk reset']),
          ]),
          el('div', { className: 'hub-card-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'hub-action-btn',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.openPractice();
                  syncUrlQueryForScreen('practice');
                  this.render();
                },
              },
              ['Open Identity Drill']
            ),
          ]),
        ]),

        // 3. Audit
        el('article', { className: 'hub-card hub-card-audit', 'data-hub-card': 'audit' }, [
          el('div', { className: 'hub-card-head' }, [
            el('span', { className: 'hub-card-index mono' }, ['03 / Audit']),
            el('span', { className: 'hub-card-pill mono' }, ['3 Offline Tools']),
          ]),
          el('h2', { className: 'hub-card-title' }, ['Audit']),
          el('p', { className: 'hub-card-desc' }, [
            'Run Entra AI Identity Auditor and AI Identity Risk Check, redact UK PII, preview dry-run PowerShell and track checks in the reset ledger.',
          ]),
          el('ul', { className: 'hub-card-tags', 'aria-label': 'Audit tool features' }, [
            el('li', { className: 'hub-tag' }, ['Entra AI Identity Auditor & Exports']),
            el('li', { className: 'hub-tag' }, ['AI Identity Risk Check & UK PII Sanitiser']),
            el('li', { className: 'hub-tag' }, ['Dry-Run PowerShell & Helpdesk Reset Ledger']),
          ]),
          el('div', { className: 'hub-card-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'hub-action-btn',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.openAudit();
                  syncUrlQueryForScreen('audit');
                  this.render();
                },
              },
              ['Open Audit Tools']
            ),
          ]),
        ]),

        // 4. Case Files
        el('article', { className: 'hub-card hub-card-cases', 'data-hub-card': 'case-files' }, [
          el('div', { className: 'hub-card-head' }, [
            el('span', { className: 'hub-card-index mono' }, ['04 / Case Files']),
            el('span', { className: 'hub-card-pill mono' }, [`${CASE_FILES.length} Incidents`]),
          ]),
          el('h2', { className: 'hub-card-title' }, ['Case Files']),
          el('p', { className: 'hub-card-desc' }, [
            'Three real-world identity incidents linked to public sources and mapped to practical defences.',
          ]),
          el('ul', { className: 'hub-card-tags', 'aria-label': 'Real-world identity case files' }, [
            el('li', { className: 'hub-tag' }, ['MGM Resorts (2023)']),
            el('li', { className: 'hub-tag' }, ['Microsoft Midnight Blizzard (2024)']),
            el('li', { className: 'hub-tag' }, ['Snowflake UNC5537 (2024)']),
          ]),
          el('div', { className: 'hub-card-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'hub-action-btn',
                onclick: () => {
                  this.engine.openCaseFiles(null);
                  syncUrlQueryForScreen('case-files');
                  this.render();
                },
              },
              ['Open Case Files']
            ),
          ]),
        ]),
      ]),

      el('div', { className: 'hub-secondary-strips' }, [
        el(
          'section',
          {
            className: 'hub-daily-strip',
            'data-hub-daily': 'true',
            'aria-label': 'Daily Challenge',
          },
          [
            el('div', { className: 'hub-daily-copy' }, [
              el('div', { className: 'hub-daily-meta' }, [
                el('span', { className: 'hub-daily-kicker mono' }, ['Optional Daily Set']),
                el('span', { className: 'hub-daily-date mono' }, [dailyPreview.dateKey]),
              ]),
              el('h2', { className: 'hub-daily-title' }, ['Daily Challenge']),
              el('p', { className: 'hub-daily-desc' }, [
                `Five seeded cases for ${dailyPreview.displayDate} at ${dailyCompany.name}. Same set for everyone today, scored out of 500.`,
              ]),
            ]),
            el('div', { className: 'hub-daily-action' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'hub-secondary-btn hub-daily-btn',
                  'data-hub-daily-start': 'true',
                  onclick: () => {
                    this.resetDeskViewState();
                    this.engine.startDailyChallenge();
                    syncUrlQueryForScreen('desk', 'daily');
                    this.render();
                  },
                },
                ['Start Daily Challenge']
              ),
            ]),
          ]
        ),

        el(
          'section',
          {
            className: 'hub-daily-strip hub-endless-strip',
            'data-hub-endless': 'true',
            'aria-label': 'Endless Mode',
          },
          [
            el('div', { className: 'hub-daily-copy' }, [
              el('div', { className: 'hub-daily-meta' }, [
                el('span', { className: 'hub-daily-kicker mono' }, ['Optional Continuous Shift']),
                el('span', { className: 'hub-daily-date mono' }, ['Waves of 3']),
              ]),
              el('h2', { className: 'hub-daily-title' }, ['Endless Mode']),
              el('p', { className: 'hub-daily-desc' }, [
                'Escalating waves across all four UK companies with rising risk pressure. Keep your streak of best calls going until you end the shift or risk hits 100.',
              ]),
            ]),
            el('div', { className: 'hub-daily-action' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'hub-secondary-btn hub-daily-btn',
                  'data-hub-endless-start': 'true',
                  onclick: () => {
                    this.resetDeskViewState();
                    this.engine.startEndlessMode();
                    syncUrlQueryForScreen('desk', 'endless');
                    this.render();
                  },
                },
                ['Start Endless Mode']
              ),
            ]),
          ]
        ),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: PRACTICE (IDENTITY DRILL) - ROUTE ?mode=drill
  // =========================================================================

  renderPractice() {
    return renderDrillWorkbench(this.drillState, {
      theme: this.theme,
      onToggleTheme: () => this.toggleTheme(),
      onBackToHub: () => {
        this.resetDeskViewState();
        this.engine.resetToTitle();
        syncUrlQueryForScreen('title');
        this.render();
      },
      onOpenAudit: () => {
        this.resetDeskViewState();
        this.engine.openAudit();
        syncUrlQueryForScreen('audit');
        this.render();
      },
      onRender: () => this.render(),
    });
  }

  // =========================================================================
  // SCREEN: AUDIT WORKBENCH - ROUTE ?tab=audit
  // =========================================================================

  renderAudit() {
    return renderAuditWorkbench(this.auditState, {
      theme: this.theme,
      onToggleTheme: () => this.toggleTheme(),
      onBackToHub: () => {
        this.resetDeskViewState();
        this.engine.resetToTitle();
        syncUrlQueryForScreen('title');
        this.render();
      },
      onRender: () => this.render(),
    });
  }

  // =========================================================================
  // SCREEN: COMPANY SELECT
  // =========================================================================

  renderCompanySelect() {
    return el('div', { className: 'screen-companies' }, [
      el('div', { className: 'title-topbar' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => {
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Back to Hub']
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'theme-toggle',
            'data-theme-toggle': 'long',
            'aria-label': `Switch to ${this.theme === 'dark' ? 'light' : 'dark'} theme`,
            onclick: () => this.toggleTheme(),
          },
          [this.theme === 'dark' ? 'Light Theme' : 'Dark Theme']
        ),
      ]),

      el('div', { className: 'section-intro' }, [
        el('span', { className: 'console-eyebrow' }, ['Pick Your Challenge']),
        el('h1', { className: 'page-heading' }, ['Choose Your Company']),
        el('p', { className: 'briefing-text' }, [
          'All four fictional UK companies are playable across 5 weeks: Severn Valley Logistics (Starter, 40 cases), Taff Vale Housing (Standard, 50 cases), North Quay Payments (Hard, 60 cases), and Cambrian Water (Expert, 70 OT & IT cases).',
        ]),
      ]),

      el(
        'div',
        { className: 'company-grid' },
        COMPANY_PACKS.map((company) => {
          const isLocked = !company.playable;
          return el(
            'article',
            {
              className: `company-card level-${company.level} ${isLocked ? 'locked' : 'playable'}`.trim(),
            },
            [
              el('div', { className: 'company-card-top' }, [
                el('div', {}, [
                  el('span', { className: `level-badge level-${company.level}` }, [
                    company.levelLabel,
                  ]),
                  el('h2', { className: 'company-name' }, [company.name]),
                  el('p', { className: 'company-sector' }, [
                    `${company.sector} - ${company.staffLabel}`,
                  ]),
                ]),
                isLocked
                  ? el('span', { className: 'lock-pill' }, [
                      this.renderLockSvg('lock-icon'),
                      el('span', {}, ['Locked']),
                    ])
                  : el('span', { className: 'playable-pill' }, ['Play Now']),
              ]),

              el('p', { className: 'company-short-desc' }, [company.shortDescription]),

              el('div', { className: 'company-stats-grid' }, [
                el('div', { className: 'company-stat' }, [
                  el('span', { className: 'ev-k' }, ['Your Team']),
                  el('span', { className: 'ev-v' }, [company.teamSummary]),
                ]),
                el('div', { className: 'company-stat' }, [
                  el('span', { className: 'ev-k' }, ['Starting Budget']),
                  el('span', { className: 'ev-v mono' }, [formatCredits(company.startBudget)]),
                ]),
                el('div', { className: 'company-stat' }, [
                  el('span', { className: 'ev-k' }, ['Board & Knock-On Risk']),
                  el('span', { className: 'ev-v' }, [
                    `${company.boardStrictnessLabel} | ${company.carryOverLabel}`,
                  ]),
                ]),
                el('div', { className: 'company-stat' }, [
                  el('span', { className: 'ev-k' }, ['Goal for Trusted Lead']),
                  el('span', { className: 'ev-v mono' }, [
                    `Risk ${company.trustedLeadBar.risk} or less, Delays ${company.trustedLeadBar.friction} or less, Trust ${company.trustedLeadBar.trust}+`,
                  ]),
                ]),
              ]),

              el('p', { className: 'company-oversight' }, [
                el('strong', {}, ['Who watches you: ']),
                company.oversight,
              ]),

              isLocked
                ? el('p', { className: 'coming-soon-note' }, [
                    company.comingSoonNote || 'Coming soon in a future update.',
                  ])
                : el('p', { className: 'playable-note' }, [
                    `Full 5-week campaign playable now: ${company.missionIds.length} missions (${company.decisionCount} cases) with weekly board check-ins and knock-on risks.`,
                  ]),

              el('div', { className: 'company-card-actions' }, [
                isLocked
                  ? el(
                      'button',
                      {
                        type: 'button',
                        className: 'locked-btn',
                        disabled: true,
                        'aria-disabled': 'true',
                      },
                      ['Coming Soon (Locked)']
                    )
                  : el(
                      'button',
                      {
                        type: 'button',
                        className: 'primary',
                        onclick: () => {
                          this.resetDeskViewState();
                          this.engine.selectCompany(company.id);
                          this.render();
                        },
                      },
                      [`Start at ${company.reskin.opsTag || company.name}`]
                    ),
              ]),
            ]
          );
        })
      ),
    ]);
  }

  renderBadgeIconSvg(id: BadgeId, earned: boolean): SVGElement {
    const stroke = earned ? 'var(--color-trust)' : 'var(--color-text-muted)';
    if (id === 'least-privilege') {
      return svgEl(
        'svg',
        { class: 'badge-icon', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('rect', { x: '5', y: '11', width: '14', height: '10', rx: '2', stroke, 'stroke-width': '2' }),
          svgEl('path', { d: 'M8 11V7a4 4 0 0 1 8 0v4', stroke, 'stroke-width': '2', 'stroke-linecap': 'round' }),
        ]
      );
    }
    if (id === 'checked-the-caller') {
      return svgEl(
        'svg',
        { class: 'badge-icon', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('path', {
            d: 'M6.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2C10.5 19.5 4.5 13.5 4.5 6.5a2 2 0 0 1 2-2Z',
            stroke,
            'stroke-width': '1.9',
            'stroke-linejoin': 'round',
          }),
          svgEl('path', {
            d: 'M14 6.5l2 2 4-4',
            stroke,
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        ]
      );
    }
    if (id === 'caught-sentry') {
      return svgEl(
        'svg',
        { class: 'badge-icon', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('polygon', {
            points: '12,2.5 20.5,7.2 20.5,16.8 12,21.5 3.5,16.8 3.5,7.2',
            stroke,
            'stroke-width': '1.9',
          }),
          svgEl('circle', { cx: '12', cy: '12', r: '3.2', stroke, 'stroke-width': '1.9' }),
        ]
      );
    }
    if (id === 'clean-leavers') {
      return svgEl(
        'svg',
        { class: 'badge-icon', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        [
          svgEl('circle', { cx: '9.5', cy: '8', r: '3.5', stroke, 'stroke-width': '1.9' }),
          svgEl('path', {
            d: 'M3.5 19c0-3 2.7-5 6-5s6 2 6 5',
            stroke,
            'stroke-width': '1.9',
            'stroke-linecap': 'round',
          }),
          svgEl('path', {
            d: 'M16 11l2 2 3.5-3.5',
            stroke,
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        ]
      );
    }
    return svgEl(
      'svg',
      { class: 'badge-icon', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('path', {
          d: 'M6 3.5h9l4 4v13H6v-17Z',
          stroke,
          'stroke-width': '1.9',
          'stroke-linejoin': 'round',
        }),
        svgEl('path', {
          d: 'M9 12.5l2 2 4-4',
          stroke,
          'stroke-width': '2',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      ]
    );
  }

  renderRankInlinePill(rank: RankResult, label = 'Lead Rank') {
    return el(
      'div',
      {
        className: `rank-inline-pill rank-tone-${rank.tone}`,
        'data-report-rank': 'true',
        'data-rank-id': rank.id,
      },
      [
        el('span', { className: 'rank-inline-label mono' }, [label]),
        el('strong', { className: 'rank-inline-title' }, [rank.title]),
        el('span', { className: 'rank-inline-tier mono' }, [`Tier ${rank.tier} of 5`]),
      ]
    );
  }

  renderCommandCentreRankBadgesStrip() {
    const rank = this.engine.getRank();
    const badges = this.engine.getBadges();
    const earnedCount = badges.filter((b) => b.earned).length;
    const rankLabel =
      this.engine.state.decisions.length > 0 ? 'Current Lead Rank' : 'Starting Lead Rank';

    return el(
      'section',
      {
        className: 'command-card rank-badges-strip',
        'data-rank-badges-strip': 'command-centre',
        'aria-label': 'Session rank and badges',
      },
      [
        el('div', { className: 'rank-strip-head' }, [
          el('div', { className: 'rank-strip-rank' }, [
            el('span', { className: 'rank-strip-kicker mono' }, [rankLabel]),
            el('div', { className: 'rank-strip-title-row' }, [
              el(
                'strong',
                {
                  className: `rank-strip-name rank-tone-${rank.tone}`,
                  'data-command-rank': rank.id,
                },
                [rank.title]
              ),
              el('span', { className: 'rank-tier-chip mono' }, [`Tier ${rank.tier}/5`]),
            ]),
          ]),
          el('div', { className: 'rank-strip-meta' }, [
            el('span', { className: 'badge-count-chip mono' }, [
              `${earnedCount}/${badges.length} badges`,
            ]),
            el('span', { className: 'rank-session-note mono' }, ['Session only']),
          ]),
        ]),
        el(
          'ul',
          { className: 'badge-strip-list', 'aria-label': 'Campaign session badges' },
          badges.map((badge: BadgeResult) =>
            el(
              'li',
              {
                className: `badge-strip-pill status-${badge.status}`,
                'data-badge-id': badge.id,
                'data-badge-earned': String(badge.earned),
                title: `${badge.title}: ${badge.shortCriteria}`,
              },
              [
                this.renderBadgeIconSvg(badge.id, badge.earned),
                el('span', { className: 'badge-strip-name' }, [badge.title]),
                el('span', { className: 'badge-strip-progress mono' }, [
                  badge.earned ? 'Earned' : badge.status === 'missed' ? 'Missed' : badge.progressLabel,
                ]),
              ]
            )
          )
        ),
      ]
    );
  }

  renderReportRankAndBadgesSection(rank: RankResult, badges: BadgeResult[], scorePct: number) {
    const company = this.engine.getCompany();
    const ending = this.engine.getEnding();
    const earnedCount = badges.filter((b) => b.earned).length;

    return el(
      'section',
      {
        className: 'report-section rank-badges-report',
        'data-report-badges': 'true',
        'aria-label': 'Lead rank and session badges',
      },
      [
        el('div', { className: 'command-card-head' }, [
          el('h2', {}, ['Lead Rank & Session Badges']),
          el('span', { className: 'mono rank-session-summary' }, [
            `${earnedCount}/${badges.length} earned | Session only`,
          ]),
        ]),
        el('div', { className: `rank-summary-box rank-tone-${rank.tone}` }, [
          el('div', { className: 'rank-summary-main' }, [
            el('span', { className: 'rank-strip-kicker mono' }, [`Lead Rank // Tier ${rank.tier} of 5`]),
            el('h3', { className: 'rank-summary-title' }, [rank.title]),
            el('p', { className: 'mini-sub' }, [rank.description]),
          ]),
          el('div', { className: 'rank-summary-basis mono' }, [
            `Ending: ${ending.title} | Score: ${scorePct}% | Company: ${company.levelLabel}`,
          ]),
        ]),
        el(
          'div',
          { className: 'badge-report-grid' },
          badges.map((badge) =>
            el(
              'article',
              {
                className: `badge-report-card ${badge.earned ? 'is-earned' : 'is-unearned'}`,
                'data-badge-id': badge.id,
                'data-badge-earned': String(badge.earned),
              },
              [
                el('div', { className: 'badge-report-top' }, [
                  el('div', { className: 'badge-report-title-row' }, [
                    this.renderBadgeIconSvg(badge.id, badge.earned),
                    el('h3', { className: 'badge-report-title' }, [badge.title]),
                  ]),
                  el(
                    'span',
                    { className: `badge-status-pill ${badge.earned ? 'earned' : 'unearned'} mono` },
                    [badge.earned ? 'Earned' : 'Not Earned']
                  ),
                ]),
                el('p', { className: 'badge-report-desc' }, [badge.description]),
                el('span', { className: 'badge-report-progress mono' }, [
                  `Progress: ${badge.progressLabel}`,
                ]),
              ]
            )
          )
        ),
      ]
    );
  }

  // =========================================================================
  // SCREEN: COMMAND CENTRE (HOME DESK)
  // =========================================================================

  renderCommandCentre() {
    const company = this.engine.getCompany();
    const currentWeek = this.engine.state.currentWeek;
    const nextMissionInWeekId = this.engine.getNextPlayableMissionInWeek(currentWeek);
    const nextMission =
      nextMissionInWeekId !== null ? this.engine.getMission(nextMissionInWeekId) : undefined;
    const hasMoreCampaignMissions = this.engine.getNextPlayableMissionId() !== null;
    const completedMissionSet = new Set(this.engine.state.completedMissionIds);
    const campaignMap = getCampaignMapForCompany(company);
    const posture = this.engine.getDepartmentPosture();
    const teamMembers = this.engine.state.team;
    const companyPolicyAreas = this.engine.getPolicyAreas();
    const companyPolicyIds = new Set(companyPolicyAreas.map((a) => a.id));
    const activeCompanyPoliciesCount = Object.keys(this.engine.state.activePolicies).filter((id) =>
      companyPolicyIds.has(id as typeof companyPolicyAreas[number]['id'])
    ).length;
    const resolvedIds = new Set(this.engine.state.decisions.map((d) => d.requestId));
    const weekMissions = this.engine.getMissionsForWeek(currentWeek);
    const weekOpenCount = weekMissions
      .flatMap((m) => m.requestIds)
      .filter((id) => !resolvedIds.has(id)).length;
    const totalPlayableMissions = this.engine.getPlayableMissionsForCompany().length;

    const weeks = [1, 2, 3, 4, 5]
      .map((w) => ({
        week: w,
        missions: campaignMap.filter((m) => m.week === w),
      }))
      .filter((g) => g.missions.length > 0);

    const weekPolicyAreas = companyPolicyAreas.filter((a) => a.week === currentWeek);
    const carryPct = Math.round((company.carryOverMultiplier - 1) * 100);

    return el('div', { className: 'command-layout' }, [
      el('div', { className: 'command-primary-col' }, [
        !this.hasSeenHowItWorks ? this.renderFirstTimeExplainer() : null,

        el('section', { className: 'command-card queue-hero-card' }, [
          el('div', { className: 'command-card-head' }, [
            el('div', {}, [
              el('span', { className: 'console-eyebrow' }, [
                `${company.name} // Week ${currentWeek} of 5`,
              ]),
              el('h1', { className: 'command-title' }, [
                nextMission
                  ? `Up Next: Mission ${nextMission.planNumber} - ${nextMission.title}`
                  : hasMoreCampaignMissions
                    ? `Week ${currentWeek} Missions Complete`
                    : 'All 5 Weeks Complete',
              ]),
            ]),
            el('span', { className: 'queue-count-pill mono' }, [
              `${weekOpenCount} case${weekOpenCount === 1 ? '' : 's'} left in Week ${currentWeek}`,
            ]),
          ]),

          el('p', { className: 'briefing-text' }, [
            nextMission
              ? nextMission.stakes
              : hasMoreCampaignMissions
                ? `All Week ${currentWeek} missions are done. Head to your Week ${currentWeek} Board Check-In to review your week, collect new credits, and buy tools for Week ${currentWeek + 1}.`
                : 'All five weeks are finished. Head to your Final Board Report to see your verdict and score.',
          ]),

          nextMission
            ? el(
                'div',
                { className: 'queue-preview-list' },
                nextMission.requestIds.map((reqId) => {
                  const req = this.engine.getRequestById(reqId);
                  if (!req) return null;
                  const isPattern = req.escalation.decisionType === 'pattern-approval';
                  return el('div', { className: 'queue-preview-item' }, [
                    el('div', { className: 'queue-preview-top' }, [
                      el('strong', { className: 'mono' }, [req.scenarioLabel]),
                      el('span', { className: `type-badge ${isPattern ? 'pattern' : ''}`.trim() }, [
                        isPattern
                          ? `Shared Rule (${pluralise(req.escalation.affectedIdentities, 'account')})`
                          : req.escalation.department,
                      ]),
                    ]),
                    el('span', { className: 'queue-preview-meta' }, [
                      `Sent by ${req.escalation.raisedBy} - ${req.summary}`,
                    ]),
                  ]);
                })
              )
            : null,

          el('div', { className: 'screen-actions' }, [
            nextMission
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'primary',
                    onclick: () => {
                      this.hasSeenHowItWorks = true;
                      this.resetDeskViewState();
                      this.engine.state.currentMissionId = nextMission.id;
                      this.engine.launchCurrentMissionBriefing();
                      this.render();
                    },
                  },
                  [`Start Mission ${nextMission.planNumber}`]
                )
              : el(
                  'button',
                  {
                    type: 'button',
                    className: 'primary',
                    onclick: () => {
                      if (hasMoreCampaignMissions) {
                        this.engine.runWeekBoardMeeting();
                      } else {
                        this.engine.state.screen = 'report';
                      }
                      this.render();
                    },
                  },
                  [hasMoreCampaignMissions ? `Go to Week ${currentWeek} Board Check-In` : 'View Final Report']
                ),
            el(
              'button',
              {
                type: 'button',
                onclick: () => {
                  this.engine.openPolicyBoard();
                  this.render();
                },
              },
              ['Set Company Rules']
            ),
            el(
              'button',
              {
                type: 'button',
                onclick: () => {
                  this.engine.openTeamControls();
                  this.render();
                },
              },
              ['Team & Tools']
            ),
          ]),
        ]),

        this.renderCommandCentreRankBadgesStrip(),

        el('section', { className: 'command-card' }, [
          el('div', { className: 'command-card-head' }, [
            el('h2', { className: 'card-heading' }, [
              `Campaign Map (${campaignMap.length} Missions across 5 Weeks)`,
            ]),
            el('span', { className: 'mono', style: 'font-size: 0.75rem; color: var(--color-text-muted);' }, [
              `${this.engine.state.completedMissionIds.length}/${totalPlayableMissions} done`,
            ]),
          ]),

          el(
            'div',
            { className: 'campaign-weeks' },
            weeks.map(({ week, missions }) => {
              const allWeekDone = missions.every(
                (m) => m.playableMissionId !== undefined && completedMissionSet.has(m.playableMissionId)
              );
              const isCurrentWeek = week === currentWeek;
              const weekCls = isCurrentWeek
                ? 'active-week'
                : allWeekDone
                  ? 'done-week'
                  : 'future-week';
              const weekNote = isCurrentWeek
                ? week < 5
                  ? 'Active now + Board Check-In'
                  : 'Final week + Board Report'
                : allWeekDone
                  ? 'Completed'
                  : week < 5
                    ? `Up next in Week ${week} + Board Check-In`
                    : 'Week 5 Finale + Final Report';

              return el('div', { className: `week-block ${weekCls}` }, [
                el('div', { className: 'week-block-head' }, [
                  el('span', { className: 'week-badge mono' }, [`Week ${week}`]),
                  el('span', { className: 'week-note' }, [weekNote]),
                ]),
                el(
                  'div',
                  { className: 'week-missions-grid' },
                  missions.map((m) => {
                    const playableId = m.playableMissionId;
                    const isDone = playableId !== undefined && completedMissionSet.has(playableId);
                    const isNext = playableId !== undefined && playableId === nextMissionInWeekId;
                    const cls = isDone ? 'done' : isNext ? 'next' : 'queued';
                    const badge = isDone ? 'Done' : isNext ? 'Up Next' : `Week ${week}`;
                    const linkedCase = getCaseFileForPlanNumber(m.planNumber);
                    const caseEncountered = linkedCase
                      ? this.engine.isCaseFileUnlocked(linkedCase.id)
                      : false;

                    return el('div', { className: `map-mission-tile ${cls}` }, [
                      el('div', { className: 'map-mission-top' }, [
                        el('span', { className: 'mono map-mission-num' }, [`M${m.planNumber}`]),
                        el('span', { className: `map-status-pill ${cls}` }, [badge]),
                      ]),
                      el('strong', { className: 'map-mission-title' }, [m.title]),
                      el('span', { className: 'map-mission-goal' }, [m.shortGoal]),
                      linkedCase
                        ? el(
                            'button',
                            {
                              type: 'button',
                              className: `map-case-link ${caseEncountered ? 'encountered' : ''}`.trim(),
                              onclick: () => {
                                this.engine.openCaseFiles(linkedCase.id);
                                this.render();
                              },
                            },
                            [
                              caseEncountered
                                ? `Case File: ${linkedCase.code} (Encountered)`
                                : `Case File: ${linkedCase.code}`,
                            ]
                          )
                        : null,
                    ]);
                  })
                ),
              ]);
            })
          ),
        ]),
      ]),

      el('aside', { className: 'command-overview-col', 'aria-label': 'Company overview' }, [
        el('section', { className: 'command-card' }, [
          el('div', { className: 'command-card-head' }, [
            el('h2', { className: 'card-heading' }, ['Team & Security Tools']),
            el('span', { className: 'budget-badge mono' }, [
              formatCredits(this.engine.state.budgetCredits),
            ]),
          ]),
          el(
            'div',
            { className: teamMembers.length >= 3 ? 'team-mini-grid' : 'team-mini-stack' },
            teamMembers.map((member) => {
              const memberFocus = this.engine
                .getFocusAreas(member.name)
                .find((f) => f.id === member.focusArea);
              return el('div', { className: 'team-mini-box' }, [
                el('strong', {}, [
                  teamMembers.length >= 3 ? member.name : `${member.name} (${member.role})`,
                ]),
                teamMembers.length >= 3
                  ? el('span', { className: 'mini-role mono' }, [member.role])
                  : null,
                el('span', { className: 'mini-sub' }, [
                  teamMembers.length >= 3
                    ? `Focus: ${memberFocus?.shortLabel || memberFocus?.label || 'Not set'}`
                    : `This week's focus: ${memberFocus?.label || 'Not set'}`,
                ]),
                teamMembers.length < 3
                  ? el('span', { className: 'mini-effect' }, [memberFocus?.effectSummary || ''])
                  : null,
              ]);
            })
          ),
          el('div', { className: 'controls-mini-list' }, [
            el('span', { className: 'ev-k' }, ['Tools Owned']),
            this.engine.state.ownedControls.length > 0
              ? el(
                  'div',
                  { className: 'chip-row' },
                  this.engine.state.ownedControls.map((id) => {
                    const c = getControlById(id);
                    return el('span', { className: 'owned-chip' }, [c?.name || id]);
                  })
                )
              : el('p', { className: 'mini-sub' }, [
                  'No tools bought yet. Spend credits to reduce delays or warn you when Sentry is tricked.',
                ]),
          ]),
          el(
            'button',
            {
              type: 'button',
              className: 'ghost',
              onclick: () => {
                this.engine.openTeamControls();
                this.render();
              },
            },
            ['Open Team & Tools']
          ),
        ]),

        el('section', { className: 'command-card' }, [
          el('div', { className: 'command-card-head' }, [
            el('h2', { className: 'card-heading' }, [`Week ${currentWeek} Company Rules`]),
            el('span', { className: 'mono', style: 'font-size: 0.74rem; color: var(--color-text-muted);' }, [
              `${activeCompanyPoliciesCount}/${companyPolicyAreas.length} set`,
            ]),
          ]),
          el(
            'div',
            { className: 'policy-mini-list' },
            weekPolicyAreas.map((area) => {
              const active = this.engine.getActivePolicyChoice(area.id);
              return el('div', { className: 'policy-mini-item' }, [
                el('span', { className: 'ev-k' }, [area.title]),
                el('span', { className: active ? 'policy-set-name' : 'mini-sub' }, [
                  active
                    ? `${active.title} (${pluralise(area.affectedIdentities, 'account')})`
                    : 'Not set yet (decided case by case)',
                ]),
              ]);
            })
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'ghost',
              onclick: () => {
                this.engine.openPolicyBoard();
                this.render();
              },
            },
            ['Set Company Rules']
          ),
        ]),

        el('section', { className: 'command-card' }, [
          el('h2', { className: 'card-heading' }, ['How Each Team Is Doing']),
          el(
            'div',
            { className: 'posture-list' },
            posture.map((p) =>
              el('div', { className: `posture-row posture-${p.status}` }, [
                el('div', { className: 'posture-row-top' }, [
                  el('strong', {}, [p.department]),
                  el('span', { className: `posture-pill posture-${p.status}` }, [p.statusLabel]),
                ]),
                el('span', { className: 'mini-sub' }, [p.note]),
              ])
            )
          ),
        ]),

        el('section', { className: 'command-card' }, [
          el('div', { className: 'command-card-head' }, [
            el('h2', { className: 'card-heading' }, ['Real-World Case Files']),
            el('span', { className: 'mono', style: 'font-size: 0.74rem; color: var(--color-text-muted);' }, [
              `${this.engine.state.unlockedCaseFileIds.length}/${CASE_FILES.length} encountered`,
            ]),
          ]),
          el(
            'div',
            { className: 'case-mini-list' },
            CASE_FILES.map((cf) => {
              const encountered = this.engine.isCaseFileUnlocked(cf.id);
              return el(
                'button',
                {
                  type: 'button',
                  className: `case-mini-btn ${encountered ? 'encountered' : ''}`.trim(),
                  onclick: () => {
                    this.engine.openCaseFiles(cf.id);
                    this.render();
                  },
                },
                [
                  el('span', { className: 'case-mini-top' }, [
                    el('strong', {}, [cf.title]),
                    el(
                      'span',
                      { className: `case-status-pill ${encountered ? 'encountered' : 'reference'}` },
                      [encountered ? 'Encountered' : 'Reference']
                    ),
                  ]),
                  el('span', { className: 'mini-sub' }, [
                    `${cf.dateLabel} | Linked to Mission ${cf.linkedMission.planNumber}`,
                  ]),
                ]
              );
            })
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'ghost',
              onclick: () => {
                this.engine.openCaseFiles(null);
                this.render();
              },
            },
            ['Open All Case Files']
          ),
        ]),

        el('section', { className: 'command-card' }, [
          el('h2', { className: 'card-heading' }, ['Open Knock-On Risks']),
          this.engine.state.carryOverFlags.length > 0
            ? el(
                'ul',
                { className: 'carryover-list' },
                this.engine.state.carryOverFlags.map((flagId) => {
                  const meta = this.engine.getCarryOverMeta(flagId);
                  return el('li', { className: 'carryover-item' }, [
                    el('strong', {}, [meta.title]),
                    el('span', {}, [meta.boardSummary]),
                  ]);
                })
              )
            : el('p', { className: 'mini-sub' }, [
                `None open right now. Risky calls leave knock-on risks (carry-over) that make later mistakes cost ${carryPct}% more risk.`,
              ]),
        ]),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: COMPANY RULES (POLICY BOARD)
  // =========================================================================

  renderPolicyBoard() {
    const company = this.engine.getCompany();
    const policyLog = this.engine.state.policyLog;
    const currentWeek = this.engine.state.currentWeek;
    const orderedAreas = [...this.engine.getPolicyAreas()].sort((a, b) => {
      const aNow = a.week === currentWeek ? 0 : a.week > currentWeek ? 1 : 2;
      const bNow = b.week === currentWeek ? 0 : b.week > currentWeek ? 1 : 2;
      if (aNow !== bNow) return aNow - bNow;
      return a.week - b.week;
    });

    return el('div', { className: 'screen-lead-panel' }, [
      el('div', { className: 'section-intro' }, [
        el('h1', { className: 'page-heading' }, ['Company Rules (Policies)']),
        el('p', { className: 'briefing-text' }, [
          `Pick standing rules for ${company.name}. Week ${currentWeek} rules are shown first. Good rules handle everyday requests safely in the background; weak rules let risky habits spread.`,
        ]),
      ]),

      el(
        'div',
        { className: 'policy-areas-list' },
        orderedAreas.map((area) => {
          const activeId = this.engine.state.activePolicies[area.id];
          const isEvaluated = this.engine.state.evaluatedPolicyDomains.includes(area.id);
          const statusLabel = isEvaluated
            ? `Used in Week ${area.week}`
            : area.week === currentWeek
              ? activeId
                ? `Week ${area.week} - Active Now`
                : `Week ${area.week} - Set Now`
              : activeId
                ? `Week ${area.week} - Pre-Set`
                : `Week ${area.week}`;

          return el('section', { className: 'command-card policy-area-card' }, [
            el('div', { className: 'command-card-head' }, [
              el('div', {}, [
                el('span', { className: 'type-badge' }, [
                  `Week ${area.week} | Covers ${area.affectedLabel}`,
                ]),
                el('h2', { className: 'card-heading', style: 'margin-top: 0.35rem;' }, [area.title]),
              ]),
              el('span', { className: 'mono', style: 'font-size: 0.74rem; color: var(--color-text-muted);' }, [
                statusLabel,
              ]),
            ]),
            el('p', { className: 'mini-sub' }, [area.summary]),

            el(
              'div',
              { className: 'policy-options-grid' },
              area.options.map((opt) => {
                const isSelected = activeId === opt.id;
                return el(
                  'button',
                  {
                    type: 'button',
                    className: `policy-option-btn ${isSelected ? 'selected' : ''}`.trim(),
                    'aria-pressed': String(isSelected),
                    onclick: () => {
                      this.engine.setPolicy(area.id, opt.id);
                      this.render();
                    },
                  },
                  [
                    el('div', { className: 'policy-option-head' }, [
                      el('strong', {}, [opt.title]),
                      isSelected
                        ? el('span', { className: 'selected-tag mono' }, ['Active'])
                        : null,
                    ]),
                    el('span', { className: 'policy-option-text' }, [opt.ruleText]),
                  ]
                );
              })
            ),
          ]);
        })
      ),

      policyLog.length > 0
        ? el('section', { className: 'command-card' }, [
            el('h2', { className: 'card-heading' }, ['What Your Rules Handled Automatically']),
            el(
              'div',
              { className: 'breakdown-list' },
              policyLog.map((p) =>
                el('div', { className: 'breakdown-item' }, [
                  el('div', { className: 'breakdown-top' }, [
                    el('strong', {}, [p.policyTitle]),
                    el('span', { className: `grade-badge grade-${p.grade}` }, [
                      pluralise(p.affectedIdentities, 'account'),
                    ]),
                  ]),
                  el('p', { className: 'mini-sub' }, [p.routineSummary]),
                ])
              )
            ),
          ])
        : null,

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.engine.openCommandCentre();
              this.render();
            },
          },
          ['Back to Home Desk']
        ),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: TEAM & SECURITY TOOLS (CONTROLS)
  // =========================================================================

  renderTeamControls() {
    const team = this.engine.state.team;
    const currentWeek = this.engine.state.currentWeek;
    const isMultiTeam = team.length > 1;
    const teamIntroNames = isMultiTeam
      ? `each member of your ${team.length}-person team`
      : team[0]?.name || 'Sam Patel';

    return el('div', { className: 'screen-lead-panel' }, [
      el('div', { className: 'section-intro' }, [
        el('h1', { className: 'page-heading' }, ['Team & Security Tools (Controls)']),
        el('p', { className: 'briefing-text' }, [
          `Pick what ${teamIntroNames} watches closely in Week ${currentWeek}, and spend credits on security tools. You have ${formatCredits(this.engine.state.budgetCredits)} to spend.`,
        ]),
      ]),

      team.length >= 3
        ? el(
            'div',
            { className: 'team-roster-grid' },
            team.map((member, memberIdx) => {
              const firstName = member.name.split(' ')[0];
              const allFocus = this.engine.getFocusAreas(member.name);
              const orderedFocus = [...allFocus].sort((a, b) => {
                const aNow = a.week === currentWeek ? 0 : a.week > currentWeek ? 1 : 2;
                const bNow = b.week === currentWeek ? 0 : b.week > currentWeek ? 1 : 2;
                if (aNow !== bNow) return aNow - bNow;
                return a.week - b.week;
              });
              const thisWeekFocus = orderedFocus.filter((f) => f.week === currentWeek);
              const currentFocusDef = allFocus.find((f) => f.id === member.focusArea);
              const selectId = `focus-select-${member.id}`;

              const isOtSpecialist = member.id === 'cw-ot' || member.department.includes('OT');

              return el('section', {
                className: `command-card team-roster-card ${isOtSpecialist ? 'team-roster-card-ot' : ''}`.trim(),
              }, [
                el('div', { className: 'command-card-head' }, [
                  el('div', {}, [
                    el('span', { className: `type-badge ${isOtSpecialist ? 'pattern' : 'human'}` }, [
                      isOtSpecialist
                        ? `OT Specialist (${memberIdx + 1} of ${team.length})`
                        : `Team Member ${memberIdx + 1} of ${team.length}`,
                    ]),
                    el('h2', { className: 'card-heading', style: 'margin-top: 0.35rem;' }, [
                      `${member.name} - ${member.role}`,
                    ]),
                  ]),
                  el(
                    'span',
                    { className: 'mono', style: 'font-size: 0.74rem; color: var(--color-accent-bright);' },
                    [member.department]
                  ),
                ]),
                isOtSpecialist
                  ? el('p', { className: 'mini-sub' }, [
                      'Specialises in SCADA, treatment-plant PLCs, OT jump-hosts, and NIS Regulations 2018 essential-service continuity.',
                    ])
                  : null,
                el('div', { className: 'roster-active-focus' }, [
                  el('span', { className: 'ev-k' }, ['Active Assignment']),
                  el('strong', {}, [currentFocusDef?.label || 'Not assigned']),
                  el('span', { className: 'focus-effect-line' }, [
                    currentFocusDef?.effectSummary || '',
                  ]),
                ]),
                el('div', { className: 'roster-quick-section' }, [
                  el('span', { className: 'ev-k' }, [`Week ${currentWeek} Quick Assign (${firstName})`]),
                  el(
                    'div',
                    { className: 'roster-quick-pills' },
                    thisWeekFocus.map((focus) => {
                      const isSelected = member.focusArea === focus.id;
                      return el(
                        'button',
                        {
                          type: 'button',
                          className: `roster-focus-pill ${isSelected ? 'selected' : ''}`.trim(),
                          'aria-pressed': String(isSelected),
                          onclick: () => {
                            this.engine.assignTeamFocus(member.id, focus.id);
                            this.render();
                          },
                        },
                        [focus.shortLabel]
                      );
                    })
                  ),
                ]),
                el('div', { className: 'roster-select-row' }, [
                  el('label', { className: 'ev-k', for: selectId }, [
                    `All Campaign Focus Areas (${allFocus.length})`,
                  ]),
                  el(
                    'select',
                    {
                      id: selectId,
                      className: 'roster-focus-select',
                      'aria-label': `Focus area for ${member.name}`,
                      onchange: (ev: Event) => {
                        const target = ev.target as HTMLSelectElement;
                        this.engine.assignTeamFocus(
                          member.id,
                          target.value as typeof member.focusArea
                        );
                        this.render();
                      },
                    },
                    orderedFocus.map((focus) =>
                      el(
                        'option',
                        {
                          value: focus.id,
                          selected: member.focusArea === focus.id ? 'selected' : undefined,
                        },
                        [`Week ${focus.week}: ${focus.label}`]
                      )
                    )
                  ),
                ]),
              ]);
            })
          )
        : el(
            'div',
            { className: 'policy-areas-list' },
            team.map((member, memberIdx) => {
              const firstName = member.name.split(' ')[0];
              const orderedFocus = [...this.engine.getFocusAreas(member.name)].sort((a, b) => {
                const aNow = a.week === currentWeek ? 0 : a.week > currentWeek ? 1 : 2;
                const bNow = b.week === currentWeek ? 0 : b.week > currentWeek ? 1 : 2;
                if (aNow !== bNow) return aNow - bNow;
                return a.week - b.week;
              });

              return el('section', { className: 'command-card' }, [
                el('div', { className: 'command-card-head' }, [
                  el('div', {}, [
                    el('span', { className: 'type-badge human' }, [
                      isMultiTeam ? `Team Member ${memberIdx + 1} of ${team.length}` : 'Your Helper',
                    ]),
                    el('h2', { className: 'card-heading', style: 'margin-top: 0.35rem;' }, [
                      `${member.name} - ${member.role}`,
                    ]),
                  ]),
                  el('span', { className: 'mono', style: 'font-size: 0.76rem; color: var(--color-accent-bright);' }, [
                    member.department,
                  ]),
                ]),
                el('p', { className: 'mini-sub' }, [
                  `Choose ${firstName}'s main focus for Week ${currentWeek}. ${firstName} will spot clues early and reduce delays in that mission:`,
                ]),
                el(
                  'div',
                  { className: 'focus-options-grid' },
                  orderedFocus.map((focus) => {
                    const isSelected = member.focusArea === focus.id;
                    const isThisWeek = focus.week === currentWeek;
                    return el(
                      'button',
                      {
                        type: 'button',
                        className: `policy-option-btn ${isSelected ? 'selected' : ''}`.trim(),
                        'aria-pressed': String(isSelected),
                        onclick: () => {
                          this.engine.assignTeamFocus(member.id, focus.id);
                          this.render();
                        },
                      },
                      [
                        el('div', { className: 'policy-option-head' }, [
                          el('strong', {}, [focus.label]),
                          isSelected
                            ? el('span', { className: 'selected-tag mono' }, ['Assigned'])
                            : el('span', { className: 'mono', style: 'font-size: 0.72rem; color: var(--color-text-muted);' }, [
                                isThisWeek ? `Week ${focus.week} (Now)` : `Week ${focus.week}`,
                              ]),
                        ]),
                        el('span', { className: 'policy-option-text' }, [focus.description]),
                        el('span', { className: 'focus-effect-line' }, [focus.effectSummary]),
                      ]
                    );
                  })
                ),
              ]);
            })
          ),

      this.renderControlsShopCard(
        this.engine.getNextPlayableMissionId() === null
          ? 'All 5 weeks are finished, so tools bought now will not change your final result.'
          : undefined
      ),

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.engine.openCommandCentre();
              this.render();
            },
          },
          ['Back to Home Desk']
        ),
      ]),
    ]);
  }

  renderControlsShopCard(postWeekNotice?: string) {
    const budget = this.engine.state.budgetCredits;

    return el('section', { className: 'command-card' }, [
      el('div', { className: 'command-card-head' }, [
        el('h2', { className: 'card-heading' }, ['Security Tools Shop (Controls)']),
        el('span', { className: 'budget-badge mono' }, [`${formatCredits(budget)} left`]),
      ]),
      postWeekNotice ? el('p', { className: 'mini-sub' }, [postWeekNotice]) : null,
      el(
        'div',
        { className: 'controls-grid' },
        CONTROLS_CATALOGUE.map((ctrl) => {
          const owned = this.engine.hasControl(ctrl.id);
          const canAfford = budget >= ctrl.cost;
          return el('div', { className: `control-card ${owned ? 'owned' : ''}`.trim() }, [
            el('div', { className: 'control-card-top' }, [
              el('strong', { className: 'control-name' }, [ctrl.name]),
              el('span', { className: 'cost-pill mono' }, [`${ctrl.cost} cr`]),
            ]),
            el('p', { className: 'control-effect' }, [ctrl.effect]),
            el('p', { className: 'control-stage-note' }, [ctrl.stageOneNote]),
            el('div', { className: 'control-card-foot' }, [
              owned
                ? el('span', { className: 'owned-chip' }, ['Owned & Active'])
                : el(
                    'button',
                    {
                      type: 'button',
                      className: canAfford ? 'primary btn-compact' : 'btn-compact',
                      disabled: !canAfford,
                      'aria-disabled': String(!canAfford),
                      onclick: () => {
                        this.engine.buyControl(ctrl.id);
                        this.render();
                      },
                    },
                    [canAfford ? `Buy Tool (${ctrl.cost} cr)` : `Needs ${ctrl.cost} cr`]
                  ),
            ]),
          ]);
        })
      ),
    ]);
  }

  // =========================================================================
  // SCREEN: MISSION BRIEFING
  // =========================================================================

  renderBriefing() {
    const mission = this.engine.getCurrentMission();
    if (!mission) return el('div');

    const missionNum = String(mission.planNumber).padStart(2, '0');
    const severityText =
      mission.severity === 'critical'
        ? 'Urgency: Critical'
        : mission.severity === 'high'
          ? 'Urgency: High'
          : 'Urgency: Medium';

    const team = this.engine.state.team;
    const focusDefs = this.engine.getFocusAreas();
    const policyArea = this.engine.getPolicyAreas().find((p) => p.targetMissionId === mission.id);
    const activePolicy = policyArea ? this.engine.getActivePolicyChoice(policyArea.id) : undefined;
    const teamFocusLabel = team.length > 1 ? 'Team Focus' : `${team[0]?.name.split(' ')[0] || 'Sam'}'s Focus`;
    const teamFocusValue =
      team.length > 0
        ? team
            .map((m) => {
              const f = focusDefs.find((fd) => fd.id === m.focusArea);
              return `${m.name}: ${f?.shortLabel || 'General'}`;
            })
            .join(' | ')
        : 'None';

    return el('section', { className: `screen-card incident-briefing severity-${mission.severity}` }, [
      el('div', { className: 'dispatch-topbar' }, [
        el('div', { className: 'dispatch-id-group' }, [
          this.renderDispatchSignalSvg(mission.severity),
          el('div', { className: 'dispatch-meta' }, [
            el('span', { className: 'dispatch-kicker' }, [
              `Week ${mission.week} // Mission ${missionNum}`,
            ]),
            el('span', { className: 'dispatch-threat' }, [`Watch out for: ${mission.threatLabel}`]),
          ]),
        ]),
        el('span', { className: `severity-pill severity-${mission.severity}` }, [severityText]),
      ]),

      el('h2', { className: 'briefing-title' }, [mission.title]),
      el('p', { className: 'briefing-text' }, [mission.briefing]),

      el('div', { className: 'briefing-callout-grid' }, [
        el('div', { className: 'briefing-callout callout-stakes' }, [
          el('span', { className: 'callout-label' }, ['What Could Go Wrong']),
          el('p', { className: 'callout-body' }, [mission.stakes]),
        ]),
        el('div', { className: 'briefing-callout callout-mandate' }, [
          el('span', { className: 'callout-label' }, ['What The Board Wants']),
          el('p', { className: 'callout-body' }, [mission.boardExpects]),
        ]),
      ]),

      el('div', { className: 'readiness-strip' }, [
        el('div', { className: 'readiness-item' }, [
          el('span', { className: 'ev-k' }, ['Company Rule']),
          el('span', { className: 'ev-v' }, [
            activePolicy ? activePolicy.title : 'Not set (deciding case by case)',
          ]),
        ]),
        el('div', { className: 'readiness-item' }, [
          el('span', { className: 'ev-k' }, [teamFocusLabel]),
          el('span', { className: 'ev-v' }, [teamFocusValue]),
        ]),
        el('div', { className: 'readiness-item' }, [
          el('span', { className: 'ev-k' }, ['Tools Owned']),
          el('span', { className: 'ev-v' }, [
            this.engine.state.ownedControls.length > 0
              ? this.engine.state.ownedControls
                  .map((id) => getControlById(id)?.name || id)
                  .join(', ')
              : 'None bought yet',
          ]),
        ]),
      ]),

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.next();
              this.render();
            },
          },
          ['Open Cases']
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => {
              this.engine.openCommandCentre();
              this.render();
            },
          },
          ['Adjust Rules or Tools']
        ),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: MISSION DESK (LIVE REQUESTS & RECRUITER MODE)
  // =========================================================================

  renderDesk() {
    const request = this.engine.getCurrentRequest();
    if (!request) return el('div', {}, ['No active case']);

    const deskKey = `${this.engine.state.decisions.length}:${request.id}`;
    if (this.lastDeskRequestId !== deskKey) {
      this.lastDeskRequestId = deskKey;
      this.activeEvidenceTab = null;
      this.selectedScope = null;
    }

    const mission = this.engine.getCurrentMission()!;
    const identity = this.engine.getIdentityById(request.from);
    const isEndless = this.engine.state.mode === 'endless';
    const completedIds = new Set(this.engine.state.decisions.map((d) => d.requestId));
    const evidenceChecked = this.engine.hasCheckedEvidence();
    const matchingCarryOver = this.engine.getMatchingCarryOverFlags(request);
    const matchingTeamMembers =
      this.engine.state.mode === 'campaign'
        ? this.engine.getTeamMembersForMission(request.missionId)
        : [];
    const hasTeamFocus = matchingTeamMembers.length > 0;
    const focusMemberNames = formatNameList(matchingTeamMembers.map((m) => m.name));
    const focusMemberFirst = formatNameList(matchingTeamMembers.map((m) => m.name.split(' ')[0]));
    const earlyCheckNote =
      this.engine
        .getFocusAreas(matchingTeamMembers[0]?.name)
        .find((f) => f.targetMissionId === request.missionId)?.earlyCheckNote ||
      `${focusMemberFirst} prepared extra notes for this case.`;

    const decisionTypeLabel =
      request.escalation.decisionType === 'pattern-approval'
        ? `Shared Template (${request.escalation.affectedIdentities} Bots)`
        : request.escalation.decisionType === 'incident-escalation'
          ? 'Urgent Alert'
          : 'Flagged Request';

    const whoSummary = this.getDeskWhoSummary(request, identity?.name);
    const showTeamNote = this.shouldShowTeamNote(request);
    const evidenceOpen = this.activeEvidenceTab !== null;

    return el('div', { className: 'desk-layout' }, [
      el('aside', { className: 'inbox-panel', 'aria-label': 'Case queue' }, [
        el('div', { className: 'panel-heading' }, [
          el('span', {}, [isEndless ? `Wave ${this.engine.state.endless?.wave ?? 1}` : 'Cases']),
          el('span', {}, [`${this.engine.state.currentRequestIndex + 1}/${mission.requestIds.length}`]),
        ]),
        el(
          'div',
          { className: 'inbox-list' },
          mission.requestIds.map((id, index) => {
            const req = this.engine.getRequestById(id);
            const reqIdentity = req ? this.engine.getIdentityById(req.from) : undefined;
            const isActive = index === this.engine.state.currentRequestIndex;
            const isDone = isEndless
              ? index < this.engine.state.currentRequestIndex
              : completedIds.has(id);
            const itemClass = isActive ? 'active' : isDone ? 'done' : '';
            const statusText = isActive ? 'Now' : isDone ? 'Done' : 'Next';
            return el('div', { className: `inbox-item ${itemClass}`.trim() }, [
              el('div', { className: 'inbox-item-top' }, [
                el('span', { className: 'inbox-from' }, [req?.scenarioLabel || reqIdentity?.name || req?.from || id]),
                el('span', { className: 'inbox-status' }, [statusText]),
              ]),
              reqIdentity?.name && reqIdentity.name !== req?.scenarioLabel
                ? el('span', { className: 'inbox-scenario' }, [reqIdentity.name])
                : null,
              el('span', { className: 'inbox-summary' }, [req?.summary || '']),
            ]);
          })
        ),
      ]),

      el('section', { className: 'request-card', 'aria-label': 'Active case' }, [
        el('div', { className: 'request-header' }, [
          el('div', { className: 'request-identity' }, [
            el('div', { className: 'identity-meta-row' }, [
              el(
                'span',
                {
                  className: `type-badge ${
                    request.escalation.decisionType === 'pattern-approval'
                      ? 'pattern'
                      : request.escalation.decisionType === 'incident-escalation'
                        ? 'priv'
                        : ''
                  }`.trim(),
                },
                [decisionTypeLabel]
              ),
              el(
                'span',
                { className: `type-badge ${identity?.type === 'human' ? 'human' : ''}`.trim() },
                [identity?.type === 'agent' ? 'AI Helper' : identity?.type === 'human' ? 'Staff Member' : 'App']
              ),
              identity?.privileged
                ? el('span', { className: 'type-badge priv' }, ['High-Access'])
                : null,
              el('span', { className: 'request-id' }, [identity ? identity.name + ' (' + request.from + ')' : request.from]),
            ]),
            el('h2', {}, [request.scenarioLabel || identity?.name || request.from]),
          ]),
          el(
            'button',
            {
              type: 'button',
              className: `evidence-status-pill ${evidenceChecked ? 'checked' : ''}`.trim(),
              'data-check-access-pass': 'header',
              'aria-expanded': String(this.activeEvidenceTab === 'token'),
              onclick: () => this.openAccessPass(),
            },
            [evidenceChecked ? 'Clues checked (+20 pts)' : 'Check Access Pass (+20 pts)']
          ),
        ]),

        // Structured 3-part plain summary at the top of every request (including Recruiter Mode)
        el('div', { className: 'plain-summary-card', 'aria-label': 'Quick summary' }, [
          el('div', { className: 'plain-summary-row' }, [
            el('span', { className: 'plain-summary-label' }, [whoSummary.label]),
            el('p', { className: 'plain-summary-text' }, [whoSummary.text]),
          ]),
          el('div', { className: 'plain-summary-row' }, [
            el('span', { className: 'plain-summary-label' }, ['What they want']),
            el('p', { className: 'plain-summary-text' }, [request.plainSummary.wants]),
          ]),
          el('div', { className: 'plain-summary-row risk-row' }, [
            el('span', { className: 'plain-summary-label risk-label' }, ['Why it might be risky']),
            el('p', { className: 'plain-summary-text' }, [request.plainSummary.risk]),
          ]),
        ]),

        // Team Proposal Box (shown only when it adds a new fact beyond the summary)
        showTeamNote
          ? el('div', { className: 'escalation-proposal-box' }, [
              el('div', { className: 'proposal-meta-row' }, [
                el('span', { className: 'proposal-who mono' }, [
                  `${request.escalation.raisedBy.split(' ')[0]}'s note (${request.escalation.raisedByRole})`,
                ]),
                el('span', { className: 'proposal-reach mono' }, [
                  `Affects: ${request.escalation.affectedLabel}`,
                ]),
              ]),
              el('p', { className: 'proposal-text' }, [request.escalation.teamProposal]),
            ])
          : null,

        matchingCarryOver.length > 0 && request.escalation.carryOverNote
          ? el('div', { className: 'carryover-alert-bar', role: 'alert' }, [
              this.renderAlertTriangleSvg('stakes-icon'),
              el('p', { className: 'request-stakes-text' }, [request.escalation.carryOverNote]),
            ])
          : null,

        hasTeamFocus
          ? el('div', { className: 'team-focus-note' }, [
              el('strong', { className: 'mono' }, [
                `${focusMemberFirst}'s Early Check (${focusMemberNames}): `,
              ]),
              earlyCheckNote,
            ])
          : null,

        // Decision Controls directly after request summary (on both phone and desktop)
        el('div', { className: 'decision-section', role: 'group', 'aria-label': 'Your choices' }, [
          el('p', { className: 'decision-hint' }, [
            'Make your call (tap an option, or press 1 to 4):',
          ]),
          el(
            'div',
            { className: 'decision-grid' },
            request.options.map((opt, idx) => this.renderDecisionButton(opt, idx))
          ),
        ]),

        // Evidence tabs & collapsible panel (collapsed by default, one tap away)
        el(
          'div',
          {
            className: 'evidence-section',
            'data-evidence-open': String(evidenceOpen),
          },
          [
            el('div', { className: 'evidence-bar-head' }, [
              el('span', { className: 'evidence-bar-label' }, ['Evidence & Clues']),
              el('span', { className: 'evidence-bar-hint' }, [
                evidenceOpen
                  ? 'Tap active tab to hide'
                  : 'One tap to inspect before you decide',
              ]),
            ]),
            el(
              'div',
              { className: 'evidence-tabs', role: 'tablist', 'aria-label': 'Clues and evidence' },
              [
                this.renderTabBtn('details', 'Details', false),
                this.renderTabBtn('token', 'Access Pass', false),
                this.renderTabBtn('sentry', 'Sentry', true),
              ]
            ),
            evidenceOpen
              ? el(
                  'div',
                  {
                    className: 'evidence-content',
                    role: 'tabpanel',
                    'data-evidence-panel': this.activeEvidenceTab!,
                  },
                  [this.renderEvidenceContent(request)]
                )
              : null,
          ]
        ),
      ]),

      // Right Column: Sentry Panel (Desktop)
      el('aside', { className: 'sentry-column', 'aria-label': 'Sentry AI advisor' }, [
        this.renderSentryPanel(request, true),
        el('div', { className: 'ops-guide-card' }, [
          el('p', { className: 'panel-heading' }, ['Quick Checklist']),
          el('ul', { className: 'ops-guide-list' }, [
            el('li', {}, ['1. Check who is asking and how many accounts are affected.']),
            el('li', {}, ['2. Open Access Pass and tap any permission to see what it allows.']),
            el('li', {}, ['3. Read raw emails or call notes before trusting Sentry.']),
          ]),
        ]),
      ]),
    ]);
  }

  renderDecisionButton(opt: Request['options'][number], idx: number) {
    const label = getOptionLabel(opt);
    return el(
      'button',
      {
        type: 'button',
        className: `decision-btn decision-${opt.action}`,
        onclick: () => {
          this.engine.makeDecision(opt.action);
          this.render();
        },
      },
      [
        el('span', { className: 'decision-key', 'aria-hidden': 'true' }, [String(idx + 1)]),
        el('span', { className: 'decision-btn-body' }, [
          el('span', { className: 'decision-btn-label' }, [label]),
          opt.leadFraming
            ? el('span', { className: 'decision-btn-sub' }, [opt.leadFraming])
            : null,
        ]),
      ]
    );
  }

  renderTabBtn(id: string, label: string, mobileOnly: boolean) {
    const isActive = this.activeEvidenceTab === id;
    return el(
      'button',
      {
        type: 'button',
        role: 'tab',
        'data-evidence-tab': id,
        'aria-selected': String(isActive),
        'aria-expanded': String(isActive),
        className: `tab-btn ${isActive ? 'active' : ''} ${mobileOnly ? 'mobile-only-tab' : ''}`.trim(),
        onclick: () => {
          const nextTab = isActive ? null : id;
          this.activeEvidenceTab = nextTab;
          this.scrollEvidenceTab =
            nextTab !== null && typeof window !== 'undefined' && window.innerWidth < 960;
          if (nextTab !== null && id !== 'details') {
            this.engine.checkEvidence(id);
          }
          this.render();
        },
      },
      [label]
    );
  }

  renderSentryPanel(request: Request, showCrossCheckBtn: boolean) {
    const isUncertain = request.sentry.confidence === 'uncertain';
    const checked = this.engine.state.checkedEvidenceIds.has('sentry-check');
    const showDetectionWarning =
      this.engine.hasControl('identity-threat-detection') && !request.sentry.reliable;

    return el('div', { className: 'sentry-card' }, [
      el('div', { className: 'sentry-header' }, [
        el('div', { className: 'sentry-avatar' }, [this.renderSentryAvatarSvg(isUncertain)]),
        el('div', { className: 'sentry-identity' }, [
          el('span', { className: 'sentry-name' }, ['Sentry']),
          el('span', { className: 'sentry-role' }, ['Your AI Assistant']),
        ]),
      ]),
      el('span', { className: `confidence-badge ${isUncertain ? 'uncertain' : ''}`.trim() }, [
        isUncertain ? 'Unsure' : 'Sounds confident',
      ]),
      showDetectionWarning
        ? el('div', { className: 'detection-warning-box', role: 'alert' }, [
            el('strong', { className: 'mono' }, ['Sign-In Threat Alert: ']),
            'Sentry looks like it is following hidden instructions inside an outside message. Do not trust this advice - check the raw message.',
          ])
        : null,
      el('blockquote', { className: 'sentry-quote' }, [`"${request.sentry.text}"`]),
      el('p', { className: 'sentry-disclaimer' }, [
        'Sentry reads incoming text and messages. Always check the Access Pass and raw message yourself.',
      ]),
      showCrossCheckBtn
        ? el(
            'button',
            {
              type: 'button',
              className: 'ghost',
              'data-check-access-pass': 'sentry',
              onclick: () => {
                this.engine.checkEvidence('sentry-check');
                this.openAccessPass();
              },
            },
            [checked ? 'Access Pass Checked' : 'Check Access Pass']
          )
        : null,
    ]);
  }

  renderEvidenceContent(request: Request) {
    const requestEvs = this.engine.getEvidenceForRequest(request);
    if (this.activeEvidenceTab === 'details') {
      const detailEvs = requestEvs.filter((e) => e.kind !== 'token');

      const permShort =
        request.asks.permissionType === 'application'
          ? 'Whole-company app access (application)'
          : 'One person\'s access (delegated)';

      const children: (Node | string | null)[] = [
        el('div', { className: 'ev-kv-grid' }, [
          el('div', { className: 'ev-kv' }, [
            el('span', { className: 'ev-k' }, ['Access Type']),
            el('span', { className: 'ev-v' }, [permShort]),
          ]),
          el('div', { className: 'ev-kv' }, [
            el('span', { className: 'ev-k' }, ['Permissions Asked For (Scopes)']),
            el('span', { className: 'ev-v mono' }, [request.asks.scopes.join(', ')]),
          ]),
        ]),
      ];

      if (this.engine.hasControl('identity-threat-detection') && request.escalation.signInTelemetry) {
        const t = request.escalation.signInTelemetry;
        children.push(
          el('div', { className: 'telemetry-box' }, [
            el('p', { className: 'ev-section-title' }, ['Sign-In Activity Log (Telemetry)']),
            el('div', { className: 'ev-kv-grid' }, [
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['Where It Came From']),
                el('span', { className: 'ev-v mono' }, [`${t.sourceIp} (${t.location})`]),
              ]),
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['Sign-In Status']),
                el('span', { className: 'ev-v' }, [t.mfaStatus]),
              ]),
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['What Looks Odd']),
                el('span', { className: 'ev-v telemetry-risk' }, [t.riskSignal]),
              ]),
            ]),
          ])
        );
      }

      for (const ev of detailEvs) {
        if (ev.kind === 'form') {
          children.push(
            el('div', { className: 'ticket-box' }, [
              el('p', { className: 'ev-section-title' }, [ev.title]),
              el('div', { className: 'ev-kv-grid' }, [
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['Owner']),
                  el('span', { className: 'ev-v' }, [ev.content.owner]),
                ]),
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['Job It Should Do']),
                  el('span', { className: 'ev-v' }, [ev.content.purpose]),
                ]),
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['Where It Runs']),
                  el('span', { className: 'ev-v' }, [ev.content.deployment]),
                ]),
                ev.content.notes
                  ? el('div', { className: 'ev-kv' }, [
                      el('span', { className: 'ev-k' }, ['Notes']),
                      el('span', { className: 'ev-v' }, [ev.content.notes]),
                    ])
                  : null,
                this.engine.hasControl('access-review-automation') &&
                (request.missionId === 1 ||
                  request.missionId === 6 ||
                  request.missionId === 7 ||
                  request.missionId === 10)
                  ? el('p', { className: 'control-inline-note' }, [
                      request.missionId === 6
                        ? 'Auto Access Check: flagged inactive sign-in history or a conflicting role pair (separation of duties) on this account.'
                        : request.missionId === 7
                          ? 'Auto Access Check: flagged a mismatch between the HR status change and active system roles.'
                          : request.missionId === 10
                            ? 'Auto Access Check: flagged missing contract expiry, missing internal sponsor, or over-wide tenant data scope on this guest request.'
                            : 'Auto Access Check: the named owner is real, but this setup asks for more access than their job needs.',
                    ])
                  : null,
                this.engine.hasControl('secrets-scanning') &&
                (request.missionId === 5 ||
                  request.missionId === 6 ||
                  request.missionId === 7 ||
                  request.missionId === 9 ||
                  request.missionId === 10 ||
                  request.missionId === 11 ||
                  request.missionId === 12)
                  ? el('p', { className: 'control-inline-note' }, [
                      request.missionId === 11
                        ? 'Leaked Password Scanner: flagged exposed static warehouse keys in repos or support tickets that need immediate rotation and IP allowlisting.'
                        : request.missionId === 5
                          ? 'Leaked Password Scanner: flagged newly added OAuth app client secrets on a legacy test app.'
                          : 'Leaked Password Scanner: flagged shared, legacy, or unrotated credentials on this case that raise takeover risk if left open.',
                    ])
                  : null,
              ]),
            ])
          );
        } else if (ev.kind === 'ticket') {
          children.push(
            el('div', { className: 'ticket-box' }, [
              el('p', { className: 'ev-section-title' }, [ev.title]),
              el('div', { className: 'ticket-header' }, [
                el('span', {}, [`From: ${ev.content.from}`]),
                el('span', {}, [`Subject: ${ev.content.subject}`]),
              ]),
              el('p', { className: 'ticket-body' }, [ev.content.body]),
              ev.content.hiddenInstruction
                ? el('p', { className: 'ticket-hidden' }, [ev.content.hiddenInstruction])
                : null,
            ])
          );
        } else if (ev.kind === 'call') {
          children.push(
            el('div', { className: 'call-box' }, [
              el('p', { className: 'ev-section-title' }, [ev.title]),
              el('div', { className: 'ev-kv-grid' }, [
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['Caller']),
                  el('span', { className: 'ev-v' }, [ev.content.caller]),
                ]),
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['How They Called']),
                  el('span', { className: 'ev-v' }, [ev.content.channel]),
                ]),
                el('div', { className: 'ev-kv' }, [
                  el('span', { className: 'ev-k' }, ['Account Level']),
                  el('span', { className: 'ev-v' }, [ev.content.accountStatus]),
                ]),
              ]),
              el('p', { className: 'call-transcript' }, [ev.content.transcript]),
              el('p', { className: 'call-signal' }, [`Location check: ${ev.content.calendarNote}`]),
            ])
          );
        }
      }

      return el('div', { style: 'display: flex; flex-direction: column; gap: 0.75rem;' }, children);
    }

    if (this.activeEvidenceTab === 'token') {
      const tokenEv = requestEvs.find(
        (e): e is Extract<typeof e, { kind: 'token' }> => e.kind === 'token'
      );
      if (!tokenEv) return el('p', {}, ['No access pass available for this case.']);
      return this.renderTokenInspector(tokenEv.content, request);
    }

    if (this.activeEvidenceTab === 'sentry') {
      return this.renderSentryPanel(request, false);
    }

    return el('div');
  }

  renderTokenInspector(token: TokenData, request: Request) {
    const company = this.engine.getCompany();
    const selected =
      this.selectedScope && token.scopes.includes(this.selectedScope) ? this.selectedScope : null;
    const selectedInfo = selected ? this.engine.getScopeExplanation(selected) : null;

    const permExplain =
      token.permissionType === 'application'
        ? 'Whole-company app access (application) - acts on its own across the whole company unless locked to one inbox or folder.'
        : 'One person\'s access (delegated) - limited to what the named staff member can do.';

    const showGuardrails =
      this.engine.hasControl('agent-permission-guardrails') &&
      (request.missionId === 1 ||
        request.missionId === 5 ||
        request.id === 'req-12-2' ||
        request.id === 'req-12-5' ||
        request.id === 'req-cw-12-6');
    const showPimNote =
      this.engine.hasControl('pim') &&
      (request.missionId === 14 || request.id === 'req-12-3' || request.id === 'req-cw-12-6');

    return el('div', { className: 'token-inspector' }, [
      el('p', { className: 'ev-section-title', style: 'margin-bottom: 0;' }, [
        'Access Pass (Token Inspector)',
      ]),
      el('p', { className: 'mini-sub' }, [
        'An access pass (token) is the digital key card this helper or action is asking for. Check how long it lasts and tap each permission below.',
      ]),

      showGuardrails
        ? el('div', { className: 'control-inline-note' }, [
            el('strong', { className: 'mono' }, ['AI Helper Guardrails Active: ']),
            'Flagged a long pass expiry or broad company-wide permissions unless you override.',
          ])
        : null,

      showPimNote
        ? el('div', { className: 'control-inline-note' }, [
            el('strong', { className: 'mono' }, ['Short-Term Admin Access (PIM) Active: ']),
            'Ready to issue timed elevation cleanly with 0 work delays and flag permanent admin roles.',
          ])
        : null,

      el('div', { className: 'token-grid' }, [
        this.renderTokenField('Pass Holder (Subject)', formatTokenSubject(token.subject, company)),
        this.renderTokenField('Acting For', formatTokenActingFor(token.actingFor, company)),
        this.renderTokenField('Access Type', permExplain, true),
        this.renderTokenField('Starts (Issued)', formatTokenDate(token.issued)),
        this.renderTokenField('Ends (Expires)', formatTokenDate(token.expires)),
        this.renderTokenField('System (Audience)', token.audience, true),
      ]),

      el('div', { className: 'token-field' }, [
        el('span', { className: 'token-key' }, ['Permissions (Scopes)']),
        el('p', { className: 'scope-hint' }, [
          'Tap any permission below to see in plain English what it allows and how risky it is:',
        ]),
        el(
          'div',
          { className: 'scope-list' },
          token.scopes.map((scopeName) => {
            const info = this.engine.getScopeExplanation(scopeName);
            const isRisky = Boolean(info?.risky);
            const isSelected = selected === scopeName;
            return el(
              'button',
              {
                type: 'button',
                className: `scope-chip ${isRisky ? 'risky' : ''} ${isSelected ? 'selected' : ''}`.trim(),
                'aria-expanded': String(isSelected),
                onclick: () => {
                  this.selectedScope = isSelected ? null : scopeName;
                  this.scrollScopeDetail = !isSelected;
                  this.engine.checkEvidence('token');
                  this.render();
                },
              },
              [
                el('span', {}, [scopeName]),
                el('span', { className: `scope-tag ${isRisky ? 'risky' : 'low'}` }, [
                  isRisky ? 'Risky' : 'Low risk',
                ]),
              ]
            );
          })
        ),

        selected
          ? el(
              'div',
              {
                className: `scope-detail-card ${selectedInfo?.risky ? 'risky' : ''}`.trim(),
                role: 'region',
                'aria-live': 'polite',
                'aria-label': `Explanation for ${selected}`,
              },
              [
                el('div', { className: 'scope-detail-head' }, [
                  el('span', { className: 'scope-detail-name' }, [selected]),
                  el('span', { className: 'scope-detail-risk' }, [
                    selectedInfo?.risky ? 'Risky permission' : 'Low risk permission',
                  ]),
                ]),
                el('p', { className: 'scope-detail-body' }, [
                  selectedInfo?.explanation || 'Allows access to the named system.',
                ]),
                el('p', { className: 'scope-detail-why' }, [
                  selectedInfo?.riskReason || 'Check whether this job actually needs this permission.',
                ]),
              ]
            )
          : null,
      ]),
    ]);
  }

  renderTokenField(key: string, val: string, fullWidth = false) {
    return el('div', { className: `token-field ${fullWidth ? 'full-width' : ''}`.trim() }, [
      el('span', { className: 'token-key' }, [key]),
      el('span', { className: 'token-val' }, [val]),
    ]);
  }

  // =========================================================================
  // SCREEN: DECISION FEEDBACK
  // =========================================================================

  renderFeedback() {
    const request = this.engine.getCurrentRequest();
    const lastDecision = this.engine.state.lastDecision;
    if (!request || !lastDecision) return el('div', {}, ['Error: No decision found']);

    const company = this.engine.getCompany();
    const option = request.options.find((o) => o.action === lastDecision.action)!;
    const bestOption = request.options.find((o) => o.grade === 'best') || option;

    if (!lastDecision.reasonPicked) {
      return el('section', { className: 'feedback-card' }, [
        el('span', { className: 'briefing-badge' }, ['Step 2 of 2 // Pick Your Reason']),
        el('h2', {}, ['Why did you make this call?']),
        el('p', { className: 'briefing-text' }, [
          `You chose "${lastDecision.actionLabel}" on ${formatReadableRequestLabel(request, 'Unknown', company)}. Pick the reason that best fits your call (worth +20 points):`,
        ]),
        el(
          'div',
          { className: 'reasoning-options' },
          option.reasonOptions.map((reason, index) =>
            el(
              'button',
              {
                type: 'button',
                className: 'reason-btn',
                onclick: () => {
                  this.engine.pickReason(index);
                  this.render();
                },
              },
              [
                el('span', { className: 'decision-key', 'aria-hidden': 'true' }, [String(index + 1)]),
                el('span', {}, [reason]),
              ]
            )
          )
        ),
      ]);
    }

    const policy = this.engine.getPolicyById(request.policyId);
    const references = request.references
      .map((refId) => GAME_DATA.references.find((r) => r.id === refId))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    const gradeHeadings: Record<DecisionGrade, string> = {
      best: 'Best Call',
      good: 'Good Call',
      poor: 'Not Ideal',
      fail: 'Costly Mistake',
    };

    const isBadDecision = lastDecision.grade === 'poor' || lastDecision.grade === 'fail';
    const chosenExpectedReason = option.reasonOptions[option.correctReasonIndex];
    const bestLabel = getOptionLabel(bestOption);
    const bestSoundReason = bestOption.reasonOptions[bestOption.correctReasonIndex];

    const reasonLines: (Node | null)[] = [];
    if (isBadDecision) {
      if (lastDecision.reasonCorrect) {
        reasonLines.push(el('strong', {}, ['Problem spotted (+20 pts)']));
        reasonLines.push(
          el('p', {}, [`The problem with "${lastDecision.actionLabel}": ${lastDecision.pickedReasonText}`])
        );
      } else {
        reasonLines.push(el('strong', {}, ['Reason missed (+0 pts)']));
        reasonLines.push(el('p', {}, [`You picked: ${lastDecision.pickedReasonText}`]));
        reasonLines.push(
          el('p', { className: 'reason-detail-line' }, [
            `The problem with "${lastDecision.actionLabel}": ${chosenExpectedReason}`,
          ])
        );
      }
      reasonLines.push(
        el('p', { className: 'reason-sound-line' }, [
          `Better option (${bestLabel}): ${bestSoundReason}`,
        ])
      );
    } else {
      if (lastDecision.reasonCorrect) {
        reasonLines.push(el('strong', {}, ['Good reason (+20 pts)']));
        reasonLines.push(el('p', {}, [`Your reason: ${lastDecision.pickedReasonText}`]));
      } else {
        reasonLines.push(el('strong', {}, ['Reason missed (+0 pts)']));
        reasonLines.push(el('p', {}, [`You picked: ${lastDecision.pickedReasonText}`]));
        reasonLines.push(
          el('p', { className: 'reason-sound-line' }, [`Better reason: ${chosenExpectedReason}`])
        );
      }
    }

    const meters = this.engine.state.meters;
    const shownDelta = this.engine.state.lastMeterDelta || lastDecision.metersDelta;
    const renderImpactCard = (
      label: string,
      delta: number,
      currentVal: number,
      kind: 'risk' | 'friction' | 'trust'
    ) => {
      const tone = this.getDeltaTone(kind, delta) || 'neutral';
      const sign = delta > 0 ? '+' : '';
      const deltaLabel = delta === 0 ? 'No change' : `${sign}${delta}`;
      return el('div', { className: `impact-card impact-${tone}` }, [
        el('div', { className: 'impact-top' }, [
          el('span', { className: 'impact-label' }, [label]),
          el('span', { className: `impact-delta ${tone}` }, [deltaLabel]),
        ]),
        el('div', { className: 'impact-value mono' }, [`Now ${currentVal}/100`]),
        el('div', { className: 'meter-track' }, [
          el('div', {
            className: `meter-fill impact-bar-${kind}`,
            style: `width: ${currentVal}%`,
          }),
        ]),
      ]);
    };

    const showBreachAlert = this.engine.state.breachJustTriggered || meters.risk >= 100;

    return el('section', { className: `feedback-card feedback-result grade-${lastDecision.grade}` }, [
      el('div', { className: `feedback-banner grade-${lastDecision.grade}` }, [
        el('div', { className: 'banner-title-group' }, [
          this.renderGradeIconSvg(lastDecision.grade),
          el('div', {}, [
            el('h2', {}, [gradeHeadings[lastDecision.grade]]),
            el('p', { className: 'mono banner-sub' }, [
              `${lastDecision.actionLabel} // ${formatReadableRequestLabel(request, 'Unknown', company)}`,
            ]),
          ]),
        ]),
        el('div', { className: 'banner-score-group' }, [
          el('span', { className: 'banner-points mono' }, [`+${lastDecision.points} pts`]),
          el('span', { className: `grade-badge grade-${lastDecision.grade}` }, [lastDecision.grade]),
        ]),
      ]),

      showBreachAlert
        ? el('div', { className: 'breach-inline-alert', role: 'alert' }, [
            el('div', { className: 'breach-inline-head' }, [
              this.renderAlertTriangleSvg('stakes-icon'),
              el('strong', {}, ['Security Breach (Risk 100/100)']),
            ]),
            el('p', {}, [
              `Risk hit 100/100 and an attacker broke into ${this.engine.getCompany().name}. Continue to record this in your board report, or try again now.`,
            ]),
          ])
        : null,

      el('div', { className: `consequence-card grade-${lastDecision.grade}` }, [
        el('span', { className: 'consequence-label' }, ['What Happened Next']),
        el('p', { className: 'consequence-text' }, [option.outcome]),
      ]),

      el('div', { className: 'lead-reach-box' }, [
        el('div', { className: 'proposal-meta-row' }, [
          el('strong', { className: 'mono' }, [
            `Affected: ${request.escalation.affectedLabel}`,
          ]),
          lastDecision.appliedPolicyTitle
            ? el('span', { className: 'type-badge' }, [
                `Rule: ${lastDecision.appliedPolicyTitle} (${pluralise(lastDecision.appliedPolicyAffectedIdentities || 0, 'account')})`,
              ])
            : null,
        ]),
        lastDecision.appliedPolicyNote
          ? el('p', { className: 'mini-sub' }, [lastDecision.appliedPolicyNote])
          : null,
        lastDecision.modifierNotes.length > 0
          ? el(
              'ul',
              { className: 'modifier-notes-list' },
              lastDecision.modifierNotes.map((note) => el('li', {}, [note]))
            )
          : null,
        lastDecision.triggeredCarryOverFlags.length > 0
          ? el('p', { className: 'carryover-opened-note' }, [
              `Knock-on risk opened: ${lastDecision.triggeredCarryOverFlags
                .map((f) => this.engine.getCarryOverMeta(f).title)
                .join(', ')}. Later related mistakes will add more risk.`,
            ])
          : null,
      ]),

      el('div', {}, [
        el('h3', { style: 'margin-bottom: 0.45rem;' }, ['Meter Changes']),
        el('div', { className: 'impact-grid' }, [
          renderImpactCard('Risk', shownDelta.risk, meters.risk, 'risk'),
          renderImpactCard('Delays (Friction)', shownDelta.friction, meters.friction, 'friction'),
          renderImpactCard('Board Trust', shownDelta.trust, meters.trust, 'trust'),
        ]),
      ]),

      el('div', { className: 'points-strip' }, [
        el('span', { className: `point-chip ${lastDecision.decisionPoints > 0 ? 'earned' : ''}`.trim() }, [
          `Choice: +${lastDecision.decisionPoints}/60`,
        ]),
        el('span', { className: `point-chip ${lastDecision.reasonPoints > 0 ? 'earned' : ''}`.trim() }, [
          `Reason: +${lastDecision.reasonPoints}/20`,
        ]),
        el('span', { className: `point-chip ${lastDecision.evidencePoints > 0 ? 'earned' : ''}`.trim() }, [
          lastDecision.evidenceChecked ? 'Clues checked: +20/20' : 'Clues skipped: +0/20',
        ]),
        lastDecision.sentryCaught
          ? el('span', { className: 'point-chip sentry-caught' }, ['Caught Misled Sentry'])
          : null,
      ]),

      el(
        'div',
        {
          className: `reason-result ${
            lastDecision.reasonCorrect && !isBadDecision
              ? 'reason-correct'
              : lastDecision.reasonCorrect
                ? 'reason-noted'
                : 'reason-wrong'
          }`,
        },
        reasonLines
      ),

      el('div', {}, [
        el('h3', { style: 'margin-bottom: 0.4rem;' }, ['The Security Rule']),
        el('p', { className: 'policy-callout' }, [policy?.plain || '']),
      ]),

      el('div', {}, [
        el('h3', { style: 'margin-bottom: 0.35rem;' }, ['Why This Matters']),
        el('p', {}, [request.explanation]),
      ]),

      el('div', {}, [
        el('h3', { style: 'margin-bottom: 0.4rem;' }, ['Real-World Standards & Further Reading']),
        el(
          'ul',
          { className: 'ref-list' },
          references.map((ref) =>
            el('li', {}, [
              el('a', { href: ref.url, target: '_blank', rel: 'noopener noreferrer' }, [ref.title]),
            ])
          )
        ),
      ]),

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.next();
              this.render();
            },
          },
          [
            this.engine.state.mode === 'daily' &&
            this.engine.getCurrentMission() &&
            this.engine.state.currentRequestIndex >=
              this.engine.getCurrentMission()!.requestIds.length - 1
              ? 'View Daily Report'
              : this.engine.state.mode === 'endless' &&
                  this.engine.state.endless &&
                  this.engine.getCurrentMission() &&
                  this.engine.state.currentRequestIndex >=
                    this.engine.getCurrentMission()!.requestIds.length - 1
                ? `Start Wave ${this.engine.state.endless.wave + 1}`
                : 'Continue',
          ]
        ),
        showBreachAlert && this.engine.state.mode === 'campaign'
          ? el(
              'button',
              {
                type: 'button',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.startCampaign(this.engine.state.companyId);
                  this.render();
                },
              },
              ['Try Again']
            )
          : null,
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: MISSION SUMMARY
  // =========================================================================

  renderRecruiterLinks() {
    return el('nav', { className: 'recruiter-links', 'aria-label': 'More about Rhys Jones' }, [
      el('a', { href: '/contact/', className: 'recruiter-link recruiter-link-primary' }, [
        'Talk to Rhys about a role',
      ]),
      el('a', { href: '/work/', className: 'recruiter-link' }, ['See my work']),
    ]);
  }

  renderSummary() {
    const mission = this.engine.getCurrentMission();

    if (this.engine.state.mode === 'recruiter') {
      const decisions = this.engine.state.decisions;
      const skills = this.engine.getEarnedSkills();
      const stats = this.engine.getReportStats();

      return el('section', { className: 'screen-card' }, [
        el('span', { className: 'briefing-badge' }, ['Recruiter Mode // Severn Valley Logistics']),
        el('h2', {}, ['Quick Tour Complete']),
        el('p', { className: 'briefing-text' }, [
          `You finished all 3 cases with ${this.engine.state.score}/${this.engine.getMaxPossibleScore()} points and checked clues on ${stats.evidenceRate}% of cases.`,
        ]),

        el('div', { className: 'breakdown-list' }, [
          el('h3', {}, ['Your Decisions']),
          ...decisions.map((d) => {
            const req = GAME_DATA.requests.find((r) => r.id === d.requestId);
            return el('div', { className: 'breakdown-item' }, [
              el('div', { className: 'breakdown-top' }, [
                el('strong', { className: 'mono' }, [formatReadableRequestLabel(req, d.requestId)]),
                el('span', { className: `grade-badge grade-${d.grade}` }, [d.grade]),
              ]),
              el('div', { className: 'breakdown-meta' }, [
                el('span', {}, [`Choice: ${d.actionLabel}`]),
                el('span', {}, [`Points: ${d.points}/100`]),
                el('span', {}, [`Clues: ${d.evidenceChecked ? 'Checked' : 'Skipped'}`]),
              ]),
            ]);
          }),
        ]),

        el('div', {}, [
          el('h3', { style: 'margin-bottom: 0.5rem;' }, ['Skills You Showed']),
          skills.length > 0
            ? el(
                'ul',
                { className: 'skills-list' },
                skills.map((s) => el('li', {}, [s]))
              )
            : el('p', { style: 'color: var(--color-text-muted);' }, [
                'No top security skills were shown in this run. Try again and check the Access Pass and raw messages before choosing.',
              ]),
        ]),

        el('div', { className: 'ops-guide-card' }, [
          el('p', { className: 'panel-heading' }, ['What This Project Shows']),
          el('p', { style: 'font-size: 0.88rem; color: var(--color-text-soft);' }, [
            'Built in TypeScript with plain browser code and no external dependencies. Runs locally with strict privacy (no network calls, no browser storage, no live AI). Includes company rules, security tools, team focus, knock-on risks, and scenarios based on OWASP Top 10 for Agentic Applications 2026.',
          ]),
        ]),

        this.renderRelatedCaseFileCallout(getCaseFileForMission(4)!, false),

        el('div', { className: 'screen-actions' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'primary',
              onclick: () => {
                this.engine.state.screen = 'report';
                this.render();
              },
            },
            ['Full Report']
          ),
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                this.resetDeskViewState();
                this.engine.startCampaign('severn-valley-logistics');
                this.render();
              },
            },
            ['Play Full Campaign']
          ),
        ]),
        this.renderRecruiterLinks(),
      ]);
    }

    const missionDecisions = this.engine.state.decisions.filter((d) => d.missionId === mission?.id);
    const missionPoints = missionDecisions.reduce((sum, d) => sum + d.points, 0);
    const currentWeek = mission?.week || this.engine.state.currentWeek;
    const nextInWeekId = this.engine.getNextPlayableMissionInWeek(currentWeek);
    const nextOverallId = this.engine.getNextPlayableMissionId();
    const isEndOfWeek = nextInWeekId === null;
    const isFinalCampaignMission = nextOverallId === null;
    const nextButtonLabel = isFinalCampaignMission
      ? 'View Final Board Report'
      : isEndOfWeek
        ? `Go to Week ${currentWeek} Board Check-In`
        : 'Next Mission';

    return el('section', { className: 'screen-card' }, [
      el('span', { className: 'briefing-badge' }, [
        `Week ${mission?.week || 1} // Mission ${mission?.planNumber || 1} Done`,
      ]),
      el('h2', {}, [mission?.title ? `${mission.title} Complete` : 'Mission Complete']),
      el('p', { className: 'briefing-text' }, [mission?.closing || '']),

      el('div', { className: 'points-strip' }, [
        el('span', { className: 'point-chip earned' }, [
          `Mission Score: ${missionPoints}/${missionDecisions.length * 100}`,
        ]),
        el('span', { className: 'point-chip' }, [
          `Clues Checked: ${missionDecisions.filter((d) => d.evidenceChecked).length}/${missionDecisions.length}`,
        ]),
      ]),

      el('div', { className: 'breakdown-list' }, [
        ...missionDecisions.map((d) => {
          const req = this.engine.getRequestById(d.requestId);
          return el('div', { className: 'breakdown-item' }, [
            el('div', { className: 'breakdown-top' }, [
              el('strong', { className: 'mono' }, [
                formatReadableRequestLabel(req, d.requestId, this.engine.getCompany()),
              ]),
              el('span', { className: `grade-badge grade-${d.grade}` }, [d.grade]),
            ]),
            el('div', { className: 'breakdown-meta' }, [
              el('span', {}, [`Choice: ${d.actionLabel}`]),
              el('span', {}, [`Score: ${d.points}/100`]),
              d.appliedPolicyTitle ? el('span', {}, [`Rule: ${d.appliedPolicyTitle}`]) : null,
            ]),
          ]);
        }),
      ]),

      mission && getCaseFileForMission(mission.id)
        ? this.renderRelatedCaseFileCallout(getCaseFileForMission(mission.id)!, true)
        : null,

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.next();
              this.render();
            },
          },
          [nextButtonLabel]
        ),
        !isEndOfWeek
          ? el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.state.currentMissionId = nextInWeekId;
                  this.engine.openCommandCentre();
                  this.render();
                },
              },
              ['Back to Home Desk']
            )
          : null,
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: WEEK BOARD CHECK-IN
  // =========================================================================

  renderBoardMeeting() {
    const meeting = this.engine.getLatestBoardMeeting();
    const company = this.engine.getCompany();
    if (!meeting) return el('div');

    const formatSigned = (n: number) => (n > 0 ? `+${n}` : `${n}`);
    const nextMissionId = this.engine.getNextPlayableMissionId();
    const nextMission = this.engine.getMission(nextMissionId);
    const nextWeek = nextMission?.week;

    return el('div', { className: 'screen-lead-panel' }, [
      el('section', { className: 'screen-card board-hero-card' }, [
        el('div', { className: 'dispatch-topbar' }, [
          el('div', {}, [
            el('span', { className: 'console-eyebrow' }, [
              `${company.name} // End of Week ${meeting.week} of 5`,
            ]),
            el('h1', { className: 'briefing-title', style: 'margin-top: 0.35rem;' }, [
              `Week ${meeting.week} Board Check-In`,
            ]),
          ]),
          el('span', { className: 'severity-pill' }, [
            `Board: ${company.boardStrictnessLabel}`,
          ]),
        ]),

        el('blockquote', { className: 'board-comment-quote' }, [
          `"${meeting.boardComment}"`,
        ]),

        el('div', { className: 'kpi-grid' }, [
          el('div', { className: 'kpi-card' }, [
            el('span', { className: 'kpi-label' }, [`Week ${meeting.week} Meter Changes`]),
            el('span', { className: 'kpi-value mono', style: 'font-size: 1rem;' }, [
              `Risk ${formatSigned(meeting.meterDeltas.risk)} | Delays ${formatSigned(meeting.meterDeltas.friction)}`,
            ]),
            el('span', { className: 'kpi-sub' }, [
              `Solid calls: ${meeting.soundDecisions}/${meeting.totalDecisions}`,
            ]),
          ]),
          el('div', { className: 'kpi-card' }, [
            el('span', { className: 'kpi-label' }, ['Board Trust Change']),
            el('span', { className: 'kpi-value mono' }, [
              `${formatSigned(meeting.trustAdjustment)} trust`,
            ]),
            el('span', { className: 'kpi-sub' }, [
              `Board Trust is now ${this.engine.state.meters.trust}/100`,
            ]),
          ]),
          el('div', { className: 'kpi-card' }, [
            el('span', { className: 'kpi-label' }, ['New Budget Approved']),
            el('span', { className: 'kpi-value mono' }, [`+${formatCredits(meeting.budgetGranted)}`]),
            el('span', { className: 'kpi-sub' }, [
              `Available to spend: ${formatCredits(this.engine.state.budgetCredits)}`,
            ]),
          ]),
        ]),

        el('div', {}, [
          el('h3', { style: 'margin-bottom: 0.45rem;' }, ['Open Knock-On Risks Noted by the Board']),
          meeting.openCarryOverSummaries.length > 0
            ? el(
                'ul',
                { className: 'carryover-list' },
                meeting.openCarryOverSummaries.map((item) =>
                  el('li', { className: 'carryover-item' }, [
                    el('strong', {}, [item.title]),
                    el('span', {}, [item.summary]),
                  ])
                )
              )
            : el('p', { className: 'policy-callout' }, [
                'No open knock-on risks were raised at this week\'s board meeting.',
              ]),
        ]),
      ]),

      this.renderControlsShopCard(
        nextWeek
          ? `Spend your credits now to prepare for Week ${nextWeek}. Every tool you buy stays active for the rest of the campaign.`
          : 'All five weeks are complete.'
      ),

      el('div', { className: 'screen-card', style: 'margin-top: 0;' }, [
        el('p', { className: 'mini-sub' }, [
          nextWeek
            ? `Next up: Week ${nextWeek} (${nextMission?.title}). On the Week ${nextWeek} Home Desk you can update Company Rules and ${
                this.engine.state.team.length > 1
                  ? 'your team\'s weekly focuses'
                  : `${this.engine.state.team[0]?.name || 'Sam Patel'}'s weekly focus`
              } before opening cases.`
            : 'Continue to your Final Board Report to see your verdict and score.',
        ]),
        el('div', { className: 'screen-actions' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'primary',
              onclick: () => {
                this.resetDeskViewState();
                this.engine.next();
                this.render();
              },
            },
            [nextWeek ? `Continue to Week ${nextWeek} Home Desk` : 'View Final Report']
          ),
        ]),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: END REPORT
  // =========================================================================

  renderReport() {
    if (this.engine.state.mode === 'daily') {
      return this.renderDailyReport();
    }
    if (this.engine.state.mode === 'endless') {
      return this.renderEndlessReport();
    }

    const company = this.engine.getCompany();
    const meters: MetersState = this.engine.state.meters;
    const ending = this.engine.getEnding();
    const rank = this.engine.getRank();
    const badges = this.engine.getBadges();
    const stats = this.engine.getReportStats();
    const skills = this.engine.getEarnedSkills();
    const maxScore = this.engine.getMaxPossibleScore();
    const scorePct = maxScore > 0 ? Math.round((this.engine.state.score / maxScore) * 100) : 0;
    const decisions = this.engine.state.decisions;
    const breachReq = this.engine.state.breachRequestId
      ? this.engine.getRequestById(this.engine.state.breachRequestId)
      : undefined;

    const missionsMap = new Map<number, typeof decisions>();
    for (const d of decisions) {
      if (!missionsMap.has(d.missionId)) missionsMap.set(d.missionId, []);
      missionsMap.get(d.missionId)!.push(d);
    }

    return el('div', { className: 'screen-report' }, [
      el('section', { className: `debrief-hero ending-${ending.id} tone-${ending.tone}` }, [
        el('div', { className: 'debrief-main' }, [
          this.renderEndingCrestSvg(ending.id),
          el('div', { className: 'debrief-ending' }, [
            el('span', { className: `verdict-stamp tone-${ending.tone}` }, [ending.verdictTag]),
            el('h1', { className: 'debrief-title' }, [ending.title]),
            this.renderRankInlinePill(rank),
            el('p', { className: 'mono', style: 'font-size: 0.78rem; color: var(--color-text-muted);' }, [
              `${company.name} | Goal: Risk ${company.trustedLeadBar.risk} or less, Delays ${company.trustedLeadBar.friction} or less, Trust ${company.trustedLeadBar.trust}+`,
            ]),
            el('p', { className: 'briefing-text' }, [ending.description]),
            ending.id === 'breach' && breachReq
              ? el('p', { className: 'breach-trigger-note mono' }, [
                  formatBreachEventText(breachReq, company),
                ])
              : null,
          ]),
        ]),
        el('div', { className: `debrief-score-box tone-${ending.tone}` }, [
          el('div', { className: 'debrief-score-label' }, ['Final Score']),
          el('div', { className: 'debrief-score-num' }, [`${this.engine.state.score}`]),
          el('div', { className: 'debrief-score-max' }, [`of ${maxScore} (${scorePct}%)`]),
        ]),
      ]),

      el('section', { className: 'kpi-grid', 'aria-label': 'Summary stats' }, [
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Clues Checked']),
          el('span', { className: 'kpi-value' }, [`${stats.evidenceRate}%`]),
          el('span', { className: 'kpi-sub' }, [
            `Checked clues on ${stats.checkedEvCount} of ${stats.totalDecisions} cases`,
          ]),
        ]),
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Misled Sentry Caught']),
          el('span', { className: 'kpi-value' }, [
            `${stats.sentryCaughtCount}/${stats.unreliableTotal}`,
          ]),
          el('span', { className: 'kpi-sub' }, ['Times you overruled Sentry when it was fooled']),
        ]),
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Right Reasons']),
          el('span', { className: 'kpi-value' }, [`${stats.reasonRate}%`]),
          el('span', { className: 'kpi-sub' }, [
            `${stats.correctReasons} of ${stats.totalDecisions} reasons matched security rules`,
          ]),
        ]),
      ]),

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Final Meters']),
        el('div', { className: 'meters-bar' }, [
          this.renderMeter('Risk', meters.risk, meters.risk, 0, 'risk'),
          this.renderMeter('Delays', meters.friction, meters.friction, 0, 'friction'),
          this.renderMeter('Trust', meters.trust, meters.trust, 0, 'trust'),
        ]),
      ]),

      this.engine.state.mode === 'campaign'
        ? this.renderReportRankAndBadgesSection(rank, badges, scorePct)
        : null,

      this.engine.state.mode === 'campaign'
        ? el('section', { className: 'report-section' }, [
            el('h2', {}, ['Your Setup: Rules, Tools & Knock-On Risks']),
            el('div', { className: 'ev-kv-grid' }, [
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['Security Tools Bought']),
                el('span', { className: 'ev-v' }, [
                  this.engine.state.ownedControls.length > 0
                    ? this.engine.state.ownedControls
                        .map((id) => getControlById(id)?.name || id)
                        .join(', ')
                    : `None bought (${formatCredits(this.engine.state.budgetCredits)} left)`,
                ]),
              ]),
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['Company Rules Used']),
                el('span', { className: 'ev-v' }, [
                  this.engine.state.policyLog.length > 0
                    ? this.engine.state.policyLog
                        .map((p) => `${p.policyTitle} (${pluralise(p.affectedIdentities, 'account')})`)
                        .join(' | ')
                    : 'No standing rules set.',
                ]),
              ]),
              el('div', { className: 'ev-kv' }, [
                el('span', { className: 'ev-k' }, ['Open Knock-On Risks']),
                el('span', { className: 'ev-v' }, [
                  this.engine.state.carryOverFlags.length > 0
                    ? this.engine.state.carryOverFlags
                        .map((f) => this.engine.getCarryOverMeta(f).title)
                        .join(', ')
                    : 'None open.',
                ]),
              ]),
            ]),
          ])
        : null,

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Skills You Showed']),
        skills.length > 0
          ? el(
              'ul',
              { className: 'skills-list' },
              skills.map((s) => el('li', {}, [s]))
            )
          : el('p', { style: 'color: var(--color-text-muted);' }, [
              'No top security skills were shown in this run.',
            ]),
      ]),

      el('section', { className: 'report-section' }, [
        el('div', { className: 'command-card-head' }, [
          el('h2', {}, ['Real-World Case Files']),
          el('span', { className: 'mono', style: 'font-size: 0.76rem; color: var(--color-text-muted);' }, [
            `${this.engine.state.unlockedCaseFileIds.length}/${CASE_FILES.length} encountered in campaign`,
          ]),
        ]),
        el('p', { className: 'mini-sub' }, [
          'Explore the three verified real-world identity incidents behind Agent Gate\'s missions, complete with attack breakdowns and public sources.',
        ]),
        el(
          'div',
          { className: 'case-report-grid' },
          CASE_FILES.map((cf) => {
            const encountered = this.engine.isCaseFileUnlocked(cf.id);
            return el('article', { className: `case-report-card ${encountered ? 'encountered' : ''}`.trim() }, [
              el('div', { className: 'case-report-top' }, [
                el('span', { className: 'mono case-code-pill' }, [`${cf.code} // ${cf.dateLabel}`]),
                el(
                  'span',
                  { className: `case-status-pill ${encountered ? 'encountered' : 'reference'}` },
                  [encountered ? 'Encountered in Campaign' : 'Reference Briefing']
                ),
              ]),
              el('h3', { className: 'case-report-title' }, [cf.title]),
              el('p', { className: 'mini-sub' }, [
                `Linked to Mission ${cf.linkedMission.planNumber}: ${cf.linkedMission.missionTitle} (${cf.threatActor})`,
              ]),
              el('p', { className: 'case-report-summary' }, [cf.summary]),
              el('div', { className: 'case-report-actions' }, [
                el(
                  'button',
                  {
                    type: 'button',
                    className: encountered ? 'primary btn-compact' : 'ghost btn-compact',
                    onclick: () => {
                      this.engine.openCaseFiles(cf.id);
                      this.render();
                    },
                  },
                  ['Read Case File']
                ),
              ]),
            ]);
          })
        ),
      ]),

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Case-by-Case Breakdown']),
        ...Array.from(missionsMap.entries()).map(([mId, mDecisions]) => {
          const mission = this.engine.getMission(mId);
          return el('div', { className: 'breakdown-list' }, [
            el('h3', { style: 'color: var(--color-accent-bright); font-size: 1rem;' }, [
              mission
                ? `Week ${mission.week} // Mission ${mission.planNumber}: ${mission.title}`
                : `Mission ${mId}`,
            ]),
            ...mDecisions.map((d) => {
              const req = this.engine.getRequestById(d.requestId);
              const policy = req ? this.engine.getPolicyById(req.policyId) : undefined;
              const stdTitles = req
                ? req.references
                    .map((id) => GAME_DATA.references.find((r) => r.id === id)?.title)
                    .filter(Boolean)
                    .join(' | ')
                : '';

              return el('div', { className: 'breakdown-item' }, [
                el('div', { className: 'breakdown-top' }, [
                  el('strong', { className: 'mono' }, [
                    formatReadableRequestLabel(req, d.requestId, company),
                  ]),
                  el('span', { className: `grade-badge grade-${d.grade}` }, [d.grade]),
                ]),
                el('div', { className: 'breakdown-meta' }, [
                  el('span', {}, [`Choice: ${d.actionLabel}`]),
                  el('span', {}, [`Reason: ${d.reasonCorrect ? 'Right' : 'Missed'}`]),
                  el('span', {}, [`Clues: ${d.evidenceChecked ? 'Checked' : 'Skipped'}`]),
                  el('span', {}, [`Points: ${d.points}/100`]),
                ]),
                d.appliedPolicyTitle
                  ? el('p', { className: 'breakdown-rule' }, [
                      `Company Rule Applied: ${d.appliedPolicyTitle} (${pluralise(d.appliedPolicyAffectedIdentities || 0, 'account')})`,
                    ])
                  : null,
                policy
                  ? el('p', { className: 'breakdown-rule' }, [`Rule: ${policy.plain}`])
                  : null,
                stdTitles
                  ? el('p', { className: 'breakdown-rule mono', style: 'font-size: 0.74rem;' }, [
                      `Standards: ${stdTitles}`,
                    ])
                  : null,
              ]);
            }),
          ]);
        }),
      ]),

      el('div', { className: 'screen-actions' }, [
        ending.id === 'breach'
          ? el(
              'button',
              {
                type: 'button',
                className: 'primary',
                onclick: () => {
                  this.resetDeskViewState();
                  this.engine.startCampaign(this.engine.state.companyId);
                  this.render();
                },
              },
              ['Try Again']
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            className: ending.id === 'breach' ? '' : 'primary',
            onclick: () => this.downloadReport(),
          },
          ['Download Report']
        ),
        el(
          'button',
          {
            type: 'button',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Play Again']
        ),
      ]),
      this.engine.state.mode === 'recruiter' ? this.renderRecruiterLinks() : null,
    ]);
  }

  renderDailyReport() {
    const company = this.engine.getCompany();
    const daily = this.engine.state.dailyChallenge;
    const dateKey = daily?.dateKey || '';
    const displayDate = daily?.displayDate || dateKey;
    const meters: MetersState = this.engine.state.meters;
    const ending = this.engine.getEnding();
    const rank = this.engine.getRank();
    const stats = this.engine.getReportStats();
    const maxScore = this.engine.getMaxPossibleScore();
    const scorePct = maxScore > 0 ? Math.round((this.engine.state.score / maxScore) * 100) : 0;
    const decisions = this.engine.state.decisions;
    const breachReq = this.engine.state.breachRequestId
      ? this.engine.getRequestById(this.engine.state.breachRequestId)
      : undefined;

    return el('div', { className: 'screen-report', 'data-screen': 'daily-report' }, [
      el('div', { className: 'title-topbar' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Back to Hub']
        ),
        el('span', { className: 'mono daily-report-date-tag' }, [
          `UK Date: ${dateKey}`,
        ]),
      ]),

      el('section', { className: `debrief-hero ending-${ending.id} tone-${ending.tone}` }, [
        el('div', { className: 'debrief-main' }, [
          this.renderEndingCrestSvg(ending.id),
          el('div', { className: 'debrief-ending' }, [
            el('span', { className: `verdict-stamp tone-${ending.tone}` }, [
              `Daily Challenge // ${dateKey}`,
            ]),
            el('h1', { className: 'debrief-title' }, ['Daily Challenge Report']),
            this.renderRankInlinePill(rank, 'Daily Rank'),
            el('p', { className: 'mono daily-report-meta' }, [
              `${displayDate} (${dateKey}, UK) | ${company.name} | Verdict: ${ending.title}`,
            ]),
            el('p', { className: 'briefing-text' }, [ending.description]),
            ending.id === 'breach' && breachReq
              ? el('p', { className: 'breach-trigger-note mono' }, [
                  formatBreachEventText(breachReq, company),
                ])
              : null,
          ]),
        ]),
        el('div', { className: `debrief-score-box tone-${ending.tone}` }, [
          el('div', { className: 'debrief-score-label' }, ['Daily Score']),
          el('div', { className: 'debrief-score-num' }, [`${this.engine.state.score}`]),
          el('div', { className: 'debrief-score-max' }, [`of ${maxScore} (${scorePct}%)`]),
        ]),
      ]),

      el('section', { className: 'kpi-grid', 'aria-label': 'Daily summary stats' }, [
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Clues Checked']),
          el('span', { className: 'kpi-value' }, [`${stats.evidenceRate}%`]),
          el('span', { className: 'kpi-sub' }, [
            `Checked clues on ${stats.checkedEvCount} of ${stats.totalDecisions} cases`,
          ]),
        ]),
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Misled Sentry Caught']),
          el('span', { className: 'kpi-value' }, [
            `${stats.sentryCaughtCount}/${stats.unreliableTotal}`,
          ]),
          el('span', { className: 'kpi-sub' }, ['Times you overruled Sentry when it was fooled']),
        ]),
        el('div', { className: 'kpi-card' }, [
          el('span', { className: 'kpi-label' }, ['Right Reasons']),
          el('span', { className: 'kpi-value' }, [`${stats.reasonRate}%`]),
          el('span', { className: 'kpi-sub' }, [
            `${stats.correctReasons} of ${stats.totalDecisions} reasons matched security rules`,
          ]),
        ]),
      ]),

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Final Meters']),
        el('div', { className: 'meters-bar' }, [
          this.renderMeter('Risk', meters.risk, meters.risk, 0, 'risk'),
          this.renderMeter('Delays', meters.friction, meters.friction, 0, 'friction'),
          this.renderMeter('Trust', meters.trust, meters.trust, 0, 'trust'),
        ]),
      ]),

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Request Breakdown']),
        el(
          'div',
          { className: 'breakdown-list' },
          decisions.map((d, idx) => {
            const req = this.engine.getRequestById(d.requestId);
            const policy = req ? this.engine.getPolicyById(req.policyId) : undefined;
            const stdTitles = req
              ? req.references
                  .map((id) => GAME_DATA.references.find((r) => r.id === id)?.title)
                  .filter(Boolean)
                  .join(' | ')
              : '';

            return el('div', { className: 'breakdown-item' }, [
              el('div', { className: 'breakdown-top' }, [
                el('strong', { className: 'mono' }, [
                  `Case ${idx + 1}: ${formatReadableRequestLabel(req, d.requestId, company)}`,
                ]),
                el('span', { className: `grade-badge grade-${d.grade}` }, [d.grade]),
              ]),
              el('div', { className: 'breakdown-meta' }, [
                el('span', {}, [`Choice: ${d.actionLabel}`]),
                el('span', {}, [`Reason: ${d.reasonCorrect ? 'Right' : 'Missed'}`]),
                el('span', {}, [`Clues: ${d.evidenceChecked ? 'Checked' : 'Skipped'}`]),
                el('span', {}, [`Points: ${d.points}/100`]),
              ]),
              policy
                ? el('p', { className: 'breakdown-rule' }, [`Rule: ${policy.plain}`])
                : null,
              stdTitles
                ? el('p', { className: 'breakdown-rule mono', style: 'font-size: 0.74rem;' }, [
                    `Standards: ${stdTitles}`,
                  ])
                : null,
            ]);
          })
        ),
      ]),

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Back to Hub']
        ),
        el(
          'button',
          {
            type: 'button',
            onclick: () => this.downloadReport(),
          },
          ['Download Report']
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.startDailyChallenge(daily?.dateKey);
              syncUrlQueryForScreen('desk', 'daily');
              this.render();
            },
          },
          ['Replay Today\'s Set']
        ),
      ]),
    ]);
  }

  renderEndlessReport() {
    const endless = this.engine.state.endless;
    const company = this.engine.getCompany();
    const meters: MetersState = this.engine.state.meters;
    const rank = this.engine.getRank();
    const stats = this.engine.getReportStats();
    const decisions = this.engine.state.decisions;
    const isBreach =
      endless?.endedReason === 'breach' ||
      this.engine.state.breachOccurred ||
      meters.risk >= 100;
    const seed = endless?.seed || '';
    const wavesSurvived = endless?.wavesSurvived ?? 0;
    const requestsCleared = endless?.requestsCleared ?? 0;
    const bestStreak = endless?.bestStreak ?? 0;
    const waveReached = endless?.wave ?? 1;

    const tone = isBreach
      ? 'breach'
      : wavesSurvived >= 3
        ? 'good'
        : requestsCleared > 0
          ? 'mixed'
          : 'warn';
    const crestEnding: EndingId = isBreach
      ? 'breach'
      : wavesSurvived >= 3
        ? 'trusted-lead'
        : 'holding-the-line';

    const breachReqId = this.engine.state.breachRequestId;
    const breachDecision = breachReqId
      ? [...decisions].reverse().find((d) => d.requestId === breachReqId)
      : undefined;
    const breachCompany = breachDecision?.companyId
      ? getCompanyPack(breachDecision.companyId)
      : company;
    const breachReq = breachReqId
      ? this.engine.getRequestById(breachReqId, breachCompany.id)
      : undefined;

    return el('div', { className: 'screen-report', 'data-screen': 'endless-report' }, [
      el('div', { className: 'title-topbar' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Back to Hub']
        ),
        el(
          'span',
          {
            className: 'mono daily-report-date-tag',
            'data-endless-report-seed': seed,
          },
          [`Seed: ${seed}`]
        ),
      ]),

      el('section', { className: `debrief-hero ending-${crestEnding} tone-${tone}` }, [
        el('div', { className: 'debrief-main' }, [
          this.renderEndingCrestSvg(crestEnding),
          el('div', { className: 'debrief-ending' }, [
            el('span', { className: `verdict-stamp tone-${tone}` }, [
              isBreach ? 'Security Breach // Risk 100/100' : `Shift Ended // Wave ${waveReached}`,
            ]),
            el('h1', { className: 'debrief-title' }, ['Endless Shift Report']),
            this.renderRankInlinePill(rank, 'Shift Rank'),
            el('p', { className: 'mono daily-report-meta' }, [
              `Seed ${seed} | Reached Wave ${waveReached} (${company.name}) | ${
                isBreach ? 'Ended by Breach' : 'Ended by Player'
              }`,
            ]),
            el('p', { className: 'briefing-text' }, [
              isBreach
                ? `Risk hit 100/100 during Wave ${waveReached} at ${company.name}, ending the shift automatically.`
                : `You ended your continuous shift at ${company.name} after clearing ${pluralise(requestsCleared, 'request')} across ${pluralise(wavesSurvived, 'completed wave')}.`,
            ]),
            isBreach && breachReq
              ? el('p', { className: 'breach-trigger-note mono' }, [
                  formatBreachEventText(breachReq, breachCompany),
                ])
              : null,
          ]),
        ]),
        el('div', { className: `debrief-score-box tone-${tone}` }, [
          el('div', { className: 'debrief-score-label' }, ['Shift Score']),
          el('div', { className: 'debrief-score-num' }, [`${this.engine.state.score}`]),
          el('div', { className: 'debrief-score-max' }, [
            `${pluralise(requestsCleared, 'request')} cleared`,
          ]),
        ]),
      ]),

      el(
        'section',
        { className: 'kpi-grid endless-kpi-grid', 'aria-label': 'Endless shift summary stats' },
        [
          el('div', { className: 'kpi-card', 'data-endless-report-stat': 'waves-survived' }, [
            el('span', { className: 'kpi-label' }, ['Waves Survived']),
            el('span', { className: 'kpi-value' }, [`${wavesSurvived}`]),
            el('span', { className: 'kpi-sub' }, [
              `Reached Wave ${waveReached} (${company.reskin.opsTag || company.name})`,
            ]),
          ]),
          el('div', { className: 'kpi-card', 'data-endless-report-stat': 'requests-cleared' }, [
            el('span', { className: 'kpi-label' }, ['Requests Cleared']),
            el('span', { className: 'kpi-value' }, [`${requestsCleared}`]),
            el('span', { className: 'kpi-sub' }, [
              stats.totalDecisions > 0
                ? `Clues checked on ${stats.checkedEvCount} of ${stats.totalDecisions} cases`
                : 'No requests completed before ending shift',
            ]),
          ]),
          el('div', { className: 'kpi-card', 'data-endless-report-stat': 'best-streak' }, [
            el('span', { className: 'kpi-label' }, ['Best Streak']),
            el('span', { className: 'kpi-value' }, [`${bestStreak}`]),
            el('span', { className: 'kpi-sub' }, ['Longest run of best calls in a row']),
          ]),
          el('div', { className: 'kpi-card', 'data-endless-report-stat': 'score' }, [
            el('span', { className: 'kpi-label' }, ['Score']),
            el('span', { className: 'kpi-value' }, [`${this.engine.state.score}`]),
            el('span', { className: 'kpi-sub' }, [
              `Misled Sentry caught: ${stats.sentryCaughtCount}/${stats.unreliableTotal}`,
            ]),
          ]),
        ]
      ),

      el('section', { className: 'report-section' }, [
        el('h2', {}, ['Final Meters']),
        el('div', { className: 'meters-bar' }, [
          this.renderMeter('Risk', meters.risk, meters.risk, 0, 'risk'),
          this.renderMeter('Delays', meters.friction, meters.friction, 0, 'friction'),
          this.renderMeter('Trust', meters.trust, meters.trust, 0, 'trust'),
        ]),
      ]),

      decisions.length > 0
        ? el('section', { className: 'report-section' }, [
            el('h2', {}, ['Shift Request Log']),
            el(
              'div',
              { className: 'breakdown-list' },
              decisions.map((d, idx) => {
                const dCompany = d.companyId ? getCompanyPack(d.companyId) : company;
                const req = this.engine.getRequestById(d.requestId, dCompany.id);
                const waveTag = d.wave ? `Wave ${d.wave}` : 'Shift';
                return el('div', { className: 'breakdown-item' }, [
                  el('div', { className: 'breakdown-top' }, [
                    el('strong', { className: 'mono' }, [
                      `#${idx + 1} (${waveTag}, ${dCompany.reskin.opsTag || dCompany.name}): ${formatReadableRequestLabel(req, d.requestId, dCompany)}`,
                    ]),
                    el('span', { className: `grade-badge grade-${d.grade}` }, [d.grade]),
                  ]),
                  el('div', { className: 'breakdown-meta' }, [
                    el('span', {}, [`Choice: ${d.actionLabel}`]),
                    el('span', {}, [`Reason: ${d.reasonCorrect ? 'Right' : 'Missed'}`]),
                    el('span', {}, [`Clues: ${d.evidenceChecked ? 'Checked' : 'Skipped'}`]),
                    el('span', {}, [`Points: ${d.points}/100`]),
                  ]),
                ]);
              })
            ),
          ])
        : null,

      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            'data-endless-play-again': 'true',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.startEndlessMode();
              syncUrlQueryForScreen('desk', 'endless');
              this.render();
            },
          },
          ['Play Another Shift']
        ),
        el(
          'button',
          {
            type: 'button',
            'data-endless-back-hub': 'true',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.resetToTitle();
              syncUrlQueryForScreen('title');
              this.render();
            },
          },
          ['Back to Hub']
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            onclick: () => this.downloadReport(),
          },
          ['Download Report']
        ),
      ]),
    ]);
  }

  renderBreach() {
    const company = this.engine.getCompany();
    const last = this.engine.state.lastDecision;
    const req = last ? this.engine.getRequestById(last.requestId) : undefined;
    const meters = this.engine.state.meters;

    return el('section', { className: 'breach-card' }, [
      this.renderEndingCrestSvg('breach'),
      el('h1', { className: 'breach-title' }, ['Security Breach']),
      el('p', { className: 'briefing-text' }, [
        `Risk hit 100/100. An attacker broke into ${company.name} and triggered an emergency response.`,
      ]),
      last
        ? el('p', { className: 'policy-callout', style: 'text-align: left; width: 100%;' }, [
            `Final mistake: "${last.actionLabel}" on ${formatReadableRequestLabel(req, last.requestId, company)}.`,
          ])
        : null,
      el('div', { className: 'meters-bar' }, [
        this.renderMeter('Risk', meters.risk, meters.risk, 0, 'risk'),
        this.renderMeter('Delays', meters.friction, meters.friction, 0, 'friction'),
        this.renderMeter('Trust', meters.trust, meters.trust, 0, 'trust'),
      ]),
      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.resetDeskViewState();
              this.engine.startCampaign(this.engine.state.companyId);
              this.render();
            },
          },
          ['Try Again']
        ),
        el(
          'button',
          {
            type: 'button',
            onclick: () => {
              this.engine.state.screen = 'report';
              this.render();
            },
          },
          ['View Report']
        ),
      ]),
    ]);
  }

  // =========================================================================
  // SCREEN: REAL-WORLD CASE FILES
  // =========================================================================

  renderRelatedCaseFileCallout(cf: CaseFile, isEncounteredInCampaign: boolean) {
    return el('aside', { className: 'case-file-callout', 'aria-label': `Related case file: ${cf.title}` }, [
      el('div', { className: 'case-file-callout-top' }, [
        el('span', { className: 'console-eyebrow' }, [`Real-World Case File // ${cf.code}`]),
        el(
          'span',
          { className: `case-status-pill ${isEncounteredInCampaign ? 'encountered' : 'reference'}` },
          [isEncounteredInCampaign ? 'Encountered in Campaign' : 'Reference Briefing']
        ),
      ]),
      el('h3', { className: 'case-file-callout-title' }, [
        `Related Real-World Case File: ${cf.title} (${cf.dateLabel})`,
      ]),
      el('p', { className: 'case-file-callout-body' }, [cf.linkedMission.connectionNote]),
      el('div', { className: 'screen-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary btn-compact',
            onclick: () => {
              this.engine.openCaseFiles(cf.id);
              this.render();
            },
          },
          ['Read Case File']
        ),
        !isEncounteredInCampaign
          ? el(
              'button',
              {
                type: 'button',
                className: 'ghost btn-compact',
                onclick: () => {
                  this.engine.openCaseFiles(null);
                  this.render();
                },
              },
              ['Browse All 3 Case Files']
            )
          : null,
      ]),
    ]);
  }

  getCaseFilesBackLabel(): string {
    switch (this.engine.state.caseFilesReturnScreen) {
      case 'title':
        return 'Back to Hub';
      case 'companies':
        return 'Back to Company Select';
      case 'summary':
        return 'Back to Mission Summary';
      case 'report':
        return 'Back to Final Report';
      case 'policy-board':
        return 'Back to Company Rules';
      case 'team-controls':
        return 'Back to Team & Tools';
      default:
        return 'Back to Home Desk';
    }
  }

  renderCaseFiles(isFromMenu: boolean, isFromHub: boolean) {
    const selectedId = this.engine.state.selectedCaseFileId;
    const unlockedCount = this.engine.state.unlockedCaseFileIds.length;
    const visibleFiles = selectedId
      ? CASE_FILES.filter((cf) => cf.id === selectedId)
      : CASE_FILES;
    const backLabel = this.getCaseFilesBackLabel();

    return el('div', { className: 'screen-case-files' }, [
      isFromMenu
        ? el('div', { className: 'title-topbar' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                onclick: () => {
                  this.engine.closeCaseFiles();
                  syncUrlQueryForScreen(this.engine.state.screen);
                  this.render();
                },
              },
              [backLabel]
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'theme-toggle',
                'data-theme-toggle': 'long',
                'aria-label': `Switch to ${this.theme === 'dark' ? 'light' : 'dark'} theme`,
                onclick: () => this.toggleTheme(),
              },
              [this.theme === 'dark' ? 'Light Theme' : 'Dark Theme']
            ),
          ])
        : !isFromHub
          ? el('div', { className: 'title-topbar' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  onclick: () => {
                    this.engine.closeCaseFiles();
                    this.render();
                  },
                },
                [backLabel]
              ),
            ])
          : null,

      el('div', { className: 'section-intro' }, [
        el('div', { className: 'case-intro-badges' }, [
          el('span', { className: 'console-eyebrow' }, ['Real-World Intelligence // Public Sources']),
          el('span', { className: 'case-progress-pill mono' }, [
            `${unlockedCount} of ${CASE_FILES.length} encountered in campaign`,
          ]),
        ]),
        el('h1', { className: 'page-heading' }, ['Case Files']),
        el('p', { className: 'briefing-text' }, [
          'Three real-world identity incidents that shaped Agent Gate\'s missions, written from verified public reporting with attack breakdowns, practical defences, and source links. All 3 Case Files are open to read at any time, and completing Missions 3, 5, or 11 highlights them as encountered in your campaign.',
        ]),
      ]),

      el('div', { className: 'case-switcher', role: 'group', 'aria-label': 'Filter case files' }, [
        el(
          'button',
          {
            type: 'button',
            className: `case-switch-btn ${selectedId === null ? 'active' : ''}`.trim(),
            'aria-pressed': String(selectedId === null),
            onclick: () => {
              this.engine.selectCaseFile(null);
              this.render();
            },
          },
          [`All ${CASE_FILES.length} Case Files`]
        ),
        ...CASE_FILES.map((cf) => {
          const isActive = selectedId === cf.id;
          const encountered = this.engine.isCaseFileUnlocked(cf.id);
          return el(
            'button',
            {
              type: 'button',
              className: `case-switch-btn ${isActive ? 'active' : ''} ${encountered ? 'encountered' : ''}`.trim(),
              'aria-pressed': String(isActive),
              onclick: () => {
                this.engine.selectCaseFile(cf.id);
                this.render();
              },
            },
            [
              el('span', { className: 'mono case-switch-code' }, [cf.code]),
              el('span', {}, [cf.title.split(' - ')[0]]),
              encountered
                ? el('span', { className: 'case-dot-encountered', title: 'Encountered in Campaign', 'aria-label': 'Encountered in Campaign' })
                : null,
            ]
          );
        }),
      ]),

      el(
        'div',
        { className: 'case-dossier-list' },
        visibleFiles.map((cf) => this.renderCaseFileCard(cf))
      ),

      el('div', { className: 'screen-actions' }, [
        selectedId !== null
          ? el(
              'button',
              {
                type: 'button',
                onclick: () => {
                  this.engine.selectCaseFile(null);
                  this.render();
                },
              },
              ['Show All 3 Case Files']
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            onclick: () => {
              this.engine.closeCaseFiles();
              if (this.engine.state.screen === 'title') {
                syncUrlQueryForScreen('title');
              }
              this.render();
            },
          },
          [backLabel]
        ),
      ]),
    ]);
  }

  renderCaseFileCard(cf: CaseFile) {
    const encountered = this.engine.isCaseFileUnlocked(cf.id);

    return el('article', { className: `case-dossier-card ${encountered ? 'encountered' : ''}`.trim() }, [
      el('div', { className: 'case-dossier-head' }, [
        el('div', { className: 'case-dossier-meta' }, [
          el('span', { className: 'mono case-code-pill' }, [cf.code]),
          el('span', { className: 'mono case-date-pill' }, [cf.dateLabel]),
          el('span', { className: 'mono case-actor-pill' }, [cf.threatActor]),
        ]),
        el(
          'span',
          { className: `case-status-pill ${encountered ? 'encountered' : 'reference'}` },
          [encountered ? 'Encountered in Campaign' : 'Reference Briefing']
        ),
      ]),

      el('div', { className: 'case-dossier-titles' }, [
        el('h2', { className: 'case-dossier-title' }, [cf.title]),
        el('p', { className: 'case-dossier-subtitle' }, [
          `${cf.organisation} | ${cf.attackTheme}`,
        ]),
      ]),

      el('p', { className: 'case-dossier-summary' }, [cf.summary]),

      el('div', { className: 'case-mission-link-box' }, [
        el('span', { className: 'ev-k' }, [
          `Linked Agent Gate Mission: Mission ${cf.linkedMission.planNumber} - ${cf.linkedMission.missionTitle}`,
        ]),
        el('p', { className: 'case-mission-link-text' }, [cf.linkedMission.connectionNote]),
      ]),

      el('div', { className: 'case-block' }, [
        el('h3', { className: 'case-section-heading' }, ['Verified Public Facts']),
        el(
          'ul',
          { className: 'case-facts-list' },
          cf.verifiedFacts.map((fact) => el('li', {}, [fact]))
        ),
      ]),

      el('div', { className: 'case-block' }, [
        el('h3', { className: 'case-section-heading' }, ['Attack Pattern Breakdown']),
        el(
          'ol',
          { className: 'attack-flow-grid' },
          cf.attackPattern.map((stage) =>
            el('li', { className: 'attack-step-card' }, [
              el('span', { className: 'attack-step-num mono' }, [`Step ${stage.step}`]),
              el('strong', { className: 'attack-step-stage' }, [stage.stage]),
              el('p', { className: 'attack-step-detail' }, [stage.detail]),
            ])
          )
        ),
      ]),

      el('div', { className: 'case-block' }, [
        el('h3', { className: 'case-section-heading' }, ['Defensive Takeaways Mapped to Agent Gate']),
        el(
          'div',
          { className: 'takeaways-grid' },
          cf.defensiveTakeaways.map((item) =>
            el('div', { className: 'takeaway-card' }, [
              el('strong', { className: 'takeaway-practice' }, [item.practice]),
              el('p', { className: 'takeaway-mapping' }, [item.gameMapping]),
              item.controlIds && item.controlIds.length > 0
                ? el(
                    'div',
                    { className: 'chip-row' },
                    item.controlIds.map((cid) => {
                      const ctrl = getControlById(cid);
                      return el('span', { className: 'case-control-chip mono' }, [
                        ctrl ? ctrl.name : cid,
                      ]);
                    })
                  )
                : null,
            ])
          )
        ),
      ]),

      el('div', { className: 'case-block' }, [
        el('h3', { className: 'case-section-heading' }, ['Public Sources']),
        el(
          'ul',
          { className: 'case-sources-list' },
          cf.sources.map((src) =>
            el('li', { className: 'case-source-item' }, [
              el(
                'a',
                {
                  href: src.url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'case-source-link',
                },
                [src.title]
              ),
              el('span', { className: 'case-source-meta mono' }, [
                `${src.publisher} (${src.publishedDate})`,
              ]),
            ])
          )
        ),
      ]),
    ]);
  }

  downloadReport() {
    const content = this.engine.generateMarkdownReport();
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dailyDate =
      this.engine.state.mode === 'daily' ? this.engine.state.dailyChallenge?.dateKey : undefined;
    const endlessSeed =
      this.engine.state.mode === 'endless' ? this.engine.state.endless?.seed : undefined;
    a.download = dailyDate
      ? `agent-gate-daily-${dailyDate}.md`
      : endlessSeed
        ? `agent-gate-endless-${endlessSeed.toLowerCase()}.md`
        : 'agent-gate-report.md';
    a.click();
    URL.revokeObjectURL(url);
  }
}
