# Terminal 1 passenger-facing places — what the directory actually contains

> **Editor's note (Agent 1, integration).** Merged as research. The **counts are still
> right**, but the "41 pins / verified position" column is **not**: those coordinates were
> withdrawn on rights grounds (EVIDENCE R2), and the branch that re-added them was not
> merged. On `main` **62 records are served and none carries a position** — 41 gates are
> `position-withheld`, 21 services are `area-only`. Read every "pin" below as "floor and
> area verified; no coordinate published".

**Agent 3. Branch `codex/map-data`. Checked 2026-11-28.**

Companion to `research/map-official-map-reuse.md`, which explains why the pins stop where they
do. **Read that first** — it is the reason 21 of these 62 records have no position.

Scope is fixed by `docs/map/HANDOFF.md`: **Terminal 1, Levels 1 and 2. Nothing else.**

---

## 1. Headline numbers

| | Count |
| --- | --- |
| Directory records | **62** |
| With a verified position (pin) | **41** |
| Floor and area only, no pin | **21** |
| Position entirely unknown | 0 |

**Do not read 41 as "the map is done".** All 41 pins are **gates**, and 41 is the number of gate
labels that could be measured on the two drawings in scope — not the number of gates at
Frankfurt Airport. Every non-gate place is deliberately pin-less; see §4.

## 2. By floor

| Floor | Records | Pins | Floor-only | Categories present |
| --- | --- | --- | --- | --- |
| Level 1 (arrivals) | 14 | 7 | 7 | gate 7, accessibility 4, information 2, medical 1 |
| Level 2 (departures) | 48 | 34 | 14 | gate 34, accessibility 6, information 3, other 3, pharmacy 1, service-point 1 |

Level 1 carries the arrivals hall: baggage belts, the meeting point, the medical centre and the
landside assistance desk. Level 2 carries check-in, security, border control and gates A/B/C,
which is why it holds three quarters of the records.

## 3. By access type

| Access | Records |
| --- | --- |
| `public` (before security) | 15 |
| `after-security` | 47 |
| `unknown` | 0 |

`accessArea` is not guessed from the place type. For every record it comes from the value the
official map uses, and the map's own panel literally prints "Public area" for the pre-security
ones. Where the map also states a zone (Non-Schengen B/C, Schengen A), that is copied into the
record's note.

## 4. What each record is allowed to claim

Every record carries:

- `name`, `category`, `terminal`, `floor`, `area` — from the official place panel for that exact
  deep-link slug;
- `accessArea` — as above;
- `officialMapUrl` — `https://map.frankfurt-airport.com/?poi=<slug>`, the map's own deep link;
- `sources` — at least one, each with publisher, https URL and the date it was read;
- `dateChecked`, `informationStatus`, `notes`.

Every record carries **no** position except gates. `positionPrecision` is `area-only` for the 21,
`verified-pin` for the 41.

The build script asserts, and `tests/places.test.js` re-asserts independently, that the floor and
area written into each record **match the official panel for that slug**. If the panel ever
disagrees with the record, the build fails rather than shipping a wrong floor.

## 5. Ambiguity support — three different shapes

The UI's "which one did you mean?" flow is only testable if the data contains real collisions.
It contains three kinds:

1. **Same name, different floor.** Two `FraCareServices Assistance Service, Area B` records —
   one Level 1, one Level 2. A passenger sent to the wrong one crosses a whole floor.
2. **Same name, same floor, same area.** Two `Accessible Toilet, Area A` records on Level 2.
   Area and floor cannot separate them, so each name carries the map's own facility reference
   (`ref 222-2047` / `ref 222-2356`) and each note states its floor. These references are the
   source's identifier, the same string that forms the deep link — they are not wording we
   invented, and we did **not** invent geography such as "near gate A2" to tell them apart.
3. **Same concept, three siblings.** Christian Chapel, Muslim Prayer Room and Jewish Prayer Room
   all in Area B on Level 2. A search for "quiet room" or "prayer" must return all three rather
   than silently picking one.

`tests/places.test.js` fails if any same-named group cannot be told apart by floor and area, or
if any member of such a group does not state its own floor.

## 6. Measured coverage of the source, for context

The official map draws far more than we curated. Counting only the passenger-service categories
we targeted, on the two floors in scope:

| Floor | POIs drawn | In our target service categories | In our directory |
| --- | --- | --- | --- |
| Level 1 | 328 | 82 | 7 non-gate |
| Level 2 | 774 | 267 | 14 non-gate |

So the directory is a **curated subset**, chosen for passenger need (health, assistance,
information, worship, accessible facilities) and for the fact that each place could be
**verified on a specific floor**. The bulk of the remainder is toilets, lifts and escalators —
real, numerous, and not useful to model one-by-one for this prototype.

**This is the honest framing: 21 verified service places, not "Terminal 1 mapped".**

## 7. Known gaps — stated, not hidden

- **Floors 0, 3, 4 and U1 are out of scope.** Level 3 matters: the second Metropolitan Pharmacy
  branch is **Level 3, Area Z, after security**. It cannot appear on our map at all, only as a
  directory entry elsewhere. Any answer that says "two pharmacies in Terminal 1" must not imply
  both are mappable.
- **Terminal 2 is absent from this map.** `?a=t2` is silently rewritten to Terminal 1 by the
  site, so there is no Terminal 2 drawing to measure against. 265 Terminal 2 POIs exist in the
  source and are unreachable.
- **No non-gate pins.** Deliberate; `research/map-official-map-reuse.md` §4 and §7.
- **No per-place opening hours.** They live in `data/answers/` where a `locations/` page states
  them. Inventing hours for 62 records would be fabrication.
- **Accessible toilets are a sample, not a census.** The map draws 10 on Level 1 and 24 on
  Level 2; we recorded 3 and 6, chosen to cover every area letter on each floor. We do not claim
  to list them all.
- **Repeated labels cannot always be individually identified.** The official map draws eight
  pins all labelled "Restrooms" on one floor. Where a label repeats, matching by label alone is
  unsafe, which is why the records we kept each have a **unique** deep-link slug rather than a
  shared label.

## 8. Reproducing the numbers

```
node _scratch/build-places.mjs   # regenerate data/places/*.json, asserts floor+area per slug
node _scratch/coverage.mjs       # the tables above
node _scratch/mutate.mjs         # 21 deliberate data corruptions, all must be caught
node --test "tests/*.test.js"    # 183 tests
```

`_scratch/` is untracked research tooling and is not committed.
