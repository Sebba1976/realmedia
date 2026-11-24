'use strict';

// Request live previews only while the paired user has this view open; never store frames in the PWA cache.

let mirrorOpen=false,mirrorGeneration=0,mirrorTimer,mirrorRequest,mirrorURL='',mirrorFrame='',mirrorBusy=false,mirrorScroll={dx:0,dy:0,x:.5,y:.5};
const mirrorPoints=new Map();let mirrorStart,mirrorTravel=0,mirrorMultiple=false;
function closeMirror(){mirrorOpen=false;mirrorGeneration++;clearTimeout(mirrorTimer);mirrorRequest?.abort();mirrorPoints.clear();mirrorScroll.dx=mirrorScroll.dy=0;mirrorFrame='';$('mirrorSection').hidden=true;document.body.classList.remove('mirroring');$('toggleMirror').setAttribute('aria-expanded','false');$('mirrorImage').removeAttribute('src');if(mirrorURL)URL.revokeObjectURL(mirrorURL);mirrorURL='';}
async function refreshMirror(){
 if(!mirrorOpen||document.hidden||!token)return;
 const generation=mirrorGeneration;mirrorRequest=new AbortController();
 try{const response=await fetch('/api/screen',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:mirrorRequest.signal});if(!response.ok){const error=await response.json();if(response.status===401){closeMirror();void connect();}throw Error(error.error);}
  const blob=await response.blob();if(!mirrorOpen||generation!==mirrorGeneration)return;const url=URL.createObjectURL(blob),previous=mirrorURL;mirrorURL=url;$('mirrorImage').src=url;await $('mirrorImage').decode();if(!mirrorOpen||generation!==mirrorGeneration){if(previous)URL.revokeObjectURL(previous);return;}mirrorFrame=response.headers.get('X-Remote-Frame')||'';if(previous)URL.revokeObjectURL(previous);$('mirrorStatus').textContent='Tap an item · Slide two fingers to scroll';
 }catch(error){if(error.name!=='AbortError')$('mirrorStatus').textContent=error.message;}
 finally{if(mirrorOpen&&generation===mirrorGeneration&&!document.hidden)mirrorTimer=setTimeout(refreshMirror,500);}
}
$('toggleMirror').onclick=()=>{if(mirrorOpen){closeMirror();return;}mirrorOpen=true;$('mirrorSection').hidden=false;document.body.classList.add('mirroring');$('toggleMirror').setAttribute('aria-expanded','true');void refreshMirror();};$('closeMirror').onclick=closeMirror;

// Ignore letterboxing and map each tap to the visible image rather than the surrounding phone screen.

function mirrorPosition(x,y){const image=$('mirrorImage'),r=image.getBoundingClientRect();if(!image.naturalWidth||!mirrorFrame)return null;const scale=Math.min(r.width/image.naturalWidth,r.height/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale,left=r.left+(r.width-width)/2,top=r.top+(r.height-height)/2;if(x<left||x>left+width||y<top||y>top+height)return null;return {x:(x-left)/width,y:(y-top)/height,scale};}
const surface=$('mirrorSurface');
surface.onpointerdown=event=>{event.preventDefault();surface.setPointerCapture(event.pointerId);mirrorPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});if(mirrorPoints.size===1){mirrorStart=Date.now();mirrorTravel=0;mirrorMultiple=false;}else{mirrorMultiple=true;mirrorScroll.dx=mirrorScroll.dy=0;}};
surface.onpointermove=event=>{const previous=mirrorPoints.get(event.pointerId);if(!previous)return;const dx=event.clientX-previous.x,dy=event.clientY-previous.y;mirrorTravel+=Math.abs(dx)+Math.abs(dy);mirrorPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});if(mirrorPoints.size<2)return;const points=[...mirrorPoints.values()],x=points.reduce((sum,p)=>sum+p.x,0)/points.length,y=points.reduce((sum,p)=>sum+p.y,0)/points.length,position=mirrorPosition(x,y);if(!position)return;mirrorScroll={x:position.x,y:position.y,dx:mirrorScroll.dx+dx/position.scale/points.length,dy:mirrorScroll.dy+dy/position.scale/points.length};};
surface.onpointerup=event=>{mirrorPoints.delete(event.pointerId);if(!mirrorPoints.size&&!mirrorMultiple&&mirrorTravel<12&&Date.now()-mirrorStart<600){const position=mirrorPosition(event.clientX,event.clientY);if(position)void send('screen-tap',{frame:mirrorFrame,x:position.x,y:position.y});}};
surface.onpointercancel=event=>{mirrorPoints.delete(event.pointerId);mirrorMultiple=true;mirrorScroll.dx=mirrorScroll.dy=0;};

// Coalesce two-finger movement and discard excess instead of building a delayed command backlog.

setInterval(async()=>{if(!mirrorOpen||document.hidden||mirrorBusy||!mirrorFrame||!(mirrorScroll.dx||mirrorScroll.dy))return;const pending={...mirrorScroll};mirrorScroll.dx=mirrorScroll.dy=0;mirrorBusy=true;try{await send('screen-scroll',{frame:mirrorFrame,x:pending.x,y:pending.y,dx:Math.max(-200,Math.min(200,Math.round(pending.dx))),dy:Math.max(-200,Math.min(200,Math.round(pending.dy)))});}finally{mirrorBusy=false;}},80);
document.addEventListener('visibilitychange',()=>{mirrorGeneration++;clearTimeout(mirrorTimer);mirrorRequest?.abort();mirrorPoints.clear();mirrorScroll.dx=mirrorScroll.dy=0;if(mirrorOpen&&!document.hidden)void refreshMirror();});
window.addEventListener('pagehide',closeMirror);
