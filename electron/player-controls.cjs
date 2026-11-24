'use strict';

// Separate visibility policy from video decoding. Remote activity never reveals the TV controls.

function createPlayerControls(changed,timers=globalThis){
 let active=false,visible=true,remote=false,timer,lastPoint;
 const publish=()=>changed({controlsVisible:visible,remoteControl:remote});
 const cancel=()=>{if(timer)timers.clearTimeout(timer);timer=null;};
 const schedule=()=>{cancel();if(active&&!remote)timer=timers.setTimeout(()=>{visible=false;timer=null;publish();},5000);};
 return {
  start(){active=true;visible=!remote;schedule();publish();},
  stop(){active=false;cancel();visible=true;remote=false;lastPoint=null;publish();},
  remote(){remote=true;visible=false;cancel();publish();},
  local(){remote=false;visible=true;schedule();publish();},
  pointer(point,bounds){const moved=lastPoint&&Math.abs(point.x-lastPoint.x)+Math.abs(point.y-lastPoint.y)>=2;lastPoint=point;if(active&&moved&&point.x>=bounds.x&&point.x<bounds.x+bounds.width&&point.y>=bounds.y+bounds.height-140&&point.y<bounds.y+bounds.height)this.local();},
  state(){return {controlsVisible:visible,remoteControl:remote};},
  dispose(){cancel();active=false;}
 };
}
module.exports={createPlayerControls};
