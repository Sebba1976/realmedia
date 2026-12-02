'use strict';

// Use the real launcher/preload UI and a fake release transport; never execute an installer in tests.

if(!process.versions.electron){const {spawn}=require('node:child_process'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.on('exit',code=>process.exitCode=code===0?0:1);}
else{
 const {app,BrowserWindow,ipcMain}=require('electron'),{EventEmitter}=require('node:events'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
 const {createAppUpdates}=require('../electron/app-updates.cjs');const root=path.resolve(__dirname,'..'),output=path.join(root,'.drm-tools/update-verification');app.setPath('userData',path.join(output,'profile-'+Date.now()));let win,installs=0;const timer=setTimeout(()=>app.exit(1),30000),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 app.whenReady().then(async()=>{
  await fs.mkdir(output,{recursive:true});let engine;
  const updates=createAppUpdates({directory:app.getPath('userData'),currentVersion:require('../package.json').version,packaged:true,platform:'win32',defaultRepository:'https://github.com/example/launcher',emit:value=>win.webContents.send('app:update-state',value),createUpdater:()=>{engine=new EventEmitter();engine.checkForUpdates=async()=>engine.emit('update-available',{version:'0.16.0'});engine.downloadUpdate=async()=>{engine.emit('download-progress',{percent:50});engine.emit('update-downloaded',{version:'0.16.0'});};engine.quitAndInstall=()=>{installs++;};return engine;}});
  for(const [channel,method]of [['app:update-status','status'],['app:update-configure','configure'],['app:update-check','check'],['app:update-download','download'],['app:update-install','install']])ipcMain.handle(channel,(event,value)=>{assert.equal(event.sender,win.webContents);return updates[method](value);});
  ipcMain.handle('app:tmdb-default',()=> '');ipcMain.handle('home-button:settings',()=>({}));ipcMain.handle('media:metadata',()=>({}));ipcMain.handle('media:preview',()=>({}));
  win=new BrowserWindow({show:false,width:1100,height:800,useContentSize:true,webPreferences:{preload:path.join(root,'electron/preload.cjs'),sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});win.webContents.on('console-message',event=>{if(event.level==='error')console.log('UPDATER UI',event.message);});await win.loadFile(path.join(root,'index.html'));await delay(300);
  await win.webContents.executeJavaScript(`appUpdatesEditor()`);assert.equal(await win.webContents.executeJavaScript(`$('appUpdateForm').elements.repository.value`),'https://github.com/example/launcher');
  await win.webContents.executeJavaScript(`$('checkAppUpdate').click()`);await delay(150);assert.equal((await updates.status()).phase,'available');assert.equal(await win.webContents.executeJavaScript(`$('downloadAppUpdate').hidden`),false);assert.equal(installs,0);
  await win.webContents.executeJavaScript(`$('downloadAppUpdate').click()`);await delay(150);assert.equal(await win.webContents.executeJavaScript(`$('installAppUpdate').hidden`),false);assert.equal(installs,0);
  await fs.writeFile(path.join(output,'ready-to-install.png'),(await win.webContents.capturePage()).toPNG());
  await win.webContents.executeJavaScript(`var field=$('appUpdateForm').elements.repository;field.value='https://github.com/other/repo';field.dispatchEvent(new Event('input',{bubbles:true}));`);assert.equal(await win.webContents.executeJavaScript(`$('installAppUpdate').hidden`),true);
  await win.webContents.executeJavaScript(`var field=$('appUpdateForm').elements.repository;field.value='https://github.com/example/launcher';field.dispatchEvent(new Event('input',{bubbles:true}));$('installAppUpdate').click()`);await delay(100);assert.equal(installs,1);
  console.log('PASS updater UI/preload status, check, manual download, progress, explicit install, dirty-source protection and no actual installer execution');win.destroy();clearTimeout(timer);app.exit(0);
 }).catch(error=>{console.error(error.stack);win?.destroy();clearTimeout(timer);app.exit(1);});
}
