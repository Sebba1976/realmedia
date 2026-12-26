'use strict';
const {app,BrowserWindow,BaseWindow,WebContentsView,ipcMain,dialog,shell,Menu,globalShortcut,powerMonitor,nativeImage,screen,protocol,net,desktopCapturer} = require('electron');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
// Match the existing installer shortcut identity so Windows keeps the launcher in its pinned taskbar group.

const WINDOWS_APP_ID='com.realapps.medialauncher';
if(process.platform==='win32')app.setAppUserModelId(WINDOWS_APP_ID);

const {spawn}=require('node:child_process');
const {validAppId,listStoreApps,storeIdFromPath}=require('./windows-apps.cjs');
const {createPreview,imageExtensions}=require('./media-preview.cjs');
const {normalizeButton,buttonBounds,attachEdgeReveal}=require('./home-button.cjs');
const {createLaunchSession}=require('./launch-session.cjs');
const {createStreamingHost}=require('./streaming-host.cjs');
const {createSubtitleControls}=require('./subtitle-controls.cjs');
const {createRemoteServer}=require('./remote-server.cjs');
const {createNativePlayer}=require('./native-player.cjs');
const {createPlayerOverlay}=require('./player-overlay.cjs');
const {createRemoteScreen}=require('./remote-screen.cjs');
const photoSource=require('./photo-source.cjs').createPhotoSource(url=>net.fetch(url));
if(protocol?.registerSchemesAsPrivileged)protocol.registerSchemesAsPrivileged([{scheme:'rml-photo',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
// Folder probes run only for configured sources while the desktop launcher remains open.

const networkKeepalive=require('./network-keepalive.cjs').createNetworkKeepalive();
let playerOverlay=null,photoViewerOpen=false;
let nativePlayer=null,remotePlayback=false;

// The paired remote receives only subtitle labels and a token tied to the currently loaded local video.

const subtitleControls=createSubtitleControls({getState:()=>activeLaunch||remoteView?null:nativePlayer?.state(),select:track=>nativePlayer.command({action:'subtitle',value:track})});

// Keep decoder work out of the launcher, and accept local media paths instead of arbitrary mpv commands.

function playerController(){if(!nativePlayer){nativePlayer=createNativePlayer({BaseWindow,screen,diagnose:result=>{void require('node:fs/promises').writeFile(path.join(app.getPath('userData'),'playback-startup.json'),JSON.stringify({date:new Date().toISOString(),...result},null,2)).catch(error=>console.warn('Playback diagnostic:',error.message));},getWindow:()=>mainWindow,executable:app.isPackaged?path.join(process.resourcesPath,'mpv/mpv.exe'):path.join(__dirname,'../vendor/mpv/mpv.exe'),emit:state=>{mainWindow?.webContents.send('player:state',state);playerOverlay?.update(state);}});playerOverlay=createPlayerOverlay({BrowserWindow,screen,getWindow:()=>mainWindow,getVideoHost:()=>nativePlayer.getHost(),dispatch:value=>{if(value.action==='track-menu'){if(value.value){mainWindow?.focus();nativePlayer.localInput();}nativePlayer.trackMenu(value.value);return true;}mainWindow?.focus();nativePlayer.localInput();if(['audio','subtitle'].includes(value.action))return nativePlayer.command(value);if(value.action!=='local')mainWindow?.webContents.send('player:overlay-action',value);return true;}});if(remotePlayback)nativePlayer.remoteInput();}return nativePlayer;}
// Update installation is manual and uses the same save-confirmation path as returning Home.

let appUpdates;
function updateController(){
 if(!appUpdates){const metadata=require('../package.json');appUpdates=require('./app-updates.cjs').createAppUpdates({directory:app.getPath('userData'),currentVersion:metadata.version,currentCommit:metadata.updateSource?.commit||'',packaged:!!app.isPackaged,portable:!!process.env.PORTABLE_EXECUTABLE_FILE,defaultRepository:metadata.updateSource?.repository||'',createUpdater:source=>{const {NsisUpdater}=require('electron-updater');return new NsisUpdater(source);},emit:state=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('app:update-state',state);},beforeInstall:async()=>{if(activeLaunch&&await returnHome(true)===false)throw Error('Complete the opened app’s save/close confirmation, then try Restart and install again.');}});}
 return appUpdates;
}
let remoteControllerPromise=null;
let remotePlayerPointer={x:160,y:120};

// Mirror the controlled app, including native video, without recording screenshots or desktop audio.

async function remoteScreenTarget(){
 if(activeLaunch){const session=activeLaunch,info=await session.describe();if(!info?.handle)throw Error('Opened app is not ready for a preview');return {key:'app:'+session.helperPid+':'+info.handle,capture:async()=>{const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:1280,height:720}});return sources.find(source=>source.id.split(':')[1]===String(info.handle))?.thumbnail;},input:async action=>{const status=await session.input(action);if(status!=='INPUT_OK')throw Error('Opened app cannot accept this tap: '+status);return true;}};}
 if(!mainWindow||mainWindow.isDestroyed())return null;
 const playback=nativePlayer?.state();
 if(playback?.videoVisible){const display=screen.getDisplayMatching(mainWindow.getContentBounds());return {key:'video:'+playback.current?.id,capture:async()=>{const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:1280,height:720}});return sources.find(source=>source.display_id===String(display.id))?.thumbnail;},input:action=>action.action==='screen-tap'?nativePlayer.command({action:'pause'}):true};}
 const contents=remoteView?.webContents||mainWindow.webContents,view=remoteView;
 return {key:'web:'+contents.id,capture:()=>contents.capturePage(),input:action=>{
  if(!view){contents.send('remote:action',action);return true;}
  const bounds=view.getBounds(),position={x:Math.round(action.x*(bounds.width-1)),y:Math.round(action.y*(bounds.height-1))};
  if(action.action==='screen-tap'){contents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...position});contents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...position});}
  else contents.sendInputEvent({type:'mouseWheel',deltaX:action.dx,deltaY:action.dy,...position});return true;
 }};
}
const remoteScreen=createRemoteScreen({getTarget:remoteScreenTarget});

// Only the fixed, authenticated command set can cross from the LAN into desktop controls.

let systemMediaSession;
let webNavigationSession;

// Keep native refusal reasons useful without weakening the tracked-window input checks.

function openedControlError(status){return Error(({FOCUS_DENIED:'Windows could not focus the opened app. Close any Windows permission prompt and try again.',TARGET_UNAVAILABLE:'The opened app window is no longer available. Reopen its launcher tile.',INPUT_BLOCKED:'Windows blocked input to the opened app.',DENIED:'Windows rejected input to the opened app.'})[status]||'Opened app is not ready for control: '+status);}

// Use the same Windows accessibility navigation for the embedded official website surface.
// An unavailable provider falls back to the original keys; no code enters streaming pages.

async function webItemNavigation(action){
 if(process.platform!=='win32'||!mainWindow||mainWindow.isDestroyed())return false;
 app.setAccessibilitySupportEnabled?.(true);
 if(!webNavigationSession){const handle=mainWindow.getNativeWindowHandle(),windowId=Number(handle.length===8?handle.readBigUInt64LE():handle.readUInt32LE());webNavigationSession=createLaunchSession({spawn,launcherPid:process.pid,target:{navigationWindow:windowId}}).then(session=>{session?.arm();return session;}).catch(()=>null);}
 const session=await webNavigationSession;if(!session){webNavigationSession=null;return false;}
 const status=await session.input(action);if(status==='UNAVAILABLE'){session.stop();webNavigationSession=null;}return status==='INPUT_OK';
}
async function systemMediaKey(action){
 if(!systemMediaSession)systemMediaSession=createLaunchSession({spawn,launcherPid:process.pid,target:{systemMedia:true}}).then(session=>{if(!session)throw Error('Windows media controls unavailable');session.arm();return session;}).catch(error=>{systemMediaSession=null;throw error;});
 const session=await systemMediaSession,status=await session.input(action);
 if(status!=='INPUT_OK'){session.stop();systemMediaSession=null;throw Error('Windows media controls unavailable');}return true;
}
function remoteController(){
 if(!remoteControllerPromise)remoteControllerPromise=createRemoteServer({directory:path.join(app.getPath('userData'),'remote-control'),onScreen:()=>remoteScreen.frame(),onSubtitles:()=>{nativePlayer?.remoteInput();return subtitleControls.snapshot();},onShortcuts:async()=>require('./remote-artwork.cjs').remoteArtwork(await mainWindow.webContents.executeJavaScript('remoteHomeSnapshot()'),(url,options)=>net.fetch(url,options)),onAction:async action=>{if(playerOverlay?.navigate(action.action))return true;if(action.action==='subtitle'){nativePlayer?.remoteInput();return subtitleControls.choose(action);}remotePlayback=true;nativePlayer?.remoteInput();mainWindow?.webContents.send('player:remote');
  if(action.action==='shortcut'){
   if((activeLaunch||remoteView)&&await returnHome(true)===false)return false;
   if(nativePlayer?.state().videoVisible)await nativePlayer.command({action:'back'});
   return mainWindow.webContents.executeJavaScript('remoteHomeActivate('+JSON.stringify(action.key)+')');
  }
  if(['volume-up','volume-down','play-pause'].includes(action.action)){
   if(activeLaunch?.kind==='streaming-host'&&action.action==='play-pause'){const status=await activeLaunch.input(action);if(status!=='INPUT_OK')throw openedControlError(status);return true;}
   if(nativePlayer?.state().current){if(action.action==='play-pause')return nativePlayer.command({action:'pause'});return nativePlayer.command({action:'volume',value:Math.max(0,Math.min(100,(nativePlayer.state().volume||0)+(action.action==='volume-up'?5:-5)))});}
   return systemMediaKey(action);
  }
  if(action.action==='menu'){if((activeLaunch||remoteView)&&await returnHome()===false)return false;if(nativePlayer?.state().videoVisible)await nativePlayer.command({action:'back'});mainWindow?.webContents.send('remote:action',action);return true;}
  if(action.action==='hide-pointer'){mainWindow?.webContents.send('remote:action',action);return true;}
  if(action.action.startsWith('screen-'))return remoteScreen.input(action);
  if(action.action==='home')return returnHome(true);
  if(photoViewerOpen){mainWindow?.webContents.send('remote:action',action);return true;}
  if(nativePlayer?.state().videoVisible){if(action.action==='up'||action.action==='down')return nativePlayer.command({action:'volume',value:Math.max(0,Math.min(100,(nativePlayer.state().volume||0)+(action.action==='up'?5:-5)))});if(action.action==='back')return nativePlayer.command({action:'back'});if(action.action==='ok')return nativePlayer.command({action:'pause'});if(action.action==='left'||action.action==='right')return nativePlayer.command({action:'seek',value:Math.max(0,(nativePlayer.state().time||0)+(action.action==='left'?-10:10))});}
  if(activeLaunch){const status=await activeLaunch.input(action);if(status!=='INPUT_OK')throw openedControlError(status);return true;}
  if(remoteView){
   const contents=remoteView.webContents;
   if(action.action==='back'){if(contents.canGoBack())contents.goBack();else return returnHome();return true;}
   const key={up:'Up',down:'Down',left:'Left',right:'Right',ok:'Enter'}[action.action];
   if(key){mainWindow.focus();contents.focus();if(action.spatial&&await webItemNavigation(action))return true;contents.sendInputEvent({type:'keyDown',keyCode:key});contents.sendInputEvent({type:'keyUp',keyCode:key});return true;}
   const bounds=remoteView.getBounds();
   remotePlayerPointer.x=Math.max(0,Math.min(bounds.width-1,remotePlayerPointer.x+(action.dx||0)));
   remotePlayerPointer.y=Math.max(0,Math.min(bounds.height-1,remotePlayerPointer.y+(action.action==='move'?action.dy||0:0)));
   const position={x:remotePlayerPointer.x,y:remotePlayerPointer.y};
   contents.focus();
   if(action.action==='move')contents.sendInputEvent({type:'mouseMove',...position});
   if(action.action==='click'){contents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...position});contents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...position});}
   if(action.action==='scroll')contents.sendInputEvent({type:'mouseWheel',deltaY:action.dy,deltaX:action.dx,...position});
   return true;
  }
  mainWindow?.webContents.send('remote:action',action);return true;
 }});
 return remoteControllerPromise;
}
let mainWindow=null, remoteView=null, runningScan=false;
let activeLaunch=null,returnHomePromise=null;
let homeOverlay=null,homeButtonSettings=normalizeButton();

// A single edge button returns to the existing window, preserving renderer navigation and scrolling.

function hideReturnButton(){if(homeOverlay&&!homeOverlay.isDestroyed())homeOverlay.hide()}
function showReturnButton(override){
 if(!screen?.getDisplayNearestPoint)return;
 const options=normalizeButton(override||{},homeButtonSettings);
 hideReturnButton();if(!options.enabled)return;
 if(homeOverlay&&!homeOverlay.isDestroyed())homeOverlay.destroy();
 const display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
 const bounds=buttonBounds(display.bounds,options);
 homeOverlay=new BrowserWindow({...bounds,show:false,frame:false,transparent:true,resizable:false,skipTaskbar:true,alwaysOnTop:true,focusable:false,hasShadow:false,webPreferences:{preload:path.join(__dirname,'home-button-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
 homeOverlay.setAlwaysOnTop(true,'screen-saver');
 homeOverlay.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 homeOverlay.webContents.on('will-navigate',event=>event.preventDefault());
 const overlay=homeOverlay;
 overlay.loadFile(path.join(__dirname,'home-button.html'),{query:{edge:options.edge}});
 attachEdgeReveal(overlay,screen,bounds,options.edge);
}

// In electron-builder portable mode, keep settings and indexes beside the executable.
if(process.env.PORTABLE_EXECUTABLE_DIR){const portableData=path.join(process.env.PORTABLE_EXECUTABLE_DIR,'RealMediaLauncherData');require('node:fs').mkdirSync(portableData,{recursive:true});app.setPath('userData',portableData)}
const supported=new Set([...imageExtensions,'mp3','flac','wav','m4a','aac','ogg','opus','wma','aiff','mp4','mkv','mov','avi','webm','m4v','wmv','mpeg','mpg','ts']);
const databasePath=()=>path.join(app.getPath('userData'),'scan-state.json');
async function readScanState(){try{return JSON.parse(await fs.readFile(databasePath(),'utf8'))}catch{return {}}}
async function writeScanState(data){const dst=databasePath();await fs.mkdir(path.dirname(dst),{recursive:true});const tmp=dst+'.tmp';await fs.writeFile(tmp,JSON.stringify(data));await fs.rename(tmp,dst)}
// Hide scrollbar chrome, not document scrolling. Applied after every navigation to
// an embedded site; local launcher CSS has an equivalent rule.
const invisibleScrollbarsCSS='* { scrollbar-width: none !important; } *::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none !important; }';
function hideEmbeddedScrollbars(contents){
 if(contents.isDestroyed())return;
 void contents.insertCSS(invisibleScrollbarsCSS,{cssOrigin:'user'}).catch(()=>{});
}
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
 activeLaunch?.stop();activeLaunch=null;
 hideReturnButton();closeRemote();mainWindow.show();mainWindow.setFullScreen(true);mainWindow.focus();
}

// Home closes the identified launch window normally before restoring the preserved launcher view.
// Save prompts and close refusals stay with the app; unrelated windows are never force-killed.

async function returnHome(altF4=false){
 mainWindow?.webContents.send('photo:close');photoViewerOpen=false;
 if(returnHomePromise)return returnHomePromise;
 returnHomePromise=(async()=>{
  if(nativePlayer?.state().current)await nativePlayer.command({action:'stop'});
  if(activeLaunch){
   const status=await activeLaunch.close(altF4?'ALT_F4':'CLOSE');
   if(status==='PENDING'||status==='DENIED'){
    dialog.showErrorBox('Application is still open',status==='PENDING'?'Complete any save or close confirmation in the opened app, then select Home again. If the app minimises to the tray instead of closing, use its Exit command.':'Windows denied the close request. Close the opened app manually, then return Home.');
    return false;
   }
   if(status!=='CLOSED')dialog.showErrorBox('Opened window could not be identified','Returning to the launcher. The opened app may still be running; close it manually.');
  }
  restore();return true;
 })();
 try{return await returnHomePromise}finally{returnHomePromise=null}
}
async function trackedLaunch(input,action,file){
 if(nativePlayer?.state().current)await nativePlayer.command({action:'stop'});
 activeLaunch?.stop();activeLaunch=null;
 const url=typeof input==='string'?input:input?.url||'';
 const embedded=!file&&isWebUrl(url)&&(typeof input==='string'||!input?.mode||input.mode==='same');
 const ownedStreaming=!file&&isWebUrl(url)&&input?.mode==='streaming';
 let session=null;
 if(process.platform==='win32'&&!embedded&&!ownedStreaming){
  let executable=input?.executable||url;
  if(/\.lnk$/i.test(executable)&&typeof shell.readShortcutLink==='function'){try{executable=shell.readShortcutLink(executable).target||executable}catch{}}
  const appId=input?.appId||'';
  const family=appId.includes('!')?appId.split('!')[0].replace(/_[^_]+$/,''):'';
  const protocol=url.match(/^([a-z][a-z0-9+.-]*):\/\//i)?.[1]||'';
  session=await createLaunchSession({spawn,launcherPid:process.pid,target:{executable,family,file:file||'',protocol,browser:isWebUrl(url)||/^(chrome|chrome_proxy|msedge)\.exe$/i.test(path.win32.basename(executable))}}).catch(()=>null);
 }
 try{
  const result=await action();
  session=result?.session||session;
  activeLaunch=session;
  session?.arm(result?.pid||0);
  if(!embedded&&!session&&process.platform==='win32')dialog.showErrorBox('Automatic close unavailable','The item opened, but its window could not be tracked. Home will return to the launcher; close this app manually.');
  showReturnButton(input?.homeButton);if(result?.session){const {session:privateSession,...publicResult}=result;return publicResult;}return result;
 }catch(error){session?.stop();throw error}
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
 view.webContents.on('did-finish-load',()=>hideEmbeddedScrollbars(view.webContents));
 // Popup requests stay in this same window. Some external login flows may require an external browser.
 view.webContents.setWindowOpenHandler(({url:next})=>{
  if(isWebUrl(next))queueMicrotask(()=>{if(remoteView===view&&!view.webContents.isDestroyed())void view.webContents.loadURL(next).catch(()=>{})});
  return {action:'deny'};
 });
 view.webContents.on('will-navigate',(event,next)=>{if(!isWebUrl(event.url||next))event.preventDefault()});
 view.webContents.on('will-redirect',(event,next)=>{if(!isWebUrl(event.url||next))event.preventDefault()});
 view.webContents.on('context-menu',(_event,params={})=>{
  if(params.isEditable){showTextEditMenu(view.webContents,params);return;}
  Menu.buildFromTemplate([
   {label:'Return Home',click:()=>void returnHome()},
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
// Native editing roles keep clipboard access in Electron and honour editable/selection flags.

function showTextEditMenu(contents,options={}){
 const flags=options.editFlags||{},secret=options.inputFieldType==='password';
 const template=[{role:'undo',enabled:!!flags.canUndo},{role:'redo',enabled:!!flags.canRedo},{type:'separator'},{role:'cut',enabled:!!flags.canCut&&!secret},{role:'copy',enabled:!!flags.canCopy&&!secret},{role:'paste',enabled:!!flags.canPaste},{role:'selectAll',enabled:!!flags.canSelectAll}];
 Menu.buildFromTemplate(template).popup({window:BrowserWindow.fromWebContents(contents)||mainWindow});
}

function createWindow(){mainWindow=new BrowserWindow({width:1360,height:820,show:false,backgroundColor:'#0c1018',autoHideMenuBar:true,fullscreen:true,icon:path.join(__dirname,'..','icons','icon-512.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false}});
 mainWindow.webContents.on('context-menu',(_event,params={})=>{if(params.isEditable)showTextEditMenu(mainWindow.webContents,params);});
 mainWindow.loadFile(path.join(__dirname,'..','index.html'));
 mainWindow.once('ready-to-show',()=>{mainWindow.show();mainWindow.setFullScreen(true);void updateController().startup().catch(()=>{});});
 mainWindow.on('resize',resizeRemote);
 mainWindow.webContents.setWindowOpenHandler(({url})=>{if(isWebUrl(url))void shell.openExternal(url);return {action:'deny'}});
 mainWindow.webContents.on('will-navigate',(e,url)=>{const next=e.url||url||'';if(!next.startsWith('file:')){e.preventDefault();if(isWebUrl(next))void shell.openExternal(next)}});
 mainWindow.on('closed',()=>{networkKeepalive.stop();closeRemote();if(homeOverlay&&!homeOverlay.isDestroyed())homeOverlay.destroy();mainWindow=null});
}
function requirePathInside(root,relative){const absolute=path.resolve(root,...relative.split('/'));const base=path.resolve(root);if(absolute!==base&&!absolute.startsWith(base+path.sep))throw Error('Invalid media path');return absolute}
async function findEdge(){
 if(process.platform!=='win32')return null;
 const roots=[process.env['PROGRAMFILES(X86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean);
 for(const root of roots){const target=path.join(root,'Microsoft','Edge','Application','msedge.exe');try{await fs.access(target);return target}catch{}}
 return null;
}
// Windows command-line arguments, using quotes to keep spaces within a single argument.
// No shell expansion is performed: switches are passed directly to the executable.
function parseArguments(input){
 if(typeof input!=='string'||input.length>8192)throw Error('Invalid arguments');
 const result=[];let i=0;
 while(i<input.length){
  while(/\s/.test(input[i]||'')&&i<input.length)i++;
  if(i>=input.length)break;
  let arg='',quoted=false,started=false;
  while(i<input.length){
   const ch=input[i];
   if(!quoted&&/\s/.test(ch))break;
   if(ch==='\\'){
    let j=i;while(input[j]==='\\')j++;
    const count=j-i;
    if(input[j]==='"'){
     arg+='\\'.repeat(Math.floor(count/2));
     if(count%2){arg+='"';i=j+1;started=true;continue}
     i=j;
    }else{arg+='\\'.repeat(count);i=j;started=true;continue}
   }
   if(input[i]==='"'){
    if(quoted&&input[i+1]==='"'){arg+='"';i+=2;started=true;continue}
    quoted=!quoted;i++;started=true;continue;
   }
   arg+=input[i++];started=true;
  }
  if(quoted)throw Error('Unclosed quote in application arguments');
  if(started)result.push(arg);
 }
 return result;
}
function windowsExecutablePath(raw){
 if(typeof raw!=='string'||raw.length>4096)throw Error('Invalid application path');
 const p=raw.trim().replace(/^"(.*)"$/,'$1');
 if(!/^(?:[A-Za-z]:[\\/]|\\\\).*\.(?:exe|lnk)$/i.test(p))throw Error('Enter an absolute Windows .exe or .lnk path');
 return p;
}
// Start the Windows helper before launching, so it can distinguish the new window
// from pre-existing Chrome/Edge windows. Its stdout protocol is READY/APPLIED/CLOSED.
async function prepareWindowMode(mode,executable){
 if(mode==='normal')return null;
 const effectiveMode=mode==='kiosk'?'fullscreen':mode;
 const helperPath=path.join(__dirname,'window-mode.ps1').replace(/app\.asar([\\/])/,'app.asar.unpacked$1');
 const helper=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',helperPath,'-Mode',effectiveMode,'-ProcessName',path.win32.basename(executable)],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore']});
 let buffer='',ready=false,settled=false,closed=false;
 let resolveReady;
 const waitReady=new Promise(resolve=>{resolveReady=resolve});
 const finishReady=ok=>{if(!settled){settled=true;resolveReady(ok)}};
 const watcher={
  child:helper,
  sendPid(pid){try{helper.stdin.write(String(pid)+'\n')}catch{}},
  stop(){closed=true;try{helper.kill()}catch{}},
  onClosed:null,
  onStatus:null
 };
 helper.stdout?.on('data',chunk=>{
  buffer+=String(chunk);
  let newline;
  while((newline=buffer.indexOf('\n'))!==-1){
   const line=buffer.slice(0,newline).trim();buffer=buffer.slice(newline+1);
   if(line==='READY'){ready=true;finishReady(true)}
   else if(line==='CLOSED'&&!closed){closed=true;watcher.onClosed?.()}
   else if(line==='NOT_FOUND'||line==='FOCUS_DENIED'){watcher.onStatus?.(line)}
  }
 });
 helper.once('error',()=>finishReady(false));
 helper.once('exit',()=>finishReady(false));
 // A slow or unavailable PowerShell helper must not prevent the app launching.
 const timeout=setTimeout(()=>finishReady(false),5000);
 const ok=await waitReady;clearTimeout(timeout);
 if(!ok){watcher.stop();return null}
 return watcher;
}
async function launch(input){
 // Older bridge callers supply a string; v0.4 also sends native target and arguments.
 const url=typeof input==='string'?input:input?.url;
 const mode=typeof input==='string'?'same':input?.mode||'same';
 if(typeof url!=='string'||url.length>4096)throw Error('Invalid shortcut');
 if(isWebUrl(url)){
  if(mode==='same')return openInsideLauncher(url);
  if(mode==='streaming'){
   if(process.platform!=='win32')throw Error('Windows streaming player requires Windows.');
   const executable=app.isPackaged?path.join(process.resourcesPath,'streaming','RealMedia.Streaming.exe'):path.join(__dirname,'../vendor/streaming/RealMedia.Streaming.exe');
   let host;host=await createStreamingHost({url,directory:path.join(app.getPath('userData'),'streaming-webview'),executable,spawn,bounds:mainWindow?.getBounds?.(),onClosed:()=>{if(activeLaunch===host&&!returnHomePromise)restore();}});
   return {type:'windows-streaming-webview2',pid:host.helperPid,session:host};
  }
  if(mode==='fullscreen'){
   const edge=await findEdge();
   if(!edge)throw Error('Microsoft Edge was not found. Choose Inside launcher or External normal.');
   // A normal Edge profile retains sign-ins. Kiosk mode is InPrivate and discards them on close.

   const watcher=await prepareWindowMode('fullscreen',edge);
   const child=spawn(edge,['--new-window','--start-fullscreen',url,'--no-first-run'],{shell:false,detached:false,stdio:'ignore',windowsHide:false});
   if(watcher){
    watcher.onClosed=()=>{if(!returnHomePromise)restore()};
    watcher.onStatus=status=>mainWindow?.webContents.send('shortcut:window-status',{status});
    watcher.sendPid(child.pid||0);
   }
   child.once('error',err=>{watcher?.stop();dialog.showErrorBox('Could not start Edge',String(err.message||err))});
   return {type:'external-fullscreen-edge',monitored:!!watcher,windowModeWatcherStarted:!!watcher,pid:child.pid};
  }
  if(mode==='new'){await shell.openExternal(url);return {type:'external-browser',monitored:false}}
  throw Error('Unknown website launch mode');
 }
 // Store activation survives package updates; existing versioned paths are resolved without accessing WindowsApps.

 let storeId=input?.appId;
 const nativeTarget=input?.executable||url;
 if(!storeId&&/[\\/]WindowsApps[\\/]/i.test(nativeTarget))storeId=storeIdFromPath(nativeTarget,await listStoreApps());
 if(input?.kind==='store'||storeId){
  if(process.platform!=='win32'||!validAppId(storeId))throw Error('Select an installed Store application.');
  const child=spawn('explorer.exe',['shell:AppsFolder\\'+storeId],{shell:false,windowsHide:true,stdio:'ignore'});
  child.once('error',err=>dialog.showErrorBox('Could not activate Store app',String(err.message||err)));
  return {type:'store-app',appId:storeId,monitored:false};
 }
 if(input?.kind==='local'||/^(?:[A-Za-z]:[\\/]|\\\\).*\.(?:exe|lnk)$/i.test(url)){
  if(process.platform!=='win32')throw Error('Local Windows application shortcuts require Windows');
  const executable=windowsExecutablePath(input?.executable||url);
  await fs.access(executable);
  const argumentsText=input?.arguments||'';
  const windowMode=input?.windowMode||'normal';
  if(!['normal','maximized','fullscreen','kiosk'].includes(windowMode))throw Error('Unknown application window mode');
  const workingDir=input?.cwd||'';
  if(/\.lnk$/i.test(executable)){
   if(argumentsText||workingDir)throw Error('Windows .lnk files already include their own arguments and working directory');
   let shortcutTarget=executable;
   if(windowMode!=='normal'&&typeof shell.readShortcutLink==='function'){try{shortcutTarget=shell.readShortcutLink(executable).target||executable}catch{}}
   const watcher=await prepareWindowMode(windowMode,shortcutTarget);
   const error=await shell.openPath(executable);
   if(error){watcher?.stop();throw Error(error)}
   if(watcher){watcher.onClosed=()=>{if(!returnHomePromise)restore()};watcher.sendPid(0)}
   return {type:'windows-shortcut',monitored:!!watcher,windowMode};
  }
  const args=parseArguments(argumentsText);
  // Chromium's --hide-scrollbars keeps scrolling available; some already-running
  // Chrome instances or apps may ignore flags passed through chrome_proxy.exe.
  if(/^(chrome|chrome_proxy|msedge)\.exe$/i.test(path.win32.basename(executable))&&!args.includes('--hide-scrollbars'))args.push('--hide-scrollbars');
  let cwd=path.win32.dirname(executable);
  if(workingDir){
   if(typeof workingDir!=='string'||!/^(?:[A-Za-z]:[\\/]|\\\\)/.test(workingDir))throw Error('Working directory must be an absolute Windows path');
   const stat=await fs.stat(workingDir);
   if(!stat.isDirectory())throw Error('Working directory does not exist');
   cwd=workingDir;
  }
  if(windowMode==='kiosk'){
   if(!/^(chrome|chrome_proxy|msedge)\.exe$/i.test(path.win32.basename(executable)))throw Error('Kiosk mode is only supported for Chrome/Edge executables');
   if(!args.includes('--kiosk'))args.push('--kiosk');
  }
  const watcher=await prepareWindowMode(windowMode,executable);
  const launchStarted=Date.now();
  const child=spawn(executable,args,{cwd,shell:false,detached:false,stdio:'ignore',windowsHide:false});
  if(watcher){
   watcher.onClosed=()=>{if(!returnHomePromise)restore()};
   watcher.onStatus=status=>mainWindow?.webContents.send('shortcut:window-status',{status});
   watcher.sendPid(child.pid||0);
  }else{child.once('exit',code=>{if(Date.now()-launchStarted>=4000){if(!returnHomePromise)restore()}else if(code)dialog.showErrorBox('Application exited during startup','The program exited with code '+code+'. Check its arguments or select the registered Store app.');})}
  child.once('error',err=>{watcher?.stop();dialog.showErrorBox('Could not start application',String(err.message||err))});
  return {type:'process',monitored:true,windowMode,windowModeWatcherStarted:!!watcher,pid:child.pid};
 }
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(url)){await shell.openExternal(url);return {type:'uri-handler',monitored:false}}
 throw Error('Use an HTTPS website, registered URI scheme or full .exe path');
}
async function scanFolder(opts){if(runningScan)throw Error('Another scan is running');runningScan=true;
 const root=path.resolve(opts.path), id=opts.id,started=Date.now(),state=await readScanState();
 const allowed=new Set([...supported,...(Array.isArray(opts.extraExtensions)?opts.extraExtensions:[]).filter(x=>typeof x==='string'&&/^[a-z0-9]{1,12}$/.test(x))]);
 try{
  const stat=await fs.stat(root);if(!stat.isDirectory())throw Error('Location is not a directory');
  const previous=state[id]||{};const continuing=previous.membershipVersion===1&&previous.root===root&&previous.full===!!opts.full&&previous.checkpoint;
  const checkpoint=continuing?previous.checkpoint:null;
  const allPaths=continuing?previous.allPaths||[]:[];
  const items=[];let lastPath=checkpoint, complete=true,count=0;
  // Stat a bounded group concurrently, preserving traversal order and resumable checkpoints.

  const traverse=async function*(dir,rel=''){
   const children=await fs.readdir(dir,{withFileTypes:true});children.sort((a,b)=>a.name.localeCompare(b.name,'en'));
   for(let offset=0;offset<children.length;offset+=32){
    const batch=await Promise.all(children.slice(offset,offset+32).map(async child=>{
     const relative=rel?rel+'/'+child.name:child.name,fullPath=path.join(dir,child.name);
     if(child.isSymbolicLink())return null;
     if(child.isDirectory())return {directory:true,relative,fullPath};
     if(!child.isFile()||!allowed.has(path.extname(child.name).slice(1).toLowerCase())||(checkpoint&&relative.localeCompare(checkpoint,'en')<=0))return null;
     const meta=await fs.stat(fullPath).catch(error=>{if(error.code==='ENOENT')return null;throw error});return meta?{relative,fullPath,name:child.name,meta}:null;
    }));
    for(const entry of batch){if(!entry)continue;if(entry.directory)yield* traverse(entry.fullPath,entry.relative);else yield entry}
   }
  };
  for await(const f of traverse(root)){
   if(checkpoint&&f.relative.localeCompare(checkpoint,'en')<=0)continue;
   // Idleness is determined by Windows, not by interaction with the launcher alone.
   if(opts.background&&powerMonitor.getSystemIdleTime()<45){complete=false;break}
   const meta=f.meta;
   allPaths.push(f.relative);
   if(opts.full||meta.mtimeMs>Number(opts.lastSync||0))items.push({path:f.relative,name:f.name,modified:meta.mtimeMs,size:meta.size});
   lastPath=f.relative;count++;
   if(count%1000===0){mainWindow?.webContents.send('folder:progress',{folderId:id,count});state[id]={root,full:!!opts.full,checkpoint:lastPath,allPaths,membershipVersion:1};await writeScanState(state);await new Promise(r=>setImmediate(r))}
  }
  if(complete){delete state[id]}else{state[id]={root,full:!!opts.full,checkpoint:lastPath,allPaths,membershipVersion:1}}
  await writeScanState(state);
  return {items,allPaths:complete?allPaths:[],reconciled:complete,started,complete,scanFull:!!opts.full,checkpoint:complete?null:lastPath};
 }finally{runningScan=false}
}
// v0.10: metadata extraction is isolated in the desktop main process.
// Only paths beneath the caller-supplied scanned folder are accessed.
let metadataModulePromise;
async function readMediaMetadata(root,relative){
 const filename=requirePathInside(root,relative);
 const ext=path.extname(filename).toLowerCase();
 if(imageExtensions.has(ext.slice(1)))return {};
 if(!supported.has(ext.slice(1)))throw Error('Unsupported media extension');
 try{
  metadataModulePromise ||= import('music-metadata');
  const mm=await metadataModulePromise;
  const info=await mm.parseFile(filename,{duration:false,maxMemoryAllocation:8*1024*1024});
  const common=info.common||{};
  const cover=mm.selectCover(common.picture);
  // Avoid writing huge embedded pictures into IndexedDB and backup JSON.
  const artwork=cover?.data?.length&&cover.data.length<=1000000&&/^image\/(?:jpeg|png|webp|gif)$/i.test(cover.format||'')
    ?`data:${cover.format};base64,${Buffer.from(cover.data).toString('base64')}`:null;
  return {title:common.title||null,artist:common.artist||null,albumArtist:common.albumartist||null,album:common.album||null,genre:(common.genre||[]).join(', '),trackNumber:common.track?.no||null,discNumber:common.disk?.no||null,year:common.year||null,artwork,duration:info.format?.duration||null,sourceChannels:info.format?.numberOfChannels||null,codec:info.format?.codec||null};
 }catch(e){return {warning:String(e?.message||e).slice(0,180)}}
}
const mediaArtwork=require('../media-artwork.js');
const seriesArtwork=require('./series-artwork.cjs').createSeriesArtwork(getJSON);
const musicReference=require('./music-reference.cjs').createMusicReference(getJSON);
let previousMusicBrainzRequest=0;
// Cache and coalesce provider requests so episodes and album tracks do not repeat the same network search.

const referenceCache=new Map();
let musicBrainzQueue=Promise.resolve(),musicBrainzLast=0;
async function getJSON(url,headers={}){
 const key=String(url),cached=referenceCache.get(key);
 if(cached&&cached.until>Date.now())return cached.promise;
 const perform=async()=>{const resp=await fetch(url,{headers,signal:AbortSignal.timeout(8500)});if(!resp.ok)throw Error(`Artwork provider HTTP ${resp.status}`);return resp.json()};
 let promise;if(new URL(url).hostname==='musicbrainz.org'){promise=musicBrainzQueue.then(async()=>{const wait=Math.max(0,1100-(Date.now()-musicBrainzLast));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));musicBrainzLast=Date.now();return perform()});musicBrainzQueue=promise.catch(()=>{});}else promise=perform();
 if(referenceCache.size>1000)referenceCache.clear();
 referenceCache.set(key,{promise,until:Date.now()+1800000});
 try{return await promise}catch(error){referenceCache.delete(key);throw error}
}
async function lookupSeriesReference(query,year){
 const data=await getJSON('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(query));
 const matches=data.map(x=>x.show).filter(show=>show.image?.medium&&mediaArtwork.confidentMatch(query,show.name,year,show.premiered?.slice(0,4)));
 if(matches.length!==1)return {reason:'No unique TV series title/year match. Refine the search title or year.'};
 const show=matches[0];
 return {confident:true,artwork:show.image.medium,title:show.name,year:show.premiered?.slice(0,4),description:String(show.summary||'').replace(/<[^>]*>/g,''),source:'TVmaze'};
}
const artworkResults=new Map();
async function lookupArtwork(query){
 const key=JSON.stringify([query.group,query.group==='music'?query.album:query.title,query.artist,query.year,query.tmdbKey]);
 const cached=artworkResults.get(key);if(cached&&cached.until>Date.now())return cached.promise;
 const promise=lookupArtworkUncached(query);if(artworkResults.size>500)artworkResults.clear();artworkResults.set(key,{promise,until:Date.now()+1800000});
 try{return await promise}catch(error){artworkResults.delete(key);throw error}
}
async function lookupArtworkUncached({title,artist='',album='',year=null,group,tmdbKey=''}){
 if(typeof title!=='string'||title.length>300||!['music','movies','series'].includes(group))throw Error('Invalid media lookup');
 if(group==='series'){const result=await seriesArtwork.search({title,year,tmdbKey});return result.best?{...result.best,confident:true,artwork:result.best.poster}:{...result,reason:'Choose the correct series artwork from the available matches.'}}
 const query=mediaArtwork.lookupTitle(title,group);if(query.length<3)return {reason:'Title too short to identify reliably'};
 if(group==='movies'||group==='series'){
  if(!tmdbKey){if(group==='series')return lookupSeriesReference(query,year);return {reason:'Enter a TMDB API key in Appearance to enable movie artwork; local video frames are available without a key'};}
  const endpoint=group==='movies'?'movie':'tv';
  const u=new URL(`https://api.themoviedb.org/3/search/${endpoint}`);
  u.searchParams.set('api_key',String(tmdbKey).slice(0,200));u.searchParams.set('query',query);u.searchParams.set('include_adult','false');
  if(year)u.searchParams.set(group==='movies'?'year':'first_air_date_year',String(year));
  const data=await getJSON(u);
  const matches=[];
  for(const result of (data.results||[]).slice(0,15)){
   const candidate=result.title||result.name;const date=result.release_date||result.first_air_date||'';
   if(!result.poster_path||!/^\/[a-zA-Z0-9/_-]+\.(jpg|png)$/i.test(result.poster_path))continue;
   if(mediaArtwork.confidentMatch(query,candidate,year,date.slice(0,4))||mediaArtwork.confidentMatch(query,result.original_title||result.original_name,year,date.slice(0,4)))matches.push({confident:true,artwork:'https://image.tmdb.org/t/p/w500'+result.poster_path,title:candidate,year:date.slice(0,4),description:result.overview||'',source:'TMDB'});
  }
  if(matches.length===1)return matches[0];
  if(matches.length>1)return {reason:'Multiple titles match. Refine the search title/year before applying artwork.'};
  if(group==='series')return lookupSeriesReference(query,year);
  return {reason:'No sufficiently confident TMDB title/year match. Edit the search title/year or use a video frame.'};
 }
 if(!album||!artist)return {reason:'Album and artist metadata are needed for reliable music artwork matching'};
 // MusicBrainz asks clients to keep to no more than one request per second.
 const wait=Math.max(0,1200-(Date.now()-previousMusicBrainzRequest));if(wait)await new Promise(r=>setTimeout(r,wait));previousMusicBrainzRequest=Date.now();
 const q=`release:${album.replace(/["\\]/g,' ')} AND artist:${artist.replace(/["\\]/g,' ')}`;
 const u=new URL('https://musicbrainz.org/ws/2/release/');u.searchParams.set('query',q);u.searchParams.set('fmt','json');u.searchParams.set('limit','5');
 const json=await getJSON(u,{'User-Agent':'RealMediaLauncher/0.10 (desktop media manager)'});
 const match=(json.releases||[]).find(r=>mediaArtwork.confidentMatch(album,r.title,null,null)&&r.id&&/^[a-f0-9-]{36}$/.test(r.id)&&(!year||!r.date||Math.abs(Number(r.date.slice(0,4))-Number(year))<=1));
 if(!match)return {reason:'No confident MusicBrainz album match'};
 return {confident:true,title:match.title,artwork:`https://coverartarchive.org/release/${match.id}/front-500`,source:'MusicBrainz / Cover Art Archive'};
}
app.whenReady().then(()=>{
 // A former release used Electron's default identity. Keep existing Start/taskbar links at their paths.

 if(process.platform==='win32'&&app.isPackaged&&!process.env.PORTABLE_EXECUTABLE_FILE){
  const roaming=process.env.APPDATA;
  void require('./windows-shortcuts.cjs').repairWindowsShortcuts({shell,executable:app.getPath('exe'),appId:WINDOWS_APP_ID,directories:roaming?[path.join(roaming,'Microsoft/Windows/Start Menu/Programs'),path.join(roaming,'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar')]:[]}).catch(error=>console.warn('Shortcut repair:',error.message));
 }
 if(protocol?.handle)protocol.handle('rml-photo',request=>photoSource.handle(request));
 ipcMain.handle('photo:open',(_,root,relative)=>photoSource.open(root,relative));
 ipcMain.handle('photo:release',(_,url)=>photoSource.release(url));
 ipcMain.handle('photo:active',(event,active)=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');photoViewerOpen=!!active;return true;});
 // Update IPC accepts only the launcher window, never remote sites or overlay windows.

 for(const [channel,method]of [['app:update-status','status'],['app:update-configure','configure'],['app:update-check','check'],['app:update-download','download'],['app:update-install','install']])ipcMain.handle(channel,(event,value)=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');return updateController()[method](value);});
 ipcMain.handle('app:tmdb-default',async()=>{try{const filename=app.isPackaged?path.join(process.resourcesPath,'defaults/tmdb.json'):path.join(__dirname,'../local-config/tmdb.json');return String(JSON.parse(await fs.readFile(filename,'utf8')).apiKey||'').trim();}catch{return '';}});
 ipcMain.handle('player:track-key',(event,key)=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');return playerOverlay?.navigate(key)===true;});
 ipcMain.handle('player-overlay:action',(event,value)=>{if(!playerOverlay)throw Error('Overlay unavailable');return playerOverlay.action(event.sender,value);});
 ipcMain.on?.('player-overlay:cursor',(event,point)=>playerOverlay?.refreshCursor(event.sender,point));
 ipcMain.on?.('player-overlay:shape',(event,rectangles)=>playerOverlay?.shape(event.sender,rectangles));
 ipcMain.handle('music:search',(_,query)=>musicReference(query));
 ipcMain.handle('player:local',event=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');remotePlayback=false;nativePlayer?.localInput();return true;});
 ipcMain.handle('player:configure',(_,value)=>playerController().configure(value));
 ipcMain.handle('player:command',(_,value)=>playerController().command(value));
 ipcMain.handle('player:play',async(_,value)=>{const filename=requirePathInside(value.root,value.relative);const [actual,root]=await Promise.all([fs.realpath(filename),fs.realpath(value.root)]);if(path.relative(root,actual).startsWith('..'+path.sep)||path.isAbsolute(path.relative(root,actual)))throw Error('Media resolves outside its source folder');if(!supported.has(path.extname(actual).slice(1).toLowerCase()))throw Error('Unsupported media type');activeLaunch?.stop();activeLaunch=null;closeRemote();hideReturnButton();return playerController().play({filename:actual,id:String(value.id||''),name:String(value.name||''),audio:!!value.audio});});
 ipcMain.handle('remote:status',async event=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');return (await remoteController()).status()});
 ipcMain.handle('remote:configure',async(event,value)=>{if(event.sender!==mainWindow?.webContents)throw Error('Launcher only');return (await remoteController()).configure(value)});
 ipcMain.handle('app:store-list',()=>listStoreApps());
 ipcMain.handle('home-button:settings',(_,value)=>{homeButtonSettings=normalizeButton(value);return homeButtonSettings});
 ipcMain.handle('home-button:hover',(event,expanded)=>{if(event.sender===homeOverlay?.webContents)homeOverlay.edgeShape?.(!!expanded)});
 ipcMain.handle('media:preview',(_,root,relative,seconds)=>createPreview(requirePathInside(root,relative),path.join(app.getPath('userData'),'thumbnail-cache'),nativeImage,seconds));
 ipcMain.handle('app:choose',async()=>{const result=await dialog.showOpenDialog(mainWindow,{properties:['openFile'],filters:[{name:'Windows applications and shortcuts',extensions:['exe','lnk']}]});return result.canceled?null:result.filePaths[0]});
 ipcMain.handle('folder:choose',async()=>{const result=await dialog.showOpenDialog(mainWindow,{properties:['openDirectory']});if(result.canceled)return null;return {path:result.filePaths[0],name:path.basename(result.filePaths[0])}});
 ipcMain.on?.('folder:keepalive',(event,paths)=>{if(event.sender===mainWindow?.webContents)networkKeepalive.update(paths);});
 ipcMain.handle('folder:scan',(_,options)=>scanFolder(options));
 ipcMain.handle('media:metadata',(_,root,relative)=>readMediaMetadata(root,relative));
 ipcMain.handle('media:series-search',(_,query)=>seriesArtwork.search(query));
 ipcMain.handle('media:series-details',(_,query)=>seriesArtwork.details(query));
 ipcMain.handle('media:artwork-search',(_,query)=>lookupArtwork(query));
 ipcMain.handle('media:open',async(_,root,relative)=>{const filename=requirePathInside(root,relative);return trackedLaunch({},async()=>{const err=await shell.openPath(filename);if(err)throw Error(err);return true},filename)});
 ipcMain.handle('shortcut:launch',(_,input)=>trackedLaunch(input,()=>launch(input)));
 ipcMain.handle('shortcut:home',()=>returnHome());
 ipcMain.handle('window:fullscreen',()=>{mainWindow?.setFullScreen(true)});
 ipcMain.handle('text:menu',async event=>{
  if(event.sender!==mainWindow?.webContents)return;
  const field=await event.sender.executeJavaScript(`(()=>{const e=document.activeElement;if(!e?.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]):not([type=submit]),textarea,[contenteditable=true]')||e.disabled)return null;return {inputFieldType:e.type,editFlags:{canUndo:!e.readOnly,canRedo:!e.readOnly,canCut:!e.readOnly&&e.selectionEnd>e.selectionStart,canCopy:e.selectionEnd>e.selectionStart,canPaste:!e.readOnly,canSelectAll:true}};})()`);
  if(field&&!event.sender.isDestroyed())showTextEditMenu(event.sender,field);
 });
 ipcMain.handle('window:exit',()=>app.quit());
 createWindow();
 if(process.pid)void remoteController().then(controller=>controller.start()).catch(error=>dialog.showErrorBox('Remote control unavailable',error.message));
 globalShortcut.register('Control+Alt+H',()=>void returnHome());
 globalShortcut.register('Control+Alt+X',()=>app.quit());
});
app.on('will-quit',()=>{void webNavigationSession?.then(session=>session?.stop()).catch(()=>{});void systemMediaSession?.then(session=>session.stop()).catch(()=>{});networkKeepalive.stop();playerOverlay?.stop();nativePlayer?.stop();void remoteControllerPromise?.then(controller=>controller.stop());activeLaunch?.stop();globalShortcut.unregisterAll();if(homeOverlay&&!homeOverlay.isDestroyed())homeOverlay.destroy()});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
