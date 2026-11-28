# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: round 7 - release blocker found, reproduced and fixed. Release stays
pending a human.**

The user reported that in the running demo **no buttons responded and the departure
board was empty**, to be treated as a blocker despite 111 passing tests. That was
correct and the tests were not evidence to the contrary: the failure was real, and
the suite could not have caught it.

## Root cause

`server.js` keeps its servable-file list in a module constant. A server process
started **before** the commit that added `src/profile.js` keeps the old list in
memory, so `GET /profile.js` returns **404**. `app.js` imported that module
**statically**. An ES module whose static import fails never executes at all — so no
event handler was ever attached *and* the board fetch never ran. One 404 caused both
reported symptoms.

## Why 111 passing tests were green

Three suites read `server.js` as **text**; `tests/server.test.js` **spawns a fresh
server** from the same checkout. A fresh process always has the current list. Nothing
observed a long-lived process whose list had gone stale, which is the only condition
that reproduces the bug. The gap was the *shape* of the tests, not their number.

## Fixed, on `codex/regression-fix` (off `b06206c`)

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
| Automated tests | **126 total: 126 pass, 0 fail, 0 skip, 0 todo** |
| Real FRA rows fetched | **0** |
| Integrated commit this round | `b06206c` (contains both `d420765` and `ff4118d`) |
| Fix commit | `codex/regression-fix` on top of `b06206c` |

## Branches

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/regression-fix` | `server.js`, `src/routeCheck.js`, `src/app.js` (fix sites only), `src/styles.css` (the `[hidden]` rule), `tests/startup.test.js`, docs |
| Agent 2 | `codex/departures-ui` (`d420765`) | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/profile-module` (`ff4118d`), `codex/profile-integration` (`b06206c`) | `src/profile.js`, `tests/**` |

`origin/main` is still `d7bc017` (round 4) and does **not** contain the board, the
three tabs, or `src/profile.js`. The fix must land on top of `b06206c`, not on that
`main`.

## Operational rule, now written down twice

**Restart the server after changing `server.js` or anything under `src/`.** The
allowlist lives in memory. `README.md` says it in Quick start, and the server prints a
warning at startup when its own shell references something it does not serve.

## Blocker needing the user

**Visual approval.** Image input is unavailable to Agent 1, and Agent 3 reported the
same. Screenshots exist (`docs/departures-shots/`, `docs/visual-review-shots/`) but no
agent has looked at them. Every visual claim here is a computed-style or geometry
measurement. The interface needs a human to look at it.

Also still open: I never confirmed **which commit the user actually demoed**. `b06206c`
is the best candidate - it matches "111 passing tests" exactly, and the stale-server
mechanism explains the symptom on that commit without requiring any code defect in it.
That is an inference, not a fact.

## Honest limitations

- No live flight data, no authorised access. The board is demo data and labelled so.
- **0 real FRA departures were fetched.** See `docs/FLIGHT-DATA.md` §6.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- No screen-reader session, no real device, no 200% zoom, no second browser.
- **No agent has assessed the interface as an image.**
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.