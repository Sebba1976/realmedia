'use strict';

// Reject a hosted build with changed Windows identity or missing external native helpers before publishing.

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),asar=require('@electron/asar');
function checkWindowsPackage(root=path.resolve(__dirname,'..')){
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')),base=pkg.build;
 const output=path.resolve(root,base.directories.output),resources=path.join(output,'win-unpacked','resources');
 const effective=JSON.parse(fs.readFileSync(path.join(resources,'windows-build-identity.json'),'utf8'));
 assert.equal(effective.version,pkg.version,'Build identity record must match the source version');
 assert.equal(effective.appId,base.appId,'Release must keep the existing Windows app ID');
 assert.equal(effective.win.icon,base.win.icon,'Release must keep the existing icon');
 assert.deepEqual(effective.nsis,base.nsis,'Release must keep installer and shortcut behavior');
 const archive=path.join(resources,'app.asar');
 const packed=JSON.parse(asar.extractFile(archive,'package.json'));
 assert.equal(packed.version,pkg.version,'Packaged version must match source');
 for(const file of ['electron/launch-session.ps1','electron/tv-navigation.ps1','electron/window-mode.ps1','electron/video-host.ps1','electron/network-probe.ps1']){
  const name=file.split('/').join(path.sep);
  assert.equal(asar.statFile(archive,name).unpacked,true,'Native helper must be outside ASAR: '+file);
  assert.ok(fs.readFileSync(path.join(resources,'app.asar.unpacked',file)).equals(fs.readFileSync(path.join(root,file))),'Native helper must match source: '+file);
 }
 for(const file of ['electron/main.cjs','electron/launch-session.cjs','electron/streaming-host.cjs','electron/subtitle-controls.cjs','electron/windows-shortcuts.cjs','icons/icon.ico'])assert.ok(asar.extractFile(archive,file.split('/').join(path.sep)).equals(fs.readFileSync(path.join(root,file))),'Packaged source mismatch: '+file);
 for(const file of ['mpv/mpv.exe','app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe'])assert.ok(fs.statSync(path.join(resources,file)).size>0,'Playback runtime missing: '+file);
 // Publication also requires the owned browser binary, SDK redistributables and matching compiled sources.

 const streaming=path.join(resources,'streaming'),record=JSON.parse(fs.readFileSync(path.join(streaming,'build.json'),'utf8')),crypto=require('node:crypto');assert.equal(record.version,pkg.version,'Streaming host version mismatch');
 for(const file of ['RealMedia.Streaming.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt'])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(streaming,file))).digest('hex'),record.files[file],'Streaming host resource mismatch: '+file);
 for(const file of ['electron/streaming-host.cs','electron/tv-navigation.ps1'])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),record.sources[file],'Streaming host compiled source mismatch: '+file);
 console.log('PASS Windows package: original app ID/icon/installer, unpacked helpers, playback runtimes and version '+pkg.version);
 return true;
}
if(require.main===module){try{checkWindowsPackage();}catch(error){console.error('Windows package verification failed:',error.message);process.exitCode=1;}}
module.exports={checkWindowsPackage};
