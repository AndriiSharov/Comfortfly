import { createServer } from 'node:http';
import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { getFlights } from './src/flightSource.js';
import { auditShell, formatProblems } from './src/routeCheck.js';

const ROOT = import.meta.dirname;
const PORT = Number(process.env.PORT || 4173);

const STATIC_FILES = {
  '/': ['src/index.html', 'text/html; charset=utf-8'],
  '/index.html': ['src/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['src/app.js', 'text/javascript; charset=utf-8'],
  '/matcher.js': ['src/matcher.js', 'text/javascript; charset=utf-8'],
  '/profile.js': ['src/profile.js', 'text/javascript; charset=utf-8'],
  '/staff.js': ['src/staff.js', 'text/javascript; charset=utf-8'],
  '/savedAnswers.js': ['src/savedAnswers.js', 'text/javascript; charset=utf-8'],
  '/map.js': ['src/map.js', 'text/javascript; charset=utf-8'],
  '/map.css': ['src/map.css', 'text/css; charset=utf-8'],
  '/styles.css': ['src/styles.css', 'text/css; charset=utf-8'],
};

/**
 * Warn, at startup, if the shell asks for a file this process does not serve.
 *
 * A stale server is the failure this guards: `/profile.js` was added to the
 * allowlist in the same commit that the shell started referencing it, so a
 * server already running kept the old allowlist and returned 404. Because
 * app.js reached it through a static import, the browser dropped the whole
 * module: the departure board stayed empty and no button responded.
 */
async function auditStaticShell() {
  const missing = new Set();
  for (const [route, entry] of Object.entries(STATIC_FILES)) {
    try {
      await access(path.join(ROOT, entry[0]));
    } catch {
      missing.add(entry[0]);
    }
  }

  const html = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const problems = auditShell({
    html,
    routes: STATIC_FILES,
    exists: (file) => !missing.has(file),
  });

  if (problems.length > 0) console.warn(formatProblems(problems));
}

async function loadAnswerCards() {
  const dir = path.join(ROOT, 'data', 'answers');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const cards = [];
  for (const file of files) {
    cards.push(JSON.parse(await readFile(path.join(dir, file), 'utf8')));
  }
  return cards;
}

async function readJson(relative) {
  return JSON.parse(await readFile(path.join(ROOT, relative), 'utf8'));
}

/**
 * Collect every place record, in id order, plus the coordinate planes they use.
 *
 * `data/places/` is written by Agent 3 and may not exist yet, or may be empty
 * while the first places are still being researched. An absent directory is a
 * legitimate "no places yet", not an error: the map must load and say the guide
 * is empty rather than the whole route failing.
 */
async function loadPlaces() {
  const dir = path.join(ROOT, 'data', 'places');
  let files = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const places = [];
  for (const file of files) {
    const parsed = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
    for (const place of Array.isArray(parsed) ? parsed : parsed.places ?? [parsed]) {
      places.push(place);
    }
  }
  places.sort((a, b) => String(a.id).localeCompare(String(b.id)));

  const planes = (await readJson('data/map/planes.json')).planes;
  return { planes, places };
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const route = url.pathname;

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  try {
    if (route === '/api/answers') {
      sendJson(res, 200, { cards: await loadAnswerCards() });
      return;
    }
    if (route === '/api/intents') {
      sendJson(res, 200, await readJson('data/intents.json'));
      return;
    }
    if (route === '/api/sources') {
      sendJson(res, 200, await readJson('data/sources.json'));
      return;
    }
    if (route === '/api/places') {
      const { planes, places } = await loadPlaces();
      sendJson(res, 200, {
        planes,
        places,
        dateChecked: '2026-11-28',
        notice:
          'Simplified plan drawn by Comfortfly. Not to scale. No place carries a published position in this release, so every place links to the official airport map instead of showing a pin. The official map is authoritative.',
      });
      return;
    }
    if (route === '/api/flights') {
      const mode = url.searchParams.get('mode') || 'simulated';
      try {
        sendJson(res, 200, await getFlights(mode));
      } catch (error) {
        // A failed data source must never be papered over with invented data.
        sendJson(res, 502, {
          error: 'flight_source_unavailable',
          sourceMode: mode,
          message: error.message,
          fallback: 'Simulated demo data withheld. Use the official Fraport departures board.',
        });
      }
      return;
    }

    const entry = STATIC_FILES[route];
    if (entry) {
      const body = await readFile(path.join(ROOT, entry[0]));
      res.writeHead(200, { 'content-type': entry[1], 'cache-control': 'no-store' });
      res.end(body);
      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (error) {
    sendJson(res, 500, { error: 'internal_error', message: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`Ask the Airport running at http://localhost:${PORT}`);
  auditStaticShell().catch((error) => {
    console.warn(`startup audit could not run: ${error.message}`);
  });
});
