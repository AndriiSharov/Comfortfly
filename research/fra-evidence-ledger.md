# FRA Evidence Ledger — claim-by-claim verification (Agent 2)

- Airport: Frankfurt Airport (FRA), operator Fraport AG.
- Branch: `codex/research`. This file is a research deliverable; answer cards in `data/answers/` are Agent 1's and were read, not edited.
- All pages listed were opened and read by Agent 2 on **2026-11-28** (dateChecked).
- `sourceUpdated` is taken only from the publisher's own metadata: Fraport's English sitemap (`https://www.frankfurt-airport.com/en.sitemap.xml`), which was downloaded and compared field-by-field against `data/sources.json` on 2026-11-28 — **all 12 Fraport lastmod dates match the inventory exactly**. Where a publisher exposes no update date, `sourceUpdated` is null and the basis is "unknown". The access date is never treated as proof of currency.
- Quoted strings below are verbatim from the cached page text captured on the check date.

## Result summary

| Source | Publisher | Claims checked | Status |
| --- | --- | --- | --- |
| fra-t3 | Fraport AG | 4 | verified |
| fra-pharmacy-z | Fraport AG | 3 | verified |
| fra-pharmacy-b | Fraport AG | 3 | verified |
| fra-pharmacy-squaire | Fraport AG | 3 | verified |
| fra-special-needs | Fraport AG | 3 | verified (corroborated by fra-med-devices, see C-med-1) |
| fra-fracare | Fraport AG | 4 | verified |
| fra-sunflower | Fraport AG | 4 + 1 gap | verified; T1 pick-up-point locations unpublished (see F-002) |
| fra-service-point | Fraport AG | 3 | verified |
| fra-db-travel-center | Fraport AG | 3 | verified; Sunday hours unknown-by-design |
| fra-reduced-mobility-parking | Fraport AG | 3 | verified; no intent wired to it (see F-004) |
| fra-departures | Fraport AG | 2 | verified (board unreadable by design; disclaimer present) |
| fra-archive-glance | Fraport AG | 3 | page outdated (T2 references, /archiv/ path); its 3 claims remain uncertain (see F-001) |
| eu-passenger-rights | European Commission | 8 | verified; on-page 3,000/3,500 km inconsistency confirmed (see F-003) |
| lba-passenger-rights | Luftfahrt-Bundesamt | 1 | verified (hub page; routes exist) |
| ec-112 | European Commission | 1 | verified |

**Answer-card verdicts:** 7 verified, 3 uncertain (first-aid, wifi, lost-boarding-pass — by design, archived source), 1 unavailable (flight-status — by design). Two card-level findings require Agent 1 action: F-001, F-002.

Note on counts: the table counts verification-level claims (48 checked items). The JSON `claims` arrays in `data/sources.json` total 47 because one inventory claim (fra-t3 SkyLine + shuttle) is verified as two separate page statements.

---

## Source-by-source claim verification

### fra-t3 — Terminal 3 (Fraport AG)
URL: https://www.frankfurt-airport.com/en/flights-and-transfer/terminal-3.html — dateChecked 2026-11-28, sourceUpdated 2026-10-21 (sitemap-lastmod).

- **C-t3-1** "All airlines operating from Terminal 2 are now located in Terminal 3" — **verified.** Page states verbatim: "All airlines operating from Terminal 2 are now located in Terminal 3."
- **C-t3-2** "Terminal 3 uses gates G, H and J" — **verified.** Page lists "gates G, H, and J".
- **C-t3-3** Free SkyLine 04:00–23:00 every 2–3 min — **verified.** "The free SkyLine provides a quick and convenient connection to Terminal 3. It operates from 4:00 a.m. to 11:00 p.m., with services running every 2 to 3 minutes."
- **C-t3-4** Shuttle bus outside SkyLine hours — **verified.** "Outside these hours, a shuttle bus service is available."

Used by: terminal-3-move.json (verified), train-alternative.json (stations context).

### fra-pharmacy-z — Metropolitan Pharmacy T1 Area Z L3 (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy.html — dateChecked 2026-11-28, sourceUpdated 2026-10-23.

- **C-phz-1** Location T1 Area Z Level 3 — **verified** (page location block).
- **C-phz-2** Mon.–Sun. 06:30–21:30 — **verified.** "Mon.-Sun., 06:30-21:30".
- **C-phz-3** Phone +49 69 69525721 — **verified** (page contact block).

### fra-pharmacy-b — Metropolitan Pharmacy T1 Area B L2 (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-1.html — dateChecked 2026-11-28, sourceUpdated 2026-10-23.

- **C-phb-1** Location T1 Area B Level 2 — **verified.**
- **C-phb-2** Mon.–Sun. 07:00–19:30 — **verified.** "Mon.-Sun., 07:00-19:30".
- **C-phb-3** Phone +49 69 6958070 — **verified.**

### fra-pharmacy-squaire — Metropolitan Pharmacy The Squaire (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/m/metropolitan-pharmacy-apotheke/metropolitan-pharmacy-apotheke-2.html — dateChecked 2026-11-28, sourceUpdated 2026-10-23.

- **C-phs-1** Location: The Squaire, long-distance rail station building — **verified.**
- **C-phs-2** Mon.–Fri. 07:00–20:30, Sat. 09:00–18:00, Sun. 07:00–20:30 — **verified.** "Mon.-Fri., 07:00-20:30 Sat. 09:00-18:00 Sun. 07:00-20:30".
- **C-phs-3** Phone +49 69 64357995 — **verified.**

Used by: pharmacy-locations.json (verified, but see finding F-001 on its nextStep).

### fra-special-needs — Special Needs (Fraport AG)
URL: https://www.frankfurt-airport.com/en/travel-planning/special-needs.html — dateChecked 2026-11-28, sourceUpdated 2026-08-24.

- **C-sn-1** "Contact your airline or tour operator at least 48 hours prior to departure to request assistance for passengers with reduced mobility." — **verified**, verbatim.
- **C-sn-2** "It is not possible to book directly [with the airport]." — **verified**, verbatim.
- **C-sn-3** Medical aids/medication free of charge with doctor's certificate or prescription — **verified**: "free of charge with a doctor's certificate or prescription." Independently corroborated by the separate, current Medical Devices page (see C-med-1).

### fra-med-devices — Medical Devices (Fraport AG) — corroboration source, not in inventory
URL: https://www.frankfurt-airport.com/en/travel-planning/special-needs/medical-devices.html — dateChecked 2026-11-28, sourceUpdated 2026-03-02 (sitemap-lastmod).

- **C-med-1** "Medical devices and aids are transported free of charge if you present a letter from a physician confirming that you require them." Also: special medical baggage (ventilators, inhalers, walking aids, CPAP, dialysis machines, etc.) free with a medical certificate; one piece per passenger, max 23 kg, not counted in free allowance; must be registered with the airline in writing. — **verified.** Status: available as an additional current source; not referenced by any card today. Agent 1 may add it if the accessibility answer is extended.

### fra-fracare — FraCareServices (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/r/rufsaeule-fuer-betreuung_55d48900345d2/fracareservices-betreuungsservice.html — dateChecked 2026-11-28, sourceUpdated 2026-11-25.

- **C-fc-1** "Assistance for passengers with reduced mobility or disabilities on arrival, departure and during transfers at Frankfurt Airport." — **verified**, verbatim.
- **C-fc-2** Registration at least 48 hours before departure via airline or travel agent — **verified**: "48 hours before departure via the airline or travel agent."
- **C-fc-3** Listed location "Terminal 3, Area J, Level 3" — **verified** (location block).
- **C-fc-4** Email fracares@fraport.de — **verified** (contact block).

Note: the FraCare page lists **only** the Terminal 3 location. It does not give a Terminal 1 location for "FraCareServices Mobility Service" — relevant to F-002.

### fra-sunflower — Sunflower Program (Fraport AG)
URL: https://www.frankfurt-airport.com/en/travel-planning/special-needs/sunflower.html — dateChecked 2026-11-28, sourceUpdated 2026-06-11.

- **C-sf-1** Participation "starting January 1, 2026" — **verified**, verbatim. The date is in the past relative to the check date, so the programme can be described as running; cards already word it that way.
- **C-sf-2** "you can voluntarily pick up a free Sunflower Lanyard at the airport" — **verified**, verbatim.
- **C-sf-3** Green lanyard signals a non-visible disability/need for time or assistance — **verified**: "The Sunflower attached to a green lanyard discreetly signals… you may need a bit more time or assistance while traveling."
- **C-sf-4** Pick-up points — **verified as a list of names only:** "Terminal 1: Service Point (Departure B) / FraCareServices Mobility Service; Terminal 3: Service Point / FraCareServices Mobility Service". The page gives **no terminal/area/level for any pick-up point** — see F-002.
- **C-sf-5** Lanyard "does not provide any legal or financial benefits" — **verified** (page FAQ). Matches the cards' "not a booking, no entitlement" conditions.

### fra-service-point — Service Point T1 B L2 (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html — dateChecked 2026-11-28, sourceUpdated 2026-10-23.

- **C-sp-1** Location T1 Area B Level 2 — **verified.**
- **C-sp-2** Mon.–Sun. 06:00–22:00 — **verified:** "Mon.-Sun., 06:00-22:00".
- **C-sp-3** Multilingual staff give on-site advice — **verified:** "multilingual service staff will be happy to help you at Frankfurt Airport."

### fra-db-travel-center — DB Travel Center T1 B L0 (Fraport AG)
URL: https://www.frankfurt-airport.com/en/locations/d/deutsche-bahn-service-point/deutsche-bahn-service-point.html — dateChecked 2026-11-28, sourceUpdated 2026-11-25.

- **C-db-1** Location T1 Area B Level 0 — **verified.**
- **C-db-2** Mon.–Fri. 06:00–20:30, Sat. 07:00–14:30 — **verified:** "Mon.-Fri., 06:00-20:30 Sat. 07:00-14:30". **No Sunday hours are published** — train-alternative.json correctly treats Sunday as unknown rather than closed.
- **C-db-3** Sells tickets and reservations; other operators must be contacted directly — **verified:** "Tickets and reservations up to shortly before departure…" and "contact them directly."

### fra-reduced-mobility-parking — Reduced Mobility Parking (Fraport AG)
URL: https://www.frankfurt-airport.com/en/transport-and-parking/parking-offers/reduced-mobility-parking.html — dateChecked 2026-11-28, sourceUpdated 2026-09-17.

- **C-prm-1** Extra-wide spaces: "Terminal 1: Entrance P4 'Business Parking', level 2, parking row 225; Terminal 3: Entrance P11, level 1, area C" — **verified**, verbatim.
- **C-prm-2** Spaces chargeable; require parking permit "G" (exceptionally reduced mobility in road traffic) or "aG" (exceptional walking disability) — **verified**, verbatim.
- **C-prm-3** G/aG holders park free twice a day up to 3 hours in T1 drop-off area P31 by registering via the call button at the entry gate — **verified**, verbatim: "if you have a parking permit marked 'G' or 'aG,' you can park for free twice a day for up to 3 hours in the terminal drop-off area at Terminal 1 (P31) by registering via the call button at the entry gate."

Status: **verified, unused** — no intent references parking today (see F-004). Kept in inventory as ready material for a future scope decision by Agent 1.

### fra-departures — Departures board (Fraport AG)
URL: https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html — dateChecked 2026-11-28, sourceUpdated 2026-10-06.

- **C-dep-1** Official departures board with terminal, check-in, gate and status columns — **verified** (page structure and navigation).
- **C-dep-2** Board is rendered client-side; page carries "All information without guarantee" — **verified.** The raw HTML contains "Lorem ipsum" placeholder content and the disclaimer "*All information without guarantee."; live values load via JavaScript and were not read, so no live value is reproduced anywhere in the prototype. flight-status.json's "unavailable" status is correct by design.

### fra-archive-glance — archived overview page (Fraport AG)
URL: https://www.frankfurt-airport.com/en/archiv/most-important-information-at-a-glance.html — dateChecked 2026-11-28, sourceUpdated 2025-07-14.

**Page status: outdated.** Evidence: it lives under `/archiv/`, was last modified 2025-07-14 (before the T2→T3 airline move), and still refers to current-time T2 services: "the Metropolitan Pharmacy, which has outlets in the B departures hall of Terminal 1 and on level 3 of Terminal 2" — contradicting the three current pharmacy pages, which list no T2 outlet.

- **C-arc-1** "For medical first aid, call +49 (0)69 690-44444. The number of the airport clinic is +49 (0)69 690-66767." — claim **exists verbatim** but status **uncertain** (archived page; no current Fraport page repeats either number; nothing found that contradicts them either). No current-page upgrade was found during this build.
- **C-arc-2** "Free Wi-Fi is available to everyone at Frankfurt Airport. You can use it as often and as long as you want, any time of the day or night." + internet terminals "(one hour costs 4.95 euros)" — claim **exists verbatim** but status **uncertain** for the same reason. Network name and captive-portal steps are not stated anywhere.
- **C-arc-3** Lost boarding pass: airlines provide a replacement; before security go to the airline check-in counter, after security ask gate staff — claim **exists verbatim** but status **uncertain** (archived; process is airline-controlled; no current page located).
- **C-arc-4** Help Points with call buttons in the terminals — exists on the archived page with **Terminal 2 references**; accessibility-assistance.json already flags that list as outdated and routes passengers to the current Special Needs page. Treated as outdated where it conflicts.

Used by: first-aid.json, wifi.json, lost-boarding-pass.json — all correctly marked `uncertain` with "needs confirmation" wording. **None of these three cards should be upgraded to verified on this evidence.**

### eu-passenger-rights — Air passenger rights (European Commission, Your Europe)
URL: https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm — dateChecked 2026-11-28, sourceUpdated null (page exposes no revision date; basis "unknown").

- **C-eu-1** Cancellation choice: reimbursement, re-routing or return + assistance at the airport — **verified:** "If your flight is cancelled you have the right to choose between reimbursement, re-routing or return. You are also entitled to assistance at the airport."
- **C-eu-2** Compensation if informed < 14 days before scheduled departure — **verified:** "If you were informed of the cancellation less than 14 days prior to the scheduled departure date, you have a right to compensation." The 2-week/7-day re-routing windows on the same page match the card's conditional framing.
- **C-eu-3** No compensation where the carrier proves extraordinary circumstances — **verified:** "compensation is not due if the carrier can prove that the cancellation is caused by extraordinary circumstances which could not have been avoided even if all reasonable measures had been taken."
- **C-eu-4** Denied-boarding/cancellation compensation bands EUR 250 / 400 / 600 with **3,500 km** middle band — **verified:** "Compensation - denied boarding Amount in EUR Distance 250 1 500 km or less 400 More than 1 500 km within the EU and all other flights between 1 500 and 3 500 km 600 More than 3 500 km" (same 3,500 km wording in the cancellation table).
- **C-eu-5** Delay compensation from 3 h at final destination unless extraordinary circumstances — **verified:** "If you arrived at your final destination with a delay of 3 hours or more, you are entitled to compensation, unless the delay was due to extraordinary circumstances."
- **C-eu-6** Assistance content: meals/refreshments, hotel if rebooked to next day, transport, two calls/emails/faxes — **verified** in all three assistance sections ("2 telephone calls, telex, fax messages or emails").
- **C-eu-7** Care thresholds at departure delay — **verified as written, with an internal inconsistency:** "a delay of two hours or more for flights of 1,500km or less / a delay of three hours or more for intra-EU flights of more than 1,500km and for all other flights between 1,500 and **3,000km** / a delay of four hours or more for all other flights." This is the only place on the page where **3,000 km** appears; every other distance table on the same page uses **3,500 km**. See F-003.
- **C-eu-8** Scope: applies to flights within the EU (any airline), flights departing the EU to a non-EU country (any airline), and flights arriving in the EU from outside operated by an EU airline — **verified**, verbatim in the page intro. cancellation-next-steps.json's scope condition matches exactly.
- Supporting details also verified: written notice of rights after cancellation/denied boarding/delays over 2 h at departure; 5-hour delay gives reimbursement + return; assistance is owed only while waiting for re-routing/return and may be limited or declined in exceptional cases.

### lba-passenger-rights — Luftfahrt-Bundesamt (German Federal Aviation Office)
URL: https://www.lba.de/DE/Fluggastrechte/Fluggastrechte_node.html — dateChecked 2026-11-28, sourceUpdated null (German-language site exposes no revision date).

- **C-lba-1** The LBA publishes the German enforcement routes, including "Schlichtung" (arbitration) and "Beschwerdeverfahren" (complaints procedure) sub-pages — **verified** (navigation and section list on the hub page).

### ec-112 — 112 emergency number (European Commission, Digital Strategy)
URL: https://digital-strategy.ec.europa.eu/en/policies/112 — dateChecked 2026-11-28, sourceUpdated null.

- **C-112-1** "112 is the European emergency phone number, available everywhere in the EU, free of charge" and connects "an ambulance, the fire brigade or the police" — **verified**, verbatim. Page is EU-wide, not airport-specific — first-aid.json words it accordingly.

---

## Findings for Agent 1 (card-level)

**F-001 — pharmacy-locations.json `nextStep` claims "(24h)" without support.**
The card says: "call the airport first-aid line on +49 69 690-44444 (24h)". No source states that number is staffed 24 hours: the archived page says only "For medical first aid, call +49 (0)69 690-44444", and its generic "24-hour services" line does not tie to this number. The number itself also rests solely on the archived page (see C-arc-1). **Suggested fix:** drop "(24h)"; keep the number only with the archived-source caveat already used in first-aid.json, or route to the Service Point / 112 instead.

**F-002 — sunflower-lanyard.json T1 variant states an unpublished location.**
The card's T1 variant carries `location: { "area": "Area B", "level": "Level 2" }`, which is true of the **Service Point** (C-sp-1) but is not stated by the Sunflower page for either T1 pick-up point, and "FraCareServices Mobility Service" has no published T1 location at all (the FraCare page lists only Terminal 3, Area J, Level 3). **Suggested fix:** either drop the T1 `location` object (keep the two names, as the source does), or label it "location confirmed only for the Service Point".

**F-003 — EC page's own 3,000/3,500 km inconsistency (keep the card's condition).**
Confirmed on the live page: the delay-care threshold list uses 1,500/**3,000** km while all compensation tables use 1,500/**3,500** km. The underlying Regulation 261/2004 Article 9 uses 1,500–3,500 km, but EUR-Lex blocks automated retrieval (HTTP 202 anti-bot), so I could not complete an independent regulation-text check from this session. delay-rights.json already discloses the inconsistency and tells passengers to treat borderline distances as uncertain — **this is the correct handling; keep it.** Optional hardening for Agent 1: cite the regulation text (EUR-Lex CELEX 32004R0261) once it has been checked in a browser.

**F-004 — PRM parking source verified but unused.**
fra-reduced-mobility-parking passes verification (C-prm-1..3) but no intent consumes it. No action needed now; noted as ready material if Agent 1 extends scope.

**F-005 — corroboration source available.**
fra-med-devices (2026-03-02) independently confirms the free-medical-aids rule (C-med-1). If Agent 1 wants a second current source behind accessibility-assistance.json, it can be added to the inventory and cited; no card change is required today.

## Not verified / remaining gaps

- **EUR-Lex regulation text** (CELEX 32004R0261) — automated access blocked; recommend a one-time browser check if the team wants the regulation cited directly.
- **Live flight data** — none is used, by design; the departures board is client-side and carries an "without guarantee" disclaimer. Any demo flight data must stay labelled simulated (already the case).
- **First-aid / clinic numbers, Wi-Fi terms, lost-boarding-pass process** — no current maintained Fraport page was found that repeats them; the three cards stay `uncertain` with confirm-on-the-day wording. This is the honest ceiling of what the sources support.
- **Sunday opening of the DB Travel Center** — genuinely unpublished; card already says unknown.
- **Bank-holiday deviations** for pharmacy/Service Point/DB hours — not published on the location pages; cards already condition on "regular weekly hours".

## Verification checks performed (log)

1. Downloaded `en.sitemap.xml` (1,159 URLs); compared all 12 Fraport `lastmod` values with `data/sources.json` — exact match, no stale dates in the inventory.
2. Fetched every cited Fraport page (HTTP 200) plus the EC rights page, LBA hub, EC 112 page, bahn.de info page, and both verification-route URLs (airport map, airlines A-Z) on 2026-11-28; extracted text and matched each claim's wording.
3. Checked every answer card (11) against its cited sources; checked intents list (11 supported, 4 declined) against card coverage.
4. Checked test contracts in `tests/content.test.js` relevant to my files (allowed hosts, `sourceUpdated` discipline, date-checked equality); confirmed `data/sources.json` needs **no edits** — all its claims are supported as written.
5. Hunted for current replacements for the archived overview page content (FAQ hub, medical-devices, special-needs) — none carries first-aid numbers, Wi-Fi terms, or boarding-pass guidance.
