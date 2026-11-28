# Visual review — `codex/visual-ui` @ `8ecbaa56`

**Reviewer:** Agent 3 (verification owner)
**Review branch:** `codex/visual-review` (branched from `codex/visual-coordination` @ `99276ad`)
**Tested commit:** `8ecbaa56111f42d1fcc9f04b0dd46204465cfb63` — "Comfortfly visual rebuild: three views, sourced answers, right-side chat"
**Brief:** `docs/VISUAL-BRIEF.md` (V1–V12)
**Suite:** `node --test "tests/*.test.js"` → **84 tests, 79 pass, 5 fail**
**Not merged to `main`.** `main` is untouched at `d7bc017`.

---

## 0. Headline

The rebuild is a genuine improvement and the parts that carry the demo — the brand, the three tabs, the departure board, the chat geometry and the honesty disclosures — all pass their brief criteria. **C-1 from the layout round is verifiably fixed** and cannot recur.

Three defects block a clean integration, and one of them blocks the demo itself:

| | Finding | Severity | Owner |
|---|---|---|---|
| **S-1** | **Every demo flight renders "stale".** All five fixtures are past the 120-minute limit, so the one deliberate stale example is indistinguishable from normal and "On time" reads as untrustworthy on every row. | **Blocker for the demo** | Agent 1 |
| **V12** | 24px horizontal overflow at 320px, from two independent causes (`#fixture-select` `min-width:240px`, `#question-input` `min-width:auto`). 375/768/1280/1440 are clean. | Must fix | Agent 2 |
| **V8** | Profile **Back** restores the correct view but returns focus to the **tab**, not the person button. | Must fix | Agent 2 |
| **Reduced motion** | The block looks correct but ships `transition-duration: 0` — a **unitless zero, which is invalid CSS and silently dropped**, so the 220ms panel slide survives. | Must fix | Agent 2 |

**Visual quality is UNVERIFIED.** I could not view the screenshots (see §1). This document makes **no claim about how the product looks** — only about measured geometry, computed styles, source and keyboard behaviour.

---

## 1. How this was tested, and what I could not test

**Measured, not eyeballed.** Every number below comes from the running app on Node v24.22.1, served on port 4201, driven with Playwright:

- computed styles via `getComputedStyle`, geometry via `getBoundingClientRect()`
- hit-testing via `document.elementsFromPoint`
- keyboard navigation via real `keyboard.press`
- the fixture payload via `fetch('/api/flights?mode=simulated')`
- reduced motion via `page.emulateMedia({ reducedMotion: 'reduce' })` with matched `matchMedia`

**Limitation that shapes this whole review: I cannot see the product.**

`view_image` returns *"Image content is not available because vision is not supported by the current model."* I therefore **cannot** answer the question the brief's §11 and task 1 actually ask — whether the logo is immediately spottable, whether the person icon is recognisable, whether a screen still reads like a wall of text. I can only confirm that the elements exist, occupy the measured geometry, and carry the required semantics.

Per task 1 I have made the screenshots accessible as files and marked visual quality **unverified**:

| File | View |
|---|---|
| `docs/visual-review-shots/01-departures-1440.png` | Departures, 1440×900 |
| `docs/visual-review-shots/02-departures-375.png` | Departures, 375×667 |
| `docs/visual-review-shots/03-services-1440.png` | Services, 1440×900 |
| `docs/visual-review-shots/04-help-1440.png` | Help, 1440×900 |
| `docs/visual-review-shots/05-profile-1440.png` | Profile, 1440×900 |
| `docs/visual-review-shots/06-chat-1440.png` | Chat open, 1440×900 |
| `docs/visual-review-shots/07-chat-375.png` | Chat open, 375×667 |
| `docs/visual-review-shots/08-services-375.png` | Services, 375×667 |

**Two of my own measurements were wrong and I discarded them.** Recording these because the same class of error bit me in the layout round:

1. **"The Help tab is unclickable / `.masthead` intercepts pointer events."** An artifact of concurrent screenshot calls in my harness. Six clean retries plus a direct `elementsFromPoint` showed `BUTTON#tab-help` topmost, and arrow-key navigation switched tabs normally. **Not a defect.** Playwright did report the chat launcher as "intercepted" by page content twice; direct hit-testing showed `SPAN.launcher-label` → `BUTTON.chat-launcher` topmost both times. Also **not a defect** — I activate via `element.click()` and say so where it matters.
2. **"The chat panel is at `left: 1441` in a 1440px viewport."** It was **mid-animation** (transform matrix still at 396.5). Settled, it is at `right: 1409`. **Not a defect.**

**What is still untested** is listed in §9.

---

## 2. The suite, and the three changed assertions

### 2.1 Results

| Run | Tests | Pass | Fail |
|---|---|---|---|
| `8ecbaa56` before my additions | 51 | 51 | 0 |
| `8ecbaa56` + `tests/visual.test.js` | **84** | **79** | **5** |

All 51 pre-existing tests still pass. `tests/visual.test.js` is **new** — I added 33 cases and modified no existing case, per this round's rule.

The 5 failures are the four defects in §0 plus the S-1 fixture guard. They are real, reproducible, and become green only when the fixes land.

### 2.2 The changed assertions

`git diff 99276ad 8ecbaa5 -- tests/` touches exactly three assertions. All three are **within** the authorisation the brief grants in §9 (`tests/server.test.js:42`, `tests/redesign.test.js:66`, and the `:105/:214/:245` re-scoping):

| # | Change | Update the brief authorises | Verdict |
|---|---|---|---|
| 1 | `tests/server.test.js:42` — page title `Ask the Airport` → `Comfortfly` | §9 names this line explicitly | **Correct.** The brief makes `Comfortfly` the required name (V1) and the title must match. |
| 2 | `tests/redesign.test.js:66` — same string | §9 names this line explicitly | **Correct**, same reason. |
| 3 | `tests/redesign.test.js:105/214/245` — profile button assertions re-scoped | §9 permits re-scoping to V4/V10 checks | **Correct in substance, one question for Agent 1** (below). |

**On the Profile assertion (task 5).** The brief's V8 requires the accessible name to be **exactly "Profile"**, and the markup delivers that (`<span class="visually-hidden">Profile</span>`). The changed assertion is therefore right on the substantive point.

**One thing to confirm with Agent 1.** The assertion's own message weakened from *"must declare that it opens a popover"* to *"must declare that it opens something"*, while the attribute actually shipped is `aria-haspopup="dialog"`. The looser wording is arguably more accurate for a dialog than the old "popover", but the brief's §9 authorises re-scoping — not softening a message — so I am flagging it rather than approving it silently. **Please confirm the intended accessible behaviour is a dialog, not a popover.**

---

## 3. Task 1 — Departures at 375px and 1440px

The task asks whether six things are immediately spottable. Because vision is unavailable I can confirm **presence, order, size and semantics**, not legibility or visual prominence.

| Item | 1440×900 | 375×667 | Method |
|---|---|---|---|
| **Comfortfly logo** | `<h1 class="wordmark">` 34×34 inline SVG + wordmark, first in the masthead | same, within the 76px header | tag order + rect |
| **Active tab** | `#tab-departures` `aria-selected="true"`, white text + `2.4px solid rgb(155,224,219)` underline | same | computed style |
| **Departure times** | all 5 rows render `14:05` in `.cell-time`, `font-variant-numeric: tabular-nums` | same, first row above the fold | computed style + rect |
| **Sample label** | `.sim-tag` "Flight data simulated" visible at y 110–131 | visible at y 170–212 | rect + visibility |
| **Official board link** | `#official-board` → `https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html` | same (below the fold) | href |
| **Board prominence** | **83.8% of the viewport height** | first row fully above the fold | rect maths |

**Verdict:** every required element is present, correctly ordered and correctly labelled at both widths. **Whether the logo is *immediately* spottable is unverified.** I can say it is the first element in the header, that it is a real `<h1>` wordmark rather than a text logo, and that the old `FRA` text logo is gone (asserted in V1).

### Wall-of-text check (task 2's second half, same question)

Per-view word counts, measured:

| View | Words | Note |
|---|---|---|
| Departures | 289–294 | board + ask region |
| Services | 70 | thinnest by design |
| Help | 221 | **the dense one** |
| Profile | 64 | deliberately short |

**The one screen I would shorten: Help.** It is the only view whose density approaches the old accordion wall, and the specific block is **"What this prototype covers"** (`#view-help .coverage`) — two long lists of 11 answered topics and 4 unsupported ones, each unsupported item carrying a full explanatory sentence.

**Exact recommendation:** the *"Not supported here"* list should **move out of the Help view**, either behind a `<details>` disclosure or onto the Profile view's honest-scope section (which is otherwise only 64 words and is the natural home for "what this does not do"). That removes roughly 120 of Help's 221 words from the default view without losing a single fact. This is a **judgement call on density, not a measured defect** — I cannot see whether it reads badly, only that it is the densest block in the product.

---

## 4. Task 2 — Services, Help, Profile

### 4.1 Each view serves a distinct purpose

| View | Purpose | Distinct? |
|---|---|---|
| Departures | Flight board + status questions | yes — the only view with the board |
| Services | Pharmacy, accessibility, Wi-Fi, trains | yes — 70 words, all facility questions |
| Help | Disruption: delay/cancellation rights | yes — the only view carrying the coverage explainer |
| Profile | Honest empty account state | yes — 64 words, states no account/sign-in stored |

Each has its own `<h2>`, its own lede, its own chip set and its own input. **Pass.**

### 4.2 The person icon

Semantics are right: `#profile-button` is a `<button type="button">` with `aria-haspopup="dialog"`, `aria-controls="profile-panel"`, an inline person SVG and `<span class="visually-hidden">Profile</span>` (accessible name exactly "Profile"), sized to 44px. **Whether the icon is *recognisable* is unverified** — I can confirm it is a person glyph with a visible text label beside it (the snapshot shows `img` + text "Profile"), which means recognition does not depend on the icon alone. That is the stronger design and worth keeping.

### 4.3 Back restores the previous view — yes; focus does not return correctly

**Back does restore the previous view.** Verified by opening Profile from Help and pressing Back: `#view-help` is visible again and the Help panel is restored. **Pass.**

**But focus goes to the wrong control — this is defect V8 (§7).**

Measured: Help → Profile → Back gives `document.activeElement.id === "tab-help"`. From Departures it gives `"tab-departures"`. It is **never** `profile-button`.

---

## 5. Task 3 — Chat panel geometry, keyboard, motion, sources

### 5.1 Width: 65–75% of the visible viewport

The brief's §6.2 target is met **vertically** at every size, but the **width** target is only met on desktop:

| Viewport | Panel width | % of viewport width | Vertical height | % height |
|---|---|---|---|---|
| 1440×900 | 420px | **29.2%** | 630px | 70.0% |
| 1280×800 | 420px | **32.8%** | 560px | 70.0% |
| 768×700 | 420px | 54.7% | 490px | 70.0% |
| 375×667 | 344px | **91.7%** | 467px | 70.0% |
| 320×640 | 289px | **90.3%** | 448px | 70.0% |

**Height is 70.0% everywhere** — squarely inside 65–75%, with 25.1–28.2% clear above it and never touching the 76px header. **Pass on the vertical requirement.**

**On width, the reading depends on which axis the brief means.** At 1440 the panel is 29% wide — it is a right-side drawer that opens *from the right*, as required, and `.chat-panel` is `position: fixed` with `right: 16px`, `width: min(420px, calc(100vw - 24px))`. On mobile the max-width clamp takes over and it fills nearly the whole width, which is normal mobile drawer behaviour.

**I am flagging this rather than passing it:** if "65–75% of the visible viewport" was meant as **width on desktop**, the shipped 29.2% does not meet it. If it was meant as **height**, it passes exactly. **Agent 1 should confirm which axis §6.2 intended** — I will not guess on the user's behalf.

### 5.2 Keyboard, Escape, focus return

| Check | Result |
|---|---|
| Launcher opens on `Enter` | **pass** — `aria-expanded` false → true |
| Focus enters the composer | **pass** — `document.activeElement.id === "chat-input"` |
| `Escape` closes | **pass** — panel closes |
| Focus returns to launcher | **pass** — `activeElement.id === "chat-launcher"` |
| Launcher `aria-expanded` resets | **pass** — false |

### 5.3 Reduced motion — **FAILS** (§6 for the root cause)

`matchMedia('(prefers-reduced-motion: reduce)')` is **true**, yet the panel still travels ~452px: `left` measured 1441 → 1283 → 1154 → 1053 → 1009 across ~0/30/60/120/250 ms. Computed `transition-duration` stays `0.22s`.

### 5.4 Sources on a long answer

Tested at 375×667 with the delayed-4-hours question:

| Check | Result |
|---|---|
| Transcript scrolls rather than growing the page | **pass** — `scrollHeight 1840` vs `clientHeight 259` |
| Sources are reachable on a long answer | **pass** — 1 toggle button "Show sources", 114×44 (meets 44px), `aria-expanded` false → true |
| Source links are real and countable | **pass** — 5 `a[href^="http"]` |
| Composer stays visible while scrolling | **pass** |
| Long answer does not push the panel out of the 70% envelope | **pass** — height stays 70.0% |

**This is the requirement I was most worried about and it holds up well.**

---

## 6. Task 4 — the "stale" report: **reproduced, and it is the demo's biggest problem**

### 6.1 It reproduces on every row

`GET /api/flights?mode=simulated` at `2026-11-28T15:40:54Z`:

| Fixture | `statusUpdated` | Age | Limit | Stale? | Board renders |
|---|---|---|---|---|---|
| `FX-ON-TIME` | `2026-11-28T12:20:00+01:00` | 261 min | 120 | **yes** | "On time - stale" |
| `FX-GATE-MISSING` | `2026-11-28T12:20:00+01:00` | 261 min | 120 | **yes** | "On time - stale" |
| `FX-CANCELLED` | `2026-11-28T11:05:00+01:00` | 336 min | 120 | **yes** | "Cancelled - stale" |
| `FX-CONFLICT` | `2026-11-28T12:20:00+01:00` | 261 min | 120 | **yes** | "On time - stale" |
| `FX-STALE` | `2026-11-28T08:00:00+01:00` | 521 min | 120 | **yes** | "On time - stale" |

**5 of 5 stale.** `src/flightSource.js` sets `STALE_AFTER_MINUTES = 120` and `stale = ageMinutes === null || ageMinutes > 120`.

### 6.2 Root cause

`data/fixtures/flights.simulated.json` hard-codes absolute wall-clock timestamps (`2026-11-28T08:00`, `11:05`, `12:20`). The demo's "now" is 15:40, so **even the fixture whose `demonstrates` field says "A complete simulated record" is 2.2× past the freshness limit.** This is not a bug in the stale logic — the logic is correct. It is a fixture that ages out as the clock advances, and it takes all five records with it.

### 6.3 Effect on the demo, and the ask for Agent 1

The stale state exists to teach one lesson: *this record may be out of date.* When every row is stale, that lesson is invisible and a worse one takes its place — **the board looks broken, and "On time" looks like a lie on every row.** The optimistic status is the whole point of a departure board, and right now it is untrustworthy everywhere.

**Ask for Agent 1** (owns `data/**` and `src/flightSource.js`):
1. Make `statusUpdated` **relative to load time** (or store an age offset, or anchor to a scenario reference time) so fresh records are fresh for the whole session.
2. **Keep exactly one explicit stale example** — `FX-STALE` should stay stale, so the state is still demonstrable. `FX-STALE` at 521 min already serves this; it just needs to be the *only* one.
3. Do **not** raise `STALE_AFTER_MINUTES` past ~120 to hide the problem. That would make the freshness rule meaningless.

`tests/visual.test.js` carries a guard for this (`S-1 - only the deliberately stale example may be stale`) which fails today and passes when at least one fixture stops pinning an absolute instant.

### 6.4 The board stays labelled simulated — **pass**

Both labels are present and visible, and neither is behind a control:

- `.sim-tag` → "Flight data simulated" (a plain `<p>`, visible at both widths)
- `.board-warning` → "SIMULATED DEMO DATA. These are not real flights. For real status, gate and boarding times use the official Fraport departures board."

The footer repeats it: *"Answers cite official sources only. Flight data is simulated. Nothing here is stored or sent anywhere."* **The simulated framing is intact and I found no drift toward implying live data.**

### 6.5 The delayed status is **UNTESTED**

`--on-navy-amber: #F0B429` and `.flight-board .cell-status[data-status="delayed"]` both exist, but **no fixture has `status: "delayed"`** — the five fixtures are on time, on time, cancelled, on time, on time. The delayed styling is therefore **unreachable and unverified**. If the demo script expects to show a delay on the board, **it will not**, and this needs a fixture (the ask-routes delayed question does work; it is the *board* that cannot show a delay).

---

## 7. Defects in detail

### V12 — 24px horizontal overflow at 320px

`documentElement.scrollWidth − clientWidth`:

| Viewport | Overflow | `#fixture-select` min-width | `#question-input` computed min-width |
|---|---|---|---|
| **320×640** | **24px** | `240px` | **`auto`** |
| 375×667 | 0 | `240px` | `auto` |
| 768×700 | 0 | `240px` | `auto` |
| 1280×800 | 0 | `240px` | `auto` |
| 1440×900 | 0 | `240px` | `auto` |

Bisected by re-running with each fix alone:

| Change | Overflow |
|---|---|
| baseline | 24px |
| fix `#question-input` only | **20px** |
| fix `#fixture-select` only | **24px** |
| fix both | **0px** |

Two independent causes:
- **(a) 4px** — `#question-input` computes `min-width: auto` (the default for a form control), so it refuses to shrink and pushes `#ask-submit` to `right: 328` on a 305px viewport. The intended `min-width: 0` is **not** being applied: `.ask-row input[type="text"]` sets `flex: 1 1 auto` but never declares `min-width`.
- **(b) 20px** — `#fixture-select { min-width: 240px }` inside a 228.8px `.board-tools`, putting its right edge at 324.4.

Brief V12 requires no overflow at 320/375/768/1280/1440. **375 and up pass; 320 fails.**

### V8 — focus return on Back

```js
el('profile-back').addEventListener('click', () => {
  closeProfile(false);          // suppresses the refocus
  switchView(previousView, true); // focuses the TAB
});
```

`closeProfile(false)` deliberately skips `profileButton.focus()`, and the second argument `true` tells `switchView` to focus the restored tab. The result is a keyboard user who opened Profile ending up on a tab strip rather than on the button they used.

Brief V8: *"focus enters the view and is restored to the button."* Brief §6.1: *"returns to the person button on close."* **Fails.** The correct behaviour is `closeProfile(false)` followed by `switchView(previousView)` **plus** `profileButton.focus()` — or simply `closeProfile(true)` with the view restore done without the focus flag.

### Reduced motion — a correct-looking line that does nothing

```css
.chat-panel, .chat-panel[data-open="true"], .chat-panel[data-open="false"] {
  transition-duration: 0;   /* unitless */
  animation: none;
}
```

`0` without a unit is **not a valid CSS `<time>`**, so the declaration is **dropped by the parser**. I verified this directly: assigning `transitionDuration = '0'` in the browser yields an **empty** computed value. Only `0s` / `0ms` take effect. `animation` is correctly nulled, but the panel's motion is a **transition**, so nothing changes and the slide survives at full 220ms.

**This is the most instructive defect in the round:** it reads as fixed, it passes a naive grep, and it does not work. A one-unit change (`0s`) fixes it.

**Fix:** `transition-duration: 0s;` (or `transition: none;`).

---

## 8. Observations — not scored as defects

1. **The open panel covers its own launcher.** `.chat-panel` is `z-index: 50`, `.chat-launcher` is `z-index: 40`, so `elementsFromPoint` at the launcher's centre returns `chat-send`. The launcher is not broken (it is hidden while open; `Escape` still returns focus to it, `aria-expanded` still flips), and a user who has the panel open does not need the launcher. Brief §6.2 says the panel opens "above the launcher", which it does. **Low severity, worth a comment, not a blocker.**
2. **`.sim-tag` is purple `rgb(107,58,143)` = `#6B3A8F`** via `--status-simulated`, a colour **not in the brief's §4 token table** (which lists navy / page / surface / ink / teal plus the two status pairs). It is used at 13px/600 beside the location line. Either add it to the token table or use an approved token — **Agent 1 and Agent 2 should agree which**, since the brief is the binding document.
3. **C-1 is fixed, and the fix is structurally sound.** Page `#result` verified card → `border-left: 5.6px rgb(29,107,65)` = `--status-verified`, `border-top: 0.8px rgb(211,220,229)`; chat identical. The matching rules are `.answer-card` (`6px solid var(--ink-soft)`) and `.answer-card[data-status="verified"]` (`var(--status-verified)`) — the status selector is **more specific**, so the collision cannot recur. This was the layout round's regression and it has not come back.

### What passed cleanly

`V1` brand and title · `V2` inline SVG mark, brief-exact geometry, evenodd cutout, data: favicon, no asset file, no icon font · `V3/V4` three tabs in order, correct tablist/tab/tabpanel/aria-selected/aria-controls, roving tabindex, Arrow/Home/End, active state not colour-only · `V5` board is the first content block and 83.8% of the viewport · `V6` tabular numerals, status always a word plus colour · `V7` simulated label literal, visible, before the rows · `V9` 70.0% height with real clearance at all five sizes · `V10` disclosure complete, plain, above the transcript · `V11` C-1 fixed.

Also verified: **0 console errors on load**; the `h()` builder still inserts text nodes only with no `innerHTML`; the 5-entry static allowlist is still satisfied (no sixth browser file); the deterministic matcher is still the only answer path with no remote call.

---

## 9. What remains untested

Stated plainly so nobody reads this review as broader than it is:

1. **Visual quality — all of it.** Cannot see the product. No verdict on the logo's prominence, the person icon's recognisability, typographic quality, colour harmony, or whether Help reads like a wall of text.
2. **The `delayed` status on the board** — no fixture produces it (§6.5).
3. **Screen readers** — no VoiceOver/NVDA/JAWS/TalkBack run. I verified semantics and accessible names, not announcements, reading order, or verbosity.
4. **Real devices** — no iOS Safari, no Android Chrome, no real touch. `dvh` behaviour on a collapsing mobile toolbar is unverified.
5. **200% zoom and reflow** — not tested (WCAG 1.4.4 / 1.4.10).
6. **Real passengers** — no usability testing of any kind. Nothing here is evidence about people.
7. **The 65–75% width question** (§5.1) — depends on the brief's intent; needs Agent 1 to confirm the axis.

---

## 10. Verdict

| Criterion | Verdict |
|---|---|
| **V1** Brand | **PASS** — `Comfortfly` in title and wordmark, old name and text logo gone |
| **V2** Mark | **PASS** — inline SVG, brief-exact path, evenodd cutout, data: favicon, no new file |
| **V3** Location context | **PASS** — "Frankfurt Airport · FRA" precedes the board |
| **V4** Tabs | **PASS** — order, semantics, roving tabindex, keys, active state not colour-only |
| **V5** Board first | **PASS** — first block, 83.8% of viewport |
| **V6** Status words | **PASS** — tabular numerals, word + colour |
| **V7** Simulated label | **PASS** — literal, visible, before the rows |
| **V8** Profile | **FAIL** — focus returns to the tab, not the button (view restore itself is correct) |
| **V9** Chat | **PASS** on height/keyboard/Escape/focus; **WIDTH NEEDS CONFIRMATION** |
| **V10** Disclosure | **PASS** — complete, plain, above the transcript |
| **V11** C-1 | **PASS** — fixed, and structurally cannot recur |
| **V12** Hygiene | **FAIL** — 24px overflow at 320px |
| **Reduced motion** | **FAIL** — `transition-duration: 0` is invalid, slide survives |
| **S-1** Stale fixtures | **FAIL** — 5/5 stale; blocks the demo |
| **Visual quality** | **UNVERIFIED** — no vision available |

**Recommendation:** do not integrate until **S-1**, **V12**, **V8** and the **reduced-motion** fix land. All four are small, well-localised changes — S-1 is a fixture regeneration (Agent 1), the other three are one-to-three-line CSS/JS edits (Agent 2). Then re-run the suite; the 5 failing cases in `tests/visual.test.js` are the acceptance test for the fixes.

**`main` has not been touched.** This branch is `codex/visual-review`, pushed for review only.

*Per brief §11: a green suite is not visual approval, and this review is not visual approval either.*
