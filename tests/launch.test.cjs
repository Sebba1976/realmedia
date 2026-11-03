'use strict';
// Mock the Electron main-process boundary to exercise launch-mode routing without Electron installed.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {EventEmitter}=require('node:events');

async function setup(components){
 const handlers=new Map(), opened=[], processes=[], windows=[], views=[], added=[], removed=[], menus=[], errors=[];
 const shell={openExternal:async url=>{opened.push(url)},openPath:async()=>''};
 class FakeContents extends EventEmitter{
  constructor(){super();this.closed=false;this.urls=[];this.messages=[];}
  isDestroyed(){return this.closed}
  close(){this.closed=true}
  setWindowOpenHandler(fn){this.openHandler=fn}
  async loadURL(url){this.urls.push(url)}
  loadFile(file){this.file=file}
  send(channel,payload){this.messages.push({channel,payload})}
 }
 class FakeWindow extends EventEmitter{
  constructor(options){super();this.options=options;this.webContents=new FakeContents();this.contentView={addChildView(view){added.push(view)},removeChildView(view){removed.push(view)}};windows.push(this);this.destroyed=false;this.fullScreen=false;}
  loadFile(file){this.webContents.loadFile(file)}
  isDestroyed(){return this.destroyed}
  getContentSize(){return [1360,820]}
  setFullScreen(value){this.fullScreen=value}
  show(){this.shown=true}
  focus(){this.focused=true}
 }
 class FakeView{
  constructor(options){this.options=options;this.webContents=new FakeContents();views.push(this)}
  setBackgroundColor(color){this.background=color}
  setBounds(bounds){this.bounds=bounds}
 }
 const electron={
  components,
  app:{whenReady:()=>Promise.resolve(),on(){},quit(){},getPath:()=>'/tmp/test-rml'},
  BrowserWindow:FakeWindow,WebContentsView:FakeView,
  ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},
  dialog:{showOpenDialog:async()=>({canceled:true}),showErrorBox:(...args)=>errors.push(args)},shell,
  Menu:{buildFromTemplate:(items)=>{menus.push(items);return {popup(){}}}},
  globalShortcut:{register:()=>true,unregisterAll(){}},
  powerMonitor:{getSystemIdleTime:()=>99}
 };
 const spawn=(exe,args,options)=>{const child=new EventEmitter();processes.push({exe,args,options,child});return child};
 const source=fs.readFileSync(path.join(__dirname,'..','electron','main.cjs'),'utf8');
 const processShim={platform:'win32',env:{ProgramFiles:'C:/Program Files'}};
 vm.runInNewContext(source,{
  require:(id)=>{
   if(id==='electron')return electron;
   if(id==='./drm.cjs')return require('../electron/drm.cjs');
   if(id==='node:child_process')return {spawn};
   if(id==='node:fs/promises')return {...require(id),access:async file=>{if(file.endsWith('msedge.exe'))return;throw Error('missing')}};
   return require(id);
  },
  __dirname:path.join(__dirname,'..','electron'),process:processShim,
  URL,queueMicrotask,setImmediate,Date,console,
 },{filename:'main.cjs'});
 await new Promise(resolve=>setImmediate(resolve));
 return {handlers,opened,processes,windows,views,added,removed,menus,errors};
}

// Confirm browser creation follows DRM readiness and startup errors preserve the Home window.

test('startup waits for Widevine before creating its browser window',async()=>{
 let release;
 const env=await setup({WIDEVINE_CDM_ID:'widevine',whenReady:()=>new Promise(resolve=>{release=resolve}),status:()=>({widevine:{version:'4.10.test'}})});
 assert.equal(env.windows.length,0);
 release();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(env.windows.length,1);
 assert.equal(env.errors.length,0);
});

test('Widevine failure keeps Home and external launch modes available',async()=>{
 const env=await setup({whenReady:async()=>{throw Error('Offline')}});
 assert.equal(env.windows.length,1);
 assert.match(env.errors[0][1],/Offline/);
 const result=await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'new'});
 assert.equal(result.type,'external-browser');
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

test('external fullscreen mode invokes documented Edge kiosk flags',async()=>{
 const env=await setup();
 const result=await env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'fullscreen'});
 assert.equal(result.type,'external-fullscreen-edge');
 assert.equal(env.processes.length,1);
 assert.ok(env.processes[0].exe.endsWith('msedge.exe'));
 assert.equal(env.processes[0].args.join(' '),'--kiosk https://example.org --edge-kiosk-type=fullscreen --no-first-run');
 assert.equal(env.views.length,0);
 assert.deepEqual(env.opened,[]);
});

test('rejects unsupported website modes and executable javascript URLs',async()=>{
 const env=await setup();
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{url:'https://example.org',mode:'unknown'}),/Unknown website launch mode/);
 await assert.rejects(env.handlers.get('shortcut:launch')(null,{url:'javascript:alert(1)',mode:'same'}),/Use an HTTPS website/);
 assert.equal(env.views.length,0);
});

test('shortcut edit form keeps all three persisted values and UI passes mode to native bridge',()=>{
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 assert.match(app,/mode:item\.mode\|\|'same'/);
 for(const mode of ['same','fullscreen','new'])assert.match(app,new RegExp(`<option value="${mode}"`));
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
