import {emit} from './util';

export type TradeSiteVersion = '1' | '2';

export interface TradeLocation {
  version: TradeSiteVersion;
  type: string | null;
  league: string | null;
  slug: string | null;
  isLive: boolean;
}

const POE1_ORIGIN = 'https://www.pathofexile.com';
const POE2_ORIGIN = 'https://pathofexile2.com';
const REALMS = ['xbox', 'sony', 'poe2'];
const POLLING_INTERVAL_MS = 500;

// pathofexile2.com/trade is the PoE 2 trade site on its own address; www.pathofexile.com
// has it under /trade2.
export const onPoe2Site = (): boolean => /(^|\.)pathofexile2\.com$/.test(window.location.hostname);

// Where a game's trade pages and data live: PoE 2 stays on pathofexile2.com when that is
// the site in use.
export const tradeSite = (version: TradeSiteVersion): {origin: string; path: string} => {
  if (version === '1') return {origin: POE1_ORIGIN, path: 'trade'};
  return onPoe2Site() ? {origin: POE2_ORIGIN, path: 'trade'} : {origin: POE1_ORIGIN, path: 'trade2'};
};

const parseTradePath = (pathname: string): TradeLocation => {
  const parts = pathname.split('/').slice(1);
  let versionPart, type, league, slug, live;

  if (REALMS.includes(parts[2])) {
    let realm, leagueInRealm;
    [versionPart, type, realm, leagueInRealm, slug, live] = parts;
    league = `${realm}/${leagueInRealm}`;
  } else {
    [versionPart, type, league, slug, live] = parts;
  }

  return {
    version: versionPart === 'trade2' || onPoe2Site() ? '2' : '1',
    type: type || null,
    league: league ? decodeURIComponent(league) : null,
    slug: slug || null,
    isLive: live === 'live',
  };
};

export const currentLocation = (): TradeLocation => parseTradePath(window.location.pathname);

export const tradeUrl = (version: TradeSiteVersion, type: string, slug: string, league: string): string => {
  const {origin, path} = tradeSite(version);
  return [origin, path, type, league, slug].join('/');
};

export const sameLocation = (
  a: Pick<TradeLocation, 'version' | 'type' | 'league' | 'slug'>,
  b: Pick<TradeLocation, 'version' | 'type' | 'league' | 'slug'>
): boolean => a.version === b.version && a.league === b.league && a.slug === b.slug && a.type === b.type;

// The trade site changes the address without reloading, so watch for it.
export const watchLocation = (): void => {
  let last = currentLocation();

  window.setInterval(() => {
    if (!document.hasFocus()) return;

    const now = currentLocation();
    if (sameLocation(last, now) && last.isLive === now.isLive) return;

    last = now;
    emit('location-change');
  }, POLLING_INTERVAL_MS);
};
