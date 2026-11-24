'use strict';

// The edge button receives only a return action; it cannot access files or launch applications.

const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('returnToLauncher', () => ipcRenderer.invoke('shortcut:home'));

contextBridge.exposeInMainWorld('expandHomeButton', expanded => ipcRenderer.invoke('home-button:hover', !!expanded));

// Receive visibility changes only from the native overlay controller.

contextBridge.exposeInMainWorld('onHomeButtonReveal', callback => ipcRenderer.on('home-button:reveal', (_, expanded) => callback(!!expanded)));
