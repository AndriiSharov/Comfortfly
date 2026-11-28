# Agent 2 status

## Round: Map UI (codex/map-ui) — READY FOR AGENT 1 REVIEW

Updated: built on origin/main `4417ab5`; implementation complete, browser
verified on the real 62-record dataset and on clearly labelled dev fixtures;
suite green; committed and pushed (see commit below). Do not merge into main;
integration is Agent 1's call.

**What was built.** The passenger-facing Map interface for Terminal 1,
Levels 1 and 2, per docs/map/HANDOFF.md and HANDOFFS.md Round 11: search
across both floors (name, alias, category, area, gate code), visible floor
switch, zoom/pan/Fit floor, a schematic plan that draws **no pins** for
passenger data (all 62 records have `position: null` — Fraport coordinate
rights finding), per-place details card with sources, checked dates and the
official `?poi=` map link, URL contract (`#map?floor=1|2&place=<id>`),
loading / empty / error states with Retry, a polite live region, and a
clearly labelled fixtures demo (`initMap({ fixtures: true })` only) that
demonstrates pins, clustering and zoom-revealed labels without ever mixing
with passenger data.

**Files changed (all mine or new):**
- `src/map.js` — the module (~46KB, single file, no innerHTML anywhere).
- `src/map.css` — all styles `.map-` prefixed (radius, 44px targets,
  focus-visible, reduced-motion, <=860px single column).
- `tests/map.test.js` — 32 contract tests (see below).
- `team/screenshots/map-ui/` — 5 captured views (paths below).
- `team/agent-2-status.md` — this file.
- Untouched: `app.js`, `index.html`, `styles.css`, `server.js`, allowlist,
  data files, other agents' files.

**Module API for Agent 1 (mount contract):**
- `initMap({ mount, places, planes, fixtures, onSelect })` -> instance or
  null. `fixtures: true` = labelled demo; `places` array = those places;
  no options = fetch `/api/places` (empty list -> valid empty state;
  failure -> error card with Retry + official-map link; the rest of
  Comfortfly stays usable).
- `showFloor('Level 1'|'Level 2')`, `selectPlace(place)` (switches floor
  automatically, opens the details card, centers pin or fits floor),
  `clearSelection()` (focus returns to search), `getState()` ->
  `{ floor, placeId }`.
- URL: reads/writes `#map?floor=<1|2>&place=<id>` via replaceState +
  hashchange/popstate restore; unknown id in the URL is ignored safely.
- Needs from the shell: `<div id="map-root">` (or any mount), the
  `<link rel="stylesheet" href="/map.css">` tag, a dynamic
  `import('/map.js').catch(() => null)`, a `#live-region` element, and
  two allowlist entries: `'/map.js'` -> `['src/map.js',
  'text/javascript; charset=utf-8']` and `'/map.css'` -> `['src/map.css',
  'text/css; charset=utf-8']`.
- Tests assert the allowlist does NOT yet contain `/map.js` / `/map.css`;
  Agent 1 must update that check when wiring the routes (expected change,
  flagged here).

**Data provenance (what the UI actually shows):**
- Passenger view = the real 62 verified directory records served by
  `/api/places` at main 4417ab5 (L1 = 14, L2 = 48; planes
  `fra-t1-l1/l2-2026-11-28`). 0 records have coordinates, so 0 markers
  draw; every result and the details card state floor, area, access,
  sources with checked dates, and the per-record official
  `https://map.frankfurt-airport.com/?poi=<id>` link.
- Multi-branch places are distinguished by floor + area in both the
  result list and the details card (e.g. four InfoGate results:
  Area A L2, Area B L1, Area B L2, Area C L2).
- Fixtures (8 invented demo places, "(development fixture)" in every
  label, visible "Development fixtures" tag, "Not airport data" status)
  appear ONLY via explicit `initMap({ fixtures: true })` in the scratch
  preview; they are never served to or mixed with passenger data.

**Verification actually performed (real browser, real payload):**
- 62 results render; status line exact: "62 places in this guide, on both
  floors of Terminal 1. 0 with a confirmed pin on Level 2. Floor plan
  version fra-t1-l2-2026-11-28. This is not a complete list of the
  terminal."
- Search: "pharmacy" 1 hit; "gate b41" -> Gate B41; "infogate" 4 hits
  across both floors; "fraCare" case-insensitive; clearing restores 62;
  zero matches shows a clear message with a working Clear action.
- Cross-floor select: clicking a Level 1 result while Level 2 is shown
  switches the floor, opens the card, announces via live region
  ("...the floor was switched for you..."), URL becomes
  `#map?floor=1&place=infogate-t1-b-l1`; reload restores floor + place;
  unknown `place=` id is ignored without breaking the view.
- Fixtures demo: tag visible, 8 results, 2 markers + 1 cluster of 2
  (overlapping demo pins), cluster click zooms (scale 1 -> 2.4), labels
  appear at higher zoom, marker click centers + opens the card with the
  `[data-selected]` ring, Escape clears.
- Keyboard: Tab order is search -> Level 1 -> Level 2 -> plan -> zoom
  controls -> results; arrows pan, +/- zoom, 0 fits (verified transforms),
  Enter on a result opens the card, Escape clears and returns focus to
  the search box.
- Error path: fetch failure shows "The place list could not be loaded.
  Everything else in Comfortfly still works." with Retry + official link;
  Retry against a dead API keeps the state; restoring the API and
  retrying loads all 62 records again.
- Responsive: 0px horizontal overflow at 320 / 375 / 1440px and at 640px
  width with 200%-zoom emulation; desktop grid is plan + 340px results
  column; single column on mobile.
- Reduced motion (`prefers-reduced-motion: reduce`): animations disabled
  in emulation.
- `dist` helper bug found during re-init testing and fixed (a missing
  util made second `initMap` fail); all suites re-run green after.

**Test results (node --test):** map suite 32/32 pass; full suite
**217/217 pass, 0 fail** (both re-run after the final fixes).

**Screenshots (user-openable paths):**
- `team/screenshots/map-ui/map-mobile-375-directory.png` — 375px, Level 2,
  62 results, no-pin plan.
- `team/screenshots/map-ui/map-mobile-375-details.png` — 375px, InfoGate
  Area B L1 details card with sources + official link.
- `team/screenshots/map-ui/map-desktop-1440-directory.png` — 1440px,
  plan + results column.
- `team/screenshots/map-ui/map-desktop-1440-fixtures.png` — 1440px,
  labelled fixtures demo (tag, cluster, pins).
- `team/screenshots/map-ui/map-error-state.png` — fetch-failure card.

**Limitations / remaining issues:**
- No pins on passenger data by design: coordinates were withdrawn by
  Agent 1 after the Fraport rights finding; the schematic plan, clustering
  and marker code are ready and exercised via fixtures for the day
  verified coordinates exist. Re-enablement route on record:
  `info@fraport.de`.
- `server.js` allowlist + shell wiring are Agent 1's; until mounted, the
  map module is not reachable from the main app (that is the agreed
  integration step, not a defect).
- Fixture labels say "Level 2"/"Level 1" while the demo status line
  counts "5 demo places on Level 2, 4 of them with a demo pin" — the two
  Level 1 fixtures are listed in results but not drawn on the Level 2
  plan; the wording is fixture-scoped and honest.

## Round: Passenger usability review of codex/map-ui — DONE, one module fix shipped

Reviewed commit `5325f8c` in the scratch preview (repo files verified
byte-identical to the served copies via MD5). Journey performed as a
first-time visitor on desktop 1440px and mobile 375px. One defect found
and fixed in my module; branch updated to **`49f25a5`** (pushed).

**Findings by requested check:**

1. Info desk on Level 1 while Level 2 selected — PASS, with a wording
   caveat. Typing the visitor phrase "information desk" matches only
   Service Point, Area B (Level 2), because only Service Point carries
   that alias; "information" or "infogate" surfaces all four InfoGate
   branches, and clicking the "Terminal 1 · Level 1 · Area B" row
   switches the floor, opens the card, and announces "the floor was
   switched for you". The floor+area distinction is visible in every
   result row, so the right branch is identifiable. Caveat for Agent 3
   (data, not UI): adding "information desk" to the InfoGate aliases
   would match the most common visitor phrasing.
2. Multi-location service by floor and area — PASS. "infogate" returns
   Area A L2, Area B L1, Area B L2, Area C L2; the card repeats floor +
   area + access; the live region names the floor.
3. No-coordinate result + official link — PASS. Meeting Point Terminal 1
   (L1) opens the card with "No confirmed position on the floor plan, so
   the map draws no pin. Use the official map link below." and a clear
   "Open on the official airport map" button to
   `https://map.frankfurt-airport.com/?poi=meeting-point-terminal-1`;
   the result row also carries an "Official map" link.
4. No matches / unavailable data / Back / keyboard / focus — PASS.
   "xyzzy" shows "No place matches that search. Try a shorter word, the
   gate code, or open the official map." Failed `/api/places` shows "The
   place list could not be loaded. Everything else in Comfortfly still
   works." with Try again (verified recovery to 62) and an official-map
   fallback link. Browser Back restores `#map?floor=2` with the previous
   floor; Clear selection closes the card and returns focus to the
   search field; Escape on the plan does the same. Tab order is search →
   floor buttons → plan → zoom controls → results; every stop shows a
   2.4px solid outline (`:focus-visible` true); arrows/+−/0 pan, zoom and
   fit the plan.
5. Does the page explain that exact positions open on the official map?
   PASS. The message appears in four places: the board note "The
   official map is authoritative", per-result "no pin - use the official
   link", the details card sentence, and the zero-match hint. A first-
   time visitor is told at least three times before they reach a link.

**Defect found and fixed (commit `49f25a5`):**
`.map-fixtures-tag { display: inline-block; }` overrode the `hidden`
attribute, so the false label "Development fixtures" rendered above the
real passenger data in normal use. Added
`.map-fixtures-tag[hidden] { display: none; }`, re-verified both modes
in the browser (tag invisible on passenger data, visible in the fixtures
demo), re-ran the suites (map 32/32, full 217/217), re-captured the
review screenshots, pushed. Agent 1 should take `49f25a5`, not `5325f8c`.

**Review captures (all committed):**
- `team/screenshots/map-ui/review-desktop-1440-crossfloor-results.png`
- `team/screenshots/map-ui/review-desktop-1440-details-official-link.png`
- `team/screenshots/map-ui/review-mobile-375-details-official-link.png`
- `team/screenshots/map-ui/review-mobile-375-empty.png`

**Not performed:** native touch interaction (mouse emulation only — no
touch device in this session), the live Fraport map page in a real
browser tab (link targets verified as URLs, not opened end-to-end), and
integration testing inside Agent 1's shell (their work in progress).

---

## Round: Show airport staff (codex/staff-phrases) — READY FOR AGENT 1 REVIEW

Updated: branch built on origin/main `e733ee3`; feature complete, suite green,
pushed. Do not merge into main; integration is Agent 1's call.

**What was built.** A "Show airport staff" feature in the Help view: a passenger
who knows what they need but cannot explain it in German picks one of four
requests and shows one large German phrase to a staff member. English meaning
underneath, obvious Back, keyboard complete, no transcript or personal data on
the card, phrases bundled in the module (no translation service, no network).

**Files changed (all mine or new):**
- Created: `src/staff.js` — dedicated module (phrases, picker, card, focus, injected styles).
- Created: `tests/staff.test.js` — 15 additive source/contract checks.
- Created: `docs/staff-shots/` — picker + pharmacy card at 375px and 320px (4 PNGs).
- Changed: `src/index.html` — labelled entry (`Show airport staff` heading in a
  `#staff-phrases` section below the Help search) + one `<script type="module" src="/staff.js">` tag.
- Changed: `src/styles.css` — container styles for `.staff-phrases` / `.staff-title` only.
- Changed: `server.js` — **allowlist entry added (the exact change Agent 1 asked
  for): `'/staff.js': ['src/staff.js', 'text/javascript; charset=utf-8'],`**
- Changed: `team/agent-2-status.md` (this file).
- Untouched: departure board, Profile, `app.js`, data files, other agents' files.

**Decisions Agent 3 needs:**
- The module self-mounts from the `#staff-phrases` container in Help
  (DOMContentLoaded + `initStaffPhrases({})`); `app.js` needed no change. If the
  Help view internals are restructured, keep an element with id `staff-phrases`
  or call `initStaffPhrases({ mount })` explicitly — export stays available.
- The module injects its own scoped `.staff-` styles (radius 8px/999px, weights
  400/600, no gradients, 44px targets) so it stays inside the shell's design
  constraints independently; container styles live in `styles.css`.
- The phrase card is a focused `tabindex="-1"` element; Back and Escape both
  restore focus to the exact phrase button that was pressed.
- `tests/staff.test.js` asserts the allowlist entry, the four bundled phrases
  (pharmacy / wheelchair / cancelled / gate) with the exact agreed pharmacy
  wording, no innerHTML, and no network calls. Any refactor of the module must
  keep those properties or renegotiate the test.

**Verification actually performed (real browser + suite):**
- All four choices open the correct German phrase with English meaning; the
  card focuses, and the live region announces the phrase.
- Back (click and Enter) and Escape both return to the picker with focus on the
  pressed phrase button; Escape in the picker is a no-op.
- Keyboard: Tab reaches the choices, Enter opens, Escape returns.
- 320px portrait: 0px horizontal overflow, picker and card; 200% zoom
  (640x450 emulation): 0px overflow, German text scales to 34px.
- 375px: 0px overflow; choices wrap; targets are 44px tall.
- No console errors on load or during the whole flow; Help search field still
  sits below its heading, no overlap.
- Full suite: **141 tests, 141 pass, 0 fail** (126 baseline from main + 15 new).

**Limitations / remaining issues:** none known. The entry lives at the bottom of
Help after the search field; Agent 1 can reposition it during integration
without touching the module.

---

# Research phase (retained record)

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
