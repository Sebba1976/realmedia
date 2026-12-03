'use strict';

// Desktop settings own pairing and revocation; no PIN or token enters library backups.

async function remoteSettingsEditor(){
 if(!window.nativeMedia?.remoteStatus){toast('Remote hosting requires the Windows desktop app');return;}
 try{
  const state=await window.nativeMedia.remoteStatus();
  showModal('Mobile remote control',`<form class="form" id="remoteSettings"><label class="toggle"><input type="checkbox" name="enabled" ${state.enabled?'checked':''}> Enable remote on this local network</label><label>New 4 digit PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" placeholder="Leave blank to keep existing PIN"></label><label class="toggle"><input type="checkbox" name="revoke"> Revoke all paired devices</label><label class="toggle"><input type="checkbox" name="renewCertificate"> Refresh certificate to enable the permanent address, or after expiry (devices must trust it again)</label><p>${state.pairedDevices} paired device(s). Changing the PIN also revokes existing devices.</p><p id="remoteAddresses"></p><p class="muted">First open the setup address on your phone/tablet. Install and trust the downloaded local certificate, checking its fingerprint below, then open the HTTPS remote address and enter the PIN. Use the permanent launcher-ID address when pairing and installing the phone remote. It follows IP changes using mDNS on this local network. Existing IP-based remotes need a one-time certificate refresh and pairing at the permanent address; IP addresses remain fallbacks. If an installed phone remote stops connecting, reopen the current Remote address in the phone browser. Keep both devices on the same trusted Wi-Fi. Allow private-network firewall access if Windows asks.</p><p id="remoteFingerprint" class="muted" style="overflow-wrap:anywhere"></p><p id="remoteError" role="status"></p><button class="primary">Save and restart remote</button></form>`);
  const addresses=$('remoteAddresses');for(const [label,urls] of [['Launcher ID',[state.id]],['Permanent remote',[state.stableUrl]],['Permanent setup',[state.stableSetupUrl]],['IP setup',state.setupUrls],['IP remote',state.urls]])for(const url of urls){const line=document.createElement('div');line.textContent=label+': '+url;addresses.append(line);}
  $('remoteFingerprint').textContent=state.fingerprint?'Certificate SHA-256: '+state.fingerprint:'';
  $('remoteError').textContent=[state.error,state.identityError,!state.running&&state.enabled?'Remote is not running. Save to restart it.':'',state.certificateWarning].filter(Boolean).join(' ');
  $('remoteSettings').onsubmit=async event=>{event.preventDefault();const form=event.target;try{const value={enabled:form.elements.enabled.checked,revoke:form.elements.revoke.checked,renewCertificate:form.elements.renewCertificate.checked};if(form.elements.pin.value)value.pin=form.elements.pin.value;await window.nativeMedia.configureRemote(value);await remoteSettingsEditor();toast('Remote settings saved');}catch(error){$('remoteError').textContent=error.message;}};
 }catch(error){toast(error.message);}
}

// Spatial focus navigation follows the visible launcher controls, including Series levels.

let remotePointer={x:300,y:200},pointerDot,remoteFocusKey;

// Give a selected file a persistent outline and bring off-screen grid rows into view.

function selectRemoteItem(item){document.querySelectorAll('.remote-selected').forEach(previous=>previous.classList.remove('remote-selected'));item.focus({preventScroll:true});item.classList.add('remote-selected');if(item.matches('.tile'))remoteFocusKey={id:item.dataset.id,kind:item.dataset.kind};item.scrollIntoView({block:'nearest',inline:'nearest'});}
function remoteNavigation(action){
 const scope=!$('modal').hidden?$('modal'):!$('drawer').hidden?$('drawer'):document;
 const items=[...scope.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(item=>!item.disabled&&!item.closest('[hidden],[inert]')&&item.getClientRects().length&&getComputedStyle(item).visibility!=='hidden');if(!items.length)return;
 const remembered=items.find(item=>item.matches('.tile')&&item.dataset.id===remoteFocusKey?.id&&item.dataset.kind===remoteFocusKey?.kind);
 let current=items.includes(document.activeElement)?document.activeElement:remembered;
 if(!current){current=items.find(item=>item.matches('.tile'))||items[0];selectRemoteItem(current);if(action!=='ok')return;}
 if(action==='ok'){current.click();return;}
 // Up from the first grid row reaches the selected section; left/right stay on section tabs.

 const tabs=[...document.querySelectorAll('#tabs button')];
 if(scope===document&&current.matches('#tabs button')){
  if(action==='left'||action==='right'){selectRemoteItem(tabs[Math.max(0,Math.min(tabs.length-1,tabs.indexOf(current)+(action==='right'?1:-1)))]);return;}
  if(action==='down'){const tile=items.find(item=>item.matches('.tile'));if(tile){selectRemoteItem(tile);return;}}
 }
 if(scope===document&&action==='up'&&current.matches('.tile')){const first=document.querySelector('.tile');if(first&&Math.abs(current.offsetTop-first.offsetTop)<5){selectRemoteItem(document.querySelector('#tabs .active')||tabs[0]);return;}}
 const bounds=current.getBoundingClientRect(),horizontal=action==='left'||action==='right',positive=action==='right'||action==='down';
 const candidates=items.filter(item=>item!==current).map(item=>{const r=item.getBoundingClientRect(),dx=r.x+r.width/2-bounds.x-bounds.width/2,dy=r.y+r.height/2-bounds.y-bounds.height/2,primary=horizontal?dx:dy,cross=horizontal?dy:dx,aligned=horizontal?r.bottom>bounds.top&&r.top<bounds.bottom:r.right>bounds.left&&r.left<bounds.right;return {item,primary,score:Math.abs(primary)+Math.abs(cross)*4,aligned};}).filter(item=>positive?item.primary>5:item.primary< -5).sort((a,b)=>Number(b.aligned)-Number(a.aligned)||a.score-b.score);
 selectRemoteItem(candidates[0]?.item||current);
}

// Mirror coordinates use the actual launcher viewport, including any scrolled container under a finger.

function remoteScreenPoint(command){const x=Math.round(command.x*(innerWidth-1)),y=Math.round(command.y*(innerHeight-1)),element=document.elementFromPoint(x,y);if(command.action==='screen-tap'){const item=element?.closest('button,a,.tile,input,select');if(item){selectRemoteItem(item);item.click();}else if(typeof revealPhotoControls==='function'&&!document.querySelector('#photoViewer')?.hidden)revealPhotoControls();return;}
 let parent=element;while(parent){const style=getComputedStyle(parent);if((/auto|scroll/.test(style.overflowY)&&parent.scrollHeight>parent.clientHeight)||(/auto|scroll/.test(style.overflowX)&&parent.scrollWidth>parent.clientWidth))break;parent=parent.parentElement;}(parent||document.scrollingElement).scrollBy({left:-command.dx,top:-command.dy,behavior:'instant'});
}
function handleRemoteAction(command){
 if(command.action==='screen-tap'||command.action==='screen-scroll'){remoteScreenPoint(command);return;}
 const action=command.action;if(action==='hide-pointer'){if(pointerDot)pointerDot.hidden=true;document.body.classList.add('remote-pointer-hidden');return;}if(action==='menu'){if(typeof closePhotoViewer==='function'&&document.querySelector('#photoViewer')?.hidden===false)closePhotoViewer();showDrawer();selectRemoteItem($('drawer').querySelector('[data-action=exit]'));return;}if(typeof closePhotoViewer==='function'&&!document.querySelector('#photoViewer')?.hidden){if(action==='back')closePhotoViewer();else if(action==='left')stepPhoto(-1);else if(action==='right')stepPhoto(1);else revealPhotoControls();return;}
 if(action==='back'){
  if(!$('modal').hidden||!$('drawer').hidden){closeAll();return;}
  if(typeof seriesLocation!=='undefined'&&tab==='series'&&seriesLocation.showId){if(seriesLocation.seasonId)navigateSeries(seriesLocation.showId);else navigateSeries();return;}
  if(!$('searchPanel').hidden){$('search').value='';$('searchPanel').hidden=true;render();return;}
  tab='home';render();return;
 }
 if(action==='move'||action==='click'||action==='scroll'){
  if(!pointerDot){pointerDot=document.createElement('div');pointerDot.setAttribute('aria-hidden','true');Object.assign(pointerDot.style,{position:'fixed',width:'14px',height:'14px',border:'2px solid white',borderRadius:'50%',background:'#4269cc',pointerEvents:'none',zIndex:99999});document.body.append(pointerDot);}
  pointerDot.hidden=false;document.body.classList.remove('remote-pointer-hidden');
  remotePointer.x=Math.max(0,Math.min(innerWidth-1,remotePointer.x+(command.dx||0)));remotePointer.y=Math.max(0,Math.min(innerHeight-1,remotePointer.y+(action==='move'?command.dy||0:0)));pointerDot.style.left=remotePointer.x+'px';pointerDot.style.top=remotePointer.y+'px';
  const element=document.elementFromPoint(remotePointer.x,remotePointer.y);
  if(action==='click')element?.closest('button,a,.tile,input,select')?.click();
  if(action==='scroll'){let parent=element;while(parent&&parent.scrollHeight<=parent.clientHeight)parent=parent.parentElement;(parent||document.scrollingElement).scrollTop-=command.dy;}
  return;
 }
 if(['up','down','left','right','ok'].includes(action))remoteNavigation(action);
}
window.nativeMedia?.onRemoteAction?.(handleRemoteAction);

// Arrow keys navigate the launcher without taking arrow editing away from text fields or playback.

document.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||event.target.closest('input,textarea,select,[contenteditable="true"]')||document.body.classList.contains('native-video-active')||document.querySelector('#photoViewer')?.hidden===false||!$('browserMedia')?.hidden)return;
 const action={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[event.key];
 if(action){event.preventDefault();remoteNavigation(action);}
});

// Actual local mouse movement restores the launcher cursor after the remote trackpad closes.

document.addEventListener('pointermove',event=>{if(event.isTrusted&&event.pointerType!=='touch')document.body.classList.remove('remote-pointer-hidden');},{passive:true});
