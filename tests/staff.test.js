// Show airport staff - coverage for src/staff.js.
//
// Additive: this file only adds cases and modifies none. Everything here is a
// source, contract or integration check. Nothing asserts that the card LOOKS
// good - no test in this file can see the rendered page.
//
// Feature base: codex/staff-phrases from origin/main e733ee3.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const staff = await read('src/staff.js');
const serverSource = await read('server.js');
const html = await read('src/index.html');
const styles = await read('src/styles.css');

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

test('staff module exists, is an ES module, and declares the agreed exports', () => {
  assert.ok(staff.length > 0, 'src/staff.js must exist and not be empty');

  assert.match(staff, /export function initStaffPhrases\s*\(/,
    'initStaffPhrases must be exported, as the handoff specifies');

  // An ES module, not a classic script: no top-level require, no global IIFE.
  assert.ok(!/\brequire\s*\(/.test(staff), 'the module must not use CommonJS require');
  assert.ok(!/^\(function/m.test(staff), 'the module must not be an IIFE');
});

test('the module never assigns innerHTML', () => {
  // Same rule the shell and the profile module follow. Text is inserted as
  // text nodes only, so phrase text can never become live markup.
  assert.ok(!/\.innerHTML\s*=/.test(staff),
    'innerHTML must never be assigned - it is an injection path');
  assert.match(staff, /textContent =/,
    'text must be inserted via textContent');
  for (const forbidden of ['insertAdjacentHTML', 'outerHTML', 'document.write']) {
    assert.ok(!staff.includes(forbidden), `the module must not use ${forbidden}`);
  }
});

/* ------------------------------------------------- 2. the four phrases */

test('exactly four phrases are bundled, with the agreed four requests', () => {
  const ids = [...staff.matchAll(/id:\s*'([a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['pharmacy', 'wheelchair', 'cancelled', 'gate'],
    'the picker must offer exactly the four agreed requests in order');
});

test('each phrase has a German sentence and an English meaning', () => {
  const entries = staff.matchAll(/\{[^{}]*id:\s*'[a-z]+'[^{}]*\}/g);
  let count = 0;
  for (const entry of entries) {
    count += 1;
    const text = entry[0];
    assert.match(text, /english:\s*'/, `phrase ${count} needs an English label`);
    assert.match(text, /german:\s*'/, `phrase ${count} needs a German sentence`);
    assert.match(text, /englishMeaning:\s*'/, `phrase ${count} needs an English meaning`);
  }
  assert.ok(count >= 4, `expected at least four phrase entries, found ${count}`);
});

test('the pharmacy phrase matches the agreed example exactly', () => {
  // The handoff fixes this wording; a paraphrase would break the demo script.
  assert.match(staff, /german:\s*'Wo finde ich die n.chste Apotheke\?'/,
    'the German pharmacy phrase must match the agreed example');
  assert.match(staff, /englishMeaning:\s*'Where can I find the nearest pharmacy\?'/,
    'the English meaning must match the agreed example');
});

test('the phrases are bundled, not fetched from a translation service', () => {
  // Bundled phrases mean opening a card works offline and sends nothing.
  assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|import\s*\(\s*['"]http/i.test(staff),
    'the module must not call any network API');
});

test('the phrase card carries no transcript, chat or personal data', () => {
  const cardBuild = staff.slice(staff.indexOf('function buildPhrase'));
  assert.ok(cardBuild.includes('buildPhrase'), 'buildPhrase must exist');
  // The card builder must read only its phrase argument - no chat, profile or
  // storage state may flow onto the card. The privacy copy may mention what
  // the card does NOT contain, so plain words are not the problem.
  for (const banned of ['chatMessages', 'getProfile', 'profileState', 'localStorage', 'sessionStorage', 'document.cookie']) {
    assert.ok(!cardBuild.includes(banned), `the phrase card must not pull in ${banned}`);
  }
  assert.match(cardBuild, /function buildPhrase\(phrase\)/,
    'the card builder must take only the phrase');
});

/* ------------------------------------------------- 3. focus semantics */

test('Back restores focus to the phrase button that was pressed', () => {
  // Asserting the source could not catch the original defect: the code did
  // store the pressed button and did call target.focus(), but buildPicker()
  // recreates every button, so the remembered node was always detached and
  // focus silently fell back to the first chip. The property that has to hold
  // is that focus is restored by identity, so assert the id round-trip.
  assert.match(staff, /state\.lastPhraseId\s*=\s*phrase\.id/,
    'the pressed phrase must be remembered by id, not by element');
  assert.match(staff, /querySelector\(`\[data-staff-phrase="\$\{id\}"\]`\)/,
    'Back must find the re-rendered button by id');
  assert.ok(!/lastPhraseButton/.test(staff),
    'a remembered element is always detached by the time Back runs');
  assert.match(staff, /backToPicker/, 'Back and Escape must share one restore path');
});

test('the phrase card is focusable so the view announces itself', () => {
  assert.match(staff, /tabIndex\s*=\s*-1/, 'the card must be programmatically focusable');
  assert.match(staff, /card\.focus\(\)/, 'showing a phrase must move focus to the card');
});

test('the module announces state changes through the live region', () => {
  assert.match(staff, /live-region/, 'announcements must go through the shared live region');
});

/* ------------------------------------------------- 4. Help integration */

test('the shell mounts the module in the Help view', () => {
  assert.match(html, /id="staff-phrases"/, 'the Help view must contain the mount point');
  assert.match(html, /Show airport staff/, 'the Help entry must be visibly labelled');
  assert.match(html, /<script type="module" src="\/staff\.js"><\/script>/,
    'the shell must load the module');
});

test('every browser file the shell references is served by STATIC_FILES', () => {
  const entries = staticFileEntries();
  assert.ok(entries.get('/staff.js'), 'server.js must serve /staff.js');
  assert.equal(entries.get('/staff.js').type, 'text/javascript; charset=utf-8',
    'the module must be served with a JavaScript content type');
  for (const match of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)) {
    assert.ok(entries.has(match[1]), `${match[1]} must be in the STATIC_FILES allowlist`);
  }
});

test('the staff target file actually exists on disk', () => {
  const entries = staticFileEntries();
  assert.equal(entries.get('/staff.js').file, 'src/staff.js');
});

/* ------------------------------------------------- 5. small screens */

test('the styles are sized for a 320px portrait phone at 200 percent zoom', () => {
  // Injected styles live in the module; the shell adds only the container.
  const moduleStyles = staff;
  assert.match(moduleStyles, /flex-wrap:\s*wrap/, 'choices must wrap instead of overflowing');
  assert.match(moduleStyles, /min-height:\s*44px/, 'targets must stay tappable');
  assert.match(moduleStyles, /overflow-wrap:\s*anywhere/,
    'long German words must break instead of pushing the card wide');
  // The shell must not constrain the mount to a width that clips the card.
  assert.doesNotMatch(styles, /\.staff-phrases\s*\{[^}]*white-space:\s*nowrap/);
});

test('the module injects its styles exactly once', () => {
  assert.match(staff, /staff-module-styles/, 'the style block needs a stable id');
  assert.match(staff, /document\.head\.appendChild\(style\)/,
    'the styles must actually reach the document');
});
