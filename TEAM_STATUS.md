# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: layout simplification - brief published, awaiting Agent 2 and Agent 3.**

The redesign was integrated and pushed at `eacded3` (51/51 tests). The user then
tried the application and asked for a simpler passenger interface: use more of the
screen width, move "Ask AI" to the bottom right with the chat opening above it at
about 70% of the viewport height, turn Profile into a separate view with a way
back, make the simulated flight schedule visible on load, and use fewer words with
an obvious first action.

The binding specification for this iteration is **`docs/LAYOUT-BRIEF.md`** on
`codex/layout-coordination`, which supersedes only sections 3, 4.2, 5 and 6 of
`docs/DESIGN-BRIEF.md`. The honesty rules in that brief still bind.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | At the airport under time pressure, needs a service or a flight answer |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) - unchanged |
| Sources in inventory | 16, all read on 2026-11-28 |
| Live flight data | None. Flight records are simulated and labelled as such. |
| Answer mechanism | Deterministic keyword matcher over pre-written cards. **Not a generative model.** |
| Automated tests | **51 passing, 0 failed, 0 skipped, 0 todo** at `eacded3` (`node --test "tests/*.test.js"`) |
| Integrated commits | `3d94edd`, `dd41ece`, `028e37d`, `fe2e804`, `bc55ddd`, `eacded3` |
| This iteration | Brief and handoffs published; UI and review branches not yet received |

## Branches for this iteration

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/layout-coordination` | `docs/**`, status files, `server.js`, `src/matcher.js`, `data/**` |
| Agent 2 | `codex/layout-ui` | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/layout-review` | `tests/**` (additive), `docs/LAYOUT-REVIEW.md` |

The `codex/redesign-*` branches are finished and must not be reused.

## The honesty constraints that still shape this phase

The launcher is labelled "Ask AI" because that is the requested product label, but
`src/matcher.js` is a keyword scorer with no model, no network call and no
generation. Leaving the room to state that visibly is not optional: the disclosure
must be readable without scrolling at 320px and must not be hidden in a tooltip or
a collapsed element.

The profile view must not imply an account, a sign-in, a saved booking or any
stored personal data. It carries the same honest facts it carried as a popover.

The flight schedule becoming more prominent makes the simulated label more
important, not less. A schedule that looks live is a worse defect than one that is
hard to find.

## Blocker needing the user

None. The brief is published; Agent 2 and Agent 3 can start.

## What is left

1. Receive `codex/layout-ui` and `codex/layout-review`, inspect branch history,
   integrate UI first then review.
2. Verify L1-L9 in a real browser with measured geometry at 320/375/768/1280/1440.
3. Update `docs/DEMO-SCRIPT.md` steps 8-9, `README.md` interface section, and the
   superseded sections of `docs/DESIGN-BRIEF.md`.
4. Commit, push, verify by `git ls-remote` and a clean clone.

## Honest limitations

- No live flight data. The schedule is simulated by design and labelled so.
- Three of eleven cards rest on an archived Fraport page (F-003).
- No real passenger testing has taken place and none is claimed.
- **No agent has assessed the interface as an image.** Image input is unavailable
  to this model and Agent 3 reported the same. Every visual claim in this project
  is a computed-style or geometry measurement. The stated rules are verified; the
  visual result is not.
- The matcher is keyword-based and can be beaten by unusual phrasing, which is why
  declines are a feature.
- Nothing is deployed. The application runs locally only.