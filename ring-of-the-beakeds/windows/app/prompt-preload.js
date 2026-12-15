'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('rotbPrompt', { done: (value) => ipcRenderer.send('rotb-prompt-done', value) });
