# Visual brief — full rebuild (round 4)

**Base commit:** `a647939` (`main`). **Do not** merge `codex/layout-ui` (`c43ec78`) or
`codex/layout-review` (`a3de229`). Both are superseded; see "Why the old branches are dropped".

**Agent 2 works on `codex/visual-ui`.** Agent 3 works on `codex/visual-review`.
Agent 1 owns `codex/visual-coordination`, integration, and this file.

---

## 1. Why this round exists

The user rejected the current interface with one sentence that is the acceptance
criterion for everything below: **it reads like a page of text with buttons.**
A wider container and a new palette do not fix that. The problem is hierarchy:
nothing on the screen says *look here first*.

The rebuild therefore borrows the one visual language every traveller already
reads without being taught — **the airport departure board**.

---

## 2. Why the old branches are dropped

`c43ec78` branched from `eacded3`, i.e. **before** `docs/LAYOUT-BRIEF.md` existed,
so it never implemented the brief it is named after. It deletes the brief (−133),
reverts `HANDOFFS.md`/`TEAM_STATUS.md`/`team/agent-1-status.md`, and — the reason it
cannot be salvaged — **removes the brand and the navigation**: `<title>` becomes
`Ask the Airport`, there is no Comfortfly wordmark, no three-tab nav, and the
profile control is labelled "About this session" with no person icon. It also
reorders the page to put the ask box above the board.

`a3de229` contains a clean merge of `c43ec78` plus a genuinely useful review
(`docs/LAYOUT-REVIEW.md`, `tests/layout.test.js`). We keep **the findings**, not the code:

| Finding | Status |
| --- | --- |
| `C-1` — `#result article { border: 1px solid }` at specificity (1,0,1) beats `article[data-status]` at (0,1,1), so the status left rule is invisible on the main page | **Introduced by `c43ec78`; not present on `a647939`.** Must not reappear. A regression check is required (§9). |
| `L-1` — mobile chat height 85vh vs the old L5 target of 65–75% | Old target is superseded. New target in §6. |
| Review branch edited `tests/redesign.test.js` (+57) | Additive-only rule was breached. This round: **Agent 3 may add test files and add cases, and may not edit or delete an existing case.** |

Net: start from `a647939`. Port no `src/**` from either branch.

---

## 3. Brand

- **Product name: `Comfortfly`** — visible wordmark in the header **and** `<title>`.
  This replaces "Ask the Airport" everywhere it is product naming.
- **`Frankfurt Airport · FRA`** sits as location context next to the departure board,
  not as the product name. Board says where you are; wordmark says what this is.
- **Original vector mark** — the entire old `FRA` text logo is replaced. No stock icon,
  no icon font, no `FRA` lettering.

### 3.1 The mark: folded wing with a runway cutout

Constraints that shaped it (all measured, not assumed):

- Must read as **one silhouette** at 24–32 px. Verified: exactly **1 connected
  component** at 32, 28, 24 and 20 px.
- The runway must be a **true enclosed cutout** (evenodd hole), not a painted-on
  stripe. Verified: exactly **1 enclosed hole**, 18 px at 32 px, 10 px at 28 and
  24 px, 3 px at 20 px.
- A slot cut from the thin part of a blade **severs the tip**. The fold/root must be
  thick enough to hold the cutout — that is why the mark is a folded wing with a
  heavy root, not a thin swept blade.
- **Inline SVG only.** `server.js` has a 5-entry `STATIC_FILES` allowlist and a test
  walks every `(?:src|href)="/…"`; a sixth browser file 404s and fails the suite.
  Favicon must be a `data:` URI built from the same geometry — **do not add a file.**

```html
<!-- viewBox is optional; the path is authored in a 32×32 box -->
<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <path fill="currentColor" fill-rule="evenodd" d="M3.5 26 L27.5 4 L29.5 3.2 L22 20 L24 20 L19 28 L3.5 28 Z
           M11.2 20.2 L16.8 20.2 L16.8 22.8 L11.2 22.8 Z"/>
</svg>
```

Use the **same** `d` for the favicon `data:` URI (percent-encode, `fill` set to the
navy token so it is visible on browser chrome). The mark inherits `currentColor`, so
one path works on navy and on white.

Measured silhouette at 28 px (`#` = ink), for reference:

```
............................
........................#...
.......................##...
......................###...
.....................###....
....................####....
...................####.....
..................#####.....
................######......
...............#######......
..............#######.......
.............########.......
............#########.......
...........#########........
..........##########........
.........############.......
........##.....#####........   <- runway cutout
.......###.....#####........
......#############.........
....##############..........
...###############..........
...##############...........
```

Folded leading edge, heavy root, runway slot. If you redesign the path, **re-measure**
component count and hole count at 32/28/24/20 px before committing.

---

## 4. Visual system

| Token | Value | Use |
| --- | --- | --- |
| `--navy` | `#10243A` | Header, departure board, primary surfaces on dark |
| `--page` | `#F3F6FA` | Page background |
| `--surface` | `#FFFFFF` | Reading surfaces |
| `--ink` | `#15283B` | Body text |
| `--teal` | `#006D68` | Primary actions, links, active tab |

Contrast (WCAG 2.x relative luminance, computed):
white on navy **15.72** (AAA) · page on navy **14.51** (AAA) · teal on white **6.20** (AA) ·
teal on page **5.72** (AA) · white on teal **6.20** (AA) · ink on white **15.02** (AAA) ·
ink on page **13.85** (AAA). All pairs pass AA. **Any substitution must be re-measured** —
`#00857F` is only 3.49 on navy.

**Status colours must be surface-specific.** No single amber or red passes on both
navy and white, so define both:

| Status | On navy | On white | Rule |
| --- | --- | --- | --- |
| Delay | `#F0B429` (8.44) | `#8A5A00` (5.93) | amber, **always with the word "Delayed"** |
| Cancelled | `#E5484D` (4.02) | `#B3261E` (6.54) | red, **always with the word "Cancelled"** |

Colour is never the only channel — a text label always accompanies it. Because a
label is present, the graphical-object threshold (3:1) applies, not 4.5:1.

**Restraint rules (unchanged, still binding):**
- One `system-ui` family. Exactly two weights: 400 and 600. Keep the
  `strong, b { font-weight: 600 }` pin — an unstyled `<strong>` leaks 700.
- One radius token (8px) plus `50%` for the circular person button.
- Teal is the **only** accent, and only on interactive affordances.
- **No gradients.** No decorative "floating card" grids. No badge confetti.
  No unrelated icons. Hairlines, not shadows, separate content.
- Tabular numerals for all times (`font-variant-numeric: tabular-nums`) — a board
  where digits jitter is not a board.
- Reading measure capped at 68ch for prose; the board is full-width.

---

## 5. Structure and navigation

Three **real views**, one visible at a time, swapped by tabs:

| Order | Tab | Contains |
| --- | --- | --- |
| 1 (default) | **Departures** | The departure board, first thing on the page |
| 2 | **Services** | Airport services: pharmacy, first aid, accessibility, etc. |
| 3 | **Help** | Disruption / cancellation / what-to-do-next guidance |

- **Departures opens first.** It is the default view.
- Active tab is visibly marked — a teal underline that persists, plus
  `aria-selected="true"`. Not colour alone.
- Tabs are real `<button role="tab">` inside `role="tablist"`, each with
  `aria-controls`; panels are `role="tabpanel"` with `aria-labelledby`.
- **Profile is separate**, behind a person icon at the **top right**, accessible
  name exactly **`Profile`**. It is *not* a fourth tab — it leaves the tab set and
  opens its own view (title + a way back).
- The airport guide is **not** in the default Departures view. Departures is the
  board; the guide lives under Services/Help.
- The ask box must not push the board below the fold. Question-asking remains
  available (it is the product's core), but it is secondary to the board.

### 5.1 Desktop — visible before scrolling (≈1280px)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ◤ Comfortfly                        Departures  Services  Help       ( ● )   │ ← navy header
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│ Frankfurt Airport · FRA                                Flight data simulated  │
│                                                                              │
│ ┌───────────────────────────── DEPARTURE BOARD ────────────────────────────┐ │
│ │ TIME   FLIGHT   DESTINATION              GATE   STATUS                   │ │
│ │ 14:20  LH 400   New York (JFK)           B23    On time                  │ │
│ │ 15:05  AZ 405   Rome (FCO)               A12    ▎Delayed 15:35           │ │
│ │ 15:40  SK 639   Copenhagen (CPH)         —      Gate not yet assigned    │ │
│ │ 16:10  BA 911   London (LHR)             C04    ▎Cancelled               │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │ ← navy board
│                                                                              │
│ ┌── Quick answers ────────────────────────────────┐                          │
│ │ [Where is the pharmacy?] [Accessibility help?]  │                          │
│ │ [My flight was cancelled - what now?]           │                          │
│ └─────────────────────────────────────────────────┘                          │
│                                                                              │
│                                                    ( Ask AI )  ← bottom-right │
└──────────────────────────────────────────────────────────────────────────────┘
```

The board occupies the top ~45% of the viewport and is the single highest-contrast
element on the page (white/navy inverse). Times and statuses are right-aligned in
tabular columns that exploit the desktop width — this is the "use the width"
requirement, satisfied by *data*, not by stretching whitespace.

### 5.2 Phone — visible before scrolling (≈375px)

```
┌───────────────────────────────┐
│ ◤ Comfortfly        ( ● )     │ ← navy header
│ Departures Services  Help     │ ← tabs, active underlined
├───────────────────────────────┤
│ Frankfurt Airport · FRA       │
│ Flight data simulated         │
│ ┌────── DEPARTURE BOARD ────┐ │
│ │ LH 400      → New York    │ │
│ │ 14:20       On time       │ │
│ │ B23                       │ │
│ ├───────────────────────────┤ │
│ │ AZ 405      → Rome        │ │
│ │ 15:05       ▎Delayed 15:35│ │
│ │ A12                       │ │
│ ├───────────────────────────┤ │
│ │ BA 911      → London      │ │
│ │ 16:10       ▎Cancelled    │ │
│ │ C04                       │ │
│ └───────────────────────────┘ │
│                    ( Ask AI ) │
└───────────────────────────────┘
```

Same essentials, stacked: flight number + destination on line 1, scheduled time +
status on line 2, gate on line 3. Nothing hidden behind a tap. Destinations are not
truncated to nothing — allow a second line rather than ellipsising the city.

---

## 6. Controls

### 6.1 Profile (top right)

- Circular 40px control, person glyph, accessible name **`Profile`**,
  `aria-haspopup` / `aria-controls` pointing at the profile **view**.
- Opens a **simple separate view** replacing the page content: an `<h1>`/`<h2>`
  title ("Profile") and a **Back** control that returns to the view you came from
  (not always Departures). `Escape` also returns. Focus moves into the view on open
  and returns to the person button on close.
- Content is honest and minimal: it currently has **no account, no sign-in, no saved
  bookings, no personal data**. Say so. Do not invent a profile. Do not display
  placeholder fields you do not have.
- The view is reachable and dismissible by keyboard alone.

### 6.2 Ask AI (bottom right) and the chat panel

- Launcher is **bottom-right**, fixed, clearly a button (not a pill).
- Clicking opens the panel **above the launcher**, occupying **~70% of viewport
  height**, with **clear empty space visible above it** — the page remains legible
  behind, and the panel must never touch the header.
- Slide in from the **right edge**; ~200–240ms; `prefers-reduced-motion` reduces to
  a near-instant state change with no travel.
- **Never delay focus for animation.** Move focus to the composer on open; `Escape`
  closes and returns focus to the launcher. Implement the visibility flip without a
  transition-timing dependency (a forced reflow before the transition, or flip
  `hidden` first) — a deferred flip silently swallows the initial focus.
- `aria-expanded` on the launcher, `aria-controls` to the panel id.
- **Truthful disclosure, visible without scrolling:** the panel header must state
  that this is a deterministic matcher over **pre-written, source-checked cards**,
  that it is **not generative AI**, and that it **declines rather than guesses**.
  The label stays "Ask AI" as requested; the disclosure must not be hidden in a
  `title`, tooltip, or collapsed `<details>`.

---

## 7. States

| State | Requirement |
| --- | --- |
| Empty (chat) | Short intro + 2–3 clickable examples. No fake typing animation. |
| Loading | Brief, honest "Checking sources…" only if genuinely async. |
| Answer | The full answer card: answer, next step, sources, date checked, status label. **Same wording and same status as the main page** — chat and page call the same render path. |
| Uncertain / stale | Status word + left rule + the limitation spelled out. Never silently upgraded to "verified". |
| Unsupported / out of scope | Declines explicitly, offers what *is* supported. Never invents an answer. |
| Flight outage | Explicit error; hide the fixture picker; **no invented data**. |
| Profile | Title + Back. States its real (empty) scope. |

---

## 8. Motion

- Active tab: short underline transition (~150ms).
- View swap: subtle (~120–180ms) fade/translate; do not animate height.
- Chat: right-edge slide (~220ms).
- All of the above collapse under `prefers-reduced-motion: reduce`.
- Animation never gates focus, never blocks input, never delays a status update.

---

## 9. Acceptance criteria (V1–V12)

V1 `Comfortfly` appears in `<title>` **and** as a visible header wordmark; the old
   `FRA` text logo is gone entirely.
V2 The mark is inline SVG, matches §3.1 geometry, renders as **one** silhouette at
   24–32px, and the favicon is a `data:` URI — **no new browser file**, allowlist
   test still passes.
V3 `Frankfurt Airport · FRA` appears as context near the board.
V4 Three tabs exist in order Departures / Services / Help; **Departures is the
   default**; the active tab is marked by more than colour; tab semantics are
   correct (`tablist`/`tab`/`tabpanel`/`aria-selected`/`aria-controls`).
V5 The departure board is the visually dominant element and appears **above the
   fold** at 1280×900 and 375×667.
V6 Board rows show times with tabular numerals, and status is a **word label plus
   colour**; delay uses the on-navy amber, cancellation the on-navy red.
V7 `Flight data simulated` remains literal text, always visible on Departures.
V8 Profile is top-right, circular, accessible name exactly `Profile`, opens a
   separate view with a title and a Back control; Escape returns; focus enters the
   view and is restored to the button.
V9 Ask AI launcher is bottom-right; panel opens **above** it at ~70vh with visible
   clearance below the header; focus lands in the composer; Escape restores focus.
V10 The chat disclosure states deterministic / pre-written / not generative AI /
    declines rather than guesses, and is visible without scrolling at 320px.
V11 **`C-1` regression check:** the status left rule is visible on the main-page
    answer card (`data-status` styling must win over any generic article border).
    Assert by specificity-safe selector or computed style, not by eye.
V12 No horizontal overflow at 320/375/768/1280/1440px; every interactive target
    ≥44px; zero console errors on load.

**Authorised test edits (Agent 2):** rebranding requires updating the product-name
assertions `tests/server.test.js:42` and `tests/redesign.test.js:66`
(`Ask the Airport` → `Comfortfly`). That is sanctioned. **`Flight data simulated`
must not be weakened.** `tests/redesign.test.js:214` (`About this session`) and the
`:105/:245` "Ask AI" gate are replaced by the V4/V10 checks and may be re-scoped —
record what changed and why in the commit message. Nothing else in `tests/` may be
deleted.

---

## 10. File ownership

| Path | Owner | Notes |
| --- | --- | --- |
| `src/index.html` | **Agent 2** | Shell, inline SVG mark, tabs, profile view, board, chat panel |
| `src/styles.css` | **Agent 2** | The main lever for this round |
| `src/app.js` | **Agent 2** | Tab switching, view routing, board render, profile view, chat |
| `tests/visual.test.js` | **Agent 3** | New file — V1–V12 |
| `tests/layout.test.js` | **Agent 3** | May port generalisable checks from `a3de229` |
| `docs/VISUAL-REVIEW.md` | **Agent 3** | Review record |
| `team/agent-2-status.md` / `team/agent-3-status.md` | respective agent | Status |
| `docs/VISUAL-BRIEF.md` | **Agent 1** | This file |
| `src/matcher.js`, `src/flightSource.js`, `server.js` | **Agent 1** | Do not edit without asking |
| `docs/DEMO-SCRIPT.md`, `README.md`, `docs/PITCH.md` | **Agent 1** | Updated after integration |

**Invariants nobody may break:** the 11 source-checked answer cards and their
wording; the 16-source record; `informationStatus` honesty (verified / uncertain /
unavailable); `Flight data simulated` as literal text; the deterministic-matcher
disclosure; `h()` inserting text nodes only (never HTML — and it must expand
`dataset` into individual `data-*` attributes, never pass `dataset` to
`setAttribute`); the 5-entry static allowlist.

---

## 11. What this round is not claiming

No real passenger testing has occurred and none may be claimed. Screen-reader
output, real devices, 200% zoom, and colour-vision behaviour are **untested** and
must be reported as untested, not as passing. Visual approval requires someone to
look at the rendered page; a green suite is not visual approval.
