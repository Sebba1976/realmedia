'use strict';

// Probe configured folders in short-lived workers so an unavailable share cannot block Electron.

const path=require('node:path'),{spawn}=require('node:child_process');
function createNetworkKeepalive({launch=spawn,timers=globalThis,interval=60000,timeout=8000,concurrency=2,platform=process.platform}={}){
 if(platform!=='win32')return {update(){},stop(){}};
 let roots=[],timer,stopped=false;
 const active=new Map(),pending=[];
 const script=path.join(__dirname,'network-probe.ps1').replace(/app\.asar([\\/])/,'app.asar.unpacked$1');
 function pump(){
  while(!stopped&&active.size<concurrency&&pending.length){
   const root=pending.shift();if(!roots.includes(root)||active.has(root))continue;
   let child;try{child=launch('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script],{windowsHide:true,shell:false,stdio:['pipe','ignore','ignore']});}catch{continue;}
   const job={child,timer:null};active.set(root,job);
   const finish=()=>{if(active.get(root)!==job)return;timers.clearTimeout(job.timer);active.delete(root);pump();};
   child.once('error',finish);child.once('exit',finish);child.stdin.on('error',()=>{});
   job.timer=timers.setTimeout(()=>{child.kill();finish();},timeout);job.timer?.unref?.();
   child.stdin.end(root);
  }
 }
 function tick(){for(const root of roots)if(!active.has(root)&&!pending.includes(root))pending.push(root);pump();}
 return {
  update(values){
   if(stopped||!Array.isArray(values)||values.length>128)return;
   const next=[...new Map(values.filter(value=>typeof value==='string'&&value.length<=32767&&!/[\x00-\x1f]/.test(value)&&!/^\\\\[?.]\\/.test(value)&&path.win32.isAbsolute(value)).map(value=>{const root=path.win32.normalize(value);return [root.toLowerCase(),root];})).values()];
   if(next.length===roots.length&&next.every((root,index)=>root===roots[index]))return;roots=next;
   for(const [root,job]of active)if(!roots.includes(root)){timers.clearTimeout(job.timer);active.delete(root);job.child.kill();}
   if(roots.length&&!timer){timer=timers.setInterval(tick,interval);timer?.unref?.();}
   if(!roots.length&&timer){timers.clearInterval(timer);timer=null;}
   tick();
  },
  stop(){stopped=true;if(timer)timers.clearInterval(timer);timer=null;pending.length=0;roots=[];for(const job of active.values()){timers.clearTimeout(job.timer);job.child.kill();}active.clear();}
 };
}
module.exports={createNetworkKeepalive};
