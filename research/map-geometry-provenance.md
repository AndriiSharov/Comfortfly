# Geometry provenance audit — `codex/map-data` at `01c1362`

Answering one question: **which committed files contain geometry or coordinates derived from
Fraport's official map, and which only record a published name, floor or area?**

> **Editor's note (Agent 1, integration).** This audit is merged as research. Everything it
> audits is *not*: `data/map/gates.t1.json`, the 41 `position` objects and
> `research/map-official-map-reuse.md` are all withheld. Section 5 offers Agent 1 a choice
> on the twelve affine constants. **The choice is redaction** — publishing coefficients
> fitted on the 41 withdrawn gate pairs republishes the derivation even without the file,
> which is the same act the withdrawal forbids. That file is therefore absent here, and the
> sentence in §5 that calls the constants "in the commit" describes a commit that is not
> this one.

Audited revision: **`01c1362`** — "Add the verified Terminal 1 place directory and the reuse
finding" (branch `codex/map-data`, 9 files, 3 486 insertions, parent `8476131`).
Method: `git ls-tree -r`, `git show <rev>:<file>` per file, then a structural walk of every JSON
document counting `x`/`y` pairs and coordinate-bearing keys, plus `git grep` for coordinate
literals and affine constants. Read-only; nothing in the repository was modified by the audit.

---

## 1. The distinction being drawn

Three classes, deliberately kept separate, because they carry **different legal weight**:

| Class | Meaning | Legal position |
| --- | --- | --- |
| **A — derived geometry** | A number in a coordinate space whose only source is Fraport's rendered map. Reproducing it reproduces part of their dataset. | **Reserved.** Fraport's Legal Notice excludes reproduction without written permission. |
| **B — reproduced fact** | A published name, terminal, level, area letter, access zone, or the existence of a facility. Facts are not copyrightable; the *expression* is. We assert these with citation. | **Fine**, with attribution and without claiming endorsement. |
| **C — pointer** | A URL to the official source. | **Fine** — a link is not a copy. |

The audit found **class A in 4 files**, class B in 21 records plus supporting docs, and class C
throughout.

## 2. Class A — files containing official-map-derived geometry

| File | What is derived | Count | Notes |
| --- | --- | --- | --- |
| `data/map/gates.t1.json` | Gate **x/y offsets in plane units**, read off the rendered map and re-measured at two window sizes (0 px drift). | **41 pairs** (7 L1 + 34 L2) | **The origin point of all derived geometry.** Everything else that has a coordinate traces back here. Declares `source.id: "fra-map-t1"`. |
| `data/places/gates.t1-l1-l2.json` | The same 41 offsets, copied into per-place `position` objects, plus the `plane` name. | **41 `position` objects** | Byte-identical offsets to `data/map/gates.t1.json`. This is the only place file in the commit that carries coordinates. |
| `data/map/planes.json` | The **coordinate system itself**: plane ids, units (CSS px at the map's default zoom), origin (centre of drawing), axis directions (x right, y down), the drift-check procedure, and a `sourceUrl` per plane. Contains no per-gate numbers but defines the frame all class-A numbers live in. | 0 coordinate pairs | **Derived, even without coordinates.** The origin, scale and axis convention were all observed on Fraport's map; reproducing them reproduces their projection. Must be listed. |
| `research/map-official-map-reuse.md` | **Six affine coefficients per level** at lines 146–149, mapping lat/lon → plane, fitted on the 41 gates. Also the residual table (0.14 px / 0.09 px mean). | 12 constants | **Flagged.** See §5 — this is a self-correction of my earlier note that the constants were kept out of the commit. They were kept out of the *data files*, not out of the *prose*. |

**Also present but not itself geometry:** every `data/places/*.json` record carries
`floorPlanVersion` (e.g. `"fra-t1-l1-2026-11-28"`). This is a **string naming a plane**. It
encodes *which drawing the floor and area were checked against* and conveys **no coordinate** —
it is class B, not class A. It is required on all records because `tests/server.test.js:110`
asserts every place references a shipped plane. Worth noting explicitly so nobody "fixes" it as a
leak.

### Docs that describe derived geometry without containing it

| File | Content | Class |
| --- | --- | --- |
| `docs/map/EVIDENCE.md` M8 | States the offset-from-centre method, the 1600×1000 / 1200×800 re-measurement, 0 px drift, 33 shared L2 labels matched. | B — methodology, no numbers reused as data |
| `docs/map/EVIDENCE.md` M9 | Gate counts 7 + 34 = 41, explicitly "verified as observed, not as complete". | B |
| `docs/map/HANDOFF.md` | Coordinate contract, gate counts, the required on-screen "simplified plan … not to scale" sentence, and the prohibition on tracing/hotlinking. | B |
| `research/map-place-inventory.md` | Counts by floor and category (62 / 41 / 21). | B |
| `research/map-data-handoff.md` | Rendering formula `screenX = centreX + (x − viewCentreX) × zoom`, origin-is-centre, do-not-flip-y. | B — reproduces the *transform*, not any gate's numbers |
| `tests/places.test.js` | Asserts the 41 gate pins agree exactly with `gates.t1.json`. | B — holds copies in memory at test time, ships no values |

## 3. Class B — directory entries with no coordinates

The **21 non-gate records** across four files. Every one has `position: null` and
`positionPrecision: "area-only"`. They record only: published name, category, terminal, level,
area letter, access zone (`public` / `after-security`), search aliases, sources with dates, an
official deep link, and notes.

| File | Records | Contents |
| --- | --- | --- |
| `data/places/health.t1-l1-l2.json` | 2 | Medical Center (L1/A), Metropolitan Pharmacy (L2/B) |
| `data/places/service.t1-l1-l2.json` | 6 | Meeting Point (L1/B), Service Point (L2/B), 4 InfoGates |
| `data/places/accessibility.t1-l1-l2.json` | 10 | 2 FraCare desks + 8 accessible toilets |
| `data/places/worship.t1-l2.json` | 3 | Christian chapel, Muslim and Jewish prayer rooms (all L2/B) |

Verified mechanically: 0 of these 21 records contain an `x`/`y` pair or a coordinate-bearing key.

**The five place files in total:** 62 records, **41 with a position (all gates)**, **21 without**,
**62 naming a `floorPlanVersion`**. The split is clean — geometry exists only in the gate file.

## 4. Class C — pointers

`officialMapUrl` on all 62 records, pattern
`^https://map\.frankfurt-airport\.com/\?poi=<slug>`, where `<slug>` is the last path segment of
Fraport's own locations URL. Also `sources[].url` throughout (`frankfurt-airport.com/locations/…`,
`…/legalnotice.html`, `…/orientation/airport-map.html`). A URL is a reference, not a copy.

## 5. Corrections to my own earlier account

Two things I stated during the map phase were wrong, and both are recorded here rather than
quietly dropped:

1. **"The affine coefficients were kept out of the commit."** — Half true, and misleading.
   `_scratch/out/fit-coefficients.json` is untracked, but the **same twelve constants are printed
   in `research/map-official-map-reuse.md` lines 146–149** and are therefore in the commit. They
   are evidence demonstrating that a transformation exists, not a usable dataset on their own —
   without the 41 gate pairs you cannot invert them into anything — but they *are* a numerical
   derivative of the official map and belong in class A. Decision for Agent 1: keep them (they
   are the proof that pins are only legally blocked, not technically blocked) or redact them to
   "coefficients omitted". Either is defensible; leaving the current state unexamined is not.

2. **"`data/map/planes.json` contains no coordinates, so it is not derived."** — Wrong. It
   contains the projection's *origin, scale and axis convention*, which was observed on Fraport's
   map. A projection definition is derived geometry even when it holds no point coordinates.
   Listed in class A above.

## 6. Untracked material (not in the commit, correctly so)

| Path | Why it must stay out |
| --- | --- |
| `_scratch/out/poi-snapshot.json` | The raw 2 909-POI lat/lon feed captured from the map's API. This is the largest concentration of Fraport-derived coordinates anywhere in the workspace — an actual extract of their dataset, not a measurement from it. |
| `_scratch/out/fit-coefficients.json` | The fit output. |
| `_scratch/out/osm/` | 58.7 MB of OSM XML (ODbL, but far too large to ship and not needed at runtime). |
| `_scratch/out/osm-summary.json` | Parsed OSM elements. |
| `_scratch/*.mjs`, `_scratch/*.txt` | Research tooling and transcripts. |

Confirmed: `git ls-files | Select-String '_scratch'` returns nothing at `01c1362`.

## 7. Summary table

| Class | Files | Volume |
| --- | --- | --- |
| **A — derived geometry** | `data/map/gates.t1.json`, `data/places/gates.t1-l1-l2.json`, `data/map/planes.json`, `research/map-official-map-reuse.md` | **41 coordinate pairs + 12 affine constants + 1 projection definition** |
| **B — reproduced facts** | 4 place files (21 records), `research/map-place-inventory.md`, `research/map-data-handoff.md`, `docs/map/HANDOFF.md`, `docs/map/EVIDENCE.md`, `tests/places.test.js` | 21 directory records, 0 coordinates |
| **C — pointers** | all 62 records via `officialMapUrl`; `sources[]` throughout | 62 links |
| **Out of repo** | `_scratch/out/poi-snapshot.json`, `_scratch/out/fit-coefficients.json`, `_scratch/out/osm/` | untracked, must remain so |

**Bottom line for Agent 1:** the derivable-from-their-map surface of this branch is **four files**.
Three of them you already knew about. The fourth — the affine constants in the research note — is
the one nobody had flagged. Everything else in the directory is a cited fact plus a link, which is
the posture we want.
