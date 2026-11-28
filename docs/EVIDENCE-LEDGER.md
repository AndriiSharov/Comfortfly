# EVIDENCE LEDGER

Every passenger-facing factual claim in the prototype, the source that supports
it, and its verification status.

**All sources were opened and read on 2026-11-28.** That is the *date checked*. It
is not evidence that the content is current, so the publisher's own update date is
recorded separately. For Fraport pages the update date is the `lastmod` value in
`https://www.frankfurt-airport.com/en.sitemap.xml` - the only machine-readable
update date the publisher exposes. Where a publisher exposes no update date, the
field says `unknown` rather than borrowing the access date.

Status vocabulary:

| Status | Meaning |
| --- | --- |
| `verified` | A current page on the publisher's own site states this. |
| `uncertain` | The only source is archived, incomplete, or conflicts with a newer page. |
| `outdated` | The publisher has since updated the page, or the detail has been superseded. |
| `unavailable` | The airport cannot supply this reliably, so the prototype supplies nothing. |
| `simulated` | Invented demo data, labelled as such in the interface. |

---

## 1. Pharmacy - `pharmacy-locations` - `verified`

UI location: the "Pharmacy / medication" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| Terminal 1, Area Z, Level 3. Daily 06:30-21:30. +49 69 69525721. | Fraport, [Metropolitan Pharmacy - Area Z](https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy.html) | 2026-10-23 |
| Terminal 1, Area B, Level 2. Daily 07:00-19:30. +49 69 6958070. | Fraport, [Metropolitan Pharmacy - Area B](https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-1.html) | 2026-10-23 |
| The Squaire. Mon-Fri 07:00-20:30, Sat 09:00-18:00, Sun 07:00-20:30. +49 69 64357995. | Fraport, [Metropolitan Pharmacy - The Squaire](https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-2.html) | 2026-10-23 |
| **Next step fallback:** if no outlet is open, ask at the Service Point (Terminal 1, Area B, Level 2, daily 06:00-22:00), or call 112 in an emergency. | Fraport, [Service Point T1](https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html); European Commission, [112](https://digital-strategy.ec.europa.eu/en/policies/112) | 2026-10-23; unknown |

**Conditions and limits shown to the passenger:**

- Whether an outlet is before or after passport control is not stated on any of the
  three pages, so the card does not claim it. This is a deliberate omission - an
  earlier draft of this card did assert "Non-Schengen, past passport control" and
  "landside", and no source supported either, so both were removed.
- Hours are the published regular weekly hours. Public holidays are not confirmed
  separately.
- A pharmacy cannot determine fitness to fly.

**Why `verified`:** three current pages, each independently fetched and read, and
each hour figure and phone number transcribed from the page body.

**Correction history:** the next step previously read "ask the first-aid desk on
+49 69 690-44444 (24h)". No source states 24-hour availability for that number, and
the number itself comes from an archived page. The hours claim was removed; the
Service Point hours that replaced it are taken from the Service Point page and that
page is now listed as a source on the card.

**Residual risk:** opening hours change seasonally and the pages are not
status-aware. A page updated 2026-10-23 does not tell you whether the outlet is open
right now.

---

## 2. Accessibility assistance - `accessibility-assistance` - `verified`

UI location: the "Accessibility assistance" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| Request assistance through your airline or tour operator at least 48 hours before departure. | Fraport, [Special Needs](https://www.frankfurt-airport.com/en/travel-planning/special-needs.html) | 2026-08-24 |
| It is not possible to book assistance directly with the airport. | Same page | 2026-08-24 |
| FraCareServices provides assistance on departure, arrival and during transfers. | Fraport, [FraCareServices Assistance Service](https://www.frankfurt-airport.com/en/locations/r/rufsaeule-fuer-betreuung_55d48900345d2/fracareservices-betreuungsservice.html) | 2026-11-25 |
| FraCareServices location: Terminal 3, Area J, Level 3. Email fracares@fraport.de. | Same page | 2026-11-25 |
| Staffed Service Point: Terminal 1, Area B, Level 2, daily 06:00-22:00. | Fraport, [Service Point T1](https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html) | 2026-10-23 |
| Medical devices and aids travel free of charge with a doctor's letter; one piece of max. 23 kg, registered with the airline in writing, not counted in the free allowance. | Fraport, [Medical Devices](https://www.frankfurt-airport.com/en/travel-planning/special-needs/medical-devices.html) | 2026-03-02 |

**Conditions and limits shown to the passenger:**

- The 48-hour rule applies to assistance arranged through the airline. A same-day
  request is not guaranteed to be met.
- Free carriage of medical aids requires a doctor's letter, must be registered with
  the airline in writing, is limited to one piece of max. 23 kg and does not count
  towards the free baggage allowance.
- Fraport's archived overview page still lists Help Points in Terminal 2, but
  Terminal 2's airlines moved to Terminal 3, so that list is treated as outdated.

**Why `verified`:** two current pages state the booking rule explicitly, and the
address of FraCareServices is on a page updated four days before this check. The
free-carriage rule is stated on the Special Needs page and repeated independently on
the current Medical Devices page, so it has two current sources rather than one.

**Residual risk:** the card does not claim assistance is guaranteed for a same-day
request, because no source says it is.

---

## 3. Sunflower lanyard - `sunflower-lanyard` - `verified`

UI location: the "Hidden disability / Sunflower lanyard" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| FRA takes part in the Hidden Disabilities Sunflower programme from 1 January 2026. | Fraport, [Sunflower](https://www.frankfurt-airport.com/en/travel-planning/special-needs/sunflower.html) | 2026-06-11 |
| Lanyards are free and voluntary. | Same page | 2026-06-11 |
| Terminal 1 pick-up: Service Point (Departure B), FraCareServices Mobility Service. | Same page | 2026-06-11 |
| Terminal 3 pick-up: Service Point, FraCareServices Mobility Service. | Same page | 2026-06-11 |
| The Service Point itself is Terminal 1, Area B, Level 2, daily 06:00-22:00. | Fraport, [Service Point T1](https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html) | 2026-10-23 |

**Why `verified`:** a current Fraport page states the start date, the cost, and the
pick-up points.

**Correction history:** the Terminal 1 variant previously carried an `area: "Area B",
level: "Level 2"` location for the pick-up points as a set. The Sunflower page names
the desks without any area or level, and FraCareServices publishes no Terminal 1
location at all (its listed location is Terminal 3, Area J, Level 3). The area and
level are now stated only for the Service Point, which does publish them.

**Residual risk:** the page was last modified 2026-06-11, so it confirms the
programme was running as of that date. Whether lanyards are in stock at a given
pick-up point on the day is not published, and the card says so rather than
implying guaranteed availability.

---

## 4. Flight status - `flight-status` - `unavailable`

UI location: the "Flight status / gate / boarding" answer card, and the simulated
flight panel below it.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| Fraport publishes the official departures board with terminal, check-in, gate and status columns. | Fraport, [Departures](https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html) | 2026-10-06 |
| The board is rendered client-side and carries the note that all information is without guarantee. | Same page | 2026-10-06 |
| **The prototype shows no live status, gate or boarding time.** | - | - |

**Why `unavailable`:** the board's static HTML contains placeholder text and its
values are injected by JavaScript. There is no free, unauthenticated,
machine-readable feed. Rather than scrape a JS app or guess, the card states the
limitation and routes the passenger to the official board.

**What is simulated:** five fixtures in `data/fixtures/flights.simulated.json`.
Each payload carries `simulated: true`, a disclaimer beginning "SIMULATED DEMO
DATA", and the official board URL. The word "simulated" appears in the page header,
the panel heading, and the warning above the fixture selector.

**No claim in this section is presented as a real flight.**

---

## 5. Flight cancelled - `cancellation-next-steps` - `verified`

UI location: the "Flight cancelled - what to do" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| For a cancelled flight you may choose reimbursement, re-routing or a return flight, plus assistance at the airport. | European Commission, [Air passenger rights](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm) | `unknown` |
| Compensation applies only if the airline informed you less than 14 days before scheduled departure. | Same page | `unknown` |
| No compensation where the airline proves extraordinary circumstances it could not have avoided. | Same page | `unknown` |
| Compensation amounts differ by distance (EUR 250 / 400 / 600) and are not automatic. | Same page | `unknown` |
| Assistance is limited to waiting for re-routing or a return flight, and an airline may in exceptional cases limit or decline it. | Same page | `unknown` |
| German enforcement and complaint routes. | Luftfahrt-Bundesamt, [Fluggastrechte](https://www.lba.de/DE/Fluggastrechte/Fluggastrechte_node.html) | `unknown` |

**Wording discipline:** the card says *"Whether you are also owed fixed compensation
depends on conditions below - this prototype cannot decide that for you."* It never
states that the passenger *will* receive money, and it carries an explicit "not
legal advice, does not assess eligibility" condition.

**Why `verified` despite an unknown update date:** the rule text is stated on the
European Commission's own page and was read directly. The absence of a revision date
is disclosed to the passenger in the citation line ("Publisher update date not
stated") rather than papered over.

**Residual risk:** EU air passenger rights were under revision during 2025-2026. The
card describes the rules *as published on the checked date* and tells the passenger
to re-read the page before making a claim.

---

## 6. Delay rights - `delay-rights` - `verified`

UI location: the "Delay - care and compensation" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| Care thresholds: 2 h for flights up to 1 500 km; 3 h for intra-EU flights over 1 500 km and other flights 1 500-3 000 km; 4 h for all other flights. | European Commission, [Air passenger rights](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm) | `unknown` |
| Care means refreshments, food, accommodation if rebooked to the next day, transport to and from the accommodation, and two calls/telex/fax/emails. | Same page | `unknown` |
| Arriving 3 hours or more late can give a right to compensation, unless extraordinary circumstances. | Same page | `unknown` |

**Open discrepancy, disclosed in the card rather than silently resolved:** the care
thresholds use a 1 500 / 3 000 km split, while the compensation band uses
1 500 / 3 500 km. The card notes this so the passenger is not misled by a
simplified summary.

**Why `verified`:** each threshold was transcribed from the Commission page.

---

## 7. Train instead of flying - `train-alternative` - `verified`

UI location: the "Train instead of flying" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| Deutsche Bahn Service Point: Terminal 1, Area B, Level 0. | Fraport, [Deutsche Bahn Service Point](https://www.frankfurt-airport.com/en/locations/d/deutsche-bahn-service-point/deutsche-bahn-service-point.html) | 2026-11-25 |
| Mon-Fri 06:00-20:30, Sat 07:00-14:30. | Same page | 2026-11-25 |
| Sells tickets and reservations, gives timetable and fare information. | Same page | 2026-11-25 |
| Long-distance rail station access and SkyLine transfer. | Fraport, [Terminal 3](https://www.frankfurt-airport.com/en/flights-and-transfer/terminal-3.html) | 2026-10-21 |

**Conditions and limits shown to the passenger:** the source lists no Sunday hours,
so the card says the Sunday hours are unknown rather than assuming the office is
closed.

---

## 8. Terminal 3 move - `terminal-3-move` - `verified`

UI location: the "Which terminal / Terminal 3 move" answer card.

| Claim as shown | Source | Update date |
| --- | --- | --- |
| All airlines that operated from Terminal 2 are now in Terminal 3. | Fraport, [Terminal 3](https://www.frankfurt-airport.com/en/flights-and-transfer/terminal-3.html) | 2026-10-21 |
| Terminal 3 uses gates G, H and J. | Same page | 2026-10-21 |
| Free SkyLine runs 04:00-23:00 every 2-3 minutes; a shuttle bus runs outside those hours. | Same page | 2026-10-21 |

**Why `verified`:** a current Fraport page states each of these directly.

---

## 9. Lost boarding pass - `lost-boarding-pass` - `uncertain`

UI location: the "Lost boarding pass" answer card.

| Claim as shown | Source | Update date | Status |
| --- | --- | --- | --- |
| A replacement boarding pass can be obtained from the airline desk. | Fraport, [Most Important Information at a Glance](https://www.frankfurt-airport.com/en/archiv/most-important-information-at-a-glance.html) | 2025-07-14 | `uncertain` |

**Why `uncertain`:** the page sits under the site's `/archiv/` path, was last
modified 2025-07-14, and still describes Terminal 2 services that have since moved.
The detail is plausible and is the only source FRA publishes, but its freshness
cannot be trusted, and the passenger is told so.

**Open item for Agent 2:** find a current replacement page, or confirm there is
none and consider dropping this card.

---

## 10. First aid - `first-aid` - `uncertain`

UI location: the "First aid / medical emergency" answer card.

| Claim as shown | Source | Update date | Status |
| --- | --- | --- | --- |
| 112 is the European emergency number, free of charge, connecting ambulance, fire and police. | European Commission, [112](https://digital-strategy.ec.europa.eu/en/policies/112) | `unknown` | `verified` |
| Airport first aid: +49 69 690-44444. | Fraport, [archived overview page](https://www.frankfurt-airport.com/en/archiv/most-important-information-at-a-glance.html) | 2025-07-14 | `uncertain` |
| Airport clinic: +49 69 690-66767. | Same archived page | 2025-07-14 | `uncertain` |
| Pharmacy outlets as a minor-problem option. | Fraport, [Pharmacy - Area B](https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-1.html) | 2026-10-23 | `verified` |

**Why `uncertain`:** the two airport numbers exist only on an archived page. They
are shown because they are the only numbers FRA publishes, and they are explicitly
flagged as needing confirmation. The card tells the passenger **not to delay an
emergency call to verify them**.

**Correction made during testing:** an earlier draft of this card claimed 112 was
"on a current, general-purpose source" while citing no source for it. That was an
unsourced assertion presented as verified. It was corrected by fetching the
European Commission's 112 page, adding it to the source inventory, and rewording the
card.

**Open item for Agent 2:** find a current source for the two airport numbers, or
confirm they are dead and remove them.

---

## 11. Wi-Fi - `wifi` - `uncertain`

UI location: the "Wi-Fi" answer card.

| Claim as shown | Source | Update date | Status |
| --- | --- | --- | --- |
| Wi-Fi details as described. | Fraport, [archived overview page](https://www.frankfurt-airport.com/en/archiv/most-important-information-at-a-glance.html) | 2025-07-14 | `uncertain` |

**Why `uncertain`:** same archived page, same reasoning as section 9.

---

## 12. Declined topics - by design, no claim is made

These are not answers. They are refusals with a stated reason, shown in the
"Deliberately not answered" column.

| Topic | Why it is declined |
| --- | --- |
| Visa / entry requirements | Depends on nationality, residence and destination; decided by border authorities. |
| Medical advice | Symptoms, dosage and fitness to fly are outside this prototype's competence. |
| Baggage compensation amounts | Liability limits were not verified for this prototype, so no amount is stated. |
| Security queue wait time | Fraport publishes no machine-readable wait time. |

Unmatched questions fall through to a "no verified answer" decline that names a
staffed Service Point as the next step.

---

## 13. Source inventory cross-check

`data/sources.json` holds 16 sources. An automated test in `tests/content.test.js`
enforces, on every run:

- every card's `sources[]` id exists in the inventory;
- the `url` and `sourceUpdated` in a card match the inventory entry;
- every URL is `https` and on an authoritative host;
- no `sourceUpdated` equals `dateChecked` (that would be faking freshness);
- a missing update date is declared `unknown` rather than left ambiguous.

Last audit: **all 11 cards resolve to inventory entries, no missing ids, no drift.**
All 16 cited URLs were re-requested on 2026-11-28 and returned HTTP 200.

## 14. Independent review

Agent 2 audited this ledger independently against the live pages and confirmed all
21 claims, including all 12 Fraport `lastmod` dates via the publisher's own
`en.sitemap.xml`. Its findings F-001 (an unsourced "(24h)" in the pharmacy next
step) and F-002 (an unpublished Area/Level on the Sunflower Terminal 1 row) were
both correct and are both fixed above. Finding F-005 led to the Medical Devices page
being added as a second current source for the accessibility card.

Findings F-003 and F-004 were reviewed and accepted as-is:

- **F-003** - the European Commission's own page states 1,500-3,000 km in its
  delay-care list but 1,500-3,500 km in its compensation tables. The card already
  discloses this and tells the passenger to treat borderline distances as uncertain,
  which is the correct handling. EUR-Lex blocks automated retrieval, so the
  underlying regulation text could not be checked from this environment and is not
  cited.
- **F-004** - the reduced-mobility parking page is verified but no intent consumes
  it. It stays in the inventory as unused, documented material rather than being
  silently dropped.
