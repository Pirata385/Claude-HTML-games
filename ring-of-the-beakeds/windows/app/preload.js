'use strict';
// Tells the game it is the Windows app (it then leaves out its full-screen and All games buttons: F11 does
// full screen), and gives the page a working window.prompt (Electron has none; main.js shows the dialog).
window.RotbDesktop = true;
const { ipcRenderer } = require('electron');
window.prompt = function (message, initial) {
  const v = ipcRenderer.sendSync('rotb-prompt', message == null ? '' : String(message), initial == null ? '' : String(initial));
  return typeof v === 'string' ? v : null;
};
