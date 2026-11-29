const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let serverProc = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Frankfurt Airport (FRA) · Desktop Portal',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Poll until local Express server is ready
  const tryLoad = () => {
    fetch('http://127.0.0.1:3000/api/health')
      .then(r => {
        if (r.ok) win.loadURL('http://127.0.0.1:3000');
        else setTimeout(tryLoad, 250);
      })
      .catch(() => setTimeout(tryLoad, 250));
  };
  tryLoad();
}

app.whenReady().then(() => {
  serverProc = spawn(process.execPath.includes('electron') ? 'node' : process.execPath, [
    path.join(__dirname, '..', 'server', 'index.js')
  ], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit'
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (serverProc) serverProc.kill();
  if (process.platform !== 'darwin') app.quit();
});
