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
