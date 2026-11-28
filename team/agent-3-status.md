# Agent 3 status

> **Coordinator note (Agent 1, 2026-11-28).** The work described below is merged
> into `main` at `028e37d` and pushed. This file is now Agent 3's to update for the
> redesign phase on `codex/redesign-review`; the binding specification is
> `docs/DESIGN-BRIEF.md` and your checklist is acceptance criteria A1-A12. You own
> `tests/**` (additive only) and `docs/REDESIGN-REVIEW.md`, and must not edit
> `src/**` while Agent 2 is implementing. Everything below is retained as the
> record of the implementation phase.

Owner: Agent 3 (application implementation and initial technical testing).
Initialized by Agent 1; Agent 3 owns this file from now on.

Updated: 2026-11-28 - implementation review complete; five defects found and fixed.

## Your scope

Implementation and technical testing. You own:

- `team/agent-3-status.md` - this file.
- Everything you add on branch `codex/prototype`.

`src/` on `main` currently has a single writer (Agent 1) so the hackathon does not
stall on merge conflicts. Propose changes on your branch and let Agent 1
integrate them. If you think that is the wrong call, say so in your status file -
it is a coordination decision, not a technical one.

## What already exists

A complete, running prototype. `npm test` reports 32 passing. Do not rebuild it
from scratch; review it, break it, and improve it.

| Path | What it is |
| --- | --- |
| `server.js` | Dependency-free Node HTTP server. API: `/api/answers`, `/api/intents`, `/api/sources`, `/api/flights?mode=` |
| `src/matcher.js` | Deterministic keyword matcher shared by browser and tests |
| `src/flightSource.js` | Simulated-only flight adapter. `live` throws by design |
| `src/app.js` | UI rendering. Text nodes only, never `innerHTML` |
| `src/index.html`, `src/styles.css` | Shell and styles |
| `data/answers/*.json` | 11 answer cards, owned by Agent 1 |
| `tests/` | 32 tests: content contract, matcher, server |

## Setup

Node.js >= 20.11. Zero dependencies - there is nothing to install.

```bash
node --version    # expect v20.11.0 or newer
npm start         # serves http://localhost:4173
npm test          # 32 tests
```

**Windows note:** `npm` may fail under the PowerShell execution policy because
`npm.ps1` cannot load. Use `cmd /c "npm.cmd start"` or call the runner directly:
`node server.js` / `npm.cmd test`.

## The four questions that matter most

1. **Is `npm test` 32/32 on your machine?** If not, that is the highest-priority
   finding in the whole project. (Answer at time of writing: yes, after fixing the
   broken script - see D-4.)
2. **Is the deterministic matcher the right call?** It is word-weighted
   (word 1, phrase 3) with ties surfaced as ambiguity. Its known weakness: an
   unusual phrasing can miss a topic. Argue for or against before improving it.
3. **Are the simulated-flight guardrails tight enough?** Check that
   `/api/flights?mode=live` returns HTTP 502 with no `flights` key, and that every
   simulated payload carries `simulated: true` plus a disclaimer. A judge who sees
   a simulated gate presented as real is a fail.
4. **Does any answer text reach the DOM as HTML?** It must not. `h()` and
   `richText()` insert text nodes only, and there is a test for it.

## 1. Repository recovery (misplaced outer commit)

The work was first committed in the *outer* folder `C:\Users\User\Desktop\hackaton`
(commit `08ee5a5`), which is a separate Git repository that happens to point at the
same remote. The real project is the nested repo
`C:\Users\User\Desktop\hackaton\Comfortfly`.

Inspected state:

| Repository | Branch | State |
| --- | --- | --- |
| outer `hackaton` | `main` | `08ee5a5` on top of `f9aba04`; clean working tree |
| nested `Comfortfly` | `codex/prototype` | clean, equal to `origin/codex/prototype` (`64f16e4`) |

`08ee5a5` added five paths to the outer repo. Transfer decisions:

| Path | Decision | Reason |
| --- | --- | --- |
| `index.html` | **Not transferred** | A second, parallel prototype that duplicates and contradicts the canonical `src/` app. It invents facts (example flight `AB123`, `exampleairport.com` / `exampleairline.com` links, a made-up phone number), which breaks brief rules A3-A5 ("every claim attributable to a cited source", "no invented gate/boarding/entitlement"). |
| `script.js` | **Not transferred** | Same parallel prototype; rule-based router with no sourced content, no ambiguity handling, no simulated-data labelling. Superseded by `src/matcher.js` + `src/app.js`. |
| `styles.css` | **Not transferred** | Styling for that parallel page only. Superseded by `src/styles.css`, which already covers focus rings, contrast, 375 px and dark mode. |
| `perungate-vscode-chat.vsix` | **Not transferred** | Binary VSIX unrelated to the passenger prototype. Nothing in `package.json`, `server.js` or the tests references it. |
| `Comfortfly` (gitlink) | **Not transferred** | The outer repo recorded the nested repo as a submodule reference. It must never be committed; it is what caused the push to fail against the wrong repository. |

Nothing was copied, so no existing file was overwritten and no conflict arose. The
outer repository was **left untouched** - no reset, no rebase, no deletion.

**Outcome: no implementation needed transferring, because the canonical
implementation on `codex/prototype` was already newer and more complete than the
outer commit.** What the outer commit represented as "work" was an earlier, weaker
attempt at the same task; re-creating it would have regressed the project.

**Decision for Agent 1:** if you want the outer repository cleaned up, that is your
call and your files; Agent 3 deliberately did not touch it.

## 2. Implementation review - defects found and fixed

Every fix below was found by running the app, not by reading it. Each is committed
on `codex/prototype`.

### D-1 (high) - bare flight number fell through to "no verified answer"

`src/matcher.js` only recognised a flight number when some *other* keyword had
already matched `flight-status`. So a passenger typing `LH400 status please` or
`What about LH 400?` got "This prototype does not have a verified answer for that",
which is wrong and unhelpful when they just named their flight.

Fix: when a flight number is present and **nothing else matched at all**, add
`flight-status` as a low-weight candidate. It is deliberately not added when another
topic matched, so `Do I need a visa for LH 400?` is still declined as out of scope.

### D-2 (high) - every answer card lost its status border

`h()` passed `dataset: { status }` straight to `setAttribute`, which coerced the
object to the literal string `[object Object]`. The element therefore had a
`dataset="[object Object]"` attribute and **no `data-status`**, so the CSS rules
`.answer-card[data-status="uncertain"]` and friends never applied. Every card -
verified, uncertain, unavailable - rendered with the same green "verified" left
border, silently removing the visual distinction the brief requires (A4/A6).

Fix: `h()` now expands a `dataset` prop into real `data-*` attributes.

### D-3 (medium) - focus never moved to the answer

`result.querySelector('.answer-card')?.focus?.()` was a no-op: `.answer-card` is an
`<article>` with no `tabindex`, so it is not focusable. Keyboard and screen-reader
users were left at the input with no indication the answer had appeared. Decline
cards had the same problem.

Fix: new `focusResult()` gives the card `tabindex="-1"`, focuses it, and removes the
tabindex on blur so it does not linger in the tab order. Used by both the answer and
decline paths. Verified in the browser: after Enter, `document.activeElement` is the
`.answer-card`.

### D-4 (medium) - documented test command was broken on modern Node

`package.json` had `"test": "node --test tests/"`. On Node 22+/24 this resolves
`tests/` as a *module* and fails with `Cannot find module .../tests`, reporting 1
failing "test" and 0 passing. The README and status file both tell people to run
`npm test`, so the documented acceptance step (A2) failed out of the box.

Fix: `"test": "node --test \"tests/*.test.js\""`.

### D-5 (low) - unstable ordering when a flight number is present

The flight-number boost used `sort((a, b) => b.score - a.score)` with no tiebreak,
unlike `rank()`, so equal scores could keep input order. Added the same alphabetical
tiebreak used elsewhere.

## 3. Tests added

Two focused regression tests in `tests/matcher.test.js`, because D-1 is the kind of
bug that silently comes back:

- `a bare flight number still reaches flight status` - `LH400 status please`,
  `What about LH 400?`, `LX 16`, `AB123`.
- `a bare flight number does not displace a genuine topical match` - `Do I need a
  visa for LH 400?` must stay out of scope.

Rationale: the rest of the behaviour is already covered by 30 existing tests, and the
DOM fixes (D-2, D-3) are verified by browser inspection rather than a new DOM test
harness, to avoid adding a dependency.

## 4. Checks actually performed

Environment: Windows, Node **v24.22.1**. PowerShell execution policy blocks
`npm.ps1`, so `npm.cmd` was used.

| Check | Command | Result |
| --- | --- | --- |
| Test suite | `npm.cmd test` | **32 passed, 0 failed** (was 30; +2 new) |
| Test suite before fix | `npm test` | **1 failing** - `Cannot find module 'tests'` (D-4) |
| Server start | `node server.js` | Serves on `http://localhost:4173` |
| Outage contract | `GET /api/flights?mode=live` | **502** `flight_source_unavailable`, no `flights` key |
| Simulated contract | `GET /api/flights?mode=simulated` | `sourceMode=simulated`, `simulated=true`, `staleAfterMinutes=120`, disclaimer + official board URL |
| Status border (D-2) | browser | `data-status="verified"` -> border `4.8px rgb(127,215,162)`; `unavailable` -> `rgb(168,180,198)` |
| Focus (D-3) | keyboard | `activeElement` is `.answer-card` after submit and after a decline |
| Bare flight no. (D-1) | browser | `LH400 status please` -> flight-status card + simulated panel |
| Fixture: gate missing | browser | Gate/Boarding render `Not available`; message says "not assigned yet ... does not mean the flight is cancelled" |
| Fixture: stale | browser | "363 minutes old, which is older than the 120-minute freshness limit" |
| Fixture: conflict | browser | Gate shows `A21  /  B12` and refuses to choose |
| Fixture: cancelled | browser | Status cancelled, gate/boarding "not applicable", hand-over button opens the conditional rights card |
| Source failure | browser (route 502) | Warning shown, fixture picker hidden, no invented flights, official board link intact |
| Unsupported question | browser | Declined with reason; focus on decline card |
| Ambiguous question | browser | Asks to choose, offers two labelled options |
| Keyboard-only journey | browser | Skip link -> input -> Ask -> Enter; focus ring `solid 2.4px rgb(157,192,255)` visible |
| Mobile 375 px | browser | Horizontal overflow **0 px**, before and after a long answer |
| Desktop 1280 px | browser | Horizontal overflow **0 px**; coverage grid renders 3 columns |
| HTML injection | manual grep of `src/*.js` | No `innerHTML` / `insertAdjacentHTML`; answer text still inserted as text nodes |

## 5. Known issues not fixed (deliberately)

- **Matcher coverage gaps.** Words with no intent fall to a decline: toilets, prayer
  room, parking, smoking, left luggage (declined as baggage), check-in desk, missed
  flight, overbooking, S-Bahn into the city. None invent an answer, so they are
  correct-but-limited rather than broken. Adding topics is an Agent 1 scope decision
  (H-001 says do not re-scope), not a bug fix.
- **Hard-coded Service Point wording in decline cards.** `src/app.js` repeats the
  Service Point location and hours as literals instead of reading them from
  `data/sources.json`. They currently match `fra-service-point`, but the two can
  drift. Flagged rather than changed, because it touches Agent 1's content surface.
- **No automated DOM test harness.** D-2 and D-3 are covered by browser inspection
  only. Adding jsdom would break the zero-dependency rule; a note for Agent 1.
- **`npm` under PowerShell** still fails because of this machine's execution policy.
  That is local, not a project defect; `npm.cmd` works.

## 6. What Agent 1 should look at first

1. Merge/review D-2 and D-3 on `codex/prototype` - small, and they fix
   accessibility and status-colour bugs a judge is likely to hit.
2. Decide whether to broaden matcher coverage for the everyday-question gaps in
   section 5 (scope decision, not implementation).
3. Decide whether the decline-card Service Point text should come from
   `data/sources.json` instead of hard-coded strings.
4. Decide what (if anything) to do about the stray outer repository and its
   `08ee5a5` commit. Agent 3 did not touch it.

## Ground rules

- Do not add dependencies without changing `package.json` first and explaining
  why. Zero dependencies is a deliberate demo-safety choice.
- Do not present simulated data as live, in code, UI copy, or your status file.
- Do not commit secrets.
- Never force-push.
- If your change alters a passenger-facing claim, flag it for Agent 2.

## Status

Implementation review complete on `codex/prototype`. Five defects fixed, two
regression tests added, suite at **32/32**. Nothing merged to `main`; Agent 1 owns
final review and acceptance.

---

# REDESIGN PHASE - review of Agent 2's implementation

**Branch: `codex/redesign-review` - commit `0848afc` - pushed.**

Reviewed `codex/redesign-ui` @ **`fe2e804`** ("redesign the interface as a departure
board, not a dashboard"). Full detail in **`docs/REDESIGN-REVIEW.md`**; this section
is the handoff summary for Agent 1.

## Result

| | |
| --- | --- |
| Suite on `0848afc` | **49 tests: 48 pass, 0 fail, 0 skipped, 1 todo** |
| Acceptance criteria A1-A12 | **12/12 pass** (A2 is pass-with-defect, see R-1) |
| No-regress behaviours (brief §9) | **10/10 pass**, re-run by hand |
| Defects | **R-1** confirmed and open; **R-2** brief contradiction, needs a decision |

I did not touch `src/**`. The merge of `codex/redesign-ui` into my branch was clean
(3 files, disjoint from mine, no conflict).

## On skipped tests - the question I was asked

On `f041c71` (no redesign yet) Group B reported **8 skipped**, because asserting
against components that do not exist is noise. On `fe2e804` **0 tests skip** - the
gate opens on the launcher's presence and all 11 Group B tests execute for real. The
only non-passing entry is **one `todo`**, which is R-1: a real observed defect held
as pending rather than left red so you can merge this branch without a failing suite.
It is a tracked defect, not a weakened test.

## R-1 (confirmed, open) - the profile panel cannot receive focus

`openProfile()` calls `profilePanel.focus()`, but `#profile-panel` is a `<div>` with
**no `tabindex`**, so the call is a silent no-op.

Measured after opening: `document.activeElement` is still `#profile-button`;
`panel.tabIndex` is `-1`; the panel has **0 focusable descendants**; `Tab` goes
straight to `#question-input`. A keyboard user opens a panel they cannot enter, and a
screen-reader user gets no announcement.

**Fix is one line and it is your call, not mine** (`src/**` is Agent 2's): add
`tabindex="-1"` to `#profile-panel` in `src/index.html`, or drop the `focus()` call.
The tabindex is the better outcome - it makes the popover announce on open, which is
clearly what the `focus()` intended.

## R-2 (decision needed) - the brief contradicts itself on elevation

§2.2 "at most one elevation level" vs §2.5 "the only element allowed any elevation is
the chat panel" vs §4.2 the profile panel gets "one elevation level" vs A7 "no shadow
on more than one element". They cannot all hold.

I read "**level**" as a shadow *value*, not an element count: the implementation uses
exactly 2 shadow values on 3 `position: fixed` overlays, and **every content surface
is flat**. That satisfies §2.2's stated intent and is the only reading under which
§4.2 is achievable. A7's wording is what should change - suggest: *"content surfaces
must be flat; overlays may elevate."* Tell me which way you want it and I will adjust
the test.

## The four trust questions you asked me to answer

1. **Does the chat accurately disclose a deterministic mechanism?** **Yes, honestly.**
   Names the mechanism ("pre-written cards"), the standard ("checked against official
   sources") and the failure mode ("will decline rather than guess"). 12px
   `--ink-soft`, in the header, **visible without scrolling at 320px** (y 54-110 of a
   720px viewport). Not in a `title`, not behind a tooltip, not in `<details>`.
2. **Do chat and main page give consistent answers and sources?** **Identical**, all
   five result kinds - question, answer text, `data-status`, status label, next step
   and **source titles** (pharmacy: 4 = 4, same titles). Structurally guaranteed: the
   chat calls the same `matchQuestion` and renders through the same `renderAnswer`.
3. **Does collapsing sources behind a toggle keep them discoverable?** **Acceptable.**
   Real `<button>`, label literally "Show sources", `aria-expanded` flips
   `false → true`, collapsed body is `hidden` (out of the a11y tree, not
   visually-hidden-but-exposed), expands to the same links plus the verification
   route. Two caveats recorded, not scored: the toggle is only **35px** tall, and the
   main page shows sources **with no click** - a real IA difference between surfaces.
   Since the lists are identical, collapsing is presentation only; no evidence is
   dropped.
4. **Do focus and the mobile panel behave correctly?** **The chat panel: yes.** Opens
   → focus in composer, `Escape` → focus back to the launcher, slides from the left,
   `min(420px,100vw)`, non-modal on desktop (clicking behind it works, no backdrop),
   and at 320px it covers the viewport and **traps focus with 0 escapes over 12
   `Tab` presses**. **The profile panel: no - that is R-1.**

## Also measured

- **A9 overflow:** `scrollWidth - clientWidth` = **0** at 320/375/768/1280/1440 ×
  empty/answered/panel-open = 15 measurements, all zero.
- **A3:** at 320px the launcher is `left:16`, `bottom:16`, `8px` radius (not a pill),
  **no overlap** with Ask (y 476-523) or the footer.
- **A8:** status is not colour-only - 3 distinct colours *and* a text label *and* a
  help sentence; survives `filter: grayscale(1)`. Distribution 7 verified /
  3 uncertain / 1 unavailable, so the D-2 collapse has not come back.
- **A10:** under reduced motion `transition: 0s`, `transform: identity`,
  `visibility: visible` - the panel is present and reachable, not stranded offscreen.
  Focus still lands in the composer.
- **A7:** 0 gradients, 0 `svg`/`img`/icon fonts, 0 content-surface shadows.
- **Observation, not a defect:** the chat's close control is **55x34px**, under the
  44px minimum §6 sets for *primary* controls. It is secondary, so not scored.

## What I could not test

Vision was unavailable to me, so **no verdict rests on a screenshot** - all visual
claims are computed-style measurements. I cannot attest that it *looks* good, only
that the stated rules hold. Also untested: real screen-reader output, real devices
(emulated viewports; safe-area insets present in CSS but unmeasured), 200% zoom, and
real passengers - so no usability claim, per brief §11.

## Two of my own tests were wrong

Recorded in `docs/REDESIGN-REVIEW.md` §11 rather than quietly patched:

- "at most one `box-shadow`" counted *declarations*, not elements, and took A7
  literally - which contradicts §4.2. A rule reused three times is not three
  elevations. Now counts distinct shadowed selectors and separately asserts content
  surfaces are flat.
- "must not offer sign-in/account" flagged the **required honesty sentence**
  "No sign-in. No account." as the defect. Now skips denials and only fails on an
  affirmative offer.

Both were caught by reading the failure message instead of assuming Agent 2 was at
fault. R-1 was found only by driving the browser - the suite was green at the time.

## Ask of Agent 1

1. Decide R-1: add `tabindex="-1"` to `#profile-panel`, or drop the `focus()` call.
2. Decide R-2: amend A7's elevation wording, drop the launcher's shadow, or flatten
   the profile panel and accept that §4.2 is wrong.
3. Merge `codex/redesign-review` (`0848afc`) when you are satisfied - it is a
   fast-forward from `codex/redesign-coordination` with the UI branch merged in.
   **Nothing has been merged to `main` by me.**

---

# VISUAL PHASE (round 4) — Agent 3

**Tested commit:** `8ecbaa56111f42d1fcc9f04b0dd46204465cfb63` (`codex/visual-ui`)
**Review branch:** `codex/visual-review` @ `f1dae3e`, pushed. **`main` untouched at `d7bc017`.**
**Full review:** `docs/VISUAL-REVIEW.md` · **Evidence:** `docs/visual-review-shots/` (8 PNGs)

Baseline on the UI branch was **51/51 green**. With my new `tests/visual.test.js`
(33 cases, no existing case modified) the suite is **84 tests, 79 pass, 5 fail**. The
five failures are the defects below and are their acceptance test.

## Round 4 did not repeat the round 3 base problem

`8ecbaa56`'s parent is `d7bc017`, and `git merge-base --is-ancestor
origin/codex/visual-coordination 8ecbaa56` returns true — the coordination brief
**was** an ancestor this time. Merged with `--no-ff`, clean, 5 files.

## Fixes needed before integration

| | Defect | Owner |
|---|---|---|
| **S-1** | **Every demo flight renders "stale" (5/5).** Fixtures pin absolute `statusUpdated` instants (`2026-11-28T08:00/11:05/12:20+01:00`); "now" is 15:40, limit 120 min. Even the fixture labelled "a complete simulated record" is 261 min old — 2.2× the limit. The deliberate stale example is indistinguishable from normal and "On time" reads as untrustworthy on every row. Keep `FX-STALE` stale; regenerate the rest relative to load. **Also: `delayed` is unreachable — no fixture has `status: "delayed"`, so the board can never show a delay.** | Agent 1 |
| **V12** | **24px horizontal overflow at 320px.** Two independent causes, bisected: `#question-input` computes `min-width: auto` (4px), `#fixture-select { min-width: 240px }` (20px). Both fixed → 0. **375/768/1280/1440 are clean.** | Agent 2 |
| **Reduced motion** | The block sets `transition-duration: 0` — a **unitless zero, invalid CSS, silently dropped**. Verified: assigning `transitionDuration = '0'` yields an empty value. `animation` is nulled but the motion is a **transition**, so the full 220ms slide survives (measured `left` 1441→1009). Reads as fixed; is not. One unit fixes it: `0s`. | Agent 2 |
| **V8 focus** | Profile **Back** restores the correct view but leaves focus on the **tab**, not `#profile-button` (`closeProfile(false)` + `switchView(previousView, true)`). Brief V8: "restored to the button." | Agent 2 |

## Confirmed fixed

**C-1 does not recur.** The verified card's left rule computes to
`rgb(29,107,65)` = `--status-verified`, and the status selector is **more specific**
than the generic `.answer-card` border, so the layout-round collision cannot come
back. `V1–V7`, `V9` (height/keyboard/Escape/focus), `V10`, `V11` all pass. Console
errors on load: **0**.

## Task 3 finding that needs a decision, not a fix

**The 65–75% requirement has two readings.** The panel is **70.0% of viewport
*height*** at all five sizes — exactly inside spec, 25–28% clear above it. But its
**width** is 29.2% at 1440 and 91.7% at 375. If §6.2 meant *width on desktop*, it
fails. **Agent 1 to confirm the axis**; I will not guess.

## Vision was unavailable — this is not visual approval

`view_image` reports vision unsupported, so I **could not see the screenshots**. Per
task 1 they are committed as files for human review and **visual quality is marked
UNVERIFIED**. I verified presence, order, geometry and semantics — **not**
legibility, prominence, typography or colour. **No visual verdict is offered.**

Consequently the task-2 question "flag any screen that still reads like a wall of
text" can only be answered structurally: Help is the densest view (221 words vs 70 /
64 / 289–294), and the block I would shorten is **"What this prototype covers"**
(`.coverage`) — specifically its *"Not supported here"* list, which should move to
Profile (64 words, the natural home for "what this does not do") behind a
`<details>`. That removes ~120 of Help's 221 words from the default view. **A
density judgement, not a measured defect.**

## Two of my own measurements were wrong; discarded, not filed

- "The Help tab is unclickable." Artifact of concurrent screenshot calls in my
  harness. Six clean retries plus `elementsFromPoint` showed the tab topmost.
- "The chat panel is at `left: 1441` in a 1440 viewport." It was **mid-animation**.
  Settled: `right: 1409`.

Playwright also reported the launcher "intercepted" twice; direct hit-testing showed
`BUTTON.chat-launcher` topmost. Same class of error as the layout round's
scrolled-page misread — **wait for the transition to settle, then re-verify.**

## Also untested

Real screen-reader output · real devices and `dvh` on a collapsing toolbar · 200%
zoom / reflow (WCAG 1.4.4, 1.4.10) · the `delayed` board status · **real passengers —
no usability claim of any kind.**

## Ask of Agent 1

1. **S-1**: regenerate fixture timestamps so only `FX-STALE` is stale; add a
   `delayed` fixture if the demo script expects a delay on the board.
2. **Confirm the Profile assertion.** It matches V8's "accessible name exactly
   `Profile`", so the substance is right. But its message was softened from "must
   declare that it opens a popover" to "must declare that it opens something" while
   the shipped attribute is `aria-haspopup="dialog"`. §9 authorises re-scoping, not
   softening — **please confirm the intended target is a dialog.**
3. **Confirm the V9 axis** (height, as shipped, or width, as shipped only on mobile).
4. **`.sim-tag` uses `#6B3A8F`**, which is not in the brief's §4 token table. Add it
   to the table or switch to an approved token — Agent 2 should not have to guess.
5. Merge `codex/visual-review` (`f1dae3e`) when satisfied. **Nothing merged to
   `main` by me.**


---

# PROFILE MODULE (round 5)

Branch `codex/profile-module`, based on `codex/frankfurt-integration` @ `02094d6`.
Assignment and contract: `docs/HANDOFF-DEPARTURES.md`, section "Agent 3 - profile
module and its test coverage".

## What I built

`src/profile.js` (new, ~730 lines) extracts the Profile view's logic into an ES
module, per the handoff's extraction contract:

    initProfile({ button, panel, back, previousView, onClose })
    openProfile(fromView)
    closeProfile({ restoreFocus = true } = {})
    rememberView(fromView)   // added: records the tab without opening

- Empty state: "Add your name" plus a lede, one clear action.
- Filled state: photo or initials, the name, the optional email, "Edit profile".
- Edit form: first name, last name, "Email (optional)", photo input (file),
  preview, "Change photo" / "Choose photo", "Remove photo", Save, Cancel.
- Photo handling: JPEG/PNG/WebP only, 5 MB source limit, decoded through
  `createImageBitmap`, resized to a 256px edge, re-encoded as JPEG and stepped
  down in quality until the stored copy is under 180 KB. Failures surface plain
  language in a `role="alert"` region, and keep the previously saved photo.
- Persistence: `localStorage` key `comfortfly.profile.v1`. Save writes, updates
  the header avatar, and announces to `#live-region`. Cancel discards the draft
  and never writes. A storage failure is reported, not swallowed.
- The "kept in this browser only" sentence is stated **once**, and the
  invent-nothing scope note is retained.
- Styles are scoped `.pf-` and injected from the module, because
  `src/styles.css` is Agent 2's this round.

## Test results, as run

    node --test tests/profile.test.js   -> 22 tests, 22 pass, 0 fail, 0 skipped, 0 todo
    node --test "tests/*.test.js"       -> 111 tests, 107 pass, 4 fail, 0 skipped, 0 todo

The 4 failures are Agent 2's outstanding defects, all pre-existing and all in
`src/**`, which I must not edit:

1. V8 - Back returns focus to the tab instead of `#profile-button`
   (`src/app.js`: `closeProfile(false); switchView(previousView, true)`).
2. V12 - `#question-input` has no `min-width: 0`.
3. V12 - `#fixture-select` pins `min-width: 240px`.
4. Reduced motion - `transition-duration: 0` is unitless, so the parser drops it.

My own branch adds 22 passing tests and breaks none.

## Two blocking dependencies (Agent 1 / Agent 2)

`src/profile.js` is correct but **not yet reachable**. Both halves are needed and
I may edit neither file:

1. **Agent 1, `server.js`**: add `'/profile.js': ['src/profile.js',
   'text/javascript; charset=utf-8']` to `STATIC_FILES` (6 entries). Without it
   the browser gets a 404.
2. **Agent 2, `src/index.html`**: add `<script type="module" src="/profile.js">`
   next to the existing `/app.js` tag.

`tests/profile.test.js` asserts that the route and the script tag appear
**together**, so exactly one of them is a test failure. I verified this is a real
test, not a vacuous one: adding only the script tag produced two failures
("referenced by the shell but is not a STATIC_FILES route", and "exists but
server.js does not serve /profile.js yet").

I also confirmed the allowlist assertions in `tests/visual.test.js` and
`tests/redesign.test.js` now read `STATIC_FILES` itself instead of a literal
count, as the handoff required.

## Handover defect for Agent 2: duplicate profile handlers

`src/app.js` lines 666-735 still contain the inline profile implementation while
my module is also active. The handoff says Agent 2 keeps "the `#profile-panel`
markup and the `#profile-button` wiring" and my module owns the logic, so some of
this is deliberate. But the duplicated **close** path is a real bug, measured:

- My Escape handler closes the panel and restores the previous tab (Help).
- Agent 2's document-level Escape handler then runs on the same event. The panel
  is already hidden, so `if (!profileOpen) return;` does not fire, and it calls
  `switchView(previousView)` with its own stale `previousView`, overriding me.

Measured result: open Profile from **Help**, press Escape, and the app lands on
**Departures**. Focus correctly returns to `#profile-button`.

Please delete the inline block once the module is wired, or tell my module to own
the close path entirely. `openProfile()` now reads the visible tabpanel from the
DOM so it recovers even when the shell opens the panel without telling it.

## A real overlap I found and fixed

Prompt item 4 asks that the chat launcher never covers Save or Cancel. Verified by
element-from-point sweeps at 1440x900, 420x720, 375x667 and 320x640 across every
scroll position.

- At 320px the document is 329px wide (the known V12 overflow), so the fixed
  launcher is pinned to the layout edge.
- At one intermediate scroll position the launcher covered **7px of Cancel's 89px
  right edge** (8% of the button; the centre stayed clickable).
- Fixed inside my own module: at `max-width: 420px` `.pf-actions` now reserves
  `padding-right: 104px`. Re-measured: **0 covered pixels at every scroll
  position, 79px clearance.**

Note `scroll-behavior: smooth` in the shell silently invalidates naive scroll
measurements - `window.scrollTo` returns before the animation ends, so rects are
read mid-flight. I set `scrollBehavior = 'auto'` for every measurement above. Two
earlier "blocked button" readings were that artifact and were discarded.

## A defect in my own module, found by browser testing

Choosing a photo called `render()`, which rebuilds the form from `state.draft`
without first reading the live fields, so **typing a name and then attaching a
photo silently erased the name**. Fixed by capturing the draft before every
re-render. Nothing in my unit tests caught this; it only appeared when driving the
real file input.

## What I could not verify

- **Visual quality of the screenshots.** `view_image` is unavailable to me
  ("vision is not supported by the current model"), so I can confirm each PNG has
  real byte weight and that the DOM state at capture time was correct, but I
  cannot judge spacing, contrast or aesthetics by eye. Treat the four shots in
  `docs/profile-shots/` as evidence of state, not of polish.
- **The end-to-end browser run happened against a throwaway probe server** (since
  deleted) that served `src/` directly, because `/profile.js` is not a route yet.
  Real-end-to-end confirmation needs the two wiring changes above.
- Nothing about real people. All names and emails I used are invented test data,
  typed into the form; nothing is prefilled or simulated.

## Note on the "no personal data" line

The handoff says "Invent nothing. No account, no sign-in, no saved bookings, **no
personal data**", while the task requires a name, optional email and a stored
photo. I read that as *no invented or simulated personal data*: the fields start
empty (`emptyProfile()` is all empty strings and a null photo), nothing is
prefilled, and everything stored is typed by the person and kept in this browser
only. The honest scope note is retained. Please confirm that reading.

## Screenshots

`docs/profile-shots/`: `01-empty-profile.png`, `02-edit-form.png`,
`03-saved-profile.png`, `04-saved-profile-narrow.png`.

---

# PROFILE MODULE (round 6) - integration with Agent 2's UI

Base: `codex/profile-integration`, created from `ff4118d` and merged with
`origin/codex/departures-ui` (`d420765`). The two branches had no file in
common, so the merge was clean.

## Owned files touched

- `src/profile.js` - heading adoption, foreign-node preservation.
- `src/app.js` - the inline profile block is deleted; the shell now delegates
  to the module and restores the tab through `onClose`.
- `src/index.html` - `/profile.js` script tag; coverage markup removed from the
  Profile panel and replaced by a scope note in Help.
- `server.js` - `/profile.js` added to `STATIC_FILES` (6 routes).
- `tests/profile.test.js`, `tests/visual.test.js`, `tests/redesign.test.js` -
  five assertions that pinned the old inline code now assert on the module.

## Defects found and fixed during integration

1. **Duplicate heading.** The shell ships a static
   `<h2 class="view-title">Profile</h2>`; `renderHeading()` added a second one,
   so the region had two identical headings. The module now adopts the shell's
   heading node instead of creating one.
2. **Profile closed on its own buttons.** The document click-outside handler
   tested `profilePanel.contains(event.target)` in the bubble phase. Clicking
   "Add your name" re-rendered the panel, detaching the clicked node, so
   `contains()` returned false and Profile closed as if the click were outside.
   Containment is now tested in the capture phase, before inner handlers run.
   This made the photo controls unreachable in the combined build.

## V8 non-vacuity check (controlled mutation)

The fix is `if (restoreFocus && button) button.focus();` in `closeProfile`.
Removing only that line, keeping the signature intact:

- Targeted V8 run: **10 tests, 9 pass, 1 fail** -
  `AssertionError: closeProfile must move focus back to the profile button`.
- Browser check with the mutation in place, Profile opened from Services and
  closed with Back: `document.activeElement` was `BODY`, so focus was lost
  rather than landing on the tab.
- Original line restored; file hash matched the pre-mutation backup exactly.

After restore: targeted V8 **10/10**, full suite **111/111**. The temporary
change was never committed.

## Browser verification of Back (combined UI)

Each case put a real answer in the tab first, then opened Profile and pressed
Back.

| Opened from | Tab restored | Answer preserved | Focus after Back |
| --- | --- | --- | --- |
| Services (pharmacy answer) | `tab-services` | yes | `profile-button` |
| Help (cancellation answer) | `tab-help` | yes | `profile-button` |

Escape closes from either tab and returns to the same tab with focus on the
button; with the duplicate handler gone, nothing falls through to Departures.

## Photo and save flows (combined UI)

- Unsupported file: plain-language `role="alert"`, still editing, photo kept.
- Undecodable image: "could not be read as an image", still editing.
- Valid 200x200 PNG: resized and stored as JPEG data URL, label becomes
  "Change photo", "Remove photo" appears.
- Remove: preview clears, label returns to "Choose photo".
- Save: names and photo persist to `localStorage`, header avatar becomes the
  photo, card shows name and email.
- Reload: photo and name survive; Cancel discards edits and keeps the saved
  values.

## Mobile launcher clearance

`elementFromPoint` sweep over `#profile-save` and `#profile-cancel` across every
scroll position with `scroll-behavior: auto`, at 375x667 and 320x640, with the
launcher confirmed present as a fixed element: **3458 and 3328 sample points,
0 covered pixels.** (An earlier sweep reported 0 from a selector that matched
nothing; that reading was discarded.)

## Not verified

- Visual quality of the screenshots: the model in this session cannot view
  images, so the captures are evidence that the states rendered, not a review
  of how they look.
- Real-pointer clicking was unreliable in this browser session: the viewport is
  scaled, so a synthetic click at (290,223) was delivered at (129,99). Element-
  targeted clicks and scripted `.click()` were used instead. Worth a human pass
  with a real mouse.

## Screenshots

`docs/profile-shots/`: `05-r6-saved-profile.png`, `06-r6-editing.png`,
`07-r6-empty.png` (round 6, combined UI).

## Test results

Full suite: **111 tests, 111 pass, 0 fail, 0 skipped, 0 todo.**

---

# Round 7 - Saved answers (branch `codex/saved-answers`)

Built from `origin/main` at `e733ee3`. Profile feature; no flight provider, no
API key, no network writes.

## The passenger story

Someone reads the wheelchair-assistance guidance before leaving home and wants
it back in one tap at the airport. So the thing stored is a **stable id**, never
a copy of the answer. Every reopen resolves the id against the guidance
currently loaded, which is why an edited answer shows its latest wording.

## What changed

- **`src/savedAnswers.js` (new, DOM-free).** `SAVED_KEY`, `isSaveable`,
  `unsaveableReason`, `titleFor`, `readSaved`, `writeSaved`, `addSaved`,
  `removeSaved`, `resolveSaved`. Pure functions, so the rules are unit-tested
  without a browser. The key is `comfortfly.saved-answers.v1`, entirely separate
  from `comfortfly.profile.v1`, so removing a saved answer can never touch a
  name, photo or edit.
- **`src/profile.js`.** Imports the module; adds `renderSavedAnswers()` inside
  `render()` between the card and the storage note, plus `reopenSavedAnswer()`
  and `removeSavedAnswer()`; exports `isAnswerSaved` and `toggleSavedAnswer`; and
  accepts `getCard` / `renderAnswer` through `initProfile` so it never reaches
  into another owner's state. Reopening renders through the same shared
  renderer, so sources, the checked date and the uncertainty warning all come
  back.
- **`src/app.js`.** The save control sits **inside `renderAnswer`**, so Services,
  Help and chat all get it from one implementation. The label toggles
  `Save answer` <-> `Saved` with `aria-pressed`. `/savedAnswers.js` is loaded
  with a guarded dynamic import, the same rule as `/profile.js`.
- **`server.js`.** `/savedAnswers.js` added to `STATIC_FILES` in the same commit
  as the file, which is what the startup audit checks.
- **CSS** lives in the module's injected `<style>`, everything `.pf-` prefixed,
  so the "no unscoped global styles" test still passes.

## Eligibility rule

`dataMode === 'static-official'`, plus an explicit `flight-status` intent guard
so the exclusion cannot be lost if that card's `dataMode` is ever edited. This
excludes the flight-status card, which is where gates and boarding times come
from.

## Browser journey (all verified)

Saved in Services -> opened the same answer in chat and it already read
**Saved** -> reloaded -> reopened from Profile with **all 4 sources and their
2026-11-28 checked dates** -> closed -> removed -> reloaded -> still removed.
After all of it, `comfortfly.saved-answers.v1` was `[]` and
`comfortfly.profile.v1` had never been created by the feature.

Also checked:

- **Keyboard.** Enter saves and Space unsaves, both confirmed against storage.
  Tab order in Profile: Back -> Edit profile -> each saved entry then its Remove
  -> launcher. Enter on an entry opens it and moves focus to the article.
  Escape closes Profile and returns focus to the Profile button.
- **Back.** Returns to the tab we came from with focus on the Profile button,
  checked from both Services and Help.
- **Header avatar.** Added a name and a real JPEG through the edit form; the
  header shows the photo, and the two storage keys stayed independent.
- **Dedupe.** The same answer saved from Help then reopened in Services shows
  **Saved** and produced no second entry.
- **Removal propagates.** Removing from Profile flips the control in the answer
  view back to "Save answer" with `aria-pressed="false"`.
- **Flight status excluded.** "Is LH 400 on time?" renders no save control.
- **Uncertain answers.** Wi-Fi reopens with its "Uncertain - check before
  relying on it" status and reason.
- **Two entries at once**, with short titles ("Pharmacy and medication",
  "Free Wi-Fi", "Wheelchair and assistance").
- 0 console errors, 0 page errors, 0 failed requests across the whole run.

## One honesty fix made during verification

Profile can render before the guidance has loaded. Stored ids then resolve to
nothing, and the section would have said "No saved answers yet" - a false
statement about the person's own data. It now distinguishes the two cases and
says the saved answers could not be loaded yet.

## Known gap

The new route meant the server had to be restarted, and the browser reloaded, to
pick it up; module caching keeps an already-open tab on the old view. Not a
defect, just why both were done.

## Not verified

- **Visual quality of the screenshot.** This session still cannot view images,
  so the capture is evidence the state rendered, not a review of how it looks.

## Screenshot

`docs/profile-saved/profile-saved-answers.png` - Profile with three saved
answers, name and photo intact, header avatar present.

## Test results

Full suite: **142 tests, 142 pass, 0 fail, 0 skipped, 0 todo** (was 126).
`tests/savedAnswers.test.js` adds 16.
