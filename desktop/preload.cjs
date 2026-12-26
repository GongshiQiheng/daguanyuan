'use strict';
/* eslint-disable @typescript-eslint/no-require-imports -- Electron sandboxed preloads use CommonJS. */

const {contextBridge, ipcRenderer} = require('electron');
const version = process.argv.find(value => value.startsWith('--garden-version=')).split('=')[1];

// Only the main process sees IPC events and BrowserWindow. The game gets a narrow, typed bridge.
contextBridge.exposeInMainWorld('gardenDesktop', {
  platform:process.platform,
  version,
  isFullscreen:() => ipcRenderer.invoke('garden:fullscreen'),
  setFullscreen:enabled => ipcRenderer.invoke('garden:set-fullscreen', enabled === true),
  savePicture:() => ipcRenderer.invoke('garden:picture'),
  toggleMute:() => ipcRenderer.invoke('garden:mute'),
  quit:() => ipcRenderer.send('garden:quit'),
});

ipcRenderer.on('garden:fullscreen-change', (_event, enabled) => {
  window.dispatchEvent(new CustomEvent('garden-fullscreen-change', {detail:enabled}));
});
ipcRenderer.on('garden:before-quit', () => {
  window.dispatchEvent(new Event('garden-before-quit'));
  ipcRenderer.send('garden:flushed');
});
