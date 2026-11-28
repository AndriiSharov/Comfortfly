# Agent 1 status

Owner: Agent 1. Updated: 2026-11-28 (round 7).

## Current stage

Release blocker **reproduced, root-caused and fixed** on `codex/regression-fix`
(off `b06206c`). The release itself is **still pending a human**, for one reason only:
no agent in this environment can view an image, so visual approval is unowned.

## The report was correct and the tests were not evidence against it

The user said no buttons respond and the departure board is empty, and to treat it as
a blocker despite 111 passing tests. Both halves were one bug.

**Root cause.** `server.js` keeps its servable-file list in a module constant. A
server started before `src/profile.js` was added keeps the old list, so
`GET /profile.js` returns 404. `app.js` imported it **statically**, and a failed
static import means the whole entry module never executes. No handlers attached, and
the board fetch never ran - which is precisely the two reported symptoms.

**Why the suite could not see it.** Three suites read `server.js` as text;
`tests/server.test.js` spawns a *fresh* server. A fresh process always has the
current list. Nothing exercised a long-lived process with a stale one. The tests were
not weak, they were pointed at the wrong thing - a process-lifetime bug tested only by
fresh processes.

## What I changed

- `src/app.js` - dynamic import of the profile module with `.catch(() => null)` and
  guarded calls; a single `reportBoardUnavailable()` path that keeps the official
  Frankfurt link and invents nothing; the flights fetch inside `try/catch`; boot fails
  loudly on a non-ok content response instead of parsing a 404 body.
- `server.js` + **`src/routeCheck.js`** (new) - startup audit of the shell's
  same-origin references against the allowlist, warning that names the route and the
  remedy. Deliberately not served to the browser.
- `src/index.html` - `<noscript>` route to the official board; profile script on its
  own line so a failure there cannot take `app.js` with it.
- `src/styles.css` - `[hidden] { display: none !important }`, restoring a rule that
  existed in `689f0bf` and was lost in `8ecbaa5`.
- **`tests/startup.test.js`** (new, 15 tests) - the guard.

## Second defect found by driving the failure, not by reading the code (R-4)

With `/api/flights` forced to 502, the script correctly set `hidden` on the example
picker, but `.fixture-picker { display: flex }` outranks the UA `[hidden]` rule, so an
empty picker stayed on screen beside the error message. This is a **regression** from
the visual rebuild, not a new bug, and no attribute-reading test could catch it.

## Test state

**126 tests: 126 pass, 0 fail, 0 skip, 0 todo** (was 111/111 while the demo was dead).

Proof the new tests are load-bearing, not decorative: 7 of the first 12 startup tests
fail on `b06206c`, and both `[hidden]` tests fail on an unmodified copy of `src/`.
I verified both by running them against untouched copies rather than asserting it.

## Browser checks actually performed

Clean checkout, server on 4179, real clicks, desktop 1280x900 and mobile 375/320:

- Departures -> Services -> Help -> Departures: view swaps, `aria-selected` tracks.
- Profile: opens, focus lands on `#profile-panel`, Back returns focus to
  `#profile-button`, Departures restored. Escape also closes.
- Ask AI: opens with focus in the composer, answers from the same card set as the
  page (`data-status="verified"`), "Show sources" expands to 4 dated official links
  plus the verify route, Escape returns focus to the launcher.
- Search `EK 46` (row 24, past the 12-row cap): 1 row, `22:06 ... B41 On time`.
- Clear -> 12 of 40; Show more -> 40 rows, "Showing all 40 departures."
- Forced 502 and forced network abort: explicit message naming the cause, 2 visible
  official links, 0 rows, picker and Show-more hidden, tabs still work.
- No page errors and no horizontal overflow at any of the three widths.

## Still unverified

- **Visual approval.** No agent can view the screenshots. A human needs to look.
- Screen readers, real devices, 200% zoom, browsers other than bundled Chromium.
- Which commit the user actually demoed. `b06206c` matches "111 passing tests"
  exactly and the stale-server mechanism explains the symptom on it - but that is an
  inference I cannot confirm from here.

## Not deployed