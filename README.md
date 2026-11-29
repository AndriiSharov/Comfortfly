# Comfortfly — Frankfurt Airport Portal

## Run from a terminal

1. Install Node.js 22.5 or newer from https://nodejs.org/ (including npm).
2. On GitHub, choose **Code → Download ZIP**, then extract the ZIP.
3. Open the extracted folder in File Explorer. Click its address bar, type `powershell`, and press Enter to open PowerShell in the project folder.
4. Run these commands, one at a time:

```powershell
npm.cmd install
npm.cmd run build
npm.cmd start
```

The first two commands are needed on the first run (and after changes to dependencies or frontend code). Leave the terminal open and visit http://127.0.0.1:3000. To stop the server, press Ctrl+C in the terminal.

The terminal may display `http://0.0.0.0:3000`. This is the address the server listens on; in your browser, open **http://localhost:3000** or **http://127.0.0.1:3000** instead.

If port 3000 is occupied, run `$env:PORT="3102"` in PowerShell before `npm.cmd start`, then open http://127.0.0.1:3102. For subsequent runs, open PowerShell in the project folder and run `npm.cmd start` again.

On macOS or Linux, open a terminal in the project folder and run `npm install`, `npm run build`, and `npm start`.

AI and email settings are provided in `.env`. The project includes the initial local database; each computer then keeps its own changes. AI and email also require the configured external services and credentials to remain available.

For macOS, Linux, and further setup details, see [README_RUN_ON_PC.md](README_RUN_ON_PC.md).
