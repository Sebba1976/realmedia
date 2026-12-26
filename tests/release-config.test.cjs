'use strict';

// An explicit CI configuration must retain the same Windows application and helper layout as local builds.

const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),fs=require('node:fs');
test('hosted releases inherit branding, installer identity, file filters and unpacked helper rules',()=>{
 const result=spawnSync(process.execPath,['-e',"console.log(JSON.stringify(require('./scripts/release-config.cjs')))"],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,UPDATES_REPOSITORY:'owner/releases',GITHUB_SHA:'a'.repeat(40)},encoding:'utf8',windowsHide:true});
 assert.equal(result.status,0,result.stderr);const config=JSON.parse(result.stdout),base=require('../package.json').build;
 for(const [key,value]of Object.entries(base)){if(!['extraResources','publish','extraMetadata'].includes(key))assert.deepEqual(config[key],value,key+' must retain local build configuration');}
 assert.equal(config.appId,'com.realapps.medialauncher');assert.ok(config.asarUnpack.includes('electron/launch-session.ps1'));assert.equal(config.win.icon,'icons/icon.ico');
 assert.ok(config.asarUnpack.includes('electron/window-mode.ps1'),'Fullscreen fallback helper must exist outside ASAR');
 assert.deepEqual(config.extraResources,base.extraResources.filter(item=>item.from!=='local-config'));assert.equal(config.publish[0].releaseType,'draft');assert.equal(config.extraMetadata.updateSource.commit,'a'.repeat(40));
 const main=fs.readFileSync(require.resolve('../electron/main.cjs'),'utf8');assert.ok(main.includes("const WINDOWS_APP_ID='"+config.appId+"'")&&main.includes('app.setAppUserModelId(WINDOWS_APP_ID)'),'Taskbar identity must match installed shortcuts');
 assert.match(require('../package.json').scripts['release:windows'],/&& node scripts\/check-windows-package\.cjs$/,'Publication must be gated by checking the built package');
});
test('the package gate rejects identity drift and missing real unpacked helpers',async t=>{
 const os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),asar=require('@electron/asar'),{checkWindowsPackage}=require('../scripts/check-windows-package.cjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rml-package-gate-'));assert.equal(path.dirname(root),os.tmpdir());t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const pkg=JSON.parse(JSON.stringify(require('../package.json'))),input=path.join(root,'input'),resources=path.join(root,'dist/win-unpacked/resources');
 const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);};
 write(path.join(root,'package.json'),JSON.stringify(pkg));write(path.join(input,'package.json'),JSON.stringify({version:pkg.version}));
 for(const file of ['electron/main.cjs','electron/launch-session.cjs','electron/streaming-host.cjs','electron/subtitle-controls.cjs','electron/windows-shortcuts.cjs','icons/icon.ico','electron/launch-session.ps1','electron/tv-navigation.ps1','electron/window-mode.ps1','electron/video-host.ps1','electron/network-probe.ps1']){write(path.join(root,file),'fixture '+file);write(path.join(input,file),'fixture '+file);}
 fs.mkdirSync(resources,{recursive:true});await asar.createPackageWithOptions(input,path.join(resources,'app.asar'),{unpack:'*.ps1'});
 write(path.join(resources,'mpv/mpv.exe'),'fixture');write(path.join(resources,'app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe'),'fixture');
 // A compiled browser host must carry the exact source/version and all required redistributables.

 const hash=value=>crypto.createHash('sha256').update(value).digest('hex'),record={version:pkg.version,files:{},sources:{}};
 for(const file of ['RealMedia.Streaming.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt']){const content='fixture '+file;write(path.join(resources,'streaming',file),content);record.files[file]=hash(content);}
 write(path.join(root,'electron/streaming-host.cs'),'fixture streaming source');
 for(const file of ['electron/streaming-host.cs','electron/tv-navigation.ps1'])record.sources[file]=hash(fs.readFileSync(path.join(root,file)));
 write(path.join(resources,'streaming/build.json'),JSON.stringify(record));
 const effective=path.join(resources,'windows-build-identity.json'),identity={...pkg.build,version:pkg.version};write(effective,JSON.stringify(identity));assert.equal(fs.existsSync(path.join(root,'dist/builder-effective-config.yaml')),false);assert.equal(checkWindowsPackage(root),true);
 const host=path.join(resources,'streaming/RealMedia.Streaming.exe');write(host,'wrong binary');assert.throws(()=>checkWindowsPackage(root),/Streaming host resource mismatch/);write(host,'fixture RealMedia.Streaming.exe');
 write(path.join(root,'electron/streaming-host.cs'),'outdated source');assert.throws(()=>checkWindowsPackage(root),/Streaming host compiled source mismatch/);write(path.join(root,'electron/streaming-host.cs'),'fixture streaming source');
 write(effective,JSON.stringify({...identity,appId:'wrong.app.id'}));assert.throws(()=>checkWindowsPackage(root),/existing Windows app ID/);write(effective,JSON.stringify(identity));
 write(effective,JSON.stringify({...identity,version:'0.0.0'}));assert.throws(()=>checkWindowsPackage(root),/Build identity record/);write(effective,JSON.stringify(identity));
 fs.unlinkSync(effective);assert.throws(()=>checkWindowsPackage(root),/windows-build-identity/);write(effective,JSON.stringify(identity));
 fs.unlinkSync(path.join(resources,'app.asar.unpacked/electron/launch-session.ps1'));assert.throws(()=>checkWindowsPackage(root),/ENOENT/);
});
