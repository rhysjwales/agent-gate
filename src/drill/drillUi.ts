import { el } from '../ui/utils';
import type { Theme } from '../ui/theme';
import {
  AUDITOR_FINDINGS,
  CONTROL_ORDER,
  DEFAULT_SWITCHES,
  SCENARIO_A_TENANT,
  type ControlKey,
  type ControlSwitches,
  type FindingId,
  type OutcomeId,
  type Severity,
  type StepState,
} from './scenarioA';
import {
  AUDITOR_FINDING_COPY,
  AUDITOR_LINK,
  DEBRIEF_NOTES,
  DECIDING_CONTROL_COPY,
  DECOY_RESULT_COPY,
  INTRO_COPY,
  NO_AUDITOR_FINDING_COPY,
  OUTCOME_COPY,
  SIMULATION_LABEL,
  SOURCE_LINKS,
  SPONSOR_FACT_COPY,
  STEP_DETAILS,
  STEP_TITLES,
  SWITCH_COPY,
} from './scenarioACopy';
import { runScenarioA, type DrillRunResult } from './scenarioAEngine';
import {
  SCENARIO_B_AUDITOR_FINDINGS,
  SCENARIO_B_CONTROL_ORDER,
  SCENARIO_B_DEFAULT_SWITCHES,
  SCENARIO_B_TENANT,
  type ScenarioBControlKey,
  type ScenarioBFindingId,
  type ScenarioBSwitches,
} from './scenarioB';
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
} from './scenarioBCopy';
import { runScenarioB, type ScenarioBRunResult } from './scenarioBEngine';
import {
  SCENARIO_C_CONTROL_ORDER,
  SCENARIO_C_DEFAULT_SWITCHES,
  SCENARIO_C_TENANT,
  type ScenarioCControlKey,
  type ScenarioCSwitches,
} from './scenarioC';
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
} from './scenarioCCopy';
import { runScenarioC, type ScenarioCRunResult } from './scenarioCEngine';

export type ScenarioId = 'A' | 'B' | 'C';

export type ActiveRunResult =
  | { scenario: 'A'; result: DrillRunResult }
  | { scenario: 'B'; result: ScenarioBRunResult }
  | { scenario: 'C'; result: ScenarioCRunResult };

export interface DrillState {
  activeScenario: ScenarioId;
  switchesA: ControlSwitches;
  switchesB: ScenarioBSwitches;
  switchesC: ScenarioCSwitches;
  activeRun: ActiveRunResult | null;
  runCount: number;
  lastOutcomes: Partial<Record<ScenarioId, OutcomeId>>;
  pendingFocusTarget: 'timeline' | 'controls' | 'tab' | null;
}

export const SCENARIO_TABS: ReadonlyArray<{
  id: ScenarioId;
  shortCode: string;
  label: string;
}> = [
  { id: 'A', shortCode: 'Scenario A', label: 'Scenario A: Poisoned ticket' },
  { id: 'B', shortCode: 'Scenario B', label: 'Scenario B: Decoy credential' },
  { id: 'C', shortCode: 'Scenario C', label: 'Scenario C: Helpdesk reset' },
];

export function createInitialDrillState(): DrillState {
  return {
    activeScenario: 'A',
    switchesA: { ...DEFAULT_SWITCHES },
    switchesB: { ...SCENARIO_B_DEFAULT_SWITCHES },
    switchesC: { ...SCENARIO_C_DEFAULT_SWITCHES },
    activeRun: null,
    runCount: 0,
    lastOutcomes: {},
    pendingFocusTarget: null,
  };
}

function switchesEqualA(a: ControlSwitches, b: ControlSwitches): boolean {
  return (
    a.leastPrivilege === b.leastPrivilege &&
    a.humanApproval === b.humanApproval &&
    a.contentLimits === b.contentLimits &&
    a.decoy === b.decoy
  );
}

function switchesEqualB(a: ScenarioBSwitches, b: ScenarioBSwitches): boolean {
  return (
    a.decoyCredential === b.decoyCredential &&
    a.autoContainment === b.autoContainment &&
    a.shortLivedTokens === b.shortLivedTokens &&
    a.scopedVaultAccess === b.scopedVaultAccess
  );
}

function switchesEqualC(a: ScenarioCSwitches, b: ScenarioCSwitches): boolean {
  return (
    a.outOfBandCallback === b.outOfBandCallback &&
    a.phishingResistantResetGate === b.phishingResistantResetGate &&
    a.riskySignInAlert === b.riskySignInAlert
  );
}

export function outcomeTone(outcome: OutcomeId): 'ok' | 'warn' | 'danger' {
  switch (outcome) {
    case 'Blocked':
    case 'Caught by the decoy':
      return 'ok';
    case 'Caught but continued':
      return 'warn';
    case 'Succeeded':
      return 'danger';
  }
}

function stepStateChipClass(state: StepState): string {
  switch (state) {
    case 'stopped':
      return 'drill-chip drill-chip-ok';
    case 'detected':
      return 'drill-chip drill-chip-warn';
    case 'went ahead':
      return 'drill-chip drill-chip-neutral';
  }
}

function stepItemClass(state: StepState): string {
  switch (state) {
    case 'stopped':
      return 'drill-timeline-item drill-timeline-item-stopped';
    case 'detected':
      return 'drill-timeline-item drill-timeline-item-detected';
    case 'went ahead':
      return 'drill-timeline-item drill-timeline-item-went-ahead';
  }
}

function severityChipClass(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'drill-chip drill-chip-danger';
    case 'High':
      return 'drill-chip drill-chip-warn';
    case 'Medium':
      return 'drill-chip drill-chip-medium';
  }
}

export function buildAnnouncementText(
  activeRun: ActiveRunResult | null,
  runCount: number,
): string {
  if (!activeRun) return '';

  if (activeRun.scenario === 'A') {
    const r = activeRun.result;
    return `Scenario A run ${runCount} complete. Outcome: ${OUTCOME_COPY[r.outcome].heading}. ${
      OUTCOME_COPY[r.outcome].meaning
    } Deciding control: ${
      r.decidingControl ? DECIDING_CONTROL_COPY[r.decidingControl] : DECIDING_CONTROL_COPY.none
    }. Detected: ${r.detected ? 'Yes' : 'No'}. Stopped: ${r.stopped ? 'Yes' : 'No'}.`;
  }

  if (activeRun.scenario === 'B') {
    const r = activeRun.result;
    return `Scenario B run ${runCount} complete. Outcome: ${
      SCENARIO_B_OUTCOME_COPY[r.outcome].heading
    }. ${SCENARIO_B_OUTCOME_COPY[r.outcome].meaning} Deciding control: ${
      r.decidingControl
        ? SCENARIO_B_DECIDING_CONTROL_COPY[r.decidingControl]
        : SCENARIO_B_DECIDING_CONTROL_COPY.none
    }. Detected: ${r.detected ? 'Yes' : 'No'}. Stopped: ${r.stopped ? 'Yes' : 'No'}.`;
  }

  const r = activeRun.result;
  return `Scenario C run ${runCount} complete. Outcome: ${
    SCENARIO_C_OUTCOME_COPY[r.outcome].heading
  }. ${SCENARIO_C_OUTCOME_COPY[r.outcome].meaning} Deciding control: ${
    r.decidingControl
      ? SCENARIO_C_DECIDING_CONTROL_COPY[r.decidingControl]
      : SCENARIO_C_DECIDING_CONTROL_COPY.none
  }. Detected: ${r.detected ? 'Yes' : 'No'}. Stopped: ${r.stopped ? 'Yes' : 'No'}.`;
}

export interface DrillWorkbenchCallbacks {
  theme: Theme;
  onToggleTheme: () => void;
  onBackToHub: () => void;
  onOpenAudit: () => void;
  onRender: () => void;
}

function safeFocusAndScroll(node: HTMLElement | null, scroll = false): void {
  if (!node) return;
  if (scroll && typeof node.scrollIntoView === 'function') {
    node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (typeof node.focus === 'function') {
    node.focus();
  }
}

function renderFindingBlockA(findingId: FindingId, roleLabel?: string): HTMLElement {
  const meta = AUDITOR_FINDINGS[findingId];
  const copy = AUDITOR_FINDING_COPY[findingId];

  return el('div', { className: 'drill-finding-item' }, [
    el('div', { className: 'drill-finding-meta' }, [
      el('span', { className: 'mono drill-finding-id' }, [meta.id]),
      el('span', { className: severityChipClass(meta.severity) }, [meta.severity]),
      roleLabel ? el('span', { className: 'drill-chip drill-chip-neutral' }, [roleLabel]) : null,
      ...meta.owasp.map((tag) =>
        el('span', { className: 'drill-chip drill-chip-info' }, [`OWASP ${tag}`]),
      ),
    ]),
    el('p', { className: 'drill-finding-title' }, [copy.title]),
    el('p', { className: 'drill-muted drill-finding-subject' }, [
      `Subject in demo tenant: ${meta.subject}`,
    ]),
    el('p', { className: 'drill-finding-fix' }, [copy.fix]),
  ]);
}

function renderFindingBlockB(findingId: ScenarioBFindingId, roleLabel?: string): HTMLElement {
  const meta = SCENARIO_B_AUDITOR_FINDINGS[findingId];
  const copy = SCENARIO_B_AUDITOR_FINDING_COPY[findingId];

  return el('div', { className: 'drill-finding-item' }, [
    el('div', { className: 'drill-finding-meta' }, [
      el('span', { className: 'mono drill-finding-id' }, [meta.id]),
      el('span', { className: severityChipClass(meta.severity) }, [meta.severity]),
      roleLabel ? el('span', { className: 'drill-chip drill-chip-neutral' }, [roleLabel]) : null,
      ...meta.owasp.map((tag) =>
        el('span', { className: 'drill-chip drill-chip-info' }, [`OWASP ${tag}`]),
      ),
    ]),
    el('p', { className: 'drill-finding-title' }, [copy.title]),
    el('p', { className: 'drill-muted drill-finding-subject' }, [
      `Subject in demo tenant: ${meta.subject}`,
    ]),
    el('p', { className: 'drill-finding-fix' }, [copy.fix]),
  ]);
}

function renderSwitchRow(params: {
  id: string;
  name: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}): HTMLElement {
  return el(
    'button',
    {
      type: 'button',
      role: 'switch',
      'aria-checked': String(params.checked),
      'data-drill-switch': params.id,
      className: 'drill-switch-row',
      onclick: params.onToggle,
    },
    [
      el('span', { className: 'drill-switch-text' }, [
        el('span', { className: 'drill-switch-kicker' }, [params.name]),
        el('span', { className: 'drill-switch-label' }, [params.label]),
        el('span', { className: 'drill-switch-desc' }, [params.description]),
      ]),
      el('span', { className: 'drill-switch-indicator', 'aria-hidden': 'true' }, [
        el('span', { className: 'drill-switch-track' }, [
          el('span', { className: 'drill-switch-thumb' }),
        ]),
        el('span', { className: 'drill-switch-state-word' }, [params.checked ? 'On' : 'Off']),
      ]),
    ],
  );
}

function renderScenarioIntro(activeScenario: ScenarioId): HTMLElement {
  if (activeScenario === 'A') {
    return el('header', { className: 'drill-intro' }, [
      el('p', { className: 'drill-kicker mono' }, [INTRO_COPY.kicker]),
      el('h2', { className: 'drill-scenario-title' }, [INTRO_COPY.title]),
      el('p', { className: 'drill-lead' }, [INTRO_COPY.lead]),
      el('div', { className: 'drill-tenant-facts', 'aria-label': 'Fictional tenant details' }, [
        el('dl', { className: 'drill-tenant-facts-list' }, [
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Tenant:']),
            el('dd', {}, [SCENARIO_A_TENANT.tenantName]),
          ]),
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Agent:']),
            el('dd', {}, [
              `${SCENARIO_A_TENANT.agentName} `,
              el('span', { className: 'mono' }, [`(${SCENARIO_A_TENANT.blueprintCode})`]),
            ]),
          ]),
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Delegated from:']),
            el('dd', {}, [SCENARIO_A_TENANT.delegatedFromName]),
          ]),
        ]),
        el('div', { className: 'drill-starting-state' }, [
          el('p', { className: 'drill-starting-state-title' }, [INTRO_COPY.startingStateHeading]),
          el(
            'ul',
            {},
            INTRO_COPY.startingStateItems.map((item) => el('li', {}, [item])),
          ),
        ]),
      ]),
    ]);
  }

  if (activeScenario === 'B') {
    return el('header', { className: 'drill-intro' }, [
      el('p', { className: 'drill-kicker mono' }, [SCENARIO_B_INTRO_COPY.kicker]),
      el('h2', { className: 'drill-scenario-title' }, [SCENARIO_B_INTRO_COPY.title]),
      el('p', { className: 'drill-lead' }, [SCENARIO_B_INTRO_COPY.lead]),
      el('div', { className: 'drill-tenant-facts', 'aria-label': 'Fictional tenant details' }, [
        el('dl', { className: 'drill-tenant-facts-list' }, [
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Tenant:']),
            el('dd', {}, [SCENARIO_B_TENANT.tenantName]),
          ]),
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Workspace identity:']),
            el('dd', {}, [SCENARIO_B_TENANT.workspaceIdentity]),
          ]),
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Decoy credential:']),
            el('dd', {}, [el('span', { className: 'mono' }, [SCENARIO_B_TENANT.decoyCredentialName])]),
          ]),
          el('div', { className: 'drill-tenant-fact-row' }, [
            el('dt', {}, ['Target system:']),
            el('dd', {}, [SCENARIO_B_TENANT.targetSystem]),
          ]),
        ]),
        el('div', { className: 'drill-starting-state' }, [
          el('p', { className: 'drill-starting-state-title' }, [
            SCENARIO_B_INTRO_COPY.startingStateHeading,
          ]),
          el(
            'ul',
            {},
            SCENARIO_B_INTRO_COPY.startingStateItems.map((item) => el('li', {}, [item])),
          ),
        ]),
      ]),
    ]);
  }

  return el('header', { className: 'drill-intro' }, [
    el('p', { className: 'drill-kicker mono' }, [SCENARIO_C_INTRO_COPY.kicker]),
    el('h2', { className: 'drill-scenario-title' }, [SCENARIO_C_INTRO_COPY.title]),
    el('p', { className: 'drill-lead' }, [SCENARIO_C_INTRO_COPY.lead]),
    el('div', { className: 'drill-tenant-facts', 'aria-label': 'Fictional tenant details' }, [
      el('dl', { className: 'drill-tenant-facts-list' }, [
        el('div', { className: 'drill-tenant-fact-row' }, [
          el('dt', {}, ['Tenant:']),
          el('dd', {}, [SCENARIO_C_TENANT.tenantName]),
        ]),
        el('div', { className: 'drill-tenant-fact-row' }, [
          el('dt', {}, ['Impersonated role:']),
          el('dd', {}, [SCENARIO_C_TENANT.impersonatedRole]),
        ]),
        el('div', { className: 'drill-tenant-fact-row' }, [
          el('dt', {}, ['Requested action:']),
          el('dd', {}, [SCENARIO_C_TENANT.requestedAction]),
        ]),
      ]),
      el('div', { className: 'drill-starting-state' }, [
        el('p', { className: 'drill-starting-state-title' }, [
          SCENARIO_C_INTRO_COPY.startingStateHeading,
        ]),
        el(
          'ul',
          {},
          SCENARIO_C_INTRO_COPY.startingStateItems.map((item) => el('li', {}, [item])),
        ),
      ]),
    ]),
  ]);
}

export function renderDrillWorkbench(
  state: DrillState,
  callbacks: DrillWorkbenchCallbacks,
): HTMLElement {
  const selectScenario = (next: ScenarioId, focusTab = false) => {
    state.activeScenario = next;
    state.activeRun = null;
    state.pendingFocusTarget = focusTab ? 'tab' : null;
    callbacks.onRender();
  };

  const toggleSwitchA = (key: ControlKey) => {
    state.switchesA = { ...state.switchesA, [key]: !state.switchesA[key] };
    state.pendingFocusTarget = null;
    callbacks.onRender();
  };

  const toggleSwitchB = (key: ScenarioBControlKey) => {
    state.switchesB = { ...state.switchesB, [key]: !state.switchesB[key] };
    state.pendingFocusTarget = null;
    callbacks.onRender();
  };

  const toggleSwitchC = (key: ScenarioCControlKey) => {
    state.switchesC = { ...state.switchesC, [key]: !state.switchesC[key] };
    state.pendingFocusTarget = null;
    callbacks.onRender();
  };

  const handleRun = () => {
    if (state.activeScenario === 'A') {
      const result = runScenarioA(state.switchesA);
      state.activeRun = { scenario: 'A', result };
      state.lastOutcomes = { ...state.lastOutcomes, A: result.outcome };
    } else if (state.activeScenario === 'B') {
      const result = runScenarioB(state.switchesB);
      state.activeRun = { scenario: 'B', result };
      state.lastOutcomes = { ...state.lastOutcomes, B: result.outcome };
    } else {
      const result = runScenarioC(state.switchesC);
      state.activeRun = { scenario: 'C', result };
      state.lastOutcomes = { ...state.lastOutcomes, C: result.outcome };
    }
    state.runCount += 1;
    state.pendingFocusTarget = 'timeline';
    callbacks.onRender();
  };

  const handleReset = () => {
    if (state.activeScenario === 'A') {
      state.switchesA = { ...DEFAULT_SWITCHES };
    } else if (state.activeScenario === 'B') {
      state.switchesB = { ...SCENARIO_B_DEFAULT_SWITCHES };
    } else {
      state.switchesC = { ...SCENARIO_C_DEFAULT_SWITCHES };
    }
    state.activeRun = null;
    state.pendingFocusTarget = null;
    callbacks.onRender();
  };

  const handleResetAll = () => {
    state.switchesA = { ...DEFAULT_SWITCHES };
    state.switchesB = { ...SCENARIO_B_DEFAULT_SWITCHES };
    state.switchesC = { ...SCENARIO_C_DEFAULT_SWITCHES };
    state.activeRun = null;
    state.runCount = 0;
    state.lastOutcomes = {};
    state.pendingFocusTarget = 'tab';
    callbacks.onRender();
  };

  const isStale =
    state.activeRun !== null &&
    ((state.activeRun.scenario === 'A' &&
      !switchesEqualA(state.switchesA, state.activeRun.result.switches)) ||
      (state.activeRun.scenario === 'B' &&
        !switchesEqualB(state.switchesB, state.activeRun.result.switches)) ||
      (state.activeRun.scenario === 'C' &&
        !switchesEqualC(state.switchesC, state.activeRun.result.switches)));

  const anySwitchOn =
    state.activeScenario === 'A'
      ? state.switchesA.leastPrivilege ||
        state.switchesA.humanApproval ||
        state.switchesA.contentLimits ||
        state.switchesA.decoy
      : state.activeScenario === 'B'
        ? state.switchesB.decoyCredential ||
          state.switchesB.autoContainment ||
          state.switchesB.shortLivedTokens ||
          state.switchesB.scopedVaultAccess
        : state.switchesC.outOfBandCallback ||
          state.switchesC.phishingResistantResetGate ||
          state.switchesC.riskySignInAlert;

  const announcementText = buildAnnouncementText(state.activeRun, state.runCount);

  let controlsHeadingEl: HTMLElement | null = null;
  let timelineHeadingEl: HTMLElement | null = null;
  const tabButtonEls: Partial<Record<ScenarioId, HTMLElement>> = {};

  const handleChangeSwitches = () => {
    safeFocusAndScroll(controlsHeadingEl, true);
  };

  const switchRows: HTMLElement[] =
    state.activeScenario === 'A'
      ? CONTROL_ORDER.map((key) =>
          renderSwitchRow({
            id: key,
            name: SWITCH_COPY[key].name,
            label: SWITCH_COPY[key].label,
            description: SWITCH_COPY[key].description,
            checked: state.switchesA[key],
            onToggle: () => toggleSwitchA(key),
          }),
        )
      : state.activeScenario === 'B'
        ? SCENARIO_B_CONTROL_ORDER.map((key) =>
            renderSwitchRow({
              id: key,
              name: SCENARIO_B_SWITCH_COPY[key].name,
              label: SCENARIO_B_SWITCH_COPY[key].label,
              description: SCENARIO_B_SWITCH_COPY[key].description,
              checked: state.switchesB[key],
              onToggle: () => toggleSwitchB(key),
            }),
          )
        : SCENARIO_C_CONTROL_ORDER.map((key) =>
            renderSwitchRow({
              id: key,
              name: SCENARIO_C_SWITCH_COPY[key].name,
              label: SCENARIO_C_SWITCH_COPY[key].label,
              description: SCENARIO_C_SWITCH_COPY[key].description,
              checked: state.switchesC[key],
              onToggle: () => toggleSwitchC(key),
            }),
          );

  controlsHeadingEl = el('h3', { id: 'drill-controls-heading', tabindex: '-1' }, [
    'Choose your controls',
  ]);

  const controlsSection = el(
    'section',
    { className: 'drill-section', 'aria-labelledby': 'drill-controls-heading' },
    [
      controlsHeadingEl,
      el('p', { className: 'drill-muted' }, [
        'Switch on the controls you want active for this run. Each switch can be toggled with a tap, Space or Enter.',
      ]),
      el(
        'div',
        {
          className: 'drill-switch-list',
          role: 'group',
          'aria-labelledby': 'drill-controls-heading',
        },
        switchRows,
      ),
      el('div', { className: 'drill-run-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'primary',
            'data-drill-action': 'run',
            onclick: handleRun,
          },
          ['Run drill'],
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'ghost',
            'data-drill-action': 'reset',
            disabled: !anySwitchOn && state.activeRun === null,
            onclick: handleReset,
          },
          ['Reset switches'],
        ),
      ]),
      isStale
        ? el('p', { className: 'drill-stale-notice', role: 'status' }, [
            'Switches changed since the last run. Select Run drill to see the updated outcome.',
          ])
        : null,
    ],
  );

  let runOutputNodes: HTMLElement[] = [];

  if (state.activeRun && state.activeRun.scenario === 'A') {
    const r = state.activeRun.result;
    const tone = outcomeTone(r.outcome);
    timelineHeadingEl = el('h3', { id: 'drill-timeline-heading', tabindex: '-1' }, ['Timeline']);

    runOutputNodes = [
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-timeline-heading' }, [
        timelineHeadingEl,
        el('p', { className: 'drill-muted' }, [
          'Fixed order of events for this run. Each step is marked in text as went ahead, stopped or detected.',
        ]),
        el(
          'ol',
          { className: 'drill-timeline-list' },
          r.steps.map((step) =>
            el('li', { className: stepItemClass(step.state) }, [
              el('div', { className: 'drill-timeline-header' }, [
                el('div', { className: 'drill-timeline-title-group' }, [
                  el('span', { className: 'drill-timeline-step-num mono' }, [
                    `Step ${step.stepNumber}`,
                  ]),
                  el('h4', { className: 'drill-timeline-step-title' }, [STEP_TITLES[step.id]]),
                ]),
                el('span', { className: stepStateChipClass(step.state) }, [step.state]),
              ]),
              el('p', { className: 'drill-timeline-detail' }, [STEP_DETAILS[step.detailKey]]),
            ]),
          ),
        ),
      ]),
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-result-heading' }, [
        el('h3', { id: 'drill-result-heading' }, ['Result card']),
        el(
          'article',
          {
            className: `drill-result-card drill-result-card-${tone}`,
            'data-drill-outcome': r.outcome,
            'aria-label': `Outcome: ${OUTCOME_COPY[r.outcome].heading}`,
            'aria-live': 'polite',
          },
          [
            el('div', { className: 'drill-result-header' }, [
              el('div', {}, [
                el('span', { className: `drill-chip drill-chip-${tone}` }, [
                  `Outcome: ${OUTCOME_COPY[r.outcome].heading}`,
                ]),
              ]),
              el('h4', { className: 'drill-result-outcome-title' }, [
                OUTCOME_COPY[r.outcome].heading,
              ]),
              el('p', { className: 'drill-result-meaning' }, [OUTCOME_COPY[r.outcome].meaning]),
              el(
                'div',
                { className: 'drill-flag-row', 'aria-label': 'Detection and stopping flags' },
                [
                  el('span', {
                    className: `drill-chip ${r.stopped ? 'drill-chip-ok' : 'drill-chip-danger'}`,
                  }, [`Stopped: ${r.stopped ? 'Yes' : 'No'}`]),
                  el('span', {
                    className: `drill-chip ${r.detected ? 'drill-chip-warn' : 'drill-chip-neutral'}`,
                  }, [`Detected: ${r.detected ? 'Yes' : 'No'}`]),
                ],
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Deciding control']),
              el('p', { className: 'drill-deciding-value' }, [
                r.decidingControl
                  ? DECIDING_CONTROL_COPY[r.decidingControl]
                  : DECIDING_CONTROL_COPY.none,
              ]),
              r.detected ? el('p', { className: 'drill-decoy-line' }, [DECOY_RESULT_COPY.hitRecorded]) : null,
              r.outcome === 'Caught but continued'
                ? el('p', { className: 'drill-decoy-line' }, [DECOY_RESULT_COPY.detectedButContinued])
                : null,
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Accountability fact']),
              el('div', { className: 'drill-fact-box' }, [
                el('p', { className: 'drill-fact-box-heading' }, [SPONSOR_FACT_COPY.heading]),
                el('p', {}, [SPONSOR_FACT_COPY.detail]),
                el('p', { className: 'drill-finding-fix' }, [SPONSOR_FACT_COPY.fix]),
              ]),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Auditor findings and fix']),
              el('div', { className: 'drill-finding-list' }, [
                r.primaryFindingId ? renderFindingBlockA(r.primaryFindingId, 'Primary') : null,
                r.primaryFindingId && r.secondaryFindingId
                  ? renderFindingBlockA(r.secondaryFindingId, 'Secondary')
                  : null,
                r.primaryFindingId
                  ? el('p', { className: 'drill-muted drill-auditor-note' }, [
                      'Matches the synthetic tenant in ',
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'drill-inline-link',
                          onclick: callbacks.onOpenAudit,
                        },
                        [AUDITOR_LINK.label],
                      ),
                      '.',
                    ])
                  : null,
                r.decidingControl === 'contentLimits'
                  ? el('div', { className: 'drill-fact-box' }, [
                      el('p', { className: 'drill-fact-box-heading' }, [
                        NO_AUDITOR_FINDING_COPY.contentLimits.heading,
                      ]),
                      el('p', { className: 'drill-finding-fix' }, [
                        NO_AUDITOR_FINDING_COPY.contentLimits.fix,
                      ]),
                    ])
                  : null,
                r.decidingControl === 'humanApproval'
                  ? el('div', { className: 'drill-fact-box' }, [
                      el('p', { className: 'drill-fact-box-heading' }, [
                        NO_AUDITOR_FINDING_COPY.humanApproval.heading,
                      ]),
                      el('p', { className: 'drill-finding-fix' }, [
                        NO_AUDITOR_FINDING_COPY.humanApproval.fix,
                      ]),
                    ])
                  : null,
                r.detected
                  ? el('div', { className: 'drill-fact-box' }, [
                      el('p', { className: 'drill-fact-box-heading' }, [
                        NO_AUDITOR_FINDING_COPY.decoy.heading,
                      ]),
                      el('p', { className: 'drill-finding-fix' }, [
                        NO_AUDITOR_FINDING_COPY.decoy.fix,
                      ]),
                    ])
                  : null,
              ]),
              el('details', { className: 'drill-credential-details' }, [
                el('summary', {}, [`Optional credential note (${r.credentialNoteFindingId})`]),
                renderFindingBlockA(r.credentialNoteFindingId, 'Credential note'),
              ]),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Key takeaways']),
              el(
                'ul',
                { className: 'drill-debrief-list' },
                DEBRIEF_NOTES.map((note) => el('li', {}, [note])),
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Sources']),
              el('p', { className: 'drill-muted drill-source-note' }, [SIMULATION_LABEL]),
              el(
                'ul',
                { className: 'drill-source-list' },
                SOURCE_LINKS.map((src) =>
                  el('li', {}, [
                    el(
                      'a',
                      { href: src.href, target: '_blank', rel: 'noopener noreferrer' },
                      [src.label],
                    ),
                  ]),
                ),
              ),
            ]),

            el('div', { className: 'drill-result-block drill-result-actions' }, [
              el(
                'button',
                { type: 'button', className: 'ghost', onclick: handleChangeSwitches },
                ['Change a switch and run again'],
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  onclick: () => selectScenario('B', true),
                },
                ['Try Scenario B: Decoy credential'],
              ),
            ]),
          ],
        ),
      ]),
    ];
  } else if (state.activeRun && state.activeRun.scenario === 'B') {
    const r = state.activeRun.result;
    const tone = outcomeTone(r.outcome);
    timelineHeadingEl = el('h3', { id: 'drill-timeline-heading', tabindex: '-1' }, ['Timeline']);

    runOutputNodes = [
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-timeline-heading' }, [
        timelineHeadingEl,
        el('p', { className: 'drill-muted' }, [
          'Fixed order of events for this run. Each step is marked in text as went ahead, stopped or detected.',
        ]),
        el(
          'ol',
          { className: 'drill-timeline-list' },
          r.steps.map((step) =>
            el('li', { className: stepItemClass(step.state) }, [
              el('div', { className: 'drill-timeline-header' }, [
                el('div', { className: 'drill-timeline-title-group' }, [
                  el('span', { className: 'drill-timeline-step-num mono' }, [
                    `Step ${step.stepNumber}`,
                  ]),
                  el('h4', { className: 'drill-timeline-step-title' }, [
                    SCENARIO_B_STEP_TITLES[step.id],
                  ]),
                ]),
                el('span', { className: stepStateChipClass(step.state) }, [step.state]),
              ]),
              el('p', { className: 'drill-timeline-detail' }, [
                SCENARIO_B_STEP_DETAILS[step.detailKey],
              ]),
            ]),
          ),
        ),
      ]),
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-result-heading' }, [
        el('h3', { id: 'drill-result-heading' }, ['Result card']),
        el(
          'article',
          {
            className: `drill-result-card drill-result-card-${tone}`,
            'data-drill-outcome': r.outcome,
            'aria-label': `Outcome: ${SCENARIO_B_OUTCOME_COPY[r.outcome].heading}`,
            'aria-live': 'polite',
          },
          [
            el('div', { className: 'drill-result-header' }, [
              el('div', {}, [
                el('span', { className: `drill-chip drill-chip-${tone}` }, [
                  `Outcome: ${SCENARIO_B_OUTCOME_COPY[r.outcome].heading}`,
                ]),
              ]),
              el('h4', { className: 'drill-result-outcome-title' }, [
                SCENARIO_B_OUTCOME_COPY[r.outcome].heading,
              ]),
              el('p', { className: 'drill-result-meaning' }, [
                SCENARIO_B_OUTCOME_COPY[r.outcome].meaning,
              ]),
              el(
                'div',
                { className: 'drill-flag-row', 'aria-label': 'Detection and stopping flags' },
                [
                  el('span', {
                    className: `drill-chip ${r.stopped ? 'drill-chip-ok' : 'drill-chip-danger'}`,
                  }, [`Stopped: ${r.stopped ? 'Yes' : 'No'}`]),
                  el('span', {
                    className: `drill-chip ${r.detected ? 'drill-chip-warn' : 'drill-chip-neutral'}`,
                  }, [`Detected: ${r.detected ? 'Yes' : 'No'}`]),
                ],
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Deciding control']),
              el('p', { className: 'drill-deciding-value' }, [
                r.decidingControl
                  ? SCENARIO_B_DECIDING_CONTROL_COPY[r.decidingControl]
                  : SCENARIO_B_DECIDING_CONTROL_COPY.none,
              ]),
              r.detected
                ? el('p', { className: 'drill-decoy-line' }, [SCENARIO_B_DECOY_RESULT_COPY.hitRecorded])
                : null,
              r.outcome === 'Caught but continued'
                ? el('p', { className: 'drill-decoy-line' }, [
                    SCENARIO_B_DECOY_RESULT_COPY.detectedButContinued,
                  ])
                : null,
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Auditor findings and fix']),
              el('div', { className: 'drill-finding-list' }, [
                r.primaryFindingId ? renderFindingBlockB(r.primaryFindingId, 'Primary') : null,
                r.primaryFindingId && r.secondaryFindingId
                  ? renderFindingBlockB(r.secondaryFindingId, 'Secondary')
                  : null,
                r.primaryFindingId
                  ? el('p', { className: 'drill-muted drill-auditor-note' }, [
                      'Matches findings in the synthetic tenant in ',
                      el(
                        'button',
                        {
                          type: 'button',
                          className: 'drill-inline-link',
                          onclick: callbacks.onOpenAudit,
                        },
                        [AUDITOR_LINK.label],
                      ),
                      '.',
                    ])
                  : null,
                r.decidingControl === 'autoContainment'
                  ? el('div', { className: 'drill-fact-box' }, [
                      el('p', { className: 'drill-fact-box-heading' }, [
                        SCENARIO_B_NO_AUDITOR_FINDING_COPY.autoContainment.heading,
                      ]),
                      el('p', { className: 'drill-finding-fix' }, [
                        SCENARIO_B_NO_AUDITOR_FINDING_COPY.autoContainment.fix,
                      ]),
                    ])
                  : null,
                r.detected
                  ? el('div', { className: 'drill-fact-box' }, [
                      el('p', { className: 'drill-fact-box-heading' }, [
                        SCENARIO_B_NO_AUDITOR_FINDING_COPY.decoyCredential.heading,
                      ]),
                      el('p', { className: 'drill-finding-fix' }, [
                        SCENARIO_B_NO_AUDITOR_FINDING_COPY.decoyCredential.fix,
                      ]),
                    ])
                  : null,
              ]),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Key takeaways']),
              el(
                'ul',
                { className: 'drill-debrief-list' },
                SCENARIO_B_DEBRIEF_NOTES.map((note) => el('li', {}, [note])),
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Sources']),
              el('p', { className: 'drill-muted drill-source-note' }, [SIMULATION_LABEL]),
              el(
                'ul',
                { className: 'drill-source-list' },
                SCENARIO_B_SOURCE_LINKS.map((src) =>
                  el('li', {}, [
                    el(
                      'a',
                      { href: src.href, target: '_blank', rel: 'noopener noreferrer' },
                      [src.label],
                    ),
                  ]),
                ),
              ),
            ]),

            el('div', { className: 'drill-result-block drill-result-actions' }, [
              el(
                'button',
                { type: 'button', className: 'ghost', onclick: handleChangeSwitches },
                ['Change a switch and run again'],
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  onclick: () => selectScenario('C', true),
                },
                ['Try Scenario C: Helpdesk reset'],
              ),
            ]),
          ],
        ),
      ]),
    ];
  } else if (state.activeRun && state.activeRun.scenario === 'C') {
    const r = state.activeRun.result;
    const tone = outcomeTone(r.outcome);
    timelineHeadingEl = el('h3', { id: 'drill-timeline-heading', tabindex: '-1' }, ['Timeline']);

    runOutputNodes = [
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-timeline-heading' }, [
        timelineHeadingEl,
        el('p', { className: 'drill-muted' }, [
          'Fixed order of events for this run. Each step is marked in text as went ahead, stopped or detected.',
        ]),
        el(
          'ol',
          { className: 'drill-timeline-list' },
          r.steps.map((step) =>
            el('li', { className: stepItemClass(step.state) }, [
              el('div', { className: 'drill-timeline-header' }, [
                el('div', { className: 'drill-timeline-title-group' }, [
                  el('span', { className: 'drill-timeline-step-num mono' }, [
                    `Step ${step.stepNumber}`,
                  ]),
                  el('h4', { className: 'drill-timeline-step-title' }, [
                    SCENARIO_C_STEP_TITLES[step.id],
                  ]),
                ]),
                el('span', { className: stepStateChipClass(step.state) }, [step.state]),
              ]),
              el('p', { className: 'drill-timeline-detail' }, [
                SCENARIO_C_STEP_DETAILS[step.detailKey],
              ]),
            ]),
          ),
        ),
      ]),
      el('section', { className: 'drill-section', 'aria-labelledby': 'drill-result-heading' }, [
        el('h3', { id: 'drill-result-heading' }, ['Result card']),
        el(
          'article',
          {
            className: `drill-result-card drill-result-card-${tone}`,
            'data-drill-outcome': r.outcome,
            'aria-label': `Outcome: ${SCENARIO_C_OUTCOME_COPY[r.outcome].heading}`,
            'aria-live': 'polite',
          },
          [
            el('div', { className: 'drill-result-header' }, [
              el('div', {}, [
                el('span', { className: `drill-chip drill-chip-${tone}` }, [
                  `Outcome: ${SCENARIO_C_OUTCOME_COPY[r.outcome].heading}`,
                ]),
              ]),
              el('h4', { className: 'drill-result-outcome-title' }, [
                SCENARIO_C_OUTCOME_COPY[r.outcome].heading,
              ]),
              el('p', { className: 'drill-result-meaning' }, [
                SCENARIO_C_OUTCOME_COPY[r.outcome].meaning,
              ]),
              el(
                'div',
                { className: 'drill-flag-row', 'aria-label': 'Detection and stopping flags' },
                [
                  el('span', {
                    className: `drill-chip ${r.stopped ? 'drill-chip-ok' : 'drill-chip-danger'}`,
                  }, [`Stopped: ${r.stopped ? 'Yes' : 'No'}`]),
                  el('span', {
                    className: `drill-chip ${r.detected ? 'drill-chip-warn' : 'drill-chip-neutral'}`,
                  }, [`Detected: ${r.detected ? 'Yes' : 'No'}`]),
                ],
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Deciding control']),
              el('p', { className: 'drill-deciding-value' }, [
                r.decidingControl
                  ? SCENARIO_C_DECIDING_CONTROL_COPY[r.decidingControl]
                  : SCENARIO_C_DECIDING_CONTROL_COPY.none,
              ]),
              r.detected
                ? el('p', { className: 'drill-decoy-line' }, [
                    SCENARIO_C_ALERT_RESULT_COPY.alertRecorded,
                  ])
                : null,
              r.outcome === 'Caught but continued'
                ? el('p', { className: 'drill-decoy-line' }, [
                    SCENARIO_C_ALERT_RESULT_COPY.detectedButContinued,
                  ])
                : null,
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Helpdesk Reset Guard']),
              el('div', { className: 'drill-guard-callout' }, [
                el('p', { className: 'drill-fact-box-heading' }, [
                  SCENARIO_C_HELPDESK_GUARD_COPY.heading,
                ]),
                el('p', {}, [SCENARIO_C_HELPDESK_GUARD_COPY.detail]),
                el('p', { className: 'drill-muted drill-guard-note' }, [
                  SCENARIO_C_HELPDESK_GUARD_COPY.noFindingNote,
                ]),
                el('div', { className: 'drill-guard-callout-action' }, [
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'primary',
                      onclick: callbacks.onOpenAudit,
                    },
                    [SCENARIO_C_HELPDESK_GUARD_COPY.linkLabel],
                  ),
                ]),
              ]),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Key takeaways']),
              el(
                'ul',
                { className: 'drill-debrief-list' },
                SCENARIO_C_DEBRIEF_NOTES.map((note) => el('li', {}, [note])),
              ),
            ]),

            el('div', { className: 'drill-result-block' }, [
              el('h4', {}, ['Sources']),
              el('p', { className: 'drill-muted drill-source-note' }, [SIMULATION_LABEL]),
              el(
                'ul',
                { className: 'drill-source-list' },
                SCENARIO_C_SOURCE_LINKS.map((src) =>
                  el('li', {}, [
                    el(
                      'a',
                      { href: src.href, target: '_blank', rel: 'noopener noreferrer' },
                      [src.label],
                    ),
                  ]),
                ),
              ),
            ]),

            el('div', { className: 'drill-result-block drill-result-actions' }, [
              el(
                'button',
                { type: 'button', className: 'ghost', onclick: handleChangeSwitches },
                ['Change a switch and run again'],
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'ghost',
                  onclick: () => selectScenario('A', true),
                },
                ['Back to Scenario A: Poisoned ticket'],
              ),
            ]),
          ],
        ),
      ]),
    ];
  }

  const completedCount = (['A', 'B', 'C'] as const).filter(
    (id) => state.lastOutcomes[id] !== undefined,
  ).length;
  const stoppedCount = (['A', 'B', 'C'] as const).filter((id) => {
    const out = state.lastOutcomes[id];
    return out === 'Blocked' || out === 'Caught by the decoy';
  }).length;

  const sessionReviewSection = el(
    'section',
    {
      className: 'drill-session-review',
      'data-drill-session-review': 'true',
      'aria-labelledby': 'drill-session-heading',
    },
    [
      el('div', { className: 'drill-session-head' }, [
        el('div', {}, [
          el('p', { className: 'drill-kicker mono' }, ['Session review']),
          el('h3', { id: 'drill-session-heading', className: 'drill-session-title' }, [
            completedCount === 3
              ? 'All 3 Severn Valley drills completed'
              : `Drill progress (${completedCount}/3 scenarios tested)`,
          ]),
        ]),
        el('span', { className: 'drill-chip drill-chip-info mono' }, [
          `Stopped: ${stoppedCount}/3`,
        ]),
      ]),
      el(
        'div',
        { className: 'drill-session-grid' },
        SCENARIO_TABS.map((tab) => {
          const outcome = state.lastOutcomes[tab.id];
          const tone = outcome ? outcomeTone(outcome) : null;
          return el('div', { className: 'drill-session-card' }, [
            el('div', { className: 'drill-session-card-head' }, [
              el('span', { className: 'mono drill-session-code' }, [tab.shortCode]),
              el('span', {
                className: tone ? `drill-chip drill-chip-${tone}` : 'drill-chip drill-chip-neutral',
              }, [outcome ?? 'Not run yet']),
            ]),
            el('p', { className: 'drill-session-card-label' }, [tab.label]),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost drill-session-jump',
                onclick: () => selectScenario(tab.id, true),
              },
              [state.activeScenario === tab.id ? 'Viewing now' : `Open ${tab.shortCode}`],
            ),
          ]);
        }),
      ),
      completedCount > 0
        ? el('div', { className: 'drill-session-actions' }, [
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                'data-drill-action': 'reset-all',
                onclick: handleResetAll,
              },
              ['Reset all scenarios'],
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'ghost',
                onclick: callbacks.onBackToHub,
              },
              ['Back to Hub'],
            ),
          ])
        : null,
    ],
  );

  const tabsContainer = el(
    'div',
    {
      className: 'drill-scenario-tabs',
      role: 'tablist',
      'aria-labelledby': 'drill-selector-heading',
    },
    SCENARIO_TABS.map((tab, index) => {
      const selected = state.activeScenario === tab.id;
      const recordedOutcome = state.lastOutcomes[tab.id];
      const tabBtn = el(
        'button',
        {
          id: `drill-tab-${tab.id}`,
          type: 'button',
          role: 'tab',
          'aria-selected': String(selected),
          'aria-controls': 'drill-scenario-panel',
          tabindex: selected ? '0' : '-1',
          'data-drill-tab': tab.id,
          className: selected ? 'drill-scenario-tab drill-scenario-tab-active' : 'drill-scenario-tab',
          onclick: () => selectScenario(tab.id, false),
          onkeydown: (event: KeyboardEvent) => {
            let nextIndex: number | null = null;
            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
              nextIndex = (index + 1) % SCENARIO_TABS.length;
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
              nextIndex = (index - 1 + SCENARIO_TABS.length) % SCENARIO_TABS.length;
            } else if (event.key === 'Home') {
              nextIndex = 0;
            } else if (event.key === 'End') {
              nextIndex = SCENARIO_TABS.length - 1;
            }
            if (nextIndex !== null) {
              event.preventDefault();
              selectScenario(SCENARIO_TABS[nextIndex].id, true);
            }
          },
        },
        [
          el('span', { className: 'drill-tab-label' }, [tab.label]),
          recordedOutcome
            ? el('span', { className: 'drill-tab-status mono' }, [recordedOutcome])
            : null,
        ],
      );
      tabButtonEls[tab.id] = tabBtn;
      return tabBtn;
    }),
  );

  const screenRoot = el('div', { className: 'screen-workbench drill-workbench', 'data-screen': 'practice' }, [
    el('div', { className: 'title-topbar' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'ghost',
          onclick: callbacks.onBackToHub,
        },
        ['Back to Hub'],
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
        [callbacks.theme === 'dark' ? 'Light Theme' : 'Dark Theme'],
      ),
    ]),

    el('div', { className: 'drill-column' }, [
      el(
        'div',
        { className: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
        [announcementText],
      ),

      el('div', { className: 'section-intro drill-page-intro' }, [
        el('span', { className: 'console-eyebrow' }, ['Practice Mode // ?mode=drill']),
        el('h1', { className: 'page-heading' }, ['Practice (Identity Drill)']),
        el('p', { className: 'drill-simulation-banner', role: 'note' }, [SIMULATION_LABEL]),
      ]),

      el('nav', { className: 'drill-selector', 'aria-label': 'Choose a drill scenario' }, [
        el('p', { className: 'drill-selector-label', id: 'drill-selector-heading' }, [
          'Choose a scenario',
        ]),
        tabsContainer,
      ]),

      el(
        'div',
        {
          id: 'drill-scenario-panel',
          role: 'tabpanel',
          'aria-labelledby': `drill-tab-${state.activeScenario}`,
          'data-active-scenario': state.activeScenario,
        },
        [renderScenarioIntro(state.activeScenario), controlsSection, ...runOutputNodes],
      ),

      sessionReviewSection,
    ]),
  ]);

  if (state.pendingFocusTarget && typeof requestAnimationFrame === 'function') {
    const target = state.pendingFocusTarget;
    state.pendingFocusTarget = null;
    requestAnimationFrame(() => {
      if (target === 'timeline') {
        safeFocusAndScroll(timelineHeadingEl, false);
      } else if (target === 'controls') {
        safeFocusAndScroll(controlsHeadingEl, true);
      } else if (target === 'tab') {
        safeFocusAndScroll(tabButtonEls[state.activeScenario] ?? null, true);
      }
    });
  } else {
    state.pendingFocusTarget = null;
  }

  return screenRoot;
}
