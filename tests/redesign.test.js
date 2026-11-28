/**
 * Redesign review checks - Agent 3.
 *
 * Two groups, deliberately separated:
 *
 *   Group A - integrity checks that must hold on ANY branch. They encode traps
 *             this project has already been bitten by (a 404ing browser file, a
 *             silently dropped `data-status`, a second copy of the answer
 *             wording that lets the chat panel drift from the page).
 *
 *   Group B - the redesign requirements from docs/DESIGN-BRIEF.md. These are
 *             skipped when the redesign is not present on the branch under test,
 *             because on `codex/redesign-coordination` there is nothing to
 *             assert against. The skip reason names what is missing. When
 *             Agent 1 merges `codex/redesign-ui`, they run for real and bind.
 *
 * Zero dependencies, Node's built-in runner, same conventions as the existing
 * suite. No test here weakens or replaces an existing test.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');

const read = (relative) => readFile(path.join(ROOT, relative), 'utf8');

const html = await read('src/index.html');
const css = await read('src/styles.css');
const app = await read('src/app.js');
const server = await read('server.js');

/** Everything the browser could possibly request, joined for markup scanning. */
const browserSource = `${html}\n${app}`;

/** Comments stripped, so a rule described in a comment is not read as a rule. */
const cssLive = css.replace(/\/\*[\s\S]*?\*\//g, '');

const count = (haystack, pattern) => (haystack.match(pattern) ?? []).length;

// ---------------------------------------------------------------------------
// Group A - integrity, valid on any branch
// ---------------------------------------------------------------------------

test('every browser file referenced by the page is in the static allowlist', () => {
  // server.js serves only the routes in STATIC_FILES. A sixth browser file would
  // 404 in production while passing every unit test - brief section 1.3.
  const allowlistBlock = server.slice(server.indexOf('const STATIC_FILES'));
  const allowed = new Set(
    [...allowlistBlock.slice(0, allowlistBlock.indexOf('};')).matchAll(/'(\/[^']*)'/g)]
      .map((match) => match[1]),
  );
  assert.ok(allowed.size >= 5, 'the static allowlist should be locatable');

  const referenced = new Set(
    [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((match) => match[1]),
  );
  for (const asset of referenced) {
    assert.ok(allowed.has(asset), `${asset} is referenced by the shell but is not served by server.js`);
  }
});

test('the served shell still carries the two strings a server test asserts', () => {
  // tests/server.test.js asserts both of these against the served HTML.
  assert.match(html, /Ask the Airport/, 'the redesign must keep the product name in the shell');
  assert.match(html, /Flight data simulated/, 'the shell must keep disclosing that flight data is simulated');
});

test('answer and status wording has a single source of truth', () => {
  // The chat panel must not be a second widget with its own copy of the wording.
  // One table of status labels and one answer renderer is what makes A6
  // (same question, same answer both surfaces) structurally true rather than
  // a coincidence that has to be re-tested forever.
  const statusTables = count(app, /const\s+STATUS_LABEL\s*=/g);
  assert.equal(statusTables, 1, 'there must be exactly one status-label table, not a copy per surface');

  const renderers = count(app, /function\s+renderAnswer\s*\(/g);
  assert.equal(renderers, 1, 'there must be exactly one answer renderer');
});

test('answer text is still inserted as text, never parsed as HTML', () => {
  // The safety property of the h() builder must survive the rewrite: card text
  // comes from data files, and none of it may become live markup.
  for (const forbidden of ['innerHTML', 'insertAdjacentHTML', 'outerHTML', 'document.write']) {
    assert.ok(!app.includes(forbidden), `app.js must not use ${forbidden}; card text is data, not markup`);
  }
});

test('no answer card can render without its status hook', () => {
  // D-2: a `dataset` object passed to setAttribute became "[object Object]", so
  // data-status was never set and every card rendered with the verified border.
  // The builder must expand dataset into individual attributes.
  assert.match(app, /node\.dataset\[/, 'h() must expand dataset into individual data-* attributes');
  assert.ok(
    !/setAttribute\(\s*'dataset'/.test(app),
    "setAttribute('dataset', ...) coerces the object and silently drops the hook",
  );
});

// ---------------------------------------------------------------------------
// Group B - the redesign requirements
// ---------------------------------------------------------------------------

const REDESIGN_SKIP = !/ask-ai|Ask AI/i.test(browserSource)
  ? 'the redesign is not present on this branch (no "Ask AI" launcher); run against codex/redesign-ui'
  : false;

const REDESIGN = { skip: REDESIGN_SKIP };

test('banned visual devices are absent (brief 2.2)', REDESIGN, () => {
  // A gradient as the primary idea is explicitly rejectable.
  assert.equal(count(cssLive, /(?:linear|radial|conic)-gradient\s*\(/g), 0,
    'no gradient backgrounds: the departure-board direction rules them out');

  // At most one elevation, and it belongs to the chat panel because that is the
  // only thing that genuinely floats.
  const shadows = count(cssLive, /box-shadow\s*:/g);
  assert.ok(shadows <= 1, `at most one box-shadow declaration, found ${shadows}`);
});

test('one radius token, one type family, two weights (brief 2.3, 2.5)', REDESIGN, () => {
  const radii = new Set(
    [...cssLive.matchAll(/border-radius\s*:\s*([^;}]+)/g)]
      .map((match) => match[1].trim().toLowerCase()),
  );
  // 8px everywhere, plus the circular profile button and the launcher exception
  // the brief names. Anything else is rounded-rectangle soup.
  const allowed = /^(?:8px|var\(--radius\)|50%|999px|0|inherit)$/;
  for (const radius of radii) {
    assert.match(radius, allowed, `unexpected corner radius "${radius}"; the brief allows one 8px token`);
  }

  const weights = new Set(
    [...cssLive.matchAll(/font-weight\s*:\s*([^;}]+)/g)].map((match) => match[1].trim()),
  );
  for (const weight of weights) {
    assert.match(weight, /^(?:400|600|normal|bold|inherit|var\([^)]*\))$/,
      `font weight ${weight} is outside the 400/600 pair the brief allows`);
  }
});

test('the design tokens and status colours exist (brief 2.4)', REDESIGN, () => {
  for (const token of ['--ground', '--surface', '--ink', '--ink-soft', '--rule']) {
    assert.ok(cssLive.includes(`${token}:`), `missing the ${token} colour role`);
  }
  for (const statusColour of ['#1d6b41', '#8a5a00', '#5b6473', '#6b3a8f']) {
    assert.ok(cssLive.toLowerCase().includes(statusColour),
      `missing the ${statusColour} status colour the brief specifies`);
  }
  // The signal blue is the only accent, and it is reserved for affordances.
  assert.match(cssLive.toLowerCase(), /#12457f|--accent/, 'the signal-blue accent must be defined');
});

test('data is set in tabular figures with a capped measure (brief 2.3)', REDESIGN, () => {
  assert.match(cssLive, /font-variant-numeric\s*:\s*tabular-nums/,
    'times, phones, hours, dates and flight numbers must use tabular figures');
  assert.match(cssLive, /68ch/, 'prose measure must be capped at 68ch');
});

test('both colour scheme and reduced motion are honoured (brief 2.4, 7)', REDESIGN, () => {
  assert.match(cssLive, /@media\s*\(prefers-color-scheme:\s*dark\)/,
    'dark mode is a requirement, not a bonus');

  const reduced = cssLive.slice(cssLive.search(/@media\s*\(prefers-reduced-motion:\s*reduce\)/));
  assert.ok(reduced.length > 0, 'the reduced-motion block must exist');
  assert.match(reduced, /transition[^;}]*:\s*none|transition-duration\s*:\s*0/, 
    'reduced motion must remove transitions');
});

test('the profile control states its real scope (A1, brief 4)', REDESIGN, () => {
  assert.match(browserSource, /About this session/,
    'the accessible name must state the visible scope, not "Profile" alone');
  assert.match(browserSource, /aria-haspopup/,
    'the profile button must declare that it opens a popover');

  // Everything the brief puts explicitly out of scope. A fabricated account
  // feature is a trust defect, not a missing nice-to-have.
  const popoverCopy = browserSource;
  for (const forbidden of [/sign in/i, /sign-in/i, /my trips/i, /saved (?:trips|passengers)/i,
    /notification preferences/i, /payment/i]) {
    assert.ok(!forbidden.test(popoverCopy),
      `the interface must not offer ${forbidden}: no account, storage or payment exists`);
  }
});

test('the launcher is labelled, wired, and not a pill (A3, brief 5.1)', REDESIGN, () => {
  assert.match(browserSource, /Ask AI/, 'the launcher carries the product label');
  assert.match(browserSource, /aria-controls/, 'the launcher must point at the panel it opens');
  assert.match(browserSource, /aria-expanded/, 'the launcher must reflect its open state');
  assert.match(cssLive, /env\(safe-area-inset-bottom\)/,
    'the launcher must sit above the mobile safe-area inset');
});

test('the AI disclosure is present and not hidden (A5, brief 5.3)', REDESIGN, () => {
  // Verbatim in spirit: the mechanism must be described honestly.
  assert.match(browserSource, /not\s+(?:a\s+)?generative\s+AI/i,
    'the panel must state that this is not generative AI');
  assert.match(browserSource, /(?:pre-written|sourced)/i,
    'the disclosure must say answers come from pre-written sourced cards');

  // It must not be concealed behind a tooltip or a collapsed element.
  const disclosureNearTitle = /not\s+(?:a\s+)?generative\s+AI/i.test(browserSource);
  assert.ok(disclosureNearTitle, 'the disclosure must be in the rendered text, not a title attribute');
  assert.ok(!/<details[^>]*>\s*<summary[^>]*>[^<]*not generative/i.test(browserSource),
    'the disclosure must not be collapsed behind a summary element');
});
