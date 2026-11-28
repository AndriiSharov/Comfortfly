# DEMO SCRIPT

One coherent passenger situation, reproducible in about five minutes.

## The passenger

**Maya**, flying out of Frankfurt this afternoon, connection tight, and her flight
has just been cancelled. She does not know FRA. She needs three things fast: which
terminal she should be in, where the pharmacy is because she is out of a
prescription, and what she can actually ask the airline for.

## Before you start

```bash
node server.js
```

Open `http://localhost:4173`.

**Restart the server before you demo.** The server keeps its list of servable files
in memory, so a server process left running from an earlier commit will 404 any file
that has since been added - and if that file is imported by `app.js`, the page loads
with dead buttons and an empty board. That is exactly the failure this round fixed
and guarded. Check the terminal: the server prints a warning naming any route it
cannot serve. If you see one, restart it.

Have these two pages open in other tabs so you can prove the citations are real
rather than decorative:

- the Fraport Metropolitan Pharmacy page
- the European Commission air passenger rights page

Both URLs appear in the app itself, so you can click through live.

---

## Step 1 - Frame the problem (15 s)

> "Airports do not have an information problem. They have a *trust* problem. A
> passenger standing in Terminal 1 cannot tell which of five screens, an app and a
> website is current, and the wrong answer costs them a flight. This prototype's
> design rule is: **when we are not sure, we say so and give you the official
> route**."

Point at the header. Note the **Flight data simulated** tag directly above the
departure board, and the **Frankfurt Airport · FRA** location line beside it. Say
plainly that flight data is simulated and why.

Also point at the board itself: **40 sample departures**, sorted by Frankfurt local
time, with a status word on every row. Then say the part that matters:

> "The times are generated from one clock that is frozen for this server session, so
> a refresh shows the same board instead of drifting. That is a demo-honesty
> decision, not a technical one: if the times advanced, every row would eventually
> read 'stale' and the one deliberately stale example would stop meaning anything."

---

## Step 2 - The service question (45 s)

Click the chip **"Where is the pharmacy in Terminal 1?"**

Walk down the card in order:

1. **Status pill** - "Verified against an official source", plus a sentence
   explaining what that means.
2. **Three outlets with different hours.** There is no single answer. Terminal 1
   Area Z runs 06:30-21:30; Area B runs 07:00-19:30; The Squaire has different
   hours again. *"The useful answer is a comparison, not a location."*
3. **Conditions.** Read this one aloud:

   > "Whether an outlet is before or after passport control is not stated on its
   > Fraport page."

   > "This is the honest part. The detail a connecting passenger most wants is not
   > on the airport's own page, so we do not invent it. We tell you what we do not
   > know and point you at the map."

4. **Sources.** Four citations, each with *Checked 2026-11-28* and *Publisher
   update 2026-10-23 (sitemap)* - three pharmacies plus the Service Point that the
   next step relies on.

**The source demonstration:** click one citation. It opens the real Fraport page.
Read the hours off the page and match them to the card. Then explain the date
discipline: *"That date is not when we looked at it. It is the sitemap's own
`lastmod` - the publisher's claim about its own freshness. The date we checked and
the date they updated are separate fields, because one is not the other."*

> "And note what the next step does **not** say. It used to claim the first-aid
> line runs 24 hours. No source says that, so it is gone. What is left is the
> Service Point's published hours and 112 for an emergency - both cited on the
> card."

---

## Step 3 - The uncertainty state (90 s)

This is the most important part of the demo.

Type **"Is LH 400 on time?"**.

Land the point:

> "It refuses. Not because it is broken - because Fraport's departures board is
> rendered client-side and there is no free machine-readable feed. So there was a
> choice: scrape a JavaScript app and present whatever came out as fact, or say
> 'we cannot'. We chose to say we cannot, and hand over the authoritative route."

Point at: status **Not available**, "This prototype cannot show a live flight
status, gate or boarding time", and the official board link.

Now use the **"Example flights"** selector under the board.

- **GATE-MISSING:** gate and boarding read "Not available / not yet assigned", and
  the panel names the missing fields rather than claiming the record is complete.
  > "A blank gate is the single most misread state at an airport. It means the gate
  > is not assigned yet. It does not mean the flight is cancelled. The card says
  > that explicitly."

- **CONFLICT:** the gate reads "A21 / B12".
  > "Two sources disagree. Watch what it does: it shows both, names the
  > disagreement, and refuses to choose. A confident wrong gate is worse than an
  > honest conflict."

- **STALE:** this is the only row on the whole board that reads stale.
  > "The freshness limit is declared as 120 minutes, so it flags itself as possibly
  > outdated and tells you how old the record is. Note that it is the *only* one -
  > every other row is current. If the whole board said 'stale', the warning would
  > be noise and you would stop reading it. Stale data that admits it is older is
  > far more useful than stale data that pretends to be live."

- **CANCELLED:** worth one sentence more than the others.
  > "The cancelled flight is *not* flagged as stale, on purpose. A cancellation is
  > news, not a stale record, and burying the cancellation under a freshness warning
  > would hide the one thing the passenger actually needs to act on."

Say the label out loud once: **every one of these is simulated demo data**.

---

## Step 4 - The disruption question (45 s)

Click **"My flight was cancelled, what do I do now?"**

- The answer starts with the action, not the law: **"Deal with the airline first,
  before you leave the airport."**
- Then the conditional structure: reimbursement, re-routing or return, plus
  assistance; compensation **only** if informed less than 14 days before departure,
  and **not** where the airline proves extraordinary circumstances.

Read the disclaimer aloud:

> "'Nothing here is legal advice, and this prototype does not assess your
> eligibility.'"

> "This is where it would be easy and wrong to say 'you are owed 600 euros'. The
> amounts exist in the conditions as a range - 250, 400, 600 by distance - but the
> app never tells this passenger what she will get. It tells her what to ask for and
> where to enforce it."

Note the two sources: the European Commission, and the Luftfahrt-Bundesamt for the
German complaint route. Note also that both say **"Publisher update date not
stated"** - the app discloses that it could not confirm their freshness, rather
than quietly borrowing today's date.

---

## Step 5 - The assistance question (40 s)

Click the chip **"How do I get wheelchair assistance?"**

- The rule that matters: **free, but not bookable with the airport** - request it
  through the airline or tour operator at least 48 hours before departure. Four
  sources, including the Medical Devices page that independently repeats the
  free-carriage rule for medical aids.
- The next step handles the passenger who is *already* at the airport and has not
  registered: go to the Service Point and ask to be connected.

Then ask **"Do you have the sunflower lanyard?"**

> "Watch the scoping here. The Sunflower page names two pick-up desks per terminal
> but gives **no** area or level for either, and FraCareServices publishes no
> Terminal 1 location at all. So the card names the desks as published, and states
> Area B / Level 2 **only** for the Service Point, which does publish it. An
> earlier version attached that address to the whole Terminal 1 row. It looked
> helpful. It was unsupported."

This is the second-best trust moment in the demo: an over-helpful detail that was
removed because no source backed it.

---

## Step 6 - The refusal (30 s)

Type **"Do I need a visa for Germany?"**

> "Declined, with a reason: entry rules depend on nationality, residence and
> destination, and are decided by border authorities. It then gives the one next
> step that always works - a staffed Service Point, with its hours and a source."

If asked about ambiguity, type **"Is the pharmacy near the train station?"**

> "This genuinely matches two topics equally well, so it refuses to pick and asks
> which she meant. Ambiguity is surfaced, not averaged away."

---

## Step 7 - Close (20 s)

> "Three things this prototype does that a chatbot does not. It cites a source you
> can click. It separates *when we checked* from *when they updated*. And it knows
> what it does not know - which at an airport is the most valuable feature of all."

**Then state the limitations without being asked:** no live flight data; three of
eleven cards rest on an archived page; no real passenger testing. Judges trust the
demo more when the presenter volunteers the gaps.

---

## Step 8 - The "Ask AI" button, and why the label is a problem (40 s)

Do this **last**, because it is the most likely thing a judge will notice on their
own and ask about. Getting in front of it is worth more than the feature.

1. Point at the bottom-right launcher without clicking it. Note the label: it says
   **"Ask AI"**.
2. Click it. The panel slides in from the right edge, above the launcher, about 70%
   of the screen height. **Before touching anything else, read the sentence under
   the title out loud:**

   > "Sourced answer matcher - not generative AI. Answers come from pre-written
   > cards checked against official sources. It will decline rather than guess."

3. Type the *same* pharmacy question into the chat that you used in step 2. Compare
   the two: same question text, same status label, same answer wording, same four
   sources behind "Show sources".

> "The button says Ask AI because that is the product label we were asked for. It
> is not an AI. It is the same deterministic matcher and the same pre-written
> cards, which is why the answer is identical on both surfaces - and why you can
> see exactly which page each sentence came from. Calling it AI and then quietly
> hoping nobody checks would have been the dishonest version of this demo."

4. Press `Escape`. Focus returns to the launcher - worth showing, because it is the
   difference between a panel that is *part of* the application and one bolted on.

## Step 9 - The profile button (20 s)

1. Click the **Profile** button in the top-right. It opens as its own view, not a
   menu.
2. Read the first line: *"No sign-in. No account. Nothing you type here is stored or
   sent anywhere."* Then the list: airport, 11 sourced topics, the date the content
   was checked, and the flight-data mode (simulated).
3. Press `Escape`, or use **Back** - focus returns to the button.

> "This is deliberately not a profile menu. There is no account here, so 'My trips'
> and 'Settings' would have been props. What it does instead is tell you the four
> facts about this session you might otherwise have to guess."

If a judge asks why it is a profile *button* at all: because it was a requirement,
and the honest way to satisfy it is to make it describe the session rather than
invent a user.

---

## If something goes wrong

| Symptom | Response |
| --- | --- |
| Port 4173 busy | `$env:PORT=4174; node server.js` |
| **Page loads but nothing responds and the board is empty** | Classic stale server. Stop it and `node server.js` again. Check the console: a `404` for a `.js` file confirms it. The app now degrades instead of dying, but restarting is the real fix. |
| Page loads but no answers | The API failed; reload. This is the designed decline path, not a crash. |
| Fonts or layout look wrong | Browser zoom; check `http://localhost:4173` not a `file://` path |
| A citation 404s | Say so and show the evidence ledger instead - do not improvise a claim |
| Chat panel does not open | Check the console for a script error; the panel is plain DOM, so a failure here is a bug, not a graceful degradation |
| Asked "is this really AI?" | No. Say so plainly and show the panel disclosure. Do not hedge. |
