'use strict';

// Verify real Chromium service-worker upgrades against a disposable HTTPS launcher, without phone data.

if(!process.versions.electron){
 const {spawn}=require('node:child_process'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.on('exit',code=>process.exitCode=code||0);
}else{
 const {app,BrowserWindow,session}=require('electron'),https=require('node:https'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
 const {createCertificate}=require('../electron/remote-tls.cjs'),root=path.resolve(__dirname,'..'),work=fs.mkdtempSync(path.join(root,'.drm-tools/pwa-update-'));
 app.setPath('userData',path.join(work,'profile'));let server,win,generation=1,broken=false,loads=0;
 const deadline=setTimeout(()=>app.exit(1),45000),delay=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async predicate=>{const end=Date.now()+10000;while(Date.now()<end){try{if(await predicate())return;}catch{}await delay(50);}throw Error('PWA update condition timed out');};
 app.whenReady().then(async()=>{
  const cert=createCertificate(['localhost','127.0.0.1']),id='11111111-2222-3333-4444-555555555555';
  server=https.createServer(cert,(req,res)=>{
   res.setHeader('Cache-Control','no-store');const url=req.url.split('?')[0];
   if(url.startsWith('/api/')){res.setHeader('Content-Type','application/json');const paired=req.headers.authorization==='Bearer fixture-token';
    if(url==='/api/identity')return res.end(JSON.stringify({id,name:'Fixture'}));
    if(url==='/api/pair')return res.end(JSON.stringify({token:'fixture-token',id,name:'Fixture'}));
    res.statusCode=paired?200:401;return res.end(JSON.stringify(paired?{id,name:'Fixture',stableUrl:null}:{error:'Pair this device'}));
   }
   if(broken&&url==='/mirror.js'){res.statusCode=503;return res.end('Unavailable');}
   const file=url==='/'?'index.html':url.slice(1),allowed=['index.html','remote.js','mirror.js','remote.css','manifest.webmanifest','icon.svg','sw.js'];
   if(!allowed.includes(file)){res.statusCode=404;return res.end();}
   const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};res.setHeader('Content-Type',types[path.extname(file)]);
   let body=fs.readFileSync(path.join(root,'remote',file),'utf8');
   if(file==='index.html')body=body.replace('<main>',`<main data-fixture="${generation}">`);
   if(file==='sw.js')body=body.replace(/real-media-remote-[^']+/,`real-media-remote-fixture-${generation}`);
   // Shorten only the periodic check for this test; the production interval remains thirty seconds.

   if(file==='remote.js')body=body.replace('checkRemoteUpdates(),30000','checkRemoteUpdates(),200');res.end(body);
  });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const partition='pwa-update-'+Date.now();session.fromPartition(partition).setCertificateVerifyProc((request,callback)=>callback(request.hostname==='localhost'?0:-2));
  win=new BrowserWindow({show:false,webPreferences:{partition,sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});win.webContents.on('did-finish-load',()=>loads++);
  await win.loadURL('https://localhost:'+server.address().port);await win.webContents.executeJavaScript('navigator.serviceWorker.ready.then(()=>true)');await delay(400);assert.equal(loads,1,'First install must not reload');
  await win.webContents.executeJavaScript('document.querySelector("#pin").value="1234";document.querySelector("#pair").requestSubmit()');
  await wait(()=>win.webContents.executeJavaScript('!document.querySelector("#controls").hidden'));
  generation=2;await wait(()=>win.webContents.executeJavaScript('document.querySelector("main").dataset.fixture==="2"'));await delay(400);assert.equal(loads,2,'One automatic reload per new shell');
  assert.equal(await win.webContents.executeJavaScript('localStorage.getItem("realMediaRemoteToken")'),'fixture-token');
  await wait(()=>win.webContents.executeJavaScript('!document.querySelector("#controls").hidden'));
  broken=true;generation=3;await win.webContents.executeJavaScript('checkRemoteUpdates()');await delay(600);assert.equal(loads,2,'Failed shell download must keep the working page');
  broken=false;await win.webContents.executeJavaScript('window.dispatchEvent(new Event("online"));true');
  await wait(()=>win.webContents.executeJavaScript('document.querySelector("main").dataset.fixture==="3"'));await delay(400);assert.equal(loads,3);
  assert.equal(await win.webContents.executeJavaScript('localStorage.getItem("realMediaLauncherId")'),id);
  assert.equal(await win.webContents.executeJavaScript('caches.match("/api/status").then(value=>!!value)'),false);
  console.log('PASS real remote PWA: periodic upgrade, one reload, pairing retained, failed install safety and online recovery');
  win.destroy();await new Promise(resolve=>server.close(resolve));clearTimeout(deadline);app.exit(0);
 }).catch(async error=>{console.error(error.stack);win?.destroy();server?.closeAllConnections();server?.close();clearTimeout(deadline);app.exit(1);});
}
