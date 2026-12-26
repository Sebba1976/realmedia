'use strict';
// Mock the Electron main-process boundary to exercise launch-mode routing without Electron installed.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {EventEmitter}=require('node:events');

async function setup(){
 let remoteOptions,streamingOptions;
 const handlers=new Map(), opened=[], openedPaths=[], processes=[], windows=[], views=[], added=[], removed=[], menus=[], sessions=[];
 const shell={openExternal:async url=>{opened.push(url)},openPath:async target=>{openedPaths.push(target);return ''}};
 class FakeContents extends EventEmitter{
  constructor(){super();this.closed=false;this.urls=[];this.messages=[];this.insertedCSS=[];}
  isDestroyed(){return this.closed}
  close(){this.closed=true}
  async insertCSS(css,opts){this.insertedCSS.push({css,opts});return "css-key"}
  setWindowOpenHandler(fn){this.openHandler=fn}
  async loadURL(url){this.urls.push(url)}
  loadFile(file){this.file=file}
  send(channel,payload){this.messages.push({channel,payload})}
  focus(){this.focused=true}
  sendInputEvent(value){(this.inputEvents||=[]).push(value)}
 }
 class FakeWindow extends EventEmitter{
  static fromWebContents(){return windows[0]}
  constructor(options){super();this.options=options;this.webContents=new FakeContents();this.contentView={addChildView(view){added.push(view)},removeChildView(view){removed.push(view)}};windows.push(this);this.destroyed=false;this.fullScreen=false;}
  loadFile(file){this.webContents.loadFile(file)}
  isDestroyed(){return this.destroyed}
  getContentSize(){return [1360,820]}
  setFullScreen(value){this.fullScreen=value}
  show(){this.shown=true}
  focus(){this.focused=true}
  getNativeWindowHandle(){const handle=Buffer.alloc(8);handle.writeBigUInt64LE(123n);return handle}
 }
 class FakeView{
  constructor(options){this.options=options;this.webContents=new FakeContents();views.push(this)}
  setBackgroundColor(color){this.background=color}
  setBounds(bounds){this.bounds=bounds}
 }
 const electron={
  app:{setAppUserModelId:id=>assert.equal(id,'com.realapps.medialauncher'),whenReady:()=>Promise.resolve(),on(){},quit(){},getPath:()=>'/tmp/test-rml'},
  BrowserWindow:FakeWindow,WebContentsView:FakeView,
  ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},
  dialog:{showOpenDialog:async()=>({canceled:true}),showErrorBox(){}},shell,
  Menu:{buildFromTemplate:(items)=>{menus.push(items);return {popup(){}}}},
  globalShortcut:{register:()=>true,unregisterAll(){}},
  powerMonitor:{getSystemIdleTime:()=>99}
 };
 const spawn=(exe,args,options)=>{
  const child=new EventEmitter();child.pid=processes.length+100;child.kill=()=>{child.killed=true};
  child.stdin={writes:[],write(value){this.writes.push(value)}};
  child.stdout=new EventEmitter();
  processes.push({exe,args,options,child});
  if(exe==='powershell.exe')queueMicrotask(()=>child.stdout.emit('data',Buffer.from('READY\n')));
  return child;
 };
 const source=fs.readFileSync(path.join(__dirname,'..','electron','main.cjs'),'utf8');
 const processShim={platform:'win32',env:{ProgramFiles:'C:/Program Files'}};
 vm.runInNewContext(source,{
  require:(id)=>{
   if(id==='electron')return electron;
   if(id==='./streaming-host.cjs')return {createStreamingHost:async options=>{streamingOptions=options;return {kind:'streaming-host',helperPid:456,arm(){},stop(){},input:async()=> 'INPUT_OK',close:async()=> 'CLOSED'};}};
   if(id==='./launch-session.cjs')return {createLaunchSession:async options=>{const session={options,status:'CLOSED',closeCalls:0,arm(pid){this.pid=pid},stop(){this.stopped=true},async input(value){this.lastInput=value;return 'INPUT_OK'},async close(command){this.command=command;this.closeCalls++;return this.status}};sessions.push(session);return session}};
   if(id==='./remote-server.cjs')return {createRemoteServer:async options=>{remoteOptions=options;return {status:()=>({enabled:false}),stop:async()=>{}}}};
   if(id.startsWith('./'))return require(path.join(__dirname,'..','electron',id));
   if(id==='node:child_process')return {spawn};
   if(id==='node:fs/promises')return {...require(id),access:async file=>{if(file.endsWith('msedge.exe')||file.endsWith('.exe')||file.endsWith('.lnk'))return;throw Error('missing')}};
   return require(id);
  },
  __dirname:path.join(__dirname,'..','electron'),process:processShim,
  URL,queueMicrotask,setImmediate,Date,console,setTimeout,clearTimeout,
 },{filename:'main.cjs'});
 await new Promise(resolve=>setImmediate(resolve));
 return {handlers,opened,openedPaths,processes,windows,views,added,removed,menus,sessions,getRemote:()=>remoteOptions,getStreaming:()=>streamingOptions};
}

test('remote settings require the launcher and remote Home requests Alt-F4 on the tracked app',async()=>{
 const env=await setup();
 await assert.rejects(env.handlers.get('remote:status')({sender:{}}),/Launcher only/);
 await env.handlers.get('remote:status')({sender:env.windows[0].webContents});
 await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 await env.getRemote().onAction({action:'left'});assert.equal(env.sessions[0].lastInput.action,'left');
 await env.getRemote().onAction({action:'home'});assert.equal(env.sessions[0].command,'ALT_F4');assert.equal(env.windows[0].focused,true);
});

test('TV direction preferences reach only the active external app session',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 await env.getRemote().onAction({action:'right',spatial:true});assert.equal(env.sessions[0].lastInput.spatial,true);
 await env.getRemote().onAction({action:'up',spatial:false});assert.equal(env.sessions[0].lastInput.spatial,false);
 await env.getRemote().onAction({action:'home'});assert.equal(env.sessions[0].command,'ALT_F4');
});

test('embedded TV navigation stays pinned to its own window and falls back to native keys',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});await env.handlers.get('shortcut:launch')({}, {url:'https://example.org',mode:'same'});
 const contents=env.views[0].webContents;
 await env.getRemote().onAction({action:'right',spatial:true});assert.equal(env.sessions[0].options.target.navigationWindow,123);assert.equal(env.sessions[0].lastInput.action,'right');assert.equal(contents.inputEvents,undefined);
 env.sessions[0].input=async()=> 'INPUT_FALLBACK';await env.getRemote().onAction({action:'down',spatial:true});assert.deepEqual(contents.inputEvents.map(event=>event.keyCode),['Down','Down']);
 await env.getRemote().onAction({action:'left',spatial:false});assert.equal(env.sessions.length,1);assert.equal(contents.inputEvents.at(-1).keyCode,'Left');
 await env.getRemote().onAction({action:'ok'});assert.equal(contents.inputEvents.at(-1).keyCode,'Enter');
});

test('streaming mode uses an owned private host without exposing its session over IPC',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});const result=await env.handlers.get('shortcut:launch')({}, {url:'https://tv.apple.com',mode:'streaming'});
 assert.equal(result.type,'windows-streaming-webview2');assert.equal(result.session,undefined);assert.equal(env.sessions.length,0);assert.equal(env.getStreaming().url,'https://tv.apple.com');
 await env.getRemote().onAction({action:'play-pause'});assert.equal(env.sessions.length,0,'Play/pause stays with owned media instead of a global media-key helper');assert.equal(await env.getRemote().onAction({action:'home'}),true);
});

test('native input refusals report the actual focus/target reason',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 env.sessions[0].input=async()=> 'FOCUS_DENIED';await assert.rejects(env.getRemote().onAction({action:'right'}),/could not focus/);
 env.sessions[0].input=async()=> 'TARGET_UNAVAILABLE';await assert.rejects(env.getRemote().onAction({action:'right'}),/no longer available/);
});

test('subtitle status is unavailable without a local video and only the launcher may route track keys',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});assert.equal(env.getRemote().onSubtitles().available,false);
 assert.equal(env.handlers.get('player:track-key')({sender:env.windows[0].webContents},'down'),false);assert.throws(()=>env.handlers.get('player:track-key')({sender:{}},'ok'),/Launcher only/);
});

test('Home closes the tracked launch before restoring the launcher',async()=>{
 const env=await setup();
 await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 const session=env.sessions[0];
 assert.equal(session.pid,env.processes[0].child.pid);
 assert.equal(await env.handlers.get('shortcut:home')(),true);
 assert.equal(session.closeCalls,1);
 assert.equal(session.stopped,true);
 assert.equal(env.windows[0].focused,true);
});

test('Home leaves a save prompt open and allows another close attempt',async()=>{
 const env=await setup();
 await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 const session=env.sessions[0];session.status='PENDING';
 assert.equal(await env.handlers.get('shortcut:home')(),false);
 assert.equal(env.windows[0].focused,undefined);
 assert.equal(session.stopped,undefined);
 session.status='CLOSED';
 assert.equal(await env.handlers.get('shortcut:home')(),true);
 assert.equal(session.closeCalls,2);
});

test('invalid launches discard their tracker without closing another window',async()=>{
 const env=await setup();
 await assert.rejects(env.handlers.get('shortcut:launch')({}, {url:'javascript:alert(1)'}));
 assert.equal(env.sessions[0].stopped,true);
 assert.equal(env.sessions[0].closeCalls,0);
});

test('opened files use the same close-before-Home session',async()=>{
 const env=await setup();
 await env.handlers.get('media:open')({},'/fixture','Movie.mp4');
 assert.equal(env.sessions.length,1);
 assert.ok(env.sessions[0].options.target.file.endsWith('Movie.mp4'));
 assert.equal(await env.handlers.get('shortcut:home')(),true);
 assert.equal(env.sessions[0].closeCalls,1);
});

test('same mode embeds inside the existing fullscreen window, preserving home',async()=>{
 const env=await setup();
 const result=await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'same'});
 assert.equal(result.type,'inside-launcher');
 assert.equal(env.windows.length,1);
 assert.equal(env.views.length,1);
 assert.deepEqual(env.opened,[]);
 assert.equal(env.views[0].webContents.urls[0],'https://example.org');
 assert.equal(env.views[0].options.webPreferences.sandbox,true);
 assert.equal(env.views[0].options.webPreferences.nodeIntegration,false);
 assert.equal(env.views[0].options.webPreferences.preload,undefined);
 assert.equal(env.views[0].options.webPreferences.partition,'persist:streaming-sites');
 assert.equal(env.windows[0].fullScreen,true);
 assert.equal(env.views[0].bounds.y,86);
 assert.equal(env.views[0].webContents.openHandler({url:'https://example.org/another'}).action,'deny');
 await env.handlers.get('shortcut:home')();
 assert.equal(env.removed.length,1);
 assert.equal(env.views[0].webContents.closed,true);
 assert.equal(env.windows[0].focused,true);
});

test('external normal mode uses normal browser, not embedded view',async()=>{
 const env=await setup();
 const result=await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'new'});
 assert.equal(result.type,'external-browser');
 assert.deepEqual(env.opened,['https://example.org']);
 assert.equal(env.views.length,0);
 assert.equal(env.processes.length,0);
});

// Registered app activation must not depend on a versioned executable path or follow explorer's early exit.

test('Store shortcuts activate a validated stable app ID through Windows',async()=>{
 const env=await setup();
 const appId='SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify';
 const result=await env.handlers.get('shortcut:launch')(null,{kind:'store',appId,url:'shell:AppsFolder\\'+appId});
 assert.equal(result.type,'store-app');
 assert.equal(result.monitored,false);
 assert.equal(env.processes[0].exe,'explorer.exe');
 assert.deepEqual(Array.from(env.processes[0].args),['shell:AppsFolder\\'+appId]);
 env.processes[0].child.emit('exit',0);
 assert.equal(env.windows[0].focused,undefined);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'store',appId:'bad!App & calc',url:'store'}),/Select an installed/);
});

test('external fullscreen uses a normal persistent Edge window and native F11 helper',async()=>{
 const env=await setup();
 const result=await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'fullscreen'});
 assert.equal(result.type,'external-fullscreen-edge');
 assert.equal(env.processes.length,2);
 assert.equal(env.processes[0].exe,'powershell.exe');assert.ok(env.processes[0].args.includes('fullscreen'));
 assert.ok(env.processes[1].exe.endsWith('msedge.exe'));
 assert.equal(env.processes[1].args.join(' '),'--new-window --start-fullscreen https://example.org --no-first-run');
 assert.equal(result.windowModeWatcherStarted,true);assert.deepEqual(env.processes[0].child.stdin.writes,[String(result.pid)+'\n']);
 assert.equal(env.processes[1].args.some(value=>/kiosk|inprivate|incognito|guest|user-data-dir/.test(value)),false);
 assert.equal(env.sessions.length,1,'Home tracking remains active');
 assert.equal(env.views.length,0);
 assert.deepEqual(env.opened,[]);
});

test('rejects unsupported website modes and executable javascript URLs',async()=>{
 const env=await setup();
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'unknown'}),/Unknown website launch mode/);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{url:'javascript:alert(1)',mode:'same'}),/Use an HTTPS website/);
 assert.equal(env.views.length,0);
});

test('shortcut edit form retains existing modes and adds opt-in streaming while passing the saved mode',()=>{
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 assert.match(app,/mode:item\.mode\|\|'same'/);
 for(const mode of ['same','fullscreen','new','streaming'])assert.match(app,new RegExp(`<option value="${mode}"`));
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/id="homeBtn"/);
});


test('right-click on embedded site offers Home, Settings and Exit without external windows',async()=>{
 const env=await setup();
 await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'same'});
 env.views[0].webContents.emit('context-menu');
 assert.equal(env.menus.length,1);
 assert.equal(env.menus[0].filter(x=>x.label).map(x=>x.label).join(' | '),'Return Home | Launcher Settings | Exit Real Media Launcher');
 env.menus[0][1].click();
 assert.equal(env.removed.length,1);
 assert.ok(env.windows[0].webContents.messages.some(x=>x.channel==='shortcut:open-settings'));
});


test('local Windows exe runs with separate arguments, preserved path spaces, and cwd',async()=>{
 const env=await setup();
 const target='C:\\Program Files\\Media Player\\player.exe';
 const result=await env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,executable:target,arguments:'--fullscreen --profile "Living Room" --volume=80',cwd:''});
 assert.equal(result.type,'process');
 assert.equal(env.processes.length,1);
 assert.equal(env.processes[0].exe,target);
 assert.deepEqual(Array.from(env.processes[0].args),['--fullscreen','--profile','Living Room','--volume=80']);
 assert.equal(env.processes[0].options.cwd,'C:\\Program Files\\Media Player');
 assert.equal(env.processes[0].options.shell,false);
 env.processes[0].child.emit('exit',0);
 assert.equal(env.windows[0].focused,undefined,'rapid handoff exits must not cover the launched application');
});

test('local Windows .lnk launches through Windows shell with shortcut-embedded arguments',async()=>{
 const env=await setup();
 const shortcut='C:\\Users\\User\\Desktop\\Netflix.lnk';
 const result=await env.handlers.get('shortcut:launch')(null,{kind:'local',url:shortcut,executable:shortcut});
 assert.equal(result.type,'windows-shortcut');
 assert.deepEqual(env.openedPaths,[shortcut]);
 assert.equal(env.processes.length,0);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'local',url:shortcut,arguments:'--fullscreen'}),/already include their own arguments/);
});

test('malformed argument quotes and relative executable paths are rejected',async()=>{
 const env=await setup();
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'local',url:'C:\\Apps\\player.exe',arguments:'--profile "Unclosed'}),/Unclosed quote/);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'local',url:'player.exe',executable:'player.exe'}),/absolute Windows/);
});

test('window modes are saved in editor and sent to native bridge',()=>{
 const code=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 for(const mode of ['normal','maximized','fullscreen','kiosk'])assert.match(code,new RegExp(`<option value="${mode}"`));
 assert.match(code,/windowMode:item.windowMode\|\|'normal'/);
 assert.match(code,/windowMode:kind==='local'/);
});

test('maximised local app starts pre-launch window watcher and sends the PID',async()=>{
 const env=await setup(),target='C:\\Apps\\player.exe';
 const result=await env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,windowMode:'maximized'});
 assert.equal(result.windowMode,'maximized');
 assert.equal(env.processes.length,2);
 assert.equal(env.processes[0].exe,'powershell.exe');
 assert.ok(env.processes[0].args.includes('maximized'));
 assert.equal(env.processes[1].exe,target);
 assert.deepEqual(env.processes[0].child.stdin.writes,['101\n']);
 env.processes[0].child.stdout.emit('data',Buffer.from('CLOSED\n'));
 assert.equal(env.windows[0].focused,true);
});

test('Chrome proxy fullscreen uses a window watcher, not --start-fullscreen',async()=>{
 const env=await setup();
 const target='C:\\Program Files\\Google\\Chrome\\Application\\chrome_proxy.exe';
 const result=await env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,arguments:'--profile-directory=Default --app-id=eppojlglocelodeimnohnlnionkobfln',windowMode:'fullscreen'});
 assert.equal(result.windowMode,'fullscreen');
 assert.ok(env.processes[0].args.includes('fullscreen'));
 assert.equal(env.processes[1].exe,target);
 assert.equal(env.processes[1].args.includes('--start-fullscreen'),false);
 env.processes[1].child.emit('exit',0);
 assert.equal(env.windows[0].focused,undefined,'proxy exit must not trigger launcher restore');
});

test('kiosk is restricted to Chrome/Edge and unknown modes rejected',async()=>{
 const env=await setup();
 const target='C:\\Apps\\player.exe';
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,windowMode:'kiosk'}),/only supported for Chrome\/Edge/);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,windowMode:'fish'}),/Unknown application window mode/);
});

test('local shortcut editor and bridge include launch arguments and working directory',()=>{
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 const preload=fs.readFileSync(path.join(__dirname,'..','electron','preload.cjs'),'utf8');
 for(const name of ['arguments','cwd','executable','kind'])assert.match(app,new RegExp(`name="${name}"`));
 assert.match(app,/arguments:item\.arguments/);
 assert.match(app,/cwd:item\.cwd/);
 assert.match(preload,/app:choose/);
});


test('embedded website hides visible scrollbars after load, without disabling scroll',async()=>{
 const env=await setup();
 await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'same'});
 env.views[0].webContents.emit('did-finish-load');
 assert.equal(env.views[0].webContents.insertedCSS.length,1);
 assert.match(env.views[0].webContents.insertedCSS[0].css,/scrollbar-width: none/);
 assert.doesNotMatch(env.views[0].webContents.insertedCSS[0].css,/overflow\s*:\s*hidden/);
});

test('Chrome proxy receives hidden scrollbar switch while preserving saved args and window mode',async()=>{
 const env=await setup();
 const target='C:\\Program Files\\Google\\Chrome\\Application\\chrome_proxy.exe';
 await env.handlers.get('shortcut:launch')(null,{kind:'local',url:target,arguments:'--profile-directory=Default --app-id=eppojlglocelodeimnohnlnionkobfln',windowMode:'fullscreen'});
 const launched=env.processes.find(p=>p.exe===target);
 assert.ok(launched);
 assert.ok(launched.args.includes('--hide-scrollbars'));
 assert.ok(launched.args.includes('--profile-directory=Default'));
 assert.ok(launched.args.includes('--app-id=eppojlglocelodeimnohnlnionkobfln'));
});

test('other native Windows apps do not receive Chromium-only arguments',async()=>{
 const env=await setup();
 await env.handlers.get('shortcut:launch')(null,{kind:'local',url:'C:\\Apps\\player.exe',arguments:'--custom',windowMode:'normal'});
 const launched=env.processes.find(p=>p.exe.endsWith('player.exe'));
 assert.ok(launched);
 assert.equal(Array.from(launched.args).join(' '),'--custom');
});

test('launcher CSS hides track without breaking scrolling',()=>{
 const css=fs.readFileSync(path.join(__dirname,'..','style.css'),'utf8');
 assert.match(css,/scrollbar-width: none/);
 assert.match(css,/::-webkit-scrollbar/);
});

// Editing menus follow native permission flags and do not expose password selections.

test('text editing menus provide clipboard roles and respect read-only/password flags',async()=>{
 const env=await setup(),contents=env.windows[0].webContents;
 contents.emit('context-menu',{}, {isEditable:true,editFlags:{canCopy:true,canPaste:true,canCut:false,canSelectAll:true}});
 assert.equal(env.menus[0].find(item=>item.role==='copy').enabled,true);
 assert.equal(env.menus[0].find(item=>item.role==='paste').enabled,true);
 assert.equal(env.menus[0].find(item=>item.role==='cut').enabled,false);
 contents.emit('context-menu',{}, {isEditable:true,inputFieldType:'password',editFlags:{canCut:true,canCopy:true,canPaste:true}});
 assert.equal(env.menus[1].find(item=>item.role==='copy').enabled,false);
 assert.equal(env.menus[1].find(item=>item.role==='cut').enabled,false);
 assert.equal(env.menus[1].find(item=>item.role==='paste').enabled,true);
});

// The remote menu must preserve an external app's pending save confirmation.

test('remote menu waits for a tracked app close confirmation before opening settings',async()=>{
 const env=await setup();await env.handlers.get('remote:status')({sender:env.windows[0].webContents});
 await env.handlers.get('shortcut:launch')({}, {url:'C:\\Media\\Player.exe',kind:'local'});
 env.sessions[0].status='PENDING';assert.equal(await env.getRemote().onAction({action:'menu'}),false);
 assert.equal(env.windows[0].webContents.messages.some(x=>x.channel==='remote:action'&&x.payload.action==='menu'),false);
 env.sessions[0].status='CLOSED';assert.equal(await env.getRemote().onAction({action:'menu'}),true);
 assert.equal(env.windows[0].webContents.messages.some(x=>x.channel==='remote:action'&&x.payload.action==='menu'),true);
});

// Embedded websites and video overlays must never request executable downloads or installation.

test('all update actions reject senders other than the launcher window',async()=>{
 const env=await setup();for(const channel of ['app:update-status','app:update-configure','app:update-check','app:update-download','app:update-install'])assert.throws(()=>env.handlers.get(channel)({sender:{}}),/Launcher only/);
});
