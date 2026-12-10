import {local, storage} from './ext';
import {fetchQuickFilters, isQuickFilter, saveQuickFilters} from './quick-filter-store';
import {exportSettings, importSettings} from './settings';
import {searchKey} from './search-link';
import {base64Decode, base64Encode, emit, uniqueId} from './util';
import type {TradeSiteVersion} from './trade-location';

// Same data shapes and storage keys as the original Better Trading.
export interface BookmarkLocation {
  version: TradeSiteVersion;
  type: string;
  slug: string;
}

export interface BookmarkTrade {
  id?: string;
  title: string;
  location: BookmarkLocation;
  completedAt: string | null;
  // Live search alert sound for this search (unset: the default from Settings).
  sound?: string;
}

export interface BookmarkFolder {
  id?: string;
  title: string;
  version: TradeSiteVersion;
  icon: string | null;
  archivedAt: string | null;
}

const FOLDERS_KEY = 'bookmark-folders';
const TRADES_KEY = 'bookmark-trades';
const EXPANSION_KEY = 'bookmark-folders-expansion';
const BUILD_KEY = 'bookmark-build';


// Where a folder made by "Add build" came from, so it can be imported again later.
export interface BuildSource {
  input: string; // the pasted pobb.in link or Path of Building code
  setTitle?: string;
  minPercent: number;
  title: string; // the folder title Add build gave it
}

// Icons offered for folders: currency/item icons, and ascendancies grouped by class.
// Ascendancy portraits are the PoE wikis' avatar images (Grinding Gear Games art). Raider (replaced by
// Warden in 3.25) is no longer offered, but its image is kept so existing folders still show it.
export const FOLDER_ICONS: Record<TradeSiteVersion, {items: string[]; ascendancies: string[][]}> = {
  '1': {
    items: ['alchemy', 'chaos', 'exalt', 'divine', 'mirror', 'card', 'essence', 'fossil', 'map', 'scarab'],
    ascendancies: [
      ['slayer', 'gladiator', 'champion'],
      ['assassin', 'saboteur', 'trickster'],
      ['juggernaut', 'berserker', 'chieftain'],
      ['necromancer', 'elementalist', 'occultist'],
      ['deadeye', 'warden', 'pathfinder'],
      ['guardian', 'hierophant', 'inquisitor'],
      ['ascendant', 'reliquarian', 'luminary'],
    ],
  },
  '2': {
    items: [
      'poe2-alchemy', 'poe2-annul', 'poe2-artificer', 'poe2-augment', 'poe2-chance', 'poe2-chaos', 'poe2-divine',
      'poe2-essence', 'poe2-exalt', 'poe2-gemcutter', 'poe2-glassblower', 'poe2-mirror', 'poe2-regal', 'poe2-rune',
      'poe2-transmute', 'poe2-vaal', 'poe2-waystone', 'poe2-wisdom',
    ],
    ascendancies: [
      ['poe2-titan', 'poe2-warbringer', 'poe2-smith-of-kitava'],
      ['poe2-chronomancer', 'poe2-stormweaver', 'poe2-disciple-of-varashta'],
      ['poe2-deadeye', 'poe2-pathfinder'],
      ['poe2-ritualist', 'poe2-amazon', 'poe2-spirit-walker'],
      ['poe2-invoker', 'poe2-acolyte-of-chayula', 'poe2-martial-artist'],
      ['poe2-witch-hunter', 'poe2-gemling-legionnaire', 'poe2-tactician'],
      ['poe2-infernalist', 'poe2-blood-mage', 'poe2-lich'],
      ['poe2-oracle', 'poe2-shaman'],
    ],
  },
};

// ---- Folders and trades ------------------------------------------------------

export const fetchFolders = async (): Promise<BookmarkFolder[]> => {
  const folders = (await storage.get<Partial<BookmarkFolder>[]>(FOLDERS_KEY)) || [];

  return folders.map((folder) => ({version: '1', icon: null, title: '', archivedAt: null, ...folder}));
};

export const fetchTrades = async (folderId: string): Promise<BookmarkTrade[]> => {
  const trades = (await storage.get<BookmarkTrade[]>(`${TRADES_KEY}--${folderId}`)) || [];

  return trades.map((trade) => ({...trade, location: {...trade.location, version: trade.location.version || '1'}}));
};

// Names are saved without spaces at the start or end ("Behemoth " → "Behemoth").
const tidyTitle = (title: string) => title.replace(/\s+/g, ' ').trim();

export const saveFolders = async (folders: BookmarkFolder[]): Promise<void> => {
  await storage.set(FOLDERS_KEY, folders.map((folder) => ({...folder, title: tidyTitle(folder.title)})));
  emit('bookmarks-change');
};

export const saveTrades = async (trades: BookmarkTrade[], folderId: string): Promise<void> => {
  await storage.set(
    `${TRADES_KEY}--${folderId}`,
    trades.map((trade) => ({...trade, title: tidyTitle(trade.title), id: trade.id || uniqueId()}))
  );
  emit('bookmarks-change');
};

export const saveFolder = async (folder: BookmarkFolder, options: {moveToEnd?: boolean} = {}): Promise<string> => {
  const folders = await fetchFolders();
  const id = folder.id || uniqueId();
  let updated: BookmarkFolder[];

  if (!folder.id) {
    updated = [...folders, {...folder, id}];
  } else {
    updated = folders.map((existing) => (existing.id === id ? {...existing, ...folder} : existing));
    if (options.moveToEnd) updated = [...updated.filter((f) => f.id !== id), ...updated.filter((f) => f.id === id)];
  }

  await saveFolders(updated);

  return id;
};

export const saveTrade = async (trade: BookmarkTrade, folderId: string): Promise<void> => {
  const trades = await fetchTrades(folderId);
  const updated = trade.id
    ? trades.map((existing) => (existing.id === trade.id ? {...existing, ...trade} : existing))
    : [...trades, {...trade, id: uniqueId()}];

  await saveTrades(updated, folderId);
};

export const fetchBuildSource = (folderId: string): Promise<BuildSource | null> => storage.get<BuildSource>(`${BUILD_KEY}--${folderId}`);

export const saveBuildSource = (folderId: string, source: BuildSource): Promise<void> => storage.set(`${BUILD_KEY}--${folderId}`, source);

export const deleteFolder = async (folderId: string): Promise<void> => {
  await storage.remove(`${TRADES_KEY}--${folderId}`);
  await storage.remove(`${BUILD_KEY}--${folderId}`);
  await saveFolders((await fetchFolders()).filter((folder) => folder.id !== folderId));
};

export const deleteTrade = async (tradeId: string, folderId: string): Promise<void> => {
  await saveTrades((await fetchTrades(folderId)).filter((trade) => trade.id !== tradeId), folderId);
};

// The bookmark for this search, and the folder it's in. Active folders first, then archived ones;
// among several matches, the first by name.
export const findTradeEntryByLocation = async (location: {
  version: TradeSiteVersion;
  type: string | null;
  slug: string | null;
}): Promise<{trade: BookmarkTrade; folderId: string} | null> => {
  if (!location.type || !location.slug) return null;

  const folders = await fetchFolders();
  const active: {trade: BookmarkTrade; folderId: string}[] = [];
  const archived: {trade: BookmarkTrade; folderId: string}[] = [];
  // Bookmarks are saved without a trade mode, so compare the searches with the mode left out.
  const target = await searchKey(location.slug);

  for (const folder of folders) {
    if (!folder.id) continue;

    for (const trade of await fetchTrades(folder.id)) {
      if (trade.location.version !== location.version || trade.location.type !== location.type) continue;
      if (trade.location.slug === location.slug || (await searchKey(trade.location.slug)) === target) {
        (folder.archivedAt ? archived : active).push({trade, folderId: folder.id});
      }
    }
  }

  const candidates = active.length ? active : archived;
  candidates.sort((a, b) => a.trade.title.localeCompare(b.trade.title));
  return candidates[0] || null;
};

export const findTradeByLocation = async (location: {
  version: TradeSiteVersion;
  type: string | null;
  slug: string | null;
}): Promise<BookmarkTrade | null> => (await findTradeEntryByLocation(location))?.trade || null;

// ---- Which folders are open (per browser) -------------------------------------

export const getExpandedFolderIds = (): string[] => (local.get(EXPANSION_KEY) || '').split(',').filter(Boolean);

export const setExpandedFolderIds = (ids: string[]): void => local.set(EXPANSION_KEY, ids.join(','));

// ---- Export / import of one folder (same string format as the original) -------

interface ExportedFolder {
  icn: string | null;
  tit: string;
  ver?: TradeSiteVersion;
  trs: {tit: string; loc: string; snd?: string}[];
}

export const serializeFolder = (folder: BookmarkFolder, trades: BookmarkTrade[]): string => {
  const payload: ExportedFolder = {
    icn: folder.icon,
    tit: folder.title,
    ver: folder.version,
    trs: trades.map((trade) => ({
      tit: trade.title,
      loc: `${trade.location.version}:${trade.location.type}:${trade.location.slug}`,
      ...(trade.sound ? {snd: trade.sound} : {}),
    })),
  };

  return `3:${base64Encode(JSON.stringify(payload))}`;
};

export const deserializeFolder = (serialized: string): [BookmarkFolder, BookmarkTrade[]] | null => {
  try {
    const text = serialized.trim();
    const exportVersion = text.startsWith('3:') ? 3 : text.startsWith('2:') ? 2 : 1;
    const payload: ExportedFolder = JSON.parse(exportVersion >= 2 ? base64Decode(text.slice(2)) : atob(text));

    const folder: BookmarkFolder = {
      version: exportVersion >= 3 && payload.ver ? payload.ver : '1',
      icon: payload.icn || null,
      title: payload.tit,
      archivedAt: null,
    };

    const trades: BookmarkTrade[] = payload.trs.map((trade) => {
      const parts = trade.loc.split(':');
      const [version, type, slug] = exportVersion >= 3 ? parts : ['1', ...parts];

      const restored: BookmarkTrade = {title: trade.tit, completedAt: null, location: {version: version as TradeSiteVersion, type, slug}};
      if (typeof trade.snd === 'string') restored.sound = trade.snd;
      return restored;
    });

    if (typeof folder.title !== 'string') return null;

    return [folder, trades];
  } catch (_error) {
    return null;
  }
};

// ---- Backup file of every folder (same file format as the original) -----------
// Active folders, then archived ones, then (when there are any) your Quick filter presets, then
// your settings. Older versions read only the sections they know, so they still restore the
// bookmarks (and presets).

const SECTION_DELIMITER = '\n--------------------\n';
const QUICK_FILTERS_PREFIX = 'quick-filters:';
const SETTINGS_PREFIX = 'settings:';

export const generateBackup = async (): Promise<string> => {
  const active: string[] = [];
  const archived: string[] = [];

  for (const folder of await fetchFolders()) {
    if (!folder.id) continue;
    (folder.archivedAt ? archived : active).push(serializeFolder(folder, await fetchTrades(folder.id)));
  }

  const sections = [active.join('\n'), archived.join('\n')];
  const quickFilters = await fetchQuickFilters();
  if (quickFilters.length) sections.push(QUICK_FILTERS_PREFIX + base64Encode(JSON.stringify(quickFilters)));
  sections.push(SETTINGS_PREFIX + base64Encode(JSON.stringify(exportSettings())));

  return sections.join(SECTION_DELIMITER);
};

// A backup with no folders and no presets (settings alone don't count): nothing worth saving.
export const isEmptyBackup = (text: string): boolean =>
  !text.split(SECTION_DELIMITER).some((section) => section.trim() && !section.trim().startsWith(SETTINGS_PREFIX));

const restoreSettings = (section: string): number => {
  try {
    return importSettings(JSON.parse(base64Decode(section.trim().slice(SETTINGS_PREFIX.length)))) ? 1 : 0;
  } catch (_error) {
    return 0;
  }
};

// Presets from the file are added after yours; one you already have (same preset) is skipped.
const restoreQuickFilters = async (section: string): Promise<number> => {
  const text = section.trim();
  if (!text.startsWith(QUICK_FILTERS_PREFIX)) return 0;
  try {
    const parsed: unknown = JSON.parse(base64Decode(text.slice(QUICK_FILTERS_PREFIX.length)));
    if (!Array.isArray(parsed)) return 0;
    const current = await fetchQuickFilters();
    const known = new Set(current.map((filter) => filter.id));
    const added = parsed.filter(isQuickFilter).filter((filter) => !known.has(filter.id) && known.add(filter.id));
    if (added.length) await saveQuickFilters([...current, ...added]);
    return added.length;
  } catch (_error) {
    return 0;
  }
};

// How many folders and presets were restored, plus 1 for settings (0: the file had nothing to restore).
export const restoreBackup = async (data: string): Promise<number> => {
  const [activeSection = '', archivedSection = '', ...extraSections] = data.replace(/\r\n/g, '\n').split(SECTION_DELIMITER);
  let restored = 0;

  const restore = async (section: string, archivedAt: string | null) => {
    for (const line of section.split('\n').filter(Boolean)) {
      const result = deserializeFolder(line);
      if (!result) continue;

      const [folder, trades] = result;
      const folderId = await saveFolder({...folder, archivedAt});
      await saveTrades(trades, folderId);
      restored++;
    }
  };

  await restore(activeSection, null);
  await restore(archivedSection, new Date().toUTCString());
  for (const section of extraSections) {
    if (section.trim().startsWith(QUICK_FILTERS_PREFIX)) restored += await restoreQuickFilters(section);
    else if (section.trim().startsWith(SETTINGS_PREFIX)) restored += restoreSettings(section);
  }

  return restored;
};
