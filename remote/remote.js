'use strict';

// Save a random pairing credential on this origin; the PIN is never saved on the device.

const $=id=>document.getElementById(id);
let token=localStorage.getItem('realMediaRemoteToken')||'',busy=false,dx=0,dy=0,scroll=0;
// Bound each request so a sleeping phone or lost Wi-Fi cannot leave the trackpad busy forever.

// Keep working controls compact; connection recovery remains accessible without a live host.

let isConnected=false,selectedView='controls',connectionRequested=false,connectPromise,lastSearch=0,scanGeneration=0;
let identityVerified=false,healthFailures=0,firstFailureAt=0,reconnectTimer,healthRevision=0,sessionEpoch=0,commandEpoch=0,commandQueue=Promise.resolve(),queuedCommands=0,automaticScan=0,noticeTimer,noticeKind='';
const readSaved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
// Display and navigation preferences belong to this remote; pairing and the PC theme stay separate.

const displayModes=['dark','light','eink-color','eink-mono'];
function applyRemoteDisplay(value){const mode=displayModes.includes(value)?value:'dark';document.documentElement.dataset.display=mode;$('remoteDisplay').value=mode;document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content',mode==='dark'?'#0b1020':mode==='light'?'#f5f7fb':'#ffffff');return mode;}
applyRemoteDisplay(readSaved('realMediaRemoteDisplay','dark'));
$('remoteDisplay').onchange=()=>{const mode=applyRemoteDisplay($('remoteDisplay').value);localStorage.setItem('realMediaRemoteDisplay',JSON.stringify(mode));};
$('remoteNavigation').value=readSaved('realMediaRemoteNavigation','tv')==='native'?'native':'tv';
$('remoteNavigation').onchange=()=>localStorage.setItem('realMediaRemoteNavigation',JSON.stringify($('remoteNavigation').value==='native'?'native':'tv'));
let launcherId=localStorage.getItem('realMediaLauncherId')||'',permanent=localStorage.getItem('realMediaLauncherUrl')||'',lastName=localStorage.getItem('realMediaLauncherName')||'';
let knownLaunchers=readSaved('realMediaKnownLaunchers',[]);if(!Array.isArray(knownLaunchers))knownLaunchers=[];
function validId(id){return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);}
function idHostname(id){if(!validId(id))throw Error('Enter a launcher name or complete legacy ID');return 'rml-'+id.toLowerCase().replaceAll('-','')+'.local';}
function nameHostname(value){const name=String(value||'').trim();if(!name||name.length>48)throw Error('Enter the launcher name shown on the PC');const slug=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');if(!slug)throw Error('Include letters or numbers in the launcher name');return 'rml-'+slug+'.local';}
function localHost(host){if(host==='localhost'||/^[a-z0-9-]+\.local$/.test(host))return true;const p=host.split('.').map(Number);return p.length===4&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&(p[0]===10||p[0]===127||p[0]===192&&p[1]===168||p[0]===172&&p[1]>=16&&p[1]<=31||p[0]===169&&p[1]===254||p[0]===100&&p[1]>=64&&p[1]<=127);}
function localOrigin(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&localHost(url.hostname)&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname==='/'?url.origin:null;}catch{return null;}}
function rememberKnown(info,origin){
 if(!validId(info.id))return;const candidates=[origin,info.namedUrl,info.stableUrl,...(info.urls||[])].map(localOrigin).filter(Boolean);
 for(const candidate of candidates){knownLaunchers=knownLaunchers.filter(item=>item.origin!==candidate);knownLaunchers.unshift({origin:candidate,id:info.id,name:String(info.name||'Launcher').slice(0,80)});}
 knownLaunchers=knownLaunchers.slice(0,40);localStorage.setItem('realMediaKnownLaunchers',JSON.stringify(knownLaunchers));
}
function closeMenu(){$('remoteMenu').hidden=true;$('remoteTitle').setAttribute('aria-expanded','false');}
function showControls(){if(typeof closeMirror==='function')closeMirror();selectedView='controls';document.body.classList.remove('shortcuts','mirroring');$('shortcutsSection').hidden=true;$('subtitlesSection').hidden=true;$('controls').hidden=!isConnected;if(isConnected){connectionRequested=false;$('connectionPanel').hidden=true;}closeMenu();}
function openConnection(){showControls();connectionRequested=true;$('connectionPanel').hidden=false;$('launcherId').focus();}
function connectionState(value){isConnected=value;if(!value){showControls();$('controls').hidden=true;$('connectionPanel').hidden=false;}else{$('pair').hidden=true;$('connectionPanel').hidden=!connectionRequested;$('controls').hidden=selectedView!=='controls';}}
function message(value){const text=value==='Connected'?'':String(value||'');$('status').textContent=text;$('status').hidden=!text;if(text&&!isConnected)$('connectionPanel').hidden=false;}

// A brief request failure must not replace controls, close a view or navigate to another browser origin.

function notice(value,kind='action'){clearTimeout(noticeTimer);noticeKind=kind;$('remoteNotice').textContent=value;$('remoteNotice').hidden=!value;if(value&&kind==='action')noticeTimer=setTimeout(()=>{$('remoteNotice').hidden=true;},6000);}
function cancelAutomaticSearch(){if(automaticScan&&automaticScan===scanGeneration)scanGeneration++;automaticScan=0;}
function healthy(){healthRevision++;healthFailures=0;firstFailureAt=0;identityVerified=true;clearTimeout(reconnectTimer);cancelAutomaticSearch();connectionState(true);message('');if(noticeKind==='connection')notice('','connection');}
function retryConnection(){clearTimeout(reconnectTimer);if(!document.hidden)reconnectTimer=setTimeout(()=>{void connect();},2000);}
function requestFailure(error){
 if(error.status===401){sessionEpoch++;identityVerified=false;commandEpoch++;cancelAutomaticSearch();clearTimeout(reconnectTimer);connectionState(false);$('pair').hidden=false;notice('');message(error.message);return;}
 if(error.reconnect){identityVerified=false;commandEpoch++;notice('Connection interrupted. Retrying…','connection');void connect();}
 else notice(error.message);
}
function checkIdentity(info){if(!validId(info.id)||launcherId&&info.id!==launcherId){const error=Error('The saved address belongs to a different launcher. Find your launcher below.');error.identity=true;throw error;}}
function showIdentity(){
 if(document.activeElement!==$('launcherId'))$('launcherId').value=lastName||'';$('launcherIdentity').textContent='';$('launcherIdentity').hidden=true;
 $('name').textContent=lastName||'Choose launcher';const link=$('permanentRemote'),origin=localOrigin(permanent);link.hidden=!origin||origin===location.origin;if(origin)link.href=origin;
}
function rememberIdentity(result){
 if(launcherId&&result.id!==launcherId)throw Error('This is a different launcher. Choose Forget this device from the title menu before pairing to it.');
 if(!validId(result.id))throw Error('Invalid launcher identity');launcherId=result.id;lastName=String(result.name||'Launcher');permanent=result.namedUrl||result.stableUrl||'';
 localStorage.setItem('realMediaLauncherId',launcherId);localStorage.setItem('realMediaLauncherName',lastName);localStorage.setItem('realMediaLauncherUrl',permanent);rememberKnown(result,location.origin);showIdentity();
}
async function api(route,data){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),route==='control'&&data?.action==='shortcut'?30000:8000),credential=token;
 try{const response=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+credential,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,cache:'no-store',signal:controller.signal});const result=await response.json();if(!response.ok){const error=Error(result.error||'Request failed');error.status=response.status;throw error;}return result;}
 catch(error){if(error.name==='AbortError'||error instanceof TypeError){const failure=Error('Cannot reach the launcher. Find it by name or search saved addresses below.');failure.reconnect=true;throw failure;}throw error;}
 finally{clearTimeout(timer);}
}
async function probe(origin,route='identity',timeout=1800){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const response=await fetch(origin+'/api/'+route,{cache:'no-store',credentials:'omit',signal:controller.signal});if(!response.ok)throw Error('Not available');const text=await response.text();if(text.length>65536)throw Error('Invalid discovery reply');return JSON.parse(text);}finally{clearTimeout(timer);}
}
async function connect(){
 if(connectPromise)return connectPromise;
 const epoch=sessionEpoch,revision=healthRevision;
 const operation=(async()=>{try{
  // Verify identity before first token use and after a transport failure; healthy heartbeats need one request.

  let info;if(!identityVerified||!token){info=await probe(location.origin,'identity',8000);if(epoch!==sessionEpoch)return;checkIdentity(info);identityVerified=true;rememberKnown(info,location.origin);$('name').textContent=info.name;}
  if(!token){connectionState(false);$('pair').hidden=false;message('Enter the launcher PIN to pair this device.');return;}
  const result=await api('status');if(epoch!==sessionEpoch)return;checkIdentity(result);rememberIdentity(result);healthy();
  info=info||result;if(!isSecureContext&&document.documentElement.dataset.remoteVersion&&info.remoteVersion&&document.documentElement.dataset.remoteVersion!==info.remoteVersion)location.reload();
 }catch(error){
  if(epoch!==sessionEpoch||document.hidden)return;
  if(error.status===401){requestFailure(error);return;}
  if(error.identity){sessionEpoch++;identityVerified=false;commandEpoch++;cancelAutomaticSearch();connectionState(false);notice('');message(error.message);return;}
  // A successful authenticated command/frame supersedes an older failed heartbeat.

  if(revision!==healthRevision)return;
  identityVerified=false;healthFailures++;if(!firstFailureAt)firstFailureAt=Date.now();
  if(!isConnected||healthFailures>=3&&Date.now()-firstFailureAt>=12000){
   commandEpoch++;connectionState(false);dx=dy=scroll=0;points.clear();message('Cannot reach the launcher. Retrying automatically; you can also find it below.');
   if(launcherId&&!automaticScan&&Date.now()-lastSearch>30000)void findActiveLaunchers(true);
  }else notice('Connection interrupted. Retrying…','connection');
  retryConnection();
 }finally{if(connectPromise===operation)connectPromise=null;}})();connectPromise=operation;return operation;
}
$('pair').onsubmit=async event=>{event.preventDefault();const epoch=sessionEpoch;try{const result=await api('pair',{pin:$('pin').value});if(epoch!==sessionEpoch)return;rememberIdentity(result);token=result.token;localStorage.setItem('realMediaRemoteToken',token);$('pin').value='';connectionRequested=false;if(connectPromise)await connectPromise;await connect();}catch(error){if(epoch===sessionEpoch)message(error.message);}};

// Send controls in order with a small bound. Never replay an uncertain command after a lost connection.

function send(action,extra={}){
 if(!isConnected){openConnection();return Promise.resolve(false);}if(queuedCommands>=12){notice('Please wait for the current commands to finish.');return Promise.resolve(false);}
 const epoch=sessionEpoch,commands=commandEpoch,navigation=['up','down','left','right'].includes(action)?{spatial:$('remoteNavigation').value!=='native'}:{};queuedCommands++;
 const work=commandQueue.then(async()=>{
  if(epoch!==sessionEpoch||commands!==commandEpoch||!isConnected)return false;
  if(!identityVerified){await connect();if(!identityVerified||epoch!==sessionEpoch||commands!==commandEpoch)return false;}
  try{const result=await api('control',{action,...extra,...navigation});if(epoch!==sessionEpoch)return false;healthy();if(result.result===false){notice('Complete the PC app’s save/close confirmation, then try again.');return false;}return true;}
  catch(error){if(epoch===sessionEpoch)requestFailure(error);return false;}
 });commandQueue=work.catch(()=>{});return work.finally(()=>{queuedCommands--;});
}
$('remoteTitle').onclick=()=>{const open=$('remoteMenu').hidden;$('remoteMenu').hidden=!open;$('remoteTitle').setAttribute('aria-expanded',String(open));};
$('showControls').onclick=showControls;$('showConnection').onclick=openConnection;$('shortcutsBack').onclick=showControls;
$('identityForm').onsubmit=async event=>{event.preventDefault();connectionRequested=true;const value=$('launcherId').value.trim();try{if(!validId(value))nameHostname(value);const found=await findActiveLaunchers();const match=(found||[]).find(item=>String(item.name||'').toLowerCase()===value.toLowerCase()||item.id===value);if(match)location.href=match.origin;}catch(error){message(error.message);}};
showIdentity();
$('connectionTransport').textContent=isSecureContext?'Installed HTTPS remote: offline connection tools remain cached.':'No certificate needed on this local web connection. Bookmark it; full offline PWA caching needs trusted HTTPS.';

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
setInterval(async()=>{if(busy||!isConnected||!token||!(dx||dy||scroll))return;busy=true;const action=scroll?'scroll':'move',x=dx,y=scroll||dy;dx=dy=scroll=0;try{await send(action,{dx:Math.max(-200,Math.min(200,Math.round(x))),dy:Math.max(-200,Math.min(200,Math.round(y)))});}finally{busy=false;}},60);
// Offline discovery checks remembered names/addresses first, without requiring the old host or credentials.

async function findActiveLaunchers(automatic=false){
 if(automatic&&isConnected)return;
 lastSearch=Date.now();const generation=++scanGeneration;if(automatic)automaticScan=generation;else automaticScan=0;message('Searching saved launcher names and addresses…');
 const candidates=new Set([location.origin,permanent,...knownLaunchers.map(item=>item.origin)].map(localOrigin).filter(Boolean));
 const value=$('launcherId').value.trim();if(value){try{const host=validId(value)?idHostname(value):nameHostname(value);candidates.add(location.protocol+'//'+host+':'+(location.port||'9292'));if(/^[a-z0-9-]+$/i.test(value))candidates.add(location.protocol+'//'+value.toLowerCase()+'.local:'+(location.port||'9292'));}catch{}}
 const queue=[...candidates],found=new Map();$('instances').replaceChildren();
 const add=(info,origin)=>{if(generation!==scanGeneration||automatic&&isConnected||!validId(info.id)||!localOrigin(origin))return;rememberKnown(info,origin);if(!found.has(info.id)){found.set(info.id,{...info,origin});const li=document.createElement('li'),link=document.createElement('a');link.textContent=String(info.name||'Launcher');link.href=origin;li.append(link);$('instances').append(li);}};
 await Promise.all(Array.from({length:Math.min(4,queue.length)},async()=>{while(queue.length&&generation===scanGeneration){const origin=queue.shift();try{const info=await probe(origin);if(generation!==scanGeneration)return;add(info,origin);try{const result=await probe(origin,'discover');for(const peer of result.instances||[]){const target=localOrigin(peer.namedUrl)||localOrigin(peer.stableUrl)||(peer.urls||[]).map(localOrigin).find(Boolean);if(target)add(peer,target);}}catch{}}catch{}}}));
 if(generation!==scanGeneration||automatic&&isConnected)return;
 if(automaticScan===generation)automaticScan=0;
 // Address changes are an explicit selection: discovery never redirects a paired session to another origin.

 message(found.size?'Choose an active launcher above.':'No saved launcher responded. Check that the PC is awake, or enter its name/address.');return [...found.values()];
}
$('scan').onclick=()=>{connectionRequested=true;$('connectionPanel').hidden=false;void findActiveLaunchers();};
$('addressForm').onsubmit=event=>{event.preventDefault();const origin=localOrigin($('address').value);if(origin)location.href=origin;else message('Use the local HTTP or HTTPS address shown on the PC');};
$('forget').onclick=()=>{sessionEpoch++;commandEpoch++;identityVerified=false;healthFailures=0;firstFailureAt=0;connectPromise=null;clearTimeout(reconnectTimer);scanGeneration++;automaticScan=0;notice('');if(typeof closeMirror==='function')closeMirror();for(const key of ['realMediaRemoteToken','realMediaLauncherId','realMediaLauncherUrl','realMediaLauncherName'])localStorage.removeItem(key);token=launcherId=permanent=lastName='';connectionRequested=false;showIdentity();connectionState(false);void connect();};

// Build responsive Home tiles from the authenticated snapshot, never from executable arguments or HTML.

async function showShortcuts(){
 if(!isConnected){openConnection();return;}showControls();selectedView='shortcuts';$('controls').hidden=true;document.body.classList.add('shortcuts');$('shortcutsSection').hidden=false;$('shortcutsStatus').textContent='Loading shortcuts…';$('shortcutTiles').replaceChildren();
 try{const model=await api('shortcuts');if(selectedView!=='shortcuts')return;for(const [key,value]of Object.entries(model.colors||{}))if(/^#[0-9a-f]{6}$/i.test(value))document.documentElement.style.setProperty('--home-'+key,value);
  const allowed={tile:['backgroundColor','border','borderRadius','padding','color'],art:['background','border','borderRadius','aspectRatio','boxShadow'],title:['fontSize','fontWeight','margin'],image:['padding','objectFit']};
  const style=(element,type,values)=>{for(const key of allowed[type])if(typeof values?.[key]==='string')element.style[key]=values[key];};
  for(const item of model.items||[]){const tile=document.createElement('button');tile.className='remote-shortcut';tile.type='button';tile.setAttribute('aria-label',item.name);style(tile,'tile',item.styles?.tile);const art=document.createElement('div');art.className='shortcut-art';style(art,'art',item.styles?.art);const fallback=()=>{const span=document.createElement('span');span.className='glyph';span.textContent=item.glyph||'▶';art.replaceChildren(span);};
   if(typeof item.image==='string'&&(/^(data:image\/(png|jpeg|webp|gif|avif);base64,|https?:\/\/)/i.test(item.image))){const image=document.createElement('img');image.src=item.image;image.alt='';image.referrerPolicy='no-referrer';image.loading='lazy';image.onerror=fallback;style(image,'image',item.styles?.image);art.append(image);}else fallback();
   const title=document.createElement('h3');title.textContent=item.name;style(title,'title',item.styles?.title);tile.append(art,title);tile.onclick=async()=>{tile.disabled=true;const ok=await send('shortcut',{key:item.key});tile.disabled=false;if(ok)showControls();};$('shortcutTiles').append(tile);
  }
  $('shortcutsStatus').textContent=model.items?.length?'':'No items are pinned to Home.';
 }catch(error){$('shortcutsStatus').textContent=error.message;requestFailure(error);}
}
$('showShortcuts').onclick=()=>void showShortcuts();

// Read subtitle choices only from the paired launcher; choices are tied to the video that supplied them.

let subtitleRequest=0;
async function showSubtitles(){
 if(!isConnected){openConnection();return;}showControls();selectedView='subtitles';$('controls').hidden=true;$('subtitlesSection').hidden=false;const request=++subtitleRequest,epoch=sessionEpoch;
 $('subtitlesStatus').textContent='Loading subtitles…';$('subtitleChoices').replaceChildren();
 try{const model=await api('subtitles');if(request!==subtitleRequest||epoch!==sessionEpoch||selectedView!=='subtitles')return;healthy();
  if(!model.available){$('subtitlesStatus').textContent=model.message||'No video is playing in the launcher.';return;}
  $('subtitlesStatus').textContent=model.tracks?.length?(model.name||'Current video'):'This video has no available subtitle tracks.';
  for(const track of [{id:'no',label:'Subtitles off'},...(model.tracks||[])]){const button=document.createElement('button');button.type='button';button.textContent=track.label;button.setAttribute('aria-pressed',String(track.id===model.selected));button.onclick=async()=>{button.disabled=true;try{if(await send('subtitle',{media:model.media,track:track.id})){if(selectedView==='subtitles'&&request===subtitleRequest)showControls();}else if(selectedView==='subtitles')$('subtitlesStatus').textContent='Selection was not applied. Refresh the list and try again.';}finally{button.disabled=false;}};$('subtitleChoices').append(button);}
 }catch(error){if(request===subtitleRequest&&epoch===sessionEpoch&&selectedView==='subtitles'){$('subtitlesStatus').textContent=error.message;requestFailure(error);}}
}
$('showSubtitles').onclick=()=>void showSubtitles();$('subtitlesBack').onclick=showControls;$('refreshSubtitles').onclick=()=>void showSubtitles();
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

setInterval(()=>{if(!document.hidden&&!busy)void connect();},10000);
window.addEventListener('online',()=>void connect());document.addEventListener('visibilitychange',()=>{if(!document.hidden){healthFailures=0;firstFailureAt=0;void connect();}else{clearTimeout(reconnectTimer);dx=dy=scroll=0;points.clear();}});void connect();
