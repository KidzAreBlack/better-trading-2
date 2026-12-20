// Runs inside the trade page itself (not the extension's isolated world), because only
// the page can reach the site's search form state: the Vuex store of the trade app
// (since the site moved to Vue 3), or window.app.state on the older site.
//
// The content script asks for a stat filter with a "bt-stat-filter" event; this adds it
// to the search form and answers with "bt-stat-filter-result". Details travel as JSON
// strings, which cross between the two worlds in every browser.

interface StatFilter {
  id: string;
  value: Record<string, unknown>;
  disabled: boolean;
}

interface StatGroup {
  type: string;
  filters: StatFilter[];
  disabled?: boolean;
}

// ---- The search form's state ------------------------------------------------------------

interface SearchForm {
  filters: Record<string, FilterGroupState | undefined>;
  stats: StatGroup[];
  // Runs a change. On the new site it goes through the store's own commit wrapper: the store is
  // in strict mode and would complain about changes made outside its mutations.
  change: <T>(apply: () => T) => T;
}

// The site has moved its search form before (window.app.state on the Vue 2 site, then a Vuex
// store on #trade with Vue 3), so it is looked for in several places, from the most likely:
//   1. the store of the Vue 3 app on #trade (state.persistent);
//   2. the store of a Vue 3 or Vue 2 app on any other element, in case the app moves;
//   3. window.app.state (the older site).
// Where it was found is remembered, and looked for again if it stops working.

/* eslint-disable @typescript-eslint/no-explicit-any */
type FormState = {filters?: Record<string, FilterGroupState | undefined>; stats?: StatGroup[]};
interface Store {
  state?: any;
  _withCommit?: (fn: () => void) => void;
}

const looksLikeForm = (state: any): state is FormState =>
  Boolean(state) && typeof state === 'object' && (Array.isArray(state.stats) || (Boolean(state.filters) && typeof state.filters === 'object'));

// The search form inside a store: its "persistent" part on the Vue 3 site, or the state itself.
const formIn = (store: Store | undefined): FormState | null => {
  if (!store?.state) return null;
  if (looksLikeForm(store.state.persistent)) return store.state.persistent;
  if (looksLikeForm(store.state)) return store.state;
  return null;
};

const storeOf = (element: Element | null): Store | undefined => {
  const node = element as any;
  return node?.__vue_app__?.config?.globalProperties?.$store || node?.__vue__?.$store;
};

const makeForm = (state: FormState, store?: Store): SearchForm => ({
  get filters() {
    return state.filters || (state.filters = {});
  },
  get stats() {
    return state.stats || (state.stats = []);
  },
  // A strict store complains about changes made outside its mutations, so they go through its
  // own commit wrapper (which doesn't pass back what the change returns, so that is kept here).
  change: (apply) => {
    if (typeof store?._withCommit !== 'function') return apply();
    let result!: ReturnType<typeof apply>;
    store._withCommit(() => {
      result = apply();
    });
    return result;
  },
});

let lastFound: Element | null = null;

const findForm = (): SearchForm | null => {
  // 1. #trade or pathofexile2.com's #app (and wherever it was found last time).
  for (const element of [lastFound, document.getElementById('trade'), document.getElementById('app')]) {
    const store = storeOf(element);
    const state = formIn(store);
    if (state) return makeForm(state, store);
  }
  // 2. Any other element holding a Vue app with a store.
  for (const element of document.querySelectorAll('body, body *')) {
    const node = element as any;
    if (!node.__vue_app__ && !node.__vue__) continue;
    const store = storeOf(element);
    const state = formIn(store);
    if (state) {
      lastFound = element;
      return makeForm(state, store);
    }
  }
  // 3. The older site.
  const old = (window as any).app?.state;
  if (looksLikeForm(old)) return makeForm(old);
  return null;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

let warned = false;
const searchForm = (): SearchForm | null => {
  const form = findForm();
  if (!form && !warned) {
    warned = true;
    console.warn('[Better Trading 2] Could not find the trade site\'s search form: the site may have changed. Quick filter presets and + / \u2212 on mods need an update.');
  }
  return form;
};

// 'no-form': the search form couldn't be found (the site has changed).
type Answer = 'added' | 'exists' | 'failed' | 'no-form';

const addStatFilter = (id: string, type: 'and' | 'not'): Answer => {
  const form = searchForm();
  if (!form || !id) return 'failed';
  return form.change(() => addStatFilterTo(form.stats, id, type));
};

const addStatFilterTo = (stats: StatGroup[], id: string, type: 'and' | 'not'): Answer => {
  const filter: StatFilter = {id, value: {}, disabled: false};
  // Plus goes to its own "And" group, not the first group (the site's main "Stat Filters").
  const group = stats.find((candidate, index) => candidate.type === type && !candidate.disabled && (type !== 'and' || index > 0));

  if (!group) {
    stats.push({type, filters: [filter]});
    return 'added';
  }
  if (group.filters.some((existing) => existing.id === id)) return 'exists';

  group.filters.push(filter);
  return 'added';
};

window.addEventListener('bt-stat-filter', (event) => {
  let request: {id?: string; type?: string; key?: string} = {};
  try {
    request = JSON.parse(String((event as CustomEvent).detail));
  } catch (_error) {
    return;
  }

  let answer: Answer = 'failed';
  try {
    if (!searchForm()) answer = 'no-form';
    else if (request.id && (request.type === 'and' || request.type === 'not')) answer = addStatFilter(request.id, request.type);
  } catch (_error) {
    answer = 'failed';
  }

  window.dispatchEvent(new CustomEvent('bt-stat-filter-result', {detail: JSON.stringify({key: request.key, answer})}));
});

// ---- Quick filters ----------------------------------------------------------------------
// "bt-quick-filter" sets one filter in the search form (for example Miscellaneous >
// Corrupted to No), or adds / removes a set of stat filters, and answers with
// "bt-quick-filter-result".

interface QuickFilterValue {
  option?: string | null;
  min?: number;
  max?: number;
}

interface FilterGroupState {
  disabled?: boolean;
  filters?: Record<string, QuickFilterValue | undefined>;
}

const setQuickFilter = (groupId: string, filterId: string, wanted: QuickFilterValue): boolean => {
  const form = searchForm();
  if (!form || !groupId || !filterId) return false;
  return form.change(() => setQuickFilterIn(form.filters, groupId, filterId, wanted));
};

const setQuickFilterIn = (filters: Record<string, FilterGroupState | undefined>, groupId: string, filterId: string, wanted: QuickFilterValue): boolean => {
  const group = filters[groupId] || (filters[groupId] = {filters: {}});
  group.filters = group.filters || {};
  group.disabled = false; // the site skips a group whose box is unticked
  const value: QuickFilterValue = {};
  if (wanted.option != null) value.option = wanted.option;
  if (typeof wanted.min === 'number') value.min = wanted.min;
  if (typeof wanted.max === 'number') value.max = wanted.max;
  group.filters[filterId] = value;
  return true;
};

const clearQuickFilter = (groupId: string, filterId: string): boolean => {
  const form = searchForm();
  if (!form) return false;
  form.change(() => delete form.filters[groupId]?.filters?.[filterId]);
  return true;
};

interface QuickStat {
  id: string;
  min?: number;
  max?: number;
}

// Plus: puts the stats in the main Stat Filters group (or updates their values there).
// Minus: takes them out of every group.
const applyQuickStats = (wanted: QuickStat[], mode: string): boolean => {
  const form = searchForm();
  if (!form) return false;
  return form.change(() => applyQuickStatsTo(form.stats, wanted, mode));
};

const applyQuickStatsTo = (groups: StatGroup[], wanted: QuickStat[], mode: string): boolean => {
  const ids = new Set(wanted.map((stat) => stat.id));

  if (mode === 'remove') {
    groups.forEach((group) => {
      for (let index = group.filters.length - 1; index >= 0; index--) {
        if (ids.has(group.filters[index].id)) group.filters.splice(index, 1);
      }
    });
    return true;
  }

  let main = groups.find((group) => group.type === 'and');
  if (!main) {
    groups.unshift({type: 'and', filters: []});
    main = groups[0];
  }
  main.disabled = false;
  wanted.forEach((stat) => {
    if (!stat.id) return;
    const value: Record<string, number> = {};
    if (typeof stat.min === 'number') value.min = stat.min;
    if (typeof stat.max === 'number') value.max = stat.max;
    const existing = main?.filters.find((filter) => filter.id === stat.id);
    if (existing) {
      existing.value = value;
      existing.disabled = false;
    } else {
      main?.filters.push({id: stat.id, value, disabled: false});
    }
  });
  return true;
};

window.addEventListener('bt-quick-filter', (event) => {
  let request: {key?: string; group?: string; filter?: string; value?: QuickFilterValue; clear?: boolean; stats?: QuickStat[]; mode?: string} = {};
  try {
    request = JSON.parse(String((event as CustomEvent).detail));
  } catch (_error) {
    return;
  }

  let done = false;
  const noForm = !searchForm();
  try {
    if (noForm) done = false;
    else if (Array.isArray(request.stats)) done = applyQuickStats(request.stats, String(request.mode || 'add'));
    else if (request.clear) done = clearQuickFilter(String(request.group || ''), String(request.filter || ''));
    else done = setQuickFilter(String(request.group || ''), String(request.filter || ''), request.value || {});
  } catch (_error) {
    done = false;
  }

  window.dispatchEvent(new CustomEvent('bt-quick-filter-result', {detail: JSON.stringify({key: request.key, done, reason: noForm ? 'no-form' : undefined})}));
});

// ---- The trade site's live search sound --------------------------------------------------
// The site plays its alert through an <audio> element with a file from /audio/trade/. While
// Better Trading 2 plays a different sound for the search, that one is kept quiet, so only
// one sound plays. "bt-site-sound" says {muted} or asks to {test} it.

const isSiteSound = (media: HTMLMediaElement) => /\/audio\/trade\//.test(media.currentSrc || media.src || '');
const originalPlay = HTMLMediaElement.prototype.play;
let siteSoundMuted = false;

HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
  if (siteSoundMuted && isSiteSound(this)) return Promise.resolve();
  return originalPlay.call(this);
};

window.addEventListener('bt-site-sound', (event) => {
  let request: {muted?: unknown; test?: unknown} = {};
  try {
    request = JSON.parse(String((event as CustomEvent).detail));
  } catch (_error) {
    return;
  }
  if (typeof request.muted === 'boolean') siteSoundMuted = request.muted;
  if (request.test) {
    const media = [...document.querySelectorAll('audio')].find(isSiteSound);
    if (media) {
      media.currentTime = 0;
      originalPlay.call(media).catch(() => undefined);
    }
  }
});

// Loaded after the extension's other script: let it send its settings again.
window.dispatchEvent(new CustomEvent('bt-page-world-ready'));
