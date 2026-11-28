import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { getFlights } from '../src/flightSource.js';

const ROOT = path.join(import.meta.dirname, '..');
const PORT = 4399;
const BASE = `http://127.0.0.1:${PORT}`;

async function waitForServer(deadlineMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < deadlineMs) {
    try {
      const response = await fetch(`${BASE}/api/intents`);
      if (response.ok) return;
    } catch {
      // server not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('server did not start in time');
}

const server = spawn(process.execPath, ['server.js'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk; });
server.stderr.on('data', (chunk) => { serverOutput += chunk; });

test.after(() => { server.kill(); });

test('server serves the app shell and the verified content', async () => {
  await waitForServer();

  const page = await fetch(`${BASE}/`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Comfortfly/);
  assert.match(html, /Flight data simulated/, 'the shell must disclose simulated flight data');

  const cards = await (await fetch(`${BASE}/api/answers`)).json();
  assert.ok(cards.cards.length >= 10);

  const intents = await (await fetch(`${BASE}/api/intents`)).json();
  assert.ok(intents.intents.some((intent) => intent.supported === false));

  const sources = await (await fetch(`${BASE}/api/sources`)).json();
  assert.equal(sources.dateChecked, '2026-11-28');
});

test('simulated flight payload is explicitly labelled and never claims to be live', async () => {
  await waitForServer();
  const response = await fetch(`${BASE}/api/flights?mode=simulated`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.simulated, true);
  // `mode=simulated` is accepted as an input alias, but the data really is demo
  // data, so the payload reports the honest mode rather than echoing the alias.
  assert.equal(body.sourceMode, 'demo');
  assert.equal(body.dataMode, 'demo');
  assert.match(body.disclaimer, /SIMULATED/);
  assert.match(body.officialBoardUrl, /frankfurt-airport\.com/);
  for (const flight of body.flights) {
    assert.equal(flight.simulated, true, `${flight.id} is not marked simulated`);
  }
});

test('a failing flight data source returns an outage, not invented data', async () => {
  await waitForServer();
  const response = await fetch(`${BASE}/api/flights?mode=live`);
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.equal(body.error, 'flight_source_unavailable');
  assert.equal(body.flights, undefined, 'an outage must not include fabricated flights');
  assert.match(body.fallback, /official Fraport departures board/);
});

test('unsupported HTTP methods and unknown routes are rejected', async () => {
  await waitForServer();
  const post = await fetch(`${BASE}/api/answers`, { method: 'POST' });
  assert.equal(post.status, 405);
  const missing = await fetch(`${BASE}/does-not-exist`);
  assert.equal(missing.status, 404);
});

test('the places route returns the map contract even before any place exists', async () => {
  await waitForServer();
  const response = await fetch(`${BASE}/api/places`);
  assert.equal(response.status, 200);

  const body = await response.json();
  assert.ok(Array.isArray(body.places), 'places must always be an array');
  assert.ok(Array.isArray(body.planes), 'planes must always be an array');
  assert.ok(body.planes.length > 0, 'the coordinate planes are owned by Agent 1 and always ship');
  assert.match(body.notice, /not to scale/i, 'the schematic disclaimer must travel with the data');
  assert.match(body.notice, /official map is authoritative/i);

  // Agent 3 writes data/places/*.json. Until then the route must still answer
  // 200 with an empty list rather than erroring, because a broken map route
  // would take the whole Map tab down.
  const ids = body.places.map((place) => place.id);
  assert.deepEqual(ids, [...ids].sort(), 'places must arrive sorted by id');

  const planeIds = new Set(body.planes.map((plane) => plane.id));
  for (const place of body.places) {
    assert.ok(planeIds.has(place.position?.plane ?? place.floorPlanVersion),
      `${place.id} must reference a plane the response actually ships`);
    // No coordinate reuse is cleared (docs/map/EVIDENCE.md R1-R2), so nothing
    // in the bundle may claim a drawn pin. This is the route-level twin of the
    // same rule in tests/places.test.js.
    assert.equal(place.position, null,
      `${place.id} ships a coordinate, but no coordinate rights are cleared`);
    assert.ok(['area-only', 'position-withheld', 'unknown'].includes(place.positionPrecision),
      `${place.id} has no coordinates, so it must not claim a verified pin`);
  }
});

test('flight adapter marks stale and missing-gate fixtures correctly', async () => {
  const body = await getFlights('simulated');
  const byId = new Map(body.flights.map((flight) => [flight.id, flight]));

  const missingGate = byId.get('FX-GATE-MISSING');
  assert.equal(missingGate.gate, null);
  assert.equal(missingGate.gateStatus, 'not yet assigned');
  assert.equal(missingGate.boarding, null);

  const conflict = byId.get('FX-CONFLICT');
  assert.equal(conflict.conflict.values.length, 2);
  assert.equal(new Set(conflict.conflict.values).size, 2, 'the conflicting values must actually differ');

  const stale = byId.get('FX-STALE');
  assert.equal(stale.stale, true, 'an 08:00 update must be stale when evaluated later');

  const complete = byId.get('FX-ON-TIME');
  assert.ok(complete.gate && complete.boarding, 'the happy-path fixture should be complete');
});

test('the demo board is stable against a fixed test clock', async () => {
  const clock = new Date('2026-11-28T16:00:00Z');
  const first = await getFlights('demo', { now: clock });
  const again = await getFlights('demo', { now: clock });

  assert.deepEqual(
    again.flights.map((flight) => [flight.id, flight.scheduledDepartureLocal, flight.statusLabel, flight.ageMinutes]),
    first.flights.map((flight) => [flight.id, flight.scheduledDepartureLocal, flight.statusLabel, flight.ageMinutes]),
    'two requests at the same reference clock must produce identical rows',
  );

  // The board must be big enough to be worth scanning, and it must be a
  // labelled demo rather than something that reads as a real board.
  assert.ok(first.demoRowCount >= 30 && first.demoRowCount <= 50,
    `expected 30-50 demo rows in the source set, got ${first.demoRowCount}`);
  assert.equal(first.sourceMode, 'demo');
  assert.match(first.label, /demo/i);

  // `count` is what renders after codeshares collapse onto the operating flight,
  // and `demoRowCount` is the size of the written set. Both must be truthful.
  assert.equal(first.count, first.flights.length);
  assert.ok(first.demoRowCount > first.count, 'the demo set contains a codeshare that must collapse');
  assert.equal(first.fixtures.length, 5, 'the controlled example set must stay small enough to pick from');
});

test('the demo clock does not advance between refreshes in one server session', async () => {
  const one = await getFlights('demo');
  const two = await getFlights('demo');
  assert.equal(two.demoClock, one.demoClock, 'the demo reference clock must stay fixed for the session');
  assert.equal(two.clockStable, true);
  assert.deepEqual(
    two.flights.map((flight) => flight.scheduledDepartureLocal),
    one.flights.map((flight) => flight.scheduledDepartureLocal),
  );
});

test('demo times are Frankfurt local time with the real Berlin offset', async () => {
  const winter = await getFlights('demo', { now: new Date('2026-11-28T16:00:00Z') });
  assert.match(winter.flights[0].scheduledDeparture, /\+01:00$/,
    'a November departure must carry the CET offset, not a silent +00:00 fallback');
  assert.equal(winter.timezone, 'Europe/Berlin');

  const summer = await getFlights('demo', { now: new Date('2026-07-14T16:00:00Z') });
  assert.match(summer.flights[0].scheduledDeparture, /\+02:00$/,
    'a July departure must carry the CEST offset');
});

test('the demo board sorts by departure across local midnight', async () => {
  // A clock late in the Frankfurt evening pushes the tail of the board past
  // midnight. Sorting by "minutes since local midnight" would wrap those rows
  // to the top, so this locks the ordering to the real instant.
  for (const now of ['2026-11-28T16:00:00Z', '2026-07-14T16:00:00Z', '2026-11-28T22:30:00Z']) {
    const body = await getFlights('demo', { now: new Date(now) });
    const instants = body.flights.map((flight) => Date.parse(flight.scheduledDeparture));
    const ascending = instants.every((value, index) => index === 0 || instants[index - 1] <= value);
    assert.ok(ascending, `board is not sorted by departure for reference clock ${now}`);
  }
});

test('ordinary demo rows are fresh and only the stale fixture is stale', async () => {
  const body = await getFlights('demo', { now: new Date('2026-11-28T16:00:00Z') });
  const stale = body.flights.filter((flight) => flight.stale);
  assert.equal(stale.length, 1, `expected one deliberately stale row, got ${stale.map((f) => f.id).join(',')}`);
  assert.equal(stale[0].id, 'FX-STALE');
  assert.ok(stale[0].ageMinutes > 0);

  // A cancelled flight is news, not stale data - it must not be buried under a
  // staleness warning that hides the cancellation itself.
  const cancelled = body.flights.find((flight) => flight.id === 'FX-CANCELLED');
  assert.equal(cancelled.statusLabel, 'Cancelled');
  assert.equal(cancelled.stale, false);
  assert.equal(cancelled.gate, null, 'a cancelled flight has no gate');
});

test('an unknown flight data mode fails loudly', async () => {
  await assert.rejects(() => getFlights('scraped'), /Unknown flight data mode/);
});
