'use strict';

// One subscription updates the menu and an open update dialog without interrupting playback.

let latestAppUpdate;
function renderAppUpdate(state){
 latestAppUpdate=state;const menu=document.querySelector('[data-action="appUpdates"]');if(menu)menu.textContent=state.phase==='available'||state.phase==='ready'?`App updates · ${state.latestVersion} available`:'App updates';
 const form=$('appUpdateForm');if(!form)return;
 $('updateVersions').textContent=`Installed version: ${state.currentVersion}${state.currentCommit?' · Commit: '+state.currentCommit.slice(0,7):''}${state.latestVersion?' · Available: '+state.latestVersion:''}`;
 $('updateMessage').textContent=state.supported?state.message:state.reason;
 const dirty=form.elements.repository.value.trim()!==state.repository||form.elements.automatic.checked!==state.automatic;
 if(dirty&&state.supported)$('updateMessage').textContent='Save the changed settings or check for updates before downloading.';
 const busy=['checking','downloading','installing'].includes(state.phase);
 for(const control of form.querySelectorAll('input,button'))control.disabled=busy;
 $('checkAppUpdate').disabled=busy||!state.supported;$('downloadAppUpdate').hidden=dirty||!state.latestVersion||!['available','error','downloading'].includes(state.phase);$('downloadAppUpdate').disabled=busy||!state.supported;
 $('installAppUpdate').hidden=dirty||state.phase!=='ready';$('installAppUpdate').disabled=busy||!state.supported;
 const downloads=$('updateDownloads');downloads.hidden=dirty||!state.repository;downloads.href=state.repository?state.repository+'/releases':'#';
}
async function appUpdatesEditor(){
 if(!window.nativeMedia?.updatesStatus){toast('App updates require the Windows desktop edition');return;}
 try{
  const state=await window.nativeMedia.updatesStatus();
  showModal('App updates',`<form id="appUpdateForm" class="form"><p id="updateVersions"></p><label>GitHub updates repository<input name="repository" maxlength="240" placeholder="https://github.com/owner/repository" value="${escapeHTML(state.repository)}" autocomplete="off" spellcheck="false"></label><label class="toggle"><input type="checkbox" name="automatic" ${state.automatic?'checked':''}> Check when the app starts</label><p class="muted">Updates use published Windows releases from this repository. Restarting to install stops playback; your library and settings are kept.</p><p id="updateMessage" role="status" aria-live="polite"></p><a id="updateDownloads" target="_blank" rel="noopener noreferrer" hidden>Release downloads / portable updates</a><div class="buttons"><button type="submit" class="ghost">Save settings</button><button type="button" id="checkAppUpdate" class="ghost">Check for updates</button></div><div class="buttons"><button type="button" id="downloadAppUpdate" class="primary" hidden>Download update</button><button type="button" id="installAppUpdate" class="primary" hidden>Restart and install</button></div></form>`);
  const form=$('appUpdateForm');form.addEventListener('input',()=>renderAppUpdate(latestAppUpdate));
  const save=async()=>{const next=await window.nativeMedia.configureUpdates({repository:form.elements.repository.value,automatic:form.elements.automatic.checked});form.elements.repository.value=next.repository;renderAppUpdate(next);return next;};
  const action=async work=>{try{renderAppUpdate(await work());}catch(error){if($('updateMessage'))$('updateMessage').textContent=error.message;}};
  form.onsubmit=event=>{event.preventDefault();void action(save);};
  $('checkAppUpdate').onclick=()=>void action(async()=>{await save();return window.nativeMedia.checkUpdates();});
  $('downloadAppUpdate').onclick=()=>void action(()=>window.nativeMedia.downloadUpdate());$('installAppUpdate').onclick=()=>void action(()=>window.nativeMedia.installUpdate());renderAppUpdate(state);
 }catch(error){toast(error.message);}
}
document.addEventListener('DOMContentLoaded',()=>{window.nativeMedia?.onUpdateState?.(renderAppUpdate);});
