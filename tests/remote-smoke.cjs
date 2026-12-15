'use strict';

// Render the actual remote over TLS in an isolated Chromium profile, including PWA worker install.

if(!process.versions.electron){const {spawn}=require('node:child_process');const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.on('exit',code=>{process.exitCode=code===0?0:1;});child.on('error',error=>{console.error(error);process.exitCode=1;});}
else{
 const {app,BrowserWindow,session}=require('electron'),path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
 const {createRemoteServer}=require('../electron/remote-server.cjs');
 const output=path.resolve(__dirname,'../.drm-tools/remote-verification');app.setPath('userData',path.join(output,'profile'));
 let first,second,window;const timeout=setTimeout(()=>app.exit(1),75000);
 app.whenReady().then(async()=>{
  await fs.mkdir(output,{recursive:true});const dir=await fs.mkdtemp(path.join(output,'run-'));const actions=[];
  const port=28000+Math.floor(Math.random()*2000);
  first=await createRemoteServer({directory:path.join(dir,'first'),port,setupPort:port+1,onAction:async action=>{actions.push(action);await new Promise(resolve=>setTimeout(resolve,120));return true;}});
  second=await createRemoteServer({directory:path.join(dir,'second'),port:port+2,setupPort:port+3,onAction:async()=>true});
  await first.configure({enabled:true,pin:'4321',useCustomName:true,customName:'Living Room'});await second.configure({enabled:true,pin:'4321'});
  // Certificate trust is overridden only for this disposable test partition; production devices trust manually.
  const partition='remote-smoke-'+Date.now();const isolated=session.fromPartition(partition);isolated.setCertificateVerifyProc((request,callback)=>callback(request.hostname==='localhost'?0:-2));
  window=new BrowserWindow({show:false,width:390,height:844,useContentSize:true,webPreferences:{partition,sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}});
  window.webContents.on('console-message',event=>{if(event.level==='error')console.log('REMOTE',event.message);});
  await window.loadURL('https://localhost:'+port);await new Promise(resolve=>setTimeout(resolve,700));
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#pair").hidden'),false);
  await window.webContents.executeJavaScript('document.querySelector("#pin").value="4321";document.querySelector("#pair").requestSubmit()');
  await new Promise(resolve=>setTimeout(resolve,400));
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#controls").hidden'),false);
  assert.equal(await window.webContents.executeJavaScript('isSecureContext'),true);
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#connectionPanel").hidden'),true);
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#name").textContent'),'Living Room');
  assert.equal(await window.webContents.executeJavaScript('localStorage.getItem("realMediaLauncherId")'),first.status().id);
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#permanentRemote").href'),first.status().namedUrl+'/');
  await window.webContents.executeJavaScript('document.querySelector("#launcherId").value="!!!";document.querySelector("#identityForm").requestSubmit()');
  assert.match(await window.webContents.executeJavaScript('document.querySelector("#status").textContent'),/letters or numbers/);
  await window.webContents.executeJavaScript('showControls()');

  await window.webContents.executeJavaScript('navigator.serviceWorker.ready.then(()=>true)');
  await window.webContents.executeJavaScript('document.querySelector("[data-action=up]").click()');await new Promise(resolve=>setTimeout(resolve,120));
  await window.webContents.executeJavaScript('document.querySelector("[data-action=home]").click()');await new Promise(resolve=>setTimeout(resolve,120));
  assert.ok(actions.some(action=>action.action==='up'));assert.ok(actions.some(action=>action.action==='home'));
  await fs.writeFile(path.join(output,'phone.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('document.querySelector("#togglePad").click();document.querySelector("#pad").dispatchEvent(new PointerEvent("pointerdown",{pointerId:1,clientX:100,clientY:100}));document.querySelector("#pad").dispatchEvent(new PointerEvent("pointermove",{pointerId:1,clientX:120,clientY:110}));');
  await new Promise(resolve=>setTimeout(resolve,180));assert.ok(actions.some(action=>action.action==='move'));
  await window.webContents.executeJavaScript('document.querySelector("#scan").click()');await new Promise(resolve=>setTimeout(resolve,1100));
  assert.equal(await window.webContents.executeJavaScript('document.querySelectorAll("#instances li").length'),2,'UDP discovery finds both enabled instances');
  await fs.writeFile(path.join(output,'phone-trackpad.png'),(await window.webContents.capturePage()).toPNG());
  window.setContentSize(768,1024);await new Promise(resolve=>setTimeout(resolve,100));await fs.writeFile(path.join(output,'tablet.png'),(await window.webContents.capturePage()).toPNG());
  await window.reload();await new Promise(resolve=>setTimeout(resolve,500));assert.equal(await window.webContents.executeJavaScript('document.querySelector("#controls").hidden'),false);
  // Real Chromium must keep the controls still during a failed heartbeat, slow reply and busy command.

  await window.webContents.executeJavaScript(`window.realFetch=window.fetch;window.failStatus=true;window.panelFlashes=0;new MutationObserver(()=>{if(!document.querySelector('#connectionPanel').hidden)window.panelFlashes++;}).observe(document.querySelector('#connectionPanel'),{attributes:true});window.fetch=(url,options)=>{if(url==='/api/status'&&window.failStatus){window.failStatus=false;return Promise.reject(new TypeError('Transient Wi-Fi delay'));}return window.realFetch(url,options);};connect()`);
  assert.equal(await window.webContents.executeJavaScript('isConnected&&document.querySelector("#connectionPanel").hidden'),true);
  await fs.writeFile(path.join(output,'retry-keeps-controls.png'),(await window.webContents.capturePage()).toPNG());
  await window.webContents.executeJavaScript('window.fetch=window.realFetch;connect()');
  await window.webContents.executeJavaScript(`window.fetch=async(url,options)=>{if(url==='/api/status')await new Promise(resolve=>setTimeout(resolve,2200));return window.realFetch(url,options);};connect()`);
  await window.webContents.executeJavaScript(`window.fetch=(url,options)=>url==='/api/control'?Promise.resolve(new Response(JSON.stringify({error:'Previous command still running'}),{status:409,headers:{'Content-Type':'application/json'}})):window.realFetch(url,options);send('up')`);
  assert.equal(await window.webContents.executeJavaScript('isConnected&&document.querySelector("#connectionPanel").hidden'),true);
  await window.webContents.executeJavaScript(`window.fetch=window.realFetch;Promise.all(Array.from({length:10},()=>send('down'))).then(results=>{if(!results.every(Boolean))throw Error('Rapid command rejected');})`);
  assert.equal(await window.webContents.executeJavaScript('window.panelFlashes'),0,'Transient/slow/busy replies never flash the setup screen');
  // A real LAN HTTP origin pairs without a trusted certificate or secure-context exemption.

  const plain=new BrowserWindow({show:false,width:390,height:844,webPreferences:{partition:'plain-remote-'+Date.now(),sandbox:true,contextIsolation:true,offscreen:true}});
  try{
   await plain.loadURL(first.status().httpUrls[0]);
   await plain.webContents.executeJavaScript(`(async()=>{while(document.querySelector('#pair').hidden)await new Promise(resolve=>setTimeout(resolve,20));})()`);
   assert.equal(await plain.webContents.executeJavaScript('isSecureContext'),false);
   await plain.webContents.executeJavaScript(`document.querySelector('#pin').value='4321';document.querySelector('#pair').requestSubmit()`);
   await new Promise(resolve=>setTimeout(resolve,400));assert.equal(await plain.webContents.executeJavaScript('isConnected'),true);
   await plain.webContents.executeJavaScript(`send('play-pause')`);assert.equal(actions.at(-1).action,'play-pause');
   // Plain HTTP checks the host's shell version on reconnect and retains origin-local pairing after reload.
   await plain.webContents.executeJavaScript(`document.documentElement.dataset.remoteVersion='outdated';void connect()`);
   await new Promise(resolve=>setTimeout(resolve,1000));assert.equal(await plain.webContents.executeJavaScript('isConnected'),true);
   assert.notEqual(await plain.webContents.executeJavaScript('document.documentElement.dataset.remoteVersion'),'outdated');
  }finally{plain.destroy();}
  // A hung request releases trackpad input; restarting the host keeps the existing pairing valid.

  await window.webContents.executeJavaScript(`window.realFetch=window.fetch;window.fetch=(url,options)=>url==='/api/control'?new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Timed out','AbortError')))):window.realFetch(url,options);dx=10;`);
  await new Promise(resolve=>setTimeout(resolve,8300));assert.equal(await window.webContents.executeJavaScript('busy'),false,'A lost request cannot permanently lock the pad');
  assert.equal(await window.webContents.executeJavaScript('isConnected&&document.querySelector("#connectionPanel").hidden'),true,'An uncertain command does not hide controls or replay itself');
  await window.webContents.executeJavaScript('window.fetch=window.realFetch;true');await first.stop();await window.webContents.executeJavaScript('send("up")');
  assert.equal(await window.webContents.executeJavaScript('document.querySelector("#connectionPanel").hidden'),true,'Brief transport loss has a grace period');
  await window.webContents.executeJavaScript(`(async()=>{const deadline=Date.now()+20000;while(isConnected&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,100));if(isConnected)throw Error('Sustained outage was not detected');})()`);
  assert.match(await window.webContents.executeJavaScript('document.querySelector("#status").textContent'),/Cannot reach|Searching|Choose|No saved/);
  // The installed shell and Find button load while the old PC is down, then probe another remembered live origin.

  const other='https://localhost:'+(port+2);
  await window.webContents.executeJavaScript(`localStorage.setItem('realMediaKnownLaunchers',JSON.stringify([{origin:${JSON.stringify(other)}}]));`);
  await window.reload();await new Promise(resolve=>setTimeout(resolve,2200));
  assert.equal(await window.webContents.executeJavaScript(`!document.querySelector('#connectionPanel').hidden&&!!document.querySelector('#scan')`),true);
  await window.webContents.executeJavaScript(`launcherId='';findActiveLaunchers()`);
  assert.equal(await window.webContents.executeJavaScript(`!!document.querySelector('#instances a[href="${other}"]')`),true,'A cached remote finds a remembered live host with the previous host offline');
  await first.start();await window.webContents.executeJavaScript('connect()');assert.equal(await window.webContents.executeJavaScript('document.querySelector("#status").textContent'),'');
  await first.configure({enabled:true,revoke:true});await window.webContents.executeJavaScript('connect()');assert.equal(await window.webContents.executeJavaScript('document.querySelector("#pair").hidden'),false);
  console.log('PASS phone/tablet remote rendering, secure context, service worker, PIN pairing, saved token reload, timeout recovery, host restart, revocation, buttons, trackpad and two-instance UDP discovery');
  window.destroy();await first.stop();await second.stop();clearTimeout(timeout);app.exit(0);
 }).catch(async error=>{console.error(error.stack);window?.destroy();await first?.stop();await second?.stop();clearTimeout(timeout);app.exit(1);});
}
