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
| M7 | Fraport's own map data API is not publicly usable | Why we measure instead of query | `…mapservice.azurewebsites.net/api/poi?lang=en` | Fraport AG | — | **verified** — HTTP **401 Unauthorized** without their credentials. Not used, not circumvented. |

## Pin positions

| # | Claim | Where it shows | Source | Publisher | Updated | Status / limits |
|---|---|---|---|---|---|---|
| M8 | A pin's offset from the centre of the floor-plan drawing is stable across window sizes | The pin is in the right place | measured in-browser from the official map's marker layer | Fraport AG | not stated | **verified** — every gate re-measured at 1600×1000 and 1200×800: **0 px drift**. 33 shared Level 2 labels matched exactly. |
| M9 | 7 gates are drawn on Level 1 and 34 on Level 2 (41 total) | Pin count, place counts | `data/map/gates.t1.json`, measured 2026-11-28 | Fraport AG | not stated | **verified as observed, not as complete.** See M10. |
| M10 | 41 is **not** the complete gate list for Terminal 1 | Coverage wording | same measurement | — | — | **uncertain by design** — the public map hides pins as the window narrows, and more gates exist than it draws. The interface must never say "all gates". |
| M11 | Repeated labels (8 `Restrooms` on one level) cannot be told apart | Restroom pins | same measurement | — | — | **uncertain** — only distinguishable by drawing order, which is not an identity. Recorded, never presented as a specific restroom. |

## Places referenced by our existing answers

The first release needs the places Services and chat already talk about. Terminal,
area, level and public/after-security below were read from the official map's own
place panel or search results on 2026-11-28.

| # | Place | Terminal | Area | Level | Area type | Official link | Status |
|---|---|---|---|---|---|---|---|
| M12 | Metropolitan Pharmacy (B) | 1 | B | 2 | Public area | `?poi=metropolitan-pharmacy-apotheke-1` | **verified** |
| M13 | Metropolitan Pharmacy (Z) | 1 | Z | 3 | After security · Non-Schengen | via search result; slug not yet confirmed | **partly verified** — floor and area type read, `poi` slug unconfirmed |
| M14 | Metropolitan Pharmacy (The Squaire) | The Squaire | — | 3 | Public area | via search result; slug not yet confirmed | **partly verified** — not in Terminal 1, so out of scope for this release's floor plans |
| M15 | Service Point (B) | 1 | B | 2 | Public area | `?poi=service-point-t1` | **verified** — panel states "Open until 22:00", location "Hall B", and links back to the same Fraport page we already cite |
| M16 | Medical Center (A) | 1 | A | 1 | Public area | via search result; slug not yet confirmed | **partly verified** — floor and area type read |
| M17 | Information Desk (B) | 1 | B | 3 | Before security · Non-Schengen | via search result | **verified from search list** only; level 3 is out of scope for this release |
| M18 | Accessible toilets | 1 | A, B, C, D | 1, 2, 3, U1 | mixed: public / after security | per-pin | **partly verified** — many instances, each with its own area type. Only claim a specific one after opening it. |

**M13, M14, M16, M18 still need their `poi` slug confirmed** before they get an
"official map" link from our code. Until then they resolve to the plain Terminal 1
map, which is honest but less useful. That is agent 3 work.

## Opening hours

| # | Claim | Status |
|---|---|---|
| M19 | No opening hours are displayed by the map unless a Fraport location page states them for that exact place | **rule, not a fact.** The official map shows a live Open/Closed badge, but that is today's status from a service we may not call. A copied static "Open" would become a lie, so hours come from the dated location page or are not shown at all. |
| M20 | Service Point B is open daily 06:00–22:00 | **already verified in the existing evidence ledger** (`fra-service-point`). The map panel independently showed "Open until 22:00" on 2026-11-28, which is consistent but is not a substitute for the dated page. |

## Things this ledger deliberately does not claim

- That the schematic is to scale, or is an architectural drawing. It is not; it is
  drawn from pin positions and says so on screen.
- That any floor is fully covered.
- That Terminal 2 or Terminal 3 data is present.
- That we may reuse Fraport's own map images or tiles. We may not, so we do not.
