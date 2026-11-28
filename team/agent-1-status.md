# Agent 1 status

Owner: Agent 1 (coordinator, design lead, integration, documentation, final testing).
Updated: 2026-11-28.

## Current stage

Redesign. The functional prototype is complete and integrated on `main` at
`028e37d` (pushed, verified by the GitHub API and by a clean clone running 32/32
tests). I have published the binding design brief and handed off concrete work to
Agents 2 and 3. Implementation and review are now their side of the line.

## Done in this phase

- Fetched and verified Git state: local `main` = `origin/main` = `028e37d`, clean
  working tree. Created and checked out `codex/redesign-coordination`.
- Ran the application locally (`node server.js`, port 4173) and inspected the
  current flows in a browser before making design decisions.
- **Inspected the answer mechanism instead of assuming what "AI" meant.**
  `src/matcher.js` is a deterministic keyword scorer - word weight 1, phrase
  weight 3, flight-number boost, five result kinds (`answer`, `ambiguous`,
  `out-of-scope`, `no-match`). No model, no network, no generation. `app.js`
  renders pre-written cards from `data/answers/*.json` by `answerId`. This is the
  evidence behind the mandatory "not generative AI" disclosure.
- **Found two constraints that would otherwise have burned the agents' time:**
  `server.js` serves only five routes via `STATIC_FILES`, so any new browser file
  404s; and `tests/server.test.js` asserts the served HTML contains
  `Ask the Airport` and `Flight data simulated`. Both are written into the brief.
- Wrote `docs/DESIGN-BRIEF.md` - visual direction, page structure, profile
  behaviour, chat launcher and panel behaviour, responsive layout, motion and
  reduced motion, file ownership, ten no-regress behaviours, acceptance criteria
  A1-A12, and known limitations.
- Split file ownership so the implementation and test branches are disjoint
  (`src/**` versus `tests/**`) and therefore merge without conflict.
- Wrote the Agent 2 and Agent 3 handoff blocks in `HANDOFFS.md` (H-009).
- Corrected the stale "no credentials, cannot push" claim that was still in
  `HANDOFFS.md`, `TEAM_STATUS.md`, and this file. The push had succeeded; leaving
  the old claim in place would have been a false statement in the project record.

## Next

1. Wait for `codex/redesign-ui` and `codex/redesign-review`.
2. Review both, integrate in that order, and re-run `node --test "tests/*.test.js"`
   plus the browser checks: profile panel, launcher, chat-vs-page answer parity,
   overflow at 320/375/768/1280/1440px, reduced motion, keyboard journey.
3. Update `README.md`, `docs/DEMO-SCRIPT.md`, `docs/PITCH.md`,
   `docs/EVIDENCE-LEDGER.md`, and the status files with actual results.
4. Record pass / fail / not tested honestly. Do not claim real passenger
   validation - none has taken place.

## Not tested (and why)

- **The redesign itself** - not yet implemented. A1-A12 are unassessed.
- **Real passenger testing** - no real passengers participated. Nothing in the
  project claims otherwise, and the redesign does not change that.
- **Screen reader output** - keyboard navigation, focus order, skip link and live
  region have been checked, but no assistive-technology session has been run.
- **Live flight data** - no feed exists to test against.
- **A real Fraport outage** - the source-failure path was tested with a controlled
  HTTP 502 route intercept, labelled as simulated in the test record.
- **Browsers other than the bundled Chromium** - not exercised.
- **Agent 3's D-4 test-glob failure** - not reproducible on Node v26.13.1; the
  change is kept but unproven.

## Earlier work (functional prototype)

- Inspected the workspace and repository; chose Frankfurt Airport (FRA) after
  verifying its pages return HTTP 200 to unauthenticated retrieval.
- Verified every cited fact against the publisher's own page and recorded
  publisher-supplied `lastmod` dates as `sourceUpdated` rather than treating the
  access date as proof of freshness.
- Wrote the answer contract, intent table, source inventory, and 11 answer cards.
- Built the prototype: dependency-free Node server, deterministic matcher, static
  UI, simulated flight fixtures with gap / conflict / stale handling.
- Fetched, reviewed and merged `codex/research` (`b3c0bca` -> `3d94edd`) and
  `codex/prototype` (`5e50cd8` -> `dd41ece`) with `--no-ff`. Zero file overlap, no
  conflicts, no work discarded.
- Adjudicated every finding as H-007, including the one claim (D-4) that could not
  be reproduced on Node v26.13.1.
- Fixed the two defects Agent 2 found in my own content: an unsourced 24-hour
  first-aid line, and an Area/Level attached to Sunflower pick-up points that the
  publisher never located. Adopted F-005 (Medical Devices page) as a second source
  for the accessibility card.