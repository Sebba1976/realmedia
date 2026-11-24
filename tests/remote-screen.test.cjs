'use strict';

// Bound preview work and prevent saved or mismatched frames from controlling a different surface.

const test=require('node:test'),assert=require('node:assert/strict');
const {createRemoteScreen}=require('../electron/remote-screen.cjs');
test('mirrors coalesce capture, bound image size and reject expired or changed targets',async()=>{
 let now=0,captures=0,key='launcher',seen=[];
 const image={isEmpty:()=>false,getSize:()=>({width:1920,height:1080}),resize:value=>{assert.equal(value.width,1280);return {toJPEG:()=>Buffer.from('jpeg')};}};
 const mirror=createRemoteScreen({now:()=>now,getTarget:async()=>({key,capture:async()=>{captures++;return image;},input:async action=>{seen.push(action);return true;}})});
 const [a,b]=await Promise.all([mirror.frame(),mirror.frame()]);assert.equal(a.id,b.id);assert.equal(captures,1);await mirror.frame();assert.equal(captures,1);now=501;const fresh=await mirror.frame();assert.notEqual(fresh.id,a.id);
 await mirror.input({frame:fresh.id,action:'screen-tap',x:.5,y:.2});assert.equal(seen.length,1);key='other-app';await assert.rejects(mirror.input({frame:fresh.id}),/Screen changed/);key='launcher';now=6000;await assert.rejects(mirror.input({frame:fresh.id}),/expired/);mirror.clear();await assert.rejects(mirror.input({frame:a.id}),/expired/);
});
