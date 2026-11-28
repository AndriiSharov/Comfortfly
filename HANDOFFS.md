# HANDOFFS

Coordinator-owned record of decisions and integration handoffs. Append, do not
rewrite history.

---

## H-001 - 2026-11-28 - Coordinator - Scope locked

Chose **Frankfurt Airport (FRA)** and the scenario *"my flight is delayed or
cancelled and I am already at the airport"*. Chose a keyword matcher over an LLM
because an invented answer is the specific failure this challenge penalises.

Full detail in `PROJECT_BRIEF.md`.

**Consequence for Agents 2 and 3:** do not re-scope. Work within the eleven
topics and four declined topics already defined.

---

## H-002 - 2026-11-28 - Coordinator - Answer contract published

`data/schema/answer.schema.json` is the shared contract. Answer content lives in
`data/answers/*.json` and is owned by Agent 1, using Agent 2's verified findings.

**Consequence:** Agent 2 delivers findings, not edits to `data/answers/`. Agent 3
proposes implementation changes on `codex/prototype`.

---

## H-003 - 2026-11-28 - Coordinator - Live flight data ruled out honestly

Fraport's departures board is client-side rendered and its static HTML contains
placeholder text, so there is no free unauthenticated machine-readable feed.

**Decision:** the flight strand is an official verification route plus five
explicitly simulated fixtures. `/api/flights?mode=live` is a real failing
endpoint (HTTP 502, no `flights` key) used as the controlled source-failure test.

**Consequence:** no team member may describe the flight board as live. The word
"simulated" appears on the payload, the panel heading, the page header, and the
warning above the fixture.

---

## H-004 - 2026-11-28 - Coordinator - Repository access blocker

Inspected `https://github.com/AndriiSharov/Comfortfly.git`:
- HTTP 200, `private: false`, `default_branch: main`, `size: 0`.
- `GET /branches` returns `[]`; `GET /commits` returns 409 (empty repository).
- `git push --dry-run origin main` fails: `Invalid username or token. Password
  authentication is not supported for Git operations.`

So the repository is genuinely empty and this environment has no GitHub
credentials.

**Decision:** do not work around it, and do not ask for a token in chat. Prepare
everything locally, commit it, and give the user an exact publish command.

**Consequence:** until the user publishes, Agents 2 and 3 cannot see any of this.
The user must run the publish steps in the section below.

---

## H-005 - 2026-11-28 - Coordinator - Fixes found by browser testing

Found and fixed by testing the running app, not by reading the code:

1. `replaceChildren(...)` stringified a `null` into a literal "null" text node
   under the flight card. Now filters falsy children.
2. A class-level `display` rule outranked the UA `[hidden]` rule, so the fixture
   picker stayed visible during a source outage. Added `[hidden] { display: none
   !important; }`.
3. The outage path left the "official board" link as `href="#"`. The link is now
   set before any fetch that can fail.
4. The outage message printed a double period (`...configured..`).
5. A cancelled flight showed boarding as "Not published yet", implying it might
   still be published. Now "not applicable" when the status is cancelled.
6. The pharmacy card asserted "Non-Schengen departure area, past passport control"
   and "landside departures hall", which **no Fraport page states**. Those clauses
   were removed and replaced with an explicit "not stated on the page" condition.
7. The hint text hard-coded "11 verified topics" while only 7 cards were
   verified. Now computed from the loaded cards at runtime so it cannot drift.
8. `first-aid.json` claimed 112 was confirmed on a current source while citing
   none. Verified 112 against `digital-strategy.ec.europa.eu/en/policies/112`,
   added it to the source inventory, and corrected the wording.

**Consequence:** claims that no source supports are treated as defects of the same
severity as a broken link.

---

## H-006 - 2026-11-28 - Coordinator - All automated tests passing

`npm test` reports **30 passed, 0 failed**, covering the answer contract, source
dates, http/authoritative-host rules, rights conditionality, matcher behaviour,
and the server's outage contract.

---

# Publishing (action required by the user)

The repository is empty and this environment has no GitHub credentials. To
publish the coordination files and the prototype:

```bash
cd <this project folder>

git add .
git commit -m "Add FRA passenger prototype and coordination files"

# Authenticate once, using either a credential helper or a PAT you supply
# yourself. Do not paste a token into a chat message.
git push -u origin main
```

Create the two agent branches from `main` once it is pushed:

```bash
git branch codex/research
git branch codex/prototype
git push -u origin codex/research codex/prototype
```

Then tell Agents 2 and 3 to `git fetch` and work on their branches.

If you would prefer a different layout - for example the prototype at the
repository root versus under `prototype/` - say so before publishing, because
moving it afterwards churns every path in the documentation.
