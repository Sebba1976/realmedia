'use strict';

// Exercise real launcher routing and the paired remote over TLS using disposable UI/data.

if(!process.versions.electron){const {spawn}=require('node:child_process'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.on('exit',code=>process.exitCode=code===0?0:1);}
else{
 const electron=require('electron'),{app,BrowserWindow,ipcMain,session}=electron,fs=require('node:fs/promises'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
 const root=path.resolve(__dirname,'..'),output=path.join(root,'.drm-tools/remote-navigation-verification');app.setPath('userData',path.join(output,'profile-'+Date.now()));let launcher,remote,server;const deadline=setTimeout(()=>app.exit(1),60000),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 app.whenReady().then(async()=>{
  await fs.mkdir(output,{recursive:true});const port=31000+Math.floor(Math.random()*1500),filename=path.join(root,'electron/main.cjs'),mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));const originalRequire=mod.require.bind(mod);
  const systemKeys=[];let systemArmed=0;
  mod.require=id=>id==='./launch-session.cjs'?{createLaunchSession:async options=>{assert.equal(options.target.systemMedia,true);return {arm(){systemArmed++;},input(action){systemKeys.push(action.action);return 'INPUT_OK';},stop(){}};}}:id==='electron'?{...electron,protocol:{registerSchemesAsPrivileged(){}},app:{setAppUserModelId:id=>assert.equal(id,'com.realapps.medialauncher'),getPath:()=>output,whenReady:()=>({then(){}}),on(){}}}:id==='./remote-server.cjs'?{createRemoteServer:options=>require('../electron/remote-server.cjs').createRemoteServer({...options,directory:path.join(output,'server-'+Date.now()),port,setupPort:port+1,discovery:false})}:originalRequire(id);
  mod._compile((await fs.readFile(filename,'utf8'))+'\nmodule.exports={remoteController,attach(win){mainWindow=win},setPlayer(player){nativePlayer=player},remoteScreen};',filename);const native=mod.exports;
  let editRequests=0;ipcMain.handle('text:menu',()=>{editRequests++;});
  const launched=[];ipcMain.handle('shortcut:launch',(_,value)=>{launched.push(value.url);return true;});
  const played=[];ipcMain.handle('app:tmdb-default',()=> '');ipcMain.handle('home-button:settings',()=>({}));ipcMain.handle('media:metadata',()=>({}));ipcMain.handle('media:preview',()=>({}));ipcMain.handle('player:configure',(_,value)=>value);ipcMain.handle('player:play',(_,value)=>{played.push(value.id);return true;});ipcMain.handle('player:local',()=>true);
  launcher=new BrowserWindow({show:false,width:1024,height:700,useContentSize:true,webPreferences:{preload:path.join(root,'electron/preload.cjs'),sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});native.attach(launcher);launcher.webContents.on('console-message',event=>{if(event.level==='error')console.log('LAUNCHER',event.message);});await launcher.loadFile(path.join(root,'index.html'));
  await launcher.webContents.executeJavaScript(`(async()=>{while(!db||!document.querySelector('#playerBar'))await new Promise(resolve=>setTimeout(resolve,20));autoScan=false;await savePreferences({autoScan});await put('folders',{id:'fixture',nativePath:${JSON.stringify(output)},name:'Fixture'});for(let i=0;i<80;i++)await put('files',{id:'file'+String(i).padStart(3,'0'),folderId:'fixture',path:'Movie '+i+'.mkv',name:'Movie '+String(i).padStart(3,'0')+'.mkv',group:'movies',metadataChecked:true});await reload();tab='movies';render();})()`);
  native.setPlayer({state:()=>({current:{audio:false},videoVisible:false}),remoteInput(){},command(){throw Error('Hidden video must not intercept navigation');}});
  server=await native.remoteController();await server.configure({enabled:true,pin:'1357'});const partition='navigation-'+Date.now();session.fromPartition(partition).setCertificateVerifyProc((request,callback)=>callback(request.hostname==='localhost'?0:-2));
  remote=new BrowserWindow({show:false,width:390,height:844,useContentSize:true,webPreferences:{partition,sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});remote.webContents.on('console-message',(_e,level,message)=>{if(level>=2)console.log('REMOTE',message);});await remote.loadURL('https://localhost:'+port);await remote.webContents.executeJavaScript("(async()=>{while(document.querySelector('#pair').hidden)await new Promise(resolve=>setTimeout(resolve,20));})()");await remote.webContents.executeJavaScript(`document.querySelector('#pin').value='1357';document.querySelector('#pair').requestSubmit()`);await delay(350);
  // Verify actual phone rendering, deterministic artwork, pad geometry and preference persistence in the paired shell.

  assert.equal(await remote.webContents.executeJavaScript(`!!document.querySelector('[data-action="play-pause"] svg')&&!document.querySelector('[data-action="play-pause"]').textContent.includes('⏯')`),true);
  await remote.webContents.executeJavaScript(`$('togglePad').click()`);
  for(const mode of ['dark','light','eink-color','eink-mono']){
   const state=await remote.webContents.executeJavaScript(`(()=>{$('remoteDisplay').value=${JSON.stringify(mode)};$('remoteDisplay').onchange();const pad=$('pad').getBoundingClientRect(),up=$('scrollUp').getBoundingClientRect(),down=$('scrollDown').getBoundingClientRect();return {mode:document.documentElement.dataset.display,background:getComputedStyle(document.documentElement).backgroundColor,border:getComputedStyle($('scrollUp')).borderTopWidth,beside:up.left>=pad.right&&down.top>=up.bottom&&down.right<=innerWidth,token:!!localStorage.getItem('realMediaRemoteToken')};})()`);
   assert.equal(state.mode,mode);assert.equal(state.beside,true);assert.equal(state.token,true);assert.equal(state.background,mode==='dark'?'rgb(11, 16, 32)':mode==='light'?'rgb(245, 247, 251)':'rgb(255, 255, 255)');if(mode.startsWith('eink-'))assert.equal(state.border,'2px');
   await remote.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
   await fs.writeFile(path.join(output,'remote-'+mode+'.png'),(await remote.webContents.capturePage()).toPNG());
  }
  await remote.reload();await delay(500);assert.equal(await remote.webContents.executeJavaScript('document.documentElement.dataset.display'),'eink-mono');assert.equal(await remote.webContents.executeJavaScript('isConnected'),true);
  await remote.webContents.executeJavaScript(`$('remoteDisplay').value='dark';$('remoteDisplay').onchange()`);
  const press=async action=>{await remote.webContents.executeJavaScript(`document.querySelector('[data-action=${action}]').click()`);await delay(120);};const selected=()=>launcher.webContents.executeJavaScript('document.activeElement.dataset.id');
  const videoCommands=[];let remoteVideoVisible=true;native.setPlayer({state:()=>({current:{id:'file000',audio:false},videoVisible:remoteVideoVisible}),remoteInput(){},command(value){videoCommands.push(value.action);remoteVideoVisible=false;return true;}});
  await press('back');assert.equal(videoCommands.at(-1),'back','Paired remote Back reaches the video pause/back command');
  native.setPlayer({state:()=>({current:{audio:false},videoVisible:false}),remoteInput(){},command(){throw Error('Hidden video must not intercept navigation');}});
  await press('right');assert.equal(await selected(),'file000');await press('right');assert.equal(await selected(),'file001');await press('down');assert.notEqual(await selected(),'file001');await press('up');assert.equal(await selected(),'file001');await press('left');assert.equal(await selected(),'file000');await press('ok');assert.equal(played.at(-1),'file000');
  await press('up');assert.equal(await launcher.webContents.executeJavaScript('document.activeElement.dataset.tab'),'movies');
  await press('right');await press('ok');assert.equal(await launcher.webContents.executeJavaScript('tab'),'series');
  await press('left');await press('ok');assert.equal(await launcher.webContents.executeJavaScript('tab'),'movies');
  await launcher.webContents.executeJavaScript(`document.querySelector('.tile').focus()`);launcher.webContents.sendInputEvent({type:'keyDown',keyCode:'Up'});launcher.webContents.sendInputEvent({type:'keyUp',keyCode:'Up'});await delay(100);assert.equal(await launcher.webContents.executeJavaScript('document.activeElement.dataset.tab'),'movies');
  await remote.webContents.executeJavaScript(`document.querySelector('#launcherMenu').click()`);await delay(150);assert.equal(await launcher.webContents.executeJavaScript(`!$('drawer').hidden&&$('drawer').querySelector('button[data-action]').dataset.action==='exit'`),true);
  await launcher.webContents.executeJavaScript(`closeAll();handleRemoteAction({action:'move',dx:1,dy:1});`);
  await remote.webContents.executeJavaScript(`$('togglePad').click();$('togglePad').click()`);await delay(150);assert.equal(await launcher.webContents.executeJavaScript(`pointerDot.hidden&&getComputedStyle($('menuBtn')).cursor==='none'`),true);
  launcher.webContents.sendInputEvent({type:'mouseMove',x:20,y:20});await delay(80);assert.equal(await launcher.webContents.executeJavaScript(`document.body.classList.contains('remote-pointer-hidden')`),false,'A real local mouse move restores the launcher cursor');
  await launcher.webContents.executeJavaScript(`(async()=>{await put('shortcuts',{id:'art-fixture',type:'shortcut',kind:'web',name:'Portrait logo',url:'https://example.org',tileColor:'#b08040',logo:'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="50" height="200"><rect width="50" height="200" fill="red"/></svg>'});homePins=RealMediaHome.setPinned(homePins,homeKey('shortcut','art-fixture'),true);await reload();tab='home';render();})()`);
  assert.equal(await launcher.webContents.executeJavaScript(`!!document.querySelector('.tile[data-kind=shortcut]')&&document.querySelector('.tile[data-kind=shortcut] p')===null`),true);
  await launcher.webContents.executeJavaScript(`const art=document.querySelector('.art');const img=document.createElement('img');img.src='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="50" height="200"><rect width="50" height="200" fill="red"/></svg>';art.replaceChildren(img);`);await delay(100);
  assert.equal(await launcher.webContents.executeJavaScript(`(()=>{const i=document.querySelector('.art img'),a=i.parentElement.getBoundingClientRect(),r=i.getBoundingClientRect();return getComputedStyle(i).objectFit==='contain'&&r.height<=a.height&&r.width<=a.width;})()`),true);
  await fs.writeFile(path.join(output,'fitted-tile.png'),(await launcher.webContents.capturePage()).toPNG());
  // The phone's Home view copies actual artwork/styles and sends only a pinned item key.

  await remote.webContents.executeJavaScript(`document.querySelector('#remoteTitle').click();document.querySelector('#showShortcuts').click();`);await delay(400);
  assert.equal(await remote.webContents.executeJavaScript(`document.querySelectorAll('#shortcutTiles .remote-shortcut').length`),1);
  assert.equal(await remote.webContents.executeJavaScript(`document.querySelector('#connectionPanel').hidden&&document.querySelector('#status').hidden`),true);
  assert.equal(await remote.webContents.executeJavaScript(`document.querySelector('#shortcutTiles img').src.startsWith('data:image/png;base64,')`),true);
  assert.equal(await remote.webContents.executeJavaScript(`document.querySelector('#shortcutTiles h3').textContent`),'Portrait logo');
  assert.equal(await remote.webContents.executeJavaScript(`(()=>{const img=document.querySelector('#shortcutTiles img');return img.naturalHeight>img.naturalWidth&&getComputedStyle(img).objectFit==='contain';})()`),true);
  await fs.writeFile(path.join(output,'phone-shortcuts.png'),(await remote.webContents.capturePage()).toPNG());
  await remote.webContents.executeJavaScript(`document.querySelector('#shortcutsBack').click()`);assert.equal(await remote.webContents.executeJavaScript(`!document.querySelector('#controls').hidden`),true);
  await remote.webContents.executeJavaScript('showShortcuts()');await remote.webContents.executeJavaScript(`document.querySelector('#shortcutTiles button').click()`);await delay(200);
  assert.deepEqual(launched,['https://example.org']);assert.equal(await remote.webContents.executeJavaScript(`document.querySelector('#shortcutsSection').hidden&&!document.querySelector('#controls').hidden`),true);
  const mediaCommands=[];let volume=50;native.setPlayer({state:()=>({current:{audio:true},volume,videoVisible:false}),remoteInput(){},command:value=>{mediaCommands.push(value);if(value.action==='volume')volume=value.value;return true;}});
  await press('volume-up');await press('volume-down');await press('play-pause');assert.equal(volume,50);assert.deepEqual(mediaCommands.map(value=>value.action),['volume','volume','pause']);
  native.setPlayer({state:()=>({current:null,videoVisible:false}),remoteInput(){}});
  await press('volume-down');await press('play-pause');assert.equal(systemArmed,1);assert.deepEqual(systemKeys,['volume-down','play-pause']);
  // Real mouse and touch input reach text-edit menus without changing the field value.
  launcher.webContents.on('context-menu',(_event,params)=>{if(params.isEditable)editRequests++;});
  await launcher.webContents.executeJavaScript(`showModal('Editing test','<input id="editFixture" value="Keep this text">')`);
  const field=await launcher.webContents.executeJavaScript(`(()=>{const r=$('editFixture').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  launcher.webContents.sendInputEvent({type:'mouseDown',button:'right',clickCount:1,...field});launcher.webContents.sendInputEvent({type:'mouseUp',button:'right',clickCount:1,...field});await delay(100);assert.ok(editRequests>=1,'Right click offers an editing menu');const beforeHold=editRequests;
  launcher.webContents.debugger.attach('1.3');await launcher.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...field}]});await delay(750);await launcher.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(100);launcher.webContents.debugger.detach();assert.ok(editRequests>beforeHold,'Touch hold offers an editing menu');assert.equal(await launcher.webContents.executeJavaScript(`$('editFixture').value`),'Keep this text');
  await launcher.webContents.executeJavaScript(`closeAll();tab='movies';render();`);
  await launcher.webContents.executeJavaScript(`closeAll();for(let i=0;i<12;i++)handleRemoteAction({action:'down'});`);assert.ok(await launcher.webContents.executeJavaScript('scrollY>0'),'Arrows scroll off-screen grid rows into view');await launcher.webContents.executeJavaScript('scrollTo(0,0)');
  await remote.webContents.executeJavaScript(`window.fullscreenRequest=$('mirrorSection').requestFullscreen;$('mirrorSection').requestFullscreen=()=>Promise.reject(new Error('Exercise viewport fallback'));document.querySelector('#toggleMirror').click()`);await delay(650);assert.ok(await remote.webContents.executeJavaScript('mirrorFrame&&document.querySelector("#mirrorImage").naturalWidth>0'));
  assert.equal(await remote.webContents.executeJavaScript(`(()=>{const r=$('mirrorSurface').getBoundingClientRect(),c=$('closeMirror').getBoundingClientRect();return r.x===0&&r.y===0&&Math.abs(r.width-innerWidth)<1&&Math.abs(r.height-innerHeight)<1&&getComputedStyle($('remoteHeader')).display==='none'&&c.width<=44&&c.top<30&&getComputedStyle($('mirrorReset')).display==='none';})()`),true,'Mirror fills the viewport with a small close button');
  await remote.webContents.executeJavaScript(`window.originalFetch=window.fetch;window.failFrame=true;window.fetch=(url,options)=>{if(url==='/api/screen'&&window.failFrame){window.failFrame=false;return Promise.reject(new TypeError('Dropped preview frame'));}return window.originalFetch(url,options);};true`);await delay(900);
  assert.equal(await remote.webContents.executeJavaScript('mirrorOpen&&isConnected&&document.querySelector("#connectionPanel").hidden'),true,'A dropped preview frame keeps the mirror and controls session open');
  await remote.webContents.executeJavaScript('window.fetch=window.originalFetch;true');
  const point=await launcher.webContents.executeJavaScript(`(()=>{const r=document.querySelector('[data-id="file002"]').getBoundingClientRect();return {x:(r.x+r.width/2)/innerWidth,y:(r.y+r.height/2)/innerHeight};})()`);
  const tapPoint=await remote.webContents.executeJavaScript(`(()=>{const image=document.querySelector('#mirrorImage'),r=image.getBoundingClientRect(),s=Math.min(r.width/image.naturalWidth,r.height/image.naturalHeight);return {x:r.left+(r.width-image.naturalWidth*s)/2+image.naturalWidth*s*${point.x},y:r.top+(r.height-image.naturalHeight*s)/2+image.naturalHeight*s*${point.y}};})()`);
  remote.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,x:Math.round(tapPoint.x),y:Math.round(tapPoint.y)});remote.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,x:Math.round(tapPoint.x),y:Math.round(tapPoint.y)});await delay(200);assert.equal(played.at(-1),'file002','A tap on the preview activates that file');
  const center=await remote.webContents.executeJavaScript(`(()=>{const r=document.querySelector('#mirrorImage').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);remote.webContents.debugger.attach('1.3');
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:center.x-10,y:center.y},{id:2,x:center.x+10,y:center.y}]});await delay(40);
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:center.x-10,y:center.y-70},{id:2,x:center.x+10,y:center.y-70}]});await delay(100);await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(300);assert.ok(await launcher.webContents.executeJavaScript('scrollY>0'),'Two-finger slide scrolls the launcher');assert.equal(played.length,2,'A two-finger gesture must not become an accidental tap');
  // Pinching magnifies the local preview without scrolling or clicking the launcher.
  await launcher.webContents.executeJavaScript('scrollTo(0,0)');
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:center.x-30,y:center.y},{id:2,x:center.x+30,y:center.y}]});
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:center.x-70,y:center.y},{id:2,x:center.x+70,y:center.y}]});await delay(80);
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(100);
  assert.ok(await remote.webContents.executeJavaScript('mirrorZoom>2&&mirrorZoom<=4'));assert.equal(await launcher.webContents.executeJavaScript('scrollY'),0);assert.equal(played.length,2);
  assert.ok(await remote.webContents.executeJavaScript(`(()=>{const i=$('mirrorImage'),r=i.getBoundingClientRect(),p=mirrorPosition(r.left+r.width/2,r.top+r.height/2);return Math.abs(p.x-.5)<.001&&Math.abs(p.y-.5)<.001;})()`),'Zoomed coordinates map to the same source point');
  // A third contact participates in zoom, and pinch-in returns toward fitted size.
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:center.x-80,y:center.y},{id:2,x:center.x+80,y:center.y},{id:3,x:center.x,y:center.y+80}]});
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:center.x-40,y:center.y},{id:2,x:center.x+40,y:center.y},{id:3,x:center.x,y:center.y+40}]});await delay(80);
  await remote.webContents.debugger.sendCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await remote.webContents.executeJavaScript('mirrorZoom>=1&&mirrorZoom<1.5'));
  await remote.webContents.executeJavaScript(`$('mirrorReset').click()`);assert.equal(await remote.webContents.executeJavaScript('mirrorZoom'),1);
  remote.webContents.debugger.detach();
  await fs.writeFile(path.join(output,'mirror-phone.png'),(await remote.webContents.capturePage()).toPNG());
  remote.setContentSize(844,390);await delay(150);await fs.writeFile(path.join(output,'mirror-landscape.png'),(await remote.webContents.capturePage()).toPNG());
  assert.equal(await remote.webContents.executeJavaScript(`(()=>{const r=$('mirrorSurface').getBoundingClientRect();return Math.abs(r.width-innerWidth)<1&&Math.abs(r.height-innerHeight)<1;})()`),true,'Landscape also fills the viewport');
  await remote.webContents.executeJavaScript(`$('mirrorSection').requestFullscreen=window.fullscreenRequest;$('mirrorSection').requestFullscreen()`,true);await delay(120);
  assert.equal(await remote.webContents.executeJavaScript(`document.fullscreenElement===$('mirrorSection')`),true,'A user gesture enters browser-native full-screen');
  await remote.webContents.executeJavaScript('document.exitFullscreen()');await delay(120);
  assert.equal(await remote.webContents.executeJavaScript('mirrorOpen'),false,'Leaving native full-screen returns to remote controls');
  await remote.webContents.executeJavaScript(`$('toggleMirror').click()`);await delay(150);
  await remote.webContents.executeJavaScript(`$('closeMirror').click()`);assert.equal(await remote.webContents.executeJavaScript('mirrorOpen'),false);assert.equal(await remote.webContents.executeJavaScript(`getComputedStyle($('remoteHeader')).display!=='none'&&!$('controls').hidden`),true);
  await server.configure({enabled:true,revoke:true});await remote.webContents.executeJavaScript('connect()');assert.equal(await remote.webContents.executeJavaScript('document.querySelector("#pair").hidden'),false);
  console.log('PASS arrows to tabs/screen changes, keyboard navigation, shared menu/Close placement, pointer hide, fitted art/compact labels, real mirror taps, two-finger scroll, pinch zoom/in/out with three contacts, coordinate mapping, reset, close/revocation');remote.destroy();launcher.destroy();await server.stop();clearTimeout(deadline);app.exit(0);
 }).catch(async error=>{console.error(error.stack);remote?.destroy();launcher?.destroy();await server?.stop();clearTimeout(deadline);app.exit(1);});
}
