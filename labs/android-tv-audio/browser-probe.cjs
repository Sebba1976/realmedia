'use strict';

// Query unmodified browser APIs on a local test page. Layout profiles never pretend to add codecs or DRM.

if(!process.versions.electron){
 const {spawn}=require('node:child_process'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.once('exit',code=>process.exitCode=code===0?0:1);
}else{
 const {app,BrowserWindow}=require('electron'),{spawn}=require('node:child_process'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
 const root=path.resolve(__dirname,'../..'),work=path.join(root,'.drm-tools/android-tv-audio/browser-'+Date.now());app.setPath('userData',path.join(work,'electron-profile'));app.on('window-all-closed',()=>{});
 let server,win,host;const deadline=setTimeout(()=>{console.error('Browser capability probe timed out');app.exit(1);},60000);
 const page=async()=>{
  const timeout=(task,ms=3500)=>Promise.race([task,new Promise((_,reject)=>setTimeout(()=>reject(Error('Query timed out')),ms))]);
  const result={userAgent:navigator.userAgent,secureContext:isSecureContext,basis:'reported browser capability only; service and delivered audio untested',formats:[],keySystems:[]};
  const media=document.createElement('audio');for(const [codec,channels]of [['mp4a.40.2',2],['ac-3',6],['ec-3',6],['flac',6],['flac',8]]){
   const contentType=codec==='flac'?'audio/flac':`audio/mp4; codecs="${codec}"`,item={codec,channels,canPlayType:media.canPlayType(contentType),mediaSource:typeof MediaSource!=='undefined'&&MediaSource.isTypeSupported(contentType)};
   try{item.mediaCapabilities=await timeout(navigator.mediaCapabilities.decodingInfo({type:'file',audio:{contentType,channels:String(channels),bitrate:640000,samplerate:48000}}));}catch(error){item.error=error.name+': '+error.message;}result.formats.push(item);
  }
  for(const keySystem of ['org.w3.clearkey','com.widevine.alpha','com.microsoft.playready.recommendation']){const item={keySystem};try{const access=await timeout(navigator.requestMediaKeySystemAccess(keySystem,[{initDataTypes:['cenc'],videoCapabilities:[{contentType:'video/mp4; codecs="avc1.42E01E"'}],sessionTypes:['temporary'],persistentState:'not-allowed',distinctiveIdentifier:'not-allowed'}]));item.accepted=true;item.configuration=access.getConfiguration();}catch(error){item.accepted=false;item.error=error.name+': '+error.message;}result.keySystems.push(item);}
  const context=new AudioContext();result.webAudio={configuredChannels:context.destination.channelCount,maxChannels:context.destination.maxChannelCount,basis:'Web Audio destination limits, not speaker measurement'};await context.close();return result;
 };
 app.whenReady().then(async()=>{
  await fs.mkdir(work,{recursive:true});const results=[];let received;
  server=http.createServer((req,res)=>{if(req.method==='POST'&&req.url==='/result'){let text='';req.on('data',chunk=>{text+=chunk;if(text.length>65536)req.destroy();});req.on('end',()=>{try{received?.(JSON.parse(text));res.end('ok');}catch{res.writeHead(400);res.end();}});return;}res.setHeader('Content-Type','text/html');res.setHeader('Cache-Control','no-store');res.end('<!doctype html><title>Local audio capability test</title><p>Querying actual browser APIs. No service, licence session or media playback.</p><script>('+page.toString()+')().then(result=>fetch("/result",{method:"POST",body:JSON.stringify(result)}))</script>');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
  win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
  for(const [name,width,height]of [['tv-720p-layout',1280,720],['tv-1080p-layout',1920,1080]]){const ready=new Promise(resolve=>{received=resolve;});win.setContentSize(width,height);await win.loadURL(url);results.push({engine:'Electron',version:process.versions.electron,chromium:process.versions.chrome,profile:{name,width,height,userAgentOverride:false,capabilityOverrides:false},...await ready});}
  win.destroy();win=null;
  const ready=new Promise(resolve=>{received=resolve;});host=await require('../../electron/streaming-host.cjs').createStreamingHost({url,directory:path.join(work,'webview2-profile'),executable:path.join(root,'vendor/streaming/RealMedia.Streaming.exe'),spawn,allowLoopback:true});results.push({engine:'Installed Evergreen WebView2',profile:{name:'actual-host-default',capabilityOverrides:false},...await ready});await host.close();host=null;
  await fs.writeFile(path.join(work,'results.json'),JSON.stringify(results,null,2));console.log('PASS unmodified Electron layout profiles and actual WebView2 capability queries: '+path.join(work,'results.json'));
 }).then(()=>{server.closeAllConnections();server.close();clearTimeout(deadline);app.exit(0);}).catch(error=>{console.error(error.stack);host?.stop();win?.destroy();server?.closeAllConnections();server?.close();clearTimeout(deadline);app.exit(1);});
}
