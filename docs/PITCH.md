# PITCH (short)

## The problem

An airport is an information marketplace with no referee. At Frankfurt a passenger
sees gate screens, an airline app, the airport website, staff, and signage - and
none of them tells her which one is current. The failure is not missing
information. It is **unverifiable** information, and the cost of acting on the
wrong version is a missed flight.

The specific moment: your flight is cancelled, you are already airside, you need a
pharmacy, and you have no idea what you are entitled to ask for.

## The solution

**Ask the Airport** - one place that answers in plain language, cites the source
behind every claim, and is explicit about what it does not know.

Four design commitments:

1. **Every claim carries a clickable source**, its publisher, the date a person
   checked it, and the publisher's own update date when one exists. We never
   substitute "we looked at it today" for "they updated it recently" - those are
   separate fields, and a test fails the build if they ever match.
2. **Every answer ends with one action**, not a paragraph of policy.
3. **Uncertainty is a first-class state**, not an error. Verified, uncertain,
   outdated, unavailable, simulated - each renders differently and each explains
   itself to the passenger.
4. **It refuses.** Visa rules, medical advice, baggage amounts, queue times and
   anything unmatched are declined with a reason and a human next step. Refusal is
   the feature this challenge actually rewards.

For flight data specifically: FRA's board is client-side rendered with no free
machine-readable feed, so rather than scrape and guess, the prototype states that
it cannot show live status and hands over the official board. Gap states - missing
gate, conflicting gate, stale record - are demonstrated with data that is labelled
simulated on the payload, in the panel heading, and in the page header.

## Evidence from actual testing

Not claims - things that actually ran:

- **51 automated tests pass** (`npm test`: 51 passed, 0 failed, 0 skipped, 0 todo),
  covering the answer contract, source dates, authoritative-host rules, rights
  conditionality, matcher behaviour, the server's outage contract, and the
  redesign's accessibility and honesty requirements.
- **22 manually executed browser checks pass**, including a genuine ambiguous
  question, an unsupported question, unknown flight and missing-gate states, a
  keyboard-only run of the full journey, and 375 / 768 / 1280 px layouts with no
  horizontal overflow. All 16 cited URLs re-requested and returned HTTP 200.
- **13 defects were found by testing and fixed.** Three mattered a lot:
  - **every answer card lost its status colour.** A DOM helper passed an object to
    `setAttribute`, so `data-status` was never set and the CSS never matched. The
    three `uncertain` cards and the `unavailable` flight card all rendered with the
    *verified* border - the interface was mislabelling evidence quality. Caught by
    Agent 3's independent testing, fixed, and re-verified in the browser;
  - the pharmacy card asserted "Non-Schengen, past passport control" and
    "landside" - **no Fraport page says either**, so both claims were deleted. It
    also claimed a 24-hour first-aid line, which no source states;
  - the first-aid card claimed 112 was confirmed on a current source while citing
    none, so 112 was re-verified against the European Commission and actually
    cited.

  We found our own fabrications by testing rather than by being told, and the
  evidence ledger records them.

- **The source-failure path is a real failing endpoint.** `?mode=live` returns
  HTTP 502 with no flight data, and the UI degrades to an explicit error. That is
  tested, not mocked.

- **The redesign was measured, not eyeballed.** A second round of browser checks
  confirmed: the chat panel and the main page return byte-identical answers, status
  labels and source lists for the same question; the AI disclosure is visible
  without scrolling on a 320px screen; no horizontal overflow at 320 / 375 / 768 /
  1280 / 1440px; the mobile panel held focus through 14 `Tab` presses; reduced
  motion still opens the panel and moves focus; and a regression check for a
  focusable popover fails if the fix is removed. Two of those checks caught real
  defects - a `focus()` call that was a no-op on a non-focusable `<div>`, and a
  third font weight leaking in from an unstyled `<strong>`.

## The "Ask AI" button is not AI

One thing has to be said out loud rather than discovered by a judge.

The launcher is labelled **"Ask AI"** because that is the product label we were
asked for. The engine is a deterministic keyword matcher over pre-written cards.
There is no model, no network call, and no generation. The panel states this in a
sentence under its title, visible without scrolling, and the main page repeats a
close paraphrase under the input.

That was a design decision, not an afterthought. A passenger who believes they are
talking to a model will read an invented gate number as an authoritative one. The
honest version of "AI" here is: it answers from checked sources, and it declines
rather than guesses. We would rather ship a labelled matcher than an unlabelled
imitation.

## Limitations, stated plainly

- No live flight data. The flight strand is a verification route plus simulated
  fixtures.
- Three of eleven cards rest on Fraport's archived page (lastmod 2025-07-14), which
  still describes Terminal 2 services that have moved to Terminal 3. They are
  labelled `uncertain` and carry a warning, not a silent caveat.
- No real passenger testing. None is claimed.
- The matcher is keyword-based, so unusual phrasing can miss a topic.
- The redesign was verified by computed-style measurement and scripted interaction.
  **Nobody assessed it visually** - the model reviewing it could not see images - so
  no claim is made about how it looks, only that the stated rules hold and the
  behaviour is correct. Screen-reader output was likewise not tested.

## Logical next steps

1. Replace the three archived-source cards once Agent 2 finds current pages - or
   drop them. Better three honest cards than eleven uneven ones.
2. Wire an authorised flight feed behind the existing adapter interface. The
   `live` path already throws deliberately, so there is one seam to implement and
   the simulated path stays available for demos and tests.
3. The real product question is not more answers but **provenance at scale** - a
   publishing pipeline where each card's claims are re-verified against the source
   and expire automatically. The evidence ledger is already shaped for that.

## The one-line version

> Every answer cites its source, separates "we checked" from "they updated", and
> knows what it does not know - which at an airport is the most valuable feature of
> all.
