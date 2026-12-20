// The element holding the trade page: #trade on www.pathofexile.com, main.trade__main on
// pathofexile2.com.
const TRADE_ROOT_SELECTOR = '#trade, main.trade__main';

export const tradeRoot = (): HTMLElement | null => document.querySelector<HTMLElement>(TRADE_ROOT_SELECTOR);
