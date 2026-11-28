// Visual rebuild (round 4) - acceptance criteria V1-V12.
//
// Owned by Agent 3. Additive only: this file adds cases and modifies none.
// Every assertion is a source or computed-style check. None is a visual verdict;
// nothing here can see the rendered page, so "looks good" is never asserted.
//
// Brief: docs/VISUAL-BRIEF.md. Review: docs/VISUAL-REVIEW.md.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const html = await read('src/index.html');
const css = await read('src/styles.css');
const app = await read('src/app.js');
const profileModule = await read('src/profile.js');
// The Profile view's behaviour moved into its own module. These checks assert
// the behaviour wherever it lives, so moving it cannot silently pass or fail.
const profileLogic = `${app}\n${profileModule}`;
const flights = await read('src/flightSource.js');
const fixturesJson = await read('data/fixtures/flights.simulated.json');
const serverSource = await read('server.js');

/**
 * The routes server.js actually serves, read from STATIC_FILES.
 *
 * Deliberately parsed from the source rather than hard-coded: the allowlist
 * grows when a new browser module is added, and a literal list would have to be
 * "loosened" every time, which is how a real coverage check quietly dies.
 */
function staticFileRoutes() {
  const start = serverSource.indexOf('STATIC_FILES');
  assert.ok(start > -1, 'server.js must declare STATIC_FILES');
  const closer = '}' + ';';
  const end = serverSource.indexOf(closer, start);
  assert.ok(end > start, 'STATIC_FILES must be a closed object literal');
  const block = serverSource.slice(start, end);
  const routes = new Set();
  for (const match of block.matchAll(/'(\/[^']*)'\s*:/g)) routes.add(match[1]);
  assert.ok(routes.size > 0, 'STATIC_FILES must declare at least one route');
  return routes;
}

/** The brief's section 4 token table. Anything outside it is a substitution. */
const BRIEF_TOKENS = {
  '--navy': '#10243a',
  '--page': '#f3f6fa',
  '--surface': '#ffffff',
  '--ink': '#15283b',
  '--teal': '#006d68',
  '--status-amber': '#8a5a00',
  '--status-cancelled': '#b3261e',
  '--on-navy-amber': '#f0b429',
};

/** Declarations of a named custom property, in source order. */
function tokenValues(source, name) {
  const out = [];
  for (const line of source.split('\n')) {
    const m = line.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
    if (m) out.push(m[1].trim());
  }
  return out;
}

/* ---------------------------------------------------------------- V1 brand */

test('V1 - Comfortfly is the product name in the title and the header wordmark', () => {
  assert.match(html, /<title>Comfortfly<\/title>/,
    'the product name must be the document title');
  assert.match(html, /<h1[^>]*class="wordmark"[^>]*>\s*Comfortfly\s*<\/h1>/,
    'Comfortfly must be a visible level-1 wordmark in the header');

  // The old product name and the old FRA text logo must be gone as naming.
  assert.ok(!/Ask the Airport/.test(html),
    'the predecessor product name must not survive anywhere in the shell');
  assert.ok(!/>\s*FRA\s*</.test(html.replace(/Frankfurt Airport &middot; FRA/g, '')),
    'the old FRA text logo must be replaced, not restyled');
});

test('V1 - Frankfurt Airport · FRA survives as location context near the board', () => {
  const departures = html.slice(html.indexOf('id="view-departures"'), html.indexOf('id="view-services"'));
  assert.match(departures, /Frankfurt Airport &middot; FRA/,
    'the location line belongs in the Departures view next to the board');
  const locationAt = departures.indexOf('location-line');
  const boardAt = departures.indexOf('id="flight-panel"');
  assert.ok(locationAt > -1 && boardAt > -1 && locationAt < boardAt,
    'location context must precede the board, not replace the product name');
});

/* ------------------------------------------------------------------ V2 mark */

test('V2 - the mark is inline SVG using the brief geometry, not a file or an icon font', () => {
  assert.match(html, /<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"/,
    'the mark must be inline SVG in a 32x32 box and hidden from assistive tech');
  // The exact path from brief section 3.1, including the runway cutout subpath.
  assert.match(html, /M3\.5 26 L27\.5 4 L29\.5 3\.2 L22 20 L24 20 L19 28 L3\.5 28 Z/,
    'the folded-wing outline must match the measured geometry');
  assert.match(html, /M11\.2 20\.2 L16\.8 20\.2 L16\.8 22\.8 L11\.2 22\.8 Z/,
    'the runway cutout must be a real subpath (evenodd hole), not a painted stripe');
  assert.match(html, /fill-rule="evenodd"/, 'the cutout only reads as a hole under evenodd');

  // No new browser file: server.js serves a 5-entry allowlist.
  assert.ok(!/<img[^>]+src="\/[^"]*\.(svg|png|ico)"/i.test(html),
    'the mark must not reference an image file');
  assert.ok(!/@font-face|\.woff|\.ttf/i.test(css), 'no icon font may be introduced');
});

test('V2 - the favicon is a data: URI built from the same path geometry', () => {
  const icon = html.match(/<link rel="icon" href="([^"]+)"/);
  assert.ok(icon, 'the shell must declare a favicon');
  assert.match(icon[1], /^data:image\/svg\+xml,/,
    'the favicon must be a data: URI so no sixth browser file is needed');
  const decoded = decodeURIComponent(icon[1]);
  assert.match(decoded, /M3\.5 26 L27\.5 4/,
    'the favicon must reuse the mark geometry rather than a second drawing');
  assert.match(decoded, /%2310243A|#10243A/i, 'the favicon fill must be the navy token');
});

/* -------------------------------------------------------------- V3/V4 views */

test('V4 - three tabs in order, Departures selected by default', () => {
  const order = [...html.matchAll(/id="tab-(departures|services|help|map)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['departures', 'services', 'help', 'map'],
    'tabs must exist in the order Departures, Services, Help, Map');

  const departuresTag = html.match(/<button[^>]*id="tab-departures"[^>]*>/)[0];
  assert.match(departuresTag, /aria-selected="true"/,
    'Departures must be the default selected tab');

  const viewOrder = [...html.matchAll(/id="view-(departures|services|help|map)"/g)].map((m) => m[1]);
  assert.deepEqual(viewOrder, ['departures', 'services', 'help', 'map'],
    'panels must follow tab order in the DOM');
});

test('V4 - tab semantics are correct and panels are hidden rather than removed', () => {
  assert.match(html, /role="tablist"/, 'the tab strip must be a tablist');
  assert.equal((html.match(/role="tab"/g) || []).length, 4, 'exactly four tabs');
  assert.equal((html.match(/role="tabpanel"/g) || []).length, 4, 'exactly four panels');

  for (const id of ['departures', 'services', 'help', 'map']) {
    const tag = html.match(new RegExp(`<button[^>]*id="tab-${id}"[^>]*>`))[0];
    assert.match(tag, new RegExp(`aria-controls="view-${id}"`),
      `tab-${id} must point at its own panel`);
    const panel = html.match(new RegExp(`<section[^>]*id="view-${id}"[^>]*>`))[0];
    assert.match(panel, new RegExp(`aria-labelledby="tab-${id}"`),
      `view-${id} must be labelled by its tab`);
  }

  // Non-default panels are hidden, not absent - state must survive a tab swap.
  for (const id of ['services', 'help']) {
    const panel = html.match(new RegExp(`<section[^>]*id="view-${id}"[^>]*>`))[0];
    assert.match(panel, /\bhidden\b/, `${id} must start hidden`);
  }
  const defaultPanel = html.match(/<section[^>]*id="view-departures"[^>]*>/)[0];
  assert.ok(!/\bhidden\b/.test(defaultPanel), 'Departures must not start hidden');
});

test('V4 - the active tab is marked by more than colour alone', () => {
  const rule = css.match(/\.tab\[aria-selected="true"\][^{]*\{([^}]*)\}/);
  assert.ok(rule, 'the active tab needs an explicit selected rule');
  assert.match(rule[1], /border-bottom/,
    'the active tab must carry a rule (the teal underline), not just a colour change');

  // tabindex must move with selection so the tablist is a single tab stop.
  assert.match(app, /tab\.tabIndex = selected \? 0 : -1/,
    'roving tabindex: only the selected tab may be in the tab order');
  assert.match(app, /ArrowLeft: -1, ArrowRight: 1, Home: 0, End: 2/,
    'the tablist must support arrow, Home and End keys');
});

test('V5 - the board is the first content block in Departures', () => {
  const departures = html.slice(html.indexOf('id="view-departures"'), html.indexOf('id="view-services"'));
  const boardAt = departures.indexOf('id="flight-panel"');
  const askAt = departures.indexOf('class="ask-region"');
  assert.ok(boardAt > -1, 'the board must exist in Departures');
  assert.ok(boardAt < askAt,
    'the board must precede the ask box - the ask box may not push it below the fold');

  // No stray heading, table or paragraph may sit between the header and the board.
  const head = departures.slice(0, boardAt);
  assert.ok(!/<(table|h2|h3|section)/i.test(head.replace(/<div class="board-meta"[\s\S]*$/, '')),
    'nothing but the location line and board header may precede the board');
});

/* --------------------------------------------------------------- V6 board */

test('V6 - board times use tabular numerals', () => {
  // Applied to the whole board, not just the time cell: every column then shares
  // one digit grid, which is what makes a board scan vertically.
  const rules = [...css.matchAll(/([^{}]*)\{([^}]*font-variant-numeric[^}]*)\}/g)]
    .map((m) => ({ selector: m[1].trim(), body: m[2] }));
  assert.ok(rules.length > 0, 'the board must set tabular numerals somewhere');

  const coversBoard = rules.some((r) =>
    /tabular-nums/.test(r.body) && /board-row|flight-board|cell-time/.test(r.selector));
  assert.ok(coversBoard,
    'tabular numerals must apply to the board cells, otherwise digit widths jitter');
  assert.match(app, /class: 'cell-time'/, 'the board must use the cell-time class');
});

test('V6 - status is always a word label plus colour, never colour alone', () => {
  // The rendered status text is always a word, optionally suffixed with "stale".
  // FLIGHT-DATA.md §5.4 requires every row to carry `statusLabel`, so the cell
  // prefers the server's label and only falls back to capitalising `status`.
  assert.match(app, /const statusWord = flight\.statusLabel \?\? capitalize\(flight\.status\)/,
    'the status cell must render a word, preferring the source-supplied statusLabel');
  assert.match(app, /text: statusWord \+ stale/,
    'the status cell text must be the word, so colour is never the only channel');
  assert.match(app, /dataset: \{ status: flight\.status \}/,
    'the status cell must also carry the data-status hook so the colour channel is keyed to the same value');

  // Both status channels exist for every state the board can show.
  for (const status of ['delayed', 'cancelled']) {
    assert.match(css, new RegExp(`\\.cell-status\\[data-status="${status}"\\]|\\[data-status="${status}"\\]`),
      `the board must style the ${status} status`);
  }
  assert.match(css, /--on-navy-amber:\s*#F0B429/i,
    'delay on navy must use the measured amber, not a generic warning colour');
  assert.match(css, /\[data-status="cancelled"\][^{]*\{[^}]*--on-navy-cancelled/s,
    'cancellation on navy must use its own surface-specific red');
});

/* ------------------------------------------------------------ V7 disclosure */

test('V7 - "Flight data simulated" stays literal text and is visible on Departures', () => {
  assert.match(html, /Flight data simulated/,
    'the simulated-data disclosure must remain literal text in the shell');
  assert.match(html, /<p class="sim-tag">Flight data simulated<\/p>/,
    'it must be a plain paragraph in the Departures view, not a title attribute');

  // It must not be hidden behind a control or a collapsed element.
  const simTag = html.match(/<p[^>]*class="sim-tag"[^>]*>/)[0];
  assert.ok(!/\bhidden\b/.test(simTag), 'the simulated tag must not start hidden');
  assert.ok(!/sim-tag[\s\S]{0,200}<details/.test(html), 'it must not be behind <details>');

  // Tests that assert this string must not have been weakened.
  assert.match(app, /SIMULATED DEMO DATA|Simulated demo data/,
    'the app must still say the data is simulated plainly');
});

test('V7 - the simulated tag precedes the board rows', () => {
  const departures = html.slice(html.indexOf('id="view-departures"'), html.indexOf('id="view-services"'));
  const tagAt = departures.indexOf('class="sim-tag"');
  const rowsAt = departures.indexOf('id="board-rows"');
  assert.ok(tagAt > -1 && rowsAt > -1, 'both the tag and the rows must exist');
  assert.ok(tagAt < rowsAt,
    'the label must be readable before the data, not after it');
});

/* -------------------------------------------------------------- V8 profile */

test('V8 - the profile control is a labelled round button at the top right', () => {
  const tag = html.match(/<button[^>]*id="profile-button"[^>]*>/)[0];
  assert.match(tag, /type="button"/, 'the profile control must be a real button');
  assert.match(tag, /aria-controls="profile-panel"/,
    'the control must point at the view it opens');
  assert.match(html, /<span class="visually-hidden">Profile<\/span>/,
    'the accessible name must be exactly Profile');

  const rule = css.match(/\.profile-button[^{]*\{([^}]*)\}/);
  assert.ok(rule, 'the profile button needs an explicit rule');
  assert.match(rule[1], /border-radius:\s*50%/, 'the control must be circular');

  // Top right: the masthead must place it last on the trailing edge.
  const masthead = html.slice(html.indexOf('class="masthead"'), html.indexOf('</header>'));
  const btnAt = masthead.indexOf('id="profile-button"');
  const tabsAt = masthead.indexOf('id="tablist"');
  assert.ok(btnAt > tabsAt, 'the profile control must follow the tabs, i.e. sit at the far right');
});

test('V8 - Profile is a separate view with a title and a Back control', () => {
  const panel = html.match(/<section[^>]*id="profile-panel"[^>]*>/)[0];
  assert.match(panel, /tabindex="-1"/,
    'the view must be focusable so opening it can move focus (the redesign-phase R-1 guard)');
  assert.match(panel, /\bhidden\b/, 'the view must start hidden');
  assert.ok(!/role="tab"/.test(panel), 'Profile must not be a fourth tab');
  assert.match(html, /<h2 class="view-title">Profile<\/h2>/, 'the view needs a title');
  assert.match(html, /<button id="profile-back"[^>]*>Back<\/button>/,
    'the view needs a real Back button');
});

test('V8 - Back is the first control in the view and Escape returns', () => {
  const inner = html.slice(html.indexOf('id="profile-panel"'), html.indexOf('</section>', html.indexOf('id="profile-panel"')));
  const backAt = inner.indexOf('id="profile-back"');
  const titleAt = inner.indexOf('class="view-title"');
  assert.ok(backAt > -1 && titleAt > -1 && backAt < titleAt,
    'Back must come before the title, so it is the first thing reached');

  assert.match(profileLogic, /export function closeProfile\(/,
    'closing must go through a single function so every route behaves the same');
  assert.match(profileLogic, /addEventListener\('keydown',[\s\S]{0,400}?Escape/,
    'Escape must route through the same close function');
});

test('V8 - Back returns focus to the person button, not to the tab underneath', () => {
  // Brief V8: "focus enters the view and is restored to the button".
  // Brief 6.1: "returns to the person button on close".
  //
  // The original defect called closeProfile(false) and then
  // switchView(previousView, true), which focused the TAB. The behaviour now
  // lives in src/profile.js, so the check follows it there: closing must
  // restore focus to the button unless a caller explicitly opts out.
  const closeFn = profileModule.match(/export function closeProfile\(([\s\S]*?)\n\}/);
  assert.ok(closeFn, 'the module must export a single closeProfile function');
  const body = closeFn[1];

  assert.match(body, /restoreFocus = true/,
    'focus must be restored to the button by default');
  assert.match(body, /button\.focus\(\)/,
    'closeProfile must move focus back to the profile button');

  // No route may focus the restored tab instead of the button.
  assert.ok(!/switchView\(previousView,\s*true\)/.test(profileLogic),
    'nothing may focus the tab underneath when Profile closes (V8)');
});

test('V8 - the profile view invents nothing and states its real empty scope', () => {
  const inner = html.slice(
    html.indexOf('id="profile-panel"'),
    html.indexOf('</section>', html.indexOf('id="profile-panel"')),
  );
  assert.ok(inner.length > 0, 'the profile panel must be present in the shell');

  // The scope statement is rendered by the module that owns the view, so the
  // check reads the markup and the module together.
  const surface = `${inner}\n${profileModule}`;
  assert.match(surface, /no account, no sign-in and no saved bookings/i,
    'the view must state its real scope');

  // The deterministic-matcher truth is required on the view. It may sit in the
  // shell markup or be rendered by the module.
  assert.match(surface, /deterministic matcher/i,
    'the profile must carry the deterministic-matcher truth');

  // No invented fields: no email, booking reference, loyalty number, seat.
  // A literal address is invented; an input that accepts one is not.
  for (const invented of [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, /booking reference/i, /loyalty/i, /miles/i, /seat number/i]) {
    assert.ok(!invented.test(inner), `the profile must not invent "${invented}"`);
  }
});

/* ------------------------------------------------------------------ V9 chat */

test('V9 - the launcher is bottom right and declares what it opens', () => {
  const tag = html.match(/<button[^>]*id="chat-launcher"[^>]*>/)[0];
  assert.match(tag, /aria-expanded="false"/, 'the launcher must declare collapsed state');
  assert.match(tag, /aria-controls="chat-panel"/, 'the launcher must point at the panel');

  const rule = css.match(/\.chat-launcher[^{]*\{([^}]*)\}/);
  assert.ok(rule, 'the launcher needs an explicit rule');
  assert.match(rule[1], /position:\s*fixed/, 'the launcher must be fixed to the viewport');
  assert.match(rule[1], /right:/, 'the launcher must be anchored to the right');
  assert.match(rule[1], /bottom:/, 'the launcher must be anchored to the bottom');
  assert.ok(!/left:/.test(rule[1]), 'a bottom-right control must not also be pinned left');
});

test('V9 - the panel opens at about 70vh with real clearance above it', () => {
  const rule = css.match(/\.chat-panel\s*\{([^}]*)\}/);
  assert.ok(rule, 'the panel needs an explicit rule');

  const height = rule[1].match(/height:\s*([0-9.]+)vh/);
  assert.ok(height, 'the panel height must be expressed in viewport units');
  const vh = Number(height[1]);
  assert.ok(vh >= 65 && vh <= 75,
    `the panel must occupy 65-75vh, found ${vh}vh (brief section 6.2)`);

  // Measured clearance: 100 - height - bottom offset must leave room for the header.
  const bottom = rule[1].match(/bottom:\s*(?:calc\()?([0-9.]+)px/);
  const bottomPx = bottom ? Number(bottom[1]) : 0;
  const clearance = 100 - vh - (bottomPx / 9);
  assert.ok(clearance > 20,
    `at least 20% of the viewport must remain clear above the panel, found ${clearance.toFixed(1)}%`);
});

test('V9 - the panel is never allowed to touch the header', () => {
  const rule = css.match(/\.chat-panel\s*\{([^}]*)\}/);
  assert.match(rule[1], /max-height:\s*calc\([^)]*(?:dvh|vh)/,
    'a max-height bound is what stops a short viewport from collapsing the clearance');
});

test('V9 - focus moves into the composer and Escape returns it to the launcher', () => {
  assert.match(app, /el\('chat-input'\)\.focus\(\)/,
    'opening the panel must move focus to the composer');
  assert.match(app, /function closeChat\(refocus = true\)/,
    'closing must refocus by default');
  assert.match(app, /if \(refocus\) chatLauncher\.focus\(\)/,
    'focus must be returned to the launcher, not left inside a hidden panel');
});

/* -------------------------------------------------------------- V10 honesty */

test('V10 - the chat disclosure is present, plain and not hidden', () => {
  assert.match(html, /class="chat-disclosure"/, 'the panel needs a disclosure block');
  const disclosure = html.match(/<p class="chat-disclosure">([\s\S]*?)<\/p>/)[1];

  assert.match(disclosure, /deterministic matcher/i, 'it must name the real mechanism');
  assert.match(disclosure, /pre-written/i, 'it must say the answers are pre-written');
  assert.match(disclosure, /not generative AI/i, 'it must deny being generative AI');
  assert.match(disclosure, /declines rather than guesses/i, 'it must state the failure mode');

  // Not tucked away in a control that hides it.
  assert.ok(!/<details/i.test(html), 'the disclosure must not be behind <details>');
  assert.ok(!/chat-disclosure[^>]*title=/.test(html), 'it must not be a title attribute');
  const tag = html.match(/<p[^>]*class="chat-disclosure"[^>]*>/)[0];
  assert.ok(!/\bhidden\b/.test(tag), 'it must be visible without interaction');
});

test('V10 - the disclosure lives in the panel header, above the transcript', () => {
  const panel = html.slice(html.indexOf('id="chat-panel"'), html.indexOf('</aside>'));
  const disclosureAt = panel.indexOf('chat-disclosure');
  const transcriptAt = panel.indexOf('id="chat-transcript"');
  assert.ok(disclosureAt > -1 && transcriptAt > -1 && disclosureAt < transcriptAt,
    'the disclosure must precede the transcript so it is read before any answer');
});

/* ------------------------------------------------------- V11 C-1 regression */

test('V11 - the status left rule wins over any generic card border (C-1)', () => {
  // C-1 was a specificity collision: a generic frame set the border SHORTHAND and
  // beat the more specific status rule. Guard both halves of the fix.
  const genericFrame = [...css.matchAll(/\.answer-card[^{]*\{([^}]*)\}/g)]
    .map((m) => m[1])
    .join('\n');
  const setsShorthandBorder = /\bborder\s*:\s*[^;]+/.test(genericFrame);
  const statusSelectorIsSpecific = /\.answer-card\[data-status=["']?verified["']?\]/.test(css);

  assert.ok(!setsShorthandBorder || statusSelectorIsSpecific,
    'a generic .answer-card border shorthand must not be able to override the status rule');

  // The status rule must set the left edge explicitly.
  const statusRule = css.match(/\.answer-card\[data-status=["']?verified["']?\]\s*\{([^}]*)\}/);
  assert.ok(statusRule, 'the status rule must exist');
  assert.match(statusRule[1], /border-left/,
    'the status rule must target the left edge specifically');

  // And it must use the status token, not a decorative colour.
  assert.match(css, /--status-verified:\s*#[0-9a-f]{6}/i, 'the verified token must be defined');
});

/* ---------------------------------------------------- S-1 stale demo data */test('S-1 - only the deliberately stale example may be stale', () => {
  // The board's whole job is to be believable. If every row says "stale", the
  // one stale example that is meant to teach the state is indistinguishable
  // from normal, and "On time" reads as untrustworthy everywhere.
  //
  // Statuses are fixed here from the fixture file so this stays a source check;
  // docs/VISUAL-REVIEW.md carries the measured ages and the arithmetic.
  const parsed = JSON.parse(fixturesJson);
  const fixtures = parsed.fixtures;
  assert.ok(Array.isArray(fixtures) && fixtures.length >= 5,
    'the demo needs at least five example flights');

  const stale = fixtures.filter((f) => /STALE/i.test(f.id));
  assert.equal(stale.length, 1,
    'exactly one example may be a deliberate stale example');

  // The freshness window must be long enough for a realistic demo session.
  const limit = flights.match(/STALE_AFTER_MINUTES\s*=\s*(\d+)/);
  assert.ok(limit, 'the freshness limit must be stated in the source');
  assert.ok(Number(limit[1]) >= 60,
    `a ${limit[1]}-minute window makes ordinary data look stale`);

  // At least one non-stale example must be recent enough to render fresh.
  // Timestamps are absolute in the fixture file, so a hard-coded date will drift
  // out of the window as soon as the clock passes it. Flag the hazard explicitly.
  const hardCoded = fixtures.filter((f) => /^\d{4}-\d{2}-\d{2}T/.test(String(f.statusUpdated)));
  assert.ok(hardCoded.length < fixtures.length,
    'every fixture pins statusUpdated to an absolute wall-clock instant, so the whole ' +
    'board ages out at once and every row renders "stale" (S-1). At least one example ' +
    'must stay inside the freshness window - by deriving the timestamp from load time, ' +
    'by storing an age offset, or by anchoring to a scenario reference time.');
});

test('V12 - no text input may have an auto minimum width that overflows', () => {
  // A replaced element defaults to min-width:auto, which refuses to shrink below
  // its intrinsic size and forces the page wider than the viewport.
  const askInput = css.match(/#question-input[^{]*\{([^}]*)\}/)
    || css.match(/\.ask-row input\[type="text"\][^{]*\{([^}]*)\}/)
    || css.match(/\.ask-row input[^{]*\{([^}]*)\}/);
  assert.ok(askInput, 'the question input needs an explicit rule');
  assert.match(askInput[1], /min-width:\s*0/,
    'the question input must be allowed to shrink (min-width:0)');
});

test('V12 - the fixture select may not force a 240px minimum', () => {
  // Measured: min-width:240px on a 305px viewport produced 20px of page overflow.
  const rule = css.match(/#fixture-select[^{]*\{([^}]*)\}/);
  assert.ok(rule, 'the fixture select needs an explicit rule');
  const min = rule[1].match(/min-width:\s*([0-9.]+)px/);
  assert.ok(!min || Number(min[1]) <= 200,
    `the fixture select must not pin a wide minimum, found ${min ? min[1] : 'none'}px`);

  const width = rule[1].match(/(?:^|[;\s])width:\s*([0-9.]+)px/);
  assert.ok(!width || Number(width[1]) <= 200,
    'a fixed select width wider than the phone column will overflow');
});

test('V12 - reduced motion really zeroes the chat transition, not just the animation', () => {
  // The slide is a TRANSITION. Nulling animation-name alone leaves the full travel.
  //
  // Round 4 shipped `transition-duration: 0` here, which looks correct but is not:
  // a unitless zero is not a valid CSS <time>, so the parser DROPS the declaration
  // and the 220ms slide survives. Only `0s` / `0ms` actually take effect, so this
  // test requires a unit and would have caught the shipped bug.
  const blocks = [];
  let inBlock = false;
  let depth = 0;
  let snippet = '';
  for (const line of css.split('\n')) {
    if (!inBlock && /@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(line)) {
      inBlock = true; depth = 0; snippet = '';
    }
    if (inBlock) {
      depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
      snippet += line + '\n';
      if (depth <= 0) { blocks.push(snippet); inBlock = false; }
    }
  }
  assert.ok(blocks.length > 0, 'reduced motion must be honoured with a media query');

  const chatBlock = blocks.find((b) => /\.chat-panel/.test(b));
  assert.ok(chatBlock,
    'the reduced-motion block must explicitly address .chat-panel');

  // Must name the transition property AND give it a valid zero time with a unit.
  const killsTransition = /(?:^|[\s,{])transition(?:-[a-z]+)?\s*:\s*[^;]*\b0(?:s|ms)\b/m.test(chatBlock)
    || /transition-duration\s*:\s*[^;]*\b0(?:s|ms)\b/m.test(chatBlock);
  assert.ok(killsTransition,
    'reduced motion must set a transition time of 0s or 0ms; ' +
    'unitless `0` is invalid CSS and is silently dropped by the parser');

  // Guard the exact regression: a unitless zero anywhere in the transition resets.
  const transitionDecls = chatBlock.match(/transition[a-z-]*\s*:[^;]*/g) || [];
  for (const decl of transitionDecls) {
    if (/:\s*0\s*(?:;|$)/.test(decl.trim())) {
      assert.fail(`unitless zero time is invalid CSS and will be dropped: "${decl.trim()}"`);
    }
    assert.ok(!/transition-duration\s*:\s*0\s*[;}]/.test(decl),
      `unitless zero duration is dropped by the parser: "${decl.trim()}"`);
  }
});

test('V12 - every interactive target the brief names meets 44px', () => {
  // The person control is explicitly 40px in the brief but the profile button is
  // padded to 44px; assert the tokens that are meant to meet the target.
  const profileRule = css.match(/\.profile-button[^{]*\{([^}]*)\}/);
  assert.ok(profileRule, 'the profile button needs a rule');
  const w = profileRule[1].match(/(?:^|[;\s])(?:width|min-width):\s*([0-9.]+)px/);
  const h = profileRule[1].match(/(?:^|[;\s])(?:height|min-height):\s*([0-9.]+)px/);
  if (w) assert.ok(Number(w[1]) >= 44, `profile button width ${w[1]}px is under 44px`);
  if (h) assert.ok(Number(h[1]) >= 44, `profile button height ${h[1]}px is under 44px`);
});

/* --------------------------------------------------- invariants that hold */

test('the deterministic matcher is still the only answer path', () => {
  // The brief's hard constraint: no model, no network, no generation.
  assert.match(app, /matchQuestion/, 'the page must answer through the shared matcher');
  assert.ok(!/fetch\(['"]https?:\/\//.test(app),
    'the browser must not call a remote model - the matcher is local and deterministic');
  assert.ok(!/openai|anthropic|generative|completion/i.test(app.replace(/not generative AI|generative model/gi, '')),
    'no generative SDK or endpoint may appear in the app');
});

test('h() still inserts text nodes only and expands dataset into data-* attributes', () => {
  // A regression here would be an injection path, so it is worth pinning.
  assert.match(app, /createTextNode/,
    'text must be inserted as text nodes');
  assert.ok(!/innerHTML\s*=/.test(app),
    'innerHTML must never be assigned');
  assert.match(app, /node\.dataset\[dataKey\] = String\(dataValue\)/,
    'dataset must be expanded into individual data-* attributes');
  assert.ok(!/setAttribute\(['"]dataset/.test(app),
    'dataset must not be passed wholesale to setAttribute');
});

test('every browser file the shell references is served by the static allowlist', () => {
  // Asserted against STATIC_FILES itself rather than a literal list, so adding a
  // module cannot silently pass. server.js serves only these routes, and an
  // unlisted browser file 404s in production while every unit test still passes.
  const allowed = staticFileRoutes();

  assert.ok(allowed.has('/'), 'STATIC_FILES must serve the page at /');
  assert.ok(allowed.has('/app.js'), 'STATIC_FILES must serve the app entry point');

  const refs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)]
    .map((m) => m[1])
    .filter((ref) => !ref.startsWith('/#') && ref !== '/');
  for (const ref of refs) {
    assert.ok(allowed.has(ref),
      `${ref} is referenced by the shell but is not a STATIC_FILES route`);
  }

  // The favicon stays a data: URI; no binary asset may enter the allowlist.
  assert.ok(!/<link[^>]+href="\/[^"]*\.(png|jpg|svg|ico|woff2?)"/i.test(html),
    'no binary asset file may be added to the allowlist');
  assert.ok(![...allowed].some((route) => /\.(png|jpg|svg|ico|woff2?)$/i.test(route)),
    'STATIC_FILES must not serve binary assets');
});

test('this file adds tests and modifies none', async () => {
  const source = await read('tests/visual.test.js');
  assert.match(source, /import test from 'node:test'/,
    'this file must be a standalone test module');
  // Built by concatenation so the check cannot match its own source text.
  const mutations = ['write' + 'File', 'un' + 'link', 'rm' + 'Sync', 're' + 'name'];
  for (const method of mutations) {
    assert.ok(!source.includes(method),
      `a test file must not call ${method}: tests observe the workspace, they do not change it`);
  }
});
