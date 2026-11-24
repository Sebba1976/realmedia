'use strict';

// Verify image URL containment/lifetime and that the floating UI bridge grants only playback actions.

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createPhotoSource}=require('../electron/photo-source.cjs');
const {createPlayerOverlay}=require('../electron/player-overlay.cjs');
test('photo sources reject traversal/non-images and expire when released',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'rml-photo-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));await fs.mkdir(path.join(root,'album'));await fs.writeFile(path.join(root,'album','photo.jpg'),'fixture');await fs.writeFile(path.join(root,'album','bad.exe'),'fixture');
 await fs.writeFile(path.join(root,'outside.jpg'),'fixture');const source=createPhotoSource(async url=>new Response(url));await assert.rejects(source.open(path.join(root,'album'),'../outside.jpg'),/outside/);await assert.rejects(source.open(path.join(root,'album'),'bad.exe'));const url=await source.open(path.join(root,'album'),'photo.jpg');assert.equal((await source.handle({url})).status,200);assert.equal((await source.handle({url:'rml-photo://other/'+url.split('/').pop()})).status,404);source.release(url);assert.equal((await source.handle({url})).status,404);
});
test('overlay cannot accept commands before its private window exists',()=>{
 const overlay=createPlayerOverlay({BrowserWindow:class{},getWindow:()=>null,getVideoHost:()=>null,dispatch:()=>assert.fail('No unauthorised dispatch')});assert.throws(()=>overlay.action({}, {action:'pause'}),/overlay only/);assert.throws(()=>overlay.action(undefined, {action:'pause'}),/overlay only/);assert.throws(()=>overlay.action({}, {action:'exec'}),/overlay only/);overlay.stop();
});
