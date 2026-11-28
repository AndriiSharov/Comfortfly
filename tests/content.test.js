import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const answerDir = path.join(ROOT, 'data', 'answers');
const INTENTS = JSON.parse(await readFile(path.join(ROOT, 'data', 'intents.json'), 'utf8'));
const SOURCES = JSON.parse(await readFile(path.join(ROOT, 'data', 'sources.json'), 'utf8'));
const SCHEMA = JSON.parse(await readFile(path.join(ROOT, 'data', 'schema', 'answer.schema.json'), 'utf8'));
const sourceById = new Map(SOURCES.sources.map((source) => [source.id, source]));

async function loadCards() {
  const files = (await readdir(answerDir)).filter((f) => f.endsWith('.json')).sort();
  return Promise.all(files.map(async (file) => ({
    file,
    card: JSON.parse(await readFile(path.join(answerDir, file), 'utf8')),
  })));
}

const loaded = await loadCards();

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

test('every answer card satisfies the required contract', async () => {
  assert.ok(loaded.length >= 10, `expected at least 10 answer cards, found ${loaded.length}`);
  for (const { file, card } of loaded) {
    for (const key of SCHEMA.required) {
      assert.ok(card[key] !== undefined && card[key] !== null, `${file} is missing required field "${key}"`);
    }
    assert.ok(SCHEMA.properties.informationStatus.enum.includes(card.informationStatus),
      `${file} has unknown informationStatus "${card.informationStatus}"`);
    assert.match(card.id, new RegExp(SCHEMA.properties.id.pattern), `${file} has a malformed id`);
    assert.match(card.dateChecked, ISO_DATE, `${file} dateChecked is not YYYY-MM-DD`);
    assert.ok(card.answer.length > 40, `${file} answer is too short to be useful`);
    assert.ok(card.nextStep.length > 20, `${file} nextStep is not a concrete action`);
    assert.ok(Array.isArray(card.sources) && card.sources.length >= 1, `${file} cites no source`);
    assert.ok(!/<[a-z/][^>]*>/i.test(card.answer), `${file} answer contains HTML`);
  }
});

test('every card id and intent is unique and routable', async () => {
  const ids = loaded.map(({ card }) => card.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate answer card ids');

  const intentById = new Map(INTENTS.intents.map((intent) => [intent.id, intent]));
  for (const { file, card } of loaded) {
    const intent = intentById.get(card.intent);
    assert.ok(intent, `${file} uses unknown intent "${card.intent}"`);
    assert.equal(intent.supported, true, `${file} points at an intent declared out of scope`);
    assert.equal(intent.answerId, card.id, `${file} disagrees with intents.json answerId`);
  }

  for (const intent of INTENTS.intents.filter((i) => i.supported)) {
    assert.ok(ids.includes(intent.answerId), `intent "${intent.id}" has no answer card`);
  }
});

test('non-verified statuses must explain themselves', async () => {
  for (const { file, card } of loaded) {
    if (card.informationStatus === 'verified') continue;
    assert.ok(
      typeof card.statusDetail === 'string' && card.statusDetail.length > 30,
      `${file} is "${card.informationStatus}" but has no explanatory statusDetail`,
    );
  }
});

test('cited sources exist in the inventory and agree on dates', async () => {
  for (const { file, card } of loaded) {
    for (const ref of card.sources) {
      const known = sourceById.get(ref.id);
      assert.ok(known, `${file} cites unknown source id "${ref.id}"`);
      assert.equal(ref.url, known.url, `${file} URL for ${ref.id} differs from the inventory`);
      assert.equal(ref.dateChecked, known.dateChecked, `${file} dateChecked for ${ref.id} differs from the inventory`);
      assert.equal(ref.sourceUpdated, known.sourceUpdated, `${file} sourceUpdated for ${ref.id} differs from the inventory`);
    }
    assert.equal(card.dateChecked, SOURCES.dateChecked, `${file} dateChecked differs from the inventory date`);
  }
});

test('source freshness is never faked from the access date', async () => {
  for (const source of SOURCES.sources) {
    if (source.sourceUpdated === null) {
      assert.equal(source.sourceUpdatedBasis, 'unknown',
        `${source.id} has no update date but does not say the basis is unknown`);
    } else {
      assert.match(source.sourceUpdated, ISO_DATE, `${source.id} sourceUpdated is not a date`);
      assert.ok(['sitemap-lastmod', 'page-stated'].includes(source.sourceUpdatedBasis),
        `${source.id} claims an update date without a verifiable basis`);
      assert.notEqual(source.sourceUpdated, source.dateChecked,
        `${source.id} uses the access date as the update date`);
    }
  }
});

test('every source is an https URL on an authoritative domain', async () => {
  const allowedHosts = [
    'www.frankfurt-airport.com',
    'europa.eu',
    'www.lba.de',
    'www.bahn.de',
  ];
  for (const source of SOURCES.sources) {
    const url = new URL(source.url);
    assert.equal(url.protocol, 'https:', `${source.id} is not https`);
    assert.ok(allowedHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`)),
      `${source.id} points at an unexpected host ${url.hostname}`);
  }
});

test('passenger-rights guidance stays conditional and never promises money', async () => {
  const rights = loaded.filter(({ card }) => ['cancellation', 'delay-rights'].includes(card.intent));
  assert.equal(rights.length, 2, 'expected both rights cards');

  const forbidden = [
    /you (are|will be) entitled to (compensation of )?EUR/i,
    /you qualify for/i,
    /you will receive EUR/i,
    /we guarantee/i,
    /you should get EUR/i,
  ];

  for (const { file, card } of rights) {
    assert.ok(card.conditions?.length >= 4, `${file} does not state enough conditions`);
    const text = `${card.answer} ${card.nextStep} ${card.statusDetail}`;
    for (const pattern of forbidden) {
      assert.ok(!pattern.test(text), `${file} makes an unconditional promise: ${pattern}`);
    }
    assert.match(card.statusDetail, /not (legal advice|assess)/i,
      `${file} does not disclaim eligibility assessment`);
  }
});

test('the flight-status card never presents invented data as real', async () => {
  const { card } = loaded.find(({ card }) => card.id === 'flight-status');
  assert.equal(card.informationStatus, 'unavailable');
  assert.equal(card.dataMode, 'none');
  assert.ok(card.verificationRoute?.url, 'a flight answer must give an official verification route');
  assert.match(card.verificationRoute.url, /frankfurt-airport\.com/);
  assert.match(`${card.answer} ${card.statusDetail}`, /simulat/i,
    'the flight answer must disclose that any shown flight data is simulated');
});

test('out-of-scope intents are declared with a reason and no answer card', async () => {
  const unsupported = INTENTS.intents.filter((intent) => !intent.supported);
  assert.ok(unsupported.length >= 3, 'expected at least three deliberately declined topics');
  const ids = loaded.map(({ card }) => card.id);
  for (const intent of unsupported) {
    assert.ok(intent.reason?.length > 20, `out-of-scope intent "${intent.id}" has no reason`);
    assert.ok(intent.keywords?.length, `out-of-scope intent "${intent.id}" cannot be matched`);
    assert.ok(!ids.includes(intent.answerId), `out-of-scope intent "${intent.id}" has an answer card`);
  }
});
