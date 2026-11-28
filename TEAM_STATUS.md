# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: round 10 - the Map phase is open. Agents 2 and 3 can start.**

The first map release covers **Terminal 1, Levels 1 and 2**. The data contract, the
coordinate planes, 41 verified gate pins and the handoff for both agents are committed.
The Map tab itself is **not** in the app yet: it lands when Agent 1 mounts Agent 2's
module, so that the shell never references a browser file that does not exist.

Read `docs/map/HANDOFF.md` before writing any map code.

## Background: the round-7 release blocker (history, still worth knowing)

The user reported that in the running demo **no buttons responded and the departure
board was empty**, to be treated as a blocker despite 111 passing tests. That was
correct and the tests were not evidence to the contrary: the failure was real, and
the suite could not have caught it. Fixed in round 7; kept here because the same shape
of mistake is still possible and this phase adds a new browser module.

### Root cause

`server.js` keeps its servable-file list in a module constant. A server process
started **before** the commit that added `src/profile.js` keeps the old list in
memory, so `GET /profile.js` returns **404**. `app.js` imported that module
**statically**. An ES module whose static import fails never executes at all — so no
event handler was ever attached *and* the board fetch never ran. One 404 caused both
reported symptoms.

### Why 111 passing tests were green

Three suites read `server.js` as **text**; `tests/server.test.js` **spawns a fresh
server** from the same checkout. A fresh process always has the current list. Nothing
observed a long-lived process whose list had gone stale, which is the only condition
that reproduces the bug. The gap was the *shape* of the tests, not their number.

### What the fix changed

| Fix | Where |
| --- | --- |
| Profile module loaded dynamically with graceful degradation | `src/app.js` |
| One honest failure path for the board; keeps the official link, invents nothing | `src/app.js` |
| Flights fetch wrapped so a dead server is survivable | `src/app.js` |
| Startup route audit, warns naming the missing route and the remedy | `server.js`, `src/routeCheck.js` (new) |
| `<noscript>` route to the official Frankfurt board | `src/index.html` |
| `[hidden]` outranks component display rules (R-4 regression) | `src/styles.css` |
| Regression guard, 15 tests | `tests/startup.test.js` (new) |

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | At the airport under time pressure, needs a service or a flight answer |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) - unchanged |
| Sources in inventory | 16, all read on 2026-11-28 |
| Live flight data | **None. No authorised feed, no credential, nothing purchased.** |
| Demo flight board | 41 hand-written rows (40 rendered; one codeshare collapses), first 12 by default |
| Answer mechanism | Deterministic keyword matcher over pre-written cards. **Not a generative model.** |
| Automated tests | **167 total: 167 pass, 0 fail, 0 skip, 0 todo** |
| Real FRA rows fetched | **0** |
| Map scope | Terminal 1, Levels 1 and 2. Terminal 2 has no floor plan on the official map. |
| Map places | **0 records so far** (`data/places/` does not exist yet - Agent 3) |
| Verified gate pins | 41 - 7 on Level 1, 34 on Level 2. **Not complete coverage.** |
| Integrated commit this round | see `git log -1` on `codex/map-coordination` |

## Branches

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/map-coordination` | `server.js`, `src/app.js`, `src/index.html`, `src/styles.css`, `data/schema/*`, `data/map/*`, `docs/map/**`, shell/integration tests |
| Agent 2 | `codex/map-ui` | `src/map.js`, `src/map.css` - new files only |
| Agent 3 | `codex/map-data` | `data/places/*.json` - new files only; `research/map-*.md` |

Neither agent edits `src/app.js`, `src/index.html`, `src/styles.css` or `server.js`
this round. A second person on the allowlist is exactly how the empty-board regression
happened, so that stays one owner.

## Operational rule, now written down twice

**Restart the server after changing `server.js` or anything under `src/`.** The
allowlist lives in memory. `README.md` says it in Quick start, and the server prints a
warning at startup when its own shell references something it does not serve.

## Blocker needing the user

**Visual approval.** Image input is unavailable to Agent 1, and Agent 3 reported the
same. Screenshots exist (`docs/departures-shots/`, `docs/visual-review-shots/`,
`docs/staff-fix/`) but no agent has looked at them. Every visual claim here is a
computed-style or geometry measurement. The interface needs a human to look at it.

This applies to the map too, and more sharply: the map is a **new** surface nobody has
seen. When Agent 2 delivers it, the screenshots go to the user and visual approval stays
**pending** until a human looks. A green test suite does not approve a design.

The round-7 demoed commit was never confirmed - `b06206c` is the best candidate, and the
stale-server mechanism explains the symptom on it without requiring a code defect. That
is an inference, not a fact, and it no longer blocks anything.

## Honest limitations

- No live flight data, no authorised access. The board is demo data and labelled so.
- **0 real FRA departures were fetched.** See `docs/FLIGHT-DATA.md` §6.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- No screen-reader session, no real device, no 200% zoom, no second browser.
- **No agent has assessed the interface as an image.**
- **Map data is not complete and will not claim to be.** 41 gate pins is what the public
  map drew at default zoom, not every gate Terminal 1 has. Places with a known floor but
  no confirmed coordinates stay searchable and offer the official link instead of a pin -
  that gap is expected, not a defect to paper over.
- **Opening hours are not shown for map places** unless a dated source states them for
  that exact place. The official map's live "Open/Closed" comes from a service we may not
  call, so a copied status would decay into a lie.
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.