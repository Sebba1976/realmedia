'use strict';

// Save a random pairing credential on this origin; the PIN is never saved on the device.

const $=id=>document.getElementById(id);
let token=localStorage.getItem('realMediaRemoteToken')||'',busy=false,dx=0,dy=0,scroll=0;
// Bound each request so a sleeping phone or lost Wi-Fi cannot leave the trackpad busy forever.

async function api(route,data){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000),credential=token;
 try{const response=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+credential,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,cache:'no-store',signal:controller.signal});const result=await response.json();if(response.status===401){if(credential===token){if(typeof closeMirror==='function')closeMirror();$('controls').hidden=true;$('pair').hidden=false;}throw Error(result.error);}if(!response.ok)throw Error(result.error);return result;}
 catch(error){if(error.name==='AbortError'||error instanceof TypeError)throw Error('Cannot reach the launcher. Open Mobile remote control on the PC and reopen its current Remote address here. Check the Setup address if a certificate warning appears.');throw error;}
 finally{clearTimeout(timer);}
}
function message(value){$('status').textContent=value;}
// Remember only the paired identity and its TLS-protected permanent origin; credentials never cross origins.

let launcherId=localStorage.getItem('realMediaLauncherId')||'',permanent=localStorage.getItem('realMediaLauncherUrl')||'';
function idHostname(id){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw Error('Enter the complete launcher ID shown on the PC');return 'rml-'+id.toLowerCase().replaceAll('-','')+'.local';}
function showIdentity(){
 $('launcherId').value=launcherId;$('launcherIdentity').textContent=launcherId?'Paired launcher ID: '+launcherId:'';
 const link=$('permanentRemote');link.hidden=true;
 try{const url=new URL(permanent);if(url.protocol==='https:'&&url.hostname===idHostname(launcherId)&&!url.username&&!url.password&&url.port===location.port){link.href=url.origin;link.hidden=url.origin===location.origin;}}catch{}
}
function rememberIdentity(result){
 if(launcherId&&result.id!==launcherId)throw Error('This is a different launcher. Forget this device before pairing to another launcher.');
 idHostname(result.id);launcherId=result.id;permanent=result.stableUrl||'';
 localStorage.setItem('realMediaLauncherId',launcherId);localStorage.setItem('realMediaLauncherUrl',permanent);showIdentity();
}
$('identityForm').onsubmit=event=>{event.preventDefault();try{location.href='https://'+idHostname($('launcherId').value.trim())+':'+(location.port||'9292');}catch(error){message(error.message);}};
showIdentity();

async function connect(){try{const result=await api('status');rememberIdentity(result);$('name').textContent=result.name;$('controls').hidden=false;$('pair').hidden=true;message('Connected');}catch(error){message(error.message);}}
$('pair').onsubmit=async event=>{event.preventDefault();try{const result=await api('pair',{pin:$('pin').value});rememberIdentity(result);token=result.token;localStorage.setItem('realMediaRemoteToken',token);$('pin').value='';await connect();}catch(error){message(error.message);}};
async function send(action,extra={}){try{const result=await api('control',{action,...extra});message(result.result===false?'Complete the open app’s close confirmation, then try Home again.':'Connected');}catch(error){message(error.message);}}
document.querySelectorAll('[data-action]').forEach(button=>button.onclick=()=>void send(button.dataset.action));
// Closing the pad clears queued movement and removes the launcher pointer immediately.

$('togglePad').onclick=()=>{$('padSection').hidden=!$('padSection').hidden;$('togglePad').setAttribute('aria-expanded',String(!$('padSection').hidden));if($('padSection').hidden){points.clear();dx=dy=scroll=0;multitouch=true;void send('hide-pointer');}};
$('scrollUp').onclick=()=>void send('scroll',{dx:0,dy:120});$('scrollDown').onclick=()=>void send('scroll',{dx:0,dy:-120});

// Coalesce finger movement to avoid delayed input building up on slower Wi-Fi.

const points=new Map();let start,travel=0,multitouch=false;
const pad=$('pad');
pad.onpointerdown=event=>{event.preventDefault();pad.setPointerCapture(event.pointerId);points.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.size===1){start=Date.now();travel=0;multitouch=false;}else multitouch=true;};
pad.onpointermove=event=>{const previous=points.get(event.pointerId);if(!previous)return;const x=event.clientX-previous.x,y=event.clientY-previous.y;travel+=Math.abs(x)+Math.abs(y);points.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.size>1)scroll-=y*3;else{dx+=x*1.5;dy+=y*1.5;}};
pad.onpointerup=event=>{points.delete(event.pointerId);if(!points.size&&!multitouch&&travel<10&&Date.now()-start<400)void send('click');};
pad.onpointercancel=event=>{points.delete(event.pointerId);multitouch=true;};
setInterval(async()=>{if(busy||!token||!(dx||dy||scroll))return;busy=true;const action=scroll?'scroll':'move',x=dx,y=scroll||dy;dx=dy=scroll=0;try{await send(action,{dx:Math.max(-200,Math.min(200,Math.round(x))),dy:Math.max(-200,Math.min(200,Math.round(y)))});}finally{busy=false;}},60);
$('scan').onclick=async()=>{try{message('Searching local network…');const result=await api('discover');$('instances').replaceChildren();for(const item of result.instances){const li=document.createElement('li'),a=document.createElement('a');a.textContent=item.name+(item.id===result.instances[0].id?' (current)':'');a.href=item.urls[0]||location.origin;li.append(a);$('instances').append(li);}message('Select a launcher. Each launcher requires its own PIN pairing.');}catch(error){message(error.message);}};
$('addressForm').onsubmit=event=>{event.preventDefault();try{const url=new URL($('address').value);if(url.protocol!=='https:'||url.username||url.password)throw Error('Use an HTTPS launcher address');location.href=url.origin;}catch(error){message(error.message);}};
$('forget').onclick=()=>{if(typeof closeMirror==='function')closeMirror();localStorage.removeItem('realMediaRemoteToken');localStorage.removeItem('realMediaLauncherId');localStorage.removeItem('realMediaLauncherUrl');token='';launcherId=permanent='';showIdentity();void connect();};
let installEvent;window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;$('install').hidden=false;});$('install').onclick=async()=>{await installEvent?.prompt();$('install').hidden=true;};
// Check while open and on wake/reconnection; offline failures do not disturb controls or saved pairing.

let remoteRegistration,remoteUpdateCheck;
if('serviceWorker'in navigator&&isSecureContext)remoteRegistration=navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>null);
async function checkRemoteUpdates(){
 if(document.hidden||!remoteRegistration||remoteUpdateCheck)return;
 remoteUpdateCheck=(async()=>{try{const registration=await remoteRegistration;if(registration)await registration.update();}catch{}finally{remoteUpdateCheck=null;}})();
 await remoteUpdateCheck;
}
setInterval(()=>void checkRemoteUpdates(),30000);
window.addEventListener('online',()=>void checkRemoteUpdates());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkRemoteUpdates();});
// Reconnect after Wi-Fi recovers even when the phone never emits an online event.

setInterval(()=>{if(!document.hidden&&token&&!busy)void connect();},10000);
window.addEventListener('online',()=>void connect());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void connect();});void connect();
