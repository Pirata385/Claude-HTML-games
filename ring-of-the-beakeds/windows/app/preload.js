'use strict';
// Gives the page a working window.prompt (Electron does not implement it); main.js shows the dialog.
const { ipcRenderer } = require('electron');
window.prompt = function (message, initial) {
  const v = ipcRenderer.sendSync('rotb-prompt', message == null ? '' : String(message), initial == null ? '' : String(initial));
  return typeof v === 'string' ? v : null;
};
