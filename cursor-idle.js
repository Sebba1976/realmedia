'use strict';

// Cursor visibility follows real movement, independently of menus, playback updates and keyboard commands.

(function(root){
 function createIdleCursor(changed,timers=globalThis){
  let timer,active=false,lastPoint,hidden=false;
  const cancel=()=>{if(timer!==undefined)timers.clearTimeout(timer);timer=undefined;};
  const publish=value=>{if(hidden!==value){hidden=value;changed(value);}};
  const schedule=()=>{cancel();timer=timers.setTimeout(()=>{timer=undefined;if(active)publish(true);},3000);};
  return {start(){active=true;lastPoint=null;publish(false);schedule();},move(x,y){if(!active||!Number.isFinite(x)||!Number.isFinite(y))return;if(lastPoint&&lastPoint.x===x&&lastPoint.y===y)return;lastPoint={x,y};publish(false);schedule();},hide(){cancel();if(active)publish(true);},stop(){active=false;cancel();lastPoint=null;publish(false);}};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={createIdleCursor};else root.RealMediaCursor={createIdleCursor};
})(globalThis);
