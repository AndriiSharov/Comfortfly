# Map phase — handoff from Agent 1

**Read this first. Then start.** Written 2026-11-28.

## Base

Branch from the **tip of `origin/main`**, which is the commit that contains this
file. Do not branch from a hash memorised from an earlier message: the contract
below only exists on the commit that added `docs/map/HANDOFF.md`.

```
git fetch origin
git log --oneline -1 origin/main
git cat-file -e origin/main:data/schema/place.schema.json && echo "contract present"
git switch -c codex/map-ui   origin/main     # Agent 2
git switch -c codex/map-data origin/main     # Agent 3
```

That `git cat-file` line is the real check. If it prints nothing, you are on an
older base and will be writing against a contract that is not there.

The previous tip, `1cdce37`, contains the staff heading fix but **not** this
contract. Do not use it as your base.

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
| Fraport POI API (`…mapservice…/api/poi`) | **HTTP 401.** Not usable. Do not build on it. |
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

### Coordinates are real and they are stable

The official map's marker layer exposes each pin as an offset from the centre of the
drawing. I measured every gate at three window sizes: **0 px drift**. A pin offset is
a property of the drawing, not of the window.

Measured, verified and committed by me to `data/map/gates.t1.json`:
**7 gates on Level 1, 34 on Level 2, 41 total.** Read it, do not re-measure it.

Two honest limits:

1. That is what the public map *drew* at default zoom, not every gate Terminal 1 has.
   It draws fewer pins as the window narrows. **Never describe 41 as complete coverage.**
2. Repeated labels (eight separate `Restrooms` on one level) can only be matched by
   order. They are recorded but are not individually identified. If a passenger needs
   a specific restroom, use the official link.

## The place record

Full schema: **`data/schema/place.schema.json`**. Read it. Summary:

```json
{
  "id": "pharmacy-t1-b-l2",
  "name": "Metropolitan Pharmacy, Area B",
  "category": "pharmacy",
  "searchAliases": ["apotheke", "medicine", "chemist"],
  "terminal": "Terminal 1",
  "floor": "Level 2",
  "area": "B",
  "accessArea": "public",
  "position": { "x": -113, "y": -84, "plane": "fra-t1-l2-2026-11-28" },
  "floorPlanVersion": "fra-t1-l2-2026-11-28",
  "positionPrecision": "verified-pin",
  "officialMapUrl": "https://map.frankfurt-airport.com/?poi=metropolitan-pharmacy-apotheke-1",
  "sources": [{ "id": "fra-pharmacy-b", "title": "…", "publisher": "Fraport AG",
                "url": "https://…", "dateChecked": "2026-11-28", "sourceUpdated": "2026-10-23" }],
  "dateChecked": "2026-11-28",
  "informationStatus": "verified"
}
```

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
  "notice": "Positions are offsets on a schematic drawn by Comfortfly. Not to scale. The official map is authoritative." }
```

`/api/places` is served by `server.js` (Agent 1). It is not in `STATIC_FILES`,
because it is generated, not a file. Agent 3 only writes the JSON files; Agent 1
wires the route.

**Until Agent 1 adds that route and the Map tab, Agent 2 has nowhere to mount.**
So Agent 2, do this instead of waiting:

1. Write `src/map.js` to export the four functions below and render into whatever
   element it is given.
2. Prove it in isolation with a scratch HTML page you keep out of the repo (or a
   `src/map-preview.html` you delete before pushing). Feed it two or three
   hand-written records that match `place.schema.json`.
3. Push. Agent 1 mounts it, adds the route, and the real records arrive then.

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
4. selects the place, drawing a pin only when `positionPrecision === "verified-pin"`;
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
"placeIds": ["pharmacy-t1-b-l2", "pharmacy-t1-z-l3", "pharmacy-squaire"]
```

This is a new optional field on the answer schema (`data/schema/answer.schema.json`,
Agent 1). The rule:

- **0 ids, or ids that resolve to nothing** → no "Show on map" control at all. Do not
  show a button that cannot work.
- **1 id** → one button that opens it.
- **more than 1** → a chooser, because three pharmacies is a real choice. Each option
  shows **terminal · floor · area** (and public/after-security when known), so the
  passenger can tell `Terminal 1, Area B, Level 2` from `Terminal 1, Area Z, Level 3`.
  Never silently pick one.

Saved answers store the **answer id**, not the place id, so a saved answer re-renders
with today's wording and today's place list. The saved-answer view gets the same
"Show on map" control through the same `openPlace` call.

## Shared URL

Floor and place must survive a copied link. Use the hash so it never reaches the
server:

```
#map?floor=2&place=pharmacy-t1-b-l2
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

The map is **our own schematic** drawn from the verified coordinate planes in
`data/map/planes.json`. It is a schematic and the interface must say so, once, in
plain words next to the map — something like "Simplified plan, drawn by Comfortfly
from the official map's pin positions. Not to scale. The official map is authoritative."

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

## What I still cannot verify

I cannot see images. Any visual approval of the map design has to come from a human.
If Agent 2 produces screenshots, they go to the user as pending review, and a green
test suite does **not** stand in for that approval.
