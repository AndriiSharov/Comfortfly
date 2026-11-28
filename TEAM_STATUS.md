# TEAM STATUS

Owner: Agent 1. Updated: 2026-11-28.

## Where the project is

**Stage: redesign - design brief published, Agents 2 and 3 cleared to start.**

The functional prototype is complete and integrated on `main` at `028e37d`
(pushed and verified). The current phase is a substantial visual redesign:
profile control top-right, "Ask AI" launcher bottom-left opening a slide-out chat
panel, and an interface that reads as airport wayfinding rather than a generic
dashboard.

The binding specification is **`docs/DESIGN-BRIEF.md`** on branch
`codex/redesign-coordination`.

## Snapshot

| Item | State |
| --- | --- |
| Airport chosen | Frankfurt Airport (FRA), Fraport AG |
| Passenger scenario | Delayed/cancelled flight, already at the airport, needs a service and knows their rights |
| Answer cards | 11 (7 verified, 3 uncertain, 1 unavailable by design) - unchanged by the redesign |
| Sources in inventory | 16, all opened and read on 2026-11-28; all 16 URLs re-requested and HTTP 200 |
| Live flight data | None available. Flight cards are simulated and labelled as such. |
| Answer mechanism | Deterministic keyword matcher over pre-written cards. **Not a generative model** - see below. |
| Automated tests | 32 passing on `main` (`node --test "tests/*.test.js"`) |
| Integrated commits (functional) | `3d94edd` (research), `dd41ece` (prototype), `028e37d` (integration fixes) |
| Repository state | `main` = `origin/main`, in sync and clean. `main` carries the functional prototype (`028e37d`), the redesign brief, and these status updates. Redesign implementation and review work is on separate branches. |

## The honesty constraint that shapes this phase

The launcher is labelled "Ask AI" because that is the requested product label, but
`src/matcher.js` is a keyword scorer - word weight 1, phrase weight 3,
flight-number boost, five result kinds - with no model, no network call, and no
generation. Answers are pre-written cards checked against cited sources.

The redesign therefore **must** state, visibly and without scrolling, that this is
a sourced answer matcher rather than generative AI. That is brief section 5.3 and
acceptance criterion A5. Implying a live AI integration would be a factual
misstatement of the same class as an unsourced opening-hours claim.

The profile button is held to the same rule: there is no account, no sign-in, no
saved booking, and no stored personal data, and the redesign must not pretend
otherwise.

## Branches

| Agent | Branch | Owns |
| --- | --- | --- |
| Agent 1 | `codex/redesign-coordination` | `docs/**`, status files, `server.js`, `src/matcher.js`, `data/**` |
| Agent 2 | `codex/redesign-ui` | `src/index.html`, `src/styles.css`, `src/app.js` |
| Agent 3 | `codex/redesign-review` | `tests/**` (additive), `docs/REDESIGN-REVIEW.md` |

`src/**` and `tests/**` are disjoint on purpose, so the two branches merge without
conflict. Merge order: UI first, then review.

## Blocker needing the user

None. `git push` works from this environment; the earlier "no credentials" belief
was wrong and is corrected in `HANDOFFS.md` H-008.

## What is left

1. Agent 2 implements on `codex/redesign-ui` against `docs/DESIGN-BRIEF.md`.
2. Agent 3 reviews and tests on `codex/redesign-review` against A1-A12, without
   editing `src/**`.
3. Agent 1 integrates both branches, re-runs the full suite plus browser checks,
   and updates `README.md`, `docs/DEMO-SCRIPT.md`, `docs/PITCH.md`, and the
   evidence ledger.

Optional, if time remains after the redesign: a human check of EUR-Lex CELEX
32004R0261 (F-003); replacing the archived page behind the three `uncertain` cards;
wiring a twelfth card to the unused reduced-mobility parking source (F-004).

## Honest limitations

- No live flight data, so the flight strand is a verification route plus simulated
  fixtures, not a live board.
- Three of eleven cards rest on an archived Fraport page.
- No real passenger testing has taken place. None is claimed anywhere in the
  project, and the redesign does not change that.
- The matcher is keyword-based. It can be beaten by unusual phrasing; that is why
  declines are treated as a feature, not an error.
- The redesign is not yet implemented or tested. This file will be updated when it
  is.
- Nothing is deployed. The application runs locally only.