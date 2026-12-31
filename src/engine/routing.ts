import type { ScreenId } from './state';

export type HubRouteScreen = 'title' | 'practice' | 'audit' | 'case-files';

/**
 * Resolves the initial screen from a URL query string (read-only, zero network/storage).
 * Supports:
 * - ?mode=drill     -> 'practice'
 * - ?tab=audit      -> 'audit'
 * - ?tab=case-files -> 'case-files'
 * Defaults to 'title' (Hub).
 */
export function resolveInitialScreenFromSearch(search: string): HubRouteScreen {
  const trimmed = search.trim();
  if (!trimmed) return 'title';

  const query = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
  const params = new URLSearchParams(query);
  let mode: string | undefined;
  let tab: string | undefined;

  for (const [key, value] of params.entries()) {
    const normalisedKey = key.trim().toLowerCase();
    const normalisedValue = value.trim().toLowerCase();
    if (normalisedKey === 'mode' && mode === undefined) {
      mode = normalisedValue;
    } else if (normalisedKey === 'tab' && tab === undefined) {
      tab = normalisedValue;
    }
  }

  if (mode === 'drill') return 'practice';
  if (tab === 'audit') return 'audit';
  if (tab === 'case-files') return 'case-files';

  return 'title';
}

export function buildSearchForScreen(screen: ScreenId): string {
  switch (screen) {
    case 'practice':
      return '?mode=drill';
    case 'audit':
      return '?tab=audit';
    case 'case-files':
      return '?tab=case-files';
    default:
      return '';
  }
}

export function syncUrlQueryForScreen(screen: ScreenId): void {
  if (
    typeof window === 'undefined' ||
    !window.history ||
    typeof window.history.replaceState !== 'function'
  ) {
    return;
  }

  try {
    const loc = window.location;
    if (!loc || loc.protocol === 'file:') return;

    const nextSearch = buildSearchForScreen(screen);
    const currentUrl = `${loc.pathname}${loc.search}${loc.hash || ''}`;
    const nextUrl = `${loc.pathname}${nextSearch}${loc.hash || ''}`;

    if (currentUrl !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore history restrictions in sandboxed or non-browser environments
  }
}
