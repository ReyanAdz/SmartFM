// SmartFM desktop app (Electron wrapper around index.html)
const { app, BrowserWindow, Menu, nativeTheme } = require('electron');

nativeTheme.themeSource = 'dark'; // dark Finder look with coral accent

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    title: 'SmartFM',
    titleBarStyle: 'hiddenInset',            // real macOS traffic lights over our own toolbar
    trafficLightPosition: { x: 18, y: 19 },
    backgroundColor: '#1c1c1e',
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile('index.html');
}

// Minimal menu: keeps Cmd+Q, copy/paste, reload and fullscreen.
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { role: 'appMenu' },
  { role: 'editMenu' },
  { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'toggleDevTools' }] },
  { role: 'windowMenu' }
]));

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
