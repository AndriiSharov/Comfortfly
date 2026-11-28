# Map phase — handoff from Agent 1

**Read this first. Then start.** Written 2026-11-28.

## Status as of this commit

| Item | State |
|---|---|
| `data/places/` | 62 records live: **14 on Level 1, 48 on Level 2**. 41 gates, 10 accessibility, 5 information, 3 other, 1 service point, 1 pharmacy, 1 medical. |
| `position` on every record | **`null`.** No pins anywhere. Unchanged and intentional. |
| `GET /api/places` | Serving the directory. |
| Map tab | **Live in this build.** The module owns the view; the shell directory is the fallback when `initMap()` returns nothing. |
| "Show on map" from answers | **Live** from Services, chat and saved answers. It is driven by `placeIds` in `data/answers/*.json`. |
| `src/map.js` / `src/map.css` | **Mounted.** Taken from `origin/codex/map-ui`, served by the static allowlist, linked from `src/index.html`, mounted by `initMapView()`. One change was made on integration — a hash guard; see *Defects fixed on integration* below. |

Five answer-to-place links ship today: `pharmacy-locations` → pharmacy + Service Point,
`first-aid` → pharmacy, `accessibility-assistance` → Service Point, `sunflower-lanyard`
→ Service Point. `tests/places.test.js` enforces both that every id resolves and that
the linking rule below holds, so the control cannot drift away from the evidence.

## Base

Both agents branched from `4417ab5`, which contained this contract. Agent 2's module
now ships on `main`; Agent 3's branch was reviewed against it.

## Branches and file ownership

Nobody edits another owner's file. If you need a change in someone else's file,
say so in the handoff instead of editing it.

| Owner | Branch | Files |
|---|---|---|
| **Agent 1** | `codex/map-coordination` | `src/index.html`, `src/app.js`, `src/styles.css`, `server.js`, `data/schema/*.json`, `data/map/*.json`, `docs/map/**`, `tests/*` for shell and integration |
| **Agent 2** | `codex/map-ui` | `src/map.js`, `src/map.css` — new files only |
| **Agent 3** | `codex/map-data` | `data/places/*.json` — new files only; `research/map-*.md` |

`src/styles.css` is one file, so Agent 2 gets `src/map.css` instead. Import it from
`src/map.js`… you cannot; import nothing. Agent 1 adds the `<link>` for
`/map.css` in `src/index.html` and the route in `server.js`. Agent 2 just writes it.

Agent 2 does not edit `src/app.js`. Agent 1 calls into `src/map.js`.

## The one scope decision

**Terminal 1, Levels 1 and 2.** That is the first release. Nothing else.

## What I verified in a browser today — do not re-guess these

| Claim | Result |
|---|---|
| `?a=t1&lv=1` | **Terminal 1 · Level 1** |
| `?a=t1&lv=2` | **Terminal 1 · Level 2** |
| `?a=t2&lv=2` | **silently rewritten to `a=t1&lv=2`.** Terminal 2 has no floor plan on the official map. Do not place anything in Terminal 2. |
| `?a=t3&lv=1` | Terminal 3 · Level 1 exists (gates H/J). Out of scope. |
| T1 levels offered | 0, 1, 2, 3, 4. Levels 0–3 draw pins; Level 4 is empty. |
| Fraport POI API (`…mapservice…/api/poi?lang=en`) | **HTTP 200** — readable, and the page calls it with a key in its own bundle. Readable is not reusable: the Legal Notice reserves reproduction, so we cite it and do not republish it (EVIDENCE M7, M7a, R1). |
| Per-place deep link | `https://map.frankfurt-airport.com/?poi=<slug>` works and forces the correct floor. |

**The screenshot that labels "Terminal 2" is wrong or out of scope.** A `t2` URL does
not show Terminal 2; the map throws it away and shows Terminal 1. Do not trust that
label and do not put Terminal 2 data in this release.

### The `poi` slug rule

The official map's `poi=` slug **equals the last path segment of Fraport's own
locations page**. Confirmed on two independent places:

```
…/locations/i/informationsschalter/service-point-t1.html        → ?poi=service-point-t1
…/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-1.html
                                                                → ?poi=metropolitan-pharmacy-apotheke-1
```

So for any place we already cite in `data/answers/*.json`, the official map link is
derivable without another lookup. A slug that does not exist silently falls back to
the plain map, so a wrong slug fails soft rather than lying.

### Coordinates are real, stable — and withdrawn

The official map's marker layer exposes each pin as an offset from the centre of the
drawing. I measured every gate at three window sizes: **0 px drift**. A pin offset is
a property of the drawing, not of the window.

**That measurement is no longer shipped.** I measured 7 gates on Level 1 and 34 on
Level 2 (41 total), and then withdrew `data/map/gates.t1.json` from the repository
after Agent 3 confirmed Fraport's Legal Notice reserves reproduction of its map
content. The offsets are the map's content. **Evidence: `docs/map/EVIDENCE.md` R1–R2.**

What this means for you:

1. **Draw no pins.** Every record in `data/places/` is `position: null`. That is not a
   gap to be filled, it is the finished state of this release.
2. **Do not re-measure and do not re-derive.** A later pin from the same source has the
   same problem. If someone sends you coordinates, ask which of EVIDENCE R1 or R5
   clears them.
3. **The no-pin path is the product, not a fallback.** **62 of 62 records take it.**
   Build the list, the floor and area labels, and the `officialMapUrl` hand-off so it
   looks like the main event, not an error state.
4. **The counts above are for provenance only.** Never describe 41 as complete
   coverage — the public map drew fewer pins than Terminal 1 has, and OSM lists gates
   it never drew (EVIDENCE R8).

Repeated labels (eight separate `Restrooms` on one level) can only be matched by order.
They are not individually identified; use the official link.

### What you can use as the map background

**Your own schematic, or nothing.** Concretely:

- ✅ A Comfortfly-drawn outline of the floor, clearly captioned as a schematic, not to
  scale, not an architectural drawing.
- ✅ OpenStreetMap-derived geometry, **if** you attribute `© OpenStreetMap` and link
  `https://www.openstreetmap.org/copyright`, and the data is ODbL. The official map
  shows exactly that attribution for its own basemap.
- ❌ Fraport's floor-plan images, vector tiles, screenshots or traces.
- ❌ Hot-linking `tiles.infsoft.com` or any Fraport asset.
- ❌ Anything measured off their marker layer (that is R2).

Since no place carries a position, a blank schematic with a labelled floor and a
place list is a correct first screen. A drawing with invented pins on it is not.

## The place record

Full schema: **`data/schema/place.schema.json`**. Read it. Summary:

```json
{
  "id": "metropolitan-pharmacy-t1-b-l2",
  "name": "Metropolitan Pharmacy, Area B",
  "category": "pharmacy",
  "searchAliases": ["apotheke", "medicine", "chemist"],
  "terminal": "Terminal 1",
  "floor": "Level 2",
  "area": "B",
  "accessArea": "public",
  "position": null,
  "floorPlanVersion": "fra-t1-l2-2026-11-28",
  "positionPrecision": "area-only",
  "officialMapUrl": "https://map.frankfurt-airport.com/?poi=metropolitan-pharmacy-apotheke-1",
  "sources": [{ "id": "fra-pharmacy-b", "title": "…", "publisher": "Fraport AG",
                "url": "https://…", "dateChecked": "2026-11-28", "sourceUpdated": "2026-10-23" }],
  "dateChecked": "2026-11-28",
  "informationStatus": "verified"
}
```

This is the shape of every record that ships today: `position: null`. The one record
that still needs explaining is the old `verified-pin` form — it is not available to
you, and `position-withheld` exists in the schema only so a measured-but-uncleared
position can be represented without being drawn. Render it exactly like `area-only`.

Three fields carry the reliability rules, so get them right:

- **`position` is `null` unless a position on the correct floor plan was confirmed.**
  A known floor with no confirmed position is normal and expected. It stays
  searchable, shows `positionPrecision: "area-only"`, and offers `officialMapUrl`
  instead of a pin. **Never invent coordinates to avoid a gap.**
- **`accessArea` is `"unknown"` unless the source says.** The official map *does* state
  it ("Public area", "After security · Non-Schengen", "Before security") — use it when
  it does. Do not infer it from the category.
- **`id` is the join key** for search, Services, chat, saved answers and the URL. It
  must not be built from the display name, so renaming a place cannot break a saved
  answer.

Existing source ids in `data/sources.json` are reused, not duplicated. A place that
cites `fra-pharmacy-b` reuses that id so the evidence ledger stays one ledger.

## How place data reaches the browser

You cannot hardcode it and you must not invent a fetch. Agent 1 owns the route.

`GET /api/places` returns, exactly:

```json
{ "planes": [ /* data/map/planes.json planes array */ ],
  "places": [ /* every record from data/places/*.json, concatenated, sorted by id */ ],
  "dateChecked": "2026-11-28",
  "notice": "Simplified plan drawn by Comfortfly. Not to scale. No place carries a published position in this release, so every place links to the official airport map instead of showing a pin. The official map is authoritative." }
```

`/api/places` is served by `server.js` (Agent 1). It is not in `STATIC_FILES`,
because it is generated, not a file. Agent 3 only writes the JSON files; Agent 1
wires the route.

**The route is already live.** It answers 200 with all 62 records today, so you do
not need to wait for a mount point. What it returns, right now:

| | |
|---|---|
| Records | **62** — 14 on Level 1, 48 on Level 2 |
| `positionPrecision` | **41 `position-withheld`** (gates) + **21 `area-only`** (services) |
| Records with a `position` | **0** |
| Planes | 2 — `fra-t1-l1-2026-11-28`, `fra-t1-l2-2026-11-28` (ids only, no coordinates) |

So the state you must render is: **every place is a list row; nothing has a pin.**
That is not a temporary state, it is the release (EVIDENCE R2, M26).

**Agent 1 has now added the route.** `/api/places` is live and returns 62 real
records, so Agent 2 does not need to invent fixtures — but the four functions below
are still the contract, and Agent 1 still owns mounting them into the shell.

If you want an isolated preview anyway, keep it out of the repo: hand-written fixtures
must never be committed as if they were the directory. Feed a scratch page the real
`/api/places` response instead.

Do not edit `src/index.html` to add your own `<script>` tag, and do not add a
`/map.js` entry to `server.js`. Both are Agent 1's files, and a second person
editing the allowlist is exactly how the empty-board regression happened.

## Interface between the map and everything else

A place is opened **by its stable id**, always. Nothing passes a name, a coordinate
or a DOM node across the boundary.

```js
// src/map.js — what Agent 2 exports
export function initMap({ mount, places, planes, onSelect }) {}
export function showFloor(floor) {}        // 'Level 1' | 'Level 2'
export function selectPlace(placeId) {}    // must switch floor itself if needed
export function getState() {}              // { floor, placeId }
```

```js
// src/app.js — what Agent 1 owns and calls
openPlace(placeId, { from: 'services' | 'chat' | 'saved' | 'search' })
```

`openPlace` is the **single** entry point for "Show on map". It:

1. resolves `placeId` against the loaded places; an unknown id shows a plain
   "no longer in the guide" message and changes nothing;
2. switches to the Map view;
3. if the place's floor is not the floor on screen, **switches the floor** — this is
   the case the acceptance tests check;
4. selects the place, drawing a pin **only** when `positionPrecision === "verified-pin"`.
   No shipped record is in that state, so today this branch is never taken — it must
   still exist and be correct, because the schema allows it once permissions are cleared;
5. remembers the view, the answer and the scroll position it came from, and puts all
   three back when the passenger returns.

**A missing or broken map module must not break anything else.** `src/app.js` loads
`/map.js` with a dynamic `import().catch(() => null)` like it already does for
`/profile.js` and `/savedAnswers.js`. With the map absent: Departures, Services, Help,
Profile and chat all keep working; "Show on map" explains that the map is unavailable
and offers `officialMapUrl` instead. This is an acceptance test, not a nicety — the
empty-board regression happened exactly this way.

## "Show on map" eligibility

An answer card lists the places it can point at:

```json
"placeIds": ["metropolitan-pharmacy-t1-b-l2", "service-point-t1-b-l2"]
```

This is a new optional field on the answer schema (`data/schema/answer.schema.json`,
Agent 1). The rule:

- **0 ids, or ids that resolve to nothing** → no "Show on map" control at all. Do not
  show a button that cannot work.
- **1 id** → one button that opens it.
- **more than 1** → a chooser, because three branches is a real choice. Each option
  shows **terminal · floor · area** (and public/after-security when known), so the
  passenger can tell `Terminal 1, Area B, Level 2` from `Terminal 1, Area B, Level 1`.
  Never silently pick one.

**A place may only be linked when one of that card's own cited sources names it**
(`fra-pharmacy-b` for the Area B pharmacy, `fra-service-point` for the Service Point,
and so on). This is narrower than "the place exists" and narrower than "the card is
about that kind of thing", because the control sends the passenger to a specific desk.
Two consequences worth keeping:

- `first-aid` does **not** link the Medical Center. No source it cites mentions it,
  and the clinic number on the archived page (`+49 69 690-66767`) is not the number
  the official map panel publishes for the Medical Center (`+49 69 693469`).
- `accessibility-assistance` links **only** the Service Point. The FraCareServices page
  it cites places that desk at **Terminal 3, Area J, Level 3**, which this Terminal 1
  directory does not cover. The Terminal 1 FraCare desks are real — both appear on the
  official map — but pointing at one of them would go somewhere the answer never
  described. Close that gap by adding Terminal 3 records, not by loosening the rule.

`tests/places.test.js` enforces the rule, so a future link without source backing
fails the suite rather than shipping.

Saved answers store the **answer id**, not the place id, so a saved answer re-renders
with today's wording and today's place list. The saved-answer view gets the same
"Show on map" control through the same `openPlace` call, and Back returns to Profile
with that saved guidance still open.

## Shared URL

Floor and place must survive a copied link. Use the hash so it never reaches the
server:

```
#map?floor=2&place=metropolitan-pharmacy-t1-b-l2
#map?floor=1                  (floor only)
#map                          (map, default floor at Level 2)
```

`floor` accepts only `1` or `2`. An unknown `place` is ignored rather than fatal.
Writing the hash must use `history.replaceState`, never push a state per keystroke,
and `popstate`/`hashchange` must restore what the URL says. Reloading a copied link
must land on the same floor with the same place selected.

## What the map drawing is — read before designing it

We have **no licence to embed Fraport's floor-plan images or tiles**, and the tile
service is theirs. So: **do not copy, screenshot, trace or hotlink the official plan.**

The map is **our own schematic**, and since no place has a cleared position, its first
state is a labelled floor with a place list and no pins. It is a schematic and the
interface must say so, once, in plain words next to the map — something like
"Simplified plan drawn by Comfortfly. Not to scale. The official airport map is
authoritative." Do **not** caption it as "drawn from the official map's pin positions":
there are none in the bundle, and saying so would re-import the withdrawn source.

That sentence is not decoration. Without it the schematic would be claiming to be a
floor plan, which it is not. The official deep link stays on screen next to any
selected place, always.

## Data that must stay honest

- Do not claim complete coverage of Terminal 1, or of any floor.
- Do not show opening hours unless a source states them for that exact place. The
  official map shows a live "Open/Closed", but that is *today's* status from a service
  we may not call; a static "Open" we copied earlier would become a lie. Hours come
  from the Fraport location page, dated, or they are not shown.
- Existing demo-flight behaviour and every "simulated" label stay exactly as they are.
  This phase does not touch the departure board.
- No new accounts, keys, or paid services. The paid flight integration stays paused.

## Definition of done for the integrated app

1. A Level 1 place opened while Level 2 is on screen switches to Level 1.
2. The same place opens from search, from Services, and from chat — one id, one result.
3. A place with no confirmed position offers the official link instead of a pin.
4. With `/map.js` failing, Departures, Help, Profile and chat still work.
5. A copied `#map?floor=…&place=…` URL restores both.
6. Existing tests pass, plus keyboard-only and 375 px use of the map.

## Integration status — the module is mounted (round 13)

`src/map.js` and `src/map.css` from `origin/codex/map-ui` are in the build: added to the
`STATIC_FILES` allowlist, linked from `src/index.html`, mounted by `initMapView()`. The
shell directory is now `#map-fallback` and is **hidden** whenever `initMap()` returns a
root, so the module is the map and the directory is the degraded path. All six
definition-of-done items were exercised in a fresh browser at 1280 px and 375 px.

The suite was green (187) before this round and the module still did not work. Five
defects came out of *running* it:

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | `#map?floor=1&place=…` restored the floor and place but showed Services | nothing selected the Map tab from the URL | `viewFromUrl()` in `src/app.js`, called after `initMapView()` |
| 2 | Pressing Tab once wiped the selected place | `map.js` listened to *every* `hashchange`, including the skip link's `#question-input` | handler returns unless the hash is `#map` |
| 3 | Back left `#map?floor=…&place=…` in the address bar | `returnFromMap()` never cleared it | `clearMapUrl()`, also called by `switchView()` when leaving Map |
| 4 | The shell's map search box had no accessible name | both the markup and the module created `id="map-search-input"` | shell input renamed `map-fallback-search` |
| 5 | Two complete Map interfaces on screen — 2 search boxes, 74 buttons | module UI *and* shell directory both visible | shell directory hidden behind `#map-fallback`; status line suppressed when the module is up |

Defect 4 is the empty-board regression's family again: a duplicate id made
`getElementById` return the wrong node, and only a browser could see it. `tests/map.test.js`
gained a guard that the shell never passes `fixtures: true`, so the module's `dev-`
schematics cannot reach a passenger.

### Defect 6, found after the mount was already committed

Clicking the map at 375 px exposed one more, and it is the sharpest example of
the pattern: `renderResults()` put an `<a>` **inside** each
`<button class="map-result-btn">`. Invalid markup, three real consequences:

- the button's accessible name absorbed the link text, so all 62 rows announced
  as "... no pin - use the official link, Official map" — one control claiming
  two actions;
- **124 focus stops for 62 results**, because each row contributed two;
- the click handler carried an `event.target.closest('a')` escape hatch, which is
  a workaround for markup that should not exist.

The link is now a **sibling** of the button, in a `.map-result-item` wrapper,
with an explicit `aria-label` so 62 "Official map" links are distinguishable
when read as a list. Two follow-on defects appeared while fixing it, both found
by measuring rather than reading: `.map-results` is a flex column, so the new
wrapper stretched and its contents measured **3.2 px** tall while the button
escaped its own box (`flex: 0 0 auto`); and the link became an independent
control, so it owed the 44 px minimum and was **22.4 px** (now 44 px). All 129
map controls meet the target.

Two new assertions guard it: the result button contains no link, and the row
link is 44 px with non-shrinking rows. **222 tests pass.**

## What I still cannot verify

I cannot see images. Any visual approval of the map design has to come from a human.
If Agent 2 produces screenshots, they go to the user as pending review, and a green
test suite does **not** stand in for that approval.
