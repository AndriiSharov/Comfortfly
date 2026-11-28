# PROJECT BRIEF - Challenge #6: Ask the Airport

Owner: Agent 1 (coordination, integration, documentation, final testing).
Status: scope agreed and implemented in a reference prototype; awaiting Agent 2
research review and Agent 3 implementation review.

## 1. Airport

**Frankfurt Airport (FRA)**, operated by **Fraport AG**.

Why this airport: it publishes a large set of stable English service pages under
`frankfurt-airport.com`, exposes publisher-supplied `lastmod` dates in
`en.sitemap.xml`, and those pages return HTTP 200 to an unauthenticated
requester. Several other candidate airports (Amsterdam, Heathrow, Copenhagen)
returned HTTP 403 to automated retrieval, which would have made the source
transparency requirement unverifiable.

Important: FRA's public departures board is rendered client-side and its static
HTML contains placeholder text. There is **no free, unauthenticated,
machine-readable flight feed**. The prototype therefore does not show live
flight data; see section 6.

## 2. Primary passenger and scenario

**Target passenger:** an international traveller already at or travelling to
Frankfurt Airport for a flight today, who is not a regular FRA user and lacks
local knowledge.

**Primary situation:** *My flight is delayed or cancelled and I am already at the
airport. I do not know which terminal to be in, I need a specific service (for
example a pharmacy or accessibility assistance), and I want to know what I am
entitled to.*

**The decision the passenger needs to make:** *What should I do in the next hour,
and what am I actually entitled to, given that the airport's own information is
partly unavailable, partly changing, and partly unverifiable?*

This situation deliberately connects all three required strands:

- an **airport service** (pharmacy, accessibility assistance, Sunflower lanyard,
  Service Point, first aid);
- **flight information or a verification route** (the official Fraport board, plus
  an explicitly simulated flight board to demonstrate gap handling);
- **practical disruption/assistance guidance** (EU cancellation and delay care,
  and the German enforcement route).

## 3. Supported questions

Eleven answer cards are implemented. Seven are `verified` against a current
Fraport/European Commission page, three are `uncertain` because their only
source is an archived Fraport page, and one (`flight-status`) is `unavailable`
by design and routes to the official board.

| Status | Topic |
| --- | --- |
| verified | Pharmacy: three Metropolitan Pharmacy outlets with different hours |
| verified | Accessibility / reduced-mobility assistance (48-hour airline rule) |
| verified | Hidden-disability Sunflower lanyard programme |
| verified | Train instead of flying (Deutsche Bahn Service Point) |
| verified | Which terminal / Terminal 3 move |
| verified | Flight cancelled - what to do (conditional EU rights) |
| verified | Delay - care and compensation (conditional EU rights) |
| unavailable | Flight status / gate / boarding - official verification route only |
| uncertain | Lost boarding pass (archived source) |
| uncertain | First aid / medical emergency (archived numbers + verified 112) |
| uncertain | Wi-Fi (archived source) |

## 4. Out of scope

Deliberately refused, with a stated reason rather than a guess:

- **Visa and entry requirements** - depends on nationality, residence and
  destination; decided by border authorities.
- **Medical advice** - symptoms, dosage, fitness to fly.
- **Baggage compensation amounts** - liability limits were not verified for this
  prototype, so no figure is stated.
- **Security queue waiting time** - Fraport publishes no machine-readable wait
  time.

Anything not matched to a sourced card falls through to a "no verified answer"
decline that points at a staffed Service Point.

## 5. Shared answer contract

Defined in `data/schema/answer.schema.json`. Every card carries:

- `question` - the passenger question or topic, in the passenger's words;
- `answer` - the answer text, with `**bold**` only (never HTML);
- `nextStep` - the practical next action;
- `informationStatus` - one of `verified`, `uncertain`, `outdated`,
  `unavailable`, `simulated`;
- `statusDetail` - why that status was chosen, in passenger-readable language;
- `conditions` - conditions and limits;
- `sources[]` - each with `title`, `publisher`, `url`, `dateChecked`,
  `sourceUpdated`, `sourceUpdatedBasis`;
- `verificationRoute` - the official route the passenger can use to check the
  answer themselves;
- `dataMode` - `static-official` or `none`.

`sourceUpdatedBasis` is deliberately explicit (`sitemap-lastmod`, `page-stated`,
`unknown`) because the date a page was viewed is not evidence that its content is
current. An automated test fails the build if `sourceUpdated` equals
`dateChecked`, or if a missing update date is not declared as `unknown`.

## 6. Live versus simulated flight data

- **Live:** nothing. No flight feed is configured.
- **Static official:** all 11 answer cards, transcribed from publisher pages.
- **Simulated:** the flight board fixtures in `data/fixtures/flights.simulated.json`
  (`FX-ON-TIME`, `FX-GATE-MISSING`, `FX-CANCELLED`, `FX-CONFLICT`, `FX-STALE`).
  Every payload carries `simulated: true`, a disclaimer string, and the official
  board URL. The UI repeats the label three times: page header, panel heading, and
  the warning above the fixture.

The flight adapter (`src/flightSource.js`) implements only `simulated`. Asking for
`?mode=live` **throws by design**, and the API answers HTTP 502
`flight_source_unavailable` with no `flights` field. That is the controlled
source-failure path used in testing; it is a real failing endpoint, not a mock
flag inside the UI.

## 7. Acceptance criteria

A1. `npm start` serves the app with no dependencies, accounts, or API keys.
A2. `npm test` passes all tests.
A3. Every passenger-facing factual claim is attributable to a cited source that
    actually states it.
A4. Every answer shows source title, publisher, URL, date checked, and publisher
    update date when one is published.
A5. No answer invents a gate, boarding time, opening hour, or entitlement.
A6. Unavailable flight data is labelled unavailable and offers the official board.
A7. A missing gate reads as "not yet assigned", never as a cancellation.
A8. Stale data is labelled with its age against a declared freshness limit.
A9. Conflicting data shows both values and refuses to pick one.
A10. An ambiguous question asks the passenger to disambiguate instead of guessing.
A11. An unsupported question is declined with a reason.
A12. Passenger-rights wording is conditional and never promises compensation.
A13. A source failure produces an explicit error with no fallback content.
A14. The main journey is completable by keyboard alone.
A15. No horizontal overflow at 375 px, and a usable two-column layout at 1280 px.
A16. All answer text is inserted as text nodes; no HTML is parsed from content.

## 8. Technical decisions

- **Node.js standard library only.** No dependencies, so the demo cannot fail
  because of package resolution, and there is no secret to leak. Note for Windows
  users: `npm.ps1` may be blocked by PowerShell execution policy; use
  `cmd /c "npm.cmd start"` or `node server.js`.
- **Shared matcher module.** `src/matcher.js` is plain ESM used by both the
  browser and `node --test`, so routing behaviour is unit-testable without a DOM.
- **Deterministic matching, not an LLM.** Word weight 1, phrase weight 3, ties
  surfaced as ambiguity, and an alphabetical tiebreak so output is stable. A model
  that invents an answer is exactly the failure mode this challenge penalises.
- **Text nodes only.** `h()` and `richText()` never use `innerHTML`.
- **JSON data, not code.** Answer cards are reviewable by a non-programmer, which
  is what makes the Agent 2 review step meaningful.

## 9. File ownership

| Owner | Paths |
| --- | --- |
| Agent 1 | `PROJECT_BRIEF.md`, `TEAM_STATUS.md`, `HANDOFFS.md`, `README.md`, `team/agent-1-status.md`, `docs/`, `server.js`, `src/app.js`, `src/styles.css`, `src/index.html`, `data/answers/`, `data/schema/`, `data/intents.json`, `tests/` |
| Agent 2 | `research/` - source inventory proposals, claim-by-claim verification notes, passenger-guidance wording. Agent 2 owns `data/sources.json` and `team/agent-2-status.md`. |
| Agent 3 | `team/agent-3-status.md`, plus any implementation it proposes. New implementation files are added by Agent 3 on `codex/prototype` and integrated by Agent 1, so `src/` stays single-writer during the hackathon. |

Rationale: the fastest way to lose this challenge is two people editing the same
answer JSON with different numbers. Answer content is therefore single-writer by
Agent 1 using Agent 2's verified findings, and implementation is single-writer
per file.

## 10. Branches

- `main` - integration branch. Only reviewed, working states land here.
- `codex/research` - Agent 2.
- `codex/prototype` - Agent 3.

Never force-push. Never commit secrets. If a push needs credentials the
environment does not have, stop and report the blocker rather than working around
it.
