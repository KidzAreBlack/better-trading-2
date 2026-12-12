import {storage} from './ext';
import {emit, on, uniqueId} from './util';
import {recommendTitle} from './search-panel';
import {isOwnSearchClick} from '../features/next-page';
import {currentLocation, sameLocation, type TradeLocation, type TradeSiteVersion} from './trade-location';

export interface HistoryEntry {
  id: string;
  title: string; // what was searched: item name, or category and rarity
  createdAt: string;
  version: TradeSiteVersion;
  type: string;
  league: string;
  slug: string;
}

const HISTORY_KEY = 'trade-history';
const MAXIMUM_LENGTH = 50; // per game: PoE 1 and PoE 2 each keep their 50 latest searches
const SEARCH_WAIT_MS = 10000;
const CHECK_INTERVAL_MS = 100;

// Every search, from both games (one list, newest first).
const fetchHistory = async (): Promise<HistoryEntry[]> =>
  ((await storage.get<HistoryEntry[]>(HISTORY_KEY)) || []).map((entry) => ({...entry, version: entry.version || '1'}));

// The searches for the game whose trade site is open (PoE 1 or PoE 2), like bookmark folders.
export const fetchVersionHistory = async (): Promise<HistoryEntry[]> => {
  const {version} = currentLocation();
  return (await fetchHistory()).filter((entry) => entry.version === version);
};

// Clears the history of the game whose trade site is open; the other game's is kept.
export const clearHistory = async (): Promise<void> => {
  const {version} = currentLocation();
  const kept = (await fetchHistory()).filter((entry) => entry.version !== version);
  if (kept.length) await storage.set(HISTORY_KEY, kept);
  else await storage.remove(HISTORY_KEY);
  emit('history-change');
};

// Keeps the latest MAXIMUM_LENGTH searches of each game.
const trimPerGame = (entries: HistoryEntry[]): HistoryEntry[] => {
  const counts: Record<string, number> = {};
  return entries.filter((entry) => (counts[entry.version] = (counts[entry.version] || 0) + 1) <= MAXIMUM_LENGTH);
};

const logLocation = async (location: TradeLocation): Promise<void> => {
  const {version, type, league, slug} = location;
  if (!type || !league || !slug) return;

  const entries = await fetchHistory();
  // The same search twice in a row (in this game) is recorded once.
  const latest = entries.find((entry) => entry.version === version);
  if (latest && sameLocation(location, latest)) return;

  entries.unshift({
    id: uniqueId(),
    title: recommendTitle(),
    createdAt: new Date().toISOString(),
    version,
    type,
    league,
    slug,
  });

  await storage.set(HISTORY_KEY, trimPerGame(entries));
  emit('history-change');
};

// History only records searches you run yourself: pressing the Search button,
// or Enter in the search form. Opening a bookmark, a History entry or a link,
// reloading the page, and the extension's own Next 100 are not recorded.
//
// The search is recorded as soon as the site shows it: either the address
// changes to the new search, or (for a search with the same address as before)
// the new results appear.
export const setupHistory = (): void => {
  let waiting: {since: number; from: string} | null = null;

  const record = () => {
    if (!waiting) return;
    waiting = null;
    void logLocation(currentLocation());
  };

  const searched = () => {
    if (isOwnSearchClick) return;

    const started = {since: Date.now(), from: window.location.pathname};
    waiting = started;

    // Watch the address closely right after a search.
    const check = () => {
      if (waiting !== started) return;
      if (window.location.pathname !== started.from) return record();
      if (Date.now() - started.since > SEARCH_WAIT_MS) return record(); // safety net
      window.setTimeout(check, CHECK_INTERVAL_MS);
    };
    window.setTimeout(check, CHECK_INTERVAL_MS);
  };

  document.addEventListener('click', (event) => {
    if ((event.target as Element | null)?.closest?.('.controls .search-btn')) searched();
  }, true);

  document.addEventListener('keydown', (event) => {
    const target = event.target as Element | null;
    if (event.key === 'Enter' && target?.closest?.('.search-panel') && target.matches('input')) searched();
  }, true);

  on('location-change', record);
  on('new-results', record);
};
