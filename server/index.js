import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  registerUser,
  createPendingRegistration,
  clearPendingRegistration,
  verifyPendingRegistration,
  loginUser,
  getUserByToken,
  logoutToken,
  updateUserProfile,
  changeUserPassword,
  getFlightsForUser,
  addOrUpdateFlightForUser,
  deleteFlightForUser,
  logSosDispatch,
  getSosLogs,
  getParkingTickets,
  findParkingTicket,
  extendParkingTicket,
  bookForwardParkingTicket
} from './db.js';
import {
  isEmailVerificationEnabled,
  verifyGmailCredentials,
  sendVerificationCodeEmail
} from './emailService.js';
import {
  getAreas,
  getCategories,
  getPois,
  getPoiDetail,
  getFlights,
  getLiveRadarPlanes,
  getRealtime,
  computeAirportRoute,
  getPassportControlAvailability,
  lookupLuggage,
  findNearestHelp,
  getSampleTickets,
  verifyAirportTicket,
  getParkingGarages
} from './fraService.js';
import { runFraAiChat } from './aiService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from project root on server side (never expose keys to client)
const envPath = path.join(__dirname, '..', '.env');
function parseEnvText(text) {
  const out = {};
  const clean = String(text || '').replace(/^\uFEFF/, '');
  for (const rawLine of clean.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1).trim();
    } else {
      const hashIdx = v.indexOf(' #');
      if (hashIdx > -1) v = v.slice(0, hashIdx).trim();
    }
    if (k) out[k] = v;
  }
  return out;
}

if (fs.existsSync(envPath)) {
  const parsed = parseEnvText(fs.readFileSync(envPath, 'utf8'));
  for (const [k, v] of Object.entries(parsed)) {
    if (!process.env[k] && v) process.env[k] = v;
  }
}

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
  const { direction = 'all', terminal = 'all', q = '', state = 'all', refresh = '0' } = req.query;
  const result = await getFlights({
    direction,
    terminal,
    q,
    state,
    refresh: refresh === '1' || refresh === 'true'
  });
  res.json(result);
});

app.get('/api/fra/radar', async (req, res) => {
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const result = await getLiveRadarPlanes({ refresh });
  res.json(result);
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

// --- Ticket Validity Checker (5 Real Tickets + Strict Field Validation) ---
app.get('/api/fra/tickets/samples', (_req, res) => {
  res.json({ tickets: getSampleTickets() });
});

app.post('/api/fra/tickets/verify', (req, res) => {
  const result = verifyAirportTicket(req.body || {});
  res.json(result);
});

// --- Airport Parking: Live Time Left, Extend Time & Buy Ticket Forward ---
app.get('/api/fra/parking', (_req, res) => {
  res.json({
    garages: getParkingGarages(),
    tickets: getParkingTickets(),
    updatedAt: new Date().toISOString()
  });
});

app.get('/api/fra/parking/lookup', (req, res) => {
  const ticket = findParkingTicket(req.query.q || '');
  res.json({ found: Boolean(ticket), ticket });
});

app.post('/api/fra/parking/extend', (req, res) => {
  const result = extendParkingTicket(req.body || {});
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/fra/parking/book', (req, res) => {
  const garages = getParkingGarages();
  const chosen = garages.find(g => g.id === req.body?.garageId) || garages[1];
  const result = bookForwardParkingTicket({
    ...(req.body || {}),
    garageId: chosen.id,
    garageName: chosen.name,
    terminal: chosen.terminal,
    hourlyRate: chosen.hourlyRate,
    dailyMax: chosen.dailyMax
  });
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

// --- Direct Android APK Download Endpoint ---
app.get('/download/Comfortfly-FRA.apk', (_req, res) => {
  const candidates = [
    path.join(__dirname, '..', 'downloads', 'Comfortfly-FRA.apk'),
    path.join(__dirname, '..', 'Comfortfly-FRA.apk'),
    '/home/user/Comfortfly-FRA.apk'
  ];
  const found = candidates.find(p => fs.existsSync(p));
  if (!found) {
    return res.status(404).json({ error: 'Android APK package is not built yet.' });
  }
  res.download(found, 'Comfortfly-FRA.apk');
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
app.get('/api/auth/email-status', (_req, res) => {
  res.json({ emailVerificationRequired: isEmailVerificationEnabled() });
});

app.post('/api/auth/register/request-code', async (req, res) => {
  const payload = req.body || {};
  if (!isEmailVerificationEnabled()) {
    const result = registerUser({ ...payload, emailVerified: false });
    if (result.error) return res.status(400).json(result);
    return res.json({ ok: true, verificationRequired: false, ...result });
  }

  const pending = createPendingRegistration(payload);
  if (pending.error) return res.status(400).json(pending);

  try {
    await sendVerificationCodeEmail({
      toEmail: pending.email,
      name: pending.name,
      code: pending.code
    });
    res.json({
      ok: true,
      verificationRequired: true,
      email: pending.email,
      expiresInMinutes: 10
    });
  } catch (err) {
    // The server's email sender is unreachable/misconfigured — don't block account
    // creation on that. Create the account directly (unverified) so sign-up always works.
    console.error('Confirmation email failed, creating account without email verification:', err.message);
    clearPendingRegistration(pending.email);
    const result = registerUser({ ...payload, emailVerified: false });
    if (result.error) return res.status(400).json(result);
    return res.json({ ok: true, verificationRequired: false, emailSkippedReason: 'email_unavailable', ...result });
  }
});

app.post('/api/auth/register/verify', (req, res) => {
  const { email, code } = req.body || {};
  const result = verifyPendingRegistration({ email, code });
  if (result.error) return res.status(400).json(result);
  res.json(result);
});

app.post('/api/auth/register', (req, res) => {
  if (isEmailVerificationEnabled()) {
    return res.status(400).json({
      error: 'Email verification is active. Please confirm your email code first.',
      verificationRequired: true
    });
  }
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

app.put('/api/cabinet/password', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const result = changeUserPassword(req.user.id, req.body || {});
  if (result.error) return res.status(400).json(result);
  res.json(result);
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

// --- FRA AI Concierge (Server-side Perun AI proxy) ---
app.post('/api/ai/chat', async (req, res) => {
  const { messages = [], language = 'en' } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }
  const result = await runFraAiChat({ messages, user: req.user, language });
  res.json(result);
});

function writeServerEnv(updates) {
  const existing = fs.existsSync(envPath) ? parseEnvText(fs.readFileSync(envPath, 'utf8')) : {};
  const merged = { ...existing, ...updates };
  const lines = Object.entries(merged)
    .filter(([, val]) => val !== undefined && val !== '')
    .map(([key, val]) => `${key}=${val}`);
  fs.writeFileSync(envPath, lines.join('\n') + '\n', 'utf8');
}

// Configure Gmail SMTP credentials into server-side .env (for local PC setups)
app.post('/api/auth/email-config', async (req, res) => {
  const { gmailUser, appPassword } = req.body || {};
  try {
    const verified = await verifyGmailCredentials(gmailUser, appPassword);
    process.env.GMAIL_USER = verified.user;
    process.env.GMAIL_APP_PASSWORD = verified.pass;
    writeServerEnv({ GMAIL_USER: verified.user, GMAIL_APP_PASSWORD: verified.pass });
    res.json({ ok: true, emailVerificationRequired: true });
  } catch (err) {
    res.status(400).json({ error: `Gmail verification failed: ${err.message || 'Check App Password'}` });
  }
});

// Save API key (or pasted .env block) cleanly into server-side .env (never in browser bundle)
app.post('/api/ai/config', (req, res) => {
  const { apiKey, envText, baseUrl, model } = req.body || {};
  let cleanKey = String(apiKey || '').trim();
  let cleanBase = String(baseUrl || process.env.PERUN_BASE_URL || 'https://api.telit-hackathon2026.com/v1').trim();
  let cleanModel = String(model || process.env.PERUN_MODEL || 'deepseek-v4.1-flash').trim();

  // Also support pasting full .env file contents directly
  if (envText || cleanKey.includes('PERUN_API_KEY=')) {
    const parsed = parseEnvText(envText || cleanKey);
    if (parsed.PERUN_API_KEY) cleanKey = parsed.PERUN_API_KEY;
    if (parsed.PERUN_BASE_URL) cleanBase = parsed.PERUN_BASE_URL;
    if (parsed.PERUN_MODEL) cleanModel = parsed.PERUN_MODEL;
  }

  if (!cleanKey || cleanKey.length < 10 || cleanKey.includes('your_api_key')) {
    return res.status(400).json({ error: 'Please provide a valid sk-... API key or .env contents.' });
  }

  process.env.PERUN_BASE_URL = cleanBase;
  process.env.PERUN_API_KEY = cleanKey;
  process.env.PERUN_MODEL = cleanModel;

  writeServerEnv({
    PERUN_BASE_URL: cleanBase,
    PERUN_API_KEY: cleanKey,
    PERUN_MODEL: cleanModel,
    PORT: String(process.env.PORT || 3000)
  });
  res.json({ ok: true, configured: true, model: cleanModel });
});

// --- Serve Built Frontend ---
const DIST_DIR = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    }
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Frankfurt Airport Portal server running on http://0.0.0.0:${PORT}`);
});
