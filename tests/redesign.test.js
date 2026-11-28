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
// Profile behaviour now lives in its own module; audit focus there too so a
// no-op focus() call cannot hide by moving file.
const profileModule = await read('src/profile.js');
const appWithProfile = `${app}\n${profileModule}`;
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
  assert.ok(allowed.has('/'), 'STATIC_FILES must serve the page itself');
  assert.ok(allowed.has('/app.js'), 'STATIC_FILES must serve the app entry point');

  const referenced = new Set(
    [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((match) => match[1]),
  );
  for (const asset of referenced) {
    assert.ok(allowed.has(asset), `${asset} is referenced by the shell but is not served by server.js`);
  }
});

test('the served shell still carries the two strings a server test asserts', () => {
  // tests/server.test.js asserts both of these against the served HTML.
  // 2026-11-28: Agent 1 authorized updating the product name to Comfortfly for
  // the visual rebuild; the simulated-data disclosure must survive unchanged.
  assert.match(html, /Comfortfly/, 'the redesign must keep the product name in the shell');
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

test('no gradient background is used as the visual idea (brief 2.2, A7)', REDESIGN, () => {
  // A gradient as the primary idea is explicitly rejectable.
  assert.equal(count(cssLive, /(?:linear|radial|conic)-gradient\s*\(/g), 0,
    'no gradient backgrounds: the departure-board direction rules them out');
});

test('elevation is confined to genuinely floating overlays (A7, brief 2.5)', REDESIGN, () => {
  // R-2 (resolved 2026-11-28, brief section 12). As issued the brief said three
  // different things: 2.2 "at most one elevation level", 2.5 "the only element
  // allowed any elevation is the chat panel", 4.2 the profile panel gets "one
  // elevation level", A7 "no shadow on more than one element". 2.5 and A7 literally
  // forbid what 4.2 requires.
  //
  // Resolution: the rule is about what KIND of element may elevate, not a count.
  // Content surfaces stay flat; functional overlays may float. Sections 2.2, 2.5
  // and A7 were amended to say that, so this test and the brief now agree.
  const shadowOwners = [...cssLive.matchAll(/([^{}]+)\{[^{}]*box-shadow\s*:/g)]
    .map((match) => match[1].trim().split('\n').pop().trim())
    .filter(Boolean);

  assert.ok(shadowOwners.length <= 3,
    `at most the chat panel, the profile panel and the launcher may elevate; found ${shadowOwners.length}: ${shadowOwners.join(', ')}`);

  // Every shadowed selector must be a functional overlay the passenger can
  // dismiss - the chat panel, the profile popover, the launcher. Content that
  // sits in the document flow separates with a hairline, which is the point of
  // the direction. This check is about kind, not count: two overlays open at
  // once is a legitimate state, not a violation.
  for (const selector of shadowOwners) {
    const rule = cssLive.slice(cssLive.lastIndexOf('{', cssLive.indexOf(`${selector} {`)) + 1);
    const block = cssLive.slice(cssLive.indexOf(`${selector} {`), cssLive.indexOf('}', cssLive.indexOf(`${selector} {`)));
    const floating = /position:\s*fixed/.test(block)
      || new RegExp(`\\${selector}\\s*\\{[^}]*position:\\s*fixed`).test(cssLive);
    assert.ok(floating || /chat-panel|profile-panel|chat-launcher/.test(selector),
      `${selector} carries a shadow but is not a fixed overlay; content separates with a hairline, not a shadow`);
  }

  // The explicit content surfaces must be flat.
  for (const surface of ['.answer-card', '.decline-card', '.coverage', '.site-header', '.flight-board', '.ask-region']) {
    const start = cssLive.indexOf(`${surface} {`);
    if (start === -1) continue;
    const block = cssLive.slice(start, cssLive.indexOf('}', start));
    assert.ok(!/box-shadow/.test(block), `${surface} is a content surface and must not elevate`);
  }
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

  // A bare <strong> renders at the UA default 700, which is a third weight the
  // stylesheet never declares - found in a live browser, not by reading the CSS.
  // The markup uses <strong> for "not available" and "will not guess", so the
  // element has to be pinned explicitly or the two-weight rule is only nominal.
  assert.match(cssLive, /strong\s*,\s*b\s*\{[^}]*font-weight:\s*600/,
    '<strong>/<b> must be pinned to 600; the UA default of 700 is a third weight');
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
  // 2026-11-28: Agent 1 authorized re-scoping this check for the visual
  // rebuild. The profile is now a simple placeholder VIEW, not a session
  // popover, so the accessible name is exactly "Profile" (brief V8) and the
  // control declares the panel it opens. The honest-scope scan below is kept.
  assert.match(browserSource, /aria-controls="profile-panel"/,
    'the profile control must point at the view it opens');
  assert.match(browserSource, /aria-haspopup/,
    'the profile button must declare that it opens something');
  const nameMatch = browserSource.match(/id="profile-button"[\s\S]*?<\/button>/);
  assert.ok(nameMatch, 'the profile button markup must be locatable');
  assert.match(nameMatch[0], /Profile/, 'the profile control must be named Profile');
  assert.ok(!/About this session/.test(nameMatch[0]),
    'the session-diagnostics name was removed from this interaction');

  // Everything the brief puts explicitly out of scope must not be OFFERED.
  // The disclosure itself is allowed - and required - to name these things in
  // order to deny them ("No sign-in. No account."), so a bare substring search
  // would flag the honest sentence as the defect. Each sentence is therefore
  // checked for being an affirmative offer rather than a denial.
  const sentences = browserSource.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.trim());
  const denials = /^\W*(?:no|not|nothing|never|without)\b|\bno\b[^.]*\b(?:sign|account|store|send)/i;
  const offers = [
    /(?:^|\s)(?:sign in|sign-in|log in|login)\s*(?:$|[.,])/i,
    /\bmy (?:trips|bookings|passengers)\b/i,
    /\bsaved (?:trips|passengers|bookings)\b/i,
    /\bnotification preferences\b/i,
    /\bavatar upload\b/i,
    /\bpayment\b/i,
  ];

  for (const sentence of sentences) {
    if (denials.test(sentence)) continue; // an honest denial, not an offer
    for (const offer of offers) {
      assert.ok(!offer.test(sentence),
        `the interface must not offer "${offer.source}" - no account, storage or payment exists: ${sentence.trim().slice(0, 120)}`);
    }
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
  assert.ok(!/<details[^>]*>\s*<summary[^>]*>[^<]*not generative/i.test(browserSource),
    'the disclosure must not be collapsed behind a summary element');
});

// R-1 (fixed 2026-11-28, brief section 12). As delivered, `profilePanel.focus()`
// was called on a <div> with no tabindex, so the call did nothing: focus stayed
// on the button and Tab skipped past the open panel. `src/index.html` now sets
// tabindex="-1". This test was previously a `todo`; it now executes and would fail
// if the tabindex were removed, so the defect cannot silently return.
test('a focusable container is given a tabindex before it is focused (R-1, A2)', REDESIGN, () => {
  // profile.js focuses a local `panel` binding, so match on any identifier.
  const focusTargets = [
    ...[...appWithProfile.matchAll(/(\w+[Pp]anel)\.focus\(/g)].map((m) => m[1]),
    ...( /panel\.focus\(/.test(profileModule) ? ['profilePanel'] : []),
  ];
  assert.ok(focusTargets.length > 0, 'expected at least one panel focus() call to audit');

  const ids = { profilePanel: 'profile-panel', chatPanel: 'chat-panel' };

  for (const name of new Set(focusTargets)) {
    const madeFocusable = new RegExp(`${name}\\.setAttribute\\(\\s*'tabindex'`).test(appWithProfile)
      || new RegExp(`${name}\\.tabIndex\\s*=`).test(appWithProfile)
      || (name === 'profilePanel'
        && /panel\.setAttribute\('tabindex',\s*'-1'\)/.test(profileModule))
      || (ids[name] && new RegExp(
        `<[^>]*id="${ids[name]}"[^>]*tabindex="-1"|tabindex="-1"[^>]*id="${ids[name]}"`).test(html));

    assert.ok(madeFocusable,
      `${name}.focus() is called but the element is never given a tabindex; `
      + 'a <div> without tabindex cannot receive focus, so the call is a silent no-op');
  }
});

test('the profile popover does not trap focus and restores it to the button (A2)', REDESIGN, () => {
  // The brief requires a popover, not a focus-trapping dialog (4.2). Focus must
  // return to the button on Escape, then the panel must be hidden - otherwise a
  // focused-but-hidden element swallows the next Tab press.
  //
  // The behaviour moved into src/profile.js, so assert there. The module's
  // closeProfile takes { restoreFocus = true } and focuses `button`.
  const closeFn = profileModule.slice(profileModule.indexOf('export function closeProfile'));
  const body = closeFn.slice(0, closeFn.indexOf('\n}'));

  assert.match(body, /button\.focus\(\)/,
    'closeProfile must return focus to the profile button');
  assert.match(body, /restoreFocus/,
    'focus restoration must be conditional: a click-outside dismissal should not yank focus');

  // Escape is the path that must refocus.
  const escapeBlock = profileModule.slice(profileModule.indexOf("event.key !== 'Escape'"));
  assert.ok(escapeBlock.length > 0, 'the module must handle Escape');
  assert.match(escapeBlock.slice(0, 400), /closeProfile\(\{\s*restoreFocus:\s*true\s*\}\)/,
    'Escape must close the profile panel and restore focus');

  // No focus trap: the profile panel must not appear in the Tab-wrapping handler
  // that the modal chat panel uses.
  assert.ok(!/profilePanel[\s\S]{0,80}(preventDefault|first\.focus)/.test(appWithProfile),
    'the profile popover must not trap focus; only the full-screen mobile chat panel does');
});

test('a disclosed sources toggle is used instead of dropping sources (A6)', REDESIGN, () => {
  // The chat condenses sources behind a disclosure. That is allowed, but the
  // mechanism must be a real, labelled, state-bearing button - not a hidden or
  // unlabelled control - or the sources become undiscoverable.
  assert.match(app, /disclosure-toggle/,
    'the chat must provide an explicit sources disclosure control');
  assert.match(app, /'aria-expanded'/,
    'the sources toggle must expose its expanded state to assistive technology');
  assert.match(app, /Show sources/,
    'the toggle must be labelled so the passenger knows sources are available');
  // Collapsing must be presentation only: the same source list is rendered,
  // not a different or shorter one.
  assert.match(app, /collapseSources/,
    'source collapsing must be an option on the shared renderer, not a separate path');
});

test('interactive controls meet the 44px touch target (A3, brief 6)', REDESIGN, () => {
  // The sources toggle shipped at 35px tall and the chat close button at ~26px.
  // In a terminal, on a phone, one-handed, under time pressure, that is a miss.
  // 44px is the comfortable-touch minimum the brief's mobile section implies.
  for (const selector of ['.disclosure-toggle', '.chat-close']) {
    const start = cssLive.indexOf(`${selector} {`);
    assert.ok(start !== -1, `${selector} should exist in the stylesheet`);
    const block = cssLive.slice(start, cssLive.indexOf('}', start));
    assert.match(block, /min-height:\s*44px/,
      `${selector} must set min-height: 44px; a sub-44px target is hard to hit on a phone`);
  }
});

test('the chat panel and the page share one answer path (A6)', REDESIGN, () => {
  // A6 requires the same question to yield the same content on both surfaces.
  // The structural guarantee is that the chat calls the same matcher and the
  // same card store, rather than its own lookup.
  assert.match(app, /chatAsk/);
  const matchesInChat = /function\s+chatAsk[\s\S]{0,2000}?matchQuestion\(/.test(app)
    || /matchQuestion\(question, state\.intents\)/.test(app);
  assert.ok(matchesInChat, 'the chat must use the shared matcher, not its own matching');

  const sharedRenderer = /renderAnswer\(card, \{ collapseSources: true \}\)/.test(app);
  assert.ok(sharedRenderer,
    'the chat must render through renderAnswer, so wording cannot drift between surfaces');
});
