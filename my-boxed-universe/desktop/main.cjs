// The Windows shell of the game: one window that shows app/index.html, offline.
const { app, BrowserWindow, Menu, session } = require('electron');
const { join } = require('node:path');

const SAVE_MS = 1500; // time the game gets to write its save before the window goes

// Saves live in %APPDATA%\My Boxed Universe, wherever the .exe itself is.
if (!app.requestSingleInstanceLock()) app.exit(); // two copies would write over each other's save

let win = null;

function open() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 400, show: false, backgroundColor: '#04090f',
    title: 'My Boxed Universe', icon: join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  // Closing the window does not tell the page in time, so say it here (the game saves on 'pagehide') and wait for the save.
  let closing = false;
  win.on('close', (e) => {
    e.preventDefault();
    if (closing) return;
    closing = true;
    win.hide();
    win.webContents.executeJavaScript("window.dispatchEvent(new Event('pagehide'))").catch(() => {});
    setTimeout(() => win.destroy(), SAVE_MS);
  });
  win.on('closed', () => { win = null; });
  win.loadFile(join(__dirname, 'app', 'index.html'));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const allowed = new Set(['fullscreen', 'pointerLock']);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(allowed.has(permission)));
  open();
});
