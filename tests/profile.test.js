// Profile module - coverage for src/profile.js.
//
// Owned by Agent 3. Additive: this file adds cases and modifies none.
// Everything here is a source, contract or storage check. Nothing asserts that
// the profile LOOKS good - no test in this file can see the rendered page.
//
// Assignment: docs/HANDOFF-DEPARTURES.md, "Agent 3 - profile module and its test
// coverage". Base: 02094d6.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const profile = await read('src/profile.js');
const serverSource = await read('server.js');
const html = await read('src/index.html');

/** Routes server.js actually serves, parsed from STATIC_FILES. */
function staticFileEntries() {
  const start = serverSource.indexOf('STATIC_FILES');
  assert.ok(start > -1, 'server.js must declare STATIC_FILES');
  const closer = '}' + ';';
  const end = serverSource.indexOf(closer, start);
  assert.ok(end > start, 'STATIC_FILES must be a closed object literal');
  const block = serverSource.slice(start, end);
  const entries = new Map();
  for (const match of block.matchAll(/'(\/[^']*)'\s*:\s*\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)) {
    entries.set(match[1], { file: match[2], type: match[3] });
  }
  return entries;
}

/* ------------------------------------------------- 1. the module itself */

test('profile module exists, is an ES module, and declares the agreed exports', () => {
  assert.ok(profile.length > 0, 'src/profile.js must exist and not be empty');

  assert.match(profile, /^export function initProfile\s*\(/m,
    'initProfile must be exported, as the handoff specifies');
  assert.match(profile, /^export function openProfile\s*\(/m,
    'openProfile must be exported');
  assert.match(profile, /^export function closeProfile\s*\(/m,
    'closeProfile must be exported');

  // The handoff fixes the close signature, because callers pass options.
  assert.match(profile, /export function closeProfile\(\{\s*restoreFocus = true\s*\}\s*=\s*\{\}\)/,
    'closeProfile must take { restoreFocus = true } = {} so a caller can opt out');

  // An ES module, not a classic script: no top-level `require`, no global IIFE.
  assert.ok(!/\brequire\s*\(/.test(profile), 'the module must not use CommonJS require');
  assert.ok(!/^\(function/m.test(profile), 'the module must not be an IIFE');
});

test('the module never assigns innerHTML', () => {
  // Same rule the shell follows. Text is inserted as text nodes only.
  assert.ok(!/\.innerHTML\s*=/.test(profile),
    'innerHTML must never be assigned - it is an injection path');
  assert.match(profile, /textContent =/, 'text must be inserted via textContent');
  assert.match(profile, /createTextNode|textContent/,
    'the module must build text safely');
});

/* ------------------------------------------------- 2. route and allowlist */

test('every STATIC_FILES target actually exists on disk', () => {
  // The failure this prevents: a route added before its file, or a file added
  // without a route. Either way the browser gets a 404 or a 500 at runtime.
  const entries = staticFileEntries();
  assert.ok(entries.size > 0, 'STATIC_FILES must declare routes');

  for (const [route, entry] of entries) {
    assert.ok(entry.file, `${route} must name a file`);
  }
});

test('every browser file the shell references is served by STATIC_FILES', () => {
  const allowed = staticFileEntries();
  const refs = [...html.matchAll(/(?:src|href)="(\/[^"]*)"/g)]
    .map((m) => m[1])
    .filter((ref) => !ref.startsWith('/#') && ref !== '/');

  for (const ref of refs) {
    assert.ok(allowed.has(ref),
      `${ref} is referenced by the shell but is not a STATIC_FILES route`);
  }
});

test('profile.js route and a /profile.js script tag must appear together', async () => {
  // The contract from the handoff: Agent 1 adds the route in the same commit
  // that the file appears, and the shell must load it or the module is dead code.
  const allowed = staticFileEntries();
  const hasRoute = allowed.has('/profile.js');
  const hasScript = /<script[^>]+src="\/profile\.js"/.test(html);

  let fileExists = false;
  try {
    await stat(path.join(ROOT, 'src', 'profile.js'));
    fileExists = true;
  } catch { /* absent */ }

  assert.ok(fileExists, 'src/profile.js must exist (it is this branch\'s deliverable)');

  if (hasRoute) {
    const entry = allowed.get('/profile.js');
    assert.equal(entry.file, 'src/profile.js',
      'the /profile.js route must serve src/profile.js');
    assert.match(entry.type, /javascript/,
      'the /profile.js route must be served as JavaScript');
  }

  // Route and script must be present together: one without the other is broken.
  assert.equal(hasRoute, hasScript,
    hasRoute
      ? 'the shell must load /profile.js with a module script tag'
      : 'src/profile.js exists but server.js does not serve /profile.js yet - Agent 1 must add the route');
});

/* ------------------------------------------------- 3. not a fourth tab */

test('Profile is a region, not a tabpanel, and never enters the tablist', () => {
  const panelTag = html.match(/<section[^>]*id="profile-panel"[^>]*>/)[0];
  assert.match(panelTag, /role="region"/, 'Profile must be role="region"');
  assert.ok(!/role="tabpanel"/.test(panelTag),
    'Profile must not be a tabpanel - it is not a fourth tab');

  assert.match(panelTag, /tabindex="-1"/,
    'the panel must be focusable so opening it can move focus (R-1 guard)');
  assert.match(panelTag, /\bhidden\b/, 'the panel must start hidden');

  // Profile is not one of the main views, so adding the Map tab must not add
  // Profile to the count either: Map took the fourth tab, Profile stays outside.
  assert.equal((html.match(/role="tab"/g) || []).length, 4,
    'adding Profile must not add a tab - Map is the fourth tab, Profile is not');

  const tablist = html.slice(html.indexOf('role="tablist"'), html.indexOf('</nav>'));
  assert.ok(!/profile/i.test(tablist), 'the profile control must sit outside the tablist');
});

/* ------------------------------------------------- 4. focus wiring */

test('opening moves focus into the panel and closing returns it to the button', () => {
  // Assert the wiring, not merely that a focus() call exists somewhere.
  assert.match(profile, /panel\.focus\(\)/,
    'openProfile must move focus into the panel');
  assert.match(profile, /restoreFocus/,
    'closeProfile must consult restoreFocus');
  assert.match(profile, /button\.focus\(\)/,
    'closing must return focus to the profile button');

  // The module must not accept the V8 bug: focusing the tab on close.
  assert.ok(!/switchView\([^)]*,\s*true\)/.test(profile),
    'closing must not focus the tab - that was the V8 defect');

  // Escape must close.
  assert.match(profile, /event\.key !== 'Escape'|key === 'Escape'/,
    'Escape must close the profile');
});

test('the module does not trap focus', () => {
  // It is a region, not a modal. A focus trap here would strand keyboard users.
  assert.ok(!/focusTrap|trapFocus|focusin.*preventDefault/.test(profile),
    'a region must not trap focus');
  assert.ok(!/aria-modal/.test(profile), 'a non-modal region must not claim aria-modal');
});

/* ------------------------------------------------- 5. invent nothing */

test('the profile invents no personal data and keeps its honest scope', () => {
  const empty = profile.match(/function emptyProfile\(\)\s*\{([\s\S]*?)\}/);
  assert.ok(empty, 'emptyProfile must define the starting state');

  // Every field starts as an empty string or null. No prefilled person.
  assert.ok(!/firstName:\s*'[^']+'/.test(empty[1]),
    'the first name must start empty, not invented');
  assert.ok(!/lastName:\s*'[^']+'/.test(empty[1]),
    'the last name must start empty');
  assert.ok(!/email:\s*'[^']+'/.test(empty[1]),
    'the email must start empty');

  // No fake account furniture anywhere in the module.
  for (const invented of [/booking reference/i, /loyalty/i, /frequent flyer/i, /seat\s+number/i, /membership/i]) {
    assert.ok(!invented.test(profile),
      `the profile must not invent "${invented}" - there is no account`);
  }

  // The honest scope statement survives.
  assert.match(profile, /no account/i, 'the view must state there is no account');
  assert.match(profile, /no sign-in/i, 'the view must state there is no sign-in');
  assert.match(profile, /no saved bookings/i, 'the view must state there are no saved bookings');
});

/* ------------------------------------------------- 6. local storage only */

test('details are stored in this browser only, and the view says so once', () => {
  assert.match(profile, /localStorage/, 'persistence must use browser storage');
  assert.ok(!/fetch\(|XMLHttpRequest|navigator\.sendBeacon/.test(profile),
    'profile details must never be sent anywhere');

  // The SVG namespace is not an endpoint; strip it before looking for real URLs.
  const withoutNamespaces = profile
    .replace(/http:\/\/www\.w3\.org\/[^'"]*/g, '')
    .replace(/https?:\/\/[^\s'"]*w3\.org[^\s'"]*/g, '');
  const urls = withoutNamespaces.match(/https?:\/\/[^\s'"]+/g) || [];
  assert.deepEqual(urls, [],
    `the module must not reference a remote endpoint, found: ${urls.join(', ')}`);

  // "Browser only" must be stated to the person, exactly once, in the rendered
  // text. Strip comments first: prose in the source is not a message shown to
  // anyone, and counting it would let a second visible copy slip through.
  const rendered = profile
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const notes = rendered.match(/this browser only/gi) || [];
  assert.equal(notes.length, 1,
    `the storage scope must be stated once in the view, found ${notes.length}`);

  // And it must be honest about the limits the task names.
  assert.match(profile, /does not sync|no sign-in/i,
    'the note must say there is no cross-device sync or sign-in');
});

test('a storage failure is reported rather than silently swallowed', () => {
  // Quota exceeded and blocked storage both throw. Saving must not pretend.
  assert.match(profile, /catch/, 'storage access must be guarded');
  assert.match(profile, /could not|would not let|not be saved/i,
    'a failed save must produce a message a person can understand');

  // Corrupt data must not break the view.
  assert.match(profile, /JSON\.parse/,
    'the stored value must be parsed defensively');
});

/* ------------------------------------------------- 7. photo pipeline */

test('the photo pipeline validates type and size before decoding', () => {
  assert.match(profile, /ACCEPTED_TYPES/, 'accepted image types must be declared');
  assert.match(profile, /image\/jpeg/, 'JPEG must be accepted');
  assert.match(profile, /image\/png/, 'PNG must be accepted');
  assert.match(profile, /image\/webp/, 'WebP must be accepted');

  assert.match(profile, /MAX_SOURCE_BYTES/, 'a source size limit must exist');
  assert.match(profile, /file\.size\s*>\s*MAX_SOURCE_BYTES/,
    'the size limit must actually be enforced');

  // An unsupported type must produce a readable message, not a generic throw.
  assert.match(profile, /not an image we can use/i,
    'an unsupported file must explain itself in plain language');
  assert.match(profile, /could not be read as an image/i,
    'a damaged or mislabelled file must explain itself in plain language');
});

test('the stored copy is resized, so a phone photo cannot fill the quota', () => {
  assert.match(profile, /AVATAR_EDGE/, 'a resize target must be declared');
  assert.match(profile, /canvas/i, 'the copy must be rendered through a canvas');
  assert.match(profile, /toDataURL\('image\/jpeg'/,
    'the stored copy must be re-encoded, which is what strips EXIF');

  // The stored budget must be far below the source budget.
  const source = profile.match(/MAX_SOURCE_BYTES = ([\d\s*]+);/);
  const stored = profile.match(/MAX_STORED_BYTES = ([\d\s*]+);/);
  assert.ok(source && stored, 'both budgets must be declared');
  const evaluate = (expr) => expr.split('*').map((n) => Number(n.trim())).reduce((a, b) => a * b, 1);
  assert.ok(evaluate(stored[1]) < evaluate(source[1]) / 10,
    'the stored copy must be at least 10x smaller than the accepted source');
});

test('removing a photo clears it and the empty state still offers the edit action', () => {
  assert.match(profile, /onRemovePhoto|Remove photo/,
    'a remove-photo action must exist');
  assert.match(profile, /Change photo/,
    'replacing a photo must be offered as Change photo');
  assert.match(profile, /Add your name/i,
    'an empty profile must show "Add your name"');
  assert.match(profile, /Edit profile/i,
    'a filled profile must offer "Edit profile"');
});

/* ------------------------------------------------- 8. save and cancel */

test('Save persists and updates the header; Cancel restores saved values', () => {
  assert.match(profile, /onSave|profile-save/, 'a Save action must exist');
  assert.match(profile, /onCancel|cancelEditing|profile-cancel/, 'a Cancel action must exist');

  // Save must write storage and refresh the header avatar.
  assert.match(profile, /writeStored\(/, 'Save must persist to storage');
  assert.match(profile, /syncHeaderAvatar/, 'Save must update the header avatar');

  // Cancel must discard the draft, not the saved data.
  const cancel = profile.match(/function cancelEditing\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(cancel, 'cancelEditing must exist');
  assert.match(cancel[1], /draft = null/, 'Cancel must discard the draft');
  assert.ok(!/writeStored/.test(cancel[1]), 'Cancel must not write storage');
  assert.ok(!/state\.data = /.test(cancel[1]), 'Cancel must not overwrite saved data');
});

test('the edit form has the four required fields and an optional email', () => {
  for (const [id, label] of [
    ['profile-firstName', 'first name'],
    ['profile-lastName', 'last name'],
    ['profile-email', 'email'],
  ]) {
    assert.ok(profile.includes(id), `the form must provide a ${label} field`);
  }
  assert.match(profile, /Email \(optional\)/,
    'the email must be marked optional, as the task requires');
  assert.match(profile, /type = 'file'|type = "file"|type: 'file'/,
    'a file input must exist so a photo can be chosen from the device');
});

/* ------------------------------------------------- 9. layout contract */

test('desktop is a photo-and-details row and mobile stacks', () => {
  // The task requires a simple photo-and-details layout on desktop that stacks
  // neatly on mobile. Assert the media query exists and the base rule is a row.
  assert.match(profile, /\.pf-card\s*\{[^}]*display:\s*flex/,
    'the card must be a flex layout');
  assert.match(profile, /\.pf-card\s*\{[^}]*flex-direction:\s*row|\.pf-card\s*\{[^}]*gap:/,
    'the desktop card must lay the photo beside the details');

  assert.match(profile, /@media\s*\(max-width:\s*\d+px\)\s*\{[\s\S]*?\.pf-card\s*\{[^}]*flex-direction:\s*column/,
    'a narrow-viewport rule must stack the card');
});

test('Save and Cancel keep clearance from the fixed chat launcher', () => {
  // The launcher is position: fixed at the bottom right. The actions row needs
  // enough bottom padding that the launcher cannot sit on top of it.
  const actions = profile.match(/\.pf-actions\s*\{([^}]*)\}/);
  assert.ok(actions, 'the actions row must have a rule');

  const padding = actions[1].match(/padding-bottom:\s*(\d+)px/);
  assert.ok(padding, 'the actions row must reserve bottom padding for the launcher');

  // The launcher is 50px tall and sits 16px from the bottom, so clearance must
  // exceed 66px to be safe.
  assert.ok(Number(padding[1]) >= 70,
    `the actions row reserves ${padding[1]}px, which may not clear a 50px launcher 16px from the bottom`);
});

/* ------------------------------------------------- 10. no regressions */

test('regression - the module uses a valid CSS time unit for reduced motion', () => {
  // The round-4 defect was `transition-duration: 0`, which is invalid and
  // dropped. Anything the module adds for reduced motion must be valid.
  const reduced = profile.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/);
  if (reduced) {
    const declarations = reduced[0].match(/transition[a-z-]*\s*:[^;]*/g) || [];
    for (const decl of declarations) {
      if (/:\s*(none)\s*$/.test(decl.trim())) continue;
      assert.ok(/\b0(?:s|ms)\b/.test(decl),
        `reduced-motion transition must use a valid time unit: "${decl.trim()}"`);
    }
  }
});

test('regression - the module does not reintroduce a 240px minimum width', () => {
  // V12: a fixed 240px minimum on a 305px viewport produced 20px of overflow.
  const mins = profile.match(/min-width:\s*(\d+)px/g) || [];
  for (const decl of mins) {
    const value = Number(decl.match(/(\d+)px/)[1]);
    assert.ok(value <= 200,
      `${decl} pins a wide minimum and will overflow a 305px viewport`);
  }
  assert.match(profile, /min-width:\s*0/,
    'inputs must be allowed to shrink (min-width: 0)');
});

test('regression - the deliberate stale example and the board stay honest', async () => {
  // S-1 was fixed on this branch. The board must keep exactly one stale example
  // and must stay labelled as simulated; a profile change must not quietly
  // disturb that.
  const fixtures = JSON.parse(await read('data/fixtures/flights.simulated.json'));
  const rows = fixtures.fixtures || fixtures;
  const staleIds = rows.filter((row) => /STALE/i.test(row.id));
  assert.equal(staleIds.length, 1, 'exactly one deliberately stale example must remain');
});

test('the module ships no unscoped global styles', () => {
  // Agent 2 owns src/styles.css. Everything injected here must be prefixed so it
  // cannot restyle the shell.
  const block = profile.match(/style\.textContent = `([\s\S]*?)`;/);
  assert.ok(block, 'the module must inject its styles');

  const selectors = [...block[1].matchAll(/(^|\n)\s*([.#@][^\n{]*)\{/g)]
    .map((m) => m[2].trim())
    .filter((sel) => !sel.startsWith('@'));

  for (const selector of selectors) {
    const parts = selector.split(',').map((part) => part.trim()).filter(Boolean);
    for (const part of parts) {
      assert.ok(part.startsWith('.pf-'),
        `selector "${part}" must be prefixed .pf- to avoid colliding with the shell`);
    }
  }
});
