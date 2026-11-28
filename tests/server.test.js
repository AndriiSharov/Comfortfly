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
  assert.match(html, /Ask the Airport/);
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
  assert.equal(body.sourceMode, 'simulated');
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

test('an unknown flight data mode fails loudly', async () => {
  await assert.rejects(() => getFlights('scraped'), /Unknown flight data mode/);
});
