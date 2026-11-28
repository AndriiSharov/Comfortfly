# Layout brief - simpler passenger interface

Starting commit: `eacded3`. Three agents. Read time: about two minutes.

This supersedes `docs/DESIGN-BRIEF.md` sections 3 (page structure), 4.2 (profile
popover), 5 (chat panel position) and 6 (layout) only. Everything else in that
brief still binds, in particular the honesty rules.

## 1. Branches and ownership

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/layout-coordination` | `docs/**`, status files, `server.js`, `src/matcher.js`, `data/**` |
| Agent 2 | `codex/layout-ui` | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/layout-review` | `tests/**` (additive only), `docs/LAYOUT-REVIEW.md` |

Do not reuse `codex/redesign-*`. Agent 3 must not edit `src/**` while Agent 2 is
working. Merge order: UI first, then review.

## 2. What appears first on the home page

Top to bottom. Nothing above the question box except one line of identity.

1. **Header, one row.** `FRA` mark and `Ask the Airport` left, profile button far
   right. No second header row.
2. **One question.** Large: "What do you need right now?" Then the input and Ask
   button, at full width of the content column. This is the first action and must
   be reachable without scrolling at every width.
3. **Example chips.** Six, one line each where possible.
4. **One short line** of scope, under the input, not above it: answers are
   pre-written and source-checked, checked 2026-11-28, it declines rather than
   guesses. This is the required "not generative AI" disclosure - keep it visible,
   never in a tooltip or `<details>`.
5. **Sample flight schedule**, see section 3.
6. **Coverage** and footer, unchanged in content.

Word budget: no paragraph above the schedule longer than 25 words. Delete the
`.orientation` sentence; its meaning is in item 4. Keep the coverage-note sentence
as is - it carries the evidence-ledger claim.

## 3. Where the sample flight schedule goes

Directly below the chips, above Coverage, **always visible** - not hidden behind a
flight-status question. It is the second thing a passenger looks for.

- Keep the existing simulated fixtures and the existing outage branch exactly as
  they behave now: on a failed fetch, show the error, hide the picker, invent
  nothing.
- It must be unmistakable as a sample before any detail is read: heading plus a
  "Simulated - not real flights" tag in the board header, on the same screen as
  the first row of data, plus a link to the official Fraport departures board.
- Use the 5 existing fixtures. Do not add flights, gates, times or statuses.
- Keep `Flight data simulated` as literal text in the served HTML.

## 4. Profile opens a view, not a popover

The profile button stays top-right. It now opens a **separate view that replaces
the main content** - not an anchored 320px popover.

- Title: "Profile". Below it, the existing honest facts only: Frankfurt Airport
  (FRA), sourced topic count, content checked 2026-11-28, flight data simulated,
  no sign-in, no account, nothing stored or sent.
- **Way back: one control, labelled "Back", first in the view and first in the DOM
  inside it.** It returns to the home page with the previous answer still on
  screen. `Escape` does the same. Focus returns to the profile button.
- `#profile-panel[hidden]` while closed. `aria-labelledby` the title, `tabindex="-1"`
  on the container, focus moves into the view on open.
- No focus trap: it is a page view, not a modal.
- Do not invent accounts, bookings or personal data.

## 5. Chat: bottom-right, 70% height

- Launcher: `position: fixed`, **bottom-right**, above the safe-area inset. Label
  stays "Ask AI". Keep `aria-expanded` and `aria-controls`.
- Panel: anchored to the same right edge, **growing upward from the launcher**,
  height about `70vh`, and therefore **clear space above it** - panel top must be
  at or below 20% of the viewport height. Width `min(420px, 100vw - 32px)`.
- Slide in from the right, same 220ms, same reduced-motion override.
- Content order unchanged: header with the disclosure, transcript, composer.
  Sources stay behind the "Show sources" toggle. Answer path stays shared with the
  main page - one matcher, one renderer, identical wording and status labels.
- Escape closes and returns focus to the launcher.

## 6. Narrow screen (375px and below)

- One column. Question box first, still reachable without scrolling.
- Chat panel: full width, still anchored bottom, height `min(85vh, ...)`; header
  row stays; composer stays reachable above the keyboard. Focus is trapped while
  it covers the viewport.
- Profile view is a normal page at every width.
- No horizontal overflow at 320, 375, 768, 1280, 1440.
- All targets at least 44px.

## 7. Using the width

At 1440px the content column fills the viewport minus 32px, and the extra width
carries content: the schedule's fields laid out in columns, Coverage in two
columns, the answer card's sources in a second column beside the answer text.
**Padding a narrow column with empty space on both sides is the defect being
fixed** - do not just raise `max-width` and leave everything single-column.

## 8. Unchanged and not negotiable

- 11 sourced cards, 16 sources, the evidence ledger, `informationStatus` labels,
  `data-status` attributes, left rule plus word label for status.
- Simulated flight data stays labelled simulated everywhere it appears.
- One family, weights 400/600 only; one 8px radius; accent only on affordances;
  content surfaces flat, overlays may elevate.
- Both literal strings `Ask the Airport` and `Flight data simulated` must remain in
  the served HTML - `tests/server.test.js` asserts them.
- `server.js` serves exactly five files. Adding a sixth browser file 404s. Ask
  Agent 1 first.
- All 51 existing tests must still pass. Add tests; do not weaken or delete any.

## 9. Acceptance for this iteration

| # | Check |
| --- | --- |
| L1 | Question box and Ask button fully visible without scrolling at 320/375/768/1280/1440. |
| L2 | No `max-width` narrower than the viewport leaves unused side space at 1280 and 1440; measured content width is at least 90% of viewport minus 32px. |
| L3 | Profile opens a view with a visible "Back" control that restores the home page and returns focus to the profile button. |
| L4 | Launcher is bottom-right; its right edge is within 24px of the panel's right edge. |
| L5 | Chat panel height is 65-75% of viewport height and its top is at or below 20% of viewport height. |
| L6 | The schedule is visible on load with a simulated tag before any data row is read, and its outage branch still invents nothing. |
| L7 | The disclosure sentence is present, visible without scrolling at 320px, and not collapsed. |
| L8 | No horizontal overflow at any of the five widths. |
| L9 | 51 existing tests pass; new layout tests are additive. |

## 10. Honest limitation to keep

Nobody has assessed this visually as an image. Both reviewers work by
computed-style and geometry measurement. Do not claim a visual or usability
verdict in documentation, and do not claim real passenger testing.