import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data', 'fra.db');
const LEGACY_JSON_PATH = path.join(__dirname, 'data', 'fra_db.json');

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

const DEFAULT_HOME_LOCATION = {
  label: 'Regional Railway Station (T1)',
  lat: 50.051166,
  lng: 8.571503,
  level: 'U1'
};

let db = null;

function open() {
  if (db) return db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      passport_group TEXT DEFAULT 'EU_EEA',
      preferred_terminal TEXT DEFAULT '1',
      home_location TEXT,
      avatar_url TEXT,
      phone TEXT DEFAULT '',
      loyalty_number TEXT DEFAULT '',
      seat_preference TEXT DEFAULT 'Window',
      accessible_routing INTEGER DEFAULT 0,
      notify_gate_changes INTEGER DEFAULT 1,
      notify_baggage_belts INTEGER DEFAULT 1,
      email_verified INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pending_registrations (
      email TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      passport_group TEXT DEFAULT 'EU_EEA',
      code TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      last_sent_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_flights (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      flight_number TEXT,
      airline TEXT,
      direction TEXT,
      origin TEXT,
      destination TEXT,
      terminal TEXT,
      concourse TEXT,
      gate TEXT,
      check_in_zone TEXT,
      baggage_belt TEXT,
      bag_tag TEXT,
      ticket_code TEXT,
      seat TEXT,
      schengen INTEGER,
      aircraft TEXT,
      scheduled_time TEXT,
      status TEXT,
      baggage_stage TEXT,
      baggage_location_text TEXT,
      delay_minutes INTEGER DEFAULT 0,
      is_test_flight INTEGER DEFAULT 0,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS parking_tickets (
      id TEXT PRIMARY KEY,
      ticket_code TEXT,
      plate_number TEXT,
      driver_name TEXT,
      flight_number TEXT,
      garage_id TEXT,
      garage_name TEXT,
      terminal TEXT,
      level TEXT,
      zone TEXT,
      entry_time TEXT,
      paid_until TEXT,
      hourly_rate REAL,
      daily_max REAL,
      total_paid_eur REAL,
      booking_type TEXT,
      receipts TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sos_logs (
      id TEXT PRIMARY KEY,
      payload TEXT,
      status TEXT,
      created_at TEXT
    );
  `);

  seedIfEmpty();
  return db;
}

function userCount() {
  return db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
}

function seedIfEmpty() {
  if (userCount() > 0) return;

  // One-time import from the earlier JSON-file store, if present, so no existing
  // accounts/flights/tickets get lost when upgrading storage engines.
  if (fs.existsSync(LEGACY_JSON_PATH)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_JSON_PATH, 'utf8'));
      importLegacyJson(legacy);
      if (userCount() > 0) return;
    } catch (e) {
      console.error('Could not import legacy fra_db.json, seeding fresh demo data instead:', e.message);
    }
  }

  seedDemoData();
}

function importLegacyJson(legacy) {
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users
      (id, email, name, password_hash, passport_group, preferred_terminal, home_location, avatar_url,
       phone, loyalty_number, seat_preference, accessible_routing, notify_gate_changes, notify_baggage_belts,
       email_verified, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const u of legacy.users || []) {
    insertUser.run(
      u.id,
      u.email,
      u.name,
      u.passwordHash,
      u.passportGroup || 'EU_EEA',
      u.preferredTerminal || '1',
      JSON.stringify(u.homeLocation || DEFAULT_HOME_LOCATION),
      u.avatarUrl || null,
      u.phone || '',
      u.loyaltyNumber || '',
      u.seatPreference || 'Window',
      u.accessibleRouting ? 1 : 0,
      u.notifyGateChanges === false ? 0 : 1,
      u.notifyBaggageBelts === false ? 0 : 1,
      u.emailVerified ? 1 : 0,
      u.createdAt || new Date().toISOString(),
      u.updatedAt || null
    );
  }

  const insertFlight = db.prepare(`
    INSERT OR IGNORE INTO saved_flights
      (id, user_id, flight_number, airline, direction, origin, destination, terminal, concourse, gate,
       check_in_zone, baggage_belt, bag_tag, ticket_code, seat, schengen, aircraft, scheduled_time, status,
       baggage_stage, baggage_location_text, delay_minutes, is_test_flight, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const f of legacy.savedFlights || []) {
    insertFlight.run(
      f.id, f.userId, f.flightNumber, f.airline, f.direction, f.origin, f.destination, f.terminal,
      f.concourse, f.gate, f.checkInZone, f.baggageBelt, f.bagTag, f.ticketCode, f.seat,
      f.schengen ? 1 : 0, f.aircraft, f.scheduledTime, f.status, f.baggageStage, f.baggageLocationText,
      Number(f.delayMinutes || 0), f.isTestFlight ? 1 : 0, f.updatedAt || new Date().toISOString()
    );
  }

  const insertParking = db.prepare(`
    INSERT OR IGNORE INTO parking_tickets
      (id, ticket_code, plate_number, driver_name, flight_number, garage_id, garage_name, terminal, level,
       zone, entry_time, paid_until, hourly_rate, daily_max, total_paid_eur, booking_type, receipts, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of legacy.parkingTickets || []) {
    insertParking.run(
      t.id, t.ticketCode, t.plateNumber, t.driverName, t.flightNumber, t.garageId, t.garageName,
      t.terminal, t.level, t.zone, t.entryTime, t.paidUntil, Number(t.hourlyRate || 5),
      Number(t.dailyMax || 39), Number(t.totalPaidEur || 0), t.bookingType,
      JSON.stringify(t.receipts || []), t.updatedAt || new Date().toISOString()
    );
  }

  const insertSos = db.prepare('INSERT OR IGNORE INTO sos_logs (id, payload, status, created_at) VALUES (?, ?, ?, ?)');
  for (const s of legacy.sosLogs || []) {
    const { id, status, createdAt, ...rest } = s;
    insertSos.run(id, JSON.stringify(rest), status, createdAt || new Date().toISOString());
  }
}

function seedDemoData() {
  const demoUserId = 'usr_demo_fra';
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users
      (id, email, name, password_hash, passport_group, preferred_terminal, home_location, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    demoUserId,
    'test.flyer@frankfurt-airport.com',
    'Elena Weber',
    hashPassword('FRA2026!Test'),
    'EU_EEA',
    '1',
    JSON.stringify(DEFAULT_HOME_LOCATION),
    now
  );

  const demoFlights = [
    {
      id: 'flt_demo_1', flightNumber: 'LH 1222', airline: 'Lufthansa', direction: 'dep',
      origin: 'Frankfurt (FRA)', destination: 'Geneva (GVA)', terminal: '1', concourse: 'A', gate: 'A66',
      checkInZone: 'Check-in Hall A · Counters 12–13', baggageBelt: 'Fast Bag Drop A2', bagTag: '0220481920',
      ticketCode: 'FRA-LH1222-8841', seat: '14A', schengen: true, aircraft: 'Airbus A319 (D-AIBI)',
      scheduledTime: '2026-11-28T21:20+01:00', status: 'BOARDING', baggageStage: 'LOADED_AIRCRAFT',
      baggageLocationText: 'Loaded in Forward Cargo Hold · Stand A66 (D-AIBI)', delayMinutes: 0, isTestFlight: true
    },
    {
      id: 'flt_demo_2', flightNumber: 'EK 048', airline: 'Emirates', direction: 'dep',
      origin: 'Frankfurt (FRA)', destination: 'Dubai-International (DXB)', terminal: '3', concourse: 'J', gate: 'J6',
      checkInZone: 'Terminal 3 Check-in · Counters 33', baggageBelt: 'T3 Fast Bag Drop J', bagTag: '0176993410',
      ticketCode: 'EK-048-DXB99', seat: '22K', schengen: false, aircraft: 'Airbus A380-800 (A6-EEN)',
      scheduledTime: '2026-11-28T21:10+01:00', status: 'SECURITY_BORDER', baggageStage: 'SORTING_SYSTEM',
      baggageLocationText: 'Terminal 3 Automated Baggage Sorting Loop · Pier J Tunnel', delayMinutes: 10, isTestFlight: true
    },
    {
      id: 'flt_demo_3', flightNumber: 'AI 2027', airline: 'Air India', direction: 'arr',
      origin: 'Mumbai (BOM)', destination: 'Frankfurt (FRA)', terminal: '1', concourse: 'B', gate: 'B42',
      checkInZone: 'Arrival Hall B · Exit B1', baggageBelt: 'Belt 14', bagTag: '0098745120',
      ticketCode: 'AI-2027-BOM14', seat: '19C', schengen: false, aircraft: 'Boeing 787-8 (VT-ANZ)',
      scheduledTime: '2026-11-28T18:30+01:00', status: 'BAG_CLAIM_STARTED', baggageStage: 'ON_CAROUSEL',
      baggageLocationText: 'Arriving on Baggage Belt 14 · Terminal 1 Arrival Hall B, Level 1', delayMinutes: 0, isTestFlight: false
    }
  ];
  const insertFlight = db.prepare(`
    INSERT INTO saved_flights
      (id, user_id, flight_number, airline, direction, origin, destination, terminal, concourse, gate,
       check_in_zone, baggage_belt, bag_tag, ticket_code, seat, schengen, aircraft, scheduled_time, status,
       baggage_stage, baggage_location_text, delay_minutes, is_test_flight, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const f of demoFlights) {
    insertFlight.run(
      f.id, demoUserId, f.flightNumber, f.airline, f.direction, f.origin, f.destination, f.terminal,
      f.concourse, f.gate, f.checkInZone, f.baggageBelt, f.bagTag, f.ticketCode, f.seat,
      f.schengen ? 1 : 0, f.aircraft, f.scheduledTime, f.status, f.baggageStage, f.baggageLocationText,
      f.delayMinutes, f.isTestFlight ? 1 : 0, now
    );
  }

  for (const t of createInitialParkingTickets()) {
    db.prepare(`
      INSERT INTO parking_tickets
        (id, ticket_code, plate_number, driver_name, flight_number, garage_id, garage_name, terminal, level,
         zone, entry_time, paid_until, hourly_rate, daily_max, total_paid_eur, booking_type, receipts, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      t.id, t.ticketCode, t.plateNumber, t.driverName, t.flightNumber, t.garageId, t.garageName,
      t.terminal, t.level, t.zone, t.entryTime, t.paidUntil, t.hourlyRate, t.dailyMax, t.totalPaidEur,
      t.bookingType, JSON.stringify(t.receipts), t.updatedAt
    );
  }
}

function createInitialParkingTickets() {
  const now = Date.now();
  return [
    {
      id: 'prk_active_1',
      ticketCode: 'PK-FRA-2026-01',
      plateNumber: 'F-CF 2026',
      driverName: 'Elena Weber',
      flightNumber: 'LH 1222',
      garageId: 'P2_T1',
      garageName: 'Terminal 1 · Parking Garage P2 (Direct)',
      terminal: '1',
      level: '3',
      zone: 'Row C · Bay 142',
      entryTime: new Date(now - 2 * 3600_000).toISOString(),
      paidUntil: new Date(now + (3 * 3600_000 + 45 * 60_000)).toISOString(),
      hourlyRate: 5,
      dailyMax: 39,
      totalPaidEur: 24,
      bookingType: 'ACTIVE_STAY',
      receipts: [
        {
          id: 'rcpt_init_1',
          label: 'Initial Ticket Entry (6h block)',
          amountEur: 24,
          hoursAdded: 6,
          at: new Date(now - 2 * 3600_000).toISOString()
        }
      ],
      updatedAt: new Date(now).toISOString()
    },
    {
      id: 'prk_forward_1',
      ticketCode: 'PK-FRA-2026-02',
      plateNumber: 'F-CF 2026',
      driverName: 'Elena Weber',
      flightNumber: 'EK 048',
      garageId: 'P8_T3',
      garageName: 'Terminal 3 · Parking Garage P8 (New Terminal)',
      terminal: '3',
      level: '2',
      zone: 'Row B · Bay 088',
      entryTime: new Date(now + 24 * 3600_000).toISOString(),
      paidUntil: new Date(now + 96 * 3600_000).toISOString(),
      hourlyRate: 4.5,
      dailyMax: 34,
      totalPaidEur: 87,
      bookingType: 'FORWARD_BOOKING',
      receipts: [
        {
          id: 'rcpt_init_2',
          label: 'Advance Pre-Book (3 Days · 15% Forward Discount)',
          amountEur: 87,
          hoursAdded: 72,
          at: new Date(now - 1800_000).toISOString()
        }
      ],
      updatedAt: new Date(now).toISOString()
    }
  ];
}

function rowToUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.password_hash,
    passportGroup: row.passport_group,
    preferredTerminal: row.preferred_terminal,
    homeLocation: row.home_location ? JSON.parse(row.home_location) : DEFAULT_HOME_LOCATION,
    avatarUrl: row.avatar_url,
    phone: row.phone,
    loyaltyNumber: row.loyalty_number,
    seatPreference: row.seat_preference,
    accessibleRouting: Boolean(row.accessible_routing),
    notifyGateChanges: Boolean(row.notify_gate_changes),
    notifyBaggageBelts: Boolean(row.notify_baggage_belts),
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToFlight(row) {
  return {
    id: row.id,
    userId: row.user_id,
    flightNumber: row.flight_number,
    airline: row.airline,
    direction: row.direction,
    origin: row.origin,
    destination: row.destination,
    terminal: row.terminal,
    concourse: row.concourse,
    gate: row.gate,
    checkInZone: row.check_in_zone,
    baggageBelt: row.baggage_belt,
    bagTag: row.bag_tag,
    ticketCode: row.ticket_code,
    seat: row.seat,
    schengen: Boolean(row.schengen),
    aircraft: row.aircraft,
    scheduledTime: row.scheduled_time,
    status: row.status,
    baggageStage: row.baggage_stage,
    baggageLocationText: row.baggage_location_text,
    delayMinutes: row.delay_minutes,
    isTestFlight: Boolean(row.is_test_flight),
    updatedAt: row.updated_at
  };
}

function rowToParkingTicket(row) {
  return {
    id: row.id,
    ticketCode: row.ticket_code,
    plateNumber: row.plate_number,
    driverName: row.driver_name,
    flightNumber: row.flight_number,
    garageId: row.garage_id,
    garageName: row.garage_name,
    terminal: row.terminal,
    level: row.level,
    zone: row.zone,
    entryTime: row.entry_time,
    paidUntil: row.paid_until,
    hourlyRate: row.hourly_rate,
    dailyMax: row.daily_max,
    totalPaidEur: row.total_paid_eur,
    bookingType: row.booking_type,
    receipts: row.receipts ? JSON.parse(row.receipts) : [],
    updatedAt: row.updated_at
  };
}

export function registerUser({ email, password, name, passportGroup = 'EU_EEA', emailVerified = false }) {
  const d = open();
  const normEmail = String(email || '').trim().toLowerCase();
  if (!normEmail || !password || password.length < 4) {
    return { error: 'Valid email/username and password (min 4 chars) are required.' };
  }
  if (d.prepare('SELECT 1 FROM users WHERE email = ?').get(normEmail)) {
    return { error: 'An account with this email already exists.' };
  }
  const user = {
    id: 'usr_' + crypto.randomBytes(6).toString('hex'),
    email: normEmail,
    name: String(name || normEmail.split('@')[0]).trim(),
    passwordHash: hashPassword(password),
    passportGroup,
    preferredTerminal: '1',
    homeLocation: DEFAULT_HOME_LOCATION,
    emailVerified: Boolean(emailVerified),
    createdAt: new Date().toISOString()
  };
  d.prepare(`
    INSERT INTO users (id, email, name, password_hash, passport_group, preferred_terminal, home_location, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id, user.email, user.name, user.passwordHash, user.passportGroup, user.preferredTerminal,
    JSON.stringify(user.homeLocation), user.emailVerified ? 1 : 0, user.createdAt
  );
  const token = crypto.randomBytes(24).toString('hex');
  d.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, user.id, Date.now());
  return { token, user: sanitizeUser(user) };
}

export function createPendingRegistration({ email, password, name, passportGroup = 'EU_EEA' }) {
  const d = open();
  const normEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
    return { error: 'Please enter a valid email address to receive the confirmation code.' };
  }
  if (!password || password.length < 4) {
    return { error: 'Password must be at least 4 characters long.' };
  }
  if (d.prepare('SELECT 1 FROM users WHERE email = ?').get(normEmail)) {
    return { error: 'An account with this email already exists. Please sign in instead.' };
  }

  const existing = d.prepare('SELECT * FROM pending_registrations WHERE email = ?').get(normEmail);
  const now = Date.now();
  if (existing && existing.last_sent_at && now - existing.last_sent_at < 25_000) {
    const waitSec = Math.ceil((25_000 - (now - existing.last_sent_at)) / 1000);
    return { error: `Please wait ${waitSec}s before requesting a new confirmation code.` };
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const cleanName = String(name || normEmail.split('@')[0]).trim();
  const passwordHash = hashPassword(password);
  const expiresAt = now + 10 * 60 * 1000;
  d.prepare(`
    INSERT INTO pending_registrations (email, name, password_hash, passport_group, code, attempts, last_sent_at, expires_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name, password_hash = excluded.password_hash, passport_group = excluded.passport_group,
      code = excluded.code, attempts = 0, last_sent_at = excluded.last_sent_at, expires_at = excluded.expires_at
  `).run(normEmail, cleanName, passwordHash, passportGroup, code, now, expiresAt);

  return { ok: true, email: normEmail, name: cleanName, code };
}

export function clearPendingRegistration(email) {
  const d = open();
  const normEmail = String(email || '').trim().toLowerCase();
  d.prepare('DELETE FROM pending_registrations WHERE email = ?').run(normEmail);
}

export function verifyPendingRegistration({ email, code }) {
  const d = open();
  const normEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').replace(/\s+/g, '').trim();
  const pending = d.prepare('SELECT * FROM pending_registrations WHERE email = ?').get(normEmail);

  if (!pending) {
    return { error: 'No pending verification found for this email. Please request a new code.' };
  }
  if (Date.now() > pending.expires_at) {
    d.prepare('DELETE FROM pending_registrations WHERE email = ?').run(normEmail);
    return { error: 'Confirmation code expired. Please request a fresh code.' };
  }
  if (!cleanCode || cleanCode.length !== 6) {
    return { error: 'Please enter the 6-digit code sent to your email.' };
  }
  if (pending.code !== cleanCode) {
    const attempts = (pending.attempts || 0) + 1;
    if (attempts >= 5) {
      d.prepare('DELETE FROM pending_registrations WHERE email = ?').run(normEmail);
      return { error: 'Too many invalid attempts. Please register again to get a new code.' };
    }
    d.prepare('UPDATE pending_registrations SET attempts = ? WHERE email = ?').run(attempts, normEmail);
    return { error: `Incorrect confirmation code (${5 - attempts} attempts left).` };
  }

  if (d.prepare('SELECT 1 FROM users WHERE email = ?').get(normEmail)) {
    d.prepare('DELETE FROM pending_registrations WHERE email = ?').run(normEmail);
    return { error: 'An account with this email already exists.' };
  }

  const user = {
    id: 'usr_' + crypto.randomBytes(6).toString('hex'),
    email: normEmail,
    name: pending.name,
    passwordHash: pending.password_hash,
    passportGroup: pending.passport_group,
    preferredTerminal: '1',
    homeLocation: DEFAULT_HOME_LOCATION,
    emailVerified: true,
    createdAt: new Date().toISOString()
  };
  d.prepare(`
    INSERT INTO users (id, email, name, password_hash, passport_group, preferred_terminal, home_location, email_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    user.id, user.email, user.name, user.passwordHash, user.passportGroup, user.preferredTerminal,
    JSON.stringify(user.homeLocation), user.createdAt
  );
  d.prepare('DELETE FROM pending_registrations WHERE email = ?').run(normEmail);
  const token = crypto.randomBytes(24).toString('hex');
  d.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, user.id, Date.now());
  return { token, user: sanitizeUser(user) };
}

export function loginUser({ email, password }) {
  const d = open();
  const normEmail = String(email || '').trim().toLowerCase();
  const row = d.prepare('SELECT * FROM users WHERE email = ?').get(normEmail);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return { error: 'Invalid email or password.' };
  }
  const token = crypto.randomBytes(24).toString('hex');
  d.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, row.id, Date.now());
  return { token, user: sanitizeUser(rowToUser(row)) };
}

export function getUserByToken(token) {
  if (!token) return null;
  const d = open();
  const sess = d.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!sess) return null;
  const row = d.prepare('SELECT * FROM users WHERE id = ?').get(sess.user_id);
  return row ? sanitizeUser(rowToUser(row)) : null;
}

export function logoutToken(token) {
  if (!token) return;
  open().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function updateUserProfile(userId, updates) {
  const d = open();
  const row = d.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  const user = rowToUser(row);

  if (updates.name !== undefined) {
    const cleanName = String(updates.name).trim();
    if (cleanName) user.name = cleanName.slice(0, 80);
  }
  if (updates.avatarUrl !== undefined) {
    const raw = updates.avatarUrl;
    if (raw === null || raw === '') {
      user.avatarUrl = null;
    } else if (
      typeof raw === 'string' &&
      raw.length <= 450000 &&
      (raw.startsWith('data:image/') || raw.startsWith('preset:') || raw.startsWith('/assets/avatar-'))
    ) {
      user.avatarUrl = raw;
    }
  }
  if (updates.passportGroup !== undefined) user.passportGroup = String(updates.passportGroup);
  if (updates.preferredTerminal !== undefined) user.preferredTerminal = String(updates.preferredTerminal);
  if (updates.homeLocation !== undefined) user.homeLocation = updates.homeLocation;
  if (updates.phone !== undefined) user.phone = String(updates.phone).trim().slice(0, 40);
  if (updates.loyaltyNumber !== undefined) user.loyaltyNumber = String(updates.loyaltyNumber).trim().slice(0, 40);
  if (updates.seatPreference !== undefined) user.seatPreference = String(updates.seatPreference);
  if (updates.accessibleRouting !== undefined) user.accessibleRouting = Boolean(updates.accessibleRouting);
  if (updates.notifyGateChanges !== undefined) user.notifyGateChanges = Boolean(updates.notifyGateChanges);
  if (updates.notifyBaggageBelts !== undefined) user.notifyBaggageBelts = Boolean(updates.notifyBaggageBelts);
  user.updatedAt = new Date().toISOString();

  d.prepare(`
    UPDATE users SET
      name = ?, avatar_url = ?, passport_group = ?, preferred_terminal = ?, home_location = ?,
      phone = ?, loyalty_number = ?, seat_preference = ?, accessible_routing = ?,
      notify_gate_changes = ?, notify_baggage_belts = ?, updated_at = ?
    WHERE id = ?
  `).run(
    user.name, user.avatarUrl || null, user.passportGroup, user.preferredTerminal,
    JSON.stringify(user.homeLocation), user.phone || '', user.loyaltyNumber || '', user.seatPreference,
    user.accessibleRouting ? 1 : 0, user.notifyGateChanges ? 1 : 0, user.notifyBaggageBelts ? 1 : 0,
    user.updatedAt, userId
  );
  return sanitizeUser(user);
}

export function changeUserPassword(userId, { currentPassword, newPassword }) {
  const d = open();
  const row = d.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return { error: 'User not found.' };
  if (!currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
    return { error: 'Current password is incorrect.' };
  }
  if (!newPassword || String(newPassword).length < 4) {
    return { error: 'New password must be at least 4 characters long.' };
  }
  d.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(String(newPassword)), new Date().toISOString(), userId
  );
  return { ok: true };
}

export function getFlightsForUser(userId) {
  const d = open();
  return d.prepare('SELECT * FROM saved_flights WHERE user_id = ? ORDER BY updated_at DESC').all(userId).map(rowToFlight);
}

export function addOrUpdateFlightForUser(userId, flightData) {
  const d = open();
  const existing = flightData.id
    ? d.prepare('SELECT id FROM saved_flights WHERE id = ? AND user_id = ?').get(flightData.id, userId)
    : null;

  const flight = {
    id: existing ? existing.id : 'flt_' + crypto.randomBytes(5).toString('hex'),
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

  if (existing) {
    d.prepare(`
      UPDATE saved_flights SET
        flight_number = ?, airline = ?, direction = ?, origin = ?, destination = ?, terminal = ?, concourse = ?,
        gate = ?, check_in_zone = ?, baggage_belt = ?, bag_tag = ?, ticket_code = ?, seat = ?, schengen = ?,
        aircraft = ?, scheduled_time = ?, status = ?, baggage_stage = ?, baggage_location_text = ?,
        delay_minutes = ?, is_test_flight = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      flight.flightNumber, flight.airline, flight.direction, flight.origin, flight.destination, flight.terminal,
      flight.concourse, flight.gate, flight.checkInZone, flight.baggageBelt, flight.bagTag, flight.ticketCode,
      flight.seat, flight.schengen ? 1 : 0, flight.aircraft, flight.scheduledTime, flight.status,
      flight.baggageStage, flight.baggageLocationText, flight.delayMinutes, flight.isTestFlight ? 1 : 0,
      flight.updatedAt, flight.id, userId
    );
  } else {
    d.prepare(`
      INSERT INTO saved_flights
        (id, user_id, flight_number, airline, direction, origin, destination, terminal, concourse, gate,
         check_in_zone, baggage_belt, bag_tag, ticket_code, seat, schengen, aircraft, scheduled_time, status,
         baggage_stage, baggage_location_text, delay_minutes, is_test_flight, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      flight.id, userId, flight.flightNumber, flight.airline, flight.direction, flight.origin, flight.destination,
      flight.terminal, flight.concourse, flight.gate, flight.checkInZone, flight.baggageBelt, flight.bagTag,
      flight.ticketCode, flight.seat, flight.schengen ? 1 : 0, flight.aircraft, flight.scheduledTime, flight.status,
      flight.baggageStage, flight.baggageLocationText, flight.delayMinutes, flight.isTestFlight ? 1 : 0, flight.updatedAt
    );
  }
  return { ...flight, userId };
}

export function deleteFlightForUser(userId, flightId) {
  const d = open();
  const res = d.prepare('DELETE FROM saved_flights WHERE id = ? AND user_id = ?').run(flightId, userId);
  return res.changes > 0;
}

export function findLuggageByQuery(queryStr) {
  const d = open();
  const q = String(queryStr || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!q) return null;
  const rows = d.prepare('SELECT * FROM saved_flights').all();
  const match = rows.find(r => {
    const fn = String(r.flight_number || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const tc = String(r.ticket_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const bt = String(r.bag_tag || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return fn === q || tc === q || bt === q || tc.includes(q) || bt.includes(q);
  });
  return match ? rowToFlight(match) : null;
}

export function logSosDispatch(payload) {
  const d = open();
  const entry = {
    id: 'SOS-FRA-' + Math.floor(1000 + Math.random() * 9000),
    ...payload,
    status: 'DISPATCHED',
    createdAt: new Date().toISOString()
  };
  const { id, status, createdAt, ...rest } = entry;
  d.prepare('INSERT INTO sos_logs (id, payload, status, created_at) VALUES (?, ?, ?, ?)').run(
    id, JSON.stringify(rest), status, createdAt
  );
  d.prepare(`
    DELETE FROM sos_logs WHERE id NOT IN (SELECT id FROM sos_logs ORDER BY created_at DESC LIMIT 50)
  `).run();
  return entry;
}

export function getSosLogs() {
  const d = open();
  return d.prepare('SELECT * FROM sos_logs ORDER BY created_at DESC').all().map(r => ({
    id: r.id,
    status: r.status,
    createdAt: r.created_at,
    ...JSON.parse(r.payload || '{}')
  }));
}

export function getParkingTickets() {
  const d = open();
  return d.prepare('SELECT * FROM parking_tickets ORDER BY updated_at DESC').all().map(rowToParkingTicket);
}

export function findParkingTicket(query) {
  const tickets = getParkingTickets();
  const q = String(query || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!q) return tickets[0] || null;
  return (
    tickets.find(t => {
      const code = String(t.ticketCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const plate = String(t.plateNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const flt = String(t.flightNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return code === q || plate === q || flt === q || code.includes(q) || plate.includes(q);
    }) || null
  );
}

export function calculateParkingFee(hours, hourlyRate = 5, dailyMax = 39, isForward = false) {
  const h = Math.max(1, Number(hours) || 1);
  const fullDays = Math.floor(h / 24);
  const remHours = h % 24;
  const raw = fullDays * dailyMax + Math.min(dailyMax, Math.ceil(remHours) * hourlyRate);
  return isForward ? Math.max(5, Math.round(raw * 0.85)) : Math.max(5, Math.round(raw));
}

export function extendParkingTicket({ ticketCode, id, hours }) {
  const d = open();
  const addHours = Math.max(1, Math.min(720, Number(hours) || 1));
  const row = id
    ? d.prepare('SELECT * FROM parking_tickets WHERE id = ?').get(id)
    : d.prepare('SELECT * FROM parking_tickets WHERE UPPER(ticket_code) = ?').get(String(ticketCode || '').trim().toUpperCase());
  if (!row) return { error: 'Parking ticket not found.' };

  const ticket = rowToParkingTicket(row);
  const baseMs = Math.max(Date.now(), new Date(ticket.paidUntil).getTime());
  const nextUntil = new Date(baseMs + addHours * 3600_000).toISOString();
  const addedEur = calculateParkingFee(addHours, ticket.hourlyRate || 5, ticket.dailyMax || 39, false);

  ticket.paidUntil = nextUntil;
  ticket.totalPaidEur = Number(ticket.totalPaidEur || 0) + addedEur;
  ticket.updatedAt = new Date().toISOString();
  ticket.receipts = [
    {
      id: 'rcpt_' + crypto.randomBytes(4).toString('hex'),
      label: `Time Extension (+${addHours >= 24 && addHours % 24 === 0 ? `${addHours / 24}d` : `${addHours}h`})`,
      amountEur: addedEur,
      hoursAdded: addHours,
      at: new Date().toISOString()
    },
    ...(ticket.receipts || [])
  ];

  d.prepare('UPDATE parking_tickets SET paid_until = ?, total_paid_eur = ?, updated_at = ?, receipts = ? WHERE id = ?').run(
    ticket.paidUntil, ticket.totalPaidEur, ticket.updatedAt, JSON.stringify(ticket.receipts), ticket.id
  );
  return { ok: true, ticket, addedEur };
}

export function bookForwardParkingTicket({
  garageId,
  garageName,
  terminal = '1',
  hourlyRate = 5,
  dailyMax = 39,
  plateNumber,
  driverName = 'Passenger',
  flightNumber = '',
  entryTime,
  exitTime
}) {
  const d = open();
  const plate = String(plateNumber || '').trim().toUpperCase();
  if (!plate || plate.length < 3) {
    return { error: 'Please enter a valid vehicle license plate.' };
  }
  const entryMs = new Date(entryTime || Date.now() + 3600_000).getTime();
  const exitMs = new Date(exitTime || entryMs + 24 * 3600_000).getTime();
  if (!Number.isFinite(entryMs) || !Number.isFinite(exitMs) || exitMs <= entryMs) {
    return { error: 'Exit time must be after entry time.' };
  }

  const totalHours = Math.max(1, Math.ceil((exitMs - entryMs) / 3600_000));
  const priceEur = calculateParkingFee(totalHours, hourlyRate, dailyMax, true);
  const code = `PK-FRA-${Math.floor(1000 + Math.random() * 8999)}`;
  const levelNum = terminal === '3' ? String(1 + Math.floor(Math.random() * 4)) : String(1 + Math.floor(Math.random() * 5));
  const rowChar = ['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)];
  const bayNum = String(10 + Math.floor(Math.random() * 180)).padStart(3, '0');

  const ticket = {
    id: 'prk_' + crypto.randomBytes(5).toString('hex'),
    ticketCode: code,
    plateNumber: plate,
    driverName: String(driverName || 'Passenger').trim(),
    flightNumber: String(flightNumber || '').trim().toUpperCase(),
    garageId: garageId || 'P2_T1',
    garageName: garageName || `Terminal ${terminal} · Parking Structure`,
    terminal: String(terminal || '1'),
    level: levelNum,
    zone: `Row ${rowChar} · Bay ${bayNum}`,
    entryTime: new Date(entryMs).toISOString(),
    paidUntil: new Date(exitMs).toISOString(),
    hourlyRate: Number(hourlyRate),
    dailyMax: Number(dailyMax),
    totalPaidEur: priceEur,
    bookingType: entryMs <= Date.now() + 15 * 60_000 ? 'ACTIVE_STAY' : 'FORWARD_BOOKING',
    receipts: [
      {
        id: 'rcpt_' + crypto.randomBytes(4).toString('hex'),
        label: `Forward Pre-Book (${totalHours}h · 15% Online Savings)`,
        amountEur: priceEur,
        hoursAdded: totalHours,
        at: new Date().toISOString()
      }
    ],
    updatedAt: new Date().toISOString()
  };

  d.prepare(`
    INSERT INTO parking_tickets
      (id, ticket_code, plate_number, driver_name, flight_number, garage_id, garage_name, terminal, level,
       zone, entry_time, paid_until, hourly_rate, daily_max, total_paid_eur, booking_type, receipts, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    ticket.id, ticket.ticketCode, ticket.plateNumber, ticket.driverName, ticket.flightNumber, ticket.garageId,
    ticket.garageName, ticket.terminal, ticket.level, ticket.zone, ticket.entryTime, ticket.paidUntil,
    ticket.hourlyRate, ticket.dailyMax, ticket.totalPaidEur, ticket.bookingType, JSON.stringify(ticket.receipts),
    ticket.updatedAt
  );
  return { ok: true, ticket };
}

function sanitizeUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl || null,
    passportGroup: u.passportGroup || 'EU_EEA',
    preferredTerminal: u.preferredTerminal || '1',
    homeLocation: u.homeLocation || DEFAULT_HOME_LOCATION,
    phone: u.phone || '',
    loyaltyNumber: u.loyaltyNumber || '',
    seatPreference: u.seatPreference || 'Window',
    accessibleRouting: Boolean(u.accessibleRouting),
    notifyGateChanges: u.notifyGateChanges !== undefined ? Boolean(u.notifyGateChanges) : true,
    notifyBaggageBelts: u.notifyBaggageBelts !== undefined ? Boolean(u.notifyBaggageBelts) : true,
    emailVerified: Boolean(u.emailVerified),
    createdAt: u.createdAt
  };
}
