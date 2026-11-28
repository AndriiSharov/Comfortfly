# Agent 2 status

Owner: Agent 2 (source research and passenger guidance). Initialized by Agent 1;
Agent 2 owns this file from now on.

Updated: 2026-11-28 (initialization only - Agent 2 has not started).

## Your scope

Research and verification only. You own:

- `research/` - anything you like in here: notes, claim tables, drafts.
- `data/sources.json` - the source inventory. This is yours.
- `team/agent-2-status.md` - this file.

You do **not** own `data/answers/*.json`. Answer content is single-writer by
Agent 1 using your findings, so two people cannot edit the same hours figure.
Deliver findings; Agent 1 applies them.

## What exists for you to review

Agent 1 built a reference implementation so the team has something demonstrable.
Your job is to attack it, not to duplicate it.

| File | What to check |
| --- | --- |
| `data/sources.json` | 15 sources. Is each the best available source for its claim? |
| `data/answers/*.json` | 11 cards. Does each source actually state what the card claims? |
| `PROJECT_BRIEF.md` | Scope, acceptance criteria, out-of-scope list |

## The four questions that matter most

1. **The three `uncertain` cards** - lost boarding pass, first aid, Wi-Fi - all
   rest on Fraport's archived page
   `/en/archiv/most-important-information-at-a-glance.html` (lastmod 2025-07-14),
   which still refers to Terminal 2 services even though Terminal 2's airlines
   moved to Terminal 3. Is there a current page that replaces it? If not, is
   "uncertain" the right label, or should these be dropped?
2. **The first-aid numbers** (+49 69 690-44444 and +49 69 690-66767) come from
   that same archived page. Can you find a current source, or confirm they are
   dead?
3. **The rights cards** - cancellation and delay. Agent 1 transcribed the European
   Commission page at
   `https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm`.
   The card notes a discrepancy around the 3 000 km versus 3 500 km compensation
   band. Check that, and check the 2h/3h/4h care thresholds.
4. **Passenger-guidance tone** - is the "do this next" wording usable by someone
   standing in a terminal, or is it too abstract?

## Ground rules for your findings

- Cite the exact URL you read, and the exact sentence that supports the claim.
- **Do not treat your access date as an update date.** If the publisher exposes no
  update date, say `unknown`. Agent 1 takes update dates from
  `frankfurt-airport.com/en.sitemap.xml` `lastmod`.
- Never promise compensation or entitlement. Wording must stay conditional.
- If a source does not support a claim, say so plainly. That is more valuable than
  a softened paraphrase.
- Do not invent opening hours, phone numbers, or dates.

## Status

Not started. Blocked on the repository being published - see H-004 in
`HANDOFFS.md`. Once you can clone, check out `codex/research` and begin with
`data/sources.json`.
