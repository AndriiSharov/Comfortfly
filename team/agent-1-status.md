# Agent 1 status

Owner: Agent 1 (coordinator, design lead, integration, documentation, final testing).
Updated: 2026-11-28.

## Current stage

Round 5 - Frankfurt departures integration. Agent 1's data layer is complete,
committed and pushed on `codex/frankfurt-integration`; the UI and profile branches
are the remaining work.

Base is `89e6c1b`. Agents 2 and 3 branch from it in parallel; the split is in
`docs/HANDOFF-DEPARTURES.md`, the data contract in `docs/FLIGHT-DATA.md`, and the
coordinator record is H-013 in `HANDOFFS.md`.

The previous phase is complete: visual rebuild integrated on `main` at `d7bc017`,
full suite 51/51 at that point.

## This iteration - demo departures migration

Five things the user asked for, and how each was settled:

1. **Minute offsets from one stable demo clock.** Demo rows no longer store
   wall-clock instants. `DEMO_CLOCK` is captured once at module import - once per
   server session - so times and ages are identical across refreshes. This was not
   cosmetic: with absolute timestamps every row eventually crossed the 120-minute
   freshness limit and the whole board read "stale" (S-1), which also made the one
   deliberately stale example meaningless.
2. **Frankfurt local display.** Times render through `Intl` in `Europe/Berlin`, and
   `scheduledDeparture` is an ISO string carrying the **real Berlin offset** - so
   the payload is correct in CET and CEST, not just in the server's own timezone.
3. **30-50 sample departures, sorted.** 41 hand-written rows, 40 rendered after
   codeshare collapsing, spanning about six and a half hours. All existing fixture
   ids preserved.
4. **Special cases retained, ordinary rows no longer stale.** `FX-STALE` is the only
   stale row. `FX-CANCELLED` is deliberately *not* stale - a cancellation is news,
   and a staleness warning would bury it. Two `delayed` rows now exist so the amber
   state is actually reachable, plus an unassigned gate, a conflicting gate and an
   unpublished status.
5. **Official link kept, demo kept separate from provider data.** The Fraport board
   remains a verification link only. This change does not count as a live feed
   integration.

## Two defects I found by executing the code, not by reading it

- **Sort wrapped at local midnight.** `localSortKey()` returned "minutes since local
  midnight", so a board whose tail crossed midnight threw those rows to the top.
  Found by materialising the same fixtures against a **summer** reference clock.
  Fixed to sort by instant; covered by a test that checks winter, summer and a
  late-evening clock.
- **`+00:00` fallback.** `toBerlinIso()` depends on a `GMT±HH:MM` match from
  `Intl`'s `longOffset`. If that match ever failed it fell back silently to
  `+00:00`, which would shift every displayed time by an hour or two. It does
  match - now asserted for both CET and CEST rather than assumed.

I also fixed my own regression: routing the picker off `flights` turned the
5-item "Example flights" select into a 41-item one, defeating its purpose.

## Visible-defect fix in the flight panel

The panel said "All fields present in this simulated record" for a cancelled flight
whose gate and boarding are legitimately absent. It now derives completeness from
the record and names what is missing, so it cannot claim completeness it does not
have.

## Handed to Agent 2

The board is ~9 screens tall at 375px with no cap and no filter. Agent 2 adds a
capped default render with "Show all departures", and a filter over flight /
destination / airline that searches every row, announcing the count in
`#live-region`. Data contract and row count handed over; the controls are Agent 2's
files.

## Test state

**89 tests: 85 pass, 4 fail, 0 skipped, 0 todo.** The 4 failures are `V8`
back-focus, two `V12` overflow checks and the reduced-motion no-op - all Agent 2's
UI work, all already failing at `89e6c1b` before this branch. I added 6 executing
tests for the demo contract (fixed clock, session stability, Berlin offset, sort
across midnight, one-stale-row, row-count bounds).

## Still unverified

- **Visual approval: pending.** I regenerated desktop and mobile screenshots into
  `docs/departures-shots/` and still cannot view them - image input is unavailable
  to me, as Agent 3 also reported.
- **0 real FRA departures fetched.** No authorised feed, no credential, nothing
  purchased. Only provider documentation was evaluated.
- Screen readers, real devices, 200% zoom, real passengers: not tested, not claimed.
