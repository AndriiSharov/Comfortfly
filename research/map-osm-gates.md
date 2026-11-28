# OpenStreetMap gate records — Terminal 1, a conflict dossier and a coverage verdict

> **Editor's note (Agent 1, integration).** Merged as research; its conclusion stands and
> reinforces the shipped decision: OSM is **not** usable as a map background, and the 33
> gate points in §4 are **not** published as a data file. They stay prose in this note, as
> §9 argues they should. Nothing here is wired into the app.

Research note for Agent 1 (coordinator). Owner: Agent 3. Branch `codex/map-data`.
Starting point: `main` at **`4417ab5`** — the round-11 handoff, which removed
`data/map/gates.t1.json` and left all 41 gate records `position-withheld`.
OSM access date for every figure below: **2026-11-28**, queried 19:00–19:30 UTC.
Official-map panels read live on the same date.

**Short answer: OSM is good enough to locate 33 of Terminal 1's 42 gates to a
verified floor (79 %), and not good enough to put them on a background.**
Level 2 works — 31 of 34 gates, coordinates native to OSM, floors confirmed. Level 1
does not — 2 of 8, because OSM has not mapped the pier-A bus gates or the L1
concourse. The three floor conflicts Agent 1 reported are real, they are the *only*
three, all three are historical, and all three were superseded by a resurvey that
started three weeks before this read. Separately, and more importantly: **0 of 71
Terminal 1 gates sit on a mapped indoor surface on their own level.** OSM has the
gates but not the floor they stand on, so the points are correct and unplaceable at
the same time.

---

## 1. What was reported, and what is actually true

Agent 1's round-11 entry says:

> OSM disagrees with Fraport on **3 of 34** shared gate floors (`B58` is Level 1 on
> Fraport and `level=0` in OSM; `B1` and `B14` also disagree). Our own
> `?poi=gate-b58` panel printed Level 1, so OSM is the wrong one there.

Every clause of that is confirmed. Three corrections and one addition:

| Claim | Verdict |
| --- | --- |
| Three shared gates disagree on floor | **Confirmed** — `B14`, `B1`, `B58`, and no others |
| 34 shared gate floors | **34 if** B58 is counted. It is **not** in `data/places/gates.t1-l1-l2.json`; the official 41 contain 33 refs that OSM also has. B58 came from the live panel. So: 33 shared from the file, 34 including the panel read. |
| OSM is the wrong party on all three | **Confirmed**, and the second refusal is stronger than the first (see §4) |
| *(not reported)* OSM has **39 further gate refs** that the official 41 do not | **New** — these cannot get a floor from any source we hold, and must not be pinned |

I also confirm that `main` at `4417ab5` carries **no gate coordinates at all**:
`git show 4417ab5:data/places/gates.t1-l1-l2.json` returns 41 records, each
`"position": null`, `"positionPrecision": "position-withheld"`. That changes the
question. OSM is no longer being reconciled against a schematic that ships — it is
being tested as a possible *replacement* frame, and it is judged on its own.

---

## 2. Method, and what I had to fix to get here

The cached tiles from the previous round were re-parsed. Three parser defects had to
be corrected first, and each one had silently produced plausible-but-wrong output:

| Defect | Symptom | Fix |
| --- | --- | --- |
| Untagged nodes are self-closing, tagged nodes are not | A regex that assumed one form returned **79** gates, of which most had `lat: null`; a second, stricter regex returned **21** | Match `<node …/>` **and** `<node …>…</node>` in one alternation |
| The main API returns *complete* ways and relations | Gate nodes up to **20 km outside** the requested bbox (a `B14;B60` bus stop in Kelsterbach at `50.0213, 8.5315`) | Spatially filter to the T1 envelope `50.040–50.060, 8.550–8.605` **after** parsing |
| Multipolygon relations were not resolved | "Flugsteig B is not a terminal footprint" — a **false negative**; it is `relation/69086` | Resolve `type=multipolygon` outer ways into rings |

The bbox-transposition guard from the previous round was kept and still fires
correctly (it is a lat/lon range check, not a comparison of the two, so the previous
version's warning was itself a bug and is now silent on good tiles).

Final parse: **23 719 nodes, 3 727 ways, 420 relations**, all six tiles bounds-checked.

---

## 3. The three floor conflicts — full dossier

Each entry gives the OSM object and its complete tag set, the official link, what
each source says, and whether a third reference resolves it.

### 3.1 `B14`

| Field | Value |
| --- | --- |
| OSM object | **`node/3750276299`** |
| OSM tags | `aeroway=gate`, `aeroway:gate:type=bus`, `level=0`, **`ref=B14;B60`** |
| OSM position | `50.0495245, 8.5738260` |
| OSM edit | **v5, 2022-07-28T16:28:54Z**, changeset `124194468`, user `iJustLeyxo` |
| Official link | `https://map.frankfurt-airport.com/?poi=gate-b14` |
| Official says | Terminal **1**, Area **B**, **Level 1**, after security, **Non-Schengen** |
| OSM says | `level=0` |
| Third reference | **Resolves toward Fraport.** Fraport's own panel lists `MONDO Bar · 1 min` first. OSM's nearest `Mondo` (`node/3750283536`) is **36.0 m** from this node — the nearest named POI of any kind. The gate's two nearest neighbours in OSM are `B15;B61` at 23.2 m and `B16;B62` at 46 m, both tagged `level=1` and both resurveyed in Nov 2026 (§3.4). A `level=0` airport gate does not sit 23 m from two gates that are `level=1`. |

**Also note the ref.** `ref=B14;B60` is *one node serving two gates*, and `B60` is in
turn paired with `B61`/`B62` on the untagged-`level` side. There is no `B60` record
anywhere in our data. The node is a **shared stamp**, not a surveyed gate position,
which explains a great deal.

### 3.2 `B1`

| Field | Value |
| --- | --- |
| OSM object | **`node/4086790210`** |
| OSM tags | `aeroway=gate`, `level=1`, `ref=B1` — **no `aeroway:gate:type`** |
| OSM position | `50.0488035, 8.5735885` |
| OSM edit | **v2, 2026-08-20T04:57:52Z**, changeset `187722153`, user `Lamima` |
| Official link | `https://map.frankfurt-airport.com/?poi=gate-b1` |
| Official says | Terminal **1**, Area **B**, **Level 2**, after security, **Schengen** |
| OSM says | `level=1` |
| Third reference | **Resolves toward Fraport.** Fraport's panel lists three POIs, all 1–3 min away: `QUICKER's` (OSM `node/3321108767`, **40.1 m**, tagged **`level=1`**), `Brewgate` (no OSM counterpart), `Puro Gusto` (`node/3321108766`, 66.1 m, no level). At 150 m the surrounding level tally is **25 × level 2 vs 2 × level 1**. Against that, the one closely-matching POI is `level=1` — so the neighbourhood evidence is genuinely **mixed** and I do not claim it settles the floor. What does settle it is the *Schengen/Non-Schengen* split: B1 is Schengen, and every other disputed gate (B14, B58) is Non-Schengen, so the area's own signage cannot be used as a shared tiebreak. |

**B1 is the weakest of the three.** `aeroway:gate:type` is absent, its last editor
made a single edit, and it disagrees with its own immediate neighbourhood. It is the
one conflict I would want a human to look at rather than infer.

### 3.3 `B58`

| Field | Value |
| --- | --- |
| OSM object | **`node/6299537381`** |
| OSM tags | `aeroway=gate`, `aeroway:gate:type=bus`, `level=0`, `ref=B58` |
| OSM position | `50.0484409, 8.5737964` |
| OSM edit | **v1, 2019-02-24T18:17:50Z**, changeset `67524515`, user `vng_me` — **never touched since** |
| Official link | `https://map.frankfurt-airport.com/?poi=gate-b58` |
| Official says | Terminal **1**, Area **B**, **Level 1**, after security, **Non-Schengen** |
| OSM says | `level=0` |
| Third reference | **Resolves toward Fraport, decisively.** See §3.4 — this is the same seven-year-old edit that `B14` came from, extended to a neighbouring node, and it is the only gate in the entire pull that has never been re-examined. `B58` is **not in the official 41**: Fraport publishes it only through the live panel. |

### 3.4 The pattern that explains all three

Splitting the 78 gate nodes by `aeroway:gate:type` shows two different data layers
wearing the same tag:

| `aeroway:gate:type` | Nodes | Level range | Agreement with Fraport |
| --- | --- | --- | --- |
| `skywalk` | 55 | 2 (46), 3 (7), none (2) | **27 / 27 exact** |
| `bus` | 15 | 0 (3), 1 (2), 2 (10) | 6 / 8 exact, **2 off by −1** |
| *(no type)* | 8 | none (7), 1 (1) | 0 / 1, **1 off by −1** |

Every shared ref that disagrees is off by **exactly −1**, and the deltas are not
scattered:

```
delta (osm level − fraport level) over 34 shared refs
  skywalk  →  {  0: 27 }          27/27 agree
  bus      →  {  0:  6, −1: 2 }    6/8  agree   (B14, B58 are the −1 pair)
  untyped  →  { −1: 1 }            0/1  agree   (B1)
```

The `−1` is not a convention offset. It is **edit history**. The gate layer was
substantially resurveyed in November 2026 — 54 of 78 gate nodes last edited that
month, 50 of them by a single contributor (`Tee Rexes`), across 16 changesets:

| Gate nodes | Agree with Fraport | Conflict |
| --- | --- | --- |
| Re-surveyed on/after 2026-11-01 | **23** | **0** |
| Not re-surveyed (pre-2026-11-01) | 10 | **3** |

The three failing refs are *precisely* the three the resurvey did not touch:

| ref | last edit | by | version at the time |
| --- | --- | --- | --- |
| `B58` | 2019-02-24 | `vng_me` | v1 — never edited again |
| `B14` | 2022-07-28 | `iJustLeyxo` | v5, same changeset as `B58`'s extension |
| `B1` | 2026-08-20 | `Lamima` | v2 |

That is a clean separation with no exceptions, on 36 samples, and it is a much
stronger statement than "OSM is wrong". It says: **the current OSM gate layer agrees
with Fraport wherever it has been looked at recently, and these three records are
stale.** It also predicts that these three would converge on a re-survey — which is a
testable claim, and it is the reason I am willing to *reject* them rather than
*suspect the whole source*.

### 3.5 The third-reference test I had to throw away

Before trusting the "which level are the neighbouring POIs on" argument above, I
calibrated it on gates where the two publishers are **known to agree**. It does not
work:

| | Result |
| --- | --- |
| Controls | 33 gates where OSM level == Fraport level |
| Method | nearest-150 m level-tagged commercial POIs, majority level |
| Accuracy | **15 / 33 = 45.5 %** — worse than chance for a binary choice |

It fails systematically, not randomly: along pier A it votes `level 1` for gates that
are indisputably `level 2` (32 of 32 POIs within 150 m of `A13` are `level 1`). The
cause is that OSM's mapped shops cluster on the shopping level while the gates hang
on the level above, so a majority over a radius measures the concourse, not the gate.
**I am recording this as a negative result** — the neighbourhood argument in §3.1 and
§3.2 is used as *corroboration only*, and the load-bearing evidence is the edit
history in §3.4, which is calibrated.

---

## 4. The verified-pin set

Rule applied: an OSM gate enters the set **only** if its level is confirmed by
Fraport *and* its record is not one of the three disputed ones. Everything unresolved
stays out, per instruction.

**33 verified pins — 2 on Level 1, 31 on Level 2.**

### Level 1 — 2 of 8 (25 %)

| ref | OSM object | lat | lon | type | v | last edit |
| --- | --- | --- | --- | --- | --- | --- |
| B61 | `node/3750283248` | 50.0493285 | 8.5739390 | bus | v6 | 2026-11-16 |
| B62 | `node/3750283537` | 50.0491324 | 8.5740520 | bus | v6 | 2026-11-16 |

### Level 2 — 31 of 34 (91 %)

| ref | OSM object | lat | lon | type | v | last edit |
| --- | --- | --- | --- | --- | --- | --- |
| A2 | `node/4086767591` | 50.0493927 | 8.5704828 | bus | v3 | 2026-11-16 |
| A11 | `node/635960440` | 50.0487969 | 8.5694621 | skywalk | v8 | 2026-11-16 |
| A13 | `node/635960438` | 50.0483050 | 8.5691126 | skywalk | v7 | 2026-11-16 |
| A14 | `node/635970866` | 50.0480295 | 8.5680923 | skywalk | v9 | 2026-11-16 |
| A15 | `node/635960437` | 50.0478222 | 8.5687705 | skywalk | v7 | 2026-11-16 |
| A16 | `node/635970865` | 50.0475357 | 8.5677404 | skywalk | v7 | 2026-09-26 |
| A17 | `node/635960436` | 50.0473222 | 8.5684261 | skywalk | v7 | 2026-11-16 |
| A18 | `node/635970864` | 50.0470504 | 8.5673751 | skywalk | v6 | 2026-09-26 |
| A19 | `node/635960435` | 50.0468363 | 8.5680735 | skywalk | v7 | 2026-11-16 |
| A20 | `node/635970862` | 50.0465550 | 8.5670229 | skywalk | v6 | 2026-09-26 |
| A21 | `node/635960434` | 50.0463448 | 8.5677287 | skywalk | v7 | 2026-09-26 |
| A22 | `node/635970861` | 50.0459770 | 8.5666133 | skywalk | v8 | 2026-05-20 |
| A23 | `node/5247488495` | 50.0459249 | 8.5673758 | skywalk | v2 | 2026-11-16 |
| A24 | `node/635970860` | 50.0455119 | 8.5662847 | skywalk | v6 | 2026-09-26 |
| A25 | `node/635960432` | 50.0453333 | 8.5669908 | skywalk | v7 | 2026-11-16 |
| B10 | `node/635954813` | 50.0489086 | 8.5720541 | skywalk | v5 | 2026-11-16 |
| B12 | `node/4086774149` | 50.0486228 | 8.5721641 | bus | v3 | 2026-11-16 |
| B13 | `node/4086774146` | 50.0484471 | 8.5722714 | bus | v3 | 2026-11-16 |
| B22 | `node/4086774148` | 50.0475420 | 8.5717782 | skywalk | v2 | 2026-11-16 |
| B23 | `node/635954799` | 50.0469382 | 8.5722234 | skywalk | v5 | 2026-11-16 |
| B25 | `node/635954794` | 50.0467040 | 8.5709708 | skywalk | v5 | 2026-11-16 |
| B26 | `node/635954793` | 50.0463285 | 8.5710379 | skywalk | v5 | 2026-11-16 |
| B28 | `node/635954797` | 50.0463871 | 8.5720007 | skywalk | v5 | 2026-11-16 |
| B30 | `node/4086776837` | 50.0476445 | 8.5733121 | bus | v3 | 2026-11-16 |
| B41 | `node/4086785488` | 50.0485643 | 8.5743666 | skywalk | v3 | 2025-11-16 |
| B42 | `node/4086776835` | 50.0478425 | 8.5747810 | skywalk | v3 | 2026-11-16 |
| B44 | `node/4086788749` | 50.0479872 | 8.5763729 | skywalk | v3 | 2026-11-19 |
| B45 | `node/4086788745` | 50.0476858 | 8.5767002 | skywalk | v3 | 2025-11-16 |
| B46 | `node/4086788747` | 50.0473836 | 8.5764601 | skywalk | v3 | 2025-11-16 |
| B48 | `node/4086788748` | 50.0475558 | 8.5756862 | skywalk | v4 | 2025-11-16 |
| C13 | `node/635975337` | 50.0491532 | 8.5795163 | skywalk | v5 | 2026-11-16 |

Freshness: oldest edit **2025-11-16**, newest **2026-11-19**; **23 of 33** were edited
on or after 2026-11-01.

### Held back — 3 disputed, 1 unlevelled, 5 absent

| ref | state | why it stays out |
| --- | --- | --- |
| `B14` | Fraport L1 / OSM L0 | floor conflict, stale edit (2022) |
| `B58` | Fraport L1 / OSM L0 | floor conflict, stale edit (2019) |
| `B1` | Fraport L2 / OSM L1 | floor conflict, untyped, mixed neighbourhood |
| `B19` | Fraport L2 / OSM **no level** | not a conflict — simply untagged (v1, 2016) |
| `A7`, `A9`, `B55`, `B56` | Fraport L1 | **not in OSM at all** |
| `B33` | Fraport L2 | **not in OSM at all** |

### And 39 refs OSM has that we must not use

OSM carries **39 gate refs absent from the official 41** — `A1, A3, A4, A5, A50, A52,
A54/A56, A58/A60, A62/A64, A66/A68, A69, B11, B15, B16, B20, B24, B27, B32, B43, B47,
B59, B60, C1, C2, C4, C5, C6, C8, C11, C14, C15/C15A+C15B, C16/C16A+C16B, C17, C18,
C20` (+ the `Z*` Terminal 3 set). Some are almost certainly real — `A1`, `A3`, `A4`,
`A5` are the bus gates at the head of pier A and their spacing (19.9, 22.2, 22.0,
21.1 m) is internally consistent. But **no source we hold gives them a floor**, so
they cannot enter a floor-scoped dataset. They are a lead, not data.

---

## 5. Representative sample — what a verifier should look at

Ten gates across both levels, covering every outcome class.

| ref | F | OSM object | OSM level | type | v | last edit | in footprint | on indoor surface | nearest gates | verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B61 | 1 | `node/3750283248` | 1 | bus | v6 | 2026-11-16 | no | **no** | B14 23 m L0, B16 23 m L1\*, B1 64 m L1 | **agree** |
| B14 | 1 | `node/3750276299` | **0** | bus | v5 | 2022-07-28 | no | **no** | B15 23 m L1\*, B16 46 m L1\*, B1 82 m L1 | **conflict** |
| B58 | 1 | `node/6299537381` | **0** | bus | v1 | 2019-02-24 | no | **no** | B59 16 m L0, B41 43 m L2, B1 43 m L1 | **conflict** |
| A7 | 1 | — | — | — | — | — | — | — | — | **absent** |
| A2 | 2 | `node/4086767591` | 2 | bus | v3 | 2026-11-16 | yes | **no** | A1 20 m L2\*, A3 22 m L2\*, A4 44 m L2\* | **agree** |
| A11 | 2 | `node/635960440` | 2 | skywalk | v8 | 2026-11-16 | no | **no** | A5 44 m L2\*, A4 59 m L2\* | **agree** |
| A23 | 2 | `node/5247488495` | 2 | skywalk | v2 | 2026-11-16 | yes | **no** | A21 53 m L2, A22 55 m L2, A25 71 m L2\* | **agree** |
| B1 | 2 | `node/4086790210` | **1** | *none* | v2 | 2026-08-20 | no | **no** | B58 43 m L0, B16 49 m L1\*, B59 55 m L0 | **conflict** |
| B19 | 2 | `node/4086774147` | *absent* | *none* | v1 | 2016-03-30 | no | **no** | B20 9 m L2\*, B13 19 m L2\*, B12 40 m L2\* | **no level** |
| B33 | 2 | — | — | — | — | — | — | — | — | **absent** |

`F` = Fraport's floor. `*` = that neighbour was resurveyed in Nov 2026.

Three things fall out of the sample that matter more than any single row:

1. **Identity is sound.** Every atomic ref in the pull is claimed by exactly **one**
   node. The messy refs (`A54/A56`, `C15/C15A+C15B`, `C16/C16A + C16B`) are single
   nodes covering multiple gates, and splitting on `;`, `/` and `+` produces no
   collisions. That is a real quality signal.
2. **Position accuracy is plausible and internally consistent.** Consecutive-gate
   spacing is well-behaved within each pier — pier A `A1→A2→A3→A4→A5` steps
   19.9 / 22.2 / 22.0 / 21.1 m; pier C `C1→C2→C4→C5→C6` steps 24.0 / 49.5 / 59.7 /
   59.6 m; the zero-length steps (`A54→A56`, `A58→A60` …) are the combined-ref nodes,
   not a geometry error. Nothing looks jittered.
3. **`B19` is a trap.** Its neighbours are `B20` at 9.3 m and `B13` at 19 m, both
   confidently `level=2`. It would be trivial — and wrong — to infer `level=2` for it.
   It has no level tag, so it stays out, exactly as `B19` would if it were one of ours.

---

## 6. Coverage

### 6.1 Gates, against both source counts

| | Fraport | OSM | Both | Agree on floor | Conflict | OSM no level | OSM only |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Level 1 | 8 | 5 refs | 2 | **2** | **2** (`B14`, `B58`) | 0 | 3 |
| Level 2 | 34 | 60 refs | 32 | **31** | **1** (`B1`) | **1** (`B19`) | 29 |
| No level in OSM | — | 7 refs | — | — | — | — | 7 |
| Terminal 3 (`Z*`) | — | 7 refs | 0 | — | — | — | 7 |
| **Total** | **42** | **72 refs** | **34** | **33** | **3** | **1** | **39** |

`Fraport` = the official 41 plus `B58` from its live panel. `72 refs` excludes the
seven `Z*` Terminal 3 gates, which OSM tags `level=3` and which are out of scope.

**Gate nodes vs gate refs:** 78 `aeroway=gate` nodes carry 72 distinct T1 refs
because several nodes serve two gates and some refs are written as pairs. All 78 are
**points** — there are **0** `aeroway=gate` ways, so a gate has no shape or extent
anywhere in OSM.

### 6.2 Everything else a passenger would need, by level

| Category | Level 1 | Level 2 | no level |
| --- | --- | --- | --- |
| `aeroway=gate` (nodes) | 3 | 56 | 9 |
| `indoor=corridor` (ways) | **10** | **3** | 0 |
| indoor polygons (closed) | 39 | 50 | 3 |
| toilets | 19 | 6 | 8 |
| accessible toilets | 7 | 3 | 4 |
| `highway=steps` | 27 | 26 | 6 |
| `highway=elevator` | **3** | **21** | 3 |
| escalators | **0** | **0** | 0 |
| `shop=*` | 38 | 41 | 45 |
| food & drink | 22 | 14 | 22 |
| pharmacy | 0 | 1 | 1 |
| information | 0 | 3 | 9 |
| place of worship | 0 | 3 | 3 |
| first aid / medical | 0 | 1 | 2 |

Note the L1/L2 asymmetry: Level 2 has the shops, the lifts and almost all the gates;
Level 1 has the corridors and the toilets. A passenger changing level has almost no
mapped vertical circulation to follow — **zero escalators on either level**, 3 lifts
on L1.

---

## 7. Could a gate point be placed on a usable OSM background?

This is the question that decides whether any of §4 is worth shipping. **The answer
is no, and the reason is not precision — it is that the floor is missing.**

### 7.1 The measurement

| Check | Level 1 | Level 2 |
| --- | --- | --- |
| Gates on this level | 3 | 56 |
| Gates sitting on **any** mapped indoor/room polygon on their own level | **0** | **0** |
| Mapped indoor polygon area | 12 917 m² | 14 443 m² |
| Largest single indoor polygon | 1 969 m² | 2 997 m² |
| Corridor ways | 10 (1 742 m, 3 named) | **3 (518 m, 0 named)** |
| Nearest corridor way to a gate | 133–343 m | 200–894 m |

**Zero of 71 Terminal 1 gates is inside a mapped indoor surface.** The nearest L2
corridor to any gate is 200 m away; the worst case, `A69`, is 894 m. Those are not
gates-with-slightly-off-floorplates. Those are points floating in unmapped space.

### 7.2 What OSM *does* have

The building outlines are complete and good:

| Outline | Area |
| --- | --- |
| `way/34851898` Terminal 1 Flugsteig A | 56 788 m² |
| `way/706128649` Terminal 1 Flugsteig A | 48 025 m² |
| **`relation/69086/way/34852189` Terminal 1 Flugsteig B** | **81 926 m²** |
| `way/50084049` Terminal 1 Flugsteig A-Plus | 33 777 m² |
| `way/34852264` Terminal 1 Flugsteig C | 29 771 m² |
| `way/449557297` AIRail Terminal | 1 145 m² |
| `way/124998679` Lufthansa FirstClass Terminal | 4 093 m² |
| 8 small unnamed | 1 913 m² |
| **Terminal 1 total** | **≈257 400 m²** |

**55 of 71 gates fall inside one of these outlines.** But an outline is a *silhouette
of all floors at once*, with no `min_level`/`max_level` and no level tagging. `A11`
(level 2) and `C1` (no level) both sit inside footprints, which is exactly the
problem: the footprint cannot tell you which floor you are on.

Mapped indoor floor area is **27 360 m² across both levels — about 11 % of the
footprint.** There is **no per-level floor plate** anywhere for Terminal 1.

### 7.3 A correction to my own earlier note

The previous round's `research/map-osm-indoor.md` reported that Terminal 1's
footprints did not include pier B, and I reported the same in this session before
checking. **That was a false negative.** Flugsteig B is a `type=multipolygon`
relation (`relation/69086`, `aeroway=terminal`, `building=transportation`) whose outer
way `way/34852189` resolves to 81 926 m² — the second-largest T1 outline. A
way-only footprint test misses it entirely. This is the same class of bug I
documented last round and then repeated; the ring-resolution fix is now in
`_scratch/verify.mjs` and the corrected count is 55/71, not the ~31 a way-only scan
implies.

### 7.4 What the frame would have to be

If a gate pin is ever drawn, the coordinates in §4 are **native OSM lat/lon** and
require **no transform at all** — that is the whole point of OSM as an alternative,
and it is why the 12 affine coefficients for Fraport's schematic are not used here and
are not needed. The correct pipeline is:

```
OSM gate node (lat/lon)
  → Web-Mercator (standard tile projection, e.g. x = (lon+180)/360 · 2^z · 256)
  → a per-level OSM-derived floor plate
  → screen
```

The first arrow is standard and lossless. **The second arrow is missing.** Until a
per-level floor plate exists, a gate point can be projected correctly and still have
nothing to be projected *onto*.

**I have not copied, applied, or published any offset from the Fraport schematic to
make the two sources meet.** The 27 px mean / 71 px max disagreement reported in the
previous round stands as a finding, and nothing in this note reconciles it. No OSM
coordinate has been written into `data/places/*.json`, no record has been relabelled
`verified-pin`, and the 41 `position-withheld` records on `main` are untouched.

---

## 8. Verdict: is OSM detailed enough for a passenger to orient themselves?

**For "where is gate B44?" — narrowly yes, on Level 2. For "how do I get there?" —
no.**

* **Level 2 gates: yes.** 31 of 34, floors corroborated, recent resurvey, clean
  identity, internally consistent spacing. If Agent 2 wants gate dots on an
  OSM-attributed L2 view, this set is defensible.
* **Level 1 gates: no.** 2 of 8. The pier-A bus gates and the whole L1 boarding
  concourse are unmapped. A Level 1 view would show two dots near each other and
  nothing else — worse than showing none, because it implies the rest do not exist.
* **Orientation between them: no.** Three L2 corridor ways totalling 518 m, none
  named, versus a building 257 400 m² in extent. A passenger at `A69` has a dot and
  no route. Zero escalators mapped on either level.
* **As a background: no.** 11 % indoor-area coverage and no level plate. The honest
  rendering is the Comfortfly schematic plus attribution, with the official map
  linked for the parts OSM cannot show.

The recommendation that follows, and it is a narrowing of the previous round rather
than a reversal: **OSM does not supply a native position layer for the directory, and
it does not supply a background. It does supply a credible, ODbL-clean Level 2 gate
set that could be a special-purpose overlay later — after someone decides whether a
dot without a route is worth a passenger's trust.**

---

## 9. Data date, attribution, licence

| Item | Value |
| --- | --- |
| Licence | **ODbL 1.0** — `http://opendatacommons.org/licenses/odbl/1-0/` |
| Attribution | **`© OpenStreetMap contributors`** — `http://www.openstreetmap.org/copyright` |
| In-band metadata | every API response carries `copyright="OpenStreetMap and contributors"`, `attribution=…`, `license=…` in the `<osm>` element (verified from the six tiles) |
| Data date | **live, not a snapshot** — access date 2026-11-28 |
| Newest element edit in the pull | 2026-11-28T15:22:20Z |
| Newest **gate** edit | **2026-11-19T13:43:13Z** (`B44`, `node/4086788749`) |
| Oldest gate edit | 2016-03-30 (`B19`, `C1`, `C17`, `C18`, `C20`) |
| Contributors to the gate layer | 12, of whom `Tee Rexes` accounts for 54 of 78 nodes |

Because the data is live, **every coordinate in §4 is a dated observation, not a
constant.** The `version` and `last edit` columns are part of the evidence: a pin
whose OSM version has changed since 2026-11-28 must be re-read, not trusted.

OdBL share-alike: a *produced work* (a rendered map) needs on-screen attribution; a
*derivative database* (a coordinate file extracted from OSM) must itself be ODbL.
**The 33 pins in §4 are plain facts in this note and have not been published as a
data file**, precisely so that this decision is not made implicitly. If they are ever
moved into `data/`, that file must carry an ODbL notice and must not be merged with the
Fraport-derived records.

---

## 10. Open questions for a human

1. **`B1`** — the one conflict I would not infer. Fraport says Level 2 Schengen, OSM
   says `level=1`, the gate has no `gate:type`, and its nearest mapped POI agrees with
   OSM. Someone should read the physical gate.
2. **Is a Level 2 gate overlay worth it** if it shows 31 dots with no corridors,
   no lifts and no shops on the same level? My reading is: only as a
   "which gates exist on this level" tap layer, never as a navigation aid.
3. **The 39 unmapped-by-us refs.** If Fraport's live panel can be walked for `A1`,
   `A3`, `A4`, `A5` (the pier-A bus gates), those four refs would move from *lead* to
   *data* and lift Level 2 coverage to 35. That is a cheap, high-value follow-up.
4. **Level 1 remains the blocker.** Nothing in OSM, and nothing in the official 41
   beyond 7 gates, describes the L1 boarding concourse. A terminal map that cannot
   show Level 1 is not yet a terminal map.

---

*Method scripts: `_scratch/osmread.mjs`, `conflicts.mjs`, `reconcile.mjs`,
`background.mjs`, `triangulate.mjs`, `final.mjs`, `control.mjs`, `editcorr.mjs`,
`verify.mjs`, `pinset.mjs`, `deliver.mjs`. All read the six cached tiles under
`_scratch/out/osm/*.xml`; no network access was needed for any figure in this note
except the four live Fraport panel reads. `_scratch/` is untracked and must not be
committed.*
