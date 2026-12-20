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
    version: '2.0.8',
    title: 'Update 2.0.8',
    features: [
      'Now works on pathofexile2.com/trade too',
      'Added a Collapse all button to Bulk',
      'Fuzzy search now adds the ~ when you edit a stat too, not just when you type in an empty box',
    ],
    fixes: [
      'Fixed the trade page jumping sideways while it loads',
      'Fixed stat filter groups not collapsing (the list closed when you clicked a heading)',
      'Fixed the + / \u2212 mod buttons sometimes being off-centre',
    ],
  },
  {
    version: '2.0.7',
    title: 'Update 2.0.7',
    changes: [
      'History is now split by game, so PoE 1 and PoE 2 searches don\u2019t mix. Clear history only clears the game you\u2019re on',
      'Less likely to break next time the trade site changes',
    ],
    fixes: [
      'Fixed the panel looking off after the trade site update (underlined names, wrong text size)',
      'Fixed blurry "Restore from file" text',
    ],
  },
  {
    version: '2.0.6',
    title: 'Update 2.0.6',
    features: [
      'Each live search can have its own alert sound. Click "Live alert" above the results to pick one',
      'Backups now include your settings',
      'Quick filter stat list is split into Pseudo, Explicit, etc.',
    ],
    changes: [
      'Windows now close on double-click instead of a single click outside',
      'Dragging bookmarks and folders shows where they\u2019ll drop, including the last spot',
      'Save in Bookmark trade is back to a full-width bar',
    ],
    fixes: [
      'Fixed Quick filter presets and the + / \u2212 mod buttons after the trade site update ("Could not reach the search form")',
    ],
  },
  {
    version: '2.0.5',
    title: 'Update 2.0.5',
    features: [
      'Backups now include Quick filter presets',
      'Auto backup saves a separate file for each browser (firefox_backup.txt, chrome_backup.txt...)',
    ],
    changes: [
      'Custom live search sound is off by default now, so you get the trade site\u2019s sound',
      'Dragging a Quick filter preset shows one marker where it\u2019ll drop',
    ],
    fixes: [
      'Fixed "Register current trade" and "Add build" doing nothing in Firefox',
      'Fixed "Save file" sometimes failing in Firefox, and live search notifications not opening the tab',
      'Fixed auto backup sometimes overwriting a good backup with an empty file',
      'Fixed off-centre checkbox ticks and boxes shrinking when the label wraps',
    ],
  },
];
