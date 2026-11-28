import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data', 'fra_db.json');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createInitialDb() {
  const demoUserId = 'usr_demo_fra';
  return {
    users: [
      {
        id: demoUserId,
        email: 'test.flyer@frankfurt-airport.com',
        name: 'Elena Weber',
        passwordHash: hashPassword('FRA2026!Test'),
        passportGroup: 'EU_EEA',
        preferredTerminal: '1',
        homeLocation: { label: 'Regional Railway Station (T1)', lat: 50.051166, lng: 8.571503, level: 'U1' },
        createdAt: new Date().toISOString()
      }
    ],
    sessions: {},
    savedFlights: [
      {
        id: 'flt_demo_1',
        userId: demoUserId,
        flightNumber: 'LH 1222',
        airline: 'Lufthansa',
        direction: 'dep',
        origin: 'Frankfurt (FRA)',
        destination: 'Geneva (GVA)',
        terminal: '1',
        concourse: 'A',
        gate: 'A66',
        checkInZone: 'Check-in Hall A · Counters 12–13',
        baggageBelt: 'Fast Bag Drop A2',
        bagTag: '0220481920',
        ticketCode: 'FRA-LH1222-8841',
        seat: '14A',
        schengen: true,
        aircraft: 'Airbus A319 (D-AIBI)',
        scheduledTime: '2026-11-28T21:20+01:00',
        status: 'Boarding',
        baggageStage: 'LOADED_AIRCRAFT',
        baggageLocationText: 'Loaded in Forward Cargo Hold · Stand A66 (D-AIBI)',
        delayMinutes: 0,
        isTestFlight: true,
        updatedAt: new Date().toISOString()
      },
      {
        id: 'flt_demo_2',
        userId: demoUserId,
        flightNumber: 'EK 048',
        airline: 'Emirates',
        direction: 'dep',
        origin: 'Frankfurt (FRA)',
        destination: 'Dubai-International (DXB)',
        terminal: '3',
        concourse: 'J',
        gate: 'J6',
        checkInZone: 'Terminal 3 Check-in · Counters 33',
        baggageBelt: 'T3 Fast Bag Drop J',
        bagTag: '0176993410',
        ticketCode: 'EK-048-DXB99',
        seat: '22K',
        schengen: false,
        aircraft: 'Airbus A380-800 (A6-EEN)',
        scheduledTime: '2026-11-28T21:10+01:00',
        status: 'Security & Border Control',
        baggageStage: 'SORTING_SYSTEM',
        baggageLocationText: 'Terminal 3 Automated Baggage Sorting Loop · Pier J Tunnel',
        delayMinutes: 10,
        isTestFlight: true,
        updatedAt: new Date().toISOString()
      },
      {
        id: 'flt_demo_3',
        userId: demoUserId,
        flightNumber: 'AI 2027',
        airline: 'Air India',
        direction: 'arr',
        origin: 'Mumbai (BOM)',
        destination: 'Frankfurt (FRA)',
        terminal: '1',
        concourse: 'B',
        gate: 'B42',
        checkInZone: 'Arrival Hall B · Exit B1',
        baggageBelt: 'Belt 14',
        bagTag: '0098745120',
        ticketCode: 'AI-2027-BOM14',
        seat: '19C',
        schengen: false,
        aircraft: 'Boeing 787-8 (VT-ANZ)',
        scheduledTime: '2026-11-28T18:30+01:00',
        status: 'BagClaimStarted',
        baggageStage: 'ON_CAROUSEL',
        baggageLocationText: 'Arriving on Baggage Belt 14 · Terminal 1 Arrival Hall B, Level 1',
        delayMinutes: 0,
        isTestFlight: false,
        updatedAt: new Date().toISOString()
      }
    ],
    sosLogs: []
  };
}

let cache = null;

function loadDb() {
  if (cache) return cache;
  try {
    if (fs.existsSync(DB_PATH)) {
      cache = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      return cache;
    }
  } catch (e) {
    console.error('Failed reading fra_db.json, recreating:', e.message);
  }
  cache = createInitialDb();
  saveDb();
  return cache;
}

function saveDb() {
  if (!cache) return;
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

export function registerUser({ email, password, name, passportGroup = 'EU_EEA' }) {
  const db = loadDb();
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || !password || password.length < 4) {
    return { error: 'Valid email/username and password (min 4 chars) are required.' };
  }
  if (db.users.some(u => u.email === normEmail)) {
    return { error: 'An account with this email already exists.' };
  }
  const user = {
    id: 'usr_' + crypto.randomBytes(6).toString('hex'),
    email: normEmail,
    name: String(name || normEmail.split('@')[0]).trim(),
    passwordHash: hashPassword(password),
    passportGroup,
    preferredTerminal: '1',
    homeLocation: { label: 'Regional Railway Station (T1)', lat: 50.051166, lng: 8.571503, level: 'U1' },
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId: user.id, createdAt: Date.now() };
  saveDb();
  return { token, user: sanitizeUser(user) };
}

export function loginUser({ email, password }) {
  const db = loadDb();
  const normEmail = String(email || '').trim().toLowerCase();
  const user = db.users.find(u => u.email === normEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: 'Invalid email or password.' };
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { userId: user.id, createdAt: Date.now() };
  saveDb();
  return { token, user: sanitizeUser(user) };
}

export function getUserByToken(token) {
  if (!token) return null;
  const db = loadDb();
  const sess = db.sessions[token];
  if (!sess) return null;
  const user = db.users.find(u => u.id === sess.userId);
  return user ? sanitizeUser(user) : null;
}

export function logoutToken(token) {
  const db = loadDb();
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    saveDb();
  }
}

export function updateUserProfile(userId, updates) {
  const db = loadDb();
  const user = db.users.find(u => u.id === userId);
  if (!user) return null;
  if (updates.name !== undefined) user.name = String(updates.name).trim() || user.name;
  if (updates.passportGroup !== undefined) user.passportGroup = updates.passportGroup;
  if (updates.preferredTerminal !== undefined) user.preferredTerminal = updates.preferredTerminal;
  if (updates.homeLocation !== undefined) user.homeLocation = updates.homeLocation;
  saveDb();
  return sanitizeUser(user);
}

export function getFlightsForUser(userId) {
  const db = loadDb();
  return db.savedFlights.filter(f => f.userId === userId);
}

export function addOrUpdateFlightForUser(userId, flightData) {
  const db = loadDb();
  const existingIdx = flightData.id
    ? db.savedFlights.findIndex(f => f.id === flightData.id && f.userId === userId)
    : -1;

  const flight = {
    id: existingIdx >= 0 ? db.savedFlights[existingIdx].id : 'flt_' + crypto.randomBytes(5).toString('hex'),
    userId,
    flightNumber: String(flightData.flightNumber || 'LH 900').toUpperCase(),
    airline: flightData.airline || 'Lufthansa',
    direction: flightData.direction || 'dep',
    origin: flightData.origin || 'Frankfurt (FRA)',
    destination: flightData.destination || 'London-Heathrow (LHR)',
    terminal: String(flightData.terminal || '1'),
    concourse: String(flightData.concourse || 'B').toUpperCase(),
    gate: String(flightData.gate || 'B20').toUpperCase(),
    checkInZone: flightData.checkInZone || 'Check-in Hall B',
    baggageBelt: flightData.baggageBelt || 'Belt 12',
    bagTag: flightData.bagTag || String(Math.floor(1000000000 + Math.random() * 8999999999)),
    ticketCode: flightData.ticketCode || `FRA-${String(flightData.flightNumber || 'LH900').replace(/\s+/g, '')}-${Math.floor(1000 + Math.random() * 8999)}`,
    seat: flightData.seat || '11F',
    schengen: flightData.schengen !== undefined ? Boolean(flightData.schengen) : !['Z', 'C', 'J'].includes(String(flightData.concourse || '').toUpperCase()),
    aircraft: flightData.aircraft || 'Airbus A321neo',
    scheduledTime: flightData.scheduledTime || new Date(Date.now() + 7200_000).toISOString(),
    status: flightData.status || 'Scheduled',
    baggageStage: flightData.baggageStage || 'CHECK_IN_DROPPED',
    baggageLocationText: flightData.baggageLocationText || `Accepted at Terminal ${flightData.terminal || '1'} Fast Bag Drop`,
    delayMinutes: Number(flightData.delayMinutes || 0),
    isTestFlight: Boolean(flightData.isTestFlight),
    updatedAt: new Date().toISOString()
  };

  if (existingIdx >= 0) {
    db.savedFlights[existingIdx] = flight;
  } else {
    db.savedFlights.unshift(flight);
  }
  saveDb();
  return flight;
}

export function deleteFlightForUser(userId, flightId) {
  const db = loadDb();
  const before = db.savedFlights.length;
  db.savedFlights = db.savedFlights.filter(f => !(f.id === flightId && f.userId === userId));
  saveDb();
  return db.savedFlights.length !== before;
}

export function findLuggageByQuery(queryStr) {
  const db = loadDb();
  const q = String(queryStr || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!q) return null;
  return db.savedFlights.find(f => {
    const fn = String(f.flightNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const tc = String(f.ticketCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const bt = String(f.bagTag || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return fn === q || tc === q || bt === q || tc.includes(q) || bt.includes(q);
  }) || null;
}

export function logSosDispatch(payload) {
  const db = loadDb();
  const entry = {
    id: 'SOS-FRA-' + Math.floor(1000 + Math.random() * 9000),
    ...payload,
    status: 'DISPATCHED',
    createdAt: new Date().toISOString()
  };
  db.sosLogs.unshift(entry);
  db.sosLogs = db.sosLogs.slice(0, 50);
  saveDb();
  return entry;
}

export function getSosLogs() {
  return loadDb().sosLogs;
}

function sanitizeUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    passportGroup: u.passportGroup,
    preferredTerminal: u.preferredTerminal,
    homeLocation: u.homeLocation,
    createdAt: u.createdAt
  };
}
