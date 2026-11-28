# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: integration complete, full test sweep passed, awaiting authenticated push.**

Agent 2's research branch and Agent 3's prototype branch are both merged into
`main`. All findings were adjudicated: two were real defects in the coordinator's
own content and are fixed, one was adopted, two were reviewed and accepted as-is,
and one of Agent 3's five claims could not be reproduced and is recorded as
unconfirmed rather than accepted on assertion.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | Delayed/cancelled flight, already at the airport, needs a service and knows their rights |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) |
| Sources in inventory | 16, all opened and read on 2026-11-28; all 16 URLs re-requested and HTTP 200 |
| Live flight data | None available. Flight cards are simulated and labelled as such. |
| Automated tests | 32 passing (`npm test`) |
| Manual browser checks | 22, all passing: pharmacy, flight status, unknown flight, all five flight fixtures, ambiguity, unsupported, no-match, source outage, status-border regression, keyboard-only, 375 / 768 / 1280 px |
| Integrated commits | `3d94edd` (research), `dd41ece` (prototype) - no conflicts |
| Repository state | Local `main` ahead of `origin/main` by 6 commits; **cannot push - no GitHub credentials in this environment** |

## Blocker needing the user

The repository `https://github.com/AndriiSharov/Comfortfly.git` exists and both agent
branches are pushed to it, but this environment has no GitHub credentials, so
`git push` fails with `Invalid username or token`. Everything is committed locally on
`main`. The user needs to run one authenticated push:

```bash
git push origin main
```

## What is left for the team

Nothing blocks a demo. If there is time after the push:

1. Someone with browser access to EUR-Lex could check Regulation 261/2004 text
   directly (CELEX 32004R0261) and settle the 3,000 / 3,500 km band question that
   Agent 2 raised as F-003. Automated retrieval is blocked, so it needs a human.
2. The three `uncertain` cards still rest on Fraport's archived page. A current
   replacement would raise them to `verified`.
3. The reduced-mobility parking source (F-004) remains verified but unused. Wiring a
   twelfth card to it is the cheapest way to add passenger value.

## Honest limitations

- No live flight data, so the flight strand is a verification route plus simulated
  fixtures, not a live board.
- Three of eleven cards rest on an archived Fraport page.
- No real passenger testing has taken place. None is claimed anywhere in the
  project.
- The matcher is keyword-based. It can be beaten by unusual phrasing; that is why
  declines are treated as a feature, not an error.
- Agent 3's reported Node test-glob failure (D-4) was not reproducible on Node
  v26.13.1. The change is harmless and kept, but it is unproven here.
