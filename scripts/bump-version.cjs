'use strict';

// Advance one user-requested iteration, carrying the last digit after 9.
// Builds do not run this command, so rebuilding the same change keeps its number.

const fs=require('node:fs'),path=require('node:path');
function nextVersion(value){const match=/^(\d+)\.(\d+)\.([0-9])$/.exec(value);if(!match)throw Error('Expected an iteration number such as 0.14.0, with a final digit from 0 to 9');const [,major,minor,patch]=match;return `${major}.${Number(minor)+(patch==='9'?1:0)}.${patch==='9'?0:Number(patch)+1}`;}
function bump(root=path.resolve(__dirname,'..')){
 const read=file=>fs.readFileSync(path.join(root,file),'utf8');
 const pkg=JSON.parse(read('package.json')),old=pkg.version,next=nextVersion(old),changes=new Map();
 const replace=(file,before,after)=>{const source=changes.get(file)??read(file);if(!source.includes(before))throw Error('Version marker missing in '+file);changes.set(file,source.replace(before,after));};
 replace('package.json',`"version": "${old}"`,`"version": "${next}"`);
 replace('package-lock.json',`"version": "${old}"`,`"version": "${next}"`);
 replace('package-lock.json',`"version": "${old}"`,`"version": "${next}"`);
 replace('app.js',`const APP_VERSION='${old}'`,`const APP_VERSION='${next}'`);
 replace('index.html',`Version ${old}</div>`,`Version ${next}</div>`);
 replace('README.md',`# Real Media Launcher v${old}`,`# Real Media Launcher v${next}`);
 const worker=read('sw.js');if(!/const CACHE='[^']+'/.test(worker))throw Error('Service-worker version marker missing');changes.set('sw.js',worker.replace(/const CACHE='[^']+'/,`const CACHE='real-media-launcher-${next}'`));
 // Keep the phone shell's worker revision in sync so every shipped change triggers its update lifecycle.

 const remoteWorker=read('remote/sw.js');if(!/const CACHE='real-media-remote-[^']+'/.test(remoteWorker))throw Error('Remote service-worker version marker missing');changes.set('remote/sw.js',remoteWorker.replace(/const CACHE='real-media-remote-[^']+'/,`const CACHE='real-media-remote-${next}'`));
 for(const [file,content]of changes)fs.writeFileSync(path.join(root,file),content);
 console.log(`Iteration ${old} → ${next}`);return next;
}
if(require.main===module){try{bump();}catch(error){console.error(error.message);process.exitCode=1;}}
module.exports={nextVersion,bump};
