'use strict';

// Keep all input scoped to the playback command bridge; never activate another desktop window.

const $=id=>document.getElementById(id),clock=value=>{const seconds=Math.floor(Number(value)||0);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
async function action(value){try{await window.videoControls.action(value);$('error').textContent='';return true;}catch(error){$('error').textContent=error.message;return false;}}
let lastShape='',controlsShown=true,cursorFile,wasRemote=false,cursorPoint,refreshPoint;
// Refresh both hiding and restoration on the non-activating Windows video surface.

const idleCursor=RealMediaCursor.createIdleCursor(hidden=>{document.body.classList.toggle('cursor-hidden',hidden);if(cursorPoint)requestAnimationFrame(()=>{if(document.body.classList.contains('cursor-hidden')!==hidden)return;refreshPoint={...cursorPoint};window.videoControls.refreshCursor(refreshPoint);setTimeout(()=>{refreshPoint=null;},250);});});

function shape(){const rectangles=[{x:0,y:0,width:innerWidth,height:innerHeight}],signature=JSON.stringify(rectangles);if(signature!==lastShape){lastShape=signature;window.videoControls.shape(rectangles);}}

// Draw consistent line icons instead of relying on platform-specific symbol fonts.

const svg=content=>`<svg viewBox="0 0 24 24" aria-hidden="true">${content}</svg>`;
const icons={pause:svg('<path d="M7 4v16M17 4v16" stroke-width="5"/>'),play:svg('<path d="m7 3 14 9-14 9Z" fill="currentColor" stroke="none"/>'),back:svg('<path d="m10 5-7 7 7 7M3 12h18"/>'),next:svg('<path d="m3 4 13 8-13 8ZM21 4v16"/>'),mute:svg('<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8a6 6 0 0 1 0 8M19 4a11 11 0 0 1 0 16"/>'),queue:svg('<path d="M12 4v16M4 12h16"/>'),settings:svg('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"/>')};
icons.muted=svg('<path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="m16 8 6 8m0-8-6 8"/>');

// Replacing a pressed SVG interrupts native click delivery; redraw only on an actual state change.

function setButtonIcon(button,icon){if(button.dataset.icon!==icon){button.dataset.icon=icon;button.innerHTML=icons[icon];}}
const seekIcon=forward=>svg(`<g${forward?' transform="translate(24 0) scale(-1 1)"':''}><path d="M5 7a9 9 0 1 1-1 10M5 2v6h6"/></g><text x="12" y="16" text-anchor="middle" stroke="none" fill="currentColor" font-size="9" font-family="system-ui">10</text>`);
document.querySelectorAll('[data-action]').forEach(button=>{if(button.dataset.action==='seek-relative')button.innerHTML=seekIcon(Number(button.dataset.value)>0);else if(icons[button.dataset.action])button.innerHTML=icons[button.dataset.action];});
$('tracksButton').innerHTML=svg('<path d="M3 3h18v14H12l-5 4v-4H3Z"/><path d="M7 7h10M7 11h7"/>');
document.querySelectorAll('[data-action]').forEach(button=>button.onclick=()=>void action({action:button.dataset.action,...(button.dataset.value?{value:Number(button.dataset.value)}:{})}));
// Keep the list stable while playback updates arrive. Close after a successful choice and resume the fade timer.

function setTrackMenu(open,notify=true){$('tracks').hidden=!open;$('tracksButton').setAttribute('aria-expanded',String(open));if(open)($('subtitles').querySelector('[aria-pressed="true"]')||$('subtitles').querySelector('button'))?.focus();if(notify)void action({action:'track-menu',value:open});shape();}
function renderTracks(state){
 for(const [id,type,selected]of [['audio','audio',state.audioTrack],['subtitles','sub',state.subtitleTrack]]){
  const container=$(id),items=(state.tracks||[]).filter(track=>track.type===type),signature=JSON.stringify(items.map(track=>[track.id,track.title,track.lang]));
  if(container.dataset.tracks!==signature){container.dataset.tracks=signature;container.replaceChildren();for(const track of [{id:'no',title:type==='sub'?'Subtitles off':'Audio off'},...items]){const button=document.createElement('button');button.type='button';button.dataset.track=String(track.id);button.textContent=track.title||track.lang||type+' '+track.id;button.onclick=async()=>{button.disabled=true;try{if(await action({action:type==='sub'?'subtitle':'audio',value:track.id}))setTrackMenu(false);}finally{button.disabled=false;}};container.append(button);}}
  for(const button of container.children)button.setAttribute('aria-pressed',String(button.dataset.track===String(selected||'no')));
 }
}
$('seek').onchange=event=>void action({action:'seek',value:Number(event.target.value)});$('volume').onchange=event=>void action({action:'volume',value:Number(event.target.value)});$('tracksButton').onclick=()=>setTrackMenu($('tracks').hidden);$('closeTracks').onclick=()=>setTrackMenu(false);
window.videoControls.onKey?.(key=>{if($('tracks').hidden)return;if(key==='back'){setTrackMenu(false);return;}const buttons=[...$('tracks').querySelectorAll('#audio button,#subtitles button')],index=Math.max(0,buttons.indexOf(document.activeElement));if(key==='ok')buttons[index]?.click();else{const next=buttons[Math.max(0,Math.min(buttons.length-1,index+(['up','left'].includes(key)?-1:1)))];next?.focus();next?.scrollIntoView({block:'nearest'});}});
window.videoControls.onHide(()=>{document.body.classList.add('controls-hidden');setTrackMenu(false);});
let lastLocal=0;document.addEventListener('pointermove',event=>{if(refreshPoint&&event.clientX===Math.round(refreshPoint.x)&&event.clientY===Math.round(refreshPoint.y)){refreshPoint=null;return;}if(event.isTrusted&&event.pointerType!=='touch'){cursorPoint={x:event.clientX,y:event.clientY};idleCursor.move(event.clientX,event.clientY);}if(event.isTrusted&&(controlsShown||event.clientY>=innerHeight-140)&&Date.now()-lastLocal>500){lastLocal=Date.now();void action({action:'local'});}});document.addEventListener('pointerdown',event=>{if(event.isTrusted)void action({action:'local'});});
window.videoControls.onState(state=>{const file=state.current?.id||state.current?.name;if(file!==cursorFile){setTrackMenu(false,false);cursorFile=file;idleCursor.start();if(state.remoteControl)idleCursor.hide();}if(state.remoteControl&&!wasRemote)idleCursor.hide();wasRemote=!!state.remoteControl;controlsShown=!!state.controlsVisible&&!state.remoteControl;document.body.classList.toggle('controls-hidden',!controlsShown);const pause=$('pause'),mute=document.querySelector('[data-action="mute"]');setButtonIcon(pause,state.paused?'play':'pause');pause.setAttribute('aria-label',state.paused?'Play':'Pause');pause.setAttribute('aria-pressed',String(!!state.paused));setButtonIcon(mute,state.muted?'muted':'mute');mute.setAttribute('aria-label',state.muted?'Unmute':'Mute');mute.setAttribute('aria-pressed',String(!!state.muted));$('title').textContent=state.current?.name||'';$('time').textContent=clock(state.time)+' / '+clock(state.duration);if(document.activeElement!==$('seek')){$('seek').max=state.duration||1;$('seek').value=state.time||0;}if(document.activeElement!==$('volume'))$('volume').value=state.volume??80;renderTracks(state);if(!controlsShown)setTrackMenu(false,false);shape();});
window.addEventListener('resize',shape);shape();
