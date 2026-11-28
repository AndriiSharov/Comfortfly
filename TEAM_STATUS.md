# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: round 4 - full visual rebuild. Brief published; Agent 2 and Agent 3 can start.**

The redesign was integrated at `eacded3` (51/51 tests). The user then asked for a
simpler passenger interface (wider layout, chat bottom-right at ~70vh, Profile as a
separate view, a visible sample schedule). Agent 2 implemented that on
`codex/layout-ui` (`c43ec78`) and Agent 3 reviewed it on `codex/layout-review`
(`a3de229`). The user then **rejected the result**: it reads like a page of text
with buttons, and neither a wider container nor a new palette fixes that.

This round is therefore a **full visual rebuild**, not an adjustment. The binding
specification is **`docs/VISUAL-BRIEF.md`**, which supersedes sections 3, 4.2, 5 and
6 of `docs/DESIGN-BRIEF.md` and the whole of `docs/LAYOUT-BRIEF.md`. The honesty
rules in `docs/DESIGN-BRIEF.md` still bind unchanged.

## Clean base

Integration base is **`a647939`** (`main`). `codex/layout-ui` and
`codex/layout-review` are **dropped, not merged**: `c43ec78` branched from
`eacded3` before the layout brief existed, deletes that brief, reverts the status
files, and removes the brand and the navigation entirely. The review branch's
findings (`C-1`, `L-1`) are carried forward as requirements; none of its `src/**`
is reused. See `docs/VISUAL-BRIEF.md` section 2.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | At the airport under time pressure, needs a service or a flight answer |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) - unchanged |
| Sources in inventory | 16, all read on 2026-11-28 |
| Live flight data | None. Flight records are simulated and labelled as such. |
| Answer mechanism | Deterministic keyword matcher over pre-written cards. **Not a generative model.** |
| Automated tests | **51 passing, 0 failed, 0 skipped, 0 todo** on `a647939` (`node --test "tests/*.test.js"`) |
| Integrated commits | `3d94edd`, `dd41ece`, `028e37d`, `fe2e804`, `bc55ddd`, `eacded3`, `a358326`, `a647939` |
| This iteration | Brief published; visual UI and review branches not yet received |

## Branches for this iteration

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/visual-coordination` | `docs/**`, status files, `server.js`, `src/matcher.js`, `src/flightSource.js`, `data/**` |
| Agent 2 | `codex/visual-ui` | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/visual-review` | `tests/**` (additive only), `docs/VISUAL-REVIEW.md` |

Finished branches that must not be reused: `codex/redesign-*`, `codex/layout-*`.

## Why this round is structural, not cosmetic

The previous two rounds changed colour, spacing and container width. The complaint
was about **hierarchy**: nothing said where to look first. The rebuild borrows the
departure-board reading order - time, flight, destination, gate, status, in tabular
columns - because it is the one airport convention travellers already parse without
instruction. The board must be the dominant element on first paint.

## The honesty constraints that still shape this phase

The launcher is labelled "Ask AI" because that is the requested product label, but
`src/matcher.js` is a keyword scorer with no model, no network call and no
generation. The disclosure must be readable without scrolling at 320px and must not
be hidden in a tooltip, a `title`, or a collapsed element.

The profile view must not imply an account, a sign-in, a saved booking or any
stored personal data.

Making the flight schedule the centrepiece makes the simulated label more important,
not less. A schedule that reads as live is a worse defect than one that is hard to
find.

## Blocker needing the user

None. The brief is published; Agent 2 and Agent 3 can start.

## What is left

1. Receive `codex/visual-ui` and `codex/visual-review`, inspect branch history,
   integrate UI first then review.
2. Verify V1-V12 by measurement at 320/375/768/1280/1440, including the `C-1`
   status-rule regression check.
3. Deliver screenshots to the user and mark visual approval **pending** - no agent
   on this team can view images.
4. Update `docs/DEMO-SCRIPT.md`, `README.md` and `docs/PITCH.md` for the new
   navigation and launcher position.
5. Commit, push, verify by `git ls-remote` and a clean clone.

## Honest limitations

- No live flight data. The schedule is simulated by design and labelled so.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- **No agent has assessed the interface as an image.** Image input is unavailable
  to Agent 1, and Agent 3 reported the same. Every visual claim in this project is
  a computed-style, geometry or ASCII-raster measurement. The stated rules are
  verified; the aesthetic result is not approved.
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.