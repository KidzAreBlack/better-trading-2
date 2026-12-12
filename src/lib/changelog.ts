// What changed in each version, shown on the About page (newest first; the first entry is
// the one shown open). For a new release, add an entry at the top.

export interface ChangelogEntry {
  version: string;
  title: string;
  features?: string[];
  changes?: string[];
  fixes?: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.0.7',
    title: 'Update 2.0.7',
    changes: [
      'History shows only the searches of the game you are on (PoE 1 or PoE 2), like bookmark folders; each game keeps its own 50, and Clear history clears only that game\u2019s',
      'Sturdier against trade site changes: the panel sets its own base styles, currency icons fall back to their names, and the font falls back to Georgia',
    ],
    fixes: [
      'The panel looks right again after the trade site\u2019s update: no underlined names, normal text size',
      '"Restore from file" text is sharp again (it was drawn in a smeared fake bold)',
    ],
  },
  {
    version: '2.0.6',
    title: 'Update 2.0.6',
    features: [
      'Pick the live alert sound for each search: click the "Live alert" line above live results (saved on the bookmark when the search is one)',
      'Your settings are now saved in backups: on/off options, default live alert sound and volume, highlight colour',
      'Quick filter stat list: a heading for each kind of mod (Pseudo, Explicit…)',
    ],
    changes: [
      'A single click outside a window no longer closes it; double-click to close',
      'Moving bookmarks and folders shows a line where they will land, including the last spot',
      'Bookmark trade: Save is a full-width bar again',
    ],
    fixes: [
      'Quick filter presets and + / \u2212 on result mods work again after the trade site\u2019s update (they showed "Could not reach the search form")',
    ],
  },
  {
    version: '2.0.5',
    title: 'Update 2.0.5',
    features: [
      'Quick filter presets are now saved in backups (restoring skips presets you already have)',
      'Automatic backup saves one file per browser (firefox_backup.txt, chrome_backup.txt…)',
    ],
    changes: [
      '"Live search custom sound" is now off by default; the trade site’s own sound plays',
      'Moving a Quick filter preset shows a single marker where it will land',
    ],
    fixes: [
      'Firefox: "Register current trade" and "Add build" did nothing',
      'Firefox: backup "Save file" could fail, and clicking a live search notification didn’t open the tab',
      'Automatic backup no longer replaces a good backup with an empty file',
      'Checkbox tick is centred, and boxes keep their size when labels wrap',
    ],
  },
];
