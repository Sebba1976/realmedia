'use strict';

// Recover one stalled start at its existing position, without skipping the opening or undoing Pause.

function createStartupRecovery({read,recover,report=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}){
 let generation=0,timer;
 const cancel=()=>{generation++;clearTimer(timer);};
 async function start(){
  cancel();const ticket=generation;let first,elapsed=0,retried=false;
  const active=()=>ticket===generation;
  const later=ms=>{elapsed+=ms;timer=setTimer(()=>void check(),ms);};
  const record=(event,snapshot)=>{try{report({event,...snapshot});}catch{}};
  async function check(){
   try{
    const sample=await read();if(!active())return;
    if(sample.paused||!sample.playing)return cancel();
    if(!Number.isFinite(first.time)&&Number.isFinite(sample.time)){first=sample;return later(2000);}
    if(Number.isFinite(sample.time)&&Math.abs(sample.time-first.time)>.25)return cancel();
    // A network underrun needs data, not repeated seeks that discard its cache.

    if(sample.buffering){if(elapsed<30000)return later(2000);record('waiting-for-data',sample);return cancel();}
    if(!retried&&sample.seekable&&Number.isFinite(sample.time)){
     retried=true;record('retry-at-current-position',sample);
     await recover(sample.time,active);if(active())later(8000);return;
    }
    record('startup-still-stalled',sample);cancel();
   }catch(error){if(active()){record('startup-check-failed',{error:error.message});cancel();}}
  }
  try{first=await read();if(active())later(8000);}catch(error){if(active()){record('startup-check-failed',{error:error.message});cancel();}}
 }
 return {start,cancel};
}
module.exports={createStartupRecovery};
