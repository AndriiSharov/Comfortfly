import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { searchTerms } from '../src/matcher.js';

const ROOT = path.join(import.meta.dirname, '..');
const PLACE_DIR = path.join(ROOT, 'data', 'places');
const SCHEMA = JSON.parse(await readFile(path.join(ROOT, 'data', 'schema', 'place.schema.json'), 'utf8'));
const PLANES = JSON.parse(await readFile(path.join(ROOT, 'data', 'map', 'planes.json'), 'utf8'));
const ANSWERS = await readAnswerCards();

const FLOORS_IN_SCOPE = new Set(PLANES.levelsInScope);
const PLANE_IDS = new Map(PLANES.planes.map((p) => [p.id, p]));

async function readAnswerCards() {
  const dir = path.join(ROOT, 'data', 'answers');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const out = [];
  for (const file of files) {
    const parsed = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
    for (const card of Array.isArray(parsed) ? parsed : parsed.cards ?? [parsed]) out.push(card);
  }
  return out;
}

async function loadRecords() {
  const files = (await readdir(PLACE_DIR)).filter((f) => f.endsWith('.json')).sort();
  assert.ok(files.length > 0, 'data/places/ is empty: the directory would not exist at all');
  const out = [];
  for (const file of files) {
    const rows = JSON.parse(await readFile(path.join(PLACE_DIR, file), 'utf8'));
    assert.ok(Array.isArray(rows), `${file} must contain a JSON array`);
    for (const row of rows) out.push({ file, row });
  }
  return out;
}

const loaded = await loadRecords();
const rows = loaded.map((x) => x.row);
const idOf = (r) => `${r.id} (${r.name})`;

/* ------------------------------------------------- a tiny draft-07 subset */

// The schema only uses the keywords exercised below. Rather than pull in a
// dependency for a zero-dependency project, validate exactly the keywords the
// committed schema actually declares, and fail loudly on any it does not.
const TYPE_CHECKS = {
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: (v) => Array.isArray(v),
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === 'boolean',
  null: (v) => v === null,
};

const HANDLED = new Set([
  'type', 'enum', 'required', 'properties', 'items', 'pattern',
  'minItems', 'minimum', 'additionalProperties',
  'description', 'title', '$schema', '$id', '$comment',
]);

function validate(value, schema, at, errors) {
  for (const key of Object.keys(schema)) {
    assert.ok(HANDLED.has(key), `${at}: schema uses unhandled keyword "${key}"`);
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    for (const t of types) assert.ok(TYPE_CHECKS[t], `${at}: unknown type "${t}"`);
    assert.ok(types.some((t) => TYPE_CHECKS[t](value)),
      `${at}: expected ${types.join(' or ')}, got ${value === null ? 'null' : typeof value}`);
  }
  if (schema.enum) {
    assert.ok(schema.enum.includes(value), `${at}: "${value}" is not one of ${schema.enum.join(', ')}`);
  }
  if (schema.pattern && typeof value === 'string') {
    assert.match(value, new RegExp(schema.pattern), `${at}: does not match ${schema.pattern}`);
  }
  if (schema.minimum !== undefined && typeof value === 'number') {
    assert.ok(value >= schema.minimum, `${at}: ${value} is below the minimum ${schema.minimum}`);
  }
  if (schema.type === 'array' || Array.isArray(value)) {
    if (schema.minItems !== undefined) {
      assert.ok(value.length >= schema.minItems, `${at}: needs at least ${schema.minItems} item(s)`);
    }
    if (schema.items) value.forEach((item, i) => validate(item, schema.items, `${at}[${i}]`, errors));
  }
  if (TYPE_CHECKS.object(value)) {
    for (const key of schema.required ?? []) {
      assert.ok(Object.hasOwn(value, key), `${at}: missing required property "${key}"`);
    }
    for (const [key, sub] of Object.entries(schema.properties ?? {})) {
      if (Object.hasOwn(value, key) && value[key] !== undefined) {
        validate(value[key], sub, `${at}.${key}`, errors);
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        assert.ok(Object.hasOwn(schema.properties ?? {}, key), `${at}: unexpected property "${key}"`);
      }
    }
  }
  return errors;
}

/* ---------------------------------------------------------------- tests */

test('every place record satisfies data/schema/place.schema.json', () => {
  for (const row of rows) validate(row, SCHEMA, idOf(row), []);
});

test('place ids are unique across the whole directory', () => {
  const seen = new Map();
  for (const row of rows) {
    assert.ok(!seen.has(row.id), `duplicate id "${row.id}" in ${row.file ?? ''} and ${seen.get(row.id)}`);
    seen.set(row.id, row.name);
  }
});

test('ids encode location, not display wording', () => {
  // The id is the join key for Services, chat, saved answers and the URL, so a
  // rename must not move it. Every id has to name its floor somewhere.
  for (const row of rows) {
    assert.match(row.id, /-l\d+(-|$)/, `${idOf(row)}: id does not encode a floor`);
  }
});

test('every record sits on a floor that is in scope and named by a plane', () => {
  for (const row of rows) {
    assert.ok(FLOORS_IN_SCOPE.has(row.floor), `${idOf(row)}: floor "${row.floor}" is out of scope`);
    assert.equal(row.terminal, 'Terminal 1', `${idOf(row)}: only Terminal 1 has a floor plan`);
    assert.ok(String(row.floorPlanVersion).length > 0, `${idOf(row)}: no floorPlanVersion`);
  }
});

test('no record ships a coordinate', () => {
  // This is the rights finding, not a data gap: the measured offsets are the
  // official map's own content (docs/map/EVIDENCE.md R1-R2), so they are gone.
  // If someone reintroduces a position, this test is the thing that asks them
  // which source clears it.
  for (const row of rows) {
    assert.equal(row.position, null, `${idOf(row)}: carries a position, but no coordinate reuse is cleared`);
  }
});

test('positionPrecision agrees with whether a position exists', () => {
  for (const row of rows) {
    const hasPosition = row.position !== null && row.position !== undefined;
    assert.equal(hasPosition, false, `${idOf(row)}: has a position, so the no-pin path is untested`);
    assert.ok(
      ['area-only', 'position-withheld', 'unknown'].includes(row.positionPrecision),
      `${idOf(row)}: "${row.positionPrecision}" would imply a drawn pin`,
    );
  }
});

test('a withheld position still names a real plane and keeps its floor', () => {
  for (const row of rows) {
    if (row.positionPrecision !== 'position-withheld') continue;
    const plane = PLANE_IDS.get(row.floorPlanVersion);
    assert.ok(plane, `${idOf(row)}: floorPlanVersion "${row.floorPlanVersion}" is not a known plane`);
    assert.equal(plane.floor, row.floor, `${idOf(row)}: plane is ${plane.floor} but record says ${row.floor}`);
  }
});

test('every record cites at least one source with a real, dated url', () => {
  for (const row of rows) {
    assert.ok(row.sources.length >= 1, `${idOf(row)}: no sources`);
    for (const s of row.sources) {
      assert.match(s.url, /^https:\/\//, `${idOf(row)}: source "${s.id}" is not https`);
      assert.match(s.dateChecked, /^\d{4}-\d{2}-\d{2}$/, `${idOf(row)}: source "${s.id}" dateChecked`);
      assert.ok(s.title.length > 3, `${idOf(row)}: source "${s.id}" has no useful title`);
      assert.ok(s.publisher.length > 2, `${idOf(row)}: source "${s.id}" has no publisher`);
    }
    assert.ok(row.sources.some((s) => s.url.includes('frankfurt-airport.com')),
      `${idOf(row)}: no source points at the airport's own site`);
  }
});

test('the official map link always points at the documented deep-link form', () => {
  for (const row of rows) {
    assert.match(row.officialMapUrl, /^https:\/\/map\.frankfurt-airport\.com\/\?poi=[a-z0-9-]+$/,
      `${idOf(row)}: officialMapUrl is not a ?poi= deep link`);
  }
});

test('a gate record links to the panel it was actually read from', () => {
  // All 41 gate panels were opened during verification, so for gates the
  // citation and the fallback must be the same page. The service records cite
  // the map as a whole because their per-place slugs are not all confirmed.
  const gates = rows.filter((r) => r.category === 'gate');
  assert.equal(gates.length, 41, 'gate count changed');
  for (const row of gates) {
    const panel = row.sources.find((s) => s.id === 'fra-map-t1-poi');
    assert.ok(panel, `${idOf(row)}: no panel source`);
    assert.equal(panel.url, row.officialMapUrl,
      `${idOf(row)}: cites ${panel.url} but links to ${row.officialMapUrl}`);
  }
});

test('a place with no pin is still reachable, never silently dropped', () => {
  for (const row of rows) {
    assert.ok(row.officialMapUrl, `${idOf(row)}: no pin and no official link - the place is unreachable`);
    assert.ok(row.floor, `${idOf(row)}: no pin and no floor - the place is unreachable`);
  }
});

test('records with similar names are distinguishable, for the ambiguity flow', () => {
  // The UI must be able to ask "which one?" and get answers that differ by
  // location, since no pin can tell them apart.
  const byName = new Map();
  for (const row of rows) {
    if (!byName.has(row.name)) byName.set(row.name, []);
    byName.get(row.name).push(row);
  }
  const collisions = [...byName.entries()].filter(([, list]) => list.length > 1);
  assert.ok(collisions.length >= 1, 'no duplicate name to exercise the disambiguation flow');
  for (const [name, list] of collisions) {
    const seen = new Set();
    for (const row of list) {
      const key = `${row.terminal}|${row.floor}|${row.area}`;
      assert.ok(!seen.has(key), `"${name}" has two records at the same ${key}: they cannot be told apart`);
      seen.add(key);
    }
  }
});

test('both floors are covered, and neither is described as complete', () => {
  for (const floor of FLOORS_IN_SCOPE) {
    const onFloor = rows.filter((r) => r.floor === floor);
    assert.ok(onFloor.length > 0, `no records on ${floor}`);
  }
  for (const row of rows) {
    assert.ok(!/complete|all gates|every gate|full map/i.test(row.notes ?? ''),
      `${idOf(row)}: notes claim completeness`);
  }
});

test('category is one the schema allows', () => {
  const allowed = SCHEMA.properties.category.enum;
  for (const row of rows) assert.ok(allowed.includes(row.category), `${idOf(row)}: bad category`);
});

test('accessArea is stated by a source or explicitly unknown', () => {
  const allowed = SCHEMA.properties.accessArea.enum;
  for (const row of rows) {
    assert.ok(allowed.includes(row.accessArea), `${idOf(row)}: accessArea "${row.accessArea}" is not allowed`);
    if (row.category === 'gate') {
      assert.notEqual(row.accessArea, 'unknown', `${idOf(row)}: the gate panel states the access, so guess is not needed`);
    }
  }
});

test('the withdrawn coordinate file is really gone', async () => {
  await assert.rejects(
    () => readFile(path.join(ROOT, 'data', 'map', 'gates.t1.json'), 'utf8'),
    /ENOENT/,
    'data/map/gates.t1.json is back: re-read docs/map/EVIDENCE.md R1-R2 before restoring it',
  );
});

test('the gate directory keeps the measured counts without the coordinates', () => {
  const gates = rows.filter((r) => r.category === 'gate');
  assert.equal(gates.length, 41, 'gate count changed - update docs/map/EVIDENCE.md M9');
  assert.equal(gates.filter((r) => r.floor === 'Level 1').length, 7, 'Level 1 gate count changed');
  assert.equal(gates.filter((r) => r.floor === 'Level 2').length, 34, 'Level 2 gate count changed');
  for (const gate of gates) {
    assert.match(gate.officialMapUrl, /\/\?poi=gate-[a-z]\d+$/, `${idOf(gate)}: not a per-gate deep link`);
    assert.equal(gate.informationStatus, 'verified', `${idOf(gate)}: only panel-read gates are in the file`);
  }
});

test('every place named by an answer exists in the directory', () => {
  const ids = new Set(rows.map((r) => r.id));
  const referenced = ANSWERS.flatMap((card) => card.placeIds ?? []);
  // A broken reference must fail here rather than in the browser, where the
  // "Show on map" control would silently disappear.
  for (const [cardId, id] of ANSWERS.flatMap((card) => (card.placeIds ?? []).map((p) => [card.id, p]))) {
    assert.ok(ids.has(id), `answer "${cardId}" references place "${id}", which is not in data/places/`);
  }
  assert.ok(referenced.length > 0, 'no answer links to a place at all, so the map control is unreachable');
});

test('an answer links only to places one of its own sources names', () => {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const linked = [];
  for (const card of ANSWERS) {
    const cited = new Set((card.sources ?? []).map((s) => s.id));
    for (const placeId of card.placeIds ?? []) {
      const place = byId.get(placeId);
      const backing = (place.sources ?? []).filter((s) => cited.has(s.id));
      assert.ok(
        backing.length > 0,
        `answer "${card.id}" sends the passenger to "${placeId}", but none of the sources it cites supports that place`,
      );
      linked.push(`${card.id} -> ${placeId}`);
    }
  }
  // Pins are not cleared, so nothing in this release may claim a verified
  // position. A record that gains one needs a map background first.
  for (const place of rows) {
    assert.equal(place.position, null, `${idOf(place)}: has a position, but no verified floor-plan background ships`);
    assert.notEqual(place.positionPrecision, 'verified-pin', `${idOf(place)}: claims a verified pin`);
  }
  assert.equal(linked.length, 5, `expected 5 answer-to-place links, found ${linked.length}: ${linked.join(', ')}`);
});

test('a place whose own source contradicts itself is not marked verified', () => {
  const medical = rows.find((r) => r.id === 'medical-center-t1-a-l1');
  assert.ok(medical, 'the Medical Center record disappeared');
  // The official map panel says Terminal 1 / Area A / Level 1 while its text
  // places the centre in the Frankfurt Airport Center at level 2.
  assert.equal(medical.informationStatus, 'uncertain', 'the conflicting Medical Center record must not read as verified');
  assert.match(medical.statusDetail, /Frankfurt Airport Center/, 'the conflict must be explained, not just flagged');
});

test('an InfoGate is described as a video-call point, not a desk or a kiosk', () => {
  // Its own official panel says staff "are connected digitally from a central
  // location". Calling it self-service was wrong, and calling it an
  // "information desk" would send a passenger looking for a member of staff
  // standing there. The notes are the only place the record says what it is.
  const infogates = rows.filter((r) => /^infogate-/.test(r.id));
  assert.equal(infogates.length, 4, 'the four InfoGates are the ones with a verified panel');
  for (const gate of infogates) {
    assert.match(gate.notes, /video call/i, `${gate.id} must say how it actually works`);
    assert.doesNotMatch(gate.notes, /self-service/i, `${gate.id} must not claim self-service`);
    assert.ok(!(gate.searchAliases || []).includes('information desk'),
      `${gate.id} must not answer to "information desk": that is the service point`);
  }
});

test('"information desk" resolves to the one physically staffed desk', () => {
  const matches = rows.filter((r) => (r.searchAliases || []).includes('information desk'));
  assert.equal(matches.length, 1, 'exactly one record may claim the "information desk" phrasing');
  assert.equal(matches[0].id, 'service-point-t1-b-l2');
  // Fraport's page for it: "Personal advice on site - the friendly,
  // multilingual service staff will be happy to help you."
  assert.match(matches[0].sources.map((s) => s.url).join(' '), /informationsschalter/);
});

/**
 * Regression: a passenger typed "c13." into the Map search box and was told
 * "No place matches that search", although Gate C13 ships in this release.
 * This walks the real records through the real normaliser, so the search box
 * cannot regress to raw substring comparison without a test failing here.
 */
test('a gate code with trailing punctuation finds its gate in the shipped records', () => {
  const haystackOf = (r) => searchTerms([r.name, r.id, r.category, r.area, ...(r.searchAliases ?? [])]
    .filter(Boolean)
    .join(' '));
  const find = (query) => {
    const q = searchTerms(query);
    return rows.filter((r) => q && haystackOf(r).includes(q));
  };

  const c13 = rows.filter((r) => r.id === 'gate-t1-c-l2-c13');
  assert.equal(c13.length, 1, 'Gate C13 must exist in data/places/ for this regression to mean anything');
  assert.equal(c13[0].name, 'Gate C13');

  for (const query of ['c13', 'c13.', 'C13.', 'c13!', ' c13. ', '"c13"', '.c13']) {
    const hits = find(query);
    assert.equal(hits.length, 1, `"${query}" must find exactly Gate C13, got ${hits.length}`);
    assert.equal(hits[0].id, 'gate-t1-c-l2-c13', `"${query}" must find Gate C13`);
  }

  // The same folding must not invent matches.
  assert.equal(find('c99.').length, 0, 'an absent gate code must stay absent, not be invented');
  assert.equal(find('zzz').length, 0, 'a query with no record must return nothing');
  // A punctuation-only query is "no filter", never "nothing matches".
  assert.equal(searchTerms('...'), '', 'punctuation-only folds to an empty query');
});



