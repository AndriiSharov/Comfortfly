# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: round 5 - Frankfurt departures integration. Agent 1 data work done and
committed; the UI/profile branches are the remaining work.**

The visual rebuild landed on `main` at `d7bc017` (51/51 tests). This round adds the
flight-data layer: one demo clock, offset-based sample rows, and an explicit,
documented decision that **no authorised FRA feed is available**. The binding
contract is **`docs/FLIGHT-DATA.md`**; the parallel work split is
**`docs/HANDOFF-DEPARTURES.md`**.

## Clean base

Integration base is **`89e6c1b`** (`codex/visual-review`, the tip that `main` was
merged from). Agent 1 works on `codex/frankfurt-integration`; Agents 2 and 3 work on
branches created from the same commit so their work merges without either waiting.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | At the airport under time pressure, needs a service or a flight answer |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) - unchanged |
| Sources in inventory | 16, all read on 2026-11-28 |
| Live flight data | **None. No authorised feed, no credential, nothing purchased.** |
| Demo flight board | 41 hand-written rows (40 rendered; one codeshare collapses) |
| Answer mechanism | Deterministic keyword matcher over pre-written cards. **Not a generative model.** |
| Automated tests | **89 total: 85 pass, 4 fail, 0 skip, 0 todo** on `codex/frankfurt-integration` |
| The 4 failures | `V8` back-focus, `V12` overflow x2, `V12` reduced motion - all Agent 2's UI work, all pre-existing at `89e6c1b` |
| Real FRA rows fetched | **0** |
| Integrated commits | `3d94edd`, `dd41ece`, `028e37d`, `fe2e804`, `bc55ddd`, `eacded3`, `a358326`, `a647939`, `d7bc017` |
| This iteration | Data layer done; UI and profile branches not yet received |

## Branches for this iteration

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/frankfurt-integration` | `server.js`, `src/flightSource.js`, `data/**`, `docs/**`, status files |
| Agent 2 | `codex/departures-ui` | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/profile-module` | `src/profile.js`, `tests/**`, `docs/VISUAL-REVIEW.md` |

Finished branches that must not be reused: `codex/redesign-*`, `codex/layout-*`,
`codex/visual-*`.

## Why the demo clock matters

The earlier demo stored absolute timestamps. As wall-clock time advanced, every row
crossed the 120-minute freshness limit, so the whole board reported "stale" (defect
S-1) and the one deliberately stale example stopped being distinguishable. Rows now
store **minute offsets** from a reference instant captured once per server session,
so a refresh returns the same times and the same ages, and exactly one row is stale
on purpose. Offsets apply to demo and schedule data only; a live feed must use the
real clock and the provider's own timestamps.

## The honesty constraints that still shape this phase

The launcher is labelled "Ask AI" because that is the requested product label, but
`src/matcher.js` is a keyword scorer with no model, no network call and no
generation. The disclosure must be readable without scrolling at 320px and must not
be hidden in a tooltip, a `title`, or a collapsed element.

Making the flight schedule the centrepiece makes the simulated label more important,
not less. A schedule that reads as live is a worse defect than one that is hard to
find. Fraport's terms prohibit automated acquisition of their board, so it stays a
**verification link**, never a data source.

## Blocker needing the user

None for the data layer. **Visual approval is still pending**: image input is
unavailable to Agent 1 and Agent 3 reported the same, so screenshots exist
(`docs/departures-shots/`, `docs/visual-review-shots/`) but nobody on the team can
assess them.

## What is left

1. Receive `codex/departures-ui` and `codex/profile-module`; inspect branch history.
2. Merge data/source first, then UI, then profile; re-run the suite so the 4
   pre-existing failures are fixed by Agent 2 rather than inherited.
3. Verify the board controls Agent 2 adds (row cap, "show all", filter over all rows).
4. Update `docs/DEMO-SCRIPT.md`, `README.md`, `docs/PITCH.md`, `HANDOFFS.md`.
5. Commit, push, verify by `git ls-remote`.

## Honest limitations

- No live flight data, no authorised access. The board is demo data and labelled so.
- **0 real FRA departures were fetched.** Provider evaluation only; see
  `docs/FLIGHT-DATA.md` §6 for what is verified and what is not.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- **No agent has assessed the interface as an image.** Every visual claim in this
  project is a computed-style, geometry or ASCII-raster measurement.
- The board is ~9 screens tall at 375px with no row cap or filter yet; that is
  Agent 2's remaining work, not a defect in the data layer.
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.