# HANDOFFS

Coordinator-owned record of decisions and integration handoffs. Append, do not
rewrite history.

---

## H-001 - 2026-11-28 - Coordinator - Scope locked

Chose **Frankfurt Airport (FRA)** and the scenario *"my flight is delayed or
cancelled and I am already at the airport"*. Chose a keyword matcher over an LLM
because an invented answer is the specific failure this challenge penalises.

Full detail in `PROJECT_BRIEF.md`.

**Consequence for Agents 2 and 3:** do not re-scope. Work within the eleven
topics and four declined topics already defined.

---

## H-002 - 2026-11-28 - Coordinator - Answer contract published

`data/schema/answer.schema.json` is the shared contract. Answer content lives in
`data/answers/*.json` and is owned by Agent 1, using Agent 2's verified findings.

**Consequence:** Agent 2 delivers findings, not edits to `data/answers/`. Agent 3
proposes implementation changes on `codex/prototype`.

---

## H-003 - 2026-11-28 - Coordinator - Live flight data ruled out honestly

Fraport's departures board is client-side rendered and its static HTML contains
placeholder text, so there is no free unauthenticated machine-readable feed.

**Decision:** the flight strand is an official verification route plus five
explicitly simulated fixtures. `/api/flights?mode=live` is a real failing
endpoint (HTTP 502, no `flights` key) used as the controlled source-failure test.

**Consequence:** no team member may describe the flight board as live. The word
"simulated" appears on the payload, the panel heading, the page header, and the
warning above the fixture.

---

## H-004 - 2026-11-28 - Coordinator - Repository access blocker

Inspected `https://github.com/AndriiSharov/Comfortfly.git`:
- HTTP 200, `private: false`, `default_branch: main`, `size: 0`.
- `GET /branches` returns `[]`; `GET /commits` returns 409 (empty repository).
- `git push --dry-run origin main` fails: `Invalid username or token. Password
  authentication is not supported for Git operations.`

So the repository is genuinely empty and this environment has no GitHub
credentials.

**Decision:** do not work around it, and do not ask for a token in chat. Prepare
everything locally, commit it, and give the user an exact publish command.

**Consequence:** until the user publishes, Agents 2 and 3 cannot see any of this.
The user must run the publish steps in the section below.

---

## H-005 - 2026-11-28 - Coordinator - Fixes found by browser testing

Found and fixed by testing the running app, not by reading the code:

1. `replaceChildren(...)` stringified a `null` into a literal "null" text node
   under the flight card. Now filters falsy children.
2. A class-level `display` rule outranked the UA `[hidden]` rule, so the fixture
   picker stayed visible during a source outage. Added `[hidden] { display: none
   !important; }`.
3. The outage path left the "official board" link as `href="#"`. The link is now
   set before any fetch that can fail.
4. The outage message printed a double period (`...configured..`).
5. A cancelled flight showed boarding as "Not published yet", implying it might
   still be published. Now "not applicable" when the status is cancelled.
6. The pharmacy card asserted "Non-Schengen departure area, past passport control"
   and "landside departures hall", which **no Fraport page states**. Those clauses
   were removed and replaced with an explicit "not stated on the page" condition.
7. The hint text hard-coded "11 verified topics" while only 7 cards were
   verified. Now computed from the loaded cards at runtime so it cannot drift.
8. `first-aid.json` claimed 112 was confirmed on a current source while citing
   none. Verified 112 against `digital-strategy.ec.europa.eu/en/policies/112`,
   added it to the source inventory, and corrected the wording.

**Consequence:** claims that no source supports are treated as defects of the same
severity as a broken link.

---

## H-006 - 2026-11-28 - Coordinator - All automated tests passing

`npm test` reports **30 passed, 0 failed**, covering the answer contract, source
dates, http/authoritative-host rules, rights conditionality, matcher behaviour,
and the server's outage contract. (Superseded by H-007: the integrated suite is now
32 tests.)

---

## H-007 - 2026-11-28 - Coordinator - Research and prototype branches integrated

**Branches integrated.** Both branches were forked from `main` at `64f16e4` and had
**zero file overlap**, so neither agent's work was at risk.

| Branch | Tip commit | Merged as | Content |
| --- | --- | --- | --- |
| `codex/research` | `b3c0bca` | `3d94edd` (`--no-ff`) | `research/fra-evidence-ledger.md`, `research/passenger-guidance.md`, Agent 2 status |
| `codex/prototype` | `5e50cd8` | `dd41ece` (`--no-ff`) | Flight-number routing, `dataset` expansion, focus handling, test script, 2 regression tests |

No conflicts. No commits were discarded, reset or force-pushed.

**Verdicts on Agent 3's five claimed defects (D-1 to D-5):**

| ID | Verdict |
| --- | --- |
| D-1 bare flight number matched nothing | **Confirmed.** `LH400` fell through to a decline. Fixed; now reaches flight status without displacing a topical match. |
| D-2 answer cards had no status border | **Confirmed, and serious.** `h()` passed a `dataset` object to `setAttribute`, coercing it to `"[object Object]"`, so `data-status` was never set and every card rendered with the *verified* border. The interface was mislabelling evidence quality. Root cause traced to the initial commit `689f0bf`. Fixed and re-verified in the browser. |
| D-3 focus not moved to the answer | **Confirmed.** Fixed with `tabindex="-1"` plus blur cleanup; keyboard journey re-tested. |
| D-4 test glob failed | **Not reproducible here** on Node v26.13.1 - both `node --test tests/` and the glob form pass. The glob change is harmless and is kept, but it is recorded as unconfirmed rather than accepted on assertion. |
| D-5 flight boost ordering | **Accepted.** Alphabetical tiebreak added; determinism test still passes. |

**Verdicts on Agent 2's findings:**

| ID | Verdict |
| --- | --- |
| F-001 pharmacy next step claimed a 24h line | **Confirmed defect, mine.** No source states those hours. Removed. |
| F-002 Sunflower T1 row carried an unpublished Area/Level | **Confirmed defect, mine.** Fixed. |
| F-003 EC page's own 3,000/3,500 km inconsistency | **Accepted as-is.** The card already discloses it and tells the passenger to treat borderline distances as uncertain. EUR-Lex blocks automated retrieval, so the regulation text is not cited. |
| F-004 reduced-mobility parking unused | **Accepted as-is.** Documented as unused inventory rather than silently dropped. |
| F-005 Medical Devices page available as corroboration | **Adopted.** Added to the inventory and cited on the accessibility card, giving the free-carriage rule two current sources. |

**Content changes made during integration** (all in `data/`, all coordinator-owned):

1. `pharmacy-locations.json` - next step now reads "ask at the nearest Service
   Point (Terminal 1, Area B, Level 2, daily 06:00-22:00), or call 112 in an
   emergency". `fra-service-point` added to the card's `sources[]` so the newly
   cited hours are attributable, and `ec-112` backs the 112 reference.
2. `sunflower-lanyard.json` - the unsupported `location` objects were removed from
   both terminal variants. The variant detail now names the two desks exactly as
   the Sunflower page does, and states Area B / Level 2 **for the Service Point
   only**, because that is the only one of the two with a published location
   (`fra-service-point` was already cited on the card).
3. `accessibility-assistance.json` - added a condition about the free-carriage
   rules for medical aids, added `fra-med-devices` to `sources[]`, and extended
   `statusDetail` to record that the rule now has two independent current sources.
4. `sources.json` - `fra-med-devices` added (16 sources).
5. `src/index.html` - the official-board link shipped as `href="#"` until JS ran;
   it now carries the real Fraport URL from first paint.

**Verification performed.** `node --test "tests/*.test.js"` -> **32 passed, 0
failed**. 22 manually executed browser checks pass, including the D-2 status-border
regression across all 11 cards (7 verified / 3 uncertain / 1 unavailable, each with
its distinct border), keyboard-only journey, and 375 / 768 / 1280 px layouts with no
overflow. All 16 cited URLs returned HTTP 200.

**Status of this handoff: complete locally, NOT pushed.** See the blocker below.

---

## H-008 - 2026-11-28 - Coordinator - Push blocker still open

Local `main` is **ahead of `origin/main` by 6 commits**. This environment has no
GitHub credentials, and `git push --dry-run` fails with `Invalid username or token.
Password authentication is not supported`. No workaround was attempted and no
credential was requested in chat.

The user must run one authenticated push:

```bash
git push origin main
```

`codex/research` and `codex/prototype` are merged into `main`, so their work is
included in that single push. Those remote branches are left untouched - they are
not deleted or rewritten.

---

# TEAM HANDOFF - copy this block to Agents 2 and 3

## Airport

Frankfurt Airport (FRA), operated by Fraport AG. Official site
`https://www.frankfurt-airport.com`. Timezone Europe/Berlin.

Why FRA: its English service pages return HTTP 200 to unauthenticated retrieval
and its `en.sitemap.xml` exposes publisher-supplied `lastmod` dates. Several other
candidate airports returned 403, which would have made source verification
impossible.

## Primary passenger and scenario

An international traveller already at FRA for a flight today, who does not know
the airport. Their flight is delayed or cancelled; they also need a specific
service (pharmacy, accessibility assistance) and want to know what they are
entitled to.

**The decision:** what to do in the next hour, and what they can actually ask for.

## Supported questions (11 cards)

Pharmacy (3 outlets, different hours) / accessibility assistance / Sunflower
lanyard / train instead of flying / which terminal and the Terminal 3 move /
flight cancelled / delay care and compensation / flight status (unavailable by
design - official route only) / lost boarding pass (uncertain) / first aid
(uncertain) / Wi-Fi (uncertain).

## Out of scope (declined with a reason)

Visa and entry requirements / medical advice / baggage compensation amounts /
security queue waiting time. Anything unmatched declines to a staffed Service
Point.

## Data and source format

Answer cards live in `data/answers/*.json` and follow
`data/schema/answer.schema.json`. Required fields: `id`, `intent`, `question`,
`answer`, `nextStep`, `informationStatus`, `sources[]`, `dateChecked`.
`informationStatus` is one of `verified`, `uncertain`, `outdated`, `unavailable`,
`simulated`.

Each source needs `title`, `publisher`, `url`, `dateChecked`, `sourceUpdated`, and
`sourceUpdatedBasis` (`sitemap-lastmod` / `page-stated` / `unknown`).

**Date discipline, non-negotiable:** `dateChecked` is when a person read the page.
`sourceUpdated` is the publisher's own update date, taken from
`frankfurt-airport.com/en.sitemap.xml` `lastmod`. A test fails the build if the two
are equal, or if a missing update date is not declared `unknown`.

Source inventory: `data/sources.json` (15 entries), owned by Agent 2.

## Live versus simulated flight data

- **Live: none.** Fraport's departures board is client-side rendered with
  placeholder text in its static HTML; there is no free machine-readable feed.
- **Simulated:** five fixtures in `data/fixtures/flights.simulated.json`, each
  carrying `simulated: true` and a disclaimer. The UI labels them in three places.
- `GET /api/flights?mode=live` **always returns HTTP 502** with no `flights` key.
  That is deliberate: it is the controlled source-failure path.

Nobody may describe the flight board as live, in code, UI copy, or a status file.

## Files and ownership

- Agent 1: `PROJECT_BRIEF.md`, `TEAM_STATUS.md`, `HANDOFFS.md`, `README.md`,
  `docs/`, `src/`, `server.js`, `data/answers/`, `data/schema/`,
  `data/intents.json`, `tests/`.
- Agent 2: `research/`, `data/sources.json`, `team/agent-2-status.md`.
- Agent 3: `team/agent-3-status.md`, plus proposed changes on `codex/prototype`.

Answer content is single-writer by Agent 1 using Agent 2's findings, so two people
cannot edit the same opening-hours figure.

## Branches

Integration branch `main`. Agent 2 works on `codex/research`, Agent 3 on
`codex/prototype`. Never force-push, never reset away work, never commit secrets.

## Technical constraints and setup

Node.js >= 20.11.0. **Zero dependencies** - nothing to install, no accounts, no API
keys.

```bash
node server.js      # http://localhost:4173
node --test tests/  # 30 tests
```

Windows: `npm` may fail under the PowerShell execution policy because `npm.ps1`
cannot load. Use `cmd /c "npm.cmd start"` or call `node` directly.

Current state: **30 tests pass**; browser checks documented in `README.md`; two
invented claims were found by testing and removed (H-005).

## Current blocker

The shared repository is empty and this environment has no GitHub credentials, so
nothing is pushed yet. See "Publishing" below.

---

# Publishing (action required by the user)

The repository is empty and this environment has no GitHub credentials. The full
project is already **committed** locally on `main`, so only one authenticated push
is needed.

```bash
cd <this project folder>

# Already committed locally on main - just push it.
# Authenticate once, using a credential helper or a PAT you supply yourself.
# Do not paste a token into a chat message.
git push -u origin main
```

If you ever need to rebuild the commit from scratch:

```bash
git add .
git commit -m "Add FRA passenger prototype and coordination files"
```

Create the two agent branches from `main` once it is pushed:

```bash
git branch codex/research
git branch codex/prototype
git push -u origin codex/research codex/prototype
```

Then tell Agents 2 and 3 to `git fetch` and work on their branches.

If you would prefer a different layout - for example the prototype at the
repository root versus under `prototype/` - say so before publishing, because
moving it afterwards churns every path in the documentation.
