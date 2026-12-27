'use strict';

// mpv decodes in its own process. JSON IPC is private and renderer commands are whitelisted.
// Video is parented to a dedicated in-app surface, leaving the bottom controls accessible.

const net=require('node:net'),path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {createPlayerControls}=require('./player-controls.cjs');
const {createStartupRecovery}=require('./player-startup.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function playerOptions(input={}){return {buffer:Math.max(0,Math.min(300,Number(input.buffer)||0)),channels:['auto-safe','stereo','5.1,stereo','7.1,5.1,stereo'].includes(input.channels)?input.channels:'auto-safe',passthrough:input.passthrough===true,subtitlesOff:input.subtitlesOff===true,subtitleAppearance:input.subtitleAppearance===true,subtitleColor:/^#[0-9a-f]{6}$/i.test(input.subtitleColor||'')?input.subtitleColor.toLowerCase():'#ffffff',subtitleSize:Number.isFinite(Number(input.subtitleSize))?Math.max(50,Math.min(200,Number(input.subtitleSize))):100};}

// Override only the requested colour and relative text size; retain file fonts, borders and placement.

function subtitleProperties(options){const color=options.subtitleAppearance?options.subtitleColor:'#ffffff',hex=color.slice(1);return {'sub-color':color,'sub-scale':options.subtitleAppearance?options.subtitleSize/100:1,'sub-ass-style-overrides':options.subtitleAppearance?['PrimaryColour=&H00'+hex.slice(4,6)+hex.slice(2,4)+hex.slice(0,2)]:[]};}
function createNativePlayer({BaseWindow,getWindow,executable,emit,logFile,screen,diagnose}){
 let host,child,stackHelper,socket,starting,boundWindow,requestId=0,buffer='',closed=false,current=null,videoVisible=false,options=playerOptions({buffer:15});
 const pending=new Map(),state={playing:false,paused:false,time:0,duration:0,volume:80,muted:false};
 const send=(command)=>new Promise((resolve,reject)=>{if(!socket||socket.destroyed)return reject(Error('Player is not connected'));const id=++requestId;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Player response timed out'));},4000);pending.set(id,{resolve,reject,timer});socket.write(JSON.stringify({command,request_id:id})+'\n');});
 // Query the engine itself so a missing renderer update cannot trigger a startup seek.

 const startup=createStartupRecovery({read:async()=>{
  const [time,paused,buffering,seekable]=await Promise.all(['time-pos','pause','paused-for-cache','seekable'].map(name=>send(['get_property',name]).catch(error=>{if(name==='time-pos'&&error.message==='property unavailable')return null;throw error;})));
  return {time,paused,buffering,seekable,playing:state.playing,hardware:state.hardware||'software',buffered:state.buffered||0};
 },recover:async(time,active)=>{if(active())await send(['seek',time,'absolute+exact']);},report:result=>{diagnose?.(result);if(result.event==='startup-still-stalled')emit({...state,current,videoVisible,error:'Playback did not advance after a startup retry. Please report this file and whether audio continues.'});}});
 let updateTimer,pointerTimer,layoutTimer,loadWaiter;
 let playSequence=Promise.resolve();
 const failLoad=error=>{if(loadWaiter){clearTimeout(loadWaiter.timer);loadWaiter.reject(error);loadWaiter=null;}};
 const update=()=>{if(!updateTimer)updateTimer=setTimeout(()=>{updateTimer=null;emit({...state,current,videoVisible});},200);};
 const resize=()=>{const main=getWindow();if(host&&!host.isDestroyed()&&main&&!main.isDestroyed()){const bounds=main.getContentBounds();host.setBounds({x:bounds.x,y:bounds.y,width:bounds.width,height:Math.max(80,bounds.height)});}};
 const controls=createPlayerControls(value=>{Object.assign(state,value);clearTimeout(layoutTimer);emit({...state,current,videoVisible});if(value.controlsVisible)resize();else layoutTimer=setTimeout(resize,220);});
 function hide(){videoVisible=false;if(host&&!host.isDestroyed())host.hide();update();}
 function show(){if(!current||current.audio)return;videoVisible=true;resize();host?.showInactive();update();}
 async function start(){
  if(socket&&!socket.destroyed)return;
  if(starting)return starting;
  starting=(async()=>{
   await fs.access(executable).catch(()=>{throw Error('Playback runtime missing. Run npm run setup:player, or use BUILD-WINDOWS.cmd.');});
   const main=getWindow();if(!main||main.isDestroyed())throw Error('Launcher window unavailable');
   closed=false;
   if(host&&!host.isDestroyed())host.destroy();
   // Host no web page here; the private helper keeps mpv above Electron's compositor child.

   // Disable native frame/shadow decoration around the video surface.

   host=new BaseWindow({parent:main,show:false,frame:false,focusable:false,thickFrame:false,hasShadow:false,roundedCorners:false,resizable:false,skipTaskbar:true,backgroundColor:'#000000'});
   resize();
   const pipe='\\\\.\\pipe\\rml-player-'+crypto.randomUUID(),wid=host.getNativeWindowHandle().readUInt32LE(0);
   const args=['--no-config','--load-scripts=no','--ytdl=no','--idle=yes','--keep-open=no','--force-window=yes','--osc=no','--cursor-autohide=3000','--input-default-bindings=no','--input-cursor-passthrough=yes','--input-vo-keyboard=no','--input-terminal=no','--terminal=no','--hwdec=auto-safe','--vo=gpu-next','--ao=wasapi','--audio-fallback-to-null=no','--audio-display=no','--cache=yes','--cache-pause=yes','--cache-pause-initial=no','--demuxer-max-bytes=256MiB','--demuxer-max-back-bytes=32MiB','--volume=80','--wid='+wid,'--input-ipc-server='+pipe];
   if(logFile)args.push('--log-file='+logFile);
   child=spawn(executable,args,{shell:false,windowsHide:false,stdio:'ignore'});
   let launchError;child.once('error',error=>{launchError=error;});child.once('exit',()=>{startup.cancel();failLoad(Error('Player closed while loading'));stackHelper?.kill();closed=true;socket?.destroy();if(host&&!host.isDestroyed())host.hide();state.playing=false;update();for(const item of pending.values()){clearTimeout(item.timer);item.reject(Error('Player closed'));}pending.clear();});
   const deadline=Date.now()+7000;
   while(Date.now()<deadline){if(launchError)throw launchError;if(closed)throw Error('mpv exited during startup');try{socket=await new Promise((resolve,reject)=>{const candidate=net.createConnection(pipe);candidate.once('connect',()=>{candidate.removeListener('error',reject);resolve(candidate);});candidate.once('error',error=>{candidate.destroy();reject(error);});});break;}catch{await delay(80);}}
   if(!socket||socket.destroyed)throw Error('Could not connect to playback runtime');
   buffer='';socket.on('error',error=>{emit({...state,error:error.message});});socket.on('data',chunk=>{buffer+=chunk;let index;while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);try{const message=JSON.parse(line);if(message.request_id){const item=pending.get(message.request_id);if(item){pending.delete(message.request_id);clearTimeout(item.timer);message.error==='success'?item.resolve(message.data):item.reject(Error(message.error));}}if(message.event==='file-loaded'&&loadWaiter){clearTimeout(loadWaiter.timer);loadWaiter.resolve();loadWaiter=null;}if(message.event==='end-file'&&message.reason==='error')failLoad(Error(message.file_error||'Could not load media'));if(message.event==='client-message'&&message.args?.[0]==='rml-reveal')controls.local();if(message.event==='property-change'){const names={'time-pos':'time',duration:'duration',pause:'paused',mute:'muted',volume:'volume','audio-params':'sourceAudio','audio-out-params':'outputAudio','demuxer-cache-duration':'buffered','paused-for-cache':'buffering','hwdec-current':'hardware','frame-drop-count':'dropped','track-list':'tracks',aid:'audioTrack',sid:'subtitleTrack'};if(names[message.name]){state[names[message.name]]=message.data;update();}}if(message.event==='end-file')startup.cancel();if(message.event==='end-file'&&message.reason==='eof'){state.playing=false;emit({...state,current,ended:true});}if(message.event==='end-file'&&message.reason==='error'){state.playing=false;emit({...state,current,error:message.file_error||'Decode/playback failed'});}}catch{}}});
   for(const [index,name] of ['time-pos','duration','pause','mute','volume','audio-params','audio-out-params','demuxer-cache-duration','paused-for-cache','hwdec-current','frame-drop-count','track-list','aid','sid'].entries())await send(['observe_property',index+1,name]);
   const helper=path.join(__dirname,'video-host.ps1').replace(/app\.asar([\\/])/,'app.asar.unpacked$1');
   stackHelper=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',helper,'-HostWindow',String(wid),'-VideoPid',String(child.pid),'-LauncherPid',String(process.pid)],{shell:false,windowsHide:true,stdio:['ignore','pipe','ignore']});
   await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('Video surface could not be attached')),5000);stackHelper.stdout.on('data',chunk=>{output+=chunk;let end;while((end=output.indexOf('\n'))>=0){const line=output.slice(0,end).trim();output=output.slice(end+1);if(line==='READY'){clearTimeout(timer);resolve();}if(line==='LOCAL'){getWindow()?.focus();controls.local();}}});stackHelper.once('error',error=>{clearTimeout(timer);reject(error);});stackHelper.once('exit',()=>{clearTimeout(timer);reject(Error('Video surface helper exited'));});});
   await send(['define-section','rml-controls','MBTN_LEFT script-message rml-reveal','force']);await send(['enable-section','rml-controls']);
   if(screen&&!pointerTimer)pointerTimer=setInterval(()=>{const main=getWindow();if(current&&main&&!main.isDestroyed()&&main.isVisible()&&!main.isMinimized())controls.pointer(screen.getCursorScreenPoint(),main.getContentBounds());},100);
   if(boundWindow!==main){boundWindow=main;main.on('resize',resize);main.on('move',resize);main.on('minimize',()=>host?.hide());main.on('restore',()=>{if(videoVisible)show();});}
  })().catch(error=>{stackHelper?.kill();child?.kill();host?.destroy();socket=null;throw error;}).finally(()=>{starting=null;});
  return starting;
 }
 async function configure(value){options=playerOptions(value);if(socket&&!socket.destroyed){for(const [name,val] of Object.entries({'cache-secs':options.buffer,'demuxer-readahead-secs':options.buffer,'cache-pause-wait':Math.min(options.buffer,1),'audio-channels':options.channels,'audio-spdif':options.passthrough?'ac3,eac3,dts,dts-hd,truehd':'',...subtitleProperties(options)}))await send(['set_property',name,val]);}return options;}
 // Reapply the saved subtitle default for each file, while allowing manual selection during playback.

 // Load completion precedes explicit unpause; read-ahead depth is not a startup buffering requirement.

 function play(value){const run=playSequence.catch(()=>{}).then(()=>load(value));playSequence=run;return run;}
 async function load(value){
  startup.cancel();await start();await configure(options);current=value;controls.start();state.time=0;state.duration=0;state.sourceAudio=null;state.outputAudio=null;state.paused=false;state.playing=false;
  await send(['set_property','vid',value.audio?'no':'auto']);await send(['set_property','sid',options.subtitlesOff?'no':'auto']);
  const ready=new Promise((resolve,reject)=>{loadWaiter={resolve,reject,timer:setTimeout(()=>failLoad(Error('Media did not finish loading within 30 seconds')),30000)};});
  try{await Promise.all([send(['loadfile',value.filename,'replace']),ready]);await send(['set_property','pause',false]);state.paused=false;state.playing=true;value.audio?hide():show();update();if(!value.audio)void startup.start();return true;}
  catch(error){startup.cancel();failLoad(error);state.playing=false;current=null;hide();if(socket&&!socket.destroyed)await send(['stop']).catch(()=>{});throw error;}
 }
 // Back freezes video before hiding it; Return to video explicitly resumes the preserved position.

 async function command(value){if(['pause','seek','stop','back','show'].includes(value.action))startup.cancel();switch(value.action){case 'pause':return send(['cycle','pause']);case 'seek':{const seconds=Number(value.value);if(!Number.isFinite(seconds))throw Error('Invalid seek');return send(['seek',Math.max(0,seconds),'absolute']);}case 'volume':return send(['set_property','volume',Math.max(0,Math.min(100,Number(value.value)||0))]);case 'mute':return send(['cycle','mute']);case 'audio':case 'subtitle':{const id=value.value==='no'?'no':Number(value.value);if(id!=='no'&&(!Number.isInteger(id)||id<0))throw Error('Invalid track');return send(['set_property',value.action==='audio'?'aid':'sid',id]);}case 'stop':failLoad(Error('Playback stopped'));current=null;state.playing=false;controls.stop();hide();return socket&&!socket.destroyed?send(['stop']):true;case 'back':if(current&&!current.audio){await send(['set_property','pause',true]);state.paused=true;}hide();return true;case 'show':if(current&&!current.audio){await send(['set_property','pause',false]);state.paused=false;}show();return true;default:throw Error('Unsupported playback command');}}
 function stop(){startup.cancel();failLoad(Error('Player stopped'));closed=true;controls.dispose();clearTimeout(updateTimer);clearTimeout(layoutTimer);clearInterval(pointerTimer);stackHelper?.stdout?.removeAllListeners('data');stackHelper?.removeAllListeners('exit');child?.removeAllListeners('exit');socket?.removeAllListeners('data');for(const item of pending.values()){clearTimeout(item.timer);item.reject(Error('Player closed'));}pending.clear();stackHelper?.kill();socket?.destroy();child?.kill();if(host&&!host.isDestroyed())host.destroy();}
 return {play,command,configure,stop,hide,trackMenu:open=>controls.menu(open),getHost:()=>host,remoteInput:()=>controls.remote(),localInput:()=>controls.local(),state:()=>({...state,current,videoVisible})};
}
module.exports={createNativePlayer,playerOptions,subtitleProperties};
