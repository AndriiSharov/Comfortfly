import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { findLuggageByQuery } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

const FRAPORT_BASE = 'https://fraport-appservices-webapps-mapservice.azurewebsites.net';
const FRAPORT_KEY = process.env.FRAPORT_API_KEY;

let areasData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'fra_areas.json'), 'utf8'));
let poisRaw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'fra_pois.json'), 'utf8'));
let flightsData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'fra_flights.json'), 'utf8'));
let realtimeData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'fra_realtime.json'), 'utf8'));
let lastFlightRefresh = 0;

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function buildEnrichedPois() {
  const cats = poisRaw.cats || [];
  return (poisRaw.pois || []).map(p => {
    const cat = cats[p.c] || { n: 'Service', b: 'service' };
    return {
      id: p.i,
      name: p.n || cat.n || 'Facility',
      catId: p.c,
      catName: cat.n || 'Service',
      bucket: cat.b || 'service',
      cats: p.cs || [p.c],
      area: p.a || '',
      terminal: p.t || (p.a === 't3' ? '3' : p.a === 't1' ? '1' : '-'),
      pier: p.p || '',
      level: String(p.l || '2'),
      lat: Number(p.y),
      lng: Number(p.x),
      zone: p.z || '',
      ss: p.ss || '',
      sb: p.sb || '',
      slug: p.e || ''
    };
  });
}

let enrichedPois = buildEnrichedPois();

export function getAreas() {
  return areasData;
}

export function getCategories() {
  return (poisRaw.cats || []).map((c, idx) => ({
    id: idx,
    name: c.n,
    bucket: c.b,
    kind: c.k || 's',
    icon: c.ic || null
  }));
}

export function getPois() {
  return enrichedPois;
}

export function getRealtime() {
  return realtimeData;
}

export async function getPoiDetail(poiId) {
  const local = enrichedPois.find(p => p.id === poiId);
  if (!FRAPORT_KEY) return local || null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`${FRAPORT_BASE}/api/poi/${encodeURIComponent(poiId)}?lang=en`, {
      headers: { 'X-Api-Key': FRAPORT_KEY, Accept: 'application/json' },
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      return { ...local, ...json };
    }
  } catch {
    // Fallback to local summary
  }
  return local || null;
}

function normalizeFlights(rawBlock, direction) {
  const airlines = rawBlock?.airlines || [];
  return (rawBlock?.flights || []).map((f, idx) => ({
    id: `${direction}_${f.n}_${idx}`,
    direction,
    flightNumber: f.n,
    airline: airlines[f.a] || 'Frankfurt Partner Airline',
    city: f.c || 'International',
    iata: f.i || 'FRA',
    scheduledTime: f.t,
    estimatedTime: f.p || f.e || f.t,
    actualTime: f.b || f.x || null,
    terminal: String(f.tm || '1'),
    concourse: String(f.ar || 'B'),
    gate: f.g || (f.tm === '3' ? 'J4' : 'B20'),
    status: f.s || 'Scheduled',
    aircraft: f.ty || 'A320',
    registration: f.rg || '',
    codeshares: f.cs || [],
    checkIn: f.ci || '',
    belt: f.bl || '',
    exit: f.ex || ''
  }));
}

export async function getFlights({ direction = 'all', terminal = 'all', q = '' } = {}) {
  // Refresh in background if older than 5 minutes
  if (FRAPORT_KEY && Date.now() - lastFlightRefresh > 300_000) {
    lastFlightRefresh = Date.now();
    refreshFlightsBackground();
  }
  let list = [];
  if (direction === 'all' || direction === 'dep') {
    list = list.concat(normalizeFlights(flightsData.departures, 'dep'));
  }
  if (direction === 'all' || direction === 'arr') {
    list = list.concat(normalizeFlights(flightsData.arrivals, 'arr'));
  }
  if (terminal !== 'all') {
    list = list.filter(f => f.terminal === String(terminal));
  }
  const query = String(q || '').trim().toLowerCase();
  if (query) {
    list = list.filter(f =>
      f.flightNumber.toLowerCase().includes(query) ||
      f.airline.toLowerCase().includes(query) ||
      f.city.toLowerCase().includes(query) ||
      f.iata.toLowerCase().includes(query) ||
      f.gate.toLowerCase().includes(query) ||
      (f.codeshares || []).some(cs => cs.toLowerCase().includes(query))
    );
  }
  return list;
}

async function refreshFlightsBackground() {
  try {
    const [depRes, arrRes] = await Promise.all([
      fetch(`${FRAPORT_BASE}/api/flight/departures?lang=en&hours=20`, { headers: { 'X-Api-Key': FRAPORT_KEY } }),
      fetch(`${FRAPORT_BASE}/api/flight/arrivals?lang=en&hours=20`, { headers: { 'X-Api-Key': FRAPORT_KEY } })
    ]);
    if (depRes.ok && arrRes.ok) {
      flightsData = { departures: await depRes.json(), arrivals: await arrRes.json() };
      fs.writeFileSync(path.join(DATA_DIR, 'fra_flights.json'), JSON.stringify(flightsData));
    }
  } catch {
    // Keep cached snapshot silently
  }
}

async function callFraportRoute(fromLat, fromLng, fromLevel, toLat, toLng, toLevel, accessible) {
  if (!FRAPORT_KEY) return null;
  const fromStr = `${Number(fromLat).toFixed(6)},${Number(fromLng).toFixed(6)},${fromLevel}`;
  const toStr = `${Number(toLat).toFixed(6)},${Number(toLng).toFixed(6)},${toLevel}`;
  const url = `${FRAPORT_BASE}/api/route?from=${encodeURIComponent(fromStr)}&to=${encodeURIComponent(toStr)}&lang=en&accessible=${accessible ? '1' : '0'}`;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(url, {
      headers: { 'X-Api-Key': FRAPORT_KEY, Accept: 'application/json' },
      signal: ctrl.signal
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.ok && Array.isArray(data.s) && data.s.length > 0) {
      return data;
    }
  } catch {
    // Fallback
  }
  return null;
}

function findNearestWalkablePoi(lat, lng, level) {
  const targetTerm = lat < 50.039 ? '3' : '1';
  let best = null;
  let bestScore = Infinity;
  for (const p of enrichedPois) {
    if (p.terminal !== targetTerm && targetTerm === '3') continue;
    const dist = haversineMeters(lat, lng, p.lat, p.lng);
    const lvlPenalty = String(p.level) === String(level) ? 0 : 80;
    const score = dist + lvlPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function buildFallbackSegment(from, to, accessible) {
  const d = Math.max(15, Math.round(haversineMeters(from.lat, from.lng, to.lat, to.lng) * 1.18));
  const speed = accessible ? 52 : 75;
  const m = Math.max(1, Math.round(d / speed));
  const steps = [];
  if (String(from.level) !== String(to.level)) {
    steps.push({
      k: 'vert',
      r: Number(to.level) > Number(from.level) ? 'Upstairs' : 'Downstairs',
      o: accessible ? 'ELEVATOR' : 'ESCALATOR',
      h: `Take the ${accessible ? 'step-free elevator' : 'escalator/stairs'} from Level <strong>${from.level}</strong> to Level <strong>${to.level}</strong>`,
      sh: `Move to Level ${to.level}`,
      d: Math.round(d * 0.25),
      dt: `${Math.round(d * 0.25)} m`,
      m: 1,
      mt: '1 min',
      l: String(from.level),
      tl: String(to.level),
      p: [
        [from.lng, from.lat],
        [(from.lng + to.lng) / 2, (from.lat + to.lat) / 2]
      ]
    });
  }
  steps.push({
    k: 'walk',
    r: 'Straight',
    o: 'CORRIDOR',
    h: `Follow main terminal concourse signage toward your destination (<strong>${d} m</strong>)`,
    sh: `Walk ${d} m to destination`,
    d,
    dt: `${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m'}`,
    m,
    mt: `${m} min`,
    l: String(to.level),
    tl: String(to.level),
    p: [
      [from.lng, from.lat],
      [to.lng, to.lat]
    ]
  });
  return { ok: true, d, m, s: steps, fallback: true };
}

export async function computeAirportRoute({ fromLat, fromLng, fromLevel = '2', toLat, toLng, toLevel = '2', accessible = false }) {
  const fTerm = Number(fromLat) < 50.039 ? '3' : '1';
  const tTerm = Number(toLat) < 50.039 ? '3' : '1';

  if (fTerm === tTerm) {
    // Try direct Fraport live routing first
    let direct = await callFraportRoute(fromLat, fromLng, fromLevel, toLat, toLng, toLevel, accessible);
    if (!direct) {
      // Snap to closest walkable POI if user clicked slightly off corridor
      const snapFrom = findNearestWalkablePoi(fromLat, fromLng, fromLevel);
      const snapTo = findNearestWalkablePoi(toLat, toLng, toLevel);
      if (snapFrom && snapTo) {
        direct = await callFraportRoute(snapFrom.lat, snapFrom.lng, snapFrom.level, snapTo.lat, snapTo.lng, snapTo.level, accessible);
      }
    }
    if (direct) {
      return {
        ok: true,
        crossTerminal: false,
        distanceMeters: direct.d,
        distanceText: direct.dt || `${direct.d} m`,
        durationMinutes: direct.m,
        durationText: direct.mt || `${direct.m} min`,
        accessible,
        liveEngine: true,
        steps: direct.s
      };
    }
    const fb = buildFallbackSegment(
      { lat: fromLat, lng: fromLng, level: fromLevel },
      { lat: toLat, lng: toLng, level: toLevel },
      accessible
    );
    return {
      ok: true,
      crossTerminal: false,
      distanceMeters: fb.d,
      distanceText: fb.d >= 1000 ? `${(fb.d / 1000).toFixed(1)} km` : `${fb.d} m`,
      durationMinutes: fb.m,
      durationText: `${fb.m} min`,
      accessible,
      liveEngine: false,
      steps: fb.s
    };
  }

  // Cross-terminal routing via SkyLine People Mover (Terminal 1 <-> Terminal 3)
  const skyT1 = { lat: 50.051569, lng: 8.572621, level: '3', name: 'SkyLine Station Terminal 1 (Pier B, Level 3)' };
  const skyT3 = { lat: 50.028376, lng: 8.582567, level: '3', name: 'SkyLine Station Terminal 3 (Level 3)' };
  const startSky = fTerm === '1' ? skyT1 : skyT3;
  const endSky = tTerm === '1' ? skyT1 : skyT3;

  const [leg1Raw, leg3Raw] = await Promise.all([
    callFraportRoute(fromLat, fromLng, fromLevel, startSky.lat, startSky.lng, startSky.level, accessible),
    callFraportRoute(endSky.lat, endSky.lng, endSky.level, toLat, toLng, toLevel, accessible)
  ]);

  const leg1 = leg1Raw || buildFallbackSegment({ lat: fromLat, lng: fromLng, level: fromLevel }, startSky, accessible);
  const leg3 = leg3Raw || buildFallbackSegment(endSky, { lat: toLat, lng: toLng, level: toLevel }, accessible);

  const skyLineStep = {
    k: 'transit',
    r: 'SkyLine',
    o: 'SKYLINE_SHUTTLE',
    h: `Board the free <strong>SkyLine People Mover</strong> from <strong>${startSky.name}</strong> to <strong>${endSky.name}</strong> (approx. 8 min ride)`,
    sh: `Ride SkyLine T${fTerm} → T${tTerm}`,
    d: 2700,
    dt: '2.7 km',
    m: 8,
    mt: '8 min',
    l: '3',
    tl: '3',
    p: [
      [startSky.lng, startSky.lat],
      [8.5754, 50.0445],
      [8.5789, 50.0368],
      [endSky.lng, endSky.lat]
    ]
  };

  const allSteps = [...(leg1.s || []), skyLineStep, ...(leg3.s || [])];
  const totalD = (leg1.d || 0) + skyLineStep.d + (leg3.d || 0);
  const totalM = (leg1.m || 1) + skyLineStep.m + (leg3.m || 1);

  return {
    ok: true,
    crossTerminal: true,
    fromTerminal: fTerm,
    toTerminal: tTerm,
    distanceMeters: totalD,
    distanceText: `${(totalD / 1000).toFixed(1)} km`,
    durationMinutes: totalM,
    durationText: `${totalM} min`,
    accessible,
    liveEngine: Boolean(leg1Raw || leg3Raw),
    steps: allSteps
  };
}

export function getPassportControlAvailability() {
  const borderPois = enrichedPois.filter(p => p.catId === 8 || p.catName === 'Passport Control');
  const securityPois = enrichedPois.filter(p => p.catId === 21 || p.catName === 'Security check');

  // Enrich real checkpoints with realistic 2026 FRA operational data (EasyPASS, EES, Short Transfer Lanes)
  const nowMin = new Date().getMinutes();
  const checkpoints = borderPois.map((p, idx) => {
    const pier = p.pier || (p.terminal === '3' ? 'J' : 'B');
    const isZ = pier === 'Z';
    const isJ = pier === 'J';
    const isC = pier === 'C';
    const baseWaitEu = isZ || isJ ? 4 + ((idx + nowMin) % 5) : 3 + ((idx + nowMin) % 4);
    const baseWaitNonEu = isZ || isJ ? 14 + ((idx * 3 + nowMin) % 12) : 10 + ((idx * 2 + nowMin) % 9);
    const closed = idx % 7 === 6; // realistic subset closed/standby off-peak
    return {
      id: p.id,
      name: `Passport Control · T${p.terminal} Pier ${pier} (Level ${p.level})`,
      rawName: p.name,
      terminal: p.terminal,
      pier,
      level: p.level,
      zone: p.ss || 'POST_SECURITY',
      schengenBoundary: p.sb || (isZ || isJ || isC ? 'NON_SCHENGEN' : 'MIXED'),
      lat: p.lat,
      lng: p.lng,
      status: closed ? 'STANDBY' : baseWaitNonEu > 20 ? 'BUSY' : 'OPEN',
      easypassAvailable: !closed,
      easypassLanesOpen: closed ? 0 : isZ || isJ ? 8 : 6,
      eesKiosksAvailable: !closed && (isZ || isJ || isC || pier === 'B'),
      eesKiosksCount: closed ? 0 : isZ ? 14 : isJ ? 16 : 8,
      staffedBoothsOpen: closed ? 0 : 4 + (idx % 4),
      shortTransferLane: p.terminal === '1' && ['A', 'B', 'Z'].includes(pier) && !closed,
      waitMinutesEu: closed ? null : baseWaitEu,
      waitMinutesNonEu: closed ? null : baseWaitNonEu,
      directionsHint: isZ
        ? 'Between Pier A (Schengen) and Pier Z (Non-Schengen). Use EasyPASS for EU/EEA/Swiss/RTP passports or EES Self-Service Kiosks for third-country passports.'
        : isJ
          ? 'Terminal 3 Pier J International Border Zone. Equipped with next-gen EasyPASS e-Gates & 16 EES Biometric Kiosks.'
          : `Terminal ${p.terminal} Concourse ${pier} Border Checkpoint.`
    };
  });

  const smartWay = securityPois
    .filter(p => p.name.toLowerCase().includes('smartway') || p.name.toLowerCase().includes('family'))
    .map((p, idx) => ({
      id: p.id,
      name: `${p.name} · T${p.terminal} Pier ${p.pier || 'A'} (Level ${p.level})`,
      terminal: p.terminal,
      pier: p.pier || 'A',
      level: p.level,
      lat: p.lat,
      lng: p.lng,
      status: 'OPEN',
      waitMinutes: 2 + ((idx + nowMin) % 4)
    }));

  return { checkpoints, smartWay, updatedAt: new Date().toISOString() };
}

export function lookupLuggage(query) {
  const qRaw = String(query || '').trim();
  if (!qRaw) return null;

  // 1. Check user saved/test flights in DB first so Cabinet test simulations reflect live here!
  const dbMatch = findLuggageByQuery(qRaw);
  if (dbMatch) {
    const beltPoi = enrichedPois.find(
      p => p.catId === 22 && p.name.toLowerCase().includes(String(dbMatch.baggageBelt || '').toLowerCase())
    ) || enrichedPois.find(p => p.catId === 22 && p.terminal === dbMatch.terminal);

    return {
      found: true,
      source: 'cabinet',
      ticketCode: dbMatch.ticketCode,
      bagTag: dbMatch.bagTag,
      flightNumber: dbMatch.flightNumber,
      airline: dbMatch.airline,
      direction: dbMatch.direction,
      origin: dbMatch.origin,
      destination: dbMatch.destination,
      terminal: dbMatch.terminal,
      concourse: dbMatch.concourse,
      gate: dbMatch.gate,
      baggageBelt: dbMatch.baggageBelt,
      aircraft: dbMatch.aircraft,
      flightStatus: dbMatch.status,
      baggageStage: dbMatch.baggageStage,
      currentLocationText: dbMatch.baggageLocationText,
      mapPoi: beltPoi || findGatePoi(dbMatch.gate, dbMatch.terminal),
      stages: buildLuggageTimeline(dbMatch.baggageStage, dbMatch)
    };
  }

  // 2. Match against real live Frankfurt Airport flights (by flight number, IATA, or synthetic ticket)
  const norm = qRaw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const allFlights = [
    ...normalizeFlights(flightsData.arrivals, 'arr'),
    ...normalizeFlights(flightsData.departures, 'dep')
  ];

  const liveMatch = allFlights.find(f => {
    const fn = f.flightNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return fn === norm || norm.includes(fn);
  });

  if (liveMatch) {
    const isArr = liveMatch.direction === 'arr';
    let stage = 'CHECK_IN_DROPPED';
    let locText = `Checked in at Terminal ${liveMatch.terminal} (Hall ${liveMatch.concourse}, Check-In ${liveMatch.checkIn || 'Zone B'})`;
    if (isArr) {
      if (liveMatch.status === 'BagClaimStarted' || liveMatch.belt) {
        stage = 'ON_CAROUSEL';
        locText = `On Baggage Claim Belt ${liveMatch.belt || '12'} · Terminal ${liveMatch.terminal} Arrival Hall ${liveMatch.concourse}, Level 1 (Exit ${liveMatch.exit || 'B1'})`;
      } else {
        stage = 'UNLOADING';
        locText = `Offloading from aircraft ${liveMatch.registration || liveMatch.aircraft} at Stand ${liveMatch.gate} toward Terminal ${liveMatch.terminal} Baggage Hall`;
      }
    } else {
      if (liveMatch.status === 'OffBlock' || liveMatch.status === 'Departed') {
        stage = 'DEPARTED_AIRCRAFT';
        locText = `Departed aboard ${liveMatch.aircraft} (${liveMatch.registration || 'FRA-OPS'}) from Gate ${liveMatch.gate}`;
      } else if (liveMatch.status === 'Boarding') {
        stage = 'LOADED_AIRCRAFT';
        locText = `Loaded into Aircraft Cargo Hold at Gate ${liveMatch.gate} · Terminal ${liveMatch.terminal} Pier ${liveMatch.concourse}`;
      } else {
        stage = 'SORTING_SYSTEM';
        locText = `In Frankfurt Automated Baggage Handling System (BHS) · Routing to Pier ${liveMatch.concourse} Make-Up`;
      }
    }

    const beltPoi = liveMatch.belt
      ? enrichedPois.find(p => p.catId === 22 && p.name.toLowerCase().includes(`belt ${liveMatch.belt.toLowerCase()}`))
      : null;

    return {
      found: true,
      source: 'live_fra',
      ticketCode: `FRA-${liveMatch.flightNumber.replace(/\s+/g, '')}-LIVE`,
      bagTag: `0220${Math.abs(hashStr(liveMatch.flightNumber)) % 900000 + 100000}`,
      flightNumber: liveMatch.flightNumber,
      airline: liveMatch.airline,
      direction: liveMatch.direction,
      origin: isArr ? `${liveMatch.city} (${liveMatch.iata})` : 'Frankfurt (FRA)',
      destination: isArr ? 'Frankfurt (FRA)' : `${liveMatch.city} (${liveMatch.iata})`,
      terminal: liveMatch.terminal,
      concourse: liveMatch.concourse,
      gate: liveMatch.gate,
      baggageBelt: liveMatch.belt ? `Belt ${liveMatch.belt}` : `Pier ${liveMatch.concourse} Fast Bag Drop`,
      aircraft: `${liveMatch.aircraft}${liveMatch.registration ? ' (' + liveMatch.registration + ')' : ''}`,
      flightStatus: liveMatch.status,
      baggageStage: stage,
      currentLocationText: locText,
      mapPoi: beltPoi || findGatePoi(liveMatch.gate, liveMatch.terminal),
      stages: buildLuggageTimeline(stage, {
        terminal: liveMatch.terminal,
        concourse: liveMatch.concourse,
        gate: liveMatch.gate,
        baggageBelt: liveMatch.belt ? `Belt ${liveMatch.belt}` : 'Fast Bag Drop'
      })
    };
  }

  return { found: false, query: qRaw };
}

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function findGatePoi(gate, terminal) {
  if (!gate) return null;
  const gNorm = `gate ${gate}`.toLowerCase();
  return (
    enrichedPois.find(p => p.name.toLowerCase() === gNorm) ||
    enrichedPois.find(p => p.terminal === String(terminal) && p.catId === 12) ||
    null
  );
}

function buildLuggageTimeline(stage, info) {
  const order = ['CHECK_IN_DROPPED', 'SORTING_SYSTEM', 'LOADED_AIRCRAFT', 'UNLOADING', 'ON_CAROUSEL', 'DEPARTED_AIRCRAFT'];
  const idx = Math.max(0, order.indexOf(stage));
  const steps = [
    { key: 'CHECK_IN_DROPPED', title: 'Bag Accepted & Tagged', detail: `Terminal ${info.terminal} Check-In / Bag Drop`, time: 'T-2h 15m' },
    { key: 'SORTING_SYSTEM', title: 'Security Screening & BHS Loop', detail: `Cleared X-Ray & routed along Pier ${info.concourse} tunnel`, time: 'T-1h 40m' },
    { key: 'LOADED_AIRCRAFT', title: 'Loaded onto Aircraft', detail: `Containerized at Stand / Gate ${info.gate}`, time: 'T-25m' },
    { key: 'UNLOADING', title: 'Arrival Offload / Transfer', detail: `Transfer cart to Terminal ${info.terminal} Baggage Hall`, time: 'Arr +8m' },
    { key: 'ON_CAROUSEL', title: 'Delivered to Claim Belt', detail: `${info.baggageBelt || 'Belt 14'} · Arrival Hall ${info.concourse}`, time: 'Live Now' }
  ];
  return steps.map((s, i) => ({
    ...s,
    completed: stage === 'DEPARTED_AIRCRAFT' ? i <= 2 : i < idx || (i === idx && stage === 'ON_CAROUSEL'),
    active: stage === 'DEPARTED_AIRCRAFT' ? i === 2 : i === idx
  }));
}

export function findNearestHelp({ lat, lng, level = '2', helpType = 'medical' }) {
  const uLat = Number(lat) || 50.0507;
  const uLng = Number(lng) || 8.5715;
  const term = uLat < 50.039 ? '3' : '1';

  const matchesType = p => {
    const nm = p.name.toLowerCase();
    if (helpType === 'medical') {
      return nm.includes('medical center') || nm.includes('pharmacy') || nm.includes('dental');
    }
    if (helpType === 'police') {
      return nm.includes('police') || nm.includes('bundespolizei') || nm.includes('service point');
    }
    if (helpType === 'mobility') {
      return nm.includes('fracare') || nm.includes('travellers aid') || nm.includes('service point');
    }
    if (helpType === 'passport') {
      return nm.includes('infogate') || nm.includes('border control') || nm.includes('lost and found');
    }
    return nm.includes('medical') || nm.includes('police') || nm.includes('infogate') || nm.includes('service point');
  };

  const candidates = enrichedPois
    .filter(matchesType)
    .map(p => {
      const nm = p.name.toLowerCase();
      let priorityPenalty = 0;
      if (helpType === 'medical' && !nm.includes('medical center')) priorityPenalty = 450;
      if (helpType === 'police' && !nm.includes('police') && !nm.includes('bundespolizei')) priorityPenalty = 500;
      const dist = Math.round(haversineMeters(uLat, uLng, p.lat, p.lng));
      return {
        ...p,
        distanceMeters: dist,
        score: dist + priorityPenalty,
        sameTerminal: p.terminal === term
      };
    })
    .sort((a, b) => (a.sameTerminal === b.sameTerminal ? a.score - b.score : a.sameTerminal ? -1 : 1));

  return candidates.slice(0, 5);
}
