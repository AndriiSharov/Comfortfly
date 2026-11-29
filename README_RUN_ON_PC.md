# Running Frankfurt Airport (FRA) Portal on Your PC

You can download this project to your Windows, macOS, or Linux PC and run it locally — it opens as a normal website in your browser at `http://127.0.0.1:3000`.

## Prerequisites
- **Node.js 22.5 or newer** (needed for the built-in accounts database): https://nodejs.org/

## AI Assistant Setup on Your PC (`.env`)
The project includes `.env` with the current service settings. The AI and email services require their configured credentials to remain valid.
You have **two easy ways** to activate Comfortfly AI on your PC:
1. **Drop your downloaded `.env` file** from Perun directly into the `fra-portal` folder (replacing the empty `.env` created on first launch), **OR**
2. **Paste your key (or `.env` text) directly inside the Comfortfly AI chat widget**: the first time you ask a question without a key configured, Comfortfly AI shows an **"Activate Server AI Key (.env)"** field right inside the chat — paste your `sk-...` key once and click **Save** (it saves strictly into the backend `.env` file on your PC, never in browser code).

*(Note: Per the hackathon docs, keys expire after the hackathon — if your key stops working later, simply swap `PERUN_BASE_URL`, `PERUN_API_KEY`, and `PERUN_MODEL` to any OpenAI-compatible provider.)*

---

## Option 1: One-Click Launch (Fastest — Zero Extra Install)

### On Windows
1. Extract the project zip.
2. Double-click **`Open Comfortfly.vbs`** — this runs everything silently in the background (no terminal window) and opens the site in your normal browser. First run takes a minute or two to install dependencies and build.
   - If something goes wrong, nothing will seem to happen in the foreground — check your taskbar for a minimized window titled "Frankfurt Airport (FRA) - Desktop App Launcher" and click it to see what happened.
   - If you want to see the setup progress directly (recommended the first time, or for troubleshooting), run **`START_WINDOWS.bat`** instead — same thing, but keeps the console window visible.

### On macOS / Linux
1. Extract `fra-portal-pc.zip`.
2. Open Terminal inside the folder and run:
   ```bash
   chmod +x START_MAC_LINUX.sh
   ./START_MAC_LINUX.sh
   ```

---

## Option 2: Full Native Electron Desktop App (`.exe` / `.app`)
If you prefer running inside **Electron** as a standalone desktop executable (completely independent of Edge/Chrome):

```bash
cd fra-portal
npm install --omit=dev
npm install --save-dev electron
npx electron electron/main.cjs
```

*(You can also package it into a standalone `.exe` / `.dmg` installer with `npx electron-builder`.)*

---

## Connecting Real-Time Flight Databases

The app already connects live to **Fraport's Official MapService Flight API** (890+ live departures & arrivals across Terminal 1 and Terminal 3, updated with gates, baggage belts, check-in desks, aircraft registrations, and flight statuses) and falls back gracefully to its local snapshot when offline.

If you want to connect your own official **Fraport Developer Portal** key or external global flight feed:
1. Register for free at **https://developer.fraport.de/** (`GET /api/flights/1.0/flight/FRA/departure` and `/arrival` — updated once per minute from Frankfurt Airport's central flight system).
2. Or use **AviationStack**, **AeroDataBox (RapidAPI)**, **FlightLabs**, or **OpenSky Network** (live ADS-B aircraft positions).
3. Start the server with your key set:
   ```bash
   FRAPORT_OAUTH_TOKEN=your_token_here node server/index.js
   ```
