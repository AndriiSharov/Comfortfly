import { readFile } from 'node:fs/promises';
import path from 'node:path';

const FIXTURE = path.join(import.meta.dirname, '..', 'data', 'fixtures', 'flights.simulated.json');

/** Minutes after which a record is called stale in the UI. */
const STALE_AFTER_MINUTES = 120;

/** Seconds a live response may be reused before it is refetched. */
const LIVE_TTL_SECONDS = 60;

const OFFICIAL_BOARD_URL =
  'https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html';

const TIMEZONE = 'Europe/Berlin';

const DISCLAIMER =
  'SIMULATED DEMO DATA. These are not real flights. For real status, gate and boarding times use the official Fraport departures board.';

const STATUS_LABEL = {
  'on time': 'On time',
  boarding: 'Boarding',
  delayed: 'Delayed',
  cancelled: 'Cancelled',
  departed: 'Departed',
  unknown: 'Not published',
};

/**
 * The frozen demo clock.
 *
 * Demo rows store minute offsets, not wall-clock instants. The reference instant
 * is captured once when this module is first imported - that is, once per server
 * session - so a refresh returns the same times and the same ages for the whole
 * session instead of drifting, and nothing ever ages into a false "stale" (S-1).
 * Offsets and this clock apply to demo and schedule modes only. A live mode must
 * use the real clock and the provider's own timestamps.
 */
const DEMO_CLOCK = new Date();

/**
 * Flight data adapter.
 *
 * No authorised live feed is configured for Frankfurt. Both candidate providers
 * were evaluated against their own documentation (see docs/FLIGHT-DATA.md):
 * AeroDataBox's FIDS endpoint is technically suitable but its base terms only
 * permit short-lived caching and extended caching is a paid feature, and
 * FlightStats' airport FIDS surface is documented as a contract-plan product.
 * Fraport's own terms prohibit automated acquisition of their board, so the
 * official page stays a passenger verification link and nothing else.
 *
 * Modes:
 *   demo     - hand-written demo rows, labelled, always available
 *   schedule - a published schedule snapshot with its date, never gates/status
 *   live     - throws unless a feed is configured; an outage must surface as an
 *              outage, never as invented data
 *
 * `simulated` is retained as an alias of `demo` so existing callers keep working.
 */
export async function getFlights(mode = 'demo', options = {}) {
  const resolved = resolveMode(mode);

  if (resolved === 'live') {
    // Deliberately fails: there is no authorised feed. The server turns this
    // into a 502 with no flights so the UI cannot fall back to invented rows.
    throw new Error('No live flight feed is configured. Use the official Fraport departures board.');
  }

  const clock = options.now ? new Date(options.now) : DEMO_CLOCK;
  if (Number.isNaN(clock.getTime())) throw new Error('Invalid reference clock for flight data');

  if (resolved === 'schedule') {
    const snapshot = await readScheduleSnapshot(clock);
    return buildResponse({
      sourceMode: 'schedule',
      label: 'Published schedule',
      clock,
      flights: snapshot.rows.map((row) => materialize(row, clock, { scheduleOnly: true })),
      scheduleDate: snapshot.scheduleDate,
      fetchedAt: snapshot.publishedAt ?? null,
    });
  }

  const { fixtures, note } = await readFixtures();
  const all = sortByLocalDeparture(collapseCodeshares(
    fixtures.map((record) => materialize(record, clock)),
  ));

  // `flights` is the whole board in display order: the client renders it as
  // given and never sorts. `fixtures` is the controlled subset that demonstrates
  // the missing, conflicting, cancelled and stale states, and is what the example
  // picker offers. They are the same rows, filtered, not two datasets.
  const controlled = fixtures.filter((record) => record.demonstrates);
  const controlledIds = new Set(controlled.map((record) => record.id));

  return {
    ...buildResponse({
      sourceMode: 'demo',
      label: 'Demo board',
      clock,
      flights: all,
      fetchedAt: null,
      note,
    }),
    board: all,
    fixtures: all.filter((row) => controlledIds.has(row.id)),
    // Rows in the demo source before codeshare collapsing, so the documented
    // "41 hand-written rows" and the payload cannot drift apart.
    demoRowCount: fixtures.length,
  };
}

function resolveMode(mode) {
  if (mode === 'simulated' || mode === 'demo') return 'demo';
  if (mode === 'schedule') return 'schedule';
  if (mode === 'live') return 'live';
  throw new Error(`Unknown flight data mode: ${mode}`);
}

async function readFixtures() {
  return JSON.parse(await readFile(FIXTURE, 'utf8'));
}

async function readScheduleSnapshot() {
  // No published FRA schedule snapshot has been licensed or obtained, so this
  // path is not reachable today. It exists so a licensed snapshot can be added
  // as pure data without touching this adapter or the UI.
  throw new Error(
    'No published schedule snapshot is available for Frankfurt. Use the official Fraport departures board.',
  );
}

/**
 * Turns a stored record into a display row.
 *
 * Times are derived from offsets against the frozen demo clock. An absolute
 * timestamp would age out of the freshness window as the wall clock advanced,
 * which made every row report "stale" once the fixture date passed (S-1); an
 * offset keeps a fresh record fresh and keeps the one deliberately stale example
 * stale for the whole session.
 */
function materialize(record, clock, { scheduleOnly = false } = {}) {
  const scheduled = offsetToIso(record.scheduledDepartureOffsetMinutes, clock);
  const updated = record.statusUpdatedOffsetMinutes === undefined
    || record.statusUpdatedOffsetMinutes === null
    ? null
    : offsetToIso(record.statusUpdatedOffsetMinutes, clock);

  const ageMinutes = updated
    ? Math.round((clock.getTime() - new Date(updated).getTime()) / 60000)
    : null;

  // A published schedule carries no live status and no gate. Presenting either
  // would be inventing information the schedule never contained.
  const status = scheduleOnly ? 'unknown' : (record.status ?? 'unknown');
  const gate = scheduleOnly ? null : (record.gate ?? null);
  const gateStatus = scheduleOnly
    ? 'not in schedule'
    : (record.gateStatus ?? (gate ? 'assigned' : 'not yet assigned'));

  // Boarding is published as "so many minutes before departure", so it stays
  // correct whatever the clock says. It is derived here rather than stored,
  // because a stored boarding time would go stale independently of the flight.
  const boarding = scheduleOnly || !scheduled || record.boardingBeforeDepartureMinutes === undefined
    || record.boardingBeforeDepartureMinutes === null
    ? null
    : localTime(offsetToIso(
      record.scheduledDepartureOffsetMinutes - record.boardingBeforeDepartureMinutes,
      clock,
    ));

  const unknownFields = [];
  if (!gate) unknownFields.push('gate');
  if (!boarding) unknownFields.push('boarding');
  if (!updated) unknownFields.push('statusUpdated');
  if (scheduleOnly) unknownFields.push('status', 'terminal');

  return {
    id: record.id,
    simulated: true,
    flightNumber: record.flightNumber,
    airline: record.airline,
    operatorFlightNumber: record.operatorFlightNumber ?? null,
    codeshareStatus: record.codeshareStatus ?? 'operator',
    route: record.route,
    destination: record.destination ?? null,
    scheduledDeparture: scheduled,
    scheduledDepartureLocal: localTime(scheduled),
    estimatedDepartureLocal: record.estimatedDepartureOffsetMinutes === undefined
      || record.estimatedDepartureOffsetMinutes === null
      ? null
      : localTime(offsetToIso(record.estimatedDepartureOffsetMinutes, clock)),
    terminal: scheduleOnly ? null : (record.terminal ?? null),
    checkInArea: scheduleOnly ? null : (record.checkInArea ?? null),
    gate,
    gateStatus,
    boarding,
    status,
    statusLabel: STATUS_LABEL[status] ?? status,
    statusUpdated: updated,
    ageMinutes,
    stale: scheduleOnly ? false : (ageMinutes === null || ageMinutes > STALE_AFTER_MINUTES),
    unknownFields,
    demonstrates: record.demonstrates ?? null,
    conflict: record.conflict ?? null,
  };
}

function offsetToIso(minutes, clock) {
  if (typeof minutes !== 'number') return null;
  return toBerlinIso(new Date(clock.getTime() + minutes * 60000));
}

/** Frankfurt wall-clock parts for an instant, independent of the host timezone. */
function berlinParts(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const pick = (type) => {
    const found = parts.find((part) => part.type === type);
    return found ? found.value : '';
  };
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour') === '24' ? '00' : pick('hour'),
    minute: pick('minute'),
    second: pick('second'),
  };
}

/** ISO 8601 with the Berlin UTC offset, so the stored instant reads locally. */
function toBerlinIso(date) {
  const p = berlinParts(date);
  const named = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName');
  const matched = named ? String(named.value).match(/GMT([+-])(\d{2}):(\d{2})/) : null;
  const offset = matched ? `${matched[1]}${matched[2]}:${matched[3]}` : '+00:00';
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offset}`;
}

/**
 * Frankfurt local wall-clock time. The board is a Frankfurt board, so the
 * display never depends on where the browser happens to be.
 */
function localTime(iso) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function localSortKey(iso) {
  if (!iso) return Number.POSITIVE_INFINITY;
  // Sort by the instant, not by "minutes since local midnight". The ISO strings
  // already carry the real Berlin offset, so instant order equals Frankfurt
  // wall-clock order - while a minutes-since-midnight key wraps to zero and
  // throws every after-midnight departure to the top of the board.
  return Date.parse(iso);
}

function sortByLocalDeparture(rows) {
  return [...rows].sort((a, b) => {
    const delta = localSortKey(a.scheduledDeparture) - localSortKey(b.scheduledDeparture);
    if (delta !== 0) return delta;
    return String(a.flightNumber).localeCompare(String(b.flightNumber));
  });
}

/**
 * Shows an operating flight once when the source can identify its codeshares.
 *
 * A codeshare row is an additional flight *number* on somebody else's aircraft.
 * Rendering both makes one departure look like two, which is exactly the sort of
 * duplication a passenger misreads as two separate flights. When the source
 * cannot say (`codeshareStatus: 'unknown'`) nothing is collapsed - guessing
 * which row is the marketing copy would be inventing the relationship.
 */
function collapseCodeshares(rows) {
  const operatorNumbers = new Set(
    rows.filter((row) => row.codeshareStatus === 'operator').map((row) => row.flightNumber),
  );
  return rows.filter((row) => {
    if (row.codeshareStatus !== 'codeshare') return true;
    return !operatorNumbers.has(row.operatorFlightNumber);
  });
}

function buildResponse({ sourceMode, label, clock, flights, scheduleDate = null, fetchedAt = null, note = null }) {
  return {
    sourceMode,
    dataMode: sourceMode,
    label,
    simulated: true,
    demoClock: clock.toISOString(),
    clockStable: true,
    note,
    disclaimer: DISCLAIMER,
    officialBoardUrl: OFFICIAL_BOARD_URL,
    timezone: TIMEZONE,
    evaluatedAt: clock.toISOString(),
    fetchedAt,
    cache: { hit: false, stale: false, ageSeconds: 0, ttlSeconds: LIVE_TTL_SECONDS },
    scheduleDate,
    staleAfterMinutes: STALE_AFTER_MINUTES,
    count: flights.length,
    flights,
  };
}

export { STALE_AFTER_MINUTES, OFFICIAL_BOARD_URL, TIMEZONE, DEMO_CLOCK };
