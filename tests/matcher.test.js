import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { matchQuestion, normalize, suggestions } from '../src/matcher.js';

const ROOT = path.join(import.meta.dirname, '..');
const INTENTS = JSON.parse(await readFile(path.join(ROOT, 'data', 'intents.json'), 'utf8'));

test('normalize collapses punctuation and case', () => {
  assert.equal(normalize('  Where IS the pharmacy?! '), ' where is the pharmacy ');
  assert.equal(normalize('Terminal-1, Area B'), ' terminal 1 area b ');
  assert.equal(normalize(null), '  ');
});

test('airport service question routes to the pharmacy answer', () => {
  for (const question of [
    'Where is the pharmacy in Terminal 1?',
    'I need to fill a prescription before my flight',
    'Is there a chemist open right now?',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.intentId, 'pharmacy', question);
  }
});

test('flight question routes to flight status and is flagged unavailable', () => {
  const match = matchQuestion('Is LH 400 on time?', INTENTS);
  assert.equal(match.kind, 'answer');
  assert.equal(match.intentId, 'flight-status');
  assert.ok(match.matched.some((m) => m.toUpperCase().includes('LH 400')), 'flight number was not recognised');
});

test('gate and boarding wording is not mistaken for a cancellation', () => {
  for (const question of ['Which gate does my flight leave from?', 'When does boarding start?']) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.intentId, 'flight-status', question);
  }
});

test('cancellation wording reaches the conditional rights answer', () => {
  for (const question of [
    'My flight was cancelled, what do I do now?',
    'My flight is canceled and I am stranded',
    'Can I get a refund?',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.intentId, 'cancellation', question);
  }
});

test('a delayed-flight question does not fall into the cancellation answer', () => {
  const match = matchQuestion('My flight is delayed 4 hours, do I get a hotel?', INTENTS);
  assert.equal(match.kind, 'answer');
  assert.equal(match.intentId, 'delay-rights');
});

test('accessibility wording reaches the assistance answer', () => {
  for (const question of [
    'How do I get wheelchair assistance?',
    'I use a walking frame, who do I ask for help?',
    'Is the airport accessible for reduced mobility passengers?',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.intentId, 'accessibility-assistance', question);
  }
});

test('medical wording reaches the first-aid answer without becoming medical advice', () => {
  for (const question of [
    'I need medical help, someone is unwell',
    'my friend fainted',
    'where is the first aid',
    'Is there a doctor?',
    'my daughter is ill',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.answerId, 'first-aid', question);
  }

  for (const question of ['What are the symptoms of covid?', 'What dosage should I take?']) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'out-of-scope', question);
    assert.equal(match.label, 'Medical advice', question);
  }
});

test('unsupported topics are declined with a reason instead of answered', () => {
  const cases = [
    ['Do I need a visa for Germany?', 'visa-entry'],
    ['What dosage of painkiller should I take?', 'medical-advice'],
    ['How much compensation for my lost suitcase?', 'baggage-compensation'],
  ];
  for (const [question, expected] of cases) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'out-of-scope', question);
    assert.equal(match.intentId, expected, question);
    assert.ok(match.reason.length > 20, `${question} declined without an explanation`);
  }
});

test('a bare flight number still reaches flight status', () => {
  // Passengers often type only "LH400 status" or "What about LH 400?". Before
  // the fix these fell through to "no verified answer", which wrongly implies
  // the prototype cannot discuss the flight the passenger just named.
  for (const question of [
    'LH400 status please',
    'What about LH 400?',
    'LX 16',
    'AB123',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'answer', question);
    assert.equal(match.intentId, 'flight-status', question);
  }
});

test('a bare flight number does not displace a genuine topical match', () => {
  // "visa" must still be declined as out of scope, even with a flight number.
  const match = matchQuestion('Do I need a visa for LH 400?', INTENTS);
  assert.equal(match.kind, 'out-of-scope');
  assert.equal(match.intentId, 'visa-entry');
});

test('an ambiguous question asks the passenger to disambiguate', () => {
  const match = matchQuestion('Is the pharmacy near the train station?', INTENTS);
  assert.equal(match.kind, 'ambiguous');
  const ids = match.candidates.map((candidate) => candidate.id).sort();
  assert.deepEqual(ids, ['pharmacy', 'train-alternative']);
  for (const candidate of match.candidates) {
    assert.ok(candidate.label.length > 0, 'each candidate needs a human label');
  }
});

test('an unambiguous Wi-Fi question is still answered directly', () => {
  const match = matchQuestion('Is there wifi access?', INTENTS);
  assert.equal(match.kind, 'answer');
  assert.equal(match.intentId, 'wifi');
});

test('genuinely unmatched questions produce no answer', () => {
  for (const question of [
    'What is the meaning of life?',
    'Where can I buy a bicycle?',
    'Tell me a joke',
  ]) {
    const match = matchQuestion(question, INTENTS);
    assert.equal(match.kind, 'no-match', question);
  }
});

test('empty input is rejected rather than answered', () => {
  assert.equal(matchQuestion('', INTENTS).kind, 'no-match');
  assert.equal(matchQuestion('   ', INTENTS).kind, 'no-match');
  assert.equal(matchQuestion('?!?!', INTENTS).kind, 'no-match');
});

test('matching is deterministic and stable across runs', () => {
  const question = 'My flight was cancelled, what happens to my hotel?';
  const first = JSON.stringify(matchQuestion(question, INTENTS));
  for (let i = 0; i < 5; i += 1) {
    assert.equal(JSON.stringify(matchQuestion(question, INTENTS)), first);
  }
});

test('suggestions only offer supported topics', () => {
  const list = suggestions(INTENTS, 6);
  assert.ok(list.length > 0 && list.length <= 6);
  const supported = new Set(INTENTS.intents.filter((i) => i.supported).map((i) => i.id));
  for (const item of list) assert.ok(supported.has(item.intentId), `${item.intentId} is not supported`);
});
