import { getCompanyPack } from '../data/companies';
import { GAME_DATA } from '../data/game-data';
import { CompanyPackId, Mission } from '../data/types';
import { hashSeedString } from './daily';
import { reskinMission } from './reskin';

export const ENDLESS_WAVE_SIZE = 3;
export const ENDLESS_MISSION_ID = -3;

export interface EndlessRiskPressure {
  wave: number;
  multiplier: number;
  minExtraMistakeRisk: number;
  nonBestFloorRisk: number;
  maxBestRiskRelief: number;
  label: string;
}

export interface EndlessCompanyDeck {
  remaining: string[];
  reshuffles: number;
}

export type EndlessEndReason = 'breach' | 'manual' | null;

export interface EndlessShiftState {
  seed: string;
  wave: number;
  companyId: CompanyPackId;
  requestsCleared: number;
  wavesSurvived: number;
  currentStreak: number;
  bestStreak: number;
  ended: boolean;
  endedReason: EndlessEndReason;
  currentWaveRequestIds: string[];
  mission: Mission;
  decks: Partial<Record<CompanyPackId, EndlessCompanyDeck>>;
  recentRequestIds: string[];
  prngState: number;
}

let generatedShiftCounter = 0;

/**
 * Generates a compact, readable shift seed with zero browser storage or network calls.
 */
export function generateEndlessSeed(): string {
  generatedShiftCounter += 1;
  let hex = '';
  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(4);
    globalThis.crypto.getRandomValues(bytes);
    hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } else {
    const mixed = hashSeedString(`endless-shift:${Date.now()}:${generatedShiftCounter}`);
    hex = mixed.toString(16).padStart(8, '0').toUpperCase();
  }
  return `SHIFT-${hex.slice(0, 6)}`;
}

export function normaliseEndlessSeed(seedOverride?: string): string {
  const trimmed = seedOverride?.trim();
  if (trimmed) return trimmed;
  return generateEndlessSeed();
}

/**
 * Escalates companies across waves:
 * - Wave 1: Severn Valley Logistics
 * - Wave 2: Taff Vale Housing
 * - Wave 3: North Quay Payments
 * - Wave 4+: Cambrian Water
 */
export function getEndlessCompanyForWave(wave: number): CompanyPackId {
  if (wave <= 1) return 'severn-valley-logistics';
  if (wave === 2) return 'taff-vale-housing';
  if (wave === 3) return 'north-quay-payments';
  return 'cambrian-water';
}

/**
 * Rising risk pressure as waves progress.
 */
export function getEndlessRiskPressure(wave: number): EndlessRiskPressure {
  const safeWave = Math.max(1, Math.floor(wave));
  if (safeWave === 1) {
    return {
      wave: 1,
      multiplier: 1.0,
      minExtraMistakeRisk: 0,
      nonBestFloorRisk: 0,
      maxBestRiskRelief: 10,
      label: 'Standard (1.0x)',
    };
  }
  if (safeWave === 2) {
    return {
      wave: 2,
      multiplier: 1.25,
      minExtraMistakeRisk: 1,
      nonBestFloorRisk: 0,
      maxBestRiskRelief: 10,
      label: 'Elevated (1.25x)',
    };
  }
  if (safeWave === 3) {
    return {
      wave: 3,
      multiplier: 1.5,
      minExtraMistakeRisk: 2,
      nonBestFloorRisk: 1,
      maxBestRiskRelief: 4,
      label: 'High (1.5x)',
    };
  }
  const extraWaves = safeWave - 4;
  const multiplier = Number((1.75 + extraWaves * 0.25).toFixed(2));
  const minExtraMistakeRisk = 3 + extraWaves;
  const nonBestFloorRisk = Math.min(2 + extraWaves, 6);
  const maxBestRiskRelief = Math.max(0, 2 - Math.floor(extraWaves / 2));
  return {
    wave: safeWave,
    multiplier,
    minExtraMistakeRisk,
    nonBestFloorRisk,
    maxBestRiskRelief,
    label: `Critical (${multiplier}x)`,
  };
}

/**
 * Collects all unique request IDs playable by a company pack (including Cambrian Water OT cases).
 */
export function getEndlessRequestPool(companyId: CompanyPackId): string[] {
  const company = getCompanyPack(companyId);
  const seen = new Set<string>();
  const ids: string[] = [];

  for (const planNum of company.missionIds) {
    const rawMission = GAME_DATA.missions.find((m) => m.planNumber === planNum);
    if (!rawMission) continue;
    const mission = reskinMission(rawMission, company);
    for (const reqId of mission.requestIds) {
      if (!seen.has(reqId)) {
        seen.add(reqId);
        ids.push(reqId);
      }
    }
  }

  return ids;
}

function nextPrngStep(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  return { value, nextState };
}

function shufflePool(
  items: string[],
  prngState: number
): { shuffled: string[]; prngState: number } {
  const shuffled = [...items];
  let state = prngState;
  for (let i = shuffled.length - 1; i > 0; i--) {
    const step = nextPrngStep(state);
    state = step.nextState;
    const j = Math.floor(step.value * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return { shuffled, prngState: state };
}

function buildEndlessWaveMission(
  wave: number,
  companyId: CompanyPackId,
  requestIds: string[],
  seed: string
): Mission {
  const company = getCompanyPack(companyId);
  const pressure = getEndlessRiskPressure(wave);

  return {
    id: ENDLESS_MISSION_ID,
    planNumber: 0,
    week: wave,
    dayLabel: `Wave ${wave}`,
    title: `Endless Mode - Wave ${wave} (${company.name})`,
    shortTitle: `Wave ${wave}`,
    compactTitle: `W${wave}`,
    threatLabel: `Risk Pressure ${pressure.label}`,
    severity: wave >= 4 ? 'critical' : wave >= 2 ? 'high' : 'elevated',
    stakes: `Continuous shift at ${company.name} (Seed ${seed}). Risk pressure is ${pressure.label}.`,
    boardExpects:
      'Keep your streak of best calls going, manage rising risk pressure, and avoid a breach at 100 risk.',
    briefing: `Wave ${wave} at ${company.name}. Three live requests with risk pressure ${pressure.label}.`,
    closing: `Wave ${wave} cleared.`,
    requestIds: [...requestIds],
  };
}

function refillCompanyDeck(
  shift: EndlessShiftState,
  companyId: CompanyPackId,
  isReshuffle: boolean
): EndlessCompanyDeck {
  const pool = getEndlessRequestPool(companyId);
  const { shuffled, prngState } = shufflePool(pool, shift.prngState);
  shift.prngState = prngState;

  const lastId = shift.recentRequestIds[shift.recentRequestIds.length - 1];
  const recentSet = new Set(shift.recentRequestIds);

  if (shuffled.length > 1 && lastId && recentSet.has(shuffled[0])) {
    let swapIdx = shuffled.findIndex((id, idx) => idx > 0 && !recentSet.has(id));
    if (swapIdx === -1) {
      swapIdx = shuffled.findIndex((id, idx) => idx > 0 && id !== lastId);
    }
    if (swapIdx > 0) {
      [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
    }
  }

  const prevReshuffles = shift.decks[companyId]?.reshuffles ?? 0;
  const deck: EndlessCompanyDeck = {
    remaining: shuffled,
    reshuffles: isReshuffle ? prevReshuffles + 1 : prevReshuffles,
  };
  shift.decks[companyId] = deck;
  return deck;
}

function drawOneRequestForCompany(
  shift: EndlessShiftState,
  companyId: CompanyPackId,
  waveChosen: Set<string>
): string {
  let deck = shift.decks[companyId];
  if (!deck) {
    deck = refillCompanyDeck(shift, companyId, false);
  } else if (deck.remaining.length === 0) {
    deck = refillCompanyDeck(shift, companyId, true);
  }

  const lastId = shift.recentRequestIds[shift.recentRequestIds.length - 1];
  const recentSet = new Set(shift.recentRequestIds);

  let pickIndex = deck.remaining.findIndex(
    (id) => !waveChosen.has(id) && !recentSet.has(id)
  );
  if (pickIndex === -1) {
    pickIndex = deck.remaining.findIndex((id) => !waveChosen.has(id) && id !== lastId);
  }
  if (pickIndex === -1) {
    pickIndex = deck.remaining.findIndex((id) => !waveChosen.has(id));
  }
  if (pickIndex === -1) {
    // Remaining items all clash with current wave; reshuffle and pick cleanly
    deck = refillCompanyDeck(shift, companyId, true);
    pickIndex = deck.remaining.findIndex((id) => !waveChosen.has(id) && id !== lastId);
    if (pickIndex === -1) {
      pickIndex = deck.remaining.findIndex((id) => !waveChosen.has(id));
    }
    if (pickIndex === -1) {
      pickIndex = 0;
    }
  }

  const [picked] = deck.remaining.splice(pickIndex, 1);
  waveChosen.add(picked);
  shift.recentRequestIds.push(picked);
  if (shift.recentRequestIds.length > ENDLESS_WAVE_SIZE) {
    shift.recentRequestIds.shift();
  }
  return picked;
}

/**
 * Draws the next wave of 3 requests for the wave's escalated company without immediate repeats.
 */
export function prepareEndlessWave(shift: EndlessShiftState, wave: number): EndlessShiftState {
  const safeWave = Math.max(1, Math.floor(wave));
  const companyId = getEndlessCompanyForWave(safeWave);
  const waveChosen = new Set<string>();
  const requestIds: string[] = [];

  for (let i = 0; i < ENDLESS_WAVE_SIZE; i++) {
    requestIds.push(drawOneRequestForCompany(shift, companyId, waveChosen));
  }

  shift.wave = safeWave;
  shift.companyId = companyId;
  shift.currentWaveRequestIds = requestIds;
  shift.mission = buildEndlessWaveMission(safeWave, companyId, requestIds, shift.seed);
  return shift;
}

/**
 * Creates a fresh deterministic Endless shift starting at Wave 1 (Severn Valley Logistics).
 * Seed may be overridden in tests; nothing is stored.
 */
export function createEndlessShift(seedOverride?: string): EndlessShiftState {
  const seed = normaliseEndlessSeed(seedOverride);
  const initialPrngState = hashSeedString(`agent-gate-endless-v1:${seed}`);

  const shift: EndlessShiftState = {
    seed,
    wave: 1,
    companyId: 'severn-valley-logistics',
    requestsCleared: 0,
    wavesSurvived: 0,
    currentStreak: 0,
    bestStreak: 0,
    ended: false,
    endedReason: null,
    currentWaveRequestIds: [],
    mission: buildEndlessWaveMission(1, 'severn-valley-logistics', [], seed),
    decks: {},
    recentRequestIds: [],
    prngState: initialPrngState,
  };

  return prepareEndlessWave(shift, 1);
}
