# Agent 1 status

Owner: Agent 1 (coordinator, design lead, integration, documentation, final testing).
Updated: 2026-11-28.

## Current stage

Layout simplification (third UI iteration). Brief and both handoffs published on
`codex/layout-coordination`. Awaiting `codex/layout-ui` and `codex/layout-review`.

The previous phase is complete: redesign integrated at `eacded3`, R-1 and R-2
resolved, four integration defects found and fixed, full suite at **51 passed /
0 failed / 0 skipped / 0 todo**, pushed and verified.

## This iteration

The user tried the redesigned app and asked for six changes: use more screen
width, move "Ask AI" to the bottom right, open the chat above that button at
about 70% of the viewport height, make Profile a separate view with a way back,
surface the simulated flight schedule on load, and cut words so the first action
is obvious to someone who rarely uses apps.

Inspection found the concrete causes:

- `.masthead`, `.orientation` and `main` all declared `max-width: 1080px` with
  `margin: 0 auto` - that is the empty space on both sides. Widening it alone is
  not enough; the brief requires the extra width to carry content, because a
  stretched single column would satisfy a CSS grep and still look wrong.
- `.profile-panel` was an anchored 320px popover, not a view.
- `.chat-launcher` was `left:`-anchored, and `.chat-panel` was a full-height
  left-hand drawer (`top: 0; bottom: 0; left: 0`), not a 70vh bottom-right panel.
- `#flight-panel` already existed with working simulated fixtures and a 502
  branch that invents nothing, but it was `hidden` until a flight question was
  asked. The schedule needed surfacing, not building.

Published `docs/LAYOUT-BRIEF.md` (deliberately short - about two minutes, unlike
the 448-line redesign brief), with L1-L9 acceptance criteria, and added H-011 to
`HANDOFFS.md` with the two copy-ready handoff blocks. The brief supersedes only
sections 3, 4.2, 5 and 6 of `docs/DESIGN-BRIEF.md`; the honesty rules still bind.

## Done in the previous phase

- Fetched `codex/redesign-ui` (`fe2e804`) and `codex/redesign-review` (`bc55ddd`).
  Inspected branch history before choosing an integration sequence: the review
  branch already contained a merge of the implementation branch, so merging review
  after UI produced no conflict and no duplicated work.
- **R-1 fixed.** `openProfile()` called `focus()` on a `<div>` with no `tabindex`,
  which is a silent no-op - focus stayed on the button and `Tab` skipped the open
  panel. Added `tabindex="-1"` rather than deleting the `focus()` call, because a
  dialog nothing announces is worse than one that announces. Verified in a live
  browser: `activeElement` is `#profile-panel` on open, `Escape` returns focus to
  `#profile-button` and hides the panel.
- **R-2 resolved.** The brief said "at most one elevation level" (2.2), "the only
  element allowed any elevation is the chat panel" (2.5), granted the profile
  popover "one elevation level" (4.2), and required "no shadow on more than one
  element" (A7). Literally, 2.5 and A7 forbid what 4.2 requires. Resolved as: the
  rule is about what *kind* of element may elevate, not a count. 2.2, 2.5 and A7
  amended together; the reasoning is recorded in brief section 12 rather than
  silently edited in.
- **Promoted the R-1 `todo` to an executing regression test**, then proved it gates
  by removing the `tabindex` and confirming the test fails. Added a second test for
  popover focus restoration and no-focus-trap.
- **Raised two touch targets to 44px**: the "Show sources" toggle (was 35px) and
  the chat Close button (was ~26px). Both are one-handed targets in a bright,
  crowded terminal - the exact condition the prototype targets.
- **Found a third font weight.** Computed styles showed 400, 600 *and* 700. The 700
  came from an unstyled `<strong>`, which the CSS never declared and the brief
  forbids. Pinned `strong, b` to 600 and added a test.
- Ran the passenger and flight regression set in a live browser: pharmacy, flight
  status, bare `LH400`, cancellation, accessibility, ambiguity, unsupported visa,
  unsupported medical, the 502 source-outage path, and `data-status` across all 11
  cards. All behaved correctly.
- Verified the Service Point claim (Terminal 1, Area B, Level 2, 06:00-22:00)
  against the cited Fraport page, which states it exactly.
- Updated `README.md`, `docs/DESIGN-BRIEF.md`, `docs/DEMO-SCRIPT.md`,
  `docs/PITCH.md`, `TEAM_STATUS.md`, and `HANDOFFS.md`.

## Next

1. Push `main`.
2. Optional: human EUR-Lex check (F-003); replace the archived page behind the
   three `uncertain` cards; wire the unused parking source (F-004).

## Not tested (and why)

- **Visual assessment.** I could not see the rendering: image input was unavailable
  to this model. Every visual claim in the README is a computed-style or geometry
  measurement, never an opinion about how it looks. Agent 3 had the same limit.
  Someone with eyes should look at it before the demo.
- **Screen-reader output.** Focus placement and `aria-*` state were asserted; no
  assistive-technology session was run, so no announcement behaviour is claimed.
- **Real passenger testing.** None took place. Nothing claims otherwise.
- **Real devices, 200% zoom, browsers other than bundled Chromium.** Not exercised.
- **Live flight data.** No feed exists.
## Round 4 - visual rebuild (this iteration)

The user rejected the layout simplification: "it reads like a page of text with
buttons". A wider container and a new palette do not address that, so this round is
a structural rebuild around the reading order of an airport departure board.

**Clean base: `a647939`.** I inspected `codex/layout-ui` (`c43ec78`) and
`codex/layout-review` (`a3de229`) and deliberately did not merge either.

- `c43ec78` branched from `eacded3`, which is **before** `docs/LAYOUT-BRIEF.md`
  existed, so it does not implement the brief it is named for - it deletes it.
  It also reverts `HANDOFFS.md`, `TEAM_STATUS.md` and this status file, and removes
  the brand and the three-tab navigation: `<title>` becomes `Ask the Airport`, the
  `FRA` text logo returns, and the profile control is labelled "About this session"
  with no person icon. Its `src` diff is +534/-1059 across three files.
- `a3de229` carries a clean merge of `c43ec78` plus a review worth keeping. I keep
  its findings, not its code. Notably `C-1` - `#result article { border }` at
  specificity (1,0,1) beating `article[data-status]` at (0,1,1) - is a defect
  **introduced by `c43ec78`**; on `a647939` the status rule uses
  `.answer-card[data-status]` at (0,2,0) and wins, so the clean base is not
  affected. It becomes a required regression check so it cannot come back.
- Agent 3's review edited `tests/redesign.test.js` (+57), breaching the additive-only
  rule I set. The edit was justified (popover-era assertions had to become view-era
  assertions) but I have restated the rule for this round.

**Work done before handing off:**

1. Computed WCAG contrast for the requested palette. All pairs pass AA
   (white/navy 15.72, teal/white 6.20, ink/white 15.02, page/navy 14.51).
2. Established by measurement that **no single amber or red passes on both navy and
   white**, so status needs surface-specific tokens. Recorded both columns and the
   reasoning that a word label is always present, so 3:1 applies rather than 4.5:1.
3. Designed and numerically verified the original mark. Requirements were one
   silhouette at 24-32px and a real enclosed runway cutout. I rasterised candidates
   and counted 4-connected components and enclosed holes at 32/28/24/20px. Earlier
   candidates failed because a slot cut from the thin blade severs the tip; the
   solution is a blunt folded wing with a heavy root thick enough to hold the
   cutout. Final geometry: **1 component and exactly 1 enclosed hole at every size**
   (hole 18px at 32, 10px at 28 and 24, 3px at 20). The exact `path d` is in the
   brief.
4. Wrote `docs/VISUAL-BRIEF.md` (V1-V12, one page of content, desktop and phone
   sketches naming what is visible before scrolling, file ownership, state and
   motion rules).
5. Explicitly authorised the two brand-coupled test updates Agent 2 needs, and only
   those; `Flight data simulated` must not be weakened.

**Not done yet:** no UI or review branch received, so nothing integrated, no visual
check of the rebuild, and no documentation update for the new navigation.

**Still unverified and blocking approval:** I cannot view images, and neither can
Agent 3. Screenshots must go to the user and visual approval marked pending. ASCII
rasterisation of the mark is legitimate evidence about geometry; it is not a
screenshot review.