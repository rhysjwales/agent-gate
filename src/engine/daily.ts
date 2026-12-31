import { COMPANY_PACKS } from '../data/companies';
import { GAME_DATA } from '../data/game-data';
import { CompanyPackId, Mission } from '../data/types';
import { reskinMission } from './reskin';

export const DAILY_CHALLENGE_REQUEST_COUNT = 5;
export const DAILY_MISSION_ID = -2;

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface DailyChallengeSet {
  dateKey: string;
  displayDate: string;
  companyId: CompanyPackId;
  requestIds: string[];
  mission: Mission;
}

/**
 * Formats a Date in Europe/London as YYYY-MM-DD (no browser storage or network).
 */
export function getTodayUkDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value || '2027';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

export function formatUkDateDisplay(dateKey: string): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) return dateKey;
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return dateKey;

  const utcMidday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (Number.isNaN(utcMidday.getTime())) return dateKey;

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utcMidday);
}

/**
 * Deterministic 32-bit FNV-1a hash with avalanche mixing so consecutive dates diverge cleanly.
 */
export function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) || 1;
}

/**
 * Small deterministic PRNG (Mulberry32) returning numbers in [0, 1).
 */
export function createSeededPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

function resolveDateKey(dateOverride?: string): string {
  const trimmed = dateOverride?.trim();
  if (trimmed && DATE_KEY_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return getTodayUkDateString();
}

/**
 * Builds the deterministic Daily Challenge set for a UK date (YYYY-MM-DD).
 * An optional dateOverride may be passed for tests; nothing is stored.
 */
export function createDailyChallenge(dateOverride?: string): DailyChallengeSet {
  const dateKey = resolveDateKey(dateOverride);
  const displayDate = formatUkDateDisplay(dateKey);
  const seed = hashSeedString(`agent-gate-daily-v1:${dateKey}`);
  const rng = createSeededPrng(seed);

  const playableCompanies = COMPANY_PACKS.filter((c) => c.playable);
  const company =
    playableCompanies[Math.floor(rng() * playableCompanies.length)] || COMPANY_PACKS[0];

  const companyMissions = company.missionIds
    .map((planNum) => GAME_DATA.missions.find((m) => m.planNumber === planNum))
    .filter((m): m is Mission => Boolean(m))
    .map((m) => reskinMission(m, company));

  const shuffledMissions = [...companyMissions];
  for (let i = shuffledMissions.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledMissions[i], shuffledMissions[j]] = [shuffledMissions[j], shuffledMissions[i]];
  }

  const requestIds: string[] = [];
  const seen = new Set<string>();

  for (const mission of shuffledMissions) {
    if (requestIds.length >= DAILY_CHALLENGE_REQUEST_COUNT) break;
    const candidates = mission.requestIds.filter((id) => !seen.has(id));
    if (candidates.length === 0) continue;
    const chosen = candidates[Math.floor(rng() * candidates.length)];
    seen.add(chosen);
    requestIds.push(chosen);
  }

  if (requestIds.length < DAILY_CHALLENGE_REQUEST_COUNT) {
    const remaining = companyMissions
      .flatMap((m) => m.requestIds)
      .filter((id) => !seen.has(id));
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
    }
    for (const id of remaining) {
      if (requestIds.length >= DAILY_CHALLENGE_REQUEST_COUNT) break;
      seen.add(id);
      requestIds.push(id);
    }
  }

  const mission: Mission = {
    id: DAILY_MISSION_ID,
    planNumber: 0,
    week: 1,
    dayLabel: 'Daily Challenge',
    title: `Daily Challenge (${dateKey})`,
    shortTitle: dateKey,
    compactTitle: 'Daily',
    threatLabel: 'Seeded 5-Case Set',
    severity: 'elevated',
    stakes: `Five seeded cases for ${displayDate} at ${company.name}.`,
    boardExpects:
      'Check the clues, question Sentry if needed, and keep the company safe without blocking daily work.',
    briefing: `Today's seeded 5-case challenge at ${company.name} (${dateKey}).`,
    closing: 'Daily Challenge complete.',
    requestIds,
  };

  return {
    dateKey,
    displayDate,
    companyId: company.id,
    requestIds,
    mission,
  };
}
