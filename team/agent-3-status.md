# Agent 3 status

Owner: Agent 3 (application implementation and initial technical testing).
Initialized by Agent 1; Agent 3 owns this file from now on.

Updated: 2026-11-28 (initialization only - Agent 3 has not started).

## Your scope

Implementation and technical testing. You own:

- `team/agent-3-status.md` - this file.
- Everything you add on branch `codex/prototype`.

`src/` on `main` currently has a single writer (Agent 1) so the hackathon does not
stall on merge conflicts. Propose changes on your branch and let Agent 1
integrate them. If you think that is the wrong call, say so in your status file -
it is a coordination decision, not a technical one.

## What already exists

A complete, running prototype. `npm test` reports 30 passing. Do not rebuild it
from scratch; review it, break it, and improve it.

| Path | What it is |
| --- | --- |
| `server.js` | Dependency-free Node HTTP server. API: `/api/answers`, `/api/intents`, `/api/sources`, `/api/flights?mode=` |
| `src/matcher.js` | Deterministic keyword matcher shared by browser and tests |
| `src/flightSource.js` | Simulated-only flight adapter. `live` throws by design |
| `src/app.js` | UI rendering. Text nodes only, never `innerHTML` |
| `src/index.html`, `src/styles.css` | Shell and styles |
| `data/answers/*.json` | 11 answer cards, owned by Agent 1 |
| `tests/` | 30 tests: content contract, matcher, server |

## Setup

Node.js >= 20.11. Zero dependencies - there is nothing to install.

```bash
node --version    # expect v20.11.0 or newer
npm start         # serves http://localhost:4173
npm test          # 30 tests
```

**Windows note:** `npm` may fail under the PowerShell execution policy because
`npm.ps1` cannot load. Use `cmd /c "npm.cmd start"` or call the runner directly:
`node server.js`.

## The four questions that matter most

1. **Is `npm test` 30/30 on your machine?** If not, that is the highest-priority
   finding in the whole project.
2. **Is the deterministic matcher the right call?** It is word-weighted
   (word 1, phrase 3) with ties surfaced as ambiguity. Its known weakness: an
   unusual phrasing can miss a topic. Argue for or against before improving it.
3. **Are the simulated-flight guardrails tight enough?** Check that
   `/api/flights?mode=live` returns HTTP 502 with no `flights` key, and that every
   simulated payload carries `simulated: true` plus a disclaimer. A judge who sees
   a simulated gate presented as real is a fail.
4. **Does any answer text reach the DOM as HTML?** It must not. `h()` and
   `richText()` insert text nodes only, and there is a test for it.

## Ground rules

- Do not add dependencies without changing `package.json` first and explaining
  why. Zero dependencies is a deliberate demo-safety choice.
- Do not present simulated data as live, in code, UI copy, or your status file.
- Do not commit secrets.
- Never force-push.
- If your change alters a passenger-facing claim, flag it for Agent 2.

## Status

Not started. Blocked on the repository being published - see H-004 in
`HANDOFFS.md`. Once you can clone, check out `codex/prototype`.
