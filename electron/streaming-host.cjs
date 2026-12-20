'use strict';

// The owned WebView2 process accepts a small private control protocol; websites never receive a native bridge.

const path=require('node:path'),crypto=require('node:crypto'),fs=require('node:fs/promises');
const {validateAction}=require('./remote-server.cjs');
function streamingUrl(value,allowLoopback=false){try{const url=new URL(value);if(url.username||url.password||String(value).length>4096||!(url.protocol==='https:'||allowLoopback&&url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error();return url;}catch{throw Error('Windows streaming player requires an HTTPS website.');}}
async function createStreamingHost({url,directory,executable,spawn,allowLoopback=false,bounds,onClosed=()=>{}}){
 const target=streamingUrl(url,allowLoopback),profile=path.join(directory,'profiles',crypto.createHash('sha256').update(target.origin).digest('hex').slice(0,24));await fs.mkdir(profile,{recursive:true});
 await fs.access(executable).catch(()=>{throw Error('Windows streaming player is missing. Rebuild/reinstall this version, or use External full-screen.');});
 const child=spawn(executable,[],{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
 let buffer='',serial=0,closed=false,settled=false,readyResolve,readyReject,queue=Promise.resolve(),audio=null;const pending=new Map();
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 const fail=error=>{if(!settled){settled=true;readyReject(error);}for(const item of pending.values()){clearTimeout(item.timer);item.resolve('UNAVAILABLE');}pending.clear();};
 const session={kind:'streaming-host',helperPid:child.pid,arm(){},get audio(){return audio;},
  input(value){return request('input',validateAction(value));},describe(){return request('info');},close(){return request('close');},
  stop(){if(closed)return;void request('close');const timer=setTimeout(()=>{if(!closed)child.kill();},1500);timer.unref?.();}
 };
 // A slow page control must report failure without terminating the user's playback.

 function request(command,action){const work=queue.then(()=>new Promise(resolve=>{if(closed){resolve(command==='close'?'CLOSED':'UNAVAILABLE');return;}const id=++serial,timer=setTimeout(()=>{pending.delete(id);resolve('UNAVAILABLE');},5000);pending.set(id,{resolve,timer});try{child.stdin.write(JSON.stringify({id,command,...(action?{action}:{})})+'\n');}catch{clearTimeout(timer);pending.delete(id);resolve('UNAVAILABLE');}}));queue=work.catch(()=>{});return work;}
 child.stdout.on('data',chunk=>{buffer+=String(chunk);if(buffer.length>65536){child.kill();fail(Error('Invalid streaming host response'));return;}let end;while((end=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,end).trim();buffer=buffer.slice(end+1);const split=line.indexOf(' ');if(split<0)continue;try{const kind=line.slice(0,split),value=JSON.parse(line.slice(split+1));
   if(kind==='READY'&&!settled){settled=true;readyResolve(session);}
   else if(kind==='ERROR'){fail(Error('Windows streaming player could not start. Check Microsoft Edge WebView2 Runtime.'));}
   else if(kind==='AUDIO'){if(Number.isInteger(value.channels)&&value.channels>=0&&value.channels<=32){audio={channels:value.channels,codec:String(value.codec||'unknown').slice(0,40),layout:String(value.layout||'unknown').slice(0,60),basis:'browser decoder metadata; physical output not measured'};void fs.writeFile(path.join(directory,'last-audio.json'),JSON.stringify(audio,null,2)).catch(()=>{});}}
   else if(kind==='RESULT'){const item=pending.get(value.id);if(item){pending.delete(value.id);clearTimeout(item.timer);item.resolve(value.status==='WINDOW'?value.window:['INPUT_OK','CLOSED','DENIED'].includes(value.status)?value.status:'UNAVAILABLE');}}
  }catch{fail(Error('Invalid streaming host response'));}}});
 child.stdin.on('error',()=>fail(Error('Windows streaming player disconnected')));child.stderr.on('data',()=>{});
 child.once('error',()=>fail(Error('Windows streaming player could not be started')));
 child.once('exit',()=>{closed=true;fail(Error('Windows streaming player closed'));if(settled)onClosed();});
 const timer=setTimeout(()=>{child.kill();fail(Error('Windows streaming player did not become ready. Check Microsoft Edge WebView2 Runtime.'));},20000);
 try{child.stdin.write(JSON.stringify({url:target.href,profile,allowLoopback,bounds})+'\n');return await ready;}finally{clearTimeout(timer);}
}
module.exports={streamingUrl,createStreamingHost};
