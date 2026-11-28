// Saved answers - coverage for src/savedAnswers.js.
//
// Owned by Agent 3. Source-level and behaviour-level, with no browser: the
// module under test is deliberately DOM-free, so the storage and eligibility
// rules can be exercised directly. Nothing here asserts how the UI looks.
//
// The contract under test is the one the task fixes:
//   - stable ids in browser storage, never a copy of the answer;
//   - resolving an id yields the CURRENT wording, so an edited answer updates;
//   - no duplicate entries;
//   - removal sticks;
//   - flight status, gates and boarding times are never saveable.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import {
  SAVED_KEY,
  isSaveable,
  titleFor,
  readSaved,
  writeSaved,
  addSaved,
  removeSaved,
  resolveSaved,
  unsaveableReason,
} from '../src/savedAnswers.js';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const source = await read('src/savedAnswers.js');
const profileSource = await read('src/profile.js');
const appSource = await read('src/app.js');

/** A stand-in for localStorage that behaviour can be tested against. */
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    _dump: () => Object.fromEntries(map),
  };
}

/** Load the real answer cards, so eligibility is tested against real data. */
async function answerCards() {
  const dir = path.join(ROOT, 'data', 'answers');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  const cards = [];
  for (const file of files) {
    cards.push(JSON.parse(await read(path.join('data', 'answers', file))));
  }
  return cards;
}

/* ------------------------------------------------- 1. the module itself */

test('saved answers is a DOM-free ES module, so its rules are testable', () => {
  assert.ok(source.length > 0, 'src/savedAnswers.js must exist');
  assert.ok(!/\bdocument\./.test(source), 'the module must not touch the DOM');
  assert.ok(!/\bwindow\./.test(source), 'the module must not touch window');
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(source),
    'saved answers must never be sent anywhere');
  assert.ok(!/\.innerHTML\s*=/.test(source), 'no innerHTML, same rule as the shell');
  assert.ok(!/\brequire\s*\(/.test(source), 'ES module only');
});

test('saved answers are keyed and versioned separately from personal details', () => {
  // Kept apart from comfortfly.profile.v1 so removing a saved answer can never
  // disturb a name, photo or edit the person made.
  assert.equal(SAVED_KEY, 'comfortfly.saved-answers.v1');
  assert.notEqual(SAVED_KEY, 'comfortfly.profile.v1',
    'saved answers must not share the profile details key');
  assert.match(profileSource, /comfortfly\.profile\.v1/,
    'the profile details key must remain its own value');
});

/* ------------------------------------------------- 2. what may be saved */

test('only guidance written from official static sources can be saved', async () => {
  const cards = await answerCards();

  const saveable = cards.filter(isSaveable).map((c) => c.id);
  const notSaveable = cards.filter((c) => !isSaveable(c)).map((c) => c.id);

  // The wheelchair guidance is the journey from the task, so it must be saveable.
  assert.ok(saveable.includes('accessibility-assistance'),
    'the wheelchair-assistance guidance must be saveable');

  // Everything sourced from static official pages is saveable...
  assert.equal(saveable.length, cards.filter((c) => c.dataMode === 'static-official').length,
    'every static-official answer must be saveable');

  // ...and flight status must not be, which is the exclusion the task names.
  assert.ok(notSaveable.includes('flight-status'),
    'flight status must not be saveable');
});

test('individual flight statuses, gates and boarding times are excluded', async () => {
  const cards = await answerCards();
  const flightCard = cards.find((c) => c.intent === 'flight-status');
  assert.ok(flightCard, 'the flight-status answer must exist in the data');

  assert.equal(isSaveable(flightCard), false,
    'the flight-status answer must be refused');

  // The reason must name the concrete fields, not just say "no".
  const reason = unsaveableReason(flightCard);
  assert.ok(reason, 'refusing must produce a reason');
  assert.match(reason, /gate|boarding/i,
    'the reason must name gates or boarding times as the thing that changes');
  assert.match(reason, /change|cannot be saved|too quick/i,
    'the reason must explain why');

  // A saveable answer has no reason attached.
  const wheelchair = cards.find((c) => c.id === 'accessibility-assistance');
  assert.equal(unsaveableReason(wheelchair), null,
    'a saveable answer must not carry a refusal reason');
});

test('eligibility cannot be lost if the flight card loses its dataMode', () => {
  // Defence in depth: the intent check is explicit, so a future edit to the
  // flight card's dataMode cannot quietly make boarding times saveable.
  assert.equal(isSaveable({ id: 'x', intent: 'flight-status', dataMode: 'static-official' }), false,
    'flight-status must be refused even if marked static-official');
  assert.equal(isSaveable({ id: 'x', intent: 'pharmacy', dataMode: 'none' }), false,
    'a card with no official source must be refused');
  assert.equal(isSaveable(null), false, 'null must not be saveable');
  assert.equal(isSaveable({ intent: 'pharmacy', dataMode: 'static-official' }), false,
    'a card with no id must not be saveable');
});

/* ------------------------------------------------- 3. short titles */

test('every real answer gets a short single-line title', async () => {
  const cards = await answerCards();
  for (const card of cards) {
    const title = titleFor(card);
    assert.equal(typeof title, 'string');
    assert.ok(title.length > 0, `${card.id} must have a title`);
    assert.ok(title.length <= 60,
      `the title for ${card.id} must stay short enough for one line, got ${title.length}`);
    assert.ok(!/\n/.test(title), `the title for ${card.id} must not wrap onto two lines`);
    assert.notEqual(title, card.id, 'the title must be readable, not the raw id');
  }

  // The wheelchair title should be recognisable at a glance.
  const wheelchair = cards.find((c) => c.id === 'accessibility-assistance');
  assert.match(titleFor(wheelchair), /wheelchair|assistance/i,
    'the wheelchair title must mention what it is about');
});

test('an unmapped intent falls back to the question instead of failing', () => {
  const title = titleFor({ intent: 'brand-new-intent', question: 'Something new happened at the airport?' });
  assert.match(title, /Something new happened/,
    'an unmapped answer must still produce a readable title');
  assert.equal(titleFor(null), 'Saved answer', 'a missing card must not throw');
});

/* ------------------------------------------------- 4. storage rules */

test('reading corrupt or unexpected storage yields an empty list, not a crash', () => {
  assert.deepEqual(readSaved(memoryStorage()), [], 'nothing stored means nothing saved');
  assert.deepEqual(readSaved(memoryStorage({ [SAVED_KEY]: 'not json' })), [],
    'corrupt JSON must not throw');
  assert.deepEqual(readSaved(memoryStorage({ [SAVED_KEY]: '{"nope":1}' })), [],
    'an unexpected shape must not throw');
  assert.deepEqual(readSaved(memoryStorage({ [SAVED_KEY]: '[1,2,3]' })), [],
    'non-string ids must be dropped');

  // Storage that throws (blocked, private mode) must also be survivable.
  const throwing = { getItem() { throw new Error('blocked'); } };
  assert.deepEqual(readSaved(throwing), [], 'blocked storage must not throw');
});

test('saving twice does not create a duplicate entry', () => {
  const once = addSaved([], 'accessibility-assistance');
  assert.deepEqual(once, ['accessibility-assistance']);

  const twice = addSaved(once, 'accessibility-assistance');
  assert.deepEqual(twice, ['accessibility-assistance'],
    'saving the same answer twice must leave one entry');

  // Duplicates already in storage are collapsed on read.
  const storage = memoryStorage({
    [SAVED_KEY]: JSON.stringify(['wifi', 'wifi', 'pharmacy', 'wifi']),
  });
  assert.deepEqual(readSaved(storage), ['wifi', 'pharmacy'],
    'duplicates in storage must be collapsed, keeping first-seen order');
});

test('removal sticks, and takes only the named entry', () => {
  const start = ['wifi', 'accessibility-assistance', 'pharmacy'];
  const after = removeSaved(start, 'accessibility-assistance');
  assert.deepEqual(after, ['wifi', 'pharmacy'],
    'removing must take only the named entry');
  assert.deepEqual(removeSaved(after, 'not-there'), ['wifi', 'pharmacy'],
    'removing something absent must be a no-op');

  // Round-trip through storage, which is what "stays removed after reload" means.
  const storage = memoryStorage();
  assert.equal(writeSaved(storage, start), true);
  assert.deepEqual(readSaved(storage), start);

  assert.equal(writeSaved(storage, removeSaved(readSaved(storage), 'accessibility-assistance')), true);
  assert.deepEqual(readSaved(storage), ['wifi', 'pharmacy'],
    'the removal must survive a fresh read');
});

test('a write that storage refuses is reported instead of pretended', () => {
  const full = { setItem() { throw new Error('QuotaExceededError'); } };
  assert.equal(writeSaved(full, ['wifi']), false,
    'a failed write must return false so the UI can say so');
  assert.match(source, /could not|refused|not be saved/i,
    'a failed save must have user-facing wording available');
});

/* ------------------------------------------------- 5. resolving to current wording */

test('an id resolves to the guidance currently loaded, not a snapshot', async () => {
  const cards = await answerCards();
  const byId = new Map(cards.map((c) => [c.id, c]));

  const resolved = resolveSaved(['accessibility-assistance'], (id) => byId.get(id));
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].card.id, 'accessibility-assistance');

  // The decisive property: if the answer text is edited afterwards, resolving
  // the same id returns the NEW text. That is only possible because an id is
  // stored rather than a copy.
  const edited = { ...byId.get('accessibility-assistance'), answer: 'Edited wording.' };
  const afterEdit = resolveSaved(['accessibility-assistance'], () => edited);
  assert.equal(afterEdit[0].card.answer, 'Edited wording.',
    'reopening must show the latest wording, not the wording at save time');

  // Storage must not contain any answer text at all.
  const storage = memoryStorage();
  writeSaved(storage, ['accessibility-assistance']);
  const stored = storage.getItem(SAVED_KEY);
  assert.equal(stored, '["accessibility-assistance"]',
    'only the id may be stored - no answer text, no sources, no copy');
});

test('an id that no longer matches anything is dropped from the list', () => {
  const byId = new Map([['wifi', { id: 'wifi' }]]);
  const resolved = resolveSaved(['wifi', 'deleted-answer'], (id) => byId.get(id));
  assert.deepEqual(resolved.map((r) => r.id), ['wifi'],
    'an unresolvable id must not be offered as an entry');
});

/* ------------------------------------------------- 6. wiring expectations */

test('the shared renderer offers the save control, so all three surfaces get it', () => {
  // Services, Help and chat all render through renderAnswer(). Putting the
  // control there is what makes saving work everywhere without a second
  // implementation.
  assert.match(appSource, /function renderAnswer\(card, options = \{\}\)/,
    'renderAnswer must remain the single shared renderer');
  assert.match(appSource, /Save answer/, 'the renderer must offer a Save answer control');
  assert.match(appSource, /Saved/, 'the control must be able to read "Saved"');
  assert.match(appSource, /savedAnswers/, 'the renderer must use the saved-answers module');
});

test('Profile renders a Saved answers section and can reopen an entry', () => {
  assert.match(profileSource, /Saved answers/, 'Profile must have a Saved answers section');
  assert.match(profileSource, /savedAnswers/, 'Profile must use the saved-answers module');
  assert.match(profileSource, /Remove/, 'each entry must be removable');

  // An empty list must explain how to save rather than show nothing.
  assert.match(profileSource, /Save answer|save an answer/i,
    'the empty state must explain how to save an answer');

  // Reopening must show the full guidance, sources included, which means it
  // goes through the shared renderer rather than a summary.
  assert.match(profileSource, /renderAnswer/,
    'reopening a saved answer must use the shared answer renderer, so sources and warnings come with it');
});

test('saved answers never disturb names, photos or existing profile edits', () => {
  // The section must write only to its own key, and must not call the profile
  // writer that persists personal details.
  assert.ok(!/writeStored\(/.test(source),
    'the saved-answers module must not write profile details');

  // And the details reader must ignore anything introduced for saved answers.
  assert.match(profileSource, /function readStored\(\)[\s\S]*?email:/,
    'profile details reading must stay limited to the personal fields');
});
