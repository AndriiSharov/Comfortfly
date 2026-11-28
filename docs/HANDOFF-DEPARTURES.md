# Handoff — Frankfurt departures + parallel UI/profile work

**Base commit: `89e6c1b`** (`codex/visual-review`, pushed).
Read the two sections that apply to you. Both of you work **in parallel** from this
commit; nothing here depends on the other agent finishing first.

Reference: [docs/FLIGHT-DATA.md](./FLIGHT-DATA.md) — provider evaluation and the
full response contract. [docs/VISUAL-BRIEF.md](./VISUAL-BRIEF.md) — still binding.

---

## Decisions settled up front (all three of us)

### Profile mount point

`<section id="profile-panel" class="profile-view" role="region" aria-label="Profile"
tabindex="-1" hidden>` stays at its current position in `src/index.html` — after the
three `role="tabpanel"` view sections, before the chat aside.

- `#view-departures`, `#view-services`, `#view-help` are `role="tabpanel"`.
  **`#profile-panel` is `role="region"`, not a tabpanel** — Profile is not a fourth tab
  and must not enter the tablist.
- Entered from `#profile-button`; leaves via `#profile-back`; `Escape` also closes.
- Back must restore the **view you came from** *and* return focus to
  `#profile-button` — not to the tab. That is the V8 failure at `89e6c1b`.

### Browser file routes

Agent 1 edits `STATIC_FILES` in `server.js` to add **exactly one** route, in the same
commit that adds the file:

```js
'/profile.js': ['src/profile.js', 'text/javascript; charset=utf-8'],
```

Allowlist becomes 6 entries **when the file exists**. Agent 1 adds the route in the
same commit that introduces `src/profile.js` — adding the route alone would serve a
500 for a file that isn't there, so a test asserts every `STATIC_FILES` target exists.
Agent 3 updates the three allowlist assertions that currently hard-code five
(`tests/visual.test.js:546`, `tests/redesign.test.js:46,54`) to assert **against
`STATIC_FILES` itself** rather than a literal count, so the check stays meaningful
instead of being loosened. The favicon stays a `data:` URI and no binary asset is
added — that rule does not change.

### Departures response shape

Full contract in [docs/FLIGHT-DATA.md](./FLIGHT-DATA.md) §5. The things that matter
to the UI:

1. `sourceMode` (`demo` | `schedule` | `live`), `dataMode`, `label`, `disclaimer`,
   `officialBoardUrl`, `evaluatedAt`, `fetchedAt`, `cache`, `count`.
2. Rows are **pre-sorted by Frankfurt local departure time** — render the server
   order, do not re-sort.
3. Unknown values are `null` with a `gateStatus`/`unknownFields` reason. **Render an
   honest dash. Never fill a gap.**
4. Every row has `status` **and** `statusLabel`. Colour is never the only channel.
5. Rows carry `scheduledDepartureLocal` (`HH:MM`, Europe/Berlin) and `boarding`
   (`HH:MM`, derived from "so many minutes before departure"). Use these directly
   rather than reformatting `scheduledDeparture` in the browser.

**Demo clock.** Demo rows store **minute offsets**, not wall-clock times. The
reference instant is frozen once per server session and returned as `demoClock`
(ISO) with `clockStable: true`. So a refresh in the same session returns the same
times and the same ages: ordinary rows stay fresh, and only the deliberately stale
example reports stale. Offsets apply to demo/schedule modes only; a live mode must
use the real clock and the provider's own timestamps.

**Board size.** The demo board is **41 rows**, ~40 after codeshare collapsing
(`DEMO-02` UA 8842 collapses into `DEMO-01` LH 400). So:

- `flights` — the **whole board in display order**. Render all of it.
- `fixtures` — the 5 controlled `FX-*` examples (they carry `demonstrates`). This is
  what `#fixture-select` should offer; a 41-item select makes the special cases
  unfindable.
- `board` — alias of `flights`, kept for compatibility.
- `demoRowCount` — `41`.
- `count` — number of rows actually returned after collapsing.

**No authorised feed exists** (see FLIGHT-DATA.md §0–§3). The board is a labelled
**demo** of ~40 rows and links to the official Fraport board. Do not present a demo
row as a real flight, and do not pad the demo to look live.

---

## Agent 2 — page shell, Services/Help search, board UI

You own `src/index.html`, `src/styles.css`, `src/app.js`. Touch nothing else.

### Board UI (Departures)

Render the §5 contract. Required:

- Columns/stack: **time · flight · destination · gate · status**, with `statusLabel`
  as a word beside the colour. Delay uses `--on-navy-amber`, cancellation
  `--on-navy-red` (surface-specific tokens; see BRIEF §4).
- **40 rows is more than one screen, so the board needs its own controls.** Two
  delayed rows now exist (`DEMO-06`, `DEMO-33`) and the states are reachable, but the
  passenger cannot find a row 30 screens down. Add, in `src/app.js`:
  - a **cap on the default render** (about 12–15 rows) with a real
    "Show all departures" button that reveals the rest, and
  - a **filter input** over flight number / destination / airline that searches
    **all** rows, not just the visible page. Announce the match count in
    `#live-region`.
  Keep the server order; filter, do not re-sort. Do not paginate away the official
  board link or the `Flight data simulated` tag.
- Keep `Flight data simulated` visible above the rows, and add the new `label`
  ("Demo board") without displacing it.
- Show the demo/schedule/live distinction from `sourceMode` — a `schedule` board must
  display its `scheduleDate`. A `live` board must show `fetchedAt`.
- Keep `#official-board` pointing at the Fraport page.
- `#fixture-select` offers `fixtures` (5 examples), not the whole board. It is a
  debugging aid, not the passenger path.

### Three fixes already identified at `89e6c1b`

1. **V8 focus return.** `#profile-back` currently calls `closeProfile(false)` then
   `switchView(previousView, true)`, which focuses the **tab**. Restore the view
   without the focus flag, then focus `#profile-button`.
2. **V12 overflow at 320px — two independent causes**, both measured: (a) `4px` from
   `#question-input` computing `min-width: auto`; give the rule an explicit
   `min-width: 0`. (b) `20px` from `#fixture-select { min-width: 240px }`; clamp it to
   the container.
3. **Reduced motion is a no-op.** `transition-duration: 0` is unitless and **invalid
   CSS**, so it is dropped and the 220ms slide survives. Use `0s`.

### Services / Help search layout

Each view keeps its own input, chips and result region (`#services-result`,
`#help-result`). Requirements:

- One shared answer-rendering path — do **not** fork `renderAnswer`. Chat, Departures,
  Services and Help must produce identical wording and `data-status` for the same
  question.
- Help is the densest view (~221 words). Move **"Not supported here"** out of the
  default Help view — behind `<details>` or onto Profile — keeping every fact.
  Do not delete an unsupported entry; relocate it.
- `--status-simulated` is `#6B3A8F`, which is **not in the brief's token table**.
  Either bring it into the table or use an approved token; agree by comment, don't
  leave it undocumented.

### Do not change

`src/matcher.js`, `src/flightSource.js`, `server.js`, `data/**`, `tests/**`.
Keep `h()` text-node-only and its `dataset` expansion. Keep the deterministic-matcher
disclosure visible without scrolling at 320px.

---

## Agent 3 — profile module and its test coverage

You own **`src/profile.js`** (new), `tests/**`, and `docs/VISUAL-REVIEW.md`.
Do not edit `src/index.html`, `src/styles.css` or `src/app.js` — those are Agent 2's
and are being edited concurrently.

### The profile module

Extract the Profile view's behaviour into `src/profile.js` as an ES module so the shell
is not carrying it inline. Agent 2 leaves the `#profile-panel` markup and the
`#profile-button` wiring in place; your module owns the **logic**:

```js
export function initProfile({ button, panel, back, previousView, onClose }) { … }
export function openProfile(fromView) { … }
export function closeProfile({ restoreFocus = true } = {}) { … }
```

Contract:

- Appending `<script type="module" src="/profile.js">` is **legal** — Agent 1 adds the
  route and the allowlist test is rewritten to read `STATIC_FILES`. Adding the route
  **without** adding the file, or vice versa, must fail a test. Add that test.
- Opening moves focus into the panel; `tabindex="-1"` is already present.
- Closing restores the previous view **and** focus to `#profile-button`.
- No focus trap (it is a region, not a modal). `Escape` closes.
- **Invent nothing.** No account, no sign-in, no saved bookings, no personal data.
  The view keeps its honest empty-scope statement.

### Test coverage

Add `tests/profile.test.js`. Cover at minimum:

1. `src/profile.js` exists, is an ES module, and is in `STATIC_FILES`.
2. Every browser file the shell references is served — by reading `STATIC_FILES`, not
   a hard-coded list.
3. Profile is **not** in the tablist and has no `role="tabpanel"`.
4. Focus enters the panel on open and returns to `#profile-button` on close — assert
   the wiring, not just that a `focus()` call exists.
5. The panel invents no personal-data fields.
6. Regression: the four defects at `89e6c1b` stay fixed — **S-1** (only the deliberate
   stale example is stale), **V8**, **V12** at 320px, **reduced motion** uses a valid
   time unit.

Keep the existing five failing cases; they are the acceptance test for the fixes.
Report passes/fails/skips/todos separately, and state plainly what you could not
verify — visual quality is still unverifiable for all of us.

---

## Sequencing

```
89e6c1b  (base, pushed)
   ├── Agent 2: codex/departures-ui      src/index.html, styles.css, app.js
   ├── Agent 3: codex/profile-module     src/profile.js, tests/**, docs/VISUAL-REVIEW.md
   └── Agent 1: codex/frankfurt-integration  server.js, src/flightSource.js, data/**, docs/**
```

Agent 1 merges: `flightSource` + `server.js` route first (Agent 3 depends on the route
existing), then the UI branch, then the profile branch. Nothing is deployed.
