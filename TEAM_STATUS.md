# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: round 13 - Agent 2's map module is mounted and verified; the native map still
draws no pins, for a rights reason, not a data one.**

The first map release covers **Terminal 1, Levels 1 and 2**. **62 verified place records
are committed and served** by `GET /api/places`. None of them carries a coordinate:
Fraport's Legal Notice reserves reproduction of its map content, so the 41 measured gate
offsets were **withdrawn** and a later branch that re-added them was **not merged**.

The Map tab is a real, fourth tab. It now renders Agent 2's `src/map.js` - floor
switcher, search, dynamic icons, place details, shared URLs - and falls back to the shell
directory in `src/app.js` if that module fails to load. Answers in Services, chat and
saved guidance carry "Show on map" for the five places their own sources support, with a
chooser that names floor and area when more than one matches, and Back returns to the
exact answer.

Read `docs/map/HANDOFF.md` before writing any map code, then `docs/map/EVIDENCE.md`
R1-R8 for why there are no pins.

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
**statically**. An ES module whose static import fails never executes at all - so no
event handler was ever attached *and* the board fetch never ran. One 404 caused both
reported symptoms.

### Why 111 passing tests were green

Three suites read `server.js` as **text**; `tests/server.test.js` **spawns a fresh
server** from the same checkout. A fresh process always has the current list. Nothing
observed a long-lived process whose list had gone stale, which is the only condition
that reproduces the bug. The gap was the *shape* of the tests, not their number.

### The same lesson, second time (round 13)

Mounting Agent 2's module kept 187 tests green while the integrated map was broken five
different ways - a shared URL opened the wrong tab, the skip link wiped the selected
place, Back left a stale hash, a duplicate element id attached the search listener to
the wrong node, and two complete map interfaces rendered at once. Every one is a runtime
interaction between two units that each pass alone. They were found by opening the page
and clicking, not by reading test output. `HANDOFFS.md` round 13 records each cause.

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
| Automated tests | **222 total: 222 pass, 0 fail, 0 skip, 0 todo** |
| Real FRA rows fetched | **0** |
| Map scope | Terminal 1, Levels 1 and 2. Terminal 2 has no floor plan on the official map. |
| Map places | **62 records** (`data/places/`), 14 on Level 1 and 48 on Level 2 |
| Records with a published position | **0.** 41 gates are `position-withheld`, 21 services are `area-only` |
| Map module | **Mounted.** `src/map.js` + `src/map.css` from Agent 2, served and linked; the shell directory is the fallback |
| Gate directory | 41 named gates - 7 on Level 1, 34 on Level 2 - each with its own verified `?poi=` link |
| Gate coordinates | **withdrawn** - `data/map/gates.t1.json` was removed on rights grounds (EVIDENCE R2), and Agent 3's branch that re-added it was not merged |
| Integrated commit this round | see `git log -1` on `main` |

## Branches

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/map-coordination` | `server.js`, `src/app.js`, `src/index.html`, `src/styles.css`, `data/schema/*`, `data/map/*`, `docs/map/**`, shell/integration tests |
| Agent 2 | `codex/map-ui` | `src/map.js`, `src/map.css` - new files only (**merged**) |
| Agent 3 | `codex/map-data` | `data/places/*.json`, `research/map-*.md` (**research merged; geometry withheld**) |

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

This applies to the map sharply: Agent 2's map is a **new** surface nobody has seen. It
is mounted and functionally verified, and visual approval stays **pending** until a
human looks. A green test suite does not approve a design.

**Rights decision outstanding.** Native pins need written permission from Fraport. The
positions are already measured and correct to about a pixel; the block is legal, and no
amount of engineering clears it. OSM was checked as the alternative and does not cover
the building.

## Honest limitations

- No live flight data, no authorised access. The board is demo data and labelled so.
- **0 real FRA departures were fetched.** See `docs/FLIGHT-DATA.md` section 6.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- No screen-reader session, no real device, no 200% zoom, no second browser.
- **No agent has assessed the interface as an image.**
- **Map data is not complete and will not claim to be.** The 41 gates are the ones the
  public map drew at default zoom, not every gate Terminal 1 has. Every place stays
  searchable and offers the official link instead of a pin - that is deliberate, not a
  defect to paper over.
- **No place on the map has a published position, and that is a rights decision.**
  Fraport's Legal Notice excludes reproduction of its map content without written
  permission, so the measured gate offsets were withdrawn rather than shipped. Pin
  coordinates blocked by copyright is a different thing from pin coordinates we failed
  to collect; the ledger states which (EVIDENCE R1-R2).
- **OpenStreetMap was checked as an alternative source and does not cover what we
  need.** The licence is fine (ODbL), but of 177 ways on Levels 1-2 only **28 carry a
  name**, and only **2 of our 21 service places** have any OSM counterpart. **Zero of
  71 gates sit inside a mapped indoor surface**, so OSM cannot serve as a background
  either. OSM also disagrees with Fraport on **3 of 34** shared gate floors, so its
  floor numbers must never be trusted unverified (EVIDENCE R5-R8). Agent 3's further
  OSM research on `codex/map-data` reaches the same conclusion; it is a research note
  and is not merged.
- **Opening hours are not shown for map places** unless a dated source states them for
  that exact place. The official map's live "Open/Closed" comes from a service whose
  reuse is reserved, so a copied status would decay into a lie.
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.