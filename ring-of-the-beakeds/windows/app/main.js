'use strict';
// Ring of The Beakeds for Windows: the game in a plain Electron window, offline.
// Full screen is the F11 key (the game has no full-screen button, in a browser F11 does the same).
const { app, BrowserWindow, Menu, protocol, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const GAME = path.join(__dirname, 'game');
const ORIGIN = 'rotb://game'; // a fixed origin, so local storage (the six save slots) stays put between runs

// Standard + secure + fetch + stream: localStorage works, the music can be fetched, <audio> can seek and loop.
protocol.registerSchemesAsPrivileged([{ scheme: 'rotb', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

// Serves the game's files, with byte ranges (the music's <audio> fallback needs them to seek and loop).
async function serve(request) {
  const rel = decodeURIComponent(new URL(request.url).pathname);
  const file = path.normalize(path.join(GAME, rel === '/' ? '/index.html' : rel));
  if (!file.startsWith(GAME + path.sep)) return new Response('Not found', { status: 404 });
  let st;
  try { st = await fs.promises.stat(file); if (!st.isFile()) throw new Error('not a file'); } catch (e) { return new Response('Not found', { status: 404 }); }
  const headers = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get('range') || '').trim());
  let start = 0, end = st.size - 1, status = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else { start = Math.max(0, st.size - Number(m[2])); }
    if (start >= st.size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + st.size } });
    status = 206; headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
  }
  headers['Content-Length'] = String(end - start + 1);
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status, headers });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360,
    backgroundColor: '#000000', title: 'Ring of The Beakeds', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false, // the preload gives the page a window.prompt (Electron has none); only the game's own files ever load
      sandbox: false, nodeIntegration: false, spellcheck: false, backgroundThrottling: true,
    },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  win.loadURL(ORIGIN + '/index.html');

  // F11 toggles full screen. Caught here so it works whatever the page does with the key.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11' && !input.alt && !input.control && !input.shift && !input.meta) {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  // The window never leaves the game's own files (a link out opens in the system browser).
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  win.on('closed', () => { win = null; });
}

// window.prompt, which Electron lacks: the game asks for a bird's new name and for a pasted save backup.
// The page calls it synchronously (ipcRenderer.sendSync in preload.js); a small modal window answers.
ipcMain.on('rotb-prompt', (event, message, initial) => {
  let answered = false;
  const reply = (v) => { if (!answered) { answered = true; event.returnValue = v; } };
  const parent = BrowserWindow.fromWebContents(event.sender);
  const dlg = new BrowserWindow({
    parent, modal: !!parent, width: 460, height: 300, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    autoHideMenuBar: true, title: 'Ring of The Beakeds', backgroundColor: '#f6efdc', show: false,
    webPreferences: { preload: path.join(__dirname, 'prompt-preload.js'), contextIsolation: true, sandbox: true },
  });
  dlg.removeMenu();
  const onDone = (e, value) => { if (e.sender === dlg.webContents) { reply(value); dlg.close(); } };
  ipcMain.on('rotb-prompt-done', onDone);
  dlg.on('closed', () => { ipcMain.removeListener('rotb-prompt-done', onDone); reply(null); });
  dlg.loadFile(path.join(__dirname, 'prompt.html'), { query: { m: String(message == null ? '' : message), d: String(initial == null ? '' : initial) } });
  dlg.once('ready-to-show', () => dlg.show());
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('rotb', serve);
  createWindow();
});
