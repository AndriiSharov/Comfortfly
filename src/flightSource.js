import { readFile } from 'node:fs/promises';
import path from 'node:path';

const FIXTURE = path.join(import.meta.dirname, '..', 'data', 'fixtures', 'flights.simulated.json');

/** Minutes after which a simulated record is called stale in the UI. */
const STALE_AFTER_MINUTES = 120;

/**
 * Flight data adapter.
 *
 * Live Fraport data is not used: the official board is rendered client-side and
 * this prototype does not scrape it. The only implemented mode is `simulated`,
 * and every response is stamped so the UI cannot present it as real.
 *
 * The `live` mode exists deliberately as a failing path. A data-source outage
 * must surface as an outage, never as invented data.
 */
export async function getFlights(mode = 'simulated') {
  if (mode === 'live') {
    throw new Error('No live flight feed is configured. Use the official Fraport departures board.');
  }
  if (mode !== 'simulated') {
    throw new Error(`Unknown flight data mode: ${mode}`);
  }

  const fixture = JSON.parse(await readFile(FIXTURE, 'utf8'));
  const now = new Date();

  return {
    sourceMode: 'simulated',
    simulated: true,
    disclaimer:
      'SIMULATED DEMO DATA. These are not real flights. For real status, gate and boarding times use the official Fraport departures board.',
    officialBoardUrl: 'https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html',
    evaluatedAt: now.toISOString(),
    staleAfterMinutes: STALE_AFTER_MINUTES,
    flights: fixture.fixtures.map((flight) => {
      const updated = flight.statusUpdated ? new Date(flight.statusUpdated) : null;
      const ageMinutes = updated ? Math.round((now - updated) / 60000) : null;
      return {
        ...flight,
        ageMinutes,
        stale: ageMinutes === null || ageMinutes > STALE_AFTER_MINUTES,
      };
    }),
  };
}
