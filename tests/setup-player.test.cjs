'use strict';

// Keep clean release builds reproducible when upstream rolling mpv releases remove their old assets.

const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {downloadVerifiedArchive}=require('../scripts/setup-player.cjs');
const fixture=Buffer.from('unchanged pinned runtime'),checksum=crypto.createHash('sha256').update(fixture).digest('hex');
test('missing upstream uses the exact checksum-verified project mirror',async()=>{
 const calls=[];const result=await downloadVerifiedArchive(['upstream','mirror'],checksum,async url=>{calls.push(url);return url==='upstream'?{status:404,ok:false}:{status:200,ok:true,arrayBuffer:async()=>fixture};});
 assert.deepEqual(calls,['upstream','mirror']);assert.deepEqual(result,fixture);
});
test('corrupt mpv archives never fall back to another download',async()=>{
 const calls=[];await assert.rejects(downloadVerifiedArchive(['upstream','mirror'],checksum,async url=>{calls.push(url);return {status:200,ok:true,arrayBuffer:async()=>Buffer.from('corrupt')};}),/checksum mismatch/);assert.deepEqual(calls,['upstream']);
});
test('server failures remain errors and exhausted missing sources give an actionable result',async()=>{
 let count=0;await assert.rejects(downloadVerifiedArchive(['upstream','mirror'],checksum,async()=>{count++;return {status:500,ok:false};}),/download failed: 500/);assert.equal(count,1);
 await assert.rejects(downloadVerifiedArchive(['upstream','mirror'],checksum,async()=>({status:410,ok:false})),/missing from both/);
});
