'use strict';

// The overlay has no filesystem, launch or remote-pairing permissions.

const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('videoControls',Object.freeze({refreshCursor:point=>ipcRenderer.send('player-overlay:cursor',point),action:value=>ipcRenderer.invoke('player-overlay:action',value),shape:rectangles=>ipcRenderer.send('player-overlay:shape',rectangles),onState:callback=>ipcRenderer.on('player-overlay:state',(_,value)=>callback(value)),onKey:callback=>ipcRenderer.on('player-overlay:key',(_,key)=>callback(key)),onHide:callback=>ipcRenderer.on('player-overlay:hide',callback)}));
