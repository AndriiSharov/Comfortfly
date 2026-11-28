// Map view - coverage for src/map.js and src/map.css.
//
// These are source, contract and data checks: no test in this file can see a
// rendered page, so browser behaviour is verified separately (Agent 2's
// scratch preview and Agent 1's integration). Fixtures used here are
// documented constants of src/map.js, labelled "Development fixtures" in the
// UI and never mixed with the passenger-facing directory.
//
// Feature base: codex/map-ui on origin/main 4417ab5 (no-pin directory).
// Contract: docs/map/HANDOFF.md, HANDOFFS.md Round 11 and
// data/schema/place.schema.json.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { searchTerms } from '../src/matcher.js';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const map = await read('src/map.js');
const mapCss = await read('src/map.css');
const serverSource = await read('server.js');
const html = await read('src/index.html');
const schema = JSON.parse(await read('data/schema/place.schema.json'));
const planes = JSON.parse(await read('data/map/planes.json'));

/** Routes server.js actually serves, parsed from STATIC_FILES. */
function staticFileEntries() {
  const start = serverSource.indexOf('STATIC_FILES');
  assert.ok(start > -1, 'server.js must declare STATIC_FILES');
  const end = serverSource.indexOf('};', start);
  assert.ok(end > start, 'STATIC_FILES must be a closed object literal');
  const block = serverSource.slice(start, end);
  const entries = new Map();
  for (const match of block.matchAll(/'(\/[^']*)'\s*:\s*\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)) {
    entries.set(match[1], { file: match[2], type: match[3] });
  }
  return entries;
}

const FIXTURE_START = map.indexOf('const FIXTURES');
const FIXTURE_END = map.indexOf('/* ----------------------------------------------------------------- search */');
assert.ok(FIXTURE_START > -1 && FIXTURE_END > FIXTURE_START, 'fixtures block must exist in src/map.js');
const fixturesBlock = map.slice(FIXTURE_START, FIXTURE_END);

/* ------------------------------------------------- 1. the module itself */

test('map module exists, is an ES module, and exports the agreed API', () => {
  assert.ok(map.length > 0, 'src/map.js must exist and not be empty');
  assert.match(map, /export function initMap\(/, 'initMap must be exported');
  assert.match(map, /export \{ showFloor, selectPlace, getState \}/,
    'showFloor, selectPlace and getState must be exported, as the handoff specifies');
  assert.ok(!/\brequire\s*\(/.test(map), 'the module must not use CommonJS require');
  assert.ok(!/^\(function/m.test(map), 'the module must not be an IIFE');
});

test('the module never assigns innerHTML', () => {
  assert.ok(!/\.innerHTML\s*=/.test(map),
    'innerHTML must never be assigned - it is an injection path');
  assert.match(map, /textContent =/,
    'text must be inserted via textContent');
  for (const forbidden of ['insertAdjacentHTML', 'outerHTML', 'document.write']) {
    assert.ok(!map.includes(forbidden), `the module must not use ${forbidden}`);
  }
});

test('the module fetches only the agreed places route', () => {
  const fetches = [...map.matchAll(/fetch\(\s*'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(fetches, ['/api/places'],
    'the module must call GET /api/places and nothing else');
});

test('zero places from the API is a valid empty state, not an error', () => {
  assert.match(map, /state\.mode = state\.places\.length \? 'ready' : 'empty';/,
    'an empty places array must produce the empty mode');
  assert.match(map, /No places are published for this map yet/,
    'the empty state must tell the passenger what is going on');
  assert.match(map, /Everything else in Comfortfly still works/,
    'failure and empty states must say the rest of the app is unaffected');
});

test('a failed /api/places call offers a retry and the official map', () => {
  assert.match(map, /state\.mode = 'error';/, 'fetch failure must set the error mode');
  assert.match(map, /'Try again'/, 'the error state must offer a retry');
  assert.match(map, /map\.frankfurt-airport\.com/, 'the error state must offer the official map');
});

/* ------------------------------------------------- 2. fixtures and honesty */

test('dev fixtures exist and are labelled to the passenger', () => {
  assert.ok(fixturesBlock.includes('dev-'), 'fixture ids must carry the dev- prefix');
  assert.match(map, /const FIXTURE_TAG = 'Development fixtures';/,
    'the fixture tag wording must be fixed');
  assert.match(map, /fixturesTag\.hidden = state\.fixtures !== true;/,
    'the tag must be hidden unless fixtures are actually shown');
  assert.match(map, /map-fixtures-tag/, 'the tag must be a visible element');
});

test('fixtures never claim airport data and never state business times', () => {
  const count = [...fixturesBlock.matchAll(/id: 'dev-/g)].length;
  assert.ok(count >= 6, 'enough fixtures to demo clustering and selection');
  for (const match of fixturesBlock.matchAll(/publisher: '([^']+)'/g)) {
    assert.match(match[1], /not airport data/i,
      'every fixture publisher must say it is not airport data');
  }
  for (const match of fixturesBlock.matchAll(/name: '([^']+)'/g)) {
    assert.match(match[1], /development fixture/i,
      'every fixture name must carry the development label');
  }
  const forbidden = ['opening hours', 'open 24', 'Open daily', 'monday', '24/7'];
  for (const word of forbidden) {
    assert.ok(!map.toLowerCase().includes(word.toLowerCase()),
      `the map must not state business times or the word ${word}`);
  }
});

test('fixture pins reference the verified coordinate planes', () => {
  const planeIds = planes.planes.map((p) => p.id);
  for (const match of fixturesBlock.matchAll(/plane: '([^']+)'/g)) {
    assert.ok(planeIds.includes(match[1]),
      match[1] + ' must be a plane id from data/map/planes.json');
  }
});

test('places without a confirmed position never get a pin', () => {
  const nullCount = (fixturesBlock.match(/position:\s*null/g) || []).length;
  assert.ok(nullCount >= 1, 'fixtures must include at least one position: null place');
  const nullBlocks = fixturesBlock.split(/(?=\{\s*\n)/)
    .filter((chunk) => chunk.includes('position: null'));
  for (const chunk of nullBlocks) {
    const head = chunk.slice(0, chunk.indexOf('}') + 1);
    assert.ok(!head.includes("'verified-pin'"),
      'a place with position null must not claim a verified pin');
  }
  assert.match(map, /filter\(function \(p\) \{ return p\.position; \}\)/,
    'the marker renderer must skip places without a position');
});

test('the passenger path and the fixtures path never mix', () => {
  assert.match(map, /state\.fixtures = options && options\.fixtures === true;/,
    'fixtures run only through the explicit option');
  assert.match(map, /state\.places = FIXTURES;/,
    'the fixtures path uses the documented constants');
  const bootBlock = map.slice(map.indexOf('async function boot'),
    map.indexOf('/* ------------------------------------------------------------------- init */'));
  assert.ok(!bootBlock.includes('FIXTURES'),
    'boot() (the /api/places path) must never load the fixture constants');
  assert.match(map, /initMap\(\{ fixtures: true \}\)/,
    'the documented fixture entry is initMap({ fixtures: true })');
});

test('the module makes no completeness claims', () => {
  assert.match(map, /not a complete list of the terminal/,
    'the status line must disclaim completeness');
});

test('the schematic disclaimer is on screen next to the drawing', () => {
  assert.match(map, /Simplified plan drawn by Comfortfly\. Not to scale\. The official map is authoritative\./,
    'the handoff requires exactly this sentence next to the map');
  assert.match(map, /map-note/, 'the note must be a visible element near the canvas');
});

test('no-pin honesty is the default wording for the 62-record reality', () => {
  const block = map.slice(map.indexOf('function renderDetails'), map.indexOf('function renderMessage'));
  assert.match(block, /No confirmed position on the floor plan/,
    'a place without a position must be explained');
  assert.match(block, /draws no pin/, 'the wording must say no pin is drawn');
});

/* ------------------------------------------------- 3. search and selection */

test('search covers both floors and matches names, aliases, categories and gates', () => {
  const searchBlock = map.slice(map.indexOf('function searchableText'),
    map.indexOf('/* ------------------------------------------------------------- view state */'));
  assert.ok(searchBlock.length > 0, 'search block must exist');
  assert.match(searchBlock, /searchAliases/, 'aliases must be searched');
  assert.match(searchBlock, /categoryLabel/, 'the category label must be searched');
  assert.match(searchBlock, /compact === 'gate' \+ code/,
    'a bare gate code must find its gate');
  assert.doesNotMatch(searchBlock, /p\.floor ===/,
    'search must not be restricted to the visible floor');
});

/**
 * Regression: typing "c13." returned "No place matches that search" even though
 * Gate C13 is in the release. The query and the haystack were compared as raw
 * substrings, so any punctuation the passenger typed could never be found. Both
 * sides now fold through searchTerms() before matching.
 */
test('search folds punctuation so "c13." still finds Gate C13', () => {
  const searchBlock = map.slice(map.indexOf('function searchableText'),
    map.indexOf('/* ------------------------------------------------------------- view state */'));
  assert.match(searchBlock, /searchTerms\(/, 'search must fold punctuation on both sides');
  assert.match(map, /import \{ searchTerms \} from '\/matcher\.js'/,
    'the shared normaliser must come from matcher.js, not a private copy');
});

test('a search made only of punctuation filters nothing instead of nothing matching', () => {
  // searchTerms('...') is '', and every caller treats an empty term list as
  // "no filter". Before the fix the raw query '...' matched no record at all.
  assert.equal(searchTerms('...'), '', 'all-punctuation folds to an empty term');
  assert.equal(searchTerms('  c13.  '), 'c13', 'surrounding punctuation is stripped');
  assert.equal(searchTerms('Gate  C13!'), 'gate c13', 'runs of punctuation collapse to one space');
  assert.equal(searchTerms('pharm'), 'pharm', 'partial words survive for prefix matching');
});


test('selectPlace switches the floor when the place sits on the other one', () => {
  const block = map.slice(map.indexOf('function selectPlace'), map.indexOf('function clearSelection'));
  assert.match(block, /state\.floor = place\.floor;/,
    'selection must adopt the place floor');
  assert.match(block, /place\.position \? centerOnPlace\(place\) : fitFloor\(\)/,
    'a place with a pin is centred; one without falls back to the fitted floor');
});

test('selectPlace ignores an unknown id and announces it', () => {
  const block = map.slice(map.indexOf('function selectPlace'), map.indexOf('function clearSelection'));
  assert.match(block, /announce\('That place is not in the guide\.'\)/,
    'an unknown place id must be reported, not fatal');
});

test('the selection is cleared and focus returns to search', () => {
  const block = map.slice(map.indexOf('function clearSelection'), map.indexOf('function getState'));
  assert.match(block, /state\.placeId = null;/, 'clearSelection must forget the place');
  assert.match(block, /controls\.search\.focus\(\)/, 'focus must return to the search field');
});

/* ------------------------------------------------- 4. URL contract */

test('the URL uses replaceState with the agreed hash shape', () => {
  assert.match(map, /history\.replaceState\(/, 'the hash must be written with replaceState');
  assert.ok(!map.includes('history.pushState'), 'no state must be pushed per keystroke');
  assert.match(map, /#map\?/, 'the hash must use the agreed #map? prefix');
});

test('floor in the URL accepts only 1 or 2', () => {
  assert.match(map, /if \(f === '1' \|\| f === '2'\)/,
    'floor values other than 1 or 2 must be ignored');
  assert.match(map, /result\.floor = `Level \$\{f\}`;/,
    'the URL floor maps onto the schema floor labels');
});

test('popstate and hashchange restore floor and place', () => {
  assert.match(map, /addEventListener\('popstate', onHashChange\)/,
    'popstate must restore state');
  assert.match(map, /addEventListener\('hashchange', onHashChange\)/,
    'hashchange must restore state');
  const block = map.slice(map.indexOf('function onHashChange'),
    map.indexOf('/* --------------------------------------------------------------- fixtures */'));
  assert.match(block, /byId\.get\(parsed\.placeId\)/,
    'restore must resolve the place by id');
  assert.match(block, /parsed\.floor \|\| \(place \? place\.floor : DEFAULT_FLOOR\)/,
    'a URL floor wins, otherwise the place floor, otherwise the default');
});

/* ------------------------------------------------- 5. rendering and a11y */

test('the board is an SVG application with keyboard pan and zoom', () => {
  assert.match(map, /svg\.setAttribute\('role', 'application'\)/, 'the SVG must be an application');
  assert.match(map, /svg\.setAttribute\('tabindex', '0'\)/, 'the SVG must be keyboard reachable');
  const keys = map.slice(map.indexOf("svg.addEventListener('keydown'"),
    map.indexOf('/* -------------------------------------------------------------- rendering */'));
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', "'+'", "'-'", "'0'", 'Escape']) {
    assert.ok(keys.includes(key), 'keyboard handlers must cover ' + key);
  }
});

test('markers are reachable buttons with spoken names', () => {
  assert.match(map, /group\.setAttribute\('role', 'button'\)/, 'markers act as buttons');
  assert.match(map, /group\.setAttribute\('tabindex', '0'\)/, 'markers must be tabbable');
  assert.match(map, /aria-label', place\.name \+ ', ' \+ place\.floor/,
    'each marker must announce its name and floor');
});

test('clustering groups close pins at low zoom and reveals names when zoomed', () => {
  assert.match(map, /CLUSTER_DISTANCE \/ state\.transform\.scale/,
    'the cluster radius must shrink as the passenger zooms in');
  assert.match(map, /CLUSTER_AT_LABEL/, 'a label reveal threshold must exist');
  assert.match(map, /bucket\.length > 1 \? clusters : singles/,
    'two or more close pins form a cluster');
  assert.match(map, /zoomByVb\(2\.4\)/, 'activating a cluster must zoom in');
});

test('the details card shows position honesty, access and status wording', () => {
  const block = map.slice(map.indexOf('function renderDetails'), map.indexOf('function renderMessage'));
  assert.match(block, /confirmed pin on the official map drawing/,
    'verified-pin wording must be explicit');
  assert.match(block, /area level only, no confirmed pin/,
    'area-only wording must be explicit');
  assert.match(block, /Access: not documented by the sources\./,
    'unknown accessArea must stay unknown in the wording');
  assert.match(block, /place\.informationStatus !== 'verified'/,
    'non-verified records must surface their status');
});

test('the details card keeps the official map link next to any selected place', () => {
  const block = map.slice(map.indexOf('function renderDetails'), map.indexOf('function renderMessage'));
  assert.match(block, /place\.officialMapUrl/, 'the official link must come from the record');
  assert.match(block, /Open on the official airport map/, 'the link must be visible and labelled');
});

test('sources are listed with checked and update dates', () => {
  const label = map.slice(map.indexOf('function sourceLabel'), map.indexOf('function renderDetails'));
  assert.match(label, /source\.dateChecked/, 'checked dates must be shown');
  assert.match(label, /source\.sourceUpdated/,
    'source update dates must be shown when available');
  const details = map.slice(map.indexOf('function renderDetails'), map.indexOf('function renderMessage'));
  assert.match(details, /sourceLabel\(source\)/,
    'the details card must render the source labels');
});

test('announcements go through the shared live region', () => {
  assert.match(map, /getElementById\('live-region'\)/,
    'announcements must use the shell live region');
});

test('the floor switch is a labelled, pressed-state control', () => {
  assert.match(map, /aria-label', 'Choose floor'/, 'the floor group needs a label');
  assert.match(map, /aria-pressed/, 'floor buttons must expose their state');
});

test('every schema category has an icon and a colour', () => {
  const icons = map.slice(map.indexOf('const CATEGORY_ICONS'), map.indexOf('const CATEGORY_COLOURS'));
  const colours = map.slice(map.indexOf('const CATEGORY_COLOURS'), map.indexOf('function categoryLabel'));
  for (const option of schema.properties.category.enum) {
    assert.ok(icons.includes(`'${option}':`) || icons.includes(`${option}:`),
      `category ${option} needs an icon path`);
    assert.ok(colours.includes(`'${option}':`) || colours.includes(`${option}:`),
      `category ${option} needs a colour`);
  }
});

/* ------------------------------------------------- 6. styles */

test('map.css exists, is scoped to the map, and follows the shell rules', () => {
  assert.ok(mapCss.length > 0, 'src/map.css must exist and not be empty');
  // "no gradients" is a design rule for surfaces; the stylesheet may mention
  // the rule in its header comment, so check rules only, not comments.
  const cssRules = mapCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/gradient/i.test(cssRules), 'no gradients in any rule');
  for (const match of cssRules.matchAll(/\.([a-z-]+)/g)) {
    const cls = match[1];
    if (cls.startsWith('map-')) continue;
    assert.fail('unprefixed selector found: .' + cls);
  }
  assert.match(mapCss, /prefers-reduced-motion/, 'reduced motion must be honoured');
  assert.match(mapCss, /min-height:\s*44px/, 'controls must stay tappable');
  assert.match(mapCss, /focus-visible/, 'focus must stay visible');
});

/* ------------------------------------------------- 7. integration readiness */

test('the module is ready to mount and leaves nothing running on failure', () => {
  assert.match(map, /export function initMap\(options\)/, 'initMap must accept the options object');
  assert.match(map, /if \(!mount\) return null;/, 'initMap without a mount must be a no-op');
  assert.match(map, /catch \(error\)/, 'init failures must be caught, not thrown into the shell');
  assert.match(map, /return null;/, 'a failed init must return null like the other modules');
});

test('server.js serves the map module and the shell mounts it', async () => {
  const entries = staticFileEntries();
  assert.ok(entries.has('/map.js'), '/map.js must be served once the integration is in place');
  assert.ok(entries.has('/map.css'), '/map.css must be served once the integration is in place');
  // The shell imports the module from app.js, not from a script tag, so that a
  // missing module degrades to the directory instead of breaking startup.
  const shell = await read('src/app.js');
  assert.match(shell, /import\(['"]\/map\.js['"]\)/, 'app.js must import the map module');
  assert.ok(html.includes('/map.css'), 'the shell must load the map styles');
});

test('the shell never enables the development fixtures', async () => {
  // The fixtures are hand-drawn schematics that claim positionPrecision
  // 'verified-pin'. They are demo scaffolding, not airport data, so no
  // passenger-facing call site may pass fixtures: true.
  const shell = await read('src/app.js');
  assert.ok(!/fixtures\s*:\s*true/.test(shell), 'app.js must never pass fixtures: true');
  assert.ok(!/fixtures\s*:\s*true/.test(html), 'index.html must never enable fixtures');
});

test('no interactive element is nested inside the result button', () => {
  // An <a> inside a <button> is invalid markup. In the browser it appends the
  // link text to the button's accessible name, so every row was announced as
  // a link that opened the official map, and it added a second tab stop per
  // row: 124 focus stops for 62 results. The link must be a sibling.
  const start = map.indexOf('function renderResults(');
  const end = map.indexOf('\nfunction ', start + 10);
  const body = map.slice(start, end > start ? end : map.length);
  const buttonStart = body.indexOf('map-result-btn');
  const buttonEnd = body.indexOf("item.appendChild(button)");
  assert.ok(buttonStart > -1 && buttonEnd > buttonStart, 'the result button must be built here');
  const buttonCode = body
    .slice(buttonStart, buttonEnd)
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/<a\b|make\('a'/.test(buttonCode), 'the result button must contain no link');
  assert.match(body, /item\.appendChild\(button\);[\s\S]*?make\('a'/, 'the official link is a sibling of the button');
  assert.match(body, /aria-label', 'Official map for '/, 'each official link names its own place');
});
test('the row-level official link is a full-size touch target', () => {
  // It became its own control when it stopped being nested in the button, so it
  // must meet the same 44px minimum as every other map control.
  assert.match(mapCss, /\.map-result-official a\s*\{[^}]*min-height:\s*44px/s,
    'the per-row official link must be at least 44px tall');
  assert.match(mapCss, /\.map-result-item\s*\{[^}]*flex:\s*0 0 auto/s,
    'result rows must not shrink inside the flex column, or they collapse');
});

test('the fixtures tag stays hidden for the passenger directory', () => {
  // `display: inline-block` on the tag beat the `hidden` attribute, so the false
  // label "Development fixtures" rendered above the 62 real records.
  assert.match(mapCss, /\.map-fixtures-tag\[hidden\]\s*\{\s*display:\s*none;?\s*\}/,
    'the tag needs an explicit [hidden] rule, or display wins over the attribute');
});
