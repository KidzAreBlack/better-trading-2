// Builds the extension for Chrome (dist/chrome) and Firefox (dist/firefox).
//   node build.mjs           one build
//   node build.mjs --watch   rebuild whenever a source file changes
import {build, context, transform} from 'esbuild';
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';

const watch = process.argv.includes('--watch');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const TRADE_MATCHES = ['*://www.pathofexile.com/trade*', '*://pathofexile2.com/trade*', '*://www.pathofexile2.com/trade*'];
const NINJA_HOST = 'https://poe.ninja/*';
// "Add build" reads Path of Building codes from pobb.in links.
const POBB_HOST = 'https://pobb.in/*';

// Firefox add-on id. It can never change once the add-on is uploaded to addons.mozilla.org.
const GECKO_ID = 'better-trading-2@KidzAreBlack';

const baseManifest = {
  manifest_version: 3,
  name: 'Better Trading 2',
  description: 'Bookmarks and search tools for the Path of Exile 1 & 2 trade sites. Unofficial rewrite of Better Trading, not affiliated with GGG.',
  version: pkg.version,
  homepage_url: 'https://github.com/KidzAreBlack/better-trading-2',
  icons: {16: 'assets/icon16.png', 32: 'assets/icon32.png', 48: 'assets/icon48.png', 128: 'assets/icon128.png'},
  // downloads: the automatic bookmark backup file (Downloads/Better Trading 2/<browser>_backup.txt).
  // notifications: the optional desktop notification when a live search finds new items.
  permissions: ['storage', 'downloads', 'notifications'],
  // Price data for the "equivalent prices" feature is fetched from poe.ninja by the background script.
  host_permissions: [NINJA_HOST, POBB_HOST],
  content_scripts: [
    // Tiny: leaves room for the side panel before the site draws, so the page does not jump.
    // The styles go in with it so they are there before the site's first frame.
    {matches: TRADE_MATCHES, js: ['early.js'], css: ['content.css'], run_at: 'document_start'},
    {matches: TRADE_MATCHES, js: ['content.js'], run_at: 'document_idle'},
    // Runs in the page itself, to add stat filters to the site's search form (Plus / Minus on result mods).
    {matches: TRADE_MATCHES, js: ['page.js'], run_at: 'document_idle', world: 'MAIN'},
  ],
  web_accessible_resources: [{resources: ['assets/*'], matches: ['*://www.pathofexile.com/*', '*://pathofexile2.com/*', '*://www.pathofexile2.com/*']}],
};

const manifests = {
  // Chrome, Edge, Brave, Opera, Vivaldi, Thorium...
  chrome: {
    ...baseManifest,
    minimum_chrome_version: '111', // first version with page-world content scripts
    background: {service_worker: 'background.js'},
  },
  // Firefox runs Manifest V3 background code as a script (event page), not a service worker.
  firefox: {
    ...baseManifest,
    background: {scripts: ['background.js']},
    browser_specific_settings: {
      gecko: {
        id: GECKO_ID,
        // 140 is the first release that understands data_collection_permissions.
        strict_min_version: '140.0',
        // Nothing about the user is collected or sent anywhere.
        data_collection_permissions: {required: ['none']},
      },
      // Firefox for Android understands data_collection_permissions from 142.
      gecko_android: {strict_min_version: '142.0'},
    },
  },
};

// Preact (the panel's UI library) writes to innerHTML only for dangerouslySetInnerHTML, which this
// extension never uses. Writing text there instead keeps any HTML string from ever being parsed,
// and keeps Firefox Add-ons' validator from flagging the line. Clearing (= "") works the same.
const noInnerHtml = {
  name: 'preact-no-inner-html',
  setup: (b) =>
    b.onLoad({filter: /[\\/]preact[\\/]dist[\\/][^\\/]+\.js$/}, (args) => {
      const code = readFileSync(args.path, 'utf8');
      return {contents: code.replace(/\.innerHTML=/g, '.textContent='), loader: 'js'};
    }),
};

const options = (target) => ({
  entryPoints: {early: 'src/early.ts', content: 'src/main.tsx', background: 'src/background.ts', page: 'src/page-world.ts'},
  outdir: `dist/${target}`,
  bundle: true,
  format: 'iife',
  target: ['chrome111', 'firefox140'],
  jsx: 'automatic',
  jsxImportSource: 'preact',
  define: {__VERSION__: JSON.stringify(pkg.version)},
  minify: !watch, // small, fast-loading files for use; readable ones while developing
  logLevel: 'info',
  plugins: [noInnerHtml],
});

const prepare = (target) => {
  rmSync(`dist/${target}`, {recursive: true, force: true});
  mkdirSync(`dist/${target}`, {recursive: true});
  cpSync('assets', `dist/${target}/assets`, {recursive: true});
  cpSync('LICENSE', `dist/${target}/LICENSE`);
  writeFileSync(`dist/${target}/manifest.json`, JSON.stringify(manifests[target], null, 2));
};

// Styles: minified for use, as written while developing.
const writeCss = async (target) => {
  const css = readFileSync('src/content.css', 'utf8');
  writeFileSync(`dist/${target}/content.css`, watch ? css : (await transform(css, {loader: 'css', minify: true})).code);
};

for (const target of Object.keys(manifests)) {
  prepare(target);
  await writeCss(target);

  if (watch) {
    const ctx = await context({
      ...options(target),
      plugins: [noInnerHtml, {name: 'copy-css', setup: (b) => b.onEnd(() => writeCss(target))}],
    });
    await ctx.watch();
  } else {
    await build(options(target));
  }
}

console.log(watch ? 'Watching for changes...' : 'Built dist/chrome and dist/firefox');
