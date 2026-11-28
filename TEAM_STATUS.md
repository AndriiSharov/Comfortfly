# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: working reference prototype complete and tested; waiting for Agent 2
research review and Agent 3 implementation review.**

The coordinator built a complete, running prototype against verified primary
sources so that the team has something demonstrable regardless of how the other
two workstreams land. That is a reference implementation, not a substitute for
Agent 2's verification and Agent 3's engineering.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | Delayed/cancelled flight, already at the airport, needs a service and knows their rights |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) |
| Sources in inventory | 15, all opened and read on 2026-11-28 |
| Live flight data | None available. Flight cards are simulated and labelled as such. |
| Automated tests | 29 passing (`npm test`) |
| Manual browser checks | Pharmacy, flight status, all five flight fixtures, ambiguity, unsupported, no-match, source outage, keyboard-only, 375 px and 1280 px |
| Repository state | Local repo ready; **cannot push - no GitHub credentials in this environment** |

## Blocker needing the user

The shared repository `https://github.com/AndriiSharov/Comfortfly.git` is empty
(no branches, no commits), and this environment has no GitHub credentials, so
`git push` fails with `Invalid username or token`. Everything is committed-ready
locally; see `HANDOFFS.md` section "Publishing".

## What Agent 2 should do next

Review `data/sources.json` and `data/answers/*.json` claim by claim. Specifically:

1. Confirm or challenge the three `uncertain` cards (lost boarding pass, first aid,
   Wi-Fi) - is there a current Fraport page that replaces the archived one?
2. Confirm the two rights cards against the European Commission page, and say
   whether the 3 000 km / 3 500 km compensation-band discrepancy is worth flagging
   more loudly.
3. Look for a current, non-archived source for the first-aid and clinic numbers.

## What Agent 3 should do next

Review the implementation. Specifically:

1. Reproduce `npm test` and confirm 29/29.
2. Assess the deterministic matcher (`src/matcher.js`) - is a keyword matcher the
   right call, or is there a lower-risk routing approach?
3. Confirm the simulated-flight guardrails are tight enough for the judges.
4. Propose concrete changes on `codex/prototype` rather than editing `src/` on main.

## Honest limitations

- No live flight data, so the flight strand is a verification route plus simulated
  fixtures, not a live board.
- Three of eleven cards rest on an archived Fraport page.
- No real passenger testing has taken place. None is claimed anywhere in the
  project.
- The matcher is keyword-based. It can be beaten by unusual phrasing; that is why
  declines are treated as a feature, not an error.
