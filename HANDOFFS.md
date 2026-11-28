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

**Resolved.** The push did succeed: `028e37d` is on `origin/main`, verified by the
GitHub API and by a clean clone that ran 32/32 tests. The earlier "no credentials"
diagnosis was wrong and is kept above only as a record of what was believed at the
time.

---

## H-009 - 2026-11-28 - Coordinator - Redesign scope, direction, and file ownership

The user requested a substantial visual redesign: profile control top-right, an
"Ask AI" launcher bottom-left, and a slide-out chat panel, with a design that reads
as airport wayfinding rather than a generic AI dashboard.

Before writing anything I inspected the answer mechanism rather than assuming what
"AI" meant in this codebase. `src/matcher.js` is a deterministic keyword scorer:
word weight 1, phrase weight 3, flight-number boost, five result kinds. There is no
model, no network call, and no generation. `src/app.js` renders pre-written cards
from `data/answers/*.json` by `answerId`. So the launcher may carry the requested
label "Ask AI", but the interface must say plainly that this is a **sourced answer
matcher, not generative AI**. That disclosure is now a mandatory, visible part of
the design (brief section 5.3) and an acceptance criterion (A5).

Two other constraints were discovered and written into the brief rather than left
for the implementers to trip over:

1. `server.js` serves only the five routes in `STATIC_FILES`. **Any new browser
   file would 404.** The brief requires Agent 2 to work inside the three existing
   files; the single permitted `STATIC_FILES` edit belongs to Agent 1.
2. `tests/server.test.js` asserts the served HTML contains `Ask the Airport` and
   `Flight data simulated`. Those two literal strings must survive the redesign.

Deliverable: **`docs/DESIGN-BRIEF.md`** on branch `codex/redesign-coordination`.
It is binding, records decisions rather than options, and carries acceptance
criteria A1-A12 plus ten behaviours that must not regress.

**Consequence for Agents 2 and 3:** branch as follows and do not edit outside your
ownership list. The two branches are deliberately disjoint (`src/**` versus
`tests/**`), so they merge without conflict.

| Agent | Branch | Owns | Must not touch |
| --- | --- | --- | --- |
| Agent 2 | `codex/redesign-ui` | `src/index.html`, `src/styles.css`, `src/app.js` | `src/matcher.js`, `data/**`, `tests/**`, `server.js`, any `.md` |
| Agent 3 | `codex/redesign-review` | `tests/**` (additive only), `docs/REDESIGN-REVIEW.md` | `src/**` while Agent 2 is working |
| Agent 1 | `codex/redesign-coordination` | `docs/**`, `TEAM_STATUS.md`, `HANDOFFS.md`, `team/**`, `server.js`, `src/matcher.js`, `data/**` | Agent 2's files during implementation |

---

## H-010 - 2026-11-28 - Coordinator - Redesign integrated; R-1 and R-2 resolved

`codex/redesign-ui` (`fe2e804`) and `codex/redesign-review` (`bc55ddd`) are merged
into `main`. The review branch already contained a merge of the UI branch, so
merging UI then review produced no conflict and no duplicated work. Nothing was
force-pushed or discarded.

**R-1 (real defect) - fixed.** `openProfile()` called `focus()` on `#profile-panel`,
a `<div>` with no `tabindex`. The call was a silent no-op: focus stayed on the
button and `Tab` skipped the open panel, so A2 ("the panel opens and states its
scope") was only half true. Added `tabindex="-1"`. The alternative - deleting the
`focus()` call - was rejected: a dialog that nothing announces is worse than one
that does.

Verified in a live browser: `activeElement` is `#profile-panel` on open, `Escape`
returns focus to `#profile-button` and hides the panel, and `Tab` moves out rather
than being trapped. The `todo` test was promoted to an executing regression check
and then **proved to gate**: removing the `tabindex` makes it fail.

**R-2 (brief contradicted itself) - resolved.** Sections 2.2, 2.5, 4.2 and A7 gave
four incompatible statements about shadows. Resolution: the rule is about what
*kind* of element may elevate - content surfaces stay flat, functional overlays may
float - not a count of elements. Two overlays open at once is legitimate. All four
places were amended together, and the reasoning is recorded in brief section 12
rather than edited in silently.

**Four defects found during integration, all fixed:**

1. `strong`/`b` had no rule, so the browser's default `700` leaked a third font
   weight into a design that permits two. Found by measuring computed styles in a
   browser, not by reading the CSS. Pinned to 600, with a test.
2. The "Show sources" toggle was 35px tall - under the 44px comfortable-touch
   minimum, on the control that reveals the evidence.
3. The chat Close button was ~26px.
4. Both sizing problems matter most in the intended context: one hand, bright
   terminal, time pressure.

**Checks actually run** (live browser, bundled Chromium, nothing inferred):

| Check | Result |
| --- | --- |
| Suite | 51 passed, 0 failed, 0 skipped, 0 todo |
| Chat vs main page parity | Identical question, status attribute, status label, body text, source list |
| Disclosure above the fold at 320px | Visible at y=120 of 768; not in `<details>`; no `title` |
| Overflow at 320/375/768/1280/1440 | None, closed or with the panel open |
| Launcher vs Ask button at 320px | No overlap |
| Reduced motion | Panel opens, focuses; transition 0s |
| Mobile focus trap | 0 escapes over 14 `Tab` presses |
| Passenger set | Pharmacy, flight status, `LH400`, cancellation, accessibility, ambiguity, visa decline, medical decline - all correct |
| 502 source outage | Explicit error, picker hidden, no invented data |
| `data-status` on all 11 cards | 7 verified / 3 uncertain / 1 unavailable, matching the data |
| Service Point claim | Re-read the Fraport page: Terminal 1, Area B, Level 2, 06:00-22:00 - exact |

**Not claimed.** Neither agent could see the interface: image input was unavailable,
so every visual statement is a computed-style or geometry measurement. No
screen-reader session ran. No real passengers. A human should look at it before the
demo.

---

# TEAM HANDOFF - copy this block to Agent 2 (redesign implementation)

Read `docs/DESIGN-BRIEF.md` on `codex/redesign-coordination` in full before
starting. It is binding; "must" means a reviewer may reject the work for not
following it.

## Your branch

`codex/redesign-ui`, branched from `main` once this brief is merged.

## Your files

`src/index.html`, `src/styles.css`, `src/app.js`. Nothing else. Specifically do
not edit `src/matcher.js`, `data/**`, `tests/**`, `server.js`, or any `.md` file.

## The one technical trap

`server.js` serves only `/`, `/index.html`, `/app.js`, `/matcher.js`,
`/styles.css`. **A new browser file you add will 404.** Implement inside the three
existing files. If you genuinely cannot, stop and report it - Agent 1 owns the
single `STATIC_FILES` edit; do not make it yourself.

## The design direction in one sentence

The interface is a wayfinding surface: every element earns its place by helping
the passenger decide where to go next. Read brief section 2 for the concrete
rules - one font family, two weights, five colour roles plus one signal-blue
accent reserved for interactive affordances, one 8px radius, hairlines instead of
shadows.

## What is banned

Brief section 2.2 lists these as rejectable: gradient backgrounds as the primary
idea, drop shadows on every surface (one elevation maximum), a card per content
block, marketing copy larger than answer text, a badge or pill on every row,
decorative icons that carry no information, and mixed corner radii.

## The two new components

- **Profile button**, top-right of the header, circular, 40px, accessible name
  "About this session", `aria-haspopup`. It opens a small anchored popover - not a
  focus-trapping dialog. Contents are listed in brief 4.2 and must stay honest:
  no sign-in, no account, nothing stored. Escape, click-outside, and clicking the
  button again all dismiss it; focus returns to the button.
- **"Ask AI" launcher**, fixed bottom-left, 8px radius (deliberately not a pill,
  so it is not confusable with the circular profile button). It opens a panel that
  slides in from the left over 220ms, `min(420px, 100vw)`, labelled and described
  in brief section 5. On mobile it covers the viewport and traps focus; on desktop
  the page behind stays visible and undimmed.

## The mandatory disclosure

Brief section 5.3. The panel header carries, directly under the title and visible
without scrolling:

> Sourced answer matcher - not generative AI. Answers come from pre-written cards
> checked against official sources. It will decline rather than guess.

Do not hide this behind a tooltip or an info icon. Do not soften it to the point
where it stops being a disclosure. A close paraphrase also appears once on the main
page near the input. This is the honest resolution of an "Ask AI" label on a
keyword matcher, and it is not optional.

## The chat panel is not a widget

It must reuse the same `ask()` path, the same matcher, the same cards, and the same
`renderAnswer` semantics. **The same question must never produce a different answer
in the panel than on the main page.** Agent 3 tests exactly that (A6). Do not add a
fake typing animation: the matcher is synchronous and local, so a simulated delay
would be theatre.

## Preserve these

Brief section 9 lists ten behaviours that must still work, including: the pharmacy
card with four sources, the simulated flight label, a real `data-status` attribute
on every card (a past defect silently dropped it - see the comment in `app.js`),
ambiguity offering a choice, unsupported questions declining with a reason, `LH400`
routing to the flight card, focus moving to the answer, and all 32 existing tests
passing. Also keep the literal strings `Ask the Airport` and `Flight data
simulated` in `index.html`.

## When you are done

Run `node --test "tests/*.test.js"` before pushing - all 32 must pass. Push
`codex/redesign-ui` and report which of A1-A12 you believe you satisfied and
anything you consciously deviated from.

---

# TEAM HANDOFF - copy this block to Agent 3 (redesign review and testing)

Read `docs/DESIGN-BRIEF.md` on `codex/redesign-coordination` in full before
starting. You review against it; acceptance criteria A1-A12 in section 10 are your
checklist.

## Your branch

`codex/redesign-review`.

## Your files

`tests/**` - **additive only**. Do not delete, weaken, skip, or loosen an existing
test to make the redesign pass. Plus `docs/REDESIGN-REVIEW.md` for your findings.

**Do not edit `src/**` while Agent 2 is implementing.** If you find a defect, record
it in `docs/REDESIGN-REVIEW.md` and report it; Agent 1 decides who fixes it. This
split is deliberate - `tests/**` and `src/**` are disjoint, so the two branches
merge without conflict.

## What to write in `docs/REDESIGN-REVIEW.md`

One row per acceptance criterion A1-A12 with: what you did, expected, actual, and
pass / fail / not tested. A criterion you could not exercise is "not tested" with
the reason, never a pass by inference.

## The checks that actually matter

1. **A5 and A6 are the trust checks.** A5: is the "not generative AI" disclosure
   visible in the panel without scrolling? A6: ask the same question in the chat
   panel and on the main page - same answer text, same status label, same status
   colour. If the panel can drift from the page, the redesign has introduced a
   truth defect.
2. **A8: status must not be carried by colour alone.** Take a greyscale screenshot
   and confirm a colour-blind passenger still reads "Verified against an official
   source" rather than guessing from a border tint.
3. **A3 and A9: geometry, measured not eyeballed.** At 320px width the bottom-left
   launcher must not cover the primary Ask button, and there must be no horizontal
   overflow at 320 / 375 / 768 / 1280 / 1440px. Read `document.documentElement.
   scrollWidth` against `clientWidth` rather than trusting a screenshot.
4. **A10: reduced motion.** Enable `prefers-reduced-motion: reduce` and confirm the
   panel still opens, closes, and moves focus - only the animation is gone. A panel
   that fails to open because its transition was disabled is a real failure mode.
5. **A11: re-run the ten no-regress behaviours** in brief section 9, including the
   `data-status` attribute, ambiguity, unsupported declines, `LH400`, and the 502
   source-outage path.
6. **A12: the 32 pre-existing tests must still pass** before your additions are
   counted. Your new tests should cover the profile panel, the launcher, and the
   disclosure.

## Two review judgements worth making explicitly

- **Is it actually distinctive, or just restyled?** The judging criterion is
  technical execution. Generic dashboard styling with different colours still
  fails section 2.2.
- **Does the profile button tell the truth?** If it offers anything resembling
  saved trips, settings, or an account, that is a fabricated feature and a defect
  under this project's trust rules, not a nice-to-have.

## When you are done

Push `codex/redesign-review` with your tests and your review file, and report the
A1-A12 verdicts plus anything you marked not tested and why.

---

# TEAM HANDOFF (original scope) - copy this block to Agents 2 and 3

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

> **Superseded for the redesign.** Both of those branches are merged. Ownership,
> branch names, and the answering of "is this AI?" are now governed by
> `docs/DESIGN-BRIEF.md` and H-009 above. Where this original block and the brief
> disagree, the brief wins.

## Technical constraints and setup

Node.js >= 20.11.0. **Zero dependencies** - nothing to install, no accounts, no API
keys.

```bash
node server.js                    # http://localhost:4173
node --test "tests/*.test.js"     # 32 tests
```

Windows: `npm` may fail under the PowerShell execution policy because `npm.ps1`
cannot load. Use `cmd /c "npm.cmd start"` or call `node` directly.

Current state: **32 tests pass**; browser checks documented in `README.md`; two
invented claims were found by testing and removed (H-005).

## Current blocker

None. `main` is pushed and `028e37d` is on `origin/main`. This block is retained
as the original record; see H-008 for the resolution.

---

---

# H-011 - Layout simplification (third UI iteration)

Brief: `docs/LAYOUT-BRIEF.md`. Starting commit: `eacded3`. Both blocks below are
deliberately short; the brief is the contract and it is about two minutes long.

# TEAM HANDOFF - copy to Agent 2 (`codex/layout-ui`)

**Branch:** `codex/layout-ui` off `eacded3`. **You own:** `src/index.html`,
`src/styles.css`, `src/app.js`. Nothing else.

Read `docs/LAYOUT-BRIEF.md` first. Six user complaints drive it:

1. The page wastes side space - `max-width: 1080px` on `.masthead`, `.orientation`
   and `main`. Widen it **and** give the extra width real content (brief 7).
2. Launcher moves bottom-**right**.
3. Chat opens **above** the launcher, height about `70vh`, with clear space above
   the panel (brief 5).
4. Profile becomes a **separate view** with a title and one "Back" control (brief 4).
5. **Sample flight schedule visible on load**, unmistakably simulated (brief 3).
6. **Fewer words**, obvious first action (brief 2 - includes a 25-word paragraph
   budget and permission to delete the `.orientation` sentence).

Hard rules, non-negotiable:

- Keep both literal strings `Ask the Airport` and `Flight data simulated` in the
  served HTML - a test asserts them.
- Keep the "not generative AI / pre-written sourced cards" disclosure visible
  without scrolling, at 320px, never in a tooltip or `<details>`.
- Keep the 11 cards, 16 sources, `informationStatus`, `data-status` attributes,
  status-as-left-rule-plus-word, simulated flight labelling, and the shared answer
  path between page and chat (same `matchQuestion`, same `renderAnswer`).
- Do not add a browser file. `server.js` serves exactly five; a sixth 404s. Ask
  Agent 1 if you think you need one.
- Do not add dependencies. No gradients, no pills, weights 400/600 only, 8px radius,
  content surfaces flat, 44px minimum targets.
- `node --test "tests/*.test.js"` must stay green (51 tests). If a test fails,
  report it - do not edit `tests/**`.

When done: push `codex/layout-ui` and report the commit, which of L1-L9 you
believe you satisfied, and anything you consciously deviated from.

# TEAM HANDOFF - copy to Agent 3 (`codex/layout-review`)

**Branch:** `codex/layout-review` off `eacded3`. **You own:** `tests/**`
(additive only) and `docs/LAYOUT-REVIEW.md`. **Do not edit `src/**`** while Agent 2
works; `tests/**` and `src/**` are disjoint so the two branches merge cleanly.

L1-L9 in brief section 9 are your checklist. One row each: what you did, expected,
actual, pass / fail / not tested. Geometry and computed style only - you cannot see
images either, so record that limit rather than implying a visual verdict.

Checks worth exercising for real in a browser, not just asserting in source:

- L2: measure content width against viewport at 1280 and 1440. Raising `max-width`
  while leaving a single narrow column would pass a CSS grep and fail the user.
- L4/L5: the launcher's right edge versus the panel's, and the panel's height and
  top offset as a fraction of viewport height.
- L6: the schedule is rendered on load with its simulated tag, and the 502 branch
  still invents nothing - intercept `/api/flights` and force it.
- L3: "Back" restores the home page **with the previous answer still rendered**,
  and focus returns to the profile button.
- Regression: all 51 existing tests unchanged and passing, both asserted strings
  still present, every rendered card still carrying `data-status`.

Report which tests you added and confirm you added rather than modified.
# Publishing (historical record - completed)

This section was written when the repository was believed to be empty and the
environment believed to lack credentials. Both were later found to be wrong: the
branches had been pushed by the agents, and `git push origin main` succeeded from
this environment. It is kept so the audit trail is intact, not as an instruction.

Once `main` was published, the two agent branches were created as planned:

```bash
git branch codex/research
git branch codex/prototype
git push -u origin codex/research codex/prototype
```

For the redesign, the equivalents are `codex/redesign-coordination` (Agent 1),
`codex/redesign-ui` (Agent 2), and `codex/redesign-review` (Agent 3).



## H-012 - Round 4 full visual rebuild (Agent 1 to Agents 2 and 3)

Published on `codex/visual-coordination`, merged to `main`.

**Base commit: `a647939`.** Start there. Do **not** merge `codex/layout-ui`
(`c43ec78`) or `codex/layout-review` (`a3de229`); both are superseded and
`c43ec78` predates the brief it claims to implement while removing the brand and
navigation. `docs/VISUAL-BRIEF.md` section 2 has the evidence.

**Brief: `docs/VISUAL-BRIEF.md`** - the single binding document this round.

**Branches:** Agent 2 `codex/visual-ui`, Agent 3 `codex/visual-review`.

**Agent 2 owns** `src/index.html`, `src/styles.css`, `src/app.js`.
**Agent 3 owns** `tests/**` (additive only - may add files and cases, may not edit
or delete an existing case) and `docs/VISUAL-REVIEW.md`.
**Agent 1 owns** `docs/**`, status files, `server.js`, `src/matcher.js`,
`src/flightSource.js`, `data/**`.

### What changed from the previous handoff

The user rejected the layout round: the page reads as text with buttons. This round
is a full visual rebuild built on the hierarchy of an airport departure board, not a
wider container with a new palette.

### Settled decisions Agents 2 and 3 need

- **Brand:** `Comfortfly` is the visible wordmark and the `<title>`. The old `FRA`
  text logo is replaced by an original inline-SVG folded-wing mark carrying a runway
  cutout. Verified geometry, contrast table and the exact `path d` are in the brief
  sections 3 and 4. Favicon is a `data:` URI from the same path - **no new browser
  file**, because `server.js` serves a 5-entry allowlist and a test walks it.
- **Location context:** `Frankfurt Airport · FRA` sits near the departure board, not
  as the product name.
- **Views:** three real tabs - Departures (default), Services, Help - with a visible
  active state and correct tab semantics. Profile is separate: a person icon at top
  right with accessible name exactly `Profile`, opening its own view with a title
  and a Back control.
- **Layout:** the departure board is the first and dominant element on both sizes.
  Desktop uses the width for tabular routes, times, gates and statuses. Phone shows
  the same essentials as a readable stack.
- **Chat:** launcher bottom right, panel opens above it at ~70vh with clear space
  below the header, right-edge slide, focus in the composer on open, `Escape`
  restores focus to the launcher, reduced motion respected.
- **Authorised test edits:** rebranding requires changing `tests/server.test.js:42`
  and `tests/redesign.test.js:66` from `Ask the Airport` to `Comfortfly`. That is
  sanctioned. `Flight data simulated` must remain literal text and must not be
  weakened. Lines `:105/:214/:245` may be re-scoped to the new V4/V10 checks.
- **`C-1` is a required regression check**, not an old finding: the status left rule
  on the main-page answer card must be visible. `c43ec78` had `#result article` at
  specificity (1,0,1) overriding `article[data-status]` at (0,1,1).

### Constraint that does not move

`src/matcher.js` is a deterministic keyword scorer - no model, no network, no
generation. The launcher label stays "Ask AI" as requested, but the panel must say
plainly that answers come from pre-written source-checked cards, that this is not
generative AI, and that it declines rather than guesses. Visible without scrolling at
320px. Not in a tooltip, not in a `title`, not behind `<details>`.
---

## H-013 - Round 5 demo departures migration (Agent 1 to Agents 2 and 3)

**Branch:** `codex/frankfurt-integration` · **Base:** `89e6c1b`

### What changed in the data layer

Demo times are now **minute offsets from one frozen demo clock**, not absolute
timestamps. `DEMO_CLOCK` is captured once when `src/flightSource.js` is first
imported - once per server session - so a refresh returns the same times and the
same ages for the whole session. This fixes **S-1**: with absolute timestamps every
row crossed the 120-minute freshness limit and the whole board read "stale", which
also destroyed the value of the one deliberately stale example.

- `getFlights(mode, { now })` accepts an explicit reference clock. Tests pass a
  **fixed** clock; production never does.
- Offsets and the frozen clock apply to **demo and schedule data only**. A live feed
  must use the real clock and the provider's own timestamps.
- Times display in `Europe/Berlin`, and `scheduledDeparture` carries the **real
  Berlin offset** (`+01:00` CET, `+02:00` CEST), so a stored instant reads locally.
- Sorting is by **instant**, not by "minutes since local midnight" - the latter
  wraps after-midnight rows to the top of the board.

### Board size and contract

**41 hand-written rows, 40 rendered** (one codeshare collapses onto its operating
flight). Response adds `demoClock`, `clockStable`, `note`, `board` (alias of
`flights`), `fixtures` (the 5 controlled `FX-*` examples) and `demoRowCount` (41).

- `flights` - the whole board, pre-sorted. Render all of it.
- `fixtures` - offer these in `#fixture-select`, not the whole board.
- `count` - rows after collapsing; `demoRowCount` - rows written.

Preserved: `FX-ON-TIME`, `FX-GATE-MISSING`, `FX-CANCELLED`, `FX-CONFLICT`,
`FX-STALE`, and every id the tests and demo use. Added: `DEMO-01`...`DEMO-36`,
including two `delayed` rows (`DEMO-06`, `DEMO-33`), a second unassigned gate
(`DEMO-21`), a `status: "unknown"` row (`DEMO-26`) and the codeshare pair.

**Ordinary demo rows are fresh.** Exactly one row is stale, on purpose (`FX-STALE`,
300 minutes). `FX-CANCELLED` is deliberately **not** stale - a cancellation is news,
and burying it under a staleness warning would hide the thing the passenger needs.

### Still true, unchanged

- **No authorised feed.** Provider evaluation only; **0 real FRA rows fetched**, no
  credential, nothing purchased. Fraport's terms prohibit automated acquisition, so
  their board stays a verification link. This change does **not** count as a live
  feed integration.
- The 502 outage contract is unchanged: no `flights` key, nothing invented.
- `sourceMode` now honestly reports `demo` even when the request says
  `mode=simulated`; the alias is input-only.
- Answer cards, sources, uncertainty states and the "not generative AI" disclosure
  are untouched.

### Handed to Agent 2 (board UI, `src/app.js`)

The board is now ~9 screens tall at 375px with no cap and no filter. Add:

1. a capped default render (about 12-15 rows) with a real "Show all departures"
   control, and
2. a filter over flight number / destination / airline that searches **all** rows,
   with the match count announced in `#live-region`.

Keep the server order; filter, do not re-sort. Use `statusLabel` for the status word
and `scheduledDepartureLocal` / `boarding` rather than reformatting in the browser.
Do not paginate away the official board link or the `Flight data simulated` tag.
The 4 remaining test failures (`V8`, `V12` x2, reduced motion) are still Agent 2's.

### Handed to Agent 3 (tests, profile module)

Add fixed-clock coverage for the demo contract: identical rows at an identical
reference clock, the clock not advancing across refreshes in one session, row count
in 30-50, sort order across local midnight for a winter and a summer clock, exactly
one stale row, and `delay`/`unknown`/unassigned-gate states reachable. Agent 1 has
already added these to `tests/server.test.js`; extend rather than duplicate.

## H-014 - Round 7: the reported release blocker (Agent 1, for the record)

The user reported: *no buttons respond and the departure board is empty*, to be
treated as a blocker despite 111 passing tests. It was real.

### What was reproduced, before any code changed

Against a server whose allowlist predates `src/profile.js`:

- **First console error:** `Failed to load resource: the server responded with a status of 404 (Not Found)`
- **First failed request:** `GET /profile.js` -> `404`
- Board: 0 rows. Topic count stuck on "Loading sourced topics...".
- Five dispatched clicks (`#tab-services`, `#tab-help`, `#profile-button`,
  `#chat-launcher`, `#ask-submit`) produced **zero state change**. One of them even
  navigated to `?question=`, which is what a form does with no handler at all.

### Root cause

`server.js` holds its servable-file list in a module constant. A server started
before the commit that added `src/profile.js` keeps the old list, so `/profile.js`
404s. `app.js` imported that module with a **static** `import`. A failed static
import means the whole entry module never executes, so no handler was attached and
the board fetch never ran. Both symptoms, one 404.

### Why the suite was green

`tests/profile.test.js`, `tests/redesign.test.js` and `tests/visual.test.js` parse
`server.js` **as text**. `tests/server.test.js` **spawns a fresh server**. A fresh
process always has the current list. Nothing exercised a long-running process with a
stale one - the only condition that reproduces this.

### Fixed

| Change | File |
| --- | --- |
| Dynamic import with `.catch(() => null)`; all optional calls guarded | `src/app.js` |
| Profile button says the module did not load instead of doing nothing | `src/app.js` |
| `reportBoardUnavailable()`: one honest board-failure path, keeps the official link, invents nothing | `src/app.js` |
| Flights fetch inside `try/catch`; boot throws on a non-ok content request | `src/app.js` |
| `auditShell()` / `formatProblems()`; audited at `listen()` with `console.warn` | `src/routeCheck.js` (new), `server.js` |
| `<noscript>` route to the official Frankfurt board | `src/index.html` |
| `[hidden] { display: none !important }` (R-4 regression from the visual rebuild) | `src/styles.css` |
| 15 regression tests | `tests/startup.test.js` (new) |

### Second defect, found by driving the failure path (R-4)

With `/api/flights` forced to 502, the script hid the example picker via the `hidden`
attribute, but `.fixture-picker { display: flex }` outranks the UA `[hidden]` rule, so
an empty picker stayed on screen next to the error. This is a **regression**: the
correct global rule existed in `689f0bf` and was dropped in `8ecbaa5`, which kept only
a `.chat-panel[hidden]` special case.

### Checks actually run

- 126 tests, **126 pass, 0 fail, 0 skip, 0 todo**.
- The two new `[hidden]` tests fail on an unmodified copy of `src/` and pass with the
  fix. Likewise 7 of the original 12 startup tests fail on `b06206c`.
- Real browser, desktop 1280x900 and mobile 375/320: tabs, Profile open -> focus ->
  Back -> focus restored, chat open -> composer focus -> answer -> sources ->
  Escape, search `EK 46` -> 1 row, clear -> 12 of 40, Show more -> 40 rows. No page
  errors, no horizontal overflow at any width.
- Forced 502 and forced network abort on `/api/flights`: explicit message, 2 visible
  official links, 0 rows, picker and Show-more hidden, tabs still work.
- `GET /routeCheck.js` returns 404 by design - it is server-side only and is
  deliberately absent from the allowlist.

### Not verified

- **Visual approval.** No agent can view images in this environment. Screenshots
  exist; nobody has looked at them. Pending a human.
- Screen readers, real devices, 200% zoom, browsers other than bundled Chromium.
- Which commit the user actually demoed. `b06206c` matches "111 passing tests"
  exactly and the stale-server mechanism explains the symptom on it, but that is an
  inference.

---

## Round 8 - passenger features integrated, and the base for the Map phase

**Base commit for the Map phase: `cb74745` on `main`.** Pushed and verified
with `git ls-remote`. It is a fast-forward from `e733ee3`, so there is no merge
commit to reason about.

### What was integrated

`codex/staff-phrases` (`e56049e`) and `codex/saved-answers` (`be875b0`),
both branched from `e733ee3`. The only textual conflict was one line of
`server.js` `STATIC_FILES`; `/staff.js` and `/savedAnswers.js` are both
kept and both return `text/javascript`.

### Two defects the suite did not catch

1. **"Show airport staff" did not restore focus to the phrase you opened.**
   Two independent mistakes: `showPicker()` cleared `lastPhraseButton` before
   the caller read it, and `buildPicker()` recreates every button, so the
   remembered node was detached regardless. Focus fell back to the first chip.
   The test passed because it asserted source text (`/target\.focus\(\)/`)
   rather than behaviour. Now remembered by phrase id; Back and Escape share one
   restore path; the test asserts the id round-trip and fails on the old code.

2. **The footer claimed "Nothing here is stored or sent anywhere"** while
   `profile.js` writes to `localStorage` in 12 places. Corrected, and
   `tests/storageDisclosure.test.js` now ties the claim to the code so the two
   cannot drift again.

### Verified

160 pass, 0 fail, 0 skip, 0 todo, on a clean clone of the pushed commit, plus a
browser run of the whole passenger journey at 1280x768 and 375x720.

Degradation was tested by aborting each optional module in turn. With
`/profile.js`, `/staff.js` and then `/savedAnswers.js` unavailable, the
board still rendered 12 of 40 rows, exactly one of three tabs stayed active, and
the chat still opened. A missing feature does not disable the board or
navigation.

### Flight provider status for whoever picks this up

Departures on this base are the **labelled 40-row demo**. The AeroDataBox adapter
lives on `codex/frankfurt-live` (`50594ac`), which is **not** in `main`: it
has still never fetched a real FRA row, because no credential exists. A test merge
of that branch onto `cb74745` is clean, so it can be brought in whenever a key
exists. Until then `mode=live` returns 502 here by design, and the official
Fraport board remains the passenger's verification route.

### Still not verified

- **Visual approval.** Still needs a human. No agent here can view images.
- Screen readers, real devices, 200% zoom, browsers other than bundled Chromium.
- Any real passenger.
## Round 9 - Help section heading restored (2026-02-20)

The staff heading fix is `a2becc2` (`a2becc2fb592dc811dd5ab0beca5c985ec7d9ea0`), pushed to `origin/main`. **Map agents: branch from the current `origin/main` tip**, which is this note plus that fix. Confirm with `git log --oneline -1 origin/main` before you start.

`codex/staff-heading-fix` was based exactly on Round 8's `74b8550`, so this was a
pure fast-forward. No map work existed on the remote at the time, so nothing was
disturbed and nothing had to be preserved.

### The defect

`src/staff.js` rendered by calling `state.root.replaceChildren(...)`. The shell
(`src/index.html`) mounts the module into `<section id="staff-phrases"
aria-labelledby="staff-heading">`, which already contained
`<h3 id="staff-heading">Show airport staff</h3>`. Replacing the root's children
deleted that heading, so:

- the words "Show airport staff" disappeared from Help, and
- `aria-labelledby` pointed at an id that no longer existed, leaving the region
  with **no accessible name** at all.

Reproduced on unpatched `74b8550` in Chromium: `#staff-heading` count `0`,
`aria-labelledby` resolved to `false`, and the accessibility tree showed a bare
`region` with no name. After the fix: count `1`, resolved `true`, named
`"Show airport staff"`.

### Why 160 green tests missed it

The existing staff tests asserted that `index.html` *contains* the heading and
that `staff.js` *is served*. Both were true. The breakage lived only in the
rendered DOM, in the gap between those two facts - the same class of blind spot
as Round 8's focus bug.

### The fix (`a2becc2`)

- `state.heading` adopts the shell heading on init instead of adding a second one.
- `swapContent(...nodes)` re-attaches the preserved heading ahead of each render.
- All three render paths (`showPicker`, `showPhrase`, `backToPicker`) go through it.
- `buildTitle()` supplies a fallback only when the mount has no heading, so the
  module still works if it is ever mounted somewhere unlabelled.

### Verified in a real browser (Chromium, server on `a2becc2`)

| Check | Desktop 1280x768 | Mobile 375x720 |
|---|---|---|
| "Show airport staff" appears | once | once |
| Above all four choices | yes (y=470 vs y=619) | yes, in viewport |
| Region accessible name | `Show airport staff` | `Show airport staff` |
| Phrase opens, German + English | yes | - |
| Back restores focus to *that* choice | `wheelchair`, then `gate` | - |
| Horizontal overflow | none | none |

Two different choices were used (not just the first) to prove focus returns to
the selected one. Also re-confirmed on this commit: departing board renders 12 of
40 with "Showing 12 of 40 departures.", Services renders, Profile opens, and the
console is clean.

Full suite: **166 pass, 0 fail, 0 skipped, 0 todo** (160 + 6 new heading tests).

### Note on `tests/staffHeading.test.js`

It is source-text assertions, not DOM assertions - the module is a browser file
with no test harness around it. That is why the browser checks above matter more
than the suite here. If a DOM harness is ever added, convert these.

### Still pending

- `docs/staff-fix/help-staff-region.png` and `help-staff-choices.png` are
  committed but **not reviewed by anyone on the team**: no agent here can view
  images. Visual sign-off needs a human.
- Flight provider remains the **labelled 40-row demo**, unchanged by this round.
  The paid integration stays **paused**; `codex/frankfurt-live` (`50594ac`) is
  still unmerged and still has never made a real provider request.
## Round 10 - Map phase opened: contract, base and handoff (2026-11-28)

**Scope: Terminal 1, Levels 1 and 2 only.** First release. Nothing else.

Full handoff for Agents 2 and 3: **`docs/map/HANDOFF.md`**. Read that, not this
summary. Base is the tip of `origin/main` at the time you read it - the commit that
added that file. `1cdce37` is *older* than the contract and must not be used as a base.

### Branches and ownership

| Owner | Branch | Files |
| --- | --- | --- |
| Agent 1 | `codex/map-coordination` | `src/index.html`, `src/app.js`, `src/styles.css`, `server.js`, `data/schema/*.json`, `data/map/*.json`, `docs/map/**`, shell/integration tests |
| Agent 2 | `codex/map-ui` | `src/map.js`, `src/map.css` - new files only |
| Agent 3 | `codex/map-data` | `data/places/*.json` - new files only; `research/map-*.md` |

`src/app.js` and `src/styles.css` are Agent 1's alone this round. Agent 2 gets
`src/map.css` so the two agents never touch one stylesheet, and `src/map.js` so they
never touch the app entry point.

### What I added

| File | What it is |
| --- | --- |
| `data/schema/place.schema.json` | The place record. Required: `id`, `name`, `category`, `terminal`, `floor`, `positionPrecision`, `sources`, `dateChecked`. Closed 16-value `category` enum. |
| `data/map/planes.json` | The two coordinate planes, plus how they were measured and the drift evidence. |
| `data/map/gates.t1.json` | 41 verified gate pins - 7 on Level 1, 34 on Level 2 - with an explicit caveat that this is **not** complete coverage. |
| `data/schema/answer.schema.json` (modified) | New optional `placeIds` array. Drives "Show on map". |
| `server.js` (modified) | `GET /api/places` returns `{planes, places, dateChecked, notice}`. Returns 200 with an empty `places` array when `data/places/` does not exist yet. |
| `tests/server.test.js` (modified) | One new test holding the route to the contract in both directions. Proven to fail on bad data - see below. |

### Verified in a browser, not assumed

| Claim | Result |
| --- | --- |
| `?a=t1&lv=1` / `?a=t1&lv=2` | Terminal 1, Levels 1 and 2 |
| `?a=t2&lv=2` | **Silently rewritten to `a=t1`.** Terminal 2 has no floor plan on the official map. |
| T1 levels offered | 0, 1, 2, 3, 4 - Level 4 draws nothing |
| Fraport POI API | **HTTP 401.** Not usable, not circumvented. |
| `?poi=<slug>` | Works, and forces the correct floor |
| Pin stability | Re-measured at 1600x1000, 1200x800 and 1024x768: **0 px drift** |

The official map's `poi=` slug is the last path segment of Fraport's own locations
page. Confirmed on two independent places, so most links are derivable without a
lookup. A wrong slug falls back to the plain map, so it fails soft rather than lying.

**The user-supplied screenshot labelled "Terminal 2" does not match the live map.**
A `t2` URL is thrown away and Terminal 1 is shown. Nothing in Terminal 2 is in scope.

### New test, and proof it is not vacuous

`the places route returns the map contract even before any place exists` asserts
`places` and `planes` are always arrays, that the not-to-scale notice travels with the
data, that places come back sorted, that every place references a plane the response
actually ships, and - the reliability rule - that a place **with** coordinates is
marked `verified-pin` while a place **without** coordinates never claims one.

I proved it bites rather than restating the implementation. Injecting a record with
coordinates but `positionPrecision: "area-only"` failed with *"probe-bad has
coordinates, so it must be marked verified-pin"*. Injecting `position: null` with
`positionPrecision: "verified-pin"` failed with *"probe-bad has no coordinates, so it
must not claim a verified pin"*. Both probe records were then deleted; `data/places/`
does not exist on this commit.

Full suite: **167 pass, 0 fail, 0 skipped, 0 todo** (166 before this round).

### Deliberately not done in this commit

The Map **tab**, the `<link>` for `/map.css`, the dynamic import of `/map.js` and
`openPlace()` are all absent on purpose. Mounting a tab whose module does not exist yet
would put a fourth tab on screen that does nothing, and the whole point of the
`import().catch(() => null)` pattern is that the shell never depends on a module that
may not load. Agent 1 adds the tab when Agent 2's module exists to mount.

### Still pending

- **Visual approval needs a human.** No agent in this team can view images. Every
  visual claim in this round is geometry or computed style, never a judgement about how
  it looks.
- The map drawing will be **our own schematic**, not Fraport's plan: there is no licence
  to embed their floor-plan images or tiles. The required on-screen disclaimer is
  specified in `docs/map/HANDOFF.md`.
- Flight provider unchanged: still the labelled 40-row demo, still 0 real FRA rows
  fetched, paid integration still **paused**.
---

## Round 11 - map data reviewed for provenance, and the coordinates withdrawn

Agent 3 pushed `codex/map-data` (`01c1362`) with 62 place records and a finding: the
reference map's floor plans **may not be reused**, because Fraport's Legal Notice
reserves reproduction. The report also said 41 gate coordinates had been derived from
that map. Both claims were checked independently before anything was integrated, and
both hold. The result is that the **directory ships and the coordinates do not**.

### What was verified, and how

| Claim | Method | Result |
| --- | --- | --- |
| Fraport forbids reproduction | fetched the Legal Notice myself | **verbatim match** - "Reproduction or copying of the whole or parts of it ... is excluded without the written permission of Fraport AG." |
| The feed is unreachable without credentials | bare request to the real host | **401** - but see below |
| The map's own page cannot read it either | patched `fetch`, read header *names* only, then read the `performance` timeline | **200** - the page sends its own `X-Api-Key`. The feed is publicly readable. |
| The endpoint recorded in M7 exists | request to `map.frankfurt-airport.com/api/poi?lang=en` | **404.** The path was recorded against the wrong host. A 404 had been read as a refusal. |
| No secret or geometry leaked into the branch | `git grep` for the key, for `_scratch/`, for lat/lon | **clean** |
| Directory floor/area fidelity | opened 5 `?poi=` panels and compared | **5 of 5 exact** |
| Gate floors and access types | opened **all 41** gate panels | **41 of 41** matched the recorded floor; area and access type captured |
| Branch test suite | `node --test` on a detached worktree | **183 pass** |

The key itself was never read, logged, or written down. It is a finding, not an asset.

### What changed

- **`data/map/gates.t1.json` was removed.** Those 41 offsets are the map's content.
  Nothing at runtime consumed the file; `server.js` was checked first.
- **`data/places/` ships 62 records, none with a `position`.** 41 gates are
  `position-withheld`, 21 services are `area-only`. Every record keeps its name,
  terminal, floor, area, access type, dated sources and its own official deep link.
- **`place.schema.json` gained `position-withheld`**, so a measured-but-uncleared
  position has a name that cannot be confused with a drawable one.
- **M7 is corrected**, separating *reachability* from *permission*. New rows R1-R8
  record the rights position, the OSM check, and why the two sources must never merge.
- `planes.json`, `HANDOFF.md`, `TEAM_STATUS.md` and the `/api/places` notice no longer
  describe the map as drawn from the official pin positions.

### OSM was checked, as the ledger asked

OSM indoor data for FRA is **ODbL and genuinely present**: 832 indoor ways, 223 on
Levels 1-2. But it **does not cover our places**. Of 177 ways on those levels only 28
are named, and they are mostly the shopping and rail concourse. Measured against our
own 21 service records, exactly **2** have an OSM counterpart (the Area B pharmacy and
the medical centre). So OSM does not unblock the pins.

It *is* a real candidate for **gates**: 72 `aeroway=gate` elements, 70 with a `ref` and
most with a `level`. That is a separate, unverified lead - and it cannot be mixed with
our floors, because OSM disagrees with Fraport on **3 of 34** shared gate floors
(`B58` is Level 1 on Fraport and `level=0` in OSM; `B1` and `B14` also disagree). Our
own `?poi=gate-b58` panel printed Level 1, so OSM is the wrong one there.

### Checks actually run

- **185 tests, 185 pass, 0 fail**, on a clean clone of `main` (`2709c8b`), not just the
  working tree.
- The no-coordinate rule is guarded in **two independent places** - the data suite and
  the route suite. Both were proved **non-vacuous** by reintroducing a pin and watching
  them fail, then removing it.
- Browser, on a server started from the clean clone: 12 of 40 sample departures with the
  simulated label and official link intact, tab switching, Profile open and Back,
  Ask AI open, and the board restored afterwards.

### What can be shown now

- A **searchable directory of 62 verified places** with floor, area, public or
  after-security, and a working official deep link each.
- The **41 gates** as facts - which gate exists, on which floor, in which area - each
  linking to its own panel on Fraport's map.
- **No pins, no floor-plan geometry, no Fraport imagery.** The background Agent 2 may
  use is Comfortfly's own schematic, or OSM-derived geometry with `© OpenStreetMap`
  attribution - and nothing else.

### Still unresolved

- **`data/places/` is not yet referenced by any answer.** The schema has always allowed
  `placeIds`; no card uses it yet, so "Show on map" has nothing to open from Services or
  chat. That is the next integration step, and the new test reports it rather than
  failing silently.
- **Agent 2's `codex/map-ui` still does not exist on the remote**, so nothing renders the
  map yet. The route, the contract and the 62 records are ready for it.
- **Written permission from Fraport AG** (route: `info@fraport.de`) is the only thing
  that would restore pins, short of an ODbL-clean gate layer.
- Visual approval of anything map-related is **pending a human**; no agent here can view
  images.
- Flight provider unchanged: still the labelled 40-row demo, **0 real FRA rows fetched**,
  paid integration still **paused**.
---

## H-013 - 2026-11-28 - Coordinator - "Show on map" wired from answers

The gap recorded in H-012 is closed: answer cards now carry `placeIds`, and the
control resolves them to the directory by **stable id only** - never by name, so
editing a place's name cannot break a saved answer.

### The linking rule, and why it is narrow

A place may be linked **only when one of that card's own cited sources names it**.
"The place exists" and "the card is about that kind of thing" are both too weak,
because the control sends a passenger to a specific desk.

Applying that rule by hand removed two links that a looser rule would have kept:

- `first-aid` **does not** link the Medical Center. No cited source mentions it, and
  the clinic number on Fraport's archived page (`+49 69 690-66767`) is not the number
  the official map panel publishes for the Medical Center (`+49 69 693469`). Those two
  numbers must not be conflated.
- `accessibility-assistance` links **only** the Service Point. The FraCareServices page
  it cites puts that desk at **Terminal 3, Area J, Level 3**; the directory covers
  Terminal 1. The T1 FraCare desks are real - both were confirmed on the official map's
  own search - but pointing at them would send the passenger somewhere the answer never
  described. The fix is Terminal 3 records, not a looser rule.

Five links ship: `pharmacy-locations` (2), `first-aid` (1), `accessibility-assistance`
(1), `sunflower-lanyard` (1).

### A conflicting official record, now labelled instead of trusted

The official map panel for `medical-center-t1-a-l1` states **Terminal 1 / Area A /
Level 1**, but its own description places the centre in the **Frankfurt Airport Center
(FAC), section D, level 2**, over a pedestrian bridge. Both cannot be right. The record
is now `informationStatus: "uncertain"` with a `statusDetail` explaining the conflict,
and the place detail card renders that status - previously it was in the data and
invisible on screen, which is the worst of both.

### Verified in a real browser (localhost, fresh context)

- Services -> pharmacy -> chooser (floor + area) -> Map, Level 2 auto-selected, detail
  card with the no-pin note and the per-place official deep link -> **Back** restored
  Services, the answer and focus on the exact choice.
- Chat -> same chooser -> Map: chat closes so it cannot cover the map; **Back** reopens
  the chat with the answer still in it.
- Services -> wheelchair -> **Save answer** -> Profile -> reopen -> chooser -> opens a
  **Level 1** place, floor switches correctly -> **Back** lands **inside Profile with the
  same saved guidance open**.
- `/api/places` forced to HTTP 500: the answer still renders and the control degrades to
  "Open the official airport map" with a status line saying the directory could not load.
  Departures, Help, Profile and chat unaffected.
- 375px: no horizontal overflow, all four tabs fit, choice buttons stack at 108px tall.

### Tests

`node --test "tests/*.test.js"` -> **187 pass, 0 fail**. Three new assertions cover this
change and would fail without it: every `placeId` resolves; a linked place is backed by
a source its own card cites; no shipped record has a position or claims `verified-pin`;
the Medical Center record is `uncertain` and says why.

### Still open

- **Agent 2's `codex/map-ui` does not exist on the remote.** The Map tab, directory,
  floor filter, search, show-more, place details and official-map fallback all work
  without it. When the module lands, Agent 1 adds `/map.js` and `/map.css` to the
  `STATIC_FILES` allowlist **and** the `<link>` - deliberately not done in advance, since
  a route to a missing file is the same defect class as the empty-board regression.
- **Terminal 3 coverage** is the specific gap behind the `accessibility-assistance`
  restriction.
- **Visual approval pending a human**: no agent in these sessions can view images.
- Flight provider unchanged: labelled 40-row demo, **0 real FRA rows fetched**, paid
  integration paused.
---

## Round 13 - Agent 2's map module mounted, and five defects it exposed (2026-11-28)

Both agent branches arrived: `codex/map-ui` at `5325f8c` and `codex/map-data` at
`27085ec`. Agent 2's module is now **in the build**; Agent 3's branch was reviewed and
**not merged** (see the last section).

### The module is mounted

`src/map.js` (1274 lines) and `src/map.css` (480 lines) are taken from
`origin/codex/map-ui`, added to the `STATIC_FILES` allowlist in `server.js`, linked
from `src/index.html`, and mounted by `initMapView()`. The route was added in the same
commit that adds the files - a route to a missing file is the empty-board regression
again.

Exactly one line of Agent 2's module changed on integration: the `onHashChange()`
guard, defect 2 below. Everything else in `src/map.js` is theirs.

### Five defects, all found by running the app, none visible to the suite

The suite was green at 187 before this round. It stayed green while the mounted map
was broken in five ways, because every one of them is a runtime interaction between
two units that each pass their own tests. This is the same lesson as round 7 and it is
now the second time it has been learned the expensive way.

| # | What a passenger would see | Cause | Fix |
|---|---|---|---|
| 1 | A copied `#map?floor=1&place=…` link opens **Services**, not the map | nothing translated the URL into a tab selection; the module restored its own state inside a hidden view | new `viewFromUrl()` in `src/app.js`, called after `initMapView()` |
| 2 | The first **Tab** press clears the map and announces "restored from the address bar" | `map.js` handled **every** `hashchange`; the skip link's `href="#question-input"` is a hashchange | handler returns unless `location.hash` matches `#map` |
| 3 | **Back** from the map leaves `#map?floor=…&place=…` behind, so a reload re-enters the map | `returnFromMap()` never cleared the hash | `clearMapUrl()` on return, and from `switchView()` whenever the target is not Map |
| 4 | The map search box has **no accessible name**; typing in it does nothing | both `src/index.html` and `map.js` created `id="map-search-input"`, so `getElementById` returned the module's node | shell input renamed `map-fallback-search` |
| 5 | Two Map interfaces at once: two search boxes, 74 buttons, ~1058 px of mount | the module builds a full UI *and* the shell directory was still visible | shell directory moved behind `<div id="map-fallback" hidden>`; it appears only when `initMap()` returns nothing |

Defect 4 is worth naming precisely: a duplicate id means `document.getElementById`
silently returns the wrong element, the listener is attached to a node the user never
touches, and there is no error anywhere. It is the same shape as the round-7 404 - one
small wrong thing that switches off a whole feature with no message.

The shell now tracks `mapState.moduleUp` from the truthiness of `initMap()`'s return,
which the module already returns as `state.root` on success and `null` on failure.

### Tests

`node --test "tests/*.test.js"` -> **222 pass, 0 fail** (was 187).

- `tests/map.test.js` (Agent 2's, 343 lines) changed in two places: the handoff
  placeholder that asserted *"server.js has no map route yet"* is now inverted, since
  this commit is the integration it was waiting for; and a new guard fails if
  `fixtures: true` appears anywhere in `src/app.js` or `src/index.html`, so the
  module's `dev-` schematics cannot reach a passenger.
- Nothing else was loosened. Three earlier assertions had to be updated deliberately
  for the fallback restructure; they are listed in the commit.

### Verified in a fresh browser (localhost:4199, desktop 1280 and mobile 375)

- One visible search box, no duplicate ids, `#map-fallback` hidden, module status
  sentence present, 13 board rows, all four tabs, chat opens.
- Services -> pharmacy -> 2-place choice -> open: Map tab selected, return bar shown,
  hash `#map?floor=2&place=…`; **Back** restores Services **with the answer** and
  clears the hash.
- Chat -> pharmacy -> choice -> open: chat closes so it cannot cover the map; **Back**
  reopens the chat with the answer still in it.
- Profile -> saved pharmacy -> open -> **Back** lands in **Profile** with the saved
  item open.
- `/map.js` blocked at the network layer: board 13 rows, four tabs, Services list,
  chat, and the fallback directory (12 of 62) with an accurate message. A failed map
  module does not disable anything.
- 375 px: scrollWidth 360 vs innerWidth 375, no horizontal overflow, 2 floor buttons,
  62 results, **zero controls under 44 px**.
- Keyboard: type `gate a7` -> focus a result -> **Enter** -> floor auto-switches to
  Level 1, details focused, official link
  `https://map.frankfurt-airport.com/?poi=gate-a7`. That deep link was opened live and
  the official map prints **Gate A7 / Terminal 1 / Area A / Level 1 / after security /
  Schengen**, matching the record.

### `codex/map-data` @ `27085ec` - reviewed, not merged

Agent 3's branch re-adds `data/map/gates.t1.json` and puts 41 real `position` objects
into `data/places/gates.t1-l1-l2.json` as `verified-pin`. Those are the offsets
withdrawn on rights grounds at `2709c8b`. Agent 3's own `research/map-geometry-provenance.md`
classifies them correctly as **class A - derived geometry, reserved**, so the branch
contradicts itself and the stricter reading wins:

- **Not merged:** `data/map/gates.t1.json` and the 41 `position` values.
- **Not merged:** the twelve affine coefficients quoted in
  `research/map-official-map-reuse.md`. They are fitted on exactly those 41 gates, so
  publishing them republishes the derivation even without the file.
- **Independently usable:** `research/map-osm-gates.md`, `research/map-osm-indoor.md`
  and `research/map-place-inventory.md` are research documents and add to the ledger.
  They conclude OSM covers 33 of 42 gates to a usable point but **zero of 71 gates sit
  inside a mapped indoor surface**, and only 2 of our 21 service places have any OSM
  counterpart - so OSM is not a usable background either.
- `data/places/*` and `tests/places.test.js` on that branch are older copies of what
  `main` already has.

**Consequence:** the map still draws **no pins**. All 62 records keep
`position: null`; 41 gates say `position-withheld` with the reason, 21 services say
`area-only`. Every place is searchable, and every place offers its verified official
deep link instead of a guessed pin. That is the deliverable, not a shortfall to hide.

### Still open

- **Visual approval pending a human.** No agent in these sessions can view images.
  Agent 2's map is a new surface and nobody has looked at it. Green tests do not
  approve a design.
- **Native pins are blocked by rights, not by data.** Written permission from Fraport
  is the only route to shipping the geometry we already measured.
- Flight provider unchanged: labelled demo board, **0 real FRA rows fetched**, paid
  integration paused.