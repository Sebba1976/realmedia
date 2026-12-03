'use strict';

// Simulate engine stalls and user intervention without relying on a particular damaged media file.

const test=require('node:test'),assert=require('node:assert/strict');
const {createStartupRecovery}=require('../electron/player-startup.cjs');
function fixture(){
 let task,delay;const recovered=[],reports=[];let sample={playing:true,paused:false,buffering:false,seekable:true,time:0};
 const recovery=createStartupRecovery({read:async()=>({...sample}),recover:async(time,active)=>{if(active())recovered.push(time);},report:value=>reports.push(value),setTimer(fn,ms){task=fn;delay=ms;return fn;},clearTimer(){task=null;}});
 return {recovery,recovered,reports,set:value=>Object.assign(sample,value),tick:async()=>{const fn=task;task=null;fn?.();await new Promise(resolve=>setImmediate(resolve));},get pending(){return !!task;},get delay(){return delay;}};
}
test('a stalled start retries exactly once at its existing position and then reports failure',async()=>{
 const f=fixture();f.set({time:.125});await f.recovery.start();assert.equal(f.delay,8000);await f.tick();assert.deepEqual(f.recovered,[.125]);await f.tick();assert.equal(f.recovered.length,1);assert.equal(f.pending,false);assert.equal(f.reports.at(-1).event,'startup-still-stalled');
});
test('normal playback, deliberate Pause, unseekable files and cancellation never cause an automatic seek',async()=>{
 for(const change of [{time:1},{paused:true},{playing:false},{seekable:false}]){const f=fixture();await f.recovery.start();f.set(change);await f.tick();assert.deepEqual(f.recovered,[]);assert.equal(f.pending,false);}
 const f=fixture();await f.recovery.start();f.recovery.cancel();await f.tick();assert.deepEqual(f.recovered,[]);
});
test('buffering receives a bounded wait and recovery stops after playback advances',async()=>{
 const f=fixture();await f.recovery.start();f.set({buffering:true});for(let i=0;i<12;i++)await f.tick();assert.equal(f.pending,false);assert.deepEqual(f.recovered,[]);assert.equal(f.reports.at(-1).event,'waiting-for-data');
 const g=fixture();await g.recovery.start();await g.tick();g.set({time:1});await g.tick();assert.equal(g.pending,false);assert.equal(g.reports.length,1);
});
test('Back or replacing media while an engine query is pending invalidates its retry',async()=>{
 let resolve,task;const recovered=[];let calls=0;
 const recovery=createStartupRecovery({read:()=>++calls===1?Promise.resolve({playing:true,time:0}):new Promise(r=>resolve=r),recover:async t=>recovered.push(t),setTimer(fn){task=fn;},clearTimer(){}});
 await recovery.start();task();recovery.cancel();resolve({playing:true,time:0,seekable:true});await new Promise(r=>setImmediate(r));assert.deepEqual(recovered,[]);
});
test('an unavailable initial timestamp waits for a baseline instead of seeking a normal start',async()=>{
 const f=fixture();f.set({time:null});await f.recovery.start();f.set({time:5});await f.tick();assert.equal(f.delay,2000);assert.deepEqual(f.recovered,[]);f.set({time:7});await f.tick();assert.equal(f.pending,false);
});
