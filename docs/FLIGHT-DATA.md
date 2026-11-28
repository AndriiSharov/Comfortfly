# Frankfurt departures — data source evaluation and integration contract

**Owner:** Agent 1. **Date checked:** 2026-11-28.
**Status:** no authorised feed available in this environment → demo mode, labelled.

---

## 0. Bottom line

**No provider credentials exist in this environment and none were purchased.** Both
candidate providers were evaluated against their own published documentation. The
finding is that neither gives this project a usable FRA departures feed today:
AeroDataBox's free/marketplace tier is genuinely self-serve but its caching terms
conflict with a cached server-side board, and FlightStats' airport FIDS endpoint is
documented as a **contract-plan** product, not self-serve.

So the prototype ships a **clearly labelled demo board** and links to the official
Fraport board for verification. That is the third branch of the task's instruction,
and it is the honest one. **No row on the board is presented as a real flight.**

The integration contract below is written so that a feed can be dropped in later
without touching the UI, and so that today's demo data cannot silently become the
"live" path.

---

## 1. AeroDataBox

Evaluated from `doc.aerodatabox.com` (OpenAPI v3), `aerodatabox.com/pricing`,
`aerodatabox.com/faq`, `aerodatabox.com/terms` (last updated 2026-10-11),
`aerodatabox.com/data-coverage`.

### FIDS endpoint (confirmed in the published OpenAPI spec)

| | |
| --- | --- |
| Path | `GET /flights/airports/{codeType}/{code}` — "FIDS (airport departures and arrivals) - by relative time / by current time" |
| Variant | `GET /flights/airports/{codeType}/{code}/{fromLocal}/{toLocal}` — by local time range |
| Tier | **TIER 2** (costs more than a Tier 1 call) |
| Direction | `direction = Departure` |
| Airport code | `codeType = iata`, `code = FRA` |

### Fields actually returned

Top level is `AirportFidsContract`: `{ departures[], arrivals[] }`, both nullable.
Each element is `AirportFlightContract` with required `codeshareStatus`, `isCargo`,
`number`, `status`, plus:

- `departure` / `arrival` / `movement` → `FlightAirportMovementContract`, which carries
  `airport`, `scheduledTime`, `revisedTime`, `predictedTime`, `runwayTime`,
  `terminal`, `checkInDesk`, `gate`, `baggageBelt`
- `status` → enum `Unknown | Expected | EnRoute | CheckIn | Boarding | GateClosed |
  Departed | Delayed | Approaching | Arrived | Canceled | Diverted | CanceledUncertain`
- `codeshareStatus` → enum **`Unknown | IsOperator | IsCodeshared`**
- `isCargo`, `aircraft`, `callSign`, `number`

`FlightAirportMovementContract` requires `airport` and `quality`. `quality` is the
per-leg data-quality marker the docs tell you to consult to know what is actually
present — it is the documented way to distinguish "no gate published" from "gate not
available in this layer".

### Coverage for Germany

The coverage page states it is updated manually at irregular intervals (last updated
2026-06:03) and that "no rights can be derived from it". Country-level figures for
Germany were present in the page but not machine-extractable here; **effective
per-airport coverage must be checked with
`GET /health/services/airports/{icao}/feeds`** — the documentation names this
endpoint as the authoritative live check rather than the map. FRA is `EDDF`.

### Quota and cost

- Free tier is **credit-based and conditional on feeding ADS-B data**; it is not a
  plain free allowance. Marketplace "Basic" is a **7-day trial** with 400 units/month
  at 1 req/s. Lowest paid plan is **$7.50/month for 5,000 units (Pro)**, 1 req/s.
- **API units are not requests.** Each endpoint has a tier; the FIDS endpoint is
  **Tier 2**, so it consumes more than one unit per call.
- No SLA. The FAQ is explicit: not for mission-critical use, "data may be delayed,
  incomplete or inaccurate, and precision is not guaranteed", and it "is not a
  substitute for official or government aviation data sources".

### Caching / display conditions — the blocker

Terms §5 permits caching only conditionally:

> "Caching and conditional retention of Contents is permitted subject to the
> conditions in paragraph 5."
> "You shall make reasonable efforts to minimize the volume and duration of any
> Contents cached."
> "Promptly upon fulfillment of the Permitted Purpose for which any Contents were
> cached, you shall permanently delete such Contents."

**"Extended caching" is a paid plan feature** (Growth and above). A server-side board
whose whole purpose is to hold recent rows for repeat requests is precisely the thing
the base terms constrain and the paid tiers sell. Using the free/trial tier to serve a
cached board would be operating outside the documented conditions.

### Verdict

**Technically suitable, contractually not usable at the free tier, and not
authorised here.** Requires a paid plan *and* written authorisation before any
credential is issued. Cost is trivial ($7.50/month) but the task says not to buy a
plan without approval, so I did not.

---

## 2. FlightStats / Cirium

Evaluated from `developer.flightstats.com/api-docs/` (API index),
`developer.flightstats.com/api-docs/flightstatus/v2/airport`, and
`developer.cirium.com`.

### FIDS endpoint

| | |
| --- | --- |
| Path | `GET https://api.flightstats.com/flex/flightstatus/{protocol}/v2/{format}/airport/status/{...}` — "Flight Status by Airport … for flights arriving at or departing from a specific airport" |
| Also | a separate **FIDS API** is listed in the index |
| Coverage window | flights "for roughly three days in advance of departure until roughly seven days after arrival" |

### Fields returned

Scheduled/estimated/actual departure and arrival times, equipment type, delay
calculations, **terminal, gate and baggage carousel**, plus an appendix of reference
data and a per-response `error` object.

### The blocker

The airport-status page states plainly:

> "**Important Note:** These Premium APIs are available within our **Contract Plan**."

Free trials are only obtainable through the Cirium Developer Studio, and the airport
FIDS/premium surface is a contract product. There is no self-serve path that a
hackathon prototype could take, and **nothing here is authorised**.

### Verdict

**Not available.** Contract-only, no self-serve tier, no authorisation.

---

## 3. The official Fraport page — verification link only

`https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html` is a real,
public, authoritative page and stays as the **passenger verification link** on the
board. It is **not** a data source.

Two independent reasons, both documented:

1. A public web page does not establish permission to reuse its feed. The page does
   load a `flights.json`, but that is an implementation detail of their site, not a
   published API with terms of use for third parties.
2. Fraport's own Terms of Use prohibit exactly the behaviour a feed-reuse
   implementation would need: no action that could "overload the infrastructure",
   no use of "automated functions (e.g. algorithms or machines) to acquire products",
   and content may not be reproduced or processed "without the consent of the party
   that owns the rights".

**No scraping of Fraport has been implemented and none will be.**

---

## 4. What ships today — demo mode

Because there is no authorised feed and no authorised snapshot, the board is a
**larger, clearly labelled demo** and links to the official board. This is precisely
the task's third branch.

Rules that the code enforces:

- `mode` is one of `demo` | `schedule` | `live` (`simulated` is accepted as an input
  alias of `demo`). Only `demo` and `schedule` can succeed today; `live` throws unless
  credentials are present, and the throw surfaces as a **502 with no flights**, never
  as invented data.
- Every response carries `sourceMode`, `simulated`, `disclaimer`, `officialBoardUrl`,
  and `evaluatedAt`, and every row carries `simulated: true`.
- **The demo board is not padded to look live.** Rows are explicitly demo rows with
  demo destinations, and the label is visible above them, not below.
- The demo response reports `sourceMode: "demo"` even when the request says
  `mode=simulated` — the alias is an input convenience, not the data's identity.

### 4.1 The demo clock

Demo rows store **minute offsets** (`scheduledDepartureOffsetMinutes`,
`statusUpdatedOffsetMinutes`, `boardingBeforeDepartureMinutes`), not wall-clock
instants. One reference instant, `DEMO_CLOCK`, is captured when `src/flightSource.js`
is first imported — once per server session — and every row is materialised against
it. The response returns it as `demoClock` with `clockStable: true`.

Why: the earlier absolute timestamps aged out as the wall clock advanced, so every row
eventually reported stale (defect S-1) and the deliberate stale example became
indistinguishable from everything else. Offsets keep an ordinary row fresh, keep the
one stale example stale, and keep the display identical across refreshes in a session.

- `getFlights(mode, { now })` accepts an explicit reference clock. Tests use a **fixed
  clock** so times, ages and ordering are deterministic; production never passes it.
- Offsets and `DEMO_CLOCK` apply to `demo` and `schedule` only. A live mode must use
  the real clock and the provider's timestamps — resolving them against a synthetic
  clock would be inventing data.
- Time is displayed in `Europe/Berlin` through `Intl`, and `scheduledDeparture` is an
  ISO string **carrying the real Berlin offset** (`+01:00` in winter, `+02:00` in
  summer), so a stored instant reads correctly wherever the browser is.

---

## 5. Integration contract (agreed up front)

This is the shape Agent 2 renders against. Everything is additive to the existing
`/api/flights` response so nothing currently passing breaks.

### 5.1 Response shape

```jsonc
{
  "sourceMode": "demo",              // "demo" | "schedule" | "live"
  "simulated": true,
  "dataMode": "demo",                // display-facing alias of sourceMode
  "label": "Demo board",             // short badge text the UI can print verbatim
  "demoClock": "2026-11-28T16:06:27.776Z",   // frozen reference instant (demo/schedule only)
  "clockStable": true,               // offsets were resolved against one clock
  "note": "…",                       // human-readable explanation of the demo set
  "disclaimer": "SIMULATED DEMO DATA. …",
  "officialBoardUrl": "https://www.frankfurt-airport.com/…",
  "timezone": "Europe/Berlin",       // all times are Frankfurt local
  "evaluatedAt": "2026-11-28T16:06:27.776Z",   // fetch/cache evaluation instant
  "fetchedAt": null,                 // upstream retrieval instant (null in demo)
  "cache": { "hit": false, "stale": false, "ageSeconds": 0, "ttlSeconds": 60 },
  "scheduleDate": null,              // set only in "schedule" mode
  "staleAfterMinutes": 120,
  "count": 40,                       // rows returned after codeshare collapsing
  "flights": [ /* whole board, sorted by Frankfurt local departure time ascending */ ],
  "board": [ /* alias of flights, kept for compatibility */ ],
  "fixtures": [ /* the 5 controlled FX-* examples, i.e. rows with `demonstrates` */ ],
  "demoRowCount": 41                 // rows in the demo source before collapsing
}
```

`sourceMode`, `fetchedAt` and `cache` are **separate fields on purpose**: the task
requires the source, the data mode and the timestamp to be distinguishable, and a
consumer must be able to tell "the feed said this at 15:38" from "we evaluated the
cache at 15:41".

### 5.2 Row shape

```jsonc
{
  "id": "DEMO-01",
  "simulated": true,
  "flightNumber": "LH 400",
  "airline": "Lufthansa",
  "operatorFlightNumber": null,      // set only when this row is a codeshare of another row
  "codeshareStatus": "operator",     // "operator" | "codeshare" | "unknown"
  "destination": { "iata": "JFK", "name": "New York" },
  "scheduledDepartureLocal": "14:20",
  "scheduledDeparture": "2026-11-28T14:20:00+01:00",
  "estimatedDepartureLocal": null,
  "terminal": "1",
  "gate": "B23" | null,
  "gateStatus": "assigned" | "not yet assigned" | "not applicable",
  "boarding": "13:40" | null,
  "status": "on time" | "delayed" | "cancelled" | "boarding" | "departed" | "unknown",
  "statusLabel": "On time",          // the word that must always accompany colour
  "statusUpdated": "…",
  "ageMinutes": 3,
  "stale": false,
  "unknownFields": ["gate", "boarding"]   // fields the source did not supply
}
```

**Unknown fields are preserved, never filled.** A missing gate stays `null` with
`gateStatus` saying why, and is listed in `unknownFields` so the UI can render an
honest dash rather than a guess.

### 5.3 Codeshares

When a feed identifies codeshares (`codeshareStatus = "codeshare"`), those rows are
**collapsed onto the operating flight**, so one departure is not displayed twice. A row
is dropped only when its `operatorFlightNumber` matches a row the source marked as
`"operator"`; when the source cannot say (`codeshareStatus: "unknown"`) nothing is
collapsed, because guessing which row is the marketing copy would be inventing the
relationship.

In the demo set this is exercised for real: `DEMO-02` (UA 8842, JFK, codeshare) is
collapsed into `DEMO-01` (LH 400, JFK, operator). 41 source rows render as 40.

### 5.4 Sorting and time

Sorted by **Frankfurt departure instant ascending**, then by flight number for ties.
Client never sorts; it renders the server order. Sort by the instant, not by "minutes
since local midnight": a board whose tail crosses midnight would otherwise wrap those
rows to the top. The ISO strings already carry the real Berlin offset, so instant order
equals Frankfurt wall-clock order in both CET and CEST.

Times are displayed as `HH:MM` local with `font-variant-numeric: tabular-nums`, and are
available pre-formatted as `scheduledDepartureLocal` / `boarding`, so the browser does
not have to reproduce the timezone logic.

### 5.5 Size

Target **30–50 upcoming rows** when a feed is available. The demo ships **41
hand-written rows** spanning about six and a half hours of departures. It is a fixed
set: it is not padded at runtime and never grows to look busier than it is. A short
live result must never be padded with demo rows.

The board is longer than one screen, so it needs its own controls — a capped default
render with a "show all" control, and a filter over flight/destination/airline that
searches every row. Both are UI work; the data contract exposes the whole board and the
5 `fixtures` separately so the two jobs stay separate.

**Special cases that must stay reachable and are covered by tests:**

| Row | Demonstrates |
| --- | --- |
| `FX-ON-TIME` | the complete happy path — gate, boarding, fresh status |
| `FX-GATE-MISSING` | gate `null` + `gateStatus: "not yet assigned"`, boarding `null` |
| `FX-CANCELLED` | cancelled status, no gate, and **not** stale |
| `FX-CONFLICT` | two disagreed gate values, surfaced together |
| `FX-STALE` | the only deliberately stale row (status 300 min old) |
| `DEMO-06`, `DEMO-33` | `delayed`, so the amber state is actually reachable |
| `DEMO-21` | a second `not yet assigned` gate |
| `DEMO-26` | `status: "unknown"` → statusLabel "Not published", and not stale |
| `DEMO-02` → `DEMO-01` | codeshare collapsing |

### 5.6 Cache

Server-side, in-memory, `ttlSeconds` 60 for a live feed. A stale cache is served with
`cache.stale = true` **and** the UI must show it — a cached board that lies about its
age is worse than an error. An upstream failure with a stale cache present returns the
stale rows **plus** `cache.stale = true` and `sourceMode` unchanged; an upstream
failure with no cache returns the existing 502 contract.

### 5.7 Error contract (unchanged)

`502` with `{ error: "flight_source_unavailable", sourceMode, message, fallback }`
and **no `flights` key**. Existing tests assert this and it must not change.

---

## 6. What is actually verified here, and what is not

| Claim | Status |
| --- | --- |
| No credentials in this environment | **Verified** — no `AERO*`/`FLIGHTSTATS*`/`CIRIUM*`/`RAPIDAPI*` env vars, no `.env`, and `.env*` is gitignored |
| AeroDataBox FIDS path, tier, fields, enums | **Verified** from the published OpenAPI v3 spec |
| AeroDataBox caching is conditional and extended caching is paid | **Verified** from Terms §5 and the pricing table |
| FlightStats airport FIDS is contract-plan | **Verified** from the vendor's own API page |
| Fraport prohibits automated acquisition and reproduction without consent | **Verified** from Fraport Terms of Use |
| A **real** FRA departures fetch | **NOT PERFORMED** — no authorised credential exists. No real rows were fetched, and none are claimed. |
| Demo clock stability, offset materialisation, Berlin offset, midnight-safe sort, single stale row | **Verified by executing** `tests/server.test.js` against a fixed test clock (winter CET and summer CEST reference instants) |
| Whether AeroDataBox actually has live coverage at EDDF today | **NOT VERIFIED** — requires the `/health/.../feeds` call, which needs a key |
| Whether the UI can render ~40 rows and search beyond the first page | **NOT YET VERIFIED** — handed to Agent 2 (board controls are `src/app.js`); today the client renders all rows with no cap and no filter |
