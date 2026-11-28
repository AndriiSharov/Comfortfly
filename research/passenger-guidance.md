# FRA Passenger Guidance — verified wording proposals (Agent 2)

Companion to `fra-evidence-ledger.md` (claim IDs C-… and findings F-… refer to that file).
Checked 2026-11-28 against the sources listed in `data/sources.json` (all verified as dated there).
Answer cards in `data/answers/` are Agent 1's files; this document only proposes wording.

Convention used below:
- **Verified fact** — supported verbatim or near-verbatim by a cited primary source.
- **Condition / uncertainty** — must travel with the fact wherever it is shown.
- **Example / simulation** — never presented as fact.

The two changes recommended to existing cards are marked **[CHANGE F-001]** and **[CHANGE F-002]**; everything else confirms the current card wording.

---

## 1. Pharmacy (pharmacy-locations)

- **Direct answer (verified):** There are three Metropolitan Pharmacy outlets at Frankfurt Airport — Terminal 1 Area Z Level 3 (daily 06:30–21:30), Terminal 1 Area B Level 2 (daily 07:00–19:30), and The Squaire at the long-distance rail station (Mon–Fri 07:00–20:30, Sat 09:00–18:00, Sun 07:00–20:30). (C-phz-*, C-phb-*, C-phs-*)
- **Next step:** Compare the current time with the listed hours and go to the outlet that is open; phone numbers are on the card if you want to confirm stock.
- **Conditions:** Hours are regular weekly hours as published on 2026-10-23; public-holiday deviations are not published. Whether an outlet is before or after passport control is not stated — check the official airport map. A pharmacy cannot advise on fitness to fly.
- **[CHANGE F-001]** The fallback sentence must not say the first-aid number is "(24h)" — no source supports that, and the number itself comes from an archived page. **Proposed replacement:** "If none of them is open, ask at the nearest Service Point (Terminal 1, Area B, Level 2, daily 06:00–22:00), or call 112 in an emergency."
- **Fallback if unconfirmable:** If the app cannot show current hours, say "Opening hours were verified on 2026-11-28; check the airport's location page for today."

## 2. Terminal 2 → Terminal 3 move (terminal-3-move)

- **Direct answer (verified):** Terminal 2 no longer handles flights. All airlines that operated from Terminal 2 are now in Terminal 3 (gates G, H and J). The free SkyLine connects the terminals 04:00–23:00 every 2–3 minutes; a shuttle bus runs outside those hours. (C-t3-1..4)
- **Next step:** Confirm your airline's terminal in the airline app or on your booking before travelling, then use the SkyLine or the shuttle bus.
- **Conditions:** The prototype does not map individual airlines to terminals; the Airlines A-Z page is the per-airline confirmation route. SkyLine hours are from the Terminal 3 page (2026-10-21).
- **Fallback:** If the terminal cannot be confirmed, say "Terminal information verified 2026-11-28; confirm your airline in the Airlines A-Z list."

## 3. Flight status, gate, boarding (flight-status)

- **Direct answer (by design):** This prototype cannot show live flight status, gate or boarding times, and deliberately does not guess. The official Fraport departures board shows terminal, check-in, gate and status.
- **Next step:** Use the official board, your airline's app, and the gate screens. A blank gate means "not yet assigned", not "cancelled".
- **Conditions:** The board is client-side and carries "All information without guarantee" (C-dep-2). Boarding usually closes before the published departure time; your boarding pass states your boarding time.
- **Simulation rule:** Any demo flight data must be labelled simulated. No live value is ever reproduced.

## 4. Cancellation — first steps (cancellation-next-steps)

- **Direct answer (verified):** Go to your airline first, before leaving the airport. For a cancelled flight departing the EU, EU rules give you a choice between reimbursement, re-routing or a return flight, plus assistance at the airport. Fixed compensation is possible only in specific situations. (C-eu-1..4, C-eu-8)
- **Next step:** Ask the airline in writing for the reimbursement/re-routing choice and for assistance; if rebooked to the next day, ask for hotel accommodation and transport; keep all receipts, boarding passes and the written notice; if the airline refuses, use the Luftfahrt-Bundesamt complaint/arbitration routes.
- **Conditions (all verified):** EU scope = flights departing an EU airport (any airline) and flights arriving in the EU from outside on an EU airline. Compensation only if informed less than 14 days before scheduled departure; not due where the airline proves extraordinary circumstances; amounts are EUR 250/400/600 by distance band and are assessed by the airline. Assistance applies while waiting for re-routing or a return flight and can be limited in exceptional cases.
- **Wording rule:** Never promise compensation. Always conditional ("you may be entitled… if…"). Not legal advice; the prototype does not assess eligibility.

## 5. Delay — care and compensation (delay-rights)

- **Direct answer (verified, with disclosed ambiguity):** Care starts at fixed waiting thresholds by flight distance (2 h / 3 h / 4 h); compensation is separate and depends on arriving at your final destination 3 hours or more late. (C-eu-5..7)
- **Next step:** Make yourself known to your airline now, keep receipts for anything you pay for, and check which threshold applies to your route.
- **Conditions:** Care = meals/refreshments in proportion to the wait, two calls/emails/faxes; hotel plus transport if the new departure is at least the next day; assistance applies only while waiting and may be limited in exceptional cases. Compensation is not due where the airline proves extraordinary circumstances.
- **F-003 ruling (keep as is):** The European Commission page itself states 1,500–3,000 km in its delay-care list but 1,500–3,500 km in its compensation tables. delay-rights.json already discloses this and says to treat borderline distances as uncertain — that is correct and must stay. If the team later checks EUR-Lex Regulation 261/2004 in a browser, the regulation's 1,500–3,500 km band can be cited as the underlying rule.

## 6. Reduced-mobility assistance (accessibility-assistance)

- **Direct answer (verified):** Assistance is free, but you cannot book it with the airport directly — request it through your airline or tour operator at least 48 hours before departure. On the day, FraCareServices provides assistance on departure, arrival and transfers (listed location: Terminal 3, Area J, Level 3; fracares@fraport.de). (C-sn-1, C-sn-2, C-fc-1..4)
- **Next step:** Register with your airline or travel agent now; on the day go to your airline's check-in counter or a Help Point, or the Service Point (T1, Area B, Level 2, daily 06:00–22:00) to be connected.
- **Conditions:** The 48-hour rule applies to the airline route; a same-day request is not guaranteed. Fraport's archived overview still lists Help Points in Terminal 2 — treat that as outdated since Terminal 2's airlines moved to Terminal 3.
- **Optional strengthening (F-005):** The current Medical Devices page (2026-03-02) independently confirms that medical aids/medication travel free with a doctor's certificate (C-med-1) and can be added as a second source.

## 7. Hidden disabilities — Sunflower lanyard (sunflower-lanyard)

- **Direct answer (verified):** Frankfurt Airport takes part in the Hidden Disabilities Sunflower Program from 1 January 2026. A free, green Sunflower lanyard can be picked up voluntarily; it signals that you may need more time or assistance. (C-sf-1..3, C-sf-5)
- **Next step:** Collect one on the day at a Service Point or FraCareServices Mobility Service desk (T1: Service Point (Departure B), FraCareServices Mobility Service; T3: Service Point, FraCareServices Mobility Service).
- **[CHANGE F-002]** Do not attach an Area/Level to the T1 variant as a whole: the Sunflower page names pick-up points without locations, and FraCareServices Mobility Service has no published T1 location. **Proposed fix:** keep the two names per terminal as the source gives them, and state the precise location only for the Service Point (T1 Area B Level 2, daily 06:00–22:00).
- **Conditions:** The lanyard is not a booking and does not arrange assistance — use the airline's 48-hour route. It "does not provide any legal or financial benefits" (page FAQ). Stock at pick-up points is not published.

## 8. Train alternative (train-alternative)

- **Direct answer (verified):** Yes — Frankfurt Airport has a regional and a long-distance train station connected to the terminals. The DB Travel Center is in Terminal 1, Area B, Level 0, Mon–Fri 06:00–20:30 and Sat 07:00–14:30; no Sunday hours are published. (C-db-1..3)
- **Next step:** For a ticket today, go to the DB Travel Center; if closed, use the DB Navigator app or a ticket machine.
- **Conditions:** Sunday opening is unknown (not "closed"). The Travel Center sells DB products; the airport's page says to contact other operators directly. No live timetables, platforms or prices are published by this prototype.

## 9. First aid / medical help (first-aid)

- **Direct answer (verified + flagged):** In an emergency call **112** — the Europe-wide emergency number, free of charge, connecting ambulance, fire and police (C-112-1). For airport first aid, Fraport's archived overview lists +49 69 690-44444 and the airport clinic +49 69 690-66767 (C-arc-1 — uncertain, archived source).
- **Next step:** For anything serious, call 112 or alert the nearest staff member immediately. For minor problems use the first-aid number or the nearest Service Point.
- **Conditions:** The two airport numbers come from a page last modified 2025-07-14 that still references Terminal 2 services; they are the only first-aid numbers the airport publishes, shown as "needs confirmation". Not medical advice; no symptom assessment.

## 10. Wi-Fi (wifi)

- **Direct answer (flagged):** Fraport's archived overview says free Wi-Fi is available to everyone, as long and as often as you like, day and night, with paid internet terminals at EUR 4.95/hour (C-arc-2 — uncertain, archived source).
- **Next step:** Connect to the network shown on terminal signage; if that fails, ask at the nearest Service Point.
- **Conditions:** Archived source (2025-07-14); network name and connection steps are not published anywhere current. Treat current terms as unconfirmed.

## 11. Lost boarding pass (lost-boarding-pass)

- **Direct answer (flagged):** Usually fixable — your airline can issue a replacement. Before security: go back to the airline's check-in counter. After security: ask the airline's staff at the gate (C-arc-3 — uncertain, archived source).
- **Next step:** Have your passport and booking reference ready and go to the right desk for where you are.
- **Conditions:** The replacement is issued by the airline under its own rules; the guidance comes from the archived page and no current airport page was found. The Service Point can point you to the right desk.

## 12. Unsupported questions (fallback wording)

For the declined intents (visa-entry, medical-advice, baggage-compensation, security-wait-time), keep the existing pattern: say plainly that the prototype does not answer this, never improvise, and give one official route where one exists (e.g. airline for baggage claims; authorities for visas). Do not invent contact details, entitlements or waiting times — the same rule as above applies to fallback text.
