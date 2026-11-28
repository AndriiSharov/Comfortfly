import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  registerUser,
  loginUser,
  getUserByToken,
  logoutToken,
  updateUserProfile,
  getFlightsForUser,
  addOrUpdateFlightForUser,
  deleteFlightForUser,
  logSosDispatch,
  getSosLogs
} from './db.js';
import {
  getAreas,
  getCategories,
  getPois,
  getPoiDetail,
  getFlights,
  getRealtime,
  computeAirportRoute,
  getPassportControlAvailability,
  lookupLuggage,
  findNearestHelp
} from './fraService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  req.authToken = token;
  req.user = getUserByToken(token);
  next();
}

app.use(authMiddleware);

// --- Health ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, airport: 'FRA', date: new Date().toISOString() });
});

// --- FRA Airport Data & Map APIs ---
app.get('/api/fra/areas', (_req, res) => {
  res.json(getAreas());
});

app.get('/api/fra/categories', (_req, res) => {
  res.json({ categories: getCategories() });
});

app.get('/api/fra/pois', (_req, res) => {
  res.json({ pois: getPois() });
});

app.get('/api/fra/pois/:id', async (req, res) => {
  const detail = await getPoiDetail(req.params.id);
  if (!detail) return res.status(404).json({ error: 'POI not found' });
  res.json(detail);
});

app.get('/api/fra/flights', async (req, res) => {
  const { direction = 'all', terminal = 'all', q = '' } = req.query;
  const flights = await getFlights({ direction, terminal, q });
  res.json({ flights });
});

app.get('/api/fra/realtime', (_req, res) => {
  res.json(getRealtime());
});

app.get('/api/fra/route', async (req, res) => {
  const { fromLat, fromLng, fromLevel = '2', toLat, toLng, toLevel = '2', accessible = '0' } = req.query;
  if (!fromLat || !fromLng || !toLat || !toLng) {
    return res.status(400).json({ error: 'fromLat, fromLng, toLat, toLng are required' });
  }
  const route = await computeAirportRoute({
    fromLat: Number(fromLat),
    fromLng: Number(fromLng),
    fromLevel: String(fromLevel),
    toLat: Number(toLat),
    toLng: Number(toLng),
    toLevel: String(toLevel),
    accessible: accessible === '1' || accessible === 'true'
  });
  res.json(route);
});

app.get('/api/fra/passport-control', (_req, res) => {
  res.json(getPassportControlAvailability());
});

app.get('/api/fra/luggage', (req, res) => {
  const q = req.query.q || '';
  const result = lookupLuggage(q);
  if (!result) return res.status(400).json({ error: 'Query required' });
  res.json(result);
});

// --- SOS Emergency & Nearest Help ---
app.post('/api/fra/sos/nearest', async (req, res) => {
  const { lat, lng, level = '2', helpType = 'medical' } = req.body || {};
  const candidates = findNearestHelp({ lat, lng, level, helpType });
  let route = null;
  if (candidates.length > 0 && lat && lng) {
    route = await computeAirportRoute({
      fromLat: Number(lat),
      fromLng: Number(lng),
      fromLevel: String(level),
      toLat: candidates[0].lat,
      toLng: candidates[0].lng,
      toLevel: String(candidates[0].level || '1'),
      accessible: helpType === 'mobility' || helpType === 'medical'
    });
  }
  res.json({ candidates, route });
});

app.post('/api/fra/sos/dispatch', (req, res) => {
  const { locationLabel, terminal, level, lat, lng, helpType, note, contactPhone } = req.body || {};
  const entry = logSosDispatch({
    userId: req.user?.id || null,
    locationLabel: locationLabel || 'Terminal 1',
    terminal: terminal || '1',
    level: String(level || '2'),
    lat: Number(lat || 50.0507),
    lng: Number(lng || 8.5715),
    helpType: helpType || 'medical',
    note: note || '',
    contactPhone: contactPhone || ''
  });
  res.json({ ok: true, dispatch: entry });
});

app.get('/api/fra/sos/logs', (_req, res) => {
  res.json({ logs: getSosLogs() });
});

// --- Auth & FRA-ID Passenger Cabinet ---
app.post('/api/auth/register', (req, res) => {
  const result = registerUser(req.body || {});
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/auth/login', (req, res) => {
  const result = loginUser(req.body || {});
  if (result.error) return res.status(401).json(result);
  res.json(result);
});

app.post('/api/auth/logout', (req, res) => {
  logoutToken(req.authToken);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user: req.user });
});

app.put('/api/cabinet/profile', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const updated = updateUserProfile(req.user.id, req.body || {});
  res.json({ user: updated });
});

app.get('/api/cabinet/flights', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ flights: getFlightsForUser(req.user.id) });
});

app.post('/api/cabinet/flights', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const flight = addOrUpdateFlightForUser(req.user.id, req.body || {});
  res.json({ flight });
});

app.delete('/api/cabinet/flights/:id', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const removed = deleteFlightForUser(req.user.id, req.params.id);
  res.json({ ok: removed });
});

// --- Serve Built Frontend ---
const DIST_DIR = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Frankfurt Airport Portal server running on http://0.0.0.0:${PORT}`);
});
