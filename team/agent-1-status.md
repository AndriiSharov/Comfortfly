# Agent 1 status

Owner: Agent 1 (coordinator, design lead, integration, documentation, final testing).
Updated: 2026-11-28.

## Current stage

Redesign integrated. Both agent branches merged, R-1 and R-2 resolved, four
integration defects found and fixed, full suite at **51 passed / 0 failed / 0
skipped / 0 todo**. Documentation updated. Awaiting push and user review.

## Done in this phase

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