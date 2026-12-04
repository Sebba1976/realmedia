'use strict';

// Verify the requested numbering rule, including the carry after iteration nine.

const test=require('node:test'),assert=require('node:assert/strict');
const {nextVersion}=require('../scripts/bump-version.cjs');
test('iterations advance once and carry the final digit after nine',()=>{
 assert.equal(nextVersion('0.13.1'),'0.13.2');
 assert.equal(nextVersion('0.13.8'),'0.13.9');
 assert.equal(nextVersion('0.13.9'),'0.14.0');
 assert.equal(nextVersion('0.14.0'),'0.14.1');
 assert.equal(nextVersion('0.99.9'),'0.100.0');
 assert.throws(()=>nextVersion('0.13.10'));
});
test('version bumps also advance the remote worker cache for every shipped iteration',t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{bump}=require('../scripts/bump-version.cjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rml-version-'));assert.equal(path.dirname(root),os.tmpdir());t.after(()=>fs.rmSync(root,{recursive:true,force:true}));fs.mkdirSync(path.join(root,'remote'));
 const files={'package.json':'{"version": "0.15.7"}','package-lock.json':'{"version": "0.15.7", "packages":{"":{"version": "0.15.7"}}}','app.js':"const APP_VERSION='0.15.7'",'index.html':'Version 0.15.7</div>','README.md':'# Real Media Launcher v0.15.7','sw.js':"const CACHE='real-media-launcher-0.15.7'",'remote/sw.js':"const CACHE='real-media-remote-0.15.6'"};
 for(const [file,text]of Object.entries(files))fs.writeFileSync(path.join(root,file),text);assert.equal(bump(root),'0.15.8');assert.match(fs.readFileSync(path.join(root,'remote/sw.js'),'utf8'),/real-media-remote-0.15.8/);
});
