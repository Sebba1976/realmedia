'use strict';

// Offline sources must stay bounded and disconnecting a folder must cancel its outstanding probe.

const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createNetworkKeepalive}=require('../electron/network-keepalive.cjs');
function fixture(){
 let id=0;const timeouts=new Map(),intervals=new Map(),children=[];
 const timers={setTimeout(fn,ms){timeouts.set(++id,{fn,ms});return id;},clearTimeout(key){timeouts.delete(key);},setInterval(fn,ms){intervals.set(++id,{fn,ms});return id;},clearInterval(key){intervals.delete(key);}};
 const keeper=createNetworkKeepalive({platform:'win32',timers,launch(exe,args,options){const child=new EventEmitter();child.stdin=new EventEmitter();child.stdin.end=root=>{child.root=root;};child.kill=()=>{child.killed=true;};children.push({child,exe,args,options});return child;}});
 return {keeper,timeouts,intervals,children};
}
test('folder probes deduplicate roots, preserve case, use hidden workers and repeat once a minute',()=>{
 const f=fixture(),roots=['\\\\Server\\Media\\Films','\\\\Server\\Media\\Films'];f.keeper.update(roots);
 assert.equal(f.children.length,1);assert.equal(f.children[0].child.root,roots[0]);assert.equal(f.children[0].options.windowsHide,true);assert.equal(f.children[0].options.shell,false);assert.equal([...f.intervals.values()][0].ms,60000);assert.equal([...f.timeouts.values()][0].ms,8000);
 f.children[0].child.emit('exit',0);f.keeper.update(roots);assert.equal(f.children.length,1,'Reloading unchanged sources does not add traffic');[...f.intervals.values()][0].fn();assert.equal(f.children.length,2);f.keeper.stop();assert.equal(f.children[1].child.killed,true);assert.equal(f.intervals.size,0);assert.equal(f.timeouts.size,0);
});
test('probe concurrency is bounded and timeouts release slots for the remaining sources',()=>{
 const f=fixture();f.keeper.update(['Z:\\Films','Y:\\Shows','X:\\Music']);assert.equal(f.children.length,2);
 [...f.timeouts.values()][0].fn();assert.equal(f.children[0].child.killed,true);assert.equal(f.children.length,3);assert.equal(f.children[2].child.root,'X:\\Music');f.keeper.stop();
});
test('removing sources kills their probes and closing cannot restart them',()=>{
 const f=fixture();f.keeper.update(['Z:\\Films']);f.keeper.update([]);assert.equal(f.children[0].child.killed,true);assert.equal(f.intervals.size,0);f.keeper.stop();f.keeper.update(['Y:\\Shows']);assert.equal(f.children.length,1);
});
test('relative paths, device paths and control characters never reach the worker',()=>{
 const f=fixture();f.keeper.update(['relative','\\\\.\\pipe\\test','\\\\?\\C:\\Media','C:\\Media\nnext',null]);assert.equal(f.children.length,0);assert.equal(f.intervals.size,0);f.keeper.stop();
});
