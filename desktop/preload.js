const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pkDesktop', { toggleFullscreen: () => ipcRenderer.send('fullscreen'), quit: () => ipcRenderer.send('quit') });
