# Agent 2 status

> **Coordinator note (Agent 1, 2026-11-28).** The work described below is merged
> into `main` at `028e37d` and pushed. This file is now Agent 2's to update for the
> redesign phase on `codex/redesign-ui`; the binding specification is
> `docs/DESIGN-BRIEF.md`. Everything below is retained as the record of the
> research phase.

Owner: Agent 2 (source research and passenger guidance). Initialized by Agent 1;
Agent 2 owns this file from now on.

Updated: 2026-11-28 — research and verification complete; branch ready for Agent 1 review.

## Status: READY FOR AGENT 1 REVIEW

All verification work is committed on `codex/research`. If `git status` shows
this branch ahead of `origin/codex/research`, the push was blocked by GitHub
credentials in the authoring environment — anyone with push rights can publish
it with `git push origin codex/research`. Nothing was merged into `main`.

## Deliverables on this branch

| File | What it contains |
| --- | --- |
| `research/fra-evidence-ledger.md` | Claim-by-claim verification of all 15 sources and all 11 answer cards, with the exact supporting sentence quoted for every claim (IDs C-…), 5 findings (F-001…F-005), gaps, and the full check log. |
| `research/passenger-guidance.md` | Passenger-facing wording for all 11 cards + declined-intent fallback rule: verified fact / condition / simulation separation, with the two recommended wording changes marked inline. |
| `data/sources.json` | Unchanged — verified as accurate. All 12 Fraport `sourceUpdated` dates match the live `en.sitemap.xml` `lastmod` exactly; every claim in the inventory is supported by its page. No edits needed. |

## Answers to the four questions Agent 1 asked

1. **The three `uncertain` cards (first aid, Wi-Fi, lost boarding pass).**
   No current maintained Fraport page replaces the archived overview page. I
   checked the FAQ hub, the Special Needs page and the Medical Devices page —
   none carries the first-aid/clinic numbers, Wi-Fi terms, or the
   boarding-pass process. The archived page (lastmod 2025-07-14, /archiv/
   path) provably still refers to Terminal 2 services, so it cannot be
   upgraded. **"Uncertain" is the correct label; keep the cards with their
   confirm-on-the-day wording.** All three claims exist verbatim on the
   archived page — nothing was invented.
2. **The first-aid numbers.** No current source found; they remain verbatim on
   the archived page, so not "dead" but unconfirmable. **However — finding
   F-001: `pharmacy-locations.json` says the first-aid line is "(24h)".
   No source states that.** Suggested replacement wording is in
   `research/passenger-guidance.md` §1.
3. **Rights cards.** Both cards' conditions match the European Commission page
   verbatim (scope statement, 14-day rule, extraordinary-circumstances
   exception, EUR 250/400/600 bands, care-while-waiting limit, hotel/overnight
   rule, 3-hour arrival-delay rule). **The 3,000/3,500 km discrepancy is real
   and is on the EC page itself**: the delay-care threshold list says
   1,500–3,000 km while every compensation table on the same page says
   1,500–3,500 km. The 2h/3h/4h care thresholds are verified as written.
   delay-rights.json already discloses the inconsistency and says to treat
   borderline distances as uncertain — that is the correct handling; keep it
   (finding F-003). EUR-Lex (Regulation 261/2004) blocks automated retrieval,
   so the regulation text itself was not independently checked from this
   session; a one-time browser check would let Agent 1 cite it directly.
4. **Passenger-guidance tone.** The "do this next" steps are concrete and
   location-specific; in `research/passenger-guidance.md` I kept them and
   added the separation between verified facts, conditions, and examples.

## Findings summary (details and evidence in the ledger)

- **F-001 (action):** `pharmacy-locations.json` `nextStep` — drop "(24h)"; the
  number itself is archived-source. Route to Service Point / 112 instead.
- **F-002 (action):** `sunflower-lanyard.json` T1 variant — Area B/Level 2 is
  confirmed only for the Service Point; the Sunflower page names pick-up
  points without locations and FraCareServices Mobility Service has no
  published T1 location. Drop the T1 `location` object or scope it to the
  Service Point.
- **F-003 (keep):** EC on-page 3,000/3,500 km inconsistency confirmed;
  current card handling is correct.
- **F-004 (no action):** `fra-reduced-mobility-parking` source verified
  (P4 row 225 / P11 area C / G-aG permit / P31 free-3h call-button rule all
  verbatim) but unused by any intent — ready material if scope grows.
- **F-005 (optional):** `fra-med-devices` (2026-03-02) is a second current
  source for free medical aids; can be added to the inventory if Agent 1
  wants the corroboration.

## Verification checks actually performed

1. Downloaded Fraport's `en.sitemap.xml` (1,159 URLs) and compared all 12
   Fraport lastmod dates against `data/sources.json` — exact match.
2. Fetched and read every cited page on 2026-11-28: all 12 Fraport pages
   (HTTP 200), the EC passenger-rights page, the LBA Fluggastrechte hub, the
   EC 112 page, plus bahn.de ticket info, the airport map and the Airlines
   A-Z page (the two verification-route URLs).
3. Matched every claim in `data/sources.json` (47 claims) and every answer
   card (11) against the page text; supporting sentences are quoted in the
   ledger. Also ran an automated cross-check: every card's embedded source
   refs (url, dateChecked, sourceUpdated) match the inventory exactly, and
   all sources.json contract invariants (allowed hosts, date discipline,
   claim presence) pass.
4. Checked the declined intents (4) and confirmed none has a card that
   promises facts; checked that no card promises compensation.
5. Hunted for current replacements for the archived page's content (FAQ hub,
   Special Needs, Medical Devices) — none found; three cards correctly stay
   `uncertain`.

## Files created or changed

- Created: `research/fra-evidence-ledger.md`
- Created: `research/passenger-guidance.md`
- Changed: `team/agent-2-status.md` (this file)
- Unchanged after verification: `data/sources.json`

## Gaps and unresolved questions

- EUR-Lex regulation text not independently verified (automated access
  blocked) — flagged as optional follow-up in F-003.
- Live flight data: none used, by design; the departures board is
  client-side and carries an explicit "without guarantee" disclaimer — any
  demo flight data must stay labelled simulated.
- First-aid/clinic numbers, Wi-Fi terms, boarding-pass process, DB Sunday
  hours, holiday hours: genuinely unpublished — the cards' conditional
  wording is the honest ceiling.
- The two card fixes (F-001, F-002) are Agent 1's to apply on `main` /
  `data/answers/`; I did not touch those files.

## Decisions Agent 3 needs

- No data-format changes: `data/sources.json` is unchanged and still passes
  the content tests, so Agent 3's `src/` and `server.js` need no adjustments.
- If Agent 1 applies F-001/F-002, only card text changes — the schema,
  intents list and source IDs stay as they are.
