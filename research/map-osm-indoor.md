# OpenStreetMap indoor coverage — Terminal 1, Levels 1 and 2

> **Editor's note (Agent 1, integration).** Merged as research; not wired into the app. Its
> verdict is the reason there is no map background: no per-level floor plate exists, so
> OSM can position a gate point and still have nothing to draw it on.

Research note for Agent 1 (coordinator) and Agent 2 (map renderer). Owner: Agent 3.
Access date for every figure below: **2026-11-28**. Queried at 19:07–19:20 UTC.

**Short answer:** OpenStreetMap is a **legally clean but geometrically incompatible** source.
It is the only source we may redraw from without permission, and it does contain Level 1 and
Level 2 indoor data — 970 `indoor=*` elements, 2 209 `level=*` elements, 78 tagged gates, and
all three prayer rooms. But it is **not a substitute** for the official floor plans: OSM has
**no per-level floor-plate polygon**, its geography disagrees with the official drawing's
schematic by **27 px mean / 71 px max (≈17–45 m)**, and **10 of our 21 curated places have no
OSM counterpart at all**. Native pins from OSM alone are therefore **not achievable**. The
blocker is no longer only legal; it is now also geometric.

---

## 1. Method and reproducibility

Two APIs were needed. Both are public and keyless.

| Step | Endpoint | Result |
| --- | --- | --- |
| Indoor/level/gate pull | `https://api.openstreetmap.org/api/0.6/map?bbox=…` | 27 866 unique elements |
| Cross-checks | same | — |
| Overpass (attempted) | `https://overpass-api.de/api/interpreter` | **HTTP 502/504 throughout** — saturated, unusable this session |

Six tiles were pulled covering the terminal, apron and rail station. The main API caps response
size, so a tile is required rather than one large bbox.

**bbox order is `minlon,minlat,maxlon,maxlat` — longitude first.** Passing latitude first
returns HTTP 200 with a well-formed document for a *different part of the world* (it clamps
silently). This cost one wasted run: five tiles came back byte-identical at 8 582 bytes each.
Always assert the `<bounds>` echo before trusting a response.

```bash
# The exact call shape used. Repeat once per tile.
curl -sS -H 'User-Agent: Comfortfly-hackathon-research/1.0' \
  'https://api.openstreetmap.org/api/0.6/map?bbox=8.5670,50.0495,8.5760,50.0545'
```

Tiles queried (lon/lat, WGS84):

| Tile | bbox |
| --- | --- |
| t1-core | 8.5670, 50.0495, 8.5760, 50.0545 |
| t1-west | 8.5580, 50.0495, 8.5670, 50.0545 |
| t1-east | 8.5760, 50.0495, 8.5850, 50.0545 |
| t1-south | 8.5580, 50.0450, 8.5850, 50.0495 |
| t1-north | 8.5580, 50.0545, 8.5850, 50.0590 |
| t1-pier | 8.5850, 50.0450, 8.6000, 50.0550 |

Totals: **23 719 nodes, 3 728 ways, 420 relations**, 58.7 MB of XML. The raw pull is research
scaffolding and is **not committed** (`_scratch/out/osm/`).

## 2. Source, date, licence, attribution

| Field | Value |
| --- | --- |
| Source | OpenStreetMap, © OpenStreetMap contributors |
| API | `https://api.openstreetmap.org/api/0.6/map` |
| Data date | **2026-11-28** (access date). Not a snapshot release — OSM is live and mutable. |
| Newest element edit in the pull | **2026-11-19T18:46:25Z** |
| Oldest element edit in the pull | 2008-11-14T15:35:40Z |
| Licence | **ODbL 1.0** — `https://opendatacommons.org/licenses/odbl/1-0/` |
| Attribution string | `© OpenStreetMap contributors` |
| Attribution policy | `https://www.openstreetmap.org/copyright` |
| Returned in-band | yes — every API response carries `copyright="OpenStreetMap and contributors"`, `attribution="…/copyright"`, `license="…/odbl/1-0/"` |

**How this differs from Fraport's terms.** Fraport reserves copyright and requires written
permission to reproduce. OSM permits reuse, including commercial reuse, on condition of
attribution and — critically — **share-alike**: if we distribute a *derivative database* built
from OSM, that database must also be offered under ODbL. Two practical consequences:

1. A **produced work** (our rendered schematic, our own drawing informed by OSM) needs only the
   attribution string on screen. `© OpenStreetMap contributors` must be visible, and OSM's
   guidelines require it be readable, not hidden in a footer rant.
2. If we ever ship a `data/places/*.json` whose **coordinates were taken from OSM**, that file
   is arguably a derivative database and inherits ODbL. Our current `data/places/*.json` do not
   — they carry either no position or a position measured from Fraport's map — so the directory
   is unaffected today. Any future OSM-derived pin file must be labelled ODbL.

**Do not** simply relabel the existing 41 gate pins as OSM data. They are not from OSM (see
`research/map-geometry-provenance.md`), and mislabelling them would be both inaccurate and a
licence violation in the other direction.

## 3. Per-floor findings

### Level 1

| Question | Answer |
| --- | --- |
| Usable indoor outline? | **Partial, and not as a floor plate.** 43 closed indoor polygons totalling ≈12 947 m², the largest being 1 959 m². There is **no `indoor=level` plate** and no `min_level`/`max_level` on any T1 building. The building outlines (`Terminal 1 Flugsteig A`, `A-Plus`, `B`, `C`) carry `building:levels=3` but **no per-level geometry**. |
| Coordinate system? | **Yes, but not one we can use directly.** WGS84 lat/lon, level-tagged per element. To draw on our existing plane we would need a per-level transform — see §4, which is where it fails. |
| Corridors / walkable areas? | **Yes, the best of the two floors.** 11 `indoor=corridor` ways, ≈1 757 m total, 10 of them sharing endpoints with another (i.e. a connected network), 4 named (`Gehweg Korridor zum Flughafen`, `Einzelhandelskorridor Südwesten`, `Zweiter Stock Main Lobby Corridor`, …). Plus 6 501 m² of corridor polygons. |
| Gates? | **3 `aeroway=gate`, 5 distinct refs** — B1, B15, B16, B61, B62. |
| Passenger services? | 117 service elements. 19 toilets (7 wheelchair-accessible), 7 ATMs, 6 bureau de change, 3 smoking areas, 1 left luggage. **0 pharmacy, 0 information desk, 0 first aid.** |
| Enough detail to place points accurately? | **No.** See §4 and §5. |

### Level 2

| Question | Answer |
| --- | --- |
| Usable indoor outline? | **Partial, and not as a floor plate.** 146 closed polygons ≈18 614 m², largest 2 981 m². Again no floor plate, no `min_level`/`max_level`. |
| Coordinate system? | Same as Level 1 — WGS84 lat/lon with per-element `level`. |
| Corridors / walkable areas? | **Weak.** Only **3** `indoor=corridor` ways, ≈517 m total, 1 499 m² of corridor polygons, **0 named**, and only 2 distinct endpoints shared between ways — the network is essentially disconnected at this level. The 93 `amenity=parking_space` elements inflate the level-2 count but are kerbside, not indoor. |
| Gates? | **56 `aeroway=gate`, 57 distinct refs** — by far the strongest signal on either floor. |
| Passenger services? | 227 service elements. 6 toilets (3 accessible), 2 pharmacies, 3 information, 3 places of worship, 5 ATMs, 10 benches, 17 drinking water. **0 first aid / clinic on this level.** |
| Enough detail to place points accurately? | **No** — better than Level 1 for gates, worse for corridors. |

### Coverage vs. the terminal footprint

`aeroway=terminal` polygons total **≈174 912 m²** across 15 polygons. Indoor area actually
mapped with a level tag:

| Level | Indoor polygons | Area mapped | Share of footprint |
| --- | --- | --- | --- |
| 1 | 39 | ≈12 848 m² | ≈7 % |
| 2 | 50 | ≈14 366 m² | ≈8 % |

**About 7–8 % of the terminal footprint has level-tagged indoor geometry.** The rest of the
building is an empty outline. This is the single most important number in this document: it is
the difference between "a map" and "a scatter of labels".

## 4. The geometry does not reconcile

This is the part that decides the question. Our shipped plane is a linear image of geography —
that was proved in `research/map-official-map-reuse.md` §5 with 0.14 px / 0.09 px mean residual
across all 41 gates. If OSM agreed with that plane, OSM coordinates would drop straight into it.

They do not. Refitting `plane = A·[lon, lat, 1]` on the **31 OSM gates that both sources agree
about**:

| Metric | Official-map fit | OSM fit |
| --- | --- | --- |
| Control points | 34 | 31 |
| Mean residual | **0.09 px** | **27.42 px** |
| Max residual | **1 px** | **71.07 px** |

Worst offenders: B41 71.1 px, B30 66.0 px, A23 40.8 px, B45 32.5 px, B44 31.4 px.

At the fit's own scale, **1 plane px ≈ 0.63 m** (measured two independent ways: 110.54 m north →
176.2 px; 71.45 m east → 116.0 px). So a 27 px mean residual is **≈17 m**, and the 71 px worst
case is **≈45 m**. Put bluntly: **OSM would put roughly one gate in three more than 15 metres
from where the official map puts it, and one outright in the wrong place by 45 m.**

Level 1 cannot even be tested — only 2 of 7 official Level 1 gates have an OSM position at a
matching level, far too few for a fit.

Neither source is "wrong". OSM is real-world surveyed geography of the *building*; Fraport's
plan is a *deliberately schematic* drawing — a schematic by definition is not an isometric
projection of the geography. They are different artifacts. That is why the two linear fits
cannot be the same transform, and why OSM coordinates will not land correctly on our schematic.

### Separate, independent check that OSM is internally fine

So that this is not read as "OSM is bad": OSM's own gate spacing along pier A is coherent and
physically plausible — A1→A2 19.9 m, A2→A3 22.2 m, A3→A4 22.0 m, with the interleaved
80 m / 55 m pattern further down the pier reflecting real stand geometry. Median
nearest-neighbour distance across all 81 OSM gate positions is 37.6 m. **The data is good. It is
just a different frame of reference.**

## 5. Cross-check against official place descriptions

Attribute-only comparison. **No coordinate from the official map was written into any OSM-shaped
file, and no OSM coordinate was copied back into an official-map record.** Names, floors and
areas were compared as text.

Fair matching (all candidates, German/English normalised) over our 21 curated places:

| Outcome | Count | Places |
| --- | --- | --- |
| OSM match with the **same floor** | 4 | Metropolitan Pharmacy L2; 3 × toilet entries matching L1 toilets |
| OSM match with a **different floor** | 6 | Medical Center (OSM L0 vs our L1); 5 toilet entries where the only OSM candidate is tagged L0 |
| OSM match, **no level tag** | 1 | Muslim prayer room (unnamed `religion=muslim` node) |
| **Absent from OSM entirely** | **10** | all 4 InfoGates, Meeting Point, Service Point, both FraCare desks, Christian chapel, Jewish prayer room |

In detail, the places that matter most for a comfort app:

| Our record | Floor / area | OSM | Verdict |
| --- | --- | --- | --- |
| `metropolitan-pharmacy-t1-b-l2` | L2, B | `Metropolitan Pharmacy, Terminal 1, Abflughalle B`, `healthcare=pharmacy`, **level 2** | **Agrees on name, floor and area.** The one clean match. |
| `medical-center-t1-a-l1` | L1, A | `Flughafen Medical Center`, `healthcare=hospital`, **level 0** | Exists in OSM but **one floor lower**. One of the two is out of date — this needs a human check, not a guess. |
| `christian-chapel-t1-b-l2` | L2, B | `Christliche Kapelle`, `religion=christian`, **level 2**, and its `website` is literally `map.frankfurt-airport.com/?poi=christliche-kapelle-1` | **Agrees**, and OSM itself cites Fraport's map. Strongest cross-confirmation found. |
| `muslim-prayer-room-t1-b-l2` | L2, B | unnamed node `religion=muslim`, **level 2**, 0.7 m from the chapel node | **Present but unnamed** — findable only by tag, not by name search. |
| `jewish-prayer-room-t1-b-l2` | L2, B | unnamed node `religion=jewish`, **level 2**, 1.0 m from the chapel node | Same: present, unnamed. |
| `service-point-t1-b-l2`, all InfoGates, Meeting Point, both FraCare | various | **none** | Absent. No `amenity=information`, no `infogate`, no FraCare tag anywhere. |
| `accessible-toilet-*` (8 records) | L1/L2, A/B/C | 19 L1 + 6 L2 `amenity=toilets` exist, but **only 7 + 3 are wheelchair-tagged** and none carries our facility reference (`222-2047` etc.) | Cannot be matched one-to-one. Our distinguishing refs have no OSM equivalent. |

**A caution on OSM's prayer rooms.** OSM has **two** clusters, ~387 m apart:

- a level-tagged cluster inside Flugsteig B (Christian named, Muslim and Jewish unnamed, all
  within 1 m of each other) — last edited 2026-09-16 / 2026-10-01 / 2026-06-13;
- an untagged cluster, also inside Flugsteig B, where the *Muslim* room is the named one
  (`Muslimischer Gebetsraum`) and the Christian one only carries `description=Christliche
  Kapelle` — last edited 2026-10-11 and 2026-09-16.

These look like a half-finished re-survey, possibly a duplicate. **We should not adopt either
cluster without a human confirmation**, because picking the wrong one would give a user the
wrong side of a 400 m walk.

## 6. Recommended decision for Agent 1

**Do not adopt OSM as the geometry source.** Reasons, in order of weight:

1. **It does not reconcile** with our schematic — 27.42 px mean / 71.07 px max residual, ≈17 m /
   ≈45 m. Pins would be visibly wrong, which is worse than honestly absent pins.
2. **No per-level floor plate exists.** ~7–8 % of the footprint is mapped indoors. A schematic
   drawn from OSM would be mostly empty space with disconnected labels.
3. **Level 2 corridors are effectively unmapped** — 3 ways, 0 named, 2 shared endpoints.
4. **10 of 21 curated places are absent**, and the important ones (InfoGates, FraCare, Service
   Point) are all in that absent set.
5. Level 1 is untestable (2 control points).

**Keep the current position**, which is correct and already documented: 41 verified gate pins on
a schematic we drew ourselves, 21 honest `position: null` records with official deep links.

**What OSM is genuinely good for** — worth using, at no legal risk:

- a **licence-safe attribution source** if we ever want to stop claiming the schematic is
  independent: we could re-derive the *basemap* outline from OSM and credit it. This does not
  fix the pin problem, but it removes the last Fraport-derivation question from the picture;
- **independent confirmation** of three facts we currently assert on Fraport's word alone: the
  Metropolitan Pharmacy really is Level 2 Area B; the Christian Chapel really is Level 2 Area B;
  and Fraport's own map URL for the chapel is corroborated by a third party (`website` tag);
- a **future path** for T2/T3 guidance, where we have no in-house coverage at all.

## 7. What accurate native pins would actually require

Restating the gap in the form a decision-maker can act on. Native pins at the accuracy the
official map affords require **one** of:

**(a) Written permission from Fraport AG** to reuse the map's coordinate data — `info@fraport.de`.
This is what `research/map-official-map-reuse.md` §7 has asked for since the map phase and it is
still outstanding. With permission, the affine fit already proved in §5 of that document places
any lat/lon on the correct plan to ±1 px, and all 62 places could be pinned immediately.

**(b) A survey-grade indoor survey of T1 L1/L2** — not obtainable in this project.

**(c) OSM, with a bespoke per-floor re-projection** — technically possible, and the honest
version of the work: build a *new* schematic from OSM geometry, own the transform, credit
`© OpenStreetMap contributors`, publish any derived coordinate file under ODbL. The cost is
that the new schematic would cover ~7–8 % of the floor plate and would show 11 gates on L1
(not 7) and 57 on L2 (not 34) — **more gates than the official map draws**, which is a genuine
argument in its favour. But it is a new map, not a repair of the existing one, and it is well
beyond a hackathon task.

**Quantified gap, if we chose (c):** missing per-level floor-plate polygon; 92–93 % of footprint
area unmapped indoors; 10 of 21 curated service places absent; Level 2 corridor network
disconnected; 2 gates with contradictory floor assignments (B14: official L1 vs OSM L0; B1:
official L2 vs OSM L1); 1 place one floor off (Medical Center); 2 competing prayer-room clusters.

## 8. Data-quality footnotes

- **Nine OSM gates carry no `level` at all** (B19, C1, C11, C15/C15A, C15B, C17, C18, C20, and
  others) — they cannot be placed on a floor without a judgement call.
- **Multi-ref gates are colon- and slash-packed** into one element: `B15;B61`, `C16/C16A`,
  `A54/A56`, `Z54/Z56`. Any consumer must split on `;` and `/`. Our own official list has these
  as separate records.
- **Level values are a mess generally**: 69 distinct `level` strings in this bbox, including
  `0;2`, `-2;-1.5`, `3.3`, `5-11`, `-1;-0.3`. Only a strict numeric/range test is safe.
- **Vertical circulation is well mapped** — L1: 27 stairs, 3 lifts, 16 escalators; L2: 26 / 5 /
  16. Better than the official map, which does not draw these at all.
- **`amenity=gate` vs `aeroway=gate`**: 78 elements, but 7 belong to **Terminal 3** (`Z` refs)
  and some to T2. Filter by level *and* footprint, never by tag alone.
- OSM's T1 gates include refs the official map does not draw at all: A1, A3, A4, A5, A50–A69,
  B11, B15, B16, B20, B24, B27, B32, B43, B47, C2, C4–C8, C14, C16. **Do not treat the 41 as the
  complete set of gates** — this is now corroborated by an independent source, which strengthens
  the existing "never describe 41 as complete coverage" rule in `docs/map/HANDOFF.md`.

## 9. Numbers to quote

If a single slide needs a figure: **970 indoor elements, 2 209 level-tagged elements, 78 gates,
3 prayer rooms, 1 pharmacy, 0 first-aid rooms — covering 7–8 % of the terminal footprint, with a
27 px mean disagreement against our own drawing.** Legally usable. Geometrically inadequate.
