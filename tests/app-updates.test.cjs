'use strict';

// Exercise the update boundary without downloading or executing an installer.

const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {githubSource,createAppUpdates}=require('../electron/app-updates.cjs');
const {releaseNeeded}=require('../scripts/check-release.cjs');
function fixture(overrides={}){
 const files=new Map(),engines=[],events=[],installs=[];
 const storage={async readFile(file){if(!files.has(file))throw Object.assign(Error('missing'),{code:'ENOENT'});return files.get(file);},async mkdir(){},async writeFile(file,data){files.set(file,data);},async rename(from,to){files.set(to,files.get(from));files.delete(from);}};
 const createUpdater=source=>{const engine=new EventEmitter();engine.source=source;engine.checkForUpdates=async()=>{engine.emit('update-available',{version:'0.15.9'});};engine.downloadUpdate=async()=>{engine.emit('download-progress',{percent:50});engine.emit('update-downloaded',{version:'0.15.9'});};engine.quitAndInstall=(...args)=>installs.push(args);engines.push(engine);return engine;};
 const options={directory:'fixture-updates',currentVersion:'0.15.1',packaged:true,platform:'win32',defaultRepository:'https://github.com/example/launcher',storage,createUpdater,emit:state=>events.push(state),...overrides};
 return {controller:createAppUpdates(options),options,files,engines,events,installs};
}
test('update repositories accept HTTPS GitHub URLs and reject credentials and other origins',()=>{
 assert.equal(githubSource('https://github.com/owner/app.git/').repository,'https://github.com/owner/app');assert.equal(githubSource(''),null);
 for(const url of ['http://github.com/owner/app','https://github.com.evil.test/owner/app','https://user:secret@github.com/owner/app','https://github.com/owner/app?token=secret','https://github.com/owner/app#part','file:///installer.exe'])assert.throws(()=>githubSource(url));
});
test('checks do not download; installation requires a downloaded update and an explicit request',async()=>{
 const f=fixture();await assert.rejects(f.controller.install(),/Download/);await f.controller.check();assert.equal((await f.controller.status()).phase,'available');assert.equal(f.installs.length,0);
 assert.equal(f.engines[0].autoDownload,false);assert.equal(f.engines[0].autoInstallOnAppQuit,false);assert.equal(f.engines[0].allowDowngrade,false);assert.equal(f.engines[0].allowPrerelease,false);
 await f.controller.download();assert.equal((await f.controller.status()).phase,'ready');assert.equal(f.installs.length,0);assert.ok(f.events.some(state=>state.phase==='downloading'&&state.percent===50));
 await f.controller.install();assert.deepEqual(f.installs,[[false,true]]);
});
test('update preferences persist without storing tokens or copying library data',async()=>{
 const f=fixture();await f.controller.configure({repository:'https://github.com/owner/updates.git',automatic:true});const next=createAppUpdates({...f.options,defaultRepository:''});
 assert.equal((await next.status()).repository,'https://github.com/owner/updates');await next.startup();assert.equal(f.engines.length,1);
 const saved=JSON.parse([...f.files.values()][0]);assert.deepEqual(Object.keys(saved).sort(),['automatic','repository']);assert.equal(saved.automatic,true);
});
test('development and portable copies cannot invoke the installer',async()=>{
 for(const mode of [{packaged:false},{portable:true},{platform:'linux'}]){const f=fixture(mode);assert.equal((await f.controller.status()).supported,false);await assert.rejects(f.controller.check());assert.equal(f.engines.length,0);}
});
test('concurrent actions are refused without changing a running check',async()=>{
 const f=fixture();await f.controller.check();let finish;f.engines[0].checkForUpdates=()=>new Promise(resolve=>{finish=resolve;});const pending=f.controller.check();await new Promise(resolve=>setImmediate(resolve));
 await assert.rejects(f.controller.configure({repository:'https://github.com/owner/new'}),/already running/);assert.equal((await f.controller.status()).phase,'checking');finish();await pending;
});
test('a failed download cannot install; changing repositories discards ready state and ignores old events',async()=>{
 const f=fixture();await f.controller.check();f.engines[0].downloadUpdate=async()=>{throw Error('Download verification failed');};await assert.rejects(f.controller.download(),/verification/);await assert.rejects(f.controller.install(),/Download/);assert.equal(f.installs.length,0);
 await f.controller.configure({repository:'https://github.com/owner/other'});f.engines[0].emit('update-downloaded',{version:'99.0.0'});assert.equal((await f.controller.status()).phase,'idle');assert.equal((await f.controller.status()).latestVersion,'');
});
test('a pending save confirmation prevents quitting and leaves the downloaded update ready to retry',async()=>{
 let refusal=true;const f=fixture({beforeInstall:async()=>{if(refusal)throw Error('Save confirmation still open');}});await f.controller.check();await f.controller.download();await assert.rejects(f.controller.install(),/Save confirmation/);assert.equal(f.installs.length,0);assert.equal((await f.controller.status()).phase,'ready');refusal=false;await f.controller.install();assert.equal(f.installs.length,1);
});
test('release publishing keeps existing versions immutable and fails on API errors',async()=>{
 const run=response=>releaseNeeded({repository:'owner/launcher',version:'0.15.1',token:'test-only',request:async()=>response});
 assert.equal(await run({status:404}),true);assert.equal(await run({ok:true,json:async()=>({draft:true})}),true);assert.equal(await run({ok:true,json:async()=>({draft:false})}),false);await assert.rejects(run({status:503}),/503/);
});
test('the local build hook retains existing publisher/signature configuration',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),hook=require('../scripts/update-build-metadata.cjs');
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-update-meta-'));assert.equal(path.dirname(directory),os.tmpdir());t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const context={electronPlatformName:'win32',appOutDir:directory,packager:{getResourcesDir:()=>directory,appInfo:{id:'com.realapps.medialauncher',version:require('../package.json').version},config:{win:{icon:'icons/icon.ico'},nsis:{oneClick:false}}}};await hook(context);const filename=path.join(directory,'app-update.yml');assert.equal(JSON.parse(await fs.readFile(filename,'utf8')).updaterCacheDirName,'real-media-launcher-updater');
 const identity=JSON.parse(await fs.readFile(path.join(directory,'windows-build-identity.json'),'utf8'));assert.equal(identity.appId,'com.realapps.medialauncher');assert.equal(identity.version,require('../package.json').version);assert.deepEqual(Object.keys(identity).sort(),['appId','nsis','version','win']);
 const original='provider: github\npublisherName: Existing Publisher\n';await fs.writeFile(filename,original);await hook(context);assert.equal(await fs.readFile(filename,'utf8'),original);
});
