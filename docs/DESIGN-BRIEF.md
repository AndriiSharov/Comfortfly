# DESIGN BRIEF - Comfortfly / Ask the Airport (FRA)

Owner: Agent 1 (design lead, coordinator, integration).
Branch: `codex/redesign-coordination`.
Status: **approved for implementation.** Agents 2 and 3 may start.

This brief is binding on the visual redesign. It records decisions, not options.
Where it says "must", a reviewer may reject the work for not following it.

---

## 1. What exists today, and what constrains the redesign

The application is a dependency-free Node server plus three browser files:

| File | Role | Owner after this brief |
| --- | --- | --- |
| `src/index.html` | page shell | **Agent 2** |
| `src/styles.css` | all presentation | **Agent 2** |
| `src/app.js` | rendering and behaviour | **Agent 2** |
| `src/matcher.js` | routing | Agent 1 - frozen, do not edit |
| `server.js` | static allowlist + API | Agent 1 - one edit only, see 1.3 |
| `data/**` | verified content | Agent 1 - frozen, do not edit |
| `tests/**` | automated checks | **Agent 3** |

### 1.1 The answer mechanism, inspected

`src/matcher.js` is a deterministic keyword scorer. It normalises the passenger's
text, counts keyword hits weighted 1 for a word and 3 for a phrase, boosts a
detected flight number, then returns one of five kinds: `answer`, `ambiguous`,
`out-of-scope`, `no-match`. There is **no model, no network call, and no
generation**. A bare flight number is added only when nothing else matched, so
"visa for LH 400" still declines.

`src/app.js` then looks up a pre-written card from `data/answers/*.json` by
`answerId` and renders it. The text a passenger reads was written by a person and
checked against a cited page. Nothing is composed at runtime.

**Consequence, and it is not negotiable:** the launcher label may read "Ask AI"
because that is the product name the user asked for, but the interface must state
plainly that this is a **sourced answer matcher, not a generative AI**. See 5.3
for the exact required disclosure. Implying a live AI integration would be a
factual misstatement of the same class as an unsourced opening hours claim.

### 1.2 Current visual state

The existing UI is competent but generic: a dark gradient header, floating white
cards with drop shadows, pill badges, and a full-width form. It reads like a
dashboard. It also has a real hierarchy problem for the stated user: a passenger
under time pressure cannot see, without reading, what the system can help with.

### 1.3 Hard technical constraint - the static allowlist

`server.js` serves only routes listed in `STATIC_FILES`:

```js
'/': ['src/index.html', ...], '/index.html': [...],
'/app.js': [...], '/matcher.js': [...], '/styles.css': [...]
```

**Any new browser file Agent 2 creates will 404.** There are two legitimate
outcomes and Agent 2 must pick one and say which:

- **Preferred: no new files.** Put markup in `index.html`, styles in `styles.css`,
  behaviour in `app.js`. All three are already served.
- **If a new file is genuinely needed,** Agent 1 adds exactly one line to
  `STATIC_FILES` before implementation lands. Agent 2 must not edit `server.js`.

`tests/server.test.js` asserts the shell contains `Ask the Airport` and
`Flight data simulated`. Any redesign must keep both strings in the served HTML.

---

## 2. Visual direction

### 2.1 The reference is a departure board, not a dashboard

German airport wayfinding works because it is a **system**, not decoration: a
strict typographic hierarchy, one accent colour carrying one meaning, dark
ground for legibility under bright terminal lighting, and information arranged so
that the eye lands on the thing that decides your next move.

The directing idea for this redesign:

> **The interface is a wayfinding surface. Every element earns its place by
> helping the passenger decide where to go next. Anything decorative is removed.**

That gives concrete, reviewable rules rather than taste.

### 2.2 What this explicitly rules out

Banned, and Agent 3 may reject the work for any of these:

- gradient backgrounds as the primary visual idea (the current header gradient goes);
- drop shadows on every surface - **content surfaces must stay flat; only functional overlays may elevate** (see 2.5);
- a card per content block ("floating cards everywhere");
- marketing copy larger than the answer text;
- a badge or pill on every row - **status is expressed by one channel, not four**;
- icons that do not carry information (no decorative plane, cloud, or sparkle);
- rounded-rectangle soup: one corner radius token, used consistently.

### 2.3 Typography

- **One family.** `system-ui` stack, already in use. No webfont: it would add a
  network dependency to a prototype whose value is offline reliability, and FRA's
  passengers are frequently on poor roaming data.
- **Two weights only:** 400 and 600. Bold-heavy designs read as shouting.
- **A numeric/tabular treatment for data** - times, phone numbers, hours, dates,
  flight numbers - using `font-variant-numeric: tabular-nums`. This is the single
  most airport-like typographic move available and it costs nothing.
- Scale (desktop, in `rem`): `2.0` page title, `1.25` answer question, `1.0`
  body, `0.875` secondary, `0.75` labels. Labels are uppercase with `0.06em`
  tracking; everything else is sentence case.
- **Measure capped at 68ch** for prose. Long lines are the most common readability
  failure in generated UIs.
- Body line-height 1.55; headings 1.2.

### 2.4 Colour

Restraint is the point. Five roles, nothing else:

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `--ground` | page background | `#eceff3` | `#0d1117` |
| `--surface` | content plane | `#ffffff` | `#151a22` |
| `--ink` | primary text | `#111418` | `#e6ebf2` |
| `--ink-soft` | secondary text | `#4b5563` | `#9aa7b8` |
| `--rule` | hairlines | `#d3d9e2` | `#28313e` |

**Accent:** a single signal blue, `#12457f` light / `#79aaff` dark, used *only*
for interactive affordances and links. It must not be used for decoration. If it
appears somewhere a passenger cannot click, that is a bug.

**Status is encoded on one channel - a left rule plus a text label.** Not a
filled badge, not a background tint, not an icon. Status colours are desaturated
so they read as information rather than alarm:

`verified #1d6b41` · `uncertain #8a5a00` · `unavailable #5b6473` ·
`simulated #6b3a8f`

The label text always names the state in words ("Verified against an official
source"). **Colour must never be the only carrier of meaning** - a colour-blind
passenger reading a greyscale screenshot must still understand the status.

Dark mode follows `prefers-color-scheme` and is a real requirement, not a bonus:
terminals are bright and passengers use phones at full brightness.

### 2.5 Spacing and shape

- 4px base scale: 4, 8, 12, 16, 24, 32, 48.
- **One radius token:** `8px`. No pills except the chat launcher and the profile
  avatar, which are circular by convention.
- **Hairlines, not shadows.** Separation between content comes from a 1px
  `--rule` line, never a shadow. **Content surfaces stay flat.** A shadow is
  permitted only on an element that genuinely floats above the page and can be
  dismissed: the chat panel, the profile popover, the chat launcher. The rule is
  about *what kind* of element may elevate, not a count of how many may - two
  overlays open at once is not a violation. Use at most two shadow *values* in
  the stylesheet and reuse them.

---

## 3. Page structure

Order matters. It encodes the intended reading path.

```
┌──────────────────────────────────────────────────────────────┐
│ HEADER (sticky, 1 hairline under)                            │
│  [FRA] Ask the Airport            [data-status strip] [ 👤 ] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  WHAT DO YOU NEED RIGHT NOW?          ── primary question    │
│  [ ask input ................................ ] [ Ask ]      │
│  Answer matcher, not a chatbot · 11 sourced topics           │
│  [ example chip ] [ chip ] [ chip ] [ chip ]                 │
│                                                              │
│  ──────────────────────────────────────────────────────────  │
│  ANSWER PLANE  (empty state / result / decline all land here)│
│  ──────────────────────────────────────────────────────────  │
│                                                              │
│  FLIGHT BOARD (only when a flight question is asked)         │
│                                                              │
│  COVERAGE  What this answers · What it will not              │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│ FOOTER                                                       │
└──────────────────────────────────────────────────────────────┘
                                                    [ Ask AI ]  <- fixed BR->BL
```

### 3.1 Header

- Sticky. `--surface` background, one `--rule` hairline below. No gradient.
- Left: a square `FRA` mark plus the title. The mark is the only "brand" element.
- Right: a **status strip** and the **profile button**.
- The status strip replaces the two floating pills. It states the two facts a
  passenger must never have to hunt for: *sources are static official* and
  *flight data is simulated*. Sentence case, `0.75rem`, `--ink-soft`, separated by
  a hairline dot. **"Flight data simulated" must remain literally present** - a
  server test asserts it.
- Under the title: a one-line orientation sentence, `0.875rem`, `--ink-soft`. Not
  marketing copy - a functional statement of what the tool is for.

### 3.2 Ask region

- The question is the page's primary heading, `2.0rem`, weight 600.
- Input and button on one row on desktop; stacked full-width below 34rem.
- Under the input, a **capability line**, `0.875rem`, `--ink-soft`, generated from
  the loaded cards (the existing `renderTopicCount` logic stays, wording tightened).
- Example chips follow. Chips are *secondary* affordances: `--surface` fill with a
  `--rule` border and no accent colour, so they never compete with the input.

### 3.3 Answer plane

A single content region that receives exactly one of: empty state, answer card,
decline card, or error state. It is separated from the ask region by a hairline,
not by a card boundary. The answer question is the loudest text in this region.

### 3.4 Coverage

Two columns on desktop, stacked on mobile. Plain lists with hairlines. This is
reference material, so it sits *after* the answer and is visually quieter:
`0.875rem`, no accent colour, no icons.

---

## 4. Profile button and panel

### 4.1 Honest scope

There is **no authentication, no account, no saved bookings, and no personal
data** in this application, and the redesign must not invent any. A fake avatar
menu offering "My trips" and "Settings" would be a fabricated feature - exactly
what this project's trust rules forbid.

### 4.2 Behaviour

- A circular button, 40px, in the header's right edge, `aria-haspopup="dialog"`.
- Accessible name: **"About this session"**. Not "Profile" alone - the visible
  scope must match the accessible name.
- Clicking opens a small anchored panel (a popover, not a dialog that traps
  focus), 320px wide, aligned to the right edge, one elevation level.
- Contents, all true and verifiable:
  1. Heading: *"This session"*.
  2. One sentence: no sign-in, no account, nothing is stored or sent.
  3. A short list: which airport (FRA), how many sourced topics are loaded, the
     date the content was checked (`2026-11-28`), and the flight-data mode
     (simulated).
  4. A plain statement that answers come from a deterministic matcher over
     pre-written, sourced cards - not a generative model.
  5. A link to `docs/EVIDENCE-LEDGER.md` (text, not a live link, because the file
     is not served).

- Dismissal: `Escape`, click outside, or clicking the button again.
- Focus is **not trapped**; focus returns to the button on `Escape`.
- `aria-expanded` on the button reflects state.

### 4.3 Explicitly not in scope

Sign-in, avatar upload, language selector, notification preferences, saved
passengers, payment. If Agent 3 finds any of these, it is a defect.

---

## 5. Chat launcher and slide-out panel

### 5.1 Launcher

- Fixed bottom-**left**, 16px inset, `--surface` fill, `--rule` border, `8px`
  radius (**not** a pill - the profile button owns the circular shape, so the two
  controls are not confusable), label text **"Ask AI"** with a small chevron.
- Must not overlap the footer text or any focusable element at any viewport
  width. It may collapse to the label only on very narrow screens.
- On mobile it sits above the safe-area inset: `bottom: max(16px, env(safe-area-inset-bottom))`.
- `aria-expanded`, `aria-controls` pointing at the panel.

### 5.2 Panel

- Slides in from the left edge, full-height, `min(420px, 100vw)` wide on desktop;
  full width on mobile.
- It is a **complementary region, not a modal**: the page behind stays visible,
  and on desktop it does not dim the page. On mobile it covers the viewport and
  does trap focus, because there is nothing visible to interact with behind it.
- Structure, top to bottom:
  1. Header: title "Ask AI", and the **AI disclosure** (5.3). A close button.
  2. **Transcript** - scrollable, `aria-live="polite"` so new turns are announced.
  3. **Composer** - a text input plus a submit button, reusing the same `ask()`
     path as the main page.
- Motion: 220ms `transform` translate, `ease-out`. No bounce, no spring.
- Entering the panel moves focus to the composer. `Escape` closes it and returns
  focus to the launcher.
- The panel must be a **real part of the application**: it reuses the same
  matcher, the same cards, and the same status rendering. It is not a separate
  widget with its own answers, and it must not present a different answer from
  the main page for the same question.

### 5.3 The AI disclosure - required, verbatim in spirit

The panel header carries, in `0.75rem` `--ink-soft`, directly under the title:

> **Sourced answer matcher - not generative AI.** Answers come from pre-written
> cards checked against official sources. It will decline rather than guess.

This text must be visible without scrolling and must not be hidden behind a
tooltip or an info icon. The same sentence, or a close paraphrase, appears once
in the main page near the input (the capability line). This is the honest
resolution of the "Ask AI" label.

### 5.4 Chat states

| State | Required presentation |
| --- | --- |
| Empty | Opening line by the app: what it can answer, plus 2-3 clickable example questions. No fake typing animation. |
| Loading | A short "Matching against sourced topics..." row. The matcher is synchronous and local, so this must not linger - if it is not observable, do not add artificial delay to make it visible. |
| Answer | The same card summary: question, status label + text, answer, next action, and a "Show sources" disclosure. Reuses `renderAnswer` semantics. |
| Declined / unsupported | Same wording as the main page. No invented answer, no apology theatre. |
| Error | If a data fetch fails, an explicit error sentence. Never a fallback answer. |

**A chat turn must never show different content than the main answer plane for the
same question.** Agent 3 should test this directly.

---

## 6. Desktop and mobile layouts

**Desktop (>= 64rem):** max content width 1080px, centred. Header sticky. Chat
panel overlays from the left, page remains interactive behind it. Profile panel
anchors right.

**Tablet (34rem - 64rem):** single column, chips wrap, chat panel still overlays.

**Mobile (< 34rem):**
- Header compresses: the status strip wraps under the title rather than
  disappearing - the simulated-data disclosure must survive on mobile.
- Input and button stack, button full width, minimum 44px tap target.
- Chat panel takes the full viewport, traps focus, and gets a visible close
  control at the top-right.
- Launcher stays bottom-left and must not cover the primary Ask button; verify at
  320px width, the narrowest realistic screen.

**No horizontal overflow at 320, 375, 768, 1280, or 1440px.** This is a testable
acceptance criterion, not an aspiration.

---

## 7. Motion and reduced motion

- Only three motions exist: the chat panel slide (220ms), the profile panel
  fade/scale (140ms), and focus/hover colour transitions (120ms).
- Nothing animates on page load. No skeleton shimmer, no entrance animations on
  cards, no auto-scrolling beyond bringing a new chat turn into view.
- `@media (prefers-reduced-motion: reduce)` must remove all transforms and
  transitions while keeping every state change functional and instantaneous. The
  existing global rule already does this; keep it and verify it still applies to
  the new elements.

---

## 8. File ownership and integration plan

### Agent 2 - implementation

Owns: `src/index.html`, `src/styles.css`, `src/app.js`.

Rules:
- Do not edit `src/matcher.js`, `data/**`, `tests/**`, `server.js`, or any `.md`.
- Branch: `codex/redesign-ui`, cut from `codex/redesign-coordination` (which
  carries this brief). Do not rebase or merge it yourself.
- Preserve every existing behaviour listed in section 9.
- If a new browser file is unavoidable, stop and report it rather than editing
  `server.js`.

### Agent 3 - testing and review

Owns: `tests/**` (additive only - do not delete or weaken an existing test), and
`docs/REDESIGN-REVIEW.md`.

Rules:
- **Do not edit `src/**` while Agent 2 is working.** The one exception: if
  Agent 2's branch is merged and a defect is found, report it; Agent 1 decides
  who fixes it.
- Branch: `codex/redesign-review`, cut from `codex/redesign-coordination`.
- Because `tests/**` and `src/**` are disjoint, the two branches merge without
  conflict. That is the point of this split.

### Agent 1 - coordination and integration

Owns: `docs/**` (except Agent 3's review file), `PROJECT_BRIEF.md`,
`TEAM_STATUS.md`, `HANDOFFS.md`, `team/**`, `server.js`, `src/matcher.js`,
`data/**`.

Merges in order: `codex/redesign-ui`, then `codex/redesign-review`. If the review
branch's tests fail against the UI branch, that is an integration finding and is
reported before anything else.

---

## 9. Behaviour that must not regress

The redesign is visual. Every one of these must still work, and Agent 3 must test
them:

1. Asking "Where is the pharmacy in Terminal 1?" returns the pharmacy card with
   four sources.
2. Asking "Is LH 400 on time?" returns the `unavailable` flight card and the
   simulated flight board, both labelled.
3. `data-status` is present on the rendered card, so the status rule renders per
   status. This was a real defect once; it is a permanent check.
4. Ambiguous input ("Is the pharmacy near the train station?") offers a choice
   instead of guessing.
5. Unsupported input (visa, medical advice, security queue) is declined **with a
   reason**.
6. A flight-number-only input (`LH400`) reaches the flight card.
7. Keyboard-only journey: skip link, input, submit, chips, answer, sources - all
   reachable with a visible focus indicator.
8. Focus moves to the answer after a result renders.
9. The source-outage path (502 from `/api/flights`) shows an explicit error and
   invents nothing.
10. All 32 existing automated tests still pass.

---

## 10. Acceptance criteria for the redesign

Agent 3 reviews against these. Each is pass/fail with evidence.

| # | Criterion |
| --- | --- |
| A1 | Profile button is in the top-right of the header, reachable by keyboard, with an accessible name stating its real scope. |
| A2 | Profile panel opens with focus moved into the panel, states honestly that no account or storage exists, closes on `Escape`, and returns focus to the profile button. |
| A3 | "Ask AI" launcher is in the bottom-left, fixed, and does not overlap content at 320px width. |
| A4 | Clicking it opens a slide-out panel; `Escape` closes it and returns focus to the launcher. |
| A5 | The AI disclosure is visible in the panel without scrolling. |
| A6 | The same question asked in the chat panel and on the main page shows the same answer and the same status. |
| A7 | No gradient background, no decorative icons, and **no shadow on any content surface**. Elevation is confined to functional overlays (chat panel, profile popover, chat launcher). See 2.5. |
| A8 | Status is conveyed by text as well as colour (check a greyscale screenshot). |
| A9 | No horizontal overflow at 320 / 375 / 768 / 1280 / 1440px. |
| A10 | `prefers-reduced-motion` removes animation without breaking any state change. |
| A11 | All 10 behaviours in section 9 still work. |
| A12 | All 32 pre-existing tests still pass, plus new tests for the profile panel, the launcher, and the disclosure. |

---

## 11. Known limitations to carry into the documentation

- The launcher says "Ask AI" but the engine is a deterministic matcher. This is
  disclosed in the panel and in the capability line; it is a naming constraint
  from the product request, not a technical claim.
- No live flight data, unchanged by this redesign.
- Nothing is deployed. Nothing is pushed to a public host.
- The redesign is not validated with real passengers. No usability claim may be
  made without real participants.

---

## 12. Amendments during integration (Agent 1, 2026-11-28)

Two review findings changed this brief. They are recorded here rather than
silently edited into the sections above, so the brief keeps its audit trail.

### R-2 - the elevation rule contradicted itself

As issued, the brief said three different things: 2.2 "at most one elevation level
in the page", 2.5 "the only element allowed any elevation is the chat panel", 4.2
the profile panel gets "one elevation level", and A7 "no shadow on more than one
element". Read literally, 2.5 and A7 forbid what 4.2 requires.

**Resolution:** the rule is about *what kind of element* may elevate, not a count
of elements. Content surfaces stay flat; functional overlays may use restrained
elevation. Sections 2.2, 2.5 and A7 are rewritten to say that consistently.
Rationale: two overlays open simultaneously is a legitimate state, and an
"at most one shadowed element" rule would make the design fail by doing something
correct.

### R-1 - the profile popover could not receive focus

`openProfile()` calls `profilePanel.focus()`, but `#profile-panel` was a `<div>`
with no `tabindex`, so the call was a silent no-op: focus stayed on the button and
`Tab` skipped past the open panel. A2 required focus to move into the panel.

**Resolution:** `tabindex="-1"` on `#profile-panel`, which is the standard
treatment for a programmatically focused container. A2 now states the requirement
explicitly. The alternative - deleting the `focus()` call - was rejected because
it would leave a dialog that nothing announces.

**Not claimed:** screen-reader behaviour. No assistive-technology session was run,
so the project reports what was measured (focus lands on the panel; `Escape`
returns focus to the button) and nothing about how a screen reader announces it.
