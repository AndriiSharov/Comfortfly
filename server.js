import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { getFlights } from './src/flightSource.js';

const ROOT = import.meta.dirname;
const PORT = Number(process.env.PORT || 4173);

const STATIC_FILES = {
  '/': ['src/index.html', 'text/html; charset=utf-8'],
  '/index.html': ['src/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['src/app.js', 'text/javascript; charset=utf-8'],
  '/matcher.js': ['src/matcher.js', 'text/javascript; charset=utf-8'],
  '/profile.js': ['src/profile.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['src/styles.css', 'text/css; charset=utf-8'],
};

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
});
