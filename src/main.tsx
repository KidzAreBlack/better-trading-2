// Better Trading 2 - runs on the Path of Exile trade site (pathofexile.com/trade and /trade2, pathofexile2.com/trade).

import {render} from 'preact';
import {setupEnhancers} from './enhancers';
import setupCollapsibleStatGroups from './features/collapsible-stat-groups';
import setupDefaultRarity from './features/default-rarity';
import setupSidebarScroll from './features/sidebar-scroll';
import fitTradePage from './features/fit-trade-page';
import setupAutoBackup from './features/auto-backup';
import setupBookmarkStats from './features/bookmark-stats';
import setupFuzzySearch from './features/fuzzy-search';
import setupLiveAlert from './features/live-alert';
import setupPriceSummary from './features/price-summary';
import setupQuickFilters from './features/quick-filters';
import setupStickySearch from './features/sticky-search';
import setupModFilter from './features/mod-filter';
import setupTierPicker from './features/tier-picker';
import {local} from './lib/ext';
import {applyHighlightColor} from './lib/highlight-color';
import {setupHistory} from './lib/history';
import {setupPageTitle} from './lib/page-title';
import {setupTradeModeTracking} from './lib/search-link';
import {watchLocation} from './lib/trade-location';
import {App} from './ui/App';
import {tradeRoot} from './lib/trade-root';

const start = () => {
  // Only on the real trade app, and never twice on the same page.
  if (!tradeRoot() || document.getElementById('better-trading-root')) return;

  document.body.classList.add('bt-body');
  document.documentElement.classList.remove('bt-starting', 'bt-start-collapsed'); // set by early.js
  if (local.get('side-panel-collapsed') === 'true') document.body.classList.add('bt-is-collapsed');

  const root = document.createElement('div');
  root.id = 'better-trading-root';
  document.body.appendChild(root);
  render(<App />, root);

  applyHighlightColor();
  fitTradePage();
  setupFuzzySearch();
  setupModFilter();
  setupTierPicker();
  setupCollapsibleStatGroups();
  setupDefaultRarity();
  setupSidebarScroll();
  setupEnhancers();
  setupPriceSummary();
  setupStickySearch();
  setupLiveAlert();
  setupQuickFilters();
  setupPageTitle();

  watchLocation();
  setupHistory();
  setupAutoBackup();
  setupBookmarkStats();
  setupTradeModeTracking();
};

// pathofexile2.com draws its trade page a moment after the page loads, so wait for it.
const WAIT_FOR_PAGE_MS = 60000;

if (tradeRoot()) {
  start();
} else {
  const observer = new MutationObserver(() => {
    if (!tradeRoot()) return;
    observer.disconnect();
    start();
  });
  observer.observe(document.documentElement, {childList: true, subtree: true});
  window.setTimeout(() => observer.disconnect(), WAIT_FOR_PAGE_MS);
}
