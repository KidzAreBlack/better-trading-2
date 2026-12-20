import {isEnabled} from '../lib/settings';

// Fuzzy search: puts "~" in front of what you type in the trade site's main search
// box and in the stat filter boxes. (On the trade site, a leading "~" turns on fuzzy
// matching.) It is added whether you start in an empty box or edit text already there
// (say, changing "Lightning" to "Fire" in a stat), and the cursor stays where you are
// typing. If you delete the "~" it stays deleted until you leave the box or empty it.

const FUZZY_PREFIX = '~';

const isMainSearchInput = (input: HTMLInputElement) => Boolean(input.closest('.search-bar .search-left'));

const isStatFilterInput = (input: HTMLInputElement) => {
  const placeholder = input.placeholder || '';
  if (/stat group/i.test(placeholder)) return false;
  if (/stat filter/i.test(placeholder)) return true;

  // Fallback (other languages): the stat filters live in the last advanced pane.
  const pane = input.closest('.search-advanced-pane');
  if (!pane || !pane.parentElement) return false;

  const panes = pane.parentElement.querySelectorAll('.search-advanced-pane');
  if (panes.length < 2 || panes[panes.length - 1] !== pane) return false;

  return Boolean(input.closest('.filter-group-body')) && !input.closest('.filter-group-header');
};

// What each box held just before the current change.
const before = new WeakMap<HTMLInputElement, string>();
// Boxes where you deleted the "~": it is not put back until the box is emptied or left.
const optedOut = new WeakSet<HTMLInputElement>();

const handleBeforeInput = (event: Event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  before.set(input, input.value);
};

const handleInput = (event: Event) => {
  if ((event as InputEvent).isComposing) return;

  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  if (!input.classList.contains('multiselect__input')) return;
  if (!isEnabled('fuzzy-search')) return;

  const value = input.value;
  const previous = before.get(input) ?? '';
  if (!value) {
    optedOut.delete(input);
    return;
  }
  if (value.startsWith(FUZZY_PREFIX)) return;
  // You deleted the "~" yourself: leave it out. (Typing over a selection that held it puts it back.)
  if (previous.startsWith(FUZZY_PREFIX) && /^delete/.test((event as InputEvent).inputType || '')) optedOut.add(input);
  if (optedOut.has(input)) return;
  if (!isMainSearchInput(input) && !isStatFilterInput(input)) return;

  // Put the "~" in front, and keep the cursor (or selection) where you were typing.
  // This runs before the trade site's own listener, so it sees the prefixed value.
  const {selectionStart, selectionEnd, selectionDirection} = input;
  input.value = `${FUZZY_PREFIX}${value}`;
  if (selectionStart === null || selectionEnd === null) return;
  input.setSelectionRange(selectionStart + 1, selectionEnd + 1, selectionDirection ?? undefined);
};

// Leaving a box (or opening a stat again) starts fresh.
const handleFocus = (event: Event) => {
  if (event.target instanceof HTMLInputElement) optedOut.delete(event.target);
};

export default function setupFuzzySearch() {
  document.addEventListener('beforeinput', handleBeforeInput, true);
  document.addEventListener('input', handleInput, true);
  document.addEventListener('focusin', handleFocus, true);
}
