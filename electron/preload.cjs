'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('nativeMedia',Object.freeze({
 chooseFolder:()=>ipcRenderer.invoke('folder:choose'),
 scanFolder:opts=>ipcRenderer.invoke('folder:scan',opts),
 openMedia:(root,relative)=>ipcRenderer.invoke('media:open',root,relative),
 launch:input=>ipcRenderer.invoke('shortcut:launch',input),
 home:()=>ipcRenderer.invoke('shortcut:home'),
 onLaunchState:callback=>{const listener=(_event,state)=>callback(state);ipcRenderer.on('shortcut:state',listener);return ()=>ipcRenderer.removeListener('shortcut:state',listener)},
 onOpenSettings:callback=>{const listener=()=>callback();ipcRenderer.on('shortcut:open-settings',listener);return ()=>ipcRenderer.removeListener('shortcut:open-settings',listener)},
 fullscreen:()=>ipcRenderer.invoke('window:fullscreen'),
 exit:()=>ipcRenderer.invoke('window:exit')
}));
