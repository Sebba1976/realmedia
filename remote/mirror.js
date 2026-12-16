'use strict';

// Request live previews only while the paired user has this view open; never store frames in the PWA cache.

let mirrorOpen=false,mirrorGeneration=0,mirrorTimer,mirrorRequest,mirrorURL='',mirrorFrame='',mirrorBusy=false,mirrorScroll={dx:0,dy:0,x:.5,y:.5};
const mirrorPoints=new Map();let mirrorStart,mirrorTravel=0,mirrorMultiple=false;
let mirrorZoom=1,mirrorPan={x:0,y:0},mirrorGesture,mirrorGestureFrame;
let mirrorFullscreen=false;

// Use native full-screen when the browser supports it; the CSS viewport layout also works in installed PWAs.

function enterMirrorFullscreen(){const section=$('mirrorSection');if(section.requestFullscreen)void section.requestFullscreen().catch(()=>{});}
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===$('mirrorSection'))mirrorFullscreen=true;else if(mirrorFullscreen){mirrorFullscreen=false;if(mirrorOpen){closeMirror();showControls();}}});

// Zoom the preview locally, preserving the pinch centre and bounded one-finger panning.

function applyMirrorZoom(){const r=$('mirrorSurface').getBoundingClientRect();mirrorPan.x=Math.max(-r.width*(mirrorZoom-1),Math.min(0,mirrorPan.x));mirrorPan.y=Math.max(-r.height*(mirrorZoom-1),Math.min(0,mirrorPan.y));$('mirrorImage').style.transform=`translate(${mirrorPan.x}px,${mirrorPan.y}px) scale(${mirrorZoom})`;}
function resetMirrorZoom(){mirrorZoom=1;mirrorPan={x:0,y:0};mirrorGesture=null;applyMirrorZoom();}
function mirrorContacts(){const points=[...mirrorPoints.values()],x=points.reduce((n,p)=>n+p.x,0)/points.length,y=points.reduce((n,p)=>n+p.y,0)/points.length;return {x,y,radius:Math.sqrt(points.reduce((n,p)=>n+(p.x-x)**2+(p.y-y)**2,0)/points.length)};}
function beginMirrorGesture(){if(mirrorPoints.size<2){mirrorGesture=null;return;}const p=mirrorContacts();mirrorGesture={...p,lastX:p.x,lastY:p.y,zoom:mirrorZoom,pan:{...mirrorPan},mode:null};}
function updateMirrorGesture(){
 mirrorGestureFrame=null;if(mirrorPoints.size<2||!mirrorGesture)return;
 const p=mirrorContacts(),g=mirrorGesture;
 if(!g.mode){if(Math.abs(p.radius-g.radius)>Math.max(8,g.radius*.12))g.mode='zoom';else if(Math.hypot(p.x-g.x,p.y-g.y)>8)g.mode='scroll';}
 if(g.mode==='zoom'){
  mirrorScroll.dx=mirrorScroll.dy=0;mirrorZoom=Math.max(1,Math.min(4,g.zoom*p.radius/Math.max(1,g.radius)));
  const r=surface.getBoundingClientRect(),ratio=mirrorZoom/g.zoom;mirrorPan={x:p.x-r.left-(g.x-r.left-g.pan.x)*ratio,y:p.y-r.top-(g.y-r.top-g.pan.y)*ratio};applyMirrorZoom();
 }else if(g.mode==='scroll'){
  const position=mirrorPosition(p.x,p.y);if(position)mirrorScroll={x:position.x,y:position.y,dx:mirrorScroll.dx+(p.x-g.lastX)/position.scale,dy:mirrorScroll.dy+(p.y-g.lastY)/position.scale};
 }
 if(g.mode){g.lastX=p.x;g.lastY=p.y;}
}
$('mirrorReset').onclick=resetMirrorZoom;
window.addEventListener('resize',()=>{mirrorGesture=null;applyMirrorZoom();});
function closeMirror(){mirrorFullscreen=false;if(document.fullscreenElement===$('mirrorSection'))void document.exitFullscreen().catch(()=>{});resetMirrorZoom();mirrorOpen=false;mirrorGeneration++;clearTimeout(mirrorTimer);mirrorRequest?.abort();mirrorPoints.clear();mirrorScroll.dx=mirrorScroll.dy=0;mirrorFrame='';$('mirrorSection').hidden=true;document.body.classList.remove('mirroring');$('toggleMirror').setAttribute('aria-expanded','false');$('mirrorImage').removeAttribute('src');if(mirrorURL)URL.revokeObjectURL(mirrorURL);mirrorURL='';}
async function refreshMirror(){
 if(!mirrorOpen||document.hidden||!token)return;
 const generation=mirrorGeneration,epoch=sessionEpoch;mirrorRequest=new AbortController();const request=mirrorRequest,timer=setTimeout(()=>request.abort(),8000);
 try{const response=await fetch('/api/screen',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:request.signal});if(!mirrorOpen||generation!==mirrorGeneration||epoch!==sessionEpoch)return;if(!response.ok){const result=await response.json(),error=Error(result.error);error.status=response.status;throw error;}
  const blob=await response.blob();if(!mirrorOpen||generation!==mirrorGeneration)return;const url=URL.createObjectURL(blob),previous=mirrorURL;mirrorURL=url;$('mirrorImage').src=url;await $('mirrorImage').decode();if(!mirrorOpen||generation!==mirrorGeneration){if(previous)URL.revokeObjectURL(previous);return;}mirrorFrame=response.headers.get('X-Remote-Frame')||'';if(previous)URL.revokeObjectURL(previous);$('mirrorStatus').textContent='';$('mirrorStatus').hidden=true;$('mirrorSurface').style.aspectRatio=$('mirrorImage').naturalWidth+'/'+$('mirrorImage').naturalHeight;applyMirrorZoom();
  healthy();
 }catch(error){if(mirrorOpen&&generation===mirrorGeneration&&epoch===sessionEpoch&&!document.hidden){$('mirrorStatus').textContent=error.name==='AbortError'?'Preview timed out. Retrying…':error.message;$('mirrorStatus').hidden=false;if(error.name==='AbortError'||error instanceof TypeError)error.reconnect=true;requestFailure(error);}}
 finally{clearTimeout(timer);if(mirrorOpen&&generation===mirrorGeneration&&!document.hidden)mirrorTimer=setTimeout(refreshMirror,500);}
}
$('toggleMirror').onclick=()=>{if(!isConnected){openConnection();return;}if(mirrorOpen){closeMirror();showControls();return;}showControls();selectedView='mirror';$('controls').hidden=true;$('connectionPanel').hidden=true;mirrorOpen=true;$('mirrorSection').hidden=false;resetMirrorZoom();document.body.classList.add('mirroring');$('toggleMirror').setAttribute('aria-expanded','true');enterMirrorFullscreen();void refreshMirror();};$('closeMirror').onclick=()=>{closeMirror();showControls();};

// Ignore letterboxing and map each tap to the visible image rather than the surrounding phone screen.

function mirrorPosition(x,y){const image=$('mirrorImage'),r=image.getBoundingClientRect();if(!image.naturalWidth||!mirrorFrame)return null;const scale=Math.min(r.width/image.naturalWidth,r.height/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale,left=r.left+(r.width-width)/2,top=r.top+(r.height-height)/2;if(x<left||x>left+width||y<top||y>top+height)return null;return {x:(x-left)/width,y:(y-top)/height,scale};}
const surface=$('mirrorSurface');
// Process all contacts together per frame so a parallel slide is distinct from a pinch.

surface.onpointerdown=event=>{event.preventDefault();surface.setPointerCapture(event.pointerId);mirrorPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});if(mirrorPoints.size===1){mirrorStart=Date.now();mirrorTravel=0;mirrorMultiple=false;}else{mirrorMultiple=true;mirrorScroll.dx=mirrorScroll.dy=0;}beginMirrorGesture();};
surface.onpointermove=event=>{const previous=mirrorPoints.get(event.pointerId);if(!previous)return;const dx=event.clientX-previous.x,dy=event.clientY-previous.y;mirrorTravel+=Math.abs(dx)+Math.abs(dy);mirrorPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});if(mirrorPoints.size===1){if(mirrorZoom>1){mirrorPan.x+=dx;mirrorPan.y+=dy;applyMirrorZoom();}return;}if(!mirrorGestureFrame)mirrorGestureFrame=requestAnimationFrame(updateMirrorGesture);};
surface.onpointerup=event=>{if(mirrorGestureFrame){cancelAnimationFrame(mirrorGestureFrame);updateMirrorGesture();}mirrorPoints.delete(event.pointerId);beginMirrorGesture();if(!mirrorPoints.size&&!mirrorMultiple&&mirrorTravel<12&&Date.now()-mirrorStart<600){const position=mirrorPosition(event.clientX,event.clientY);if(position)void send('screen-tap',{frame:mirrorFrame,x:position.x,y:position.y});}};
surface.onpointercancel=event=>{mirrorPoints.delete(event.pointerId);mirrorMultiple=true;mirrorScroll.dx=mirrorScroll.dy=0;beginMirrorGesture();};

// Coalesce two-finger movement and discard excess instead of building a delayed command backlog.

setInterval(async()=>{if(!mirrorOpen||document.hidden||mirrorBusy||!mirrorFrame||!(mirrorScroll.dx||mirrorScroll.dy))return;const pending={...mirrorScroll};mirrorScroll.dx=mirrorScroll.dy=0;mirrorBusy=true;try{await send('screen-scroll',{frame:mirrorFrame,x:pending.x,y:pending.y,dx:Math.max(-200,Math.min(200,Math.round(pending.dx))),dy:Math.max(-200,Math.min(200,Math.round(pending.dy)))});}finally{mirrorBusy=false;}},80);
document.addEventListener('visibilitychange',()=>{mirrorGeneration++;clearTimeout(mirrorTimer);mirrorRequest?.abort();mirrorPoints.clear();mirrorScroll.dx=mirrorScroll.dy=0;if(mirrorOpen&&!document.hidden)void refreshMirror();});
window.addEventListener('pagehide',closeMirror);
