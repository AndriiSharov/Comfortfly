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

## Option 1: Run in a terminal

### On Windows
1. Extract the project ZIP. In File Explorer, open the extracted folder, type `powershell` in the address bar, and press Enter.
2. Run the following commands one by one:

   ```powershell
   npm.cmd install
   npm.cmd run build
   npm.cmd start
   ```

3. Keep the terminal open and visit http://127.0.0.1:3000. Stop the server with Ctrl+C. On later runs, open PowerShell in the project folder and run `npm.cmd start`.
4. If port 3000 is occupied, run `$env:PORT="3102"` before `npm.cmd start`, then open http://127.0.0.1:3102.

### On macOS / Linux
1. Extract the project ZIP and open Terminal in the extracted folder.
2. Run:
   ```bash
   npm install
   npm run build
   npm start
   ```
3. Keep the terminal open and visit http://127.0.0.1:3000. Stop the server with Ctrl+C.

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
