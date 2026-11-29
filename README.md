# Comfortfly — Frankfurt Airport Portal

## Run on Windows

1. Install Node.js 22.5 or newer from https://nodejs.org/ (including npm).
2. On GitHub, choose **Code → Download ZIP**, then extract the ZIP.
3. Double-click **START_WINDOWS.bat** in the extracted folder. The first run installs dependencies and builds the site, so it needs an internet connection and may take a few minutes.
4. Leave the server running and open http://127.0.0.1:3000 in your browser.

Alternatively, open a terminal in the project folder and run `npm install`, `npm run build`, and `npm start` in order. If port 3000 is occupied, in PowerShell run `$env:PORT="3102"` before `npm start`, then open http://127.0.0.1:3102.

The AI assistant requires an API key. Email verification requires Gmail SMTP credentials. These settings are configured locally in `.env`; use `.env.example` as a template. Ask the project team for the settings separately. The app uses a local database on each computer.

For macOS, Linux, and further setup details, see [README_RUN_ON_PC.md](README_RUN_ON_PC.md).
