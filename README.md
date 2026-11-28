# Ask the Airport - Frankfurt (FRA)

A prototype for **Challenge #6: Ask the Airport**. It helps a passenger at
Frankfurt Airport make one decision: *my flight is disrupted and I am already at
the airport - what do I do in the next hour, and what am I actually entitled to?*

Every answer shows its source, the date a person checked it, and the date the
publisher last updated the page when the publisher exposes one. When the
prototype cannot answer, it says so and names the next step instead of guessing.

**This is a hackathon prototype.** It is not production ready, it is not
affiliated with Fraport AG, and it has **not** been validated with real
passengers.

---

## Quick start

Requires Node.js >= 20.11.0. **There are no dependencies**, so there is nothing to
install, no account, and no API key.

```bash
node --version     # expect v20.11.0 or newer
npm start          # -> http://localhost:4173
npm test           # 126 tests
```

**Windows note:** `npm` may fail under the default PowerShell execution policy
because `npm.ps1` cannot load. Either use `cmd /c "npm.cmd start"` or call the
runner directly:

```powershell
node server.js
node --test "tests/*.test.js"
```

The server takes `PORT` from the environment, defaulting to `4173`.

**If the page loads but nothing responds, restart the server.** `server.js` keeps
its list of servable files in memory, so a server process started before you pulled
a commit that added a file keeps serving the old list. The new file 404s, and if the
missing file was imported by `app.js`, the whole page goes dead — no buttons, empty
board. The server now audits its own routes at startup and prints a warning naming
the missing route; restarting is always the fix. `tests/startup.test.js` guards this.

---

## What it does

You type a question in plain language. A deterministic matcher routes it to one of
eleven sourced answer cards, or explicitly declines.

Each answer card renders the same shape:

1. the passenger question;
2. an information-status pill and a plain-language explanation of what that status
   means for you;
3. the answer;
4. *Why this status* - the reasoning, including what could not be confirmed;
5. location variants, where the answer differs by terminal;
6. *Do this next* - one concrete action;
7. *Conditions and limits*;
8. *Sources* - title, publisher, link, date checked, publisher update date;
9. *Verify yourself* - the official route to check the answer independently.

There is no model in the loop. Routing is keyword-weighted and deterministic, and
`npm test` asserts the same question always produces the same answer. An LLM that
invents a gate number is precisely the failure mode this challenge penalises.

---

## Interface

The interface is designed as an airport wayfinding surface rather than a dashboard:
one type family, two weights, one accent colour reserved for things you can click,
status carried by a left rule plus a word label, and hairlines instead of shadows.
The full specification, including the resolutions of two review findings, is
[`docs/DESIGN-BRIEF.md`](docs/DESIGN-BRIEF.md).

Four tabs - **Departures, Services, Help, Map** - swap the main view, and the active
tab is marked by an underline as well as colour. **Departures** opens first, with the
departure board as the first block on the page. A separate **Profile** view sits behind
the person button at the top right. There are two controls whose labels could mislead:

**The "Ask AI" button.** A launcher in the bottom-right opens a slide-out chat panel,
anchored above the button at about 70% of the viewport height. It is labelled "Ask AI"
because that is the requested product label - but **there is no AI in the loop**. It
calls the same deterministic matcher over the same pre-written cards as the main page,
and it produces byte-identical answers, statuses and source lists. The panel says so,
in a sentence that sits below its title and is visible without scrolling:

> Sourced answer matcher - not generative AI. Answers come from pre-written cards
> checked against official sources. It will decline rather than guess.

That statement is a requirement, not decoration: it is acceptance criterion A5, it
is asserted by an automated test, and a close paraphrase also appears on the main
page under the input.

**The profile button.** A labelled circular button in the top-right opens a separate
Profile view with its own title and a Back control. It is **not** an account menu.
There is no sign-in, no saved booking, and nothing leaves the browser; the only thing
it stores is a display name, an optional photo, and answers the passenger explicitly
saved - all in `localStorage`. A "My trips / Settings" menu would have been a
fabricated feature.

```
[ logo ] Comfortfly   Departures  Services  Help  Map        ( P ) Profile
  Frankfurt Airport · FRA    Flight data simulated
  ---- departure board (first thing on the page) -----------------------
  ---- search, rows, Show more -----------------------------------------
                                                [ Ask AI ]  <- bottom-right
```

**Map and "Show on map".** The Map tab lists 62 places across Terminal 1 Levels 1 and
2, with a floor filter, search and a per-place official deep link. The tab renders
`src/map.js` when it loads and falls back to a plain directory in `src/app.js` when it
does not — a failed map module never takes Departures, Help, Profile or chat with it.
Answers in Services, chat and saved guidance show **Show on map** only for places their
own cited sources support; when more than one matches, the passenger chooses by floor
and area, and Back returns to the exact answer. **No pin is drawn anywhere** - no record
has a verified position we are permitted to publish, so every place ends at the official
map instead. See [`docs/map/HANDOFF.md`](docs/map/HANDOFF.md) and
[`docs/map/EVIDENCE.md`](docs/map/EVIDENCE.md).

Keyboard: the skip link goes to the question box; the answer receives focus after a
result renders; `Escape` closes the chat panel and returns focus to the launcher;
`Escape` closes the Profile view and returns focus to the profile button. On mobile the
chat panel covers the viewport and traps focus; on desktop it does not, because the page
behind it is still usable.

### Regression checks run against the redesigned interface

Measured in a live browser (bundled Chromium), not inferred from reading the CSS.
The "pass" column is what was actually observed.

| Check | Result |
| --- | --- |
| Profile panel opens with focus inside it (`tabindex="-1"` added) | Pass - `activeElement` is `#profile-panel`, `tabIndex` -1 |
| `Escape` closes profile and restores focus | Pass - focus returns to `#profile-button`, panel hidden |
| Profile panel does not trap focus | Pass - `Tab` moves out to the document |
| Chat panel opens with focus in the composer | Pass - `activeElement` is `#chat-input` |
| Disclosure visible without scrolling | Pass - bottom edge at y=120 of a 768px viewport, not in `<details>`, no `title` attribute |
| Chat and main page agree (A6) | Pass - identical question, status attribute, status label and body text for the pharmacy question; source lists identical after expanding |
| Source toggle height | Pass - 44px (was 35px) |
| Chat close button height | Pass - 44px |
| No horizontal overflow | Pass - 320 / 375 / 768 / 1280 / 1440px, `scrollWidth == clientWidth` in every case, including with the panel open |
| Launcher does not overlap the Ask button | Pass - at every width above; launcher stays at x=16, y=658 |
| Reduced motion | Pass - panel still opens and focuses; `transitionDuration` 0s; nothing depends on the animation |
| Mobile focus trap | Pass - 0 escapes over 14 `Tab` presses inside the panel |
| Status carried by text, not colour alone | Pass - every card renders a word label ("Verified against an official source" etc.) plus `data-status` |
| No gradient, no decorative icons | Pass - zero elements with a gradient background |
| Elevation confined to overlays | Pass - exactly three shadowed elements: `#profile-panel`, `#chat-panel`, `#chat-launcher` |
| Two font weights only | Pass - computed weights are exactly 400 and 600 (a `<strong>` default of 700 was found and fixed) |
| Skip link | Pass - first `Tab` reaches it; `Enter` moves focus to `#question-input` |

Not measured: how any of this is *announced* by a screen reader. No assistive
technology session was run, so nothing here is a screen-reader claim.

---

## Supported scenario and questions

**Target passenger:** an international traveller already at or travelling to FRA
for a flight today, who does not know the airport and cannot tell which of its
information sources are current.

**Primary situation:** a delayed or cancelled flight, plus a need for a specific
airport service, plus uncertainty about entitlements.

### Answered (11 topics)

| Topic | Status |
| --- | --- |
| Pharmacy - three outlets with different hours | verified |
| Accessibility / reduced-mobility assistance | verified |
| Hidden-disability Sunflower lanyard | verified |
| Train instead of flying | verified |
| Which terminal / Terminal 3 move | verified |
| Flight cancelled - what to do | verified, conditional |
| Delay - care and compensation | verified, conditional |
| Flight status / gate / boarding | **unavailable** - official route only |
| Lost boarding pass | uncertain |
| First aid / medical emergency | uncertain |
| Wi-Fi | uncertain |

`verified` means a current page on the publisher's own site states it.
`uncertain` means the only source is Fraport's archived overview page.

The desired-path questions above are wired into the routing table with the
specific phrasings a passenger would actually use, and a bare flight number such as
`LH400` reaches the flight-status card instead of falling through to a decline.

### Deliberately not answered

Visa and entry requirements; medical advice; baggage compensation amounts;
security queue waiting times. Each is declined with a stated reason. Anything
unmatched gets a "no verified answer" decline that points at a staffed Service
Point.

---

## Data: live, static, or simulated

| Kind | What |
| --- | --- |
| **Live** | Nothing. No flight feed is configured. |
| **Static official** | All 11 answer cards, transcribed from publisher pages and checked 2026-11-28. |
| **Simulated** | A labelled demo departure board of 41 hand-written rows, including five named fixtures that each demonstrate one gap-handling state: on time, missing gate, cancelled, conflicting gate, stale. |

Fraport's public departures board is rendered client-side and its static HTML
contains placeholder text, so there is no free unauthenticated machine-readable
feed. The honest consequence is that the flight strand is **an official
verification route plus clearly labelled simulated fixtures**, not a live board.

The simulation guardrails are structural, not cosmetic:

- every simulated payload carries `simulated: true`, a disclaimer starting
  "SIMULATED DEMO DATA", and the official board URL;
- `/api/flights?mode=live` **throws by design** and returns `HTTP 502
  flight_source_unavailable` with **no `flights` field** - this is the real
  source-failure path used in testing, not a flag inside the UI;
- the word "simulated" appears in the page header, the panel heading, and the
  warning above the fixture picker.

### Simulated fixtures

The board ships **41 hand-written demo rows** (40 rendered, because one codeshare
collapses onto its operating flight). Times are stored as **minute offsets from one
frozen demo clock**, not as absolute timestamps: the adapter fixes that clock when the
server session starts, so the board reads identically on every refresh instead of
ageing into a false "stale". Times display in Frankfurt local time (`Europe/Berlin`)
with the real Berlin offset, in both CET and CEST.

Five of the rows are named fixtures the demo and tests refer to by id:

| Fixture | Demonstrates |
| --- | --- |
| `FX-ON-TIME` | A complete record - the exception, not the norm |
| `FX-GATE-MISSING` | Gate and boarding absent; reads "not yet assigned", never "cancelled" |
| `FX-CANCELLED` | Hands over to the real, conditional EU rights card; no gate, and not stale - a cancellation is news, not stale data |
| `FX-CONFLICT` | Two sources disagree on the gate (A21 vs B12); both shown, no choice made |
| `FX-STALE` | The only deliberately stale row, well past the declared 120-minute freshness limit; the exact age is computed against the demo clock |

The rest of the board exists so the departure list is realistic rather than five rows
long. It also carries the states a real board has: two `delayed` rows
(`DEMO-06`, `DEMO-33`), two rows with no gate assigned, one row whose status is not
published, and one codeshare pair. Ordinary demo rows are **fresh**, not stale - only
`FX-STALE` reports stale.

---

## Sources and freshness

16 sources, all opened and read on **2026-11-28**. Two publishers: **Fraport AG**
and the **European Commission**, plus the **Luftfahrt-Bundesamt** for German
enforcement routes.

Update dates for Fraport pages come from `lastmod` in the publisher's own
`en.sitemap.xml` - the only machine-readable update date FRA exposes. The
European Commission and LBA pages publish no revision date, so their update date
is recorded as `unknown` and the UI says "Publisher update date not stated".

**The date a page was viewed is not evidence that its content is current.** An
automated test fails the build if a card's `sourceUpdated` equals its
`dateChecked`, or if a missing update date is not explicitly declared `unknown`.

Full claim-by-claim record: **[docs/EVIDENCE-LEDGER.md](docs/EVIDENCE-LEDGER.md)**.

---

## Tests performed

### Automated - `npm test`

**126 passed, 0 failed, 0 skipped, 0 todo** (last run 2026-11-28, Node v26.13.1).

| Suite | Covers |
| --- | --- |
| `tests/content.test.js` | Answer contract completeness; unique ids; non-verified statuses must explain themselves; card sources resolve to the inventory with matching URLs and dates; freshness never faked from access date; https + authoritative-host allowlist; rights wording conditional with no money promises; flight card presents no invented data; declined topics declared |
| `tests/matcher.test.js` | Pharmacy; flight status incl. `LH 400`; a bare flight number (`LH400`); a bare flight number not displacing a topical match; gate/boarding questions not mistaken for cancellation; cancellation; delay vs cancellation; accessibility incl. "walking frame"; medical wording reaching first aid while symptoms/dosage stay declined; unsupported declines; a genuine tie; unmatched; empty input; determinism; suggestion quality |
| `tests/server.test.js` | Real server on port 4399: shell and content served; simulated payload labelled; `?mode=live` returns 502 with no fabricated flights; 405 / 404; fixture stale, missing and conflict semantics; unknown mode rejected loudly |
| `tests/redesign.test.js` | Redesign integrity and brief compliance. Group A holds on any branch: every browser file is in the static allowlist; the two asserted shell strings survive; answer wording has one source of truth; answer text is inserted as text not HTML; no card can render without `data-status`. Group B binds the brief: no gradients; elevation only on overlays; one radius token, two weights; tabular figures and a capped measure; dark mode and reduced motion; the profile control states its real scope; the launcher is labelled and not a pill; the disclosure is present and un-collapsed; **the profile panel is focusable before it is focused (R-1 regression)**; the popover does not trap focus and restores it; the sources toggle is a labelled, state-bearing button; 44px touch targets; the chat and the page share one answer path |
| `tests/startup.test.js` | The release-blocker regression (R-3) and the hidden-attribute defect (R-4): `app.js` must not import `/profile.js` statically; every optional module call must be guarded; the Profile button must explain a missing module; the startup route audit must catch an unserved shell reference and a missing file, ignore external and fragment links, and be wired into `listen()` with a warning that names the cause and the remedy; the failed-board path must exist, refuse to invent rows, keep the official link and hide the picker and Show-more; the flights fetch must sit inside a `try`; a `<noscript>` route to the official board must exist; and `[hidden]` must outrank component `display` rules |

### The demo regression that 111 passing tests missed (R-3, R-4)

The reported symptom was "no buttons respond and the departure board is empty". Both
halves had one cause, and the suite was green throughout.

**Root cause.** `server.js` keeps its servable-file list in a module constant. A
server process started *before* the commit that added `src/profile.js` keeps the old
list in memory, so `/profile.js` returns **404**. `app.js` imported that module
*statically*. An ES module with a failed static import never executes at all, so
**no handler was ever attached and the board fetch never ran** — exactly the two
reported symptoms, from one 404.

**Why the tests did not see it.** Three suites read `server.js` as *text*, and one
spawns a brand-new server from the same checkout. A fresh process always has the
current list. **Nothing observed a long-running process whose list had gone stale**,
which is the only condition that reproduces the bug. The gap was in the shape of the
tests, not in their number.

**Fixed.** `app.js` now loads the profile module dynamically and degrades honestly if
it is missing; the board has one explicit failure path that keeps the official
Frankfurt link and refuses to invent rows; `server.js` audits its own routes at
startup and warns naming the missing route and the remedy; `index.html` carries a
`<noscript>` route to the official board. `src/routeCheck.js` holds the audit and is
deliberately **not** in the static allowlist, since it is server-side only.

**Second defect (R-4), found by driving the forced-outage path.** When the flight
source failed, the script set `hidden` on the example picker, but
`.fixture-picker { display: flex }` outranks the browser default for `[hidden]`, so
an empty picker stayed on screen. A global `[hidden] { display: none !important }`
rule fixes it. This one is a **regression, not a new bug**: the same rule was present
in the first prototype (`689f0bf`) and was dropped in the visual rebuild
(`8ecbaa5`), which kept only a `.chat-panel[hidden]` special case. It was invisible
to any test that reads attributes, and invisible in normal operation because the
picker is legitimately shown then.

**Verification.** The four new startup tests that guard the failure path fail on the
pre-fix commit and pass after it; I confirmed that by running them against an
unmodified copy. The stale-server reproduction was an actual browser session: first
console error `404 (Not Found)`, first failed request `GET /profile.js` → 404, board
at 0 rows, and five dispatched clicks producing zero state change. After the fix the
same stale server renders 12 of 40 rows and every control responds.

### Redesign review, and what it changed

Agent 3 reviewed the implementation against `docs/DESIGN-BRIEF.md` independently
and found three things worth recording; a fourth came out of my own integration
pass. All are in [`docs/REDESIGN-REVIEW.md`](docs/REDESIGN-REVIEW.md) or the brief.

1. **R-1 (real defect, fixed).** The profile popover called `focus()` on a `<div>`
   with no `tabindex`. The call was a silent no-op, so `Tab` skipped past the open
   panel. Fixed with `tabindex="-1"`; the pending test was promoted to an
   executing regression check, and I verified it fails if the attribute is removed.
2. **R-2 (brief contradicted itself, resolved).** The brief said "at most one
   elevation level" in one place and "the only element allowed any elevation is the
   chat panel" in another, while also granting the profile popover an elevation.
   Resolved as: content surfaces stay flat, functional overlays may elevate. The
   rule is about what *kind* of element may float, not how many. Sections 2.2, 2.5
   and A7 were amended together so the brief and the test now agree.
3. **Two of Agent 3's own tests were wrong** and were recorded rather than quietly
   patched: one counted shadow *declarations* instead of elements, and one flagged
   the required honesty sentence "No sign-in. No account." as the defect.
4. **A third font weight** (700, from an unstyled `<strong>`) was found by measuring
   computed styles in a browser, not by reading the CSS. Pinned to 600 and covered
   by a test.

I also raised two touch targets to 44px: the "Show sources" toggle was 35px and the
chat Close button about 26px. Both are one-handed targets in a bright, crowded
terminal, which is the exact condition this prototype is designed for.


### Manual, in a real browser

Each row is an action taken against the running app.

| # | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | Ask "Where is the pharmacy in Terminal 1?" | Three outlets, differing hours, four sources | Rendered exactly that; next step routes to the Service Point or 112, not to an unsourced 24h claim | **Pass** |
| 2 | Ask "Is LH 400 on time?" | No invented status; official board offered; simulated panel labelled | "Not available", verification route shown, panel triple-labelled simulated | **Pass** |
| 3 | Ask "What gate does LH 400 leave from?" | Same: no gate is invented | "Not available" card, official board route | **Pass** |
| 4 | Ask "Is XX 9999 on time?" (unknown flight) | No invented status | Same unavailable card; no fabricated flight record | **Pass** |
| 5 | Select `FX-GATE-MISSING` | Gate/boarding absent, "not yet assigned", not a cancellation | "Not available / not yet assigned", plus explicit reassurance | **Pass** |
| 6 | Select `FX-CONFLICT` | Both gates shown, no choice made | "A21 / B12", "Sources disagree", refuses to pick | **Pass** |
| 7 | Select `FX-STALE` | Age shown against the freshness limit | "376 minutes old ... older than the 120-minute freshness limit" | **Pass** |
| 8 | Select `FX-CANCELLED` | Hands over to conditional EU rights | Handoff button opens the cancellation card; boarding reads "not applicable" | **Pass** |
| 9 | Ask "Is the pharmacy near the train station?" | Genuine tie -> ask the passenger | Both intents offered as chips, no guess | **Pass** |
| 10 | Ask "Where is it?" (ambiguous, no match) | Declined, no invented answer | "does not have a verified answer", Service Point next step | **Pass** |
| 11 | Ask "Do I need a visa for Germany?" / "...for LH 400?" | Declined with reason, flight number does not hijack it | "Not answered: Visa / entry requirements" + reason | **Pass** |
| 12 | Ask about security queue wait time | Declined with reason | "Fraport does not publish a machine-readable security waiting time" | **Pass** |
| 13 | Ask "I use a walking frame, how do I get help?" | Treated as accessibility, not a miss | Accessibility card, 48-hour airline rule, four sources | **Pass** |
| 14 | Ask "Do you have the sunflower lanyard?" | Two terminals, pick-up points as published, Service Point location only where sourced | T1 and T3 both name the two desks; Area B / Level 2 is scoped to the Service Point | **Pass after fix** |
| 15 | Ask "Can I bring my dog to the lounge?" | No invented answer | "No verified answer", Service Point next step | **Pass** |
| 16 | Intercept `/api/flights` with HTTP 502, then ask a flight question | Explicit failure, no fallback content | "Flight data source failed: upstream unavailable. No fallback data is invented", picker hidden, official board link intact | **Pass after fixes** |
| 17 | **Status labelling**: read `data-status` and the computed border on all 11 cards | Every card carries its real status and a distinct border colour | 7 `verified` (green), 3 `uncertain` (amber), 1 `unavailable` (grey) - all rendered distinctly | **Pass after fix** |
| 18 | Keyboard only: Tab through the page, type a question, Enter | Whole journey usable without a mouse | Visible focus ring on every stop; after the answer, focus lands on the card (`tabindex="-1"`) and the four source links are the next Tab stops | **Pass** |
| 19 | 375 px viewport | No horizontal overflow | `scrollWidth` 360 <= 375; no element past the right edge | **Pass** |
| 20 | 768 px viewport | No horizontal overflow | `scrollWidth` 753 <= 768 | **Pass** |
| 21 | 1280 px viewport | Usable two-column layout | Two-column grid, no overflow | **Pass** |
| 22 | Re-request all 16 cited source URLs | Every URL resolves | 16/16 returned HTTP 200 | **Pass** |

### Round 7 - the reported release blocker, in a real browser

Run against the integrated commit, with the server started from a clean checkout.

| # | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 23 | Serve the current `src/` behind a **stale** `server.js` allowlist (the reported condition) | Reproduce it before changing code | `/profile.js` 404; first console error `404 (Not Found)`; first failed request `GET /profile.js`; board 0 rows; 5 dispatched clicks changed no state | **Reproduced** |
| 24 | Same stale server, after the fix | Board and controls work anyway | 12 of 40 rows, 11 sourced topics, 6 example chips, tabs/chat/search all live, no page errors | **Pass** |
| 25 | Restart with a correct allowlist; switch Departures -> Services -> Help -> Departures | Each tab swaps the view and marks itself selected | `aria-selected` true in turn; previous panel hidden | **Pass** |
| 26 | Open Profile, then Back | Panel focused on open; Back returns focus to the Profile button; Departures restored | `activeElement` `profile-panel` -> `profile-button`; departures visible | **Pass** |
| 27 | Open Ask AI, ask the pharmacy question, expand sources | Same card as the page; sources one click away with dates | `data-status="verified"`; 4 links with "Checked 2026-11-28 / Publisher update 2026-10-23"; verify route present | **Pass** |
| 28 | Escape from the chat | Closes, focus returns to the launcher | focus `chat-launcher`, `aria-expanded="false"`, panel hidden | **Pass** |
| 29 | Search `EK 46` (row 24, beyond the first 12) | Exactly one row, found beyond the cap | 1 row: `22:06 EK 46 ... B41 On time` | **Pass** |
| 30 | Clear search, then Show more departures | Back to 12; then all 40 | "Showing 12 of 40 departures." -> 40 rows, "Showing all 40 departures." | **Pass** |
| 31 | Intercept `/api/flights` with 502, then reload | Useful error, official link kept, nothing invented, picker hidden | "Flight data source failed: ... No fallback data is invented - use the official board above."; 2 visible official links; 0 rows; picker and Show-more hidden | **Pass after R-4 fix** |
| 32 | Intercept `/api/flights` with a network abort, then reload | Same honest failure, tabs still work | Same message path; Services tab still switches | **Pass** |
| 33 | Repeat rows 25-30 at 375 px and 320 px | Same behaviour, no horizontal overflow | Identical results at both widths; `scrollWidth == clientWidth` throughout; chat opens at 70% of viewport height with 200 px clear above | **Pass** |

Rows 23 and 24 are the pair that matters most: the same server, the same `src/`, one
commit apart, and the only difference is the code under test.

To be precise about one measurement: at 375 px the chat panel was 344 px wide, and at
320 px it was 289 px. It is 70% of viewport **height**, which is what was asked for -
it is not 70% of the width.

### Defects found by testing, and fixed

Testing the running app - not reading the code - surfaced these. All are fixed and
the affected checks were re-run.

1. `replaceChildren(...)` stringified a `null` into a literal "null" under the
   flight card.
2. A class-level `display` rule outranked the UA `[hidden]` rule, so the fixture
   picker stayed visible during an outage.
3. The outage path left the official-board link as `href="#"`.
4. The outage message printed a double period.
5. A cancelled flight showed boarding as "Not published yet", implying it might
   still be published.
6. **The pharmacy card asserted "Non-Schengen, past passport control" and
   "landside". No Fraport page states either.** Both clauses were removed and
   replaced with an explicit "not stated on the page" condition.
7. The hint text hard-coded "11 verified topics" when only 7 cards were verified.
   It is now computed at runtime.
8. **`first-aid.json` claimed 112 was confirmed on a current source while citing
   none.** 112 was then verified against the European Commission's 112 page, added
   to the source inventory, and the wording corrected.
9. **Every answer card silently lost its status colour.** The DOM helper passed a
   `dataset` object to `setAttribute`, which coerced it to the string
   `"[object Object]"`, so `data-status` was never set and the
   `.answer-card[data-status=...]` rules never matched. Every card rendered with the
   default *verified* border - including the three `uncertain` cards and the
   `unavailable` flight card. Found by Agent 3 during independent testing and fixed
   by expanding `dataset` into real `data-*` attributes. This was the most serious
   defect in the project: the interface mislabelled evidence quality, which is
   exactly what the trustworthiness criterion measures.
10. **The pharmacy next step asserted a 24-hour first-aid line.** No source states
    those hours. Replaced with the sourced Service Point hours plus 112.
11. **The Sunflower card attached an Area/Level to the Terminal 1 pick-up points.**
    The Sunflower page names the desks without locations, and FraCareServices
    publishes no Terminal 1 location at all. The area and level are now stated only
    for the Service Point, which does publish them.
12. A bare flight number (`LH400`, no spaces) matched nothing and fell through to a
    decline. It now reaches the flight-status card, without displacing a genuine
    topical match such as "visa for LH 400".
13. The official-board link in the static HTML shipped as `href="#"` until
    JavaScript ran. It now carries the real URL from first paint.

### Not tested, and why

| Not tested | Why |
| --- | --- |
| Real passenger testing | No real passengers participated. Nothing in this project claims otherwise. |
| Screen reader output | Keyboard order, focus, skip link and the live region were checked, but no assistive-technology session was run. |
| Live flight data | No feed exists to test against. |
| A real Fraport outage | Tested with a controlled HTTP 502 route intercept, which is labelled as simulated rather than presented as a live failure. |
| Browsers other than the bundled Chromium | Not exercised. |
| Visual approval of the interface | This environment returns no image data from PNG files, so the screenshots in `docs/visual-review-shots/` and `docs/departures-shots/` were produced but not viewed by any agent. Layout and colour claims rest on computed-style measurements, not on looking at the rendered page. **Visual approval is pending a human.** |
| 200% zoom, real devices, slow networks | Not exercised. |

---

## Known limitations

1. **No live flight data.** The flight strand is a verification route plus
   simulated fixtures. This is disclosed throughout the interface.
2. **Three of eleven cards are `uncertain`** because their only source is
   Fraport's archived page (lastmod 2025-07-14), which still describes Terminal 2
   services that have moved to Terminal 3.
3. **The two first-aid phone numbers** come from that same archived page. They are
   flagged as needing confirmation, and the card tells the passenger not to delay an
   emergency call to verify them.
4. **Opening hours are not status-aware.** Hours are transcribed regular weekly
   hours; the app cannot tell you whether an outlet is open right now, and does not
   pretend to.
5. **Passport-control side is unknown.** The Fraport pharmacy pages do not state
   which side of passport control each outlet sits on, so the prototype does not
   claim it - even though that is the detail a connecting passenger most needs.
6. **The matcher is keyword-based.** Unusual phrasing can miss a topic. Declines are
   treated as a feature, not a bug, but recall is imperfect.
7. **EU passenger rights were under review during 2025-2026.** The rights cards
   describe the rules as published on the checked date and tell the passenger to
   re-read the source before making a claim. They never promise compensation.
8. **English only.**
9. **Not deployed.** Nothing has been published or hosted.

---

## Project layout

```
server.js                     dependency-free HTTP server + API
src/index.html                page shell
src/app.js                    rendering; text nodes only, never innerHTML
src/matcher.js                deterministic matcher, shared by browser and tests
src/flightSource.js           simulated-only flight adapter; live throws by design
src/styles.css                styles, responsive, reduced-motion, dark mode
data/schema/answer.schema.json  the shared answer contract
data/intents.json             routing table + deliberately declined topics
data/sources.json             source inventory (16 sources)
data/answers/*.json           11 answer cards
data/fixtures/                simulated flight fixtures
tests/                        51 tests
docs/EVIDENCE-LEDGER.md       claim-by-claim source record
PROJECT_BRIEF.md              scope, acceptance criteria, ownership
TEAM_STATUS.md                team overview and current stage
HANDOFFS.md                   decision and integration log
```

---

## API

| Route | Purpose |
| --- | --- |
| `GET /api/answers` | All answer cards |
| `GET /api/intents` | Routing table and declined topics |
| `GET /api/sources` | Source inventory |
| `GET /api/flights?mode=simulated` | Labelled simulated fixtures |
| `GET /api/flights?mode=live` | **Always 502** - no live feed exists |

Non-GET methods return 405; unknown routes return 404.
