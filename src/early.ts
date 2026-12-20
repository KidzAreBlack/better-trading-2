// Runs before the trade site is drawn, so its layout can leave room for the side panel from
// the first frame instead of jumping when the panel appears (see "Before the panel appears"
// in content.css).

const root = document.documentElement;
root.classList.add('bt-starting');
try {
  if (window.localStorage.getItem('bt-side-panel-collapsed') === 'true') root.classList.add('bt-start-collapsed');
} catch {
  // No storage: leave room for the panel, which is the default.
}
