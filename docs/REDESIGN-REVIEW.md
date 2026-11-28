# REDESIGN REVIEW - Ask the Airport (FRA)

Owner: **Agent 3** (testing and review).
Branch: `codex/redesign-review`, cut from `codex/redesign-coordination`.
Reviews: `docs/DESIGN-BRIEF.md` (binding) and Agent 2's `codex/redesign-ui`.
Status: **test plan written while Agent 2 implements. Results pending.**

This file is the review record, not a summary. Every acceptance criterion gets a
row with what was done, expected, actual, and a verdict. A criterion that could not
be exercised is recorded as **not tested** with the reason. Nothing is marked pass
by inference from code reading alone where a browser check is possible.

---

## 0. Rules this review operates under

1. `tests/**` is **additive only**. No existing test is deleted, skipped,
   loosened, or made conditional to accommodate the redesign.
2. `src/**` is **not edited** while Agent 2 works. Defects are recorded here and
   reported; Agent 1 decides who fixes them.
3. The pre-existing suite must be green **before** my additions are counted
   (brief A12). If it is not, that is the first finding and it is reported before
   anything else.
4. A visual claim is only made from a measured value (`scrollWidth` vs
   `clientWidth`, computed style, bounding box) or a screenshot I actually took.
   Not from reading CSS.

### Branch name note

The brief and `HANDOFFS.md` specify `codex/redesign-review` for this role. The
instruction in chat said "create your review branch" without a name. The brief's
name is used, because Agent 1 merges by that name.

---

## 1. How to reproduce everything below

```powershell
# from the repository root
git switch codex/redesign-ui          # Agent 2's branch
node --test "tests/*.test.js"         # full suite
node server.js                        # http://127.0.0.1:4173
```

Notes for this machine:

- PowerShell blocks `npm.ps1`, so use `node --test "tests/*.test.js"` directly
  rather than `npm test`.
- The server binds `127.0.0.1:4173` by default; `PORT` can be overridden.
- Zero dependencies are installed or required. There is no build step. If a test
  or check needs a browser, it is driven manually or through an existing browser
  session - nothing is added to `package.json`.

---

## 2. Baseline measured before the redesign (for comparison)

Taken from `origin/codex/redesign-coordination` (`f041c71`), i.e. the unredesigned
code. These are the things the brief says must change, recorded so "improved" is
demonstrable rather than asserted.

| Property | Baseline value | Brief requirement |
| --- | --- | --- |
| Header background | `linear-gradient(180deg, #0f2747, #14355f)` | no gradient background (2.2) |
| `box-shadow` declarations | 3+ (`.ask`, `.answer-card`, ...) | at most one elevation, chat panel only (2.5) |
| Corner radii in use | `0`, `4px`, `6px`, `8px`, `12px`, `999px` | one `8px` token (2.5) |
| Font weights in use | `400`, `500`, `600`, `700` | `400` and `600` only (2.3) |
| Status encoding | filled pill + colour | left rule + text label, one channel (2.4) |
| Profile control | none | A1 |
| "Ask AI" launcher / panel | none | A3, A4 |
| AI disclosure | none on page or panel | A5 |
| `prefers-color-scheme` | present and dark | keep working (2.4) |
| `prefers-reduced-motion` | present, global | keep and cover new elements (7) |

Baseline test suite: **32 passed, 0 failed**.

---

## 3. Gate 0 - the pre-existing suite

Run first, before any redesign judgement:

```powershell
node --test "tests/*.test.js"
```

| Check | Expected | Actual | Verdict |
| --- | --- | --- | --- |
| Pre-existing 32 tests | 32 pass, 0 fail | **32 pass, 0 fail** | **pass** |
| This branch's suite, including my additions | pre-existing green | **45 tests: 37 pass, 0 fail, 8 skipped** | **pass** |

The 8 skips are the redesign-only checks in Group B (§6). They are skipped because
the redesign is not on this branch yet; the skip reason says so explicitly. They
are not passes.

If this gate fails on `codex/redesign-ui`, the review stops there and the failure
is reported as the primary finding (brief §8, Agent 1).

---

## 4. Acceptance criteria A1 - A12

Each subsection: **method** (what I will actually do), **expected**, **actual**
(filled when exercised), **verdict**.

### A1 - Profile button, top-right, keyboard-reachable, honest accessible name

Automated (`tests/redesign.test.js`): the controls must exist in `src/index.html`
or be built in `src/app.js`, must carry the accessible name `About this session`,
and must set `aria-haspopup`.

Manual: `Tab` from the skip link to the header; confirm the profile button is
reached and shows a visible focus indicator; read the accessible name from the
accessibility tree (not from `title`), and compare it to the visible scope.

Expected: circular 40px button at the header's right edge; accessible name
`About this session`; `aria-haspopup="dialog"`; visible focus indicator.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A2 - Profile panel honesty, `Escape`, focus return

Automated: the popover copy must not offer an account; it must state that nothing
is stored; it must name FRA, the loaded topic count, `2026-11-28`, and the
simulated flight-data mode; it must disclose the deterministic matcher; and it may
not contain sign-in, settings, saved-trip, or payment affordances (brief §4.3).

Manual: open the panel with the keyboard; `Tab` through it and confirm focus
**leaves** the panel rather than cycling (not a focus trap); press `Escape` and
confirm the panel closes **and** focus is back on the profile button;
`aria-expanded` matches state; click outside closes it; clicking the button again
closes it.

Expected: anchored 320px popover, right-aligned, non-trapping, dismissed by
`Escape` / outside click / button toggle, focus returned to the button on
`Escape`, `aria-expanded` truthful, and no fabricated account features.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A3 - Launcher bottom-left, fixed, no overlap at 320px

Automated: the launcher's text is `Ask AI`; it sets `aria-controls` and
`aria-expanded`; its `bottom` uses `max(16px, env(safe-area-inset-bottom))`; its
radius is `8px`, **not** a pill (so it cannot be confused with the circular
profile button).

Manual, at exactly **320px** viewport width: measure with
`getBoundingClientRect()`:

- launcher is fixed, inset 16px from the left, above the safe-area inset;
- launcher's rect does not intersect the primary `Ask` button's rect;
- launcher's rect does not intersect the footer's text rect;
- `document.documentElement.scrollWidth <= clientWidth`.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A4 - Panel opens, slides from left, `Escape` closes and returns focus

Automated: the panel width is `min(420px, 100vw)`; motion is a 220ms `transform`
`ease-out`; the transcript carries `aria-live="polite"`; the panel declares itself
a complementary region on desktop.

Manual: click the launcher; confirm the panel appears from the **left**, focus
lands in the composer, the page behind stays visible and undimmed at >= 64rem, and
the panel is positioned `complementary` (not `dialog`) in the accessibility tree.
Press `Escape`; confirm the panel closes and focus returns to the launcher.

At < 34rem: the panel covers the viewport, traps focus, exposes a visible
top-right close control, and is announced as a dialog.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A5 - AI disclosure visible without scrolling (trust check)

Automated: the panel header contains the disclosure sentence, adjacent to the
title, in `0.75rem`, with `--ink-soft`; it is present in the initial render (not
injected after an interaction) and is **not** inside a tooltip, `title`
attribute, `aria-hidden`, or a collapsed `details` element.

Manual: open the panel at 320px **and** at 1440px, without scrolling, and read the
disclosure. Confirm the text is a genuine disclosure of the real mechanism, i.e.
it says the answers come from pre-written sourced cards and that it will decline
rather than guess.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A6 - Chat and main page agree (trust check)

This is the check most likely to catch a truth defect, and it cannot be inferred
from source. Method:

1. Pick a fixed set of questions spanning every result kind:
   - answer/verified: `Where is the pharmacy in Terminal 1?`
   - answer/unavailable: `Is LH 400 on time?`
   - ambiguous: `Is the pharmacy near the train station?`
   - out-of-scope: `Do I need a visa?`
   - no-match: `Where can I buy a pretzel?`
2. For each, ask it on the **main page** and record: the question heading, the
   full answer text, the status label, the next step, and the number of sources.
3. Clear the page, open the panel, ask the **same** question in the chat composer,
   and record the same five values.
4. Compare. Then repeat in the opposite order, so neither surface is primed by the
   other.

Expected: identical question heading, answer text, status label, next step, and
source count for every one of the five. The panel is allowed to present a
condensed layout (the brief permits a "Show sources" disclosure), but it may not
change **which** answer or **what it says**.

Automated proxy: exactly one status-label table and exactly one answer-rendering
function exist in `src/app.js`, so there is no second copy of the wording that
could drift.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A7 - No gradient, at most one elevation, no decorative icons

Automated: zero `linear-gradient` / `radial-gradient` declarations in
`src/styles.css`; at most one `box-shadow` declaration, belonging to the chat
panel; no icon font, no `<svg>` used purely decoratively.

Manual: view the page with CSS computed, list every element with a non-`none`
`box-shadow`, and confirm there is exactly one and it is the chat panel. Confirm
no decorative plane/cloud/sparkle glyph.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A8 - Status is not carried by colour alone

Automated: every status label is a text string that names the state in words
(`Verified against an official source`, and the equivalents for `uncertain`,
`unavailable`, `simulated`); the status rule is a `border-left` on the same
element that carries `data-status`.

Manual: render an answered card, convert the screenshot to **greyscale**, and read
it as a colour-blind passenger would. The state must still be identifiable from
text alone. Confirm across more than one status, not just `verified` - the past
defect (D-2) was that every card showed the *verified* styling.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A9 - No horizontal overflow at 320 / 375 / 768 / 1280 / 1440px

Measured, never eyeballed. For each width:

```js
document.documentElement.scrollWidth - document.documentElement.clientWidth // must be 0
```

Run it in three states per width: empty page; after an answer renders; with the
chat panel open. That is 15 measurements. A width that only overflows when the
panel is open is still a failure.

| Width | Empty | Answer shown | Panel open |
| --- | --- | --- | --- |
| 320 | _pending_ | _pending_ | _pending_ |
| 375 | _pending_ | _pending_ | _pending_ |
| 768 | _pending_ | _pending_ | _pending_ |
| 1280 | _pending_ | _pending_ | _pending_ |
| 1440 | _pending_ | _pending_ | _pending_ |

### A10 - Reduced motion removes animation, keeps every state change

Manual: force `prefers-reduced-motion: reduce`, then:

- open the panel: it must appear **instantly and fully** (a panel that never
  becomes visible because its `transform` transition was disabled is the real
  failure mode to hunt for);
- confirm focus still moves to the composer;
- `Escape` closes it and returns focus;
- open and close the profile panel;
- confirm the answer still renders and focus still moves to the answer.

Automated: the `@media (prefers-reduced-motion: reduce)` block exists and sets
`transition`/`animation` to none and removes `transform`.

| | |
| --- | --- |
| Actual | _pending_ |
| Verdict | not tested |

### A11 - The ten no-regress behaviours (brief §9)

See §5 below; this row is the roll-up.

### A12 - 32 pre-existing tests plus new tests for panel, launcher, disclosure

See Gate 0 and §6.

---

## 5. No-regress matrix (brief §9) - all ten, re-run by hand

| # | Behaviour | Method | Expected | Actual | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | `Where is the pharmacy in Terminal 1?` | ask it | pharmacy card, **4** sources | _pending_ | not tested |
| 2 | `Is LH 400 on time?` | ask it | `unavailable` flight card **and** simulated flight board, both labelled | _pending_ | not tested |
| 3 | `data-status` on the rendered card | inspect DOM | attribute present, equal to `informationStatus`; border differs per status | _pending_ | not tested |
| 4 | `Is the pharmacy near the train station?` | ask it | offers a choice, does not guess | _pending_ | not tested |
| 5 | `Do I need a visa?` | ask it | declined **with a reason** | _pending_ | not tested |
| 6 | `LH400` | ask it | reaches the flight card | _pending_ | not tested |
| 7 | Keyboard-only journey | `Tab` only | skip link, input, submit, chips, answer, sources all reachable with a visible focus indicator | _pending_ | not tested |
| 8 | Focus moves to the answer | after any result | focus is on the answer card | _pending_ | not tested |
| 9 | Source outage | `/api/flights` returns 502 | explicit error, nothing invented, official board offered | _pending_ | not tested |
| 10 | Existing suite | `node --test` | 32 pass | _pending_ | not tested |

Behaviour 9 is exercised by pointing the page at a deliberately failing flight
source, not by assuming the error branch is reachable. If the branch cannot be
triggered without editing `src/**`, it is recorded as not tested with that reason
rather than assumed.

Behaviour 3 is the only one on this list with a **known past defect** (D-2, where
`data-status` was silently dropped and every card rendered with the verified
border). It is checked on more than one card and more than one status.

---

## 6. Automated tests added on this branch

`tests/redesign.test.js`. Zero dependencies, Node's built-in runner, same style as
the existing suite. Two groups:

**Group A - integrity checks that must pass on any branch.** These encode traps
that have already bitten this project:

| Test | What it protects |
| --- | --- |
| no browser file outside the static allowlist is referenced | `server.js` serves five routes only; a new browser file would 404 (brief §1.3) |
| `Ask the Airport` and `Flight data simulated` survive in the served shell | `tests/server.test.js` asserts both (brief §1.3) |
| one status-label table, one answer-rendering path | a second copy of the wording is how the chat panel drifts from the page (A6) |
| answer text is never inserted as HTML | the existing safety property of `h()` is not lost in the rewrite |

**Group B - redesign requirements (A1-A12).** These assert the brief's measurable
requirements against `src/index.html`, `src/styles.css` and `src/app.js`:

- banned visual devices are absent: gradients, extra elevations, mixed radii,
  weights other than 400/600, decorative-icon fonts;
- the design tokens and the five status colours exist;
- `tabular-nums`, the 68ch measure, and the accent colour are used;
- `prefers-color-scheme` and `prefers-reduced-motion` are present;
- the profile control carries its mandated accessible name and `aria-haspopup`;
  the popover copy makes no account claim;
- the launcher is labelled `Ask AI`, is not a pill, and wires `aria-controls`;
- the disclosure sentence is present in the panel header and paraphrased on the
  main page.

Group B is **conditionally skipped** when the redesign is not present on the
branch under test, with the skip reason naming the missing components. This is
deliberate and is not a weakening of an existing test: on
`codex/redesign-coordination` there is no redesign to assert against, so a hard
failure would be noise, and a silent pass would be a lie. When Agent 1 merges
`codex/redesign-ui` these tests run for real and are binding.

Consequence, stated plainly: if Agent 2 omits the mandated accessible name
entirely, the skip gate opens and Group B does not run. That is why **A1 is also
verified manually in the browser** (§4) rather than relying on the automated check.

---

## 7. Defect log

Numbered `R-n`. Each entry states the brief clause, how it was reproduced, and
what a passenger would experience - a defect described only as "does not match the
brief" is not actionable.

_No defects recorded yet._

---

## 8. Two judgements to make explicitly (from the Agent 3 handoff)

1. **Is it actually distinctive, or just restyled?** Different colours on the same
   dashboard still fails brief §2.2. The test I apply: remove all colour from the
   page and it should still read as a departure board - one column, strict
   hierarchy, information density where the passenger's next move is decided.
2. **Does the profile button tell the truth?** Anything resembling saved trips,
   settings, an account, or a language/notification preference is a fabricated
   feature and a trust defect under this project's rules, not a nitpick.

---

## 9. Untested and unverifiable, stated up front

Carried from brief §11 so no claim exceeds the evidence:

- **Not validated with real passengers.** No usability or comprehension claim is
  made anywhere in this review.
- **No live flight data.** Unchanged by the redesign; the simulated board is
  labelled, and "live" must not appear as a description of it.
- **Not deployed.** All checks are local.
- **No payment, no keys, no network dependency** is introduced by my changes.
- Anything I could not trigger without editing `src/**` is recorded as not tested
  with the reason, not as a pass.

---

## 10. Verdict summary

| Criterion | Verdict |
| --- | --- |
| Gate 0 pre-existing suite | **pass** - 32/32 before additions; 37 pass / 0 fail / 8 skipped with them |
| A1 | not tested |
| A2 | not tested |
| A3 | not tested |
| A4 | not tested |
| A5 | not tested |
| A6 | not tested |
| A7 | not tested |
| A8 | not tested |
| A9 | not tested |
| A10 | not tested |
| A11 | not tested |
| A12 | not tested |

**Overall: review not started against Agent 2's implementation.** The plan above is
fixed; results are filled in when `codex/redesign-ui` is available. No criterion is
pre-marked as passing.
