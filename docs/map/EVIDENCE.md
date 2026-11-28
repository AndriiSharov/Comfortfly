# Map evidence ledger — Terminal 1, Levels 1 and 2

One row per claim the map interface makes. Owner: Agent 1. Agent 3 extends it.
Date checked: **2026-11-28** unless a row says otherwise.

The point of this file is the last two columns. A claim with no row here does not
belong in the interface.

## Floor plans and structure

| # | Claim | Where it shows | Source | Publisher | Updated | Status / limits |
|---|---|---|---|---|---|---|
| M1 | The map for Terminal 1 Level 1 is `?v=map&a=t1&lv=1`, and the page names the level "Terminal 1 · Level 1" | Map header, floor switcher | https://map.frankfurt-airport.com/?v=map&a=t1&lv=1 | Fraport AG (map by infsoft) | not stated | **verified** — read in a browser, level label read back from the page |
| M2 | The map for Terminal 1 Level 2 is `?v=map&a=t1&lv=2`, named "Terminal 1 · Level 2" | Map header, floor switcher | https://map.frankfurt-airport.com/?v=map&a=t1&lv=2 | Fraport AG | not stated | **verified** — same method |
| M3 | Terminal 1 exposes levels 0–4; level 4 draws no pins | Floor switcher limits | same map, `lv=0..4` | Fraport AG | not stated | **verified** — each level opened and counted. Only levels 1 and 2 are in scope. |
| M4 | `?a=t2` is rewritten to `?a=t1`; the official map has no Terminal 2 floor plan | Why Terminal 2 is absent | observed at https://map.frankfurt-airport.com/?v=map&a=t2&lv=2 | Fraport AG | not stated | **verified** — requested `t2`, the app replaced the URL with `t1` and showed Terminal 1. This is why the supplied screenshot's "Terminal 2" label is not used. |
| M5 | A per-place deep link `?poi=<slug>` opens the right place on the right floor | Every "official map" fallback | https://map.frankfurt-airport.com/?poi=gate-b61 | Fraport AG | not stated | **verified** — `gate-b61` opened Gate B61 and the panel said Terminal 1, Area B, **Level 1**, after security, Non-Schengen |
| M6 | The `poi` slug equals the last segment of the Fraport locations URL | Deriving links without new lookups | `?poi=service-point-t1` ↔ `/locations/i/informationsschalter/service-point-t1.html`; `?poi=metropolitan-pharmacy-apotheke-1` ↔ `/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-1.html` | Fraport AG | not stated | **verified on 2 of 2 places tried.** Treat as a rule to check per place, not a law. A wrong slug falls back to the plain map rather than lying. |
| M7 | The map's place feed is **publicly readable**, and we still do not republish it | Why we cite instead of copying | `https://fraport-appservices-webapps-mapservice.azurewebsites.net/api/poi?lang=en` | Fraport AG | — | **corrected 2026-11-28.** Two separate facts, previously conflated. **Reachability:** a bare request without headers returns **401 Unauthorized**; the map page itself calls the same endpoints and gets **200**, because it sends an `X-Api-Key` header from its own public browser bundle. The feed is therefore *not* protected — our earlier note that we "declined to circumvent" it was wrong. **Permission:** reproduction is reserved by copyright (see R1). We do not call this feed at runtime, at build time, or at all, and the key is recorded nowhere in this repository. The reason is **permission, not inaccessibility**. |
| M7a | The endpoint we first noted does not exist | — | `https://map.frankfurt-airport.com/api/poi?lang=en` | — | — | **verified** — returns **404**. The path was recorded relative to the wrong host. The real host is the `azurewebsites.net` one in M7. A 404 was mistaken for a refusal. |

## Reuse rights — what we may and may not show

This section exists because the pin question is a **rights** question, not a data question.
Read R1 before adding any geometry to the interface.

| # | Claim | Where it shows | Source | Publisher | Updated | Status / limits |
|---|---|---|---|---|---|---|
| R1 | Fraport reserves reproduction of its map content | Why no Fraport tiles, images, traces or coordinates are shipped | https://www.frankfurt-airport.com/en/footer/legalnotice.html | Fraport AG | not stated | **verified** — read directly, verbatim: *"Reproduction or copying of the whole or parts of it, with the exception of the marked articles, is excluded without the written permission of Fraport AG."* Applies to the floor-plan drawings, the tiles and a coordinate set derived from them. |
| R2 | The 41 measured gate offsets are a reproduction of map content | Why `data/map/gates.t1.json` is no longer shipped | R1, plus our own measurement method | Fraport AG | — | **not cleared.** The offsets are the map's content, derived by reading its marker layer. **The file was withdrawn from the repository on 2026-11-28** and no gate pin may be drawn until written permission or an ODbL-clean source exists. Its measured counts (7 on Level 1, 34 on Level 2) remain recorded in M9 for provenance only. |
| R3 | A place's name, terminal, level, area and public/after-security status are facts, not protected content | The whole place directory | R1; each record cites the panel it was read from | Fraport AG | — | **verified as the basis for shipping the directory.** Facts about the world are recorded and cited; the drawing is not. Every record carries its source URL and date checked. |
| R4 | Deep-linking to a `?poi=` page is ordinary hyperlinking | Every "official map" fallback | R1 | — | — | **verified as reasoning, not as a licence.** We send the passenger to Fraport's own page and copy nothing. This is why the no-pin path is a real answer rather than a dead end. |
| R5 | OpenStreetMap indoor data is available for FRA and is reusable under ODbL | Whether OSM can supply the geometry R2 withholds | https://www.openstreetmap.org/copyright ; Overpass query, 2026-11-28 | OpenStreetMap contributors | queried 2026-11-28 | **verified.** Licence: **ODbL 1.0**, reuse allowed **with attribution** ("© OpenStreetMap") and share-alike on derived data. Coverage checked by Overpass over the FRA bounding box: **832 indoor ways**, **223 on levels 1–2** (150 `indoor=yes`, 50 `indoor=room`, 13 corridor). See R6–R8 for whether it is *usable*, which is a different question from whether it is *licensed*. |
| R6 | OSM can position gates | — | Overpass, 2026-11-28 | OSM contributors | queried 2026-11-28 | **verified** — **72 `aeroway=gate` elements; 70 carry `ref` and most carry `level`.** This is a genuine ODbL route to gate positions that does not touch Fraport's content. It still needs its own verification pass before use; do not treat this row as the gate layer being ready. |
| R7 | OSM cannot position the service places we care about | The `area-only` state on 21 records | Overpass, 2026-11-28 | OSM contributors | queried 2026-11-28 | **verified — this is the blocker.** Of 177 ways on levels 1–2, only **28 carry a name**, and those are mostly the shopping and rail concourse (`REWE City`, `Rossmann`, `Starbucks`, `DB Reisezentrum`) rather than airport service points. Measured against our own records: OSM has **no** FraCareServices assistance point, **no** Christian/Jewish/Muslim prayer room, and **no** accessible toilet we can match to ours (25 `amenity=toilets` across the bbox, mostly unnamed). Only **2** of our 21 places have any OSM counterpart: `metropolitan-pharmacy-t1-b-l2` and `medical-center-t1-a-l1`. So OSM does **not** unblock the 21 pins. |
| R8 | OSM level numbering does not reliably match Fraport's | Why we never merge the two | Cross-check of gate `level` against panel-read floors, 2026-11-28 | — | checked 2026-11-28 | **verified disagreement.** Of 34 gate codes present in both our table and OSM, **31 agree** but **3 disagree**: `B58` (Fraport Level 1, OSM `level=0`), `B1` (L2 vs L1), `B14` (L1 vs L0). Our own spot-check of `?poi=gate-b58` printed **Level 1**, confirming OSM is the wrong one there. OSM also **omits** B55, B56, B61, B62, A7, A9 and B33. **Consequence: never infer a floor from OSM, and never mix OSM geometry with Fraport-read floors.** |

## Pin positions

**Every row below describes a measurement that is no longer shipped.** They are kept so the
withdrawal is traceable and nobody "re-discovers" the data. No pin drawn from them may appear
in the interface (R2).

| # | Claim | Where it shows | Source | Publisher | Updated | Status / limits |
|---|---|---|---|---|---|---|
| M8 | A pin's offset from the centre of the floor-plan drawing is stable across window sizes | Nothing — withdrawn | measured in-browser from the official map's marker layer | Fraport AG | not stated | **verified as a measurement, withheld as content.** Every gate re-measured at 1600×1000 and 1200×800: **0 px drift**. |
| M9 | 7 gates are drawn on Level 1 and 34 on Level 2 (41 total) | Nothing — counts only | our measurement, 2026-11-28; the file itself was withdrawn | Fraport AG | not stated | **recorded for provenance only.** **verified as observed, not as complete.** See M10. |
| M10 | 41 is **not** the complete gate list for Terminal 1 | Coverage wording | same measurement | — | — | **uncertain by design** — the public map hides pins as the window narrows, and OSM lists gates it never drew (R8). The interface must never say "all gates". |
| M11 | Repeated labels (8 `Restrooms` on one level) cannot be told apart | Restroom pins | same measurement | — | — | **uncertain** — only distinguishable by drawing order, which is not an identity. Recorded, never presented as a specific restroom. |

## Places referenced by our existing answers

The first release needs the places Services and chat already talk about. Terminal,
area, level and public/after-security below were read from the official map's own
place panel or search results on 2026-11-28.

| # | Place | Terminal | Area | Level | Area type | Official link | Status |
|---|---|---|---|---|---|---|---|
| M12 | Metropolitan Pharmacy (B) | 1 | B | 2 | Public area | `?poi=metropolitan-pharmacy-apotheke-1` | **verified** |
| M13 | Metropolitan Pharmacy (Z) | 1 | Z | 3 | After security · Non-Schengen | via search result; slug not yet confirmed | **partly verified** — floor and area type read, `poi` slug unconfirmed. **Level 3 is out of scope**, so this branch can only ever be a directory entry, never a pin. |
| M14 | Metropolitan Pharmacy (The Squaire) | The Squaire | — | 3 | Public area | via search result; slug not yet confirmed | **partly verified** — not in Terminal 1, out of scope for this release's floor plans |
| M15 | Service Point (B) | 1 | B | 2 | Public area | `?poi=service-point-t1` | **verified** — panel states "Open until 22:00", location "Hall B". **Floor re-confirmed 2026-11-28:** panel prints Terminal 1 / Area B / Level 2. |
| M16 | Medical Center (A) | 1 | A | 1 | Public area | via search result; slug not yet confirmed | **partly verified** — floor and area type read |
| M17 | Information Desk (B) | 1 | B | 3 | Before security · Non-Schengen | via search result | **verified from search list** only; level 3 is out of scope for this release |
| M18 | Accessible toilets | 1 | A, B, C, D | 1, 2, 3, U1 | mixed: public / after security | per-pin | **partly verified** — many instances, each with its own area type. Only claim a specific one after opening it. |
| M21 | An InfoGate exists at Terminal 1 / Area A / Level 2 | Directory record `infogate-t1-a-l2` | `?poi=infogate-c012` | Fraport AG | not stated | **verified** — panel prints Terminal 1 / Area A / Level 2 / Public area, matching the record exactly |
| M22 | An InfoGate exists at Terminal 1 / Area C / Level 2 | Directory record `infogate-t1-c-l2` | `?poi=infogate-c007` | Fraport AG | not stated | **verified** — panel prints Area C / Level 2 / Public area |
| M23 | InfoGates exist at Terminal 1 / Area B on both levels | Directory records `infogate-t1-b-l1`, `infogate-t1-b-l2` | `?poi=infogate-c006`, `?poi=infogate-c008` | Fraport AG | not stated | **verified** — `c006` prints Level 1, `c008` prints Level 2, both Area B, Public area. Same name, different floor: the ambiguity case the UI must disambiguate by floor. |
| M24 | The `?poi=` slug on a record resolves to the same place the record describes | That the official link is a useful fallback | spot-check of 5 records, 2026-11-28 | Fraport AG | not stated | **verified on 5 of 5 tried** (`infogate-c006`, `-c007`, `-c008`, `-c012`, `service-point-t1`). Each panel's terminal, area and level matched the record. Not a guarantee for the untried ones — see M6. |
| M25 | 41 gates exist in Terminal 1 on the two in-scope floors, and each has a working `?poi=gate-<code>` deep link | `data/places/gates.t1-l1-l2.json` | one panel opened per gate, 2026-11-28 | Fraport AG | not stated | **verified on 41 of 41.** Every gate's own panel was opened; terminal, area, level and public/after-security were read from it and stored. Each record cites the exact page it came from. |
| M26 | The gate records keep their floor but publish no coordinate | The gate list and every gate's official link | our measurement, withdrawn per R2 | — | — | **deliberate.** Gate records ship as `positionPrecision: "position-withheld"`. The counts (7 on Level 1, 34 on Level 2) survive because they are facts we verified; the offsets do not, because they are the map's content. A gate is searchable and links to Fraport's own map instead of showing a pin. |

| M27 | An InfoGate is a **video-call** point, not a staffed desk and not a self-service kiosk | The `notes` on all four `infogate-*` records; why "information desk" is not an InfoGate alias | https://map.frankfurt-airport.com/?poi=infogate-c012 | Fraport AG | not stated | **verified, and it corrects us.** The panel reads: "InfoGates allow you to contact service staff directly via video call. The service staff are connected digitally from a central location." Our records said "self-service information terminal", which is wrong — no staff are physically present, but it is not a machine you operate alone either. Notes corrected 2026-11-28. |
| M28 | The Service Point is the only *physically staffed* general information desk in the directory | Why "information desk" stays an alias of Service Point alone | https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html | Fraport AG | 2026-10-23 | **verified.** The page says "Personal advice on site - the friendly, multilingual service staff will be happy to help you at Frankfurt Airport. The Service Point is located in Hall B." One staffed desk, T1/B/L2. |
| M29 | "Meeting Point Terminal 1" is open 24 hours and is a public, staffed-by-nobody rendezvous point on Level 1 | The Meeting Point record; the 24-hour fact is *not* in our data | https://map.frankfurt-airport.com/?poi=meeting-point-terminal-1 | Fraport AG | not stated | **verified but not stored.** The panel prints "Open 24 hours". Our record does not claim hours, which is safe but incomplete; opening hours are outside this release's scope, so nothing changed. |

**M13, M14, M16, M18 still need their `poi` slug confirmed** before they get an
"official map" link from our code. Until then they resolve to the plain Terminal 1
map, which is honest but less useful. That is agent 3 work.

## Things this ledger deliberately does not claim

- That the schematic is to scale, or is an architectural drawing. It is not; it is
  labelled as a simplified plan and says so on screen.
- That any floor is fully covered.
- That Terminal 2 or Terminal 3 data is present.
- That we may reuse Fraport's own map images or tiles. We may not, so we do not (R1).
- **That we hold a cleared coordinate set for any place.** We do not. `data/places/`
  ships **62 records and not one `position`**: 41 gates marked `position-withheld` and
  21 service places marked `area-only` (R2, M26).
- That we have permission to ship one later. The route is written permission from
  Fraport AG, or an ODbL-clean source; OSM was checked and does not cover the service
  places (R5–R8).

## Opening hours

| # | Claim | Status |
|---|---|---|
| M19 | No opening hours are displayed by the map unless a Fraport location page states them for that exact place | **rule, not a fact.** The official map shows a live Open/Closed badge, but that is today's status from a service whose reuse is reserved (R1). A copied static "Open" would become a lie, so hours come from the dated location page or are not shown at all. |
| M20 | Service Point B is open daily 06:00–22:00 | **already verified in the existing evidence ledger** (`fra-service-point`). The map panel independently showed "Open until 22:00" on 2026-11-28, which is consistent but is not a substitute for the dated page. |

## Still unverified — hand these to Agent 3

1. **`poi` slugs for M13, M14, M16, M18.** Until confirmed, those places resolve to the plain
   Terminal 1 map instead of their own place. M24 shows the method works.
2. **Written permission from Fraport AG** to reproduce map content. Route: `info@fraport.de`,
   naming the map product, the two floors, and the intended use. Only this unblocks R2.
3. **Whether a supported/licensed Fraport integration exists** for a third-party passenger app
   (a documented API or partner programme), as opposed to permission to copy the public map.
4. **The OSM gate layer (R6)** — 70 gates with `ref` and `level` are available under ODbL, but
   R8 shows OSM's floor numbering disagrees with Fraport's on 3 of 34 shared gates. Anyone
   building on it must verify each gate's floor against a panel, not against OSM.
