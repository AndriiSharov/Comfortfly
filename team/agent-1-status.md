# Agent 1 status

Owner: Agent 1 (coordinator, integration, documentation, final testing).
Updated: 2026-11-28.

## Current stage

Integration complete. Both agent branches merged, all findings adjudicated, full
test sweep passed. Awaiting one authenticated push from the user.

## Done

- Inspected the workspace and the shared repository. Repository was empty
  (no branches, no commits). Blocker recorded as H-004 in `HANDOFFS.md`.
- Chose Frankfurt Airport (FRA). Verified that its pages return HTTP 200 to
  unauthenticated retrieval, unlike several other candidate airports.
- Verified every cited fact against the publisher's own page, extracted the
  publisher-supplied `lastmod` dates from `en.sitemap.xml`, and recorded them as
  `sourceUpdated` rather than assuming access date implied freshness.
- Wrote the answer contract, the intent table, the source inventory, and 11
  answer cards.
- Built the prototype: dependency-free Node server, deterministic matcher, static
  UI, simulated flight fixtures with gap/conflict/stale handling.
- Wrote the automated test suite and kept it green throughout (30 -> 32 tests).
- Ran the Phase 4 manual checks in a real browser (see the table in `README.md`).
- Fixed defects found by testing, including invented claims (H-005 in `HANDOFFS.md`).
- **Fetched, reviewed and merged `codex/research` (`b3c0bca` -> `3d94edd`) and
  `codex/prototype` (`5e50cd8` -> `dd41ece`) with `--no-ff`. Zero file overlap,
  no conflicts, no work discarded.**
- Adjudicated every finding and recorded the verdicts as H-007, including the one
  claim (D-4) that could not be reproduced on Node v26.13.1.
- Fixed the two defects Agent 2 found in my own content: an unsourced 24-hour
  first-aid line, and an Area/Level attached to Sunflower pick-up points that the
  publisher never located. Adopted F-005 (Medical Devices page) as a second source
  for the accessibility card.
- Re-verified the status-border regression across all 11 cards, the keyboard
  journey, three viewport sizes, all five flight fixtures, and all 16 source URLs.
- Updated `README.md`, `docs/EVIDENCE-LEDGER.md`, `docs/DEMO-SCRIPT.md`,
  `docs/PITCH.md`, `TEAM_STATUS.md`.

## Next

1. The user runs `git push origin main` - this environment has no GitHub
   credentials. Local `main` is 6 commits ahead of `origin/main`.
2. Optional, if time remains: human check of EUR-Lex CELEX 32004R0261 (F-003);
   replace the archived page behind the three `uncertain` cards; wire a card to the
   unused parking source (F-004).

## Not tested (and why)

- **Real passenger testing** - no real passengers participated. Nothing in the
  project claims otherwise.
- **Screen reader output** - keyboard navigation, focus order, skip link and live
  region were checked, but no assistive-technology session was run.
- **Live flight data** - no feed exists to test against.
- **A real Fraport outage** - the source-failure path was tested with a controlled
  HTTP 502 route intercept, which is labelled as simulated in the test record.
- **Browsers other than the bundled Chromium** - not exercised.
- **Agent 3's D-4 test-glob failure** - not reproducible on Node v26.13.1; the
  change is kept but unproven.
