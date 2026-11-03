'use strict';
const {app,components,BrowserWindow,WebContentsView,ipcMain,dialog,shell,Menu,globalShortcut,powerMonitor} = require('electron');
const {prepareDrm} = require('./drm.cjs');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
let mainWindow=null, remoteView=null, runningScan=false;
// In electron-builder portable mode, keep settings and indexes beside the executable.
if(process.env.PORTABLE_EXECUTABLE_DIR){const portableData=path.join(process.env.PORTABLE_EXECUTABLE_DIR,'RealMediaLauncherData');require('node:fs').mkdirSync(portableData,{recursive:true});app.setPath('userData',portableData)}
const supported=new Set(['mp3','flac','wav','m4a','aac','ogg','opus','wma','aiff','mp4','mkv','mov','avi','webm','m4v','wmv','mpeg','mpg','ts']);
const databasePath=()=>path.join(app.getPath('userData'),'scan-state.json');
async function readScanState(){try{return JSON.parse(await fs.readFile(databasePath(),'utf8'))}catch{return {}}}
async function writeScanState(data){const dst=databasePath();await fs.mkdir(path.dirname(dst),{recursive:true});const tmp=dst+'.tmp';await fs.writeFile(tmp,JSON.stringify(data));await fs.rename(tmp,dst)}
// Remote websites must NEVER be loaded into the privileged launcher webContents.
// A separate sandboxed WebContentsView keeps the launcher and its IndexedDB alive.
function isWebUrl(url){try{const u=new URL(url);return u.protocol==='https:'||u.protocol==='http:'}catch{return false}}
function sendRemoteState(open){if(mainWindow&&!mainWindow.isDestroyed()&&!mainWindow.webContents.isDestroyed())mainWindow.webContents.send('shortcut:state',{open})}
function closeRemote(){
 if(!remoteView)return;
 const old=remoteView;remoteView=null;
 if(mainWindow&&!mainWindow.isDestroyed())mainWindow.contentView.removeChildView(old);
 if(!old.webContents.isDestroyed())old.webContents.close();
 sendRemoteState(false);
}
function restore(){
 if(!mainWindow||mainWindow.isDestroyed())return;
 closeRemote();mainWindow.show();mainWindow.setFullScreen(true);mainWindow.focus();
}
function resizeRemote(){
 if(!remoteView||!mainWindow||mainWindow.isDestroyed())return;
 const [width,height]=mainWindow.getContentSize();
 // Leave the launcher header visible for its Home button and app title.
 const top=Math.min(86,Math.max(0,height-64));
 remoteView.setBounds({x:0,y:top,width,height:Math.max(1,height-top)});
}
function openInsideLauncher(url){
 if(!isWebUrl(url))throw Error('Only HTTP(S) websites can open inside the launcher');
 if(!mainWindow||mainWindow.isDestroyed())throw Error('Launcher window unavailable');
 closeRemote();mainWindow.setFullScreen(true);
 const view=new WebContentsView({webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,partition:'persist:streaming-sites'}});
 remoteView=view;
 view.setBackgroundColor('#0c1018');
 // Popup requests stay in this same window. Some external login flows may require an external browser.
 view.webContents.setWindowOpenHandler(({url:next})=>{
  if(isWebUrl(next))queueMicrotask(()=>{if(remoteView===view&&!view.webContents.isDestroyed())void view.webContents.loadURL(next).catch(()=>{})});
  return {action:'deny'};
 });
 view.webContents.on('will-navigate',(event,next)=>{if(!isWebUrl(event.url||next))event.preventDefault()});
 view.webContents.on('will-redirect',(event,next)=>{if(!isWebUrl(event.url||next))event.preventDefault()});
 view.webContents.on('context-menu',()=>{
  Menu.buildFromTemplate([
   {label:'Return Home',click:restore},
   {label:'Launcher Settings',click:()=>{restore();mainWindow?.webContents.send('shortcut:open-settings')}},
   {type:'separator'},
   {label:'Exit Real Media Launcher',click:()=>app.quit()}
  ]).popup({window:mainWindow});
 });
 mainWindow.contentView.addChildView(view);resizeRemote();sendRemoteState(true);
 void view.webContents.loadURL(url).catch(err=>{
  if(remoteView===view){closeRemote();dialog.showErrorBox('Website could not open',String(err.message||err))}
 });
 return {type:'inside-launcher',monitored:true};
}
function createWindow(){mainWindow=new BrowserWindow({width:1360,height:820,show:false,backgroundColor:'#0c1018',autoHideMenuBar:true,fullscreen:true,icon:path.join(__dirname,'..','icons','icon-512.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false}});
 mainWindow.loadFile(path.join(__dirname,'..','index.html'));
 mainWindow.once('ready-to-show',()=>{mainWindow.show();mainWindow.setFullScreen(true)});
 mainWindow.on('resize',resizeRemote);
 mainWindow.webContents.setWindowOpenHandler(({url})=>{if(isWebUrl(url))void shell.openExternal(url);return {action:'deny'}});
 mainWindow.webContents.on('will-navigate',(e,url)=>{const next=e.url||url||'';if(!next.startsWith('file:')){e.preventDefault();if(isWebUrl(next))void shell.openExternal(next)}});
 mainWindow.on('closed',()=>{closeRemote();mainWindow=null});
}
function requirePathInside(root,relative){const absolute=path.resolve(root,...relative.split('/'));const base=path.resolve(root);if(absolute!==base&&!absolute.startsWith(base+path.sep))throw Error('Invalid media path');return absolute}
async function findEdge(){
 if(process.platform!=='win32')return null;
 const roots=[process.env['PROGRAMFILES(X86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean);
 for(const root of roots){const target=path.join(root,'Microsoft','Edge','Application','msedge.exe');try{await fs.access(target);return target}catch{}}
 return null;
}
async function launch(input){
 // Older bridge callers supply a string; v0.3 sends {url,mode}.
 const url=typeof input==='string'?input:input?.url;
 const mode=typeof input==='string'?'same':input?.mode||'same';
 if(typeof url!=='string'||url.length>4096)throw Error('Invalid shortcut');
 if(isWebUrl(url)){
  if(mode==='same')return openInsideLauncher(url);
  if(mode==='fullscreen'){
   const edge=await findEdge();
   if(!edge)throw Error('Microsoft Edge was not found. Choose Inside launcher or External normal.');
   // Edge supports this documented full-screen signage/kiosk mode on Windows.
   const child=spawn(edge,['--kiosk',url,'--edge-kiosk-type=fullscreen','--no-first-run'],{shell:false,detached:false,stdio:'ignore',windowsHide:false});
   child.once('error',err=>{dialog.showErrorBox('Could not start Edge',String(err.message||err))});
   return {type:'external-fullscreen-edge',monitored:false};
  }
  if(mode==='new'){await shell.openExternal(url);return {type:'external-browser',monitored:false}}
  throw Error('Unknown website launch mode');
 }
 if(/^[A-Za-z]:[\\/]/.test(url)&&/\.exe$/i.test(url)){
  const executable=path.resolve(url);await fs.access(executable);
  const child=spawn(executable,[],{shell:false,detached:false,stdio:'ignore'});
  child.once('exit',restore);child.once('error',()=>{});
  return {type:'process',monitored:true,fullscreenControlledByApp:true};
 }
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(url)){await shell.openExternal(url);return {type:'uri-handler',monitored:false}}
 throw Error('Use an HTTPS website, registered URI scheme or full .exe path');
}
async function scanFolder(opts){if(runningScan)throw Error('Another scan is running');runningScan=true;
 const root=path.resolve(opts.path), id=opts.id,started=Date.now(),state=await readScanState();
 try{
  const stat=await fs.stat(root);if(!stat.isDirectory())throw Error('Location is not a directory');
  const previous=state[id]||{};const continuing=previous.root===root&&previous.full===!!opts.full&&previous.checkpoint;
  const checkpoint=continuing?previous.checkpoint:null;
  const allPaths=continuing&&opts.full?previous.allPaths||[]:[];
  const items=[];let lastPath=checkpoint, complete=true,count=0;
  const traverse=async function*(dir,rel=''){
   let children=await fs.readdir(dir,{withFileTypes:true});children.sort((a,b)=>a.name.localeCompare(b.name,'en'));
   for(const child of children){if(child.isSymbolicLink())continue;const r=rel?rel+'/'+child.name:child.name;const fullPath=path.join(dir,child.name);
    if(child.isDirectory()){yield* traverse(fullPath,r)}else if(child.isFile()&&supported.has(path.extname(child.name).slice(1).toLowerCase()))yield {fullPath,relative:r,name:child.name};
   }
  };
  for await(const f of traverse(root)){
   if(checkpoint&&f.relative.localeCompare(checkpoint,'en')<=0)continue;
   // Idleness is determined by Windows, not by interaction with the launcher alone.
   if(opts.background&&powerMonitor.getSystemIdleTime()<45){complete=false;break}
   const meta=await fs.stat(f.fullPath).catch(()=>null);if(!meta)continue;
   if(opts.full)allPaths.push(f.relative);
   if(opts.full||meta.mtimeMs>Number(opts.lastSync||0))items.push({path:f.relative,name:f.name,modified:meta.mtimeMs,size:meta.size});
   lastPath=f.relative;count++;
   if(count%100===0){state[id]={root,full:!!opts.full,checkpoint:lastPath,allPaths};await writeScanState(state);await new Promise(r=>setImmediate(r))}
  }
  if(complete){delete state[id]}else{state[id]={root,full:!!opts.full,checkpoint:lastPath,allPaths}}
  await writeScanState(state);
  return {items,allPaths:complete&&opts.full?allPaths:[],started,complete,scanFull:!!opts.full,checkpoint:complete?null:lastPath};
 }finally{runningScan=false}
}
app.whenReady().then(async()=>{
 ipcMain.handle('folder:choose',async()=>{const result=await dialog.showOpenDialog(mainWindow,{properties:['openDirectory']});if(result.canceled)return null;return {path:result.filePaths[0],name:path.basename(result.filePaths[0])}});
 ipcMain.handle('folder:scan',(_,options)=>scanFolder(options));
 ipcMain.handle('media:open',async(_,root,relative)=>{const filename=requirePathInside(root,relative);const err=await shell.openPath(filename);if(err)throw Error(err);return true});
 ipcMain.handle('shortcut:launch',(_,input)=>launch(input));
 ipcMain.handle('shortcut:home',()=>{restore();return true});
 ipcMain.handle('window:fullscreen',()=>{mainWindow?.setFullScreen(true)});
 ipcMain.handle('window:exit',()=>app.quit());
 globalShortcut.register('Control+Alt+H',restore);
 globalShortcut.register('Control+Alt+X',()=>app.quit());
 // Install/update Widevine before creating browser surfaces; keep Home usable if DRM is unavailable.

 const drm = await prepareDrm(components);
 createWindow();
 if(drm.error)dialog.showErrorBox('Protected playback unavailable',`${drm.error}\n\nHome and external launch modes remain available. For streaming, choose External normal or restart to retry Widevine.`);
});
app.on('will-quit',()=>globalShortcut.unregisterAll());
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
