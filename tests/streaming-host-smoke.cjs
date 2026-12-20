'use strict';

// Exercise the built shipping host with silent six-channel media and disposable login state, never real accounts.

const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{spawn,spawnSync}=require('node:child_process');
const {createStreamingHost}=require('../electron/streaming-host.cjs');
(async()=>{
 const base=path.resolve(__dirname,'../.drm-tools/streaming-verification');await fs.mkdir(base,{recursive:true});const directory=await fs.mkdtemp(path.join(base,'run-')),fixture=path.join(directory,'surround.mp4');
 const build=spawnSync(require('ffmpeg-static'),['-hide_banner','-loglevel','error','-f','lavfi','-i','anullsrc=r=48000:cl=5.1','-t','1.1','-c:a','eac3','-b:a','384k','-movflags','frag_keyframe+delay_moov+default_base_moof',fixture],{windowsHide:true,encoding:'utf8'});assert.equal(build.status,0,build.stderr);
 const events=[];let visits=0,session;const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');if(url.pathname==='/'){visits++;const cookie=(req.headers.cookie||'').includes('streaming-fixture=kept');res.setHeader('Content-Type','text/html');res.setHeader('Set-Cookie','streaming-fixture=kept; Max-Age=3600; SameSite=Lax; Path=/');res.end(`<!doctype html><body style="background:#152039;color:white"><h1>Disposable streaming verification</h1><button style="position:absolute;left:20px;top:100px;width:220px;height:100px" onclick="fetch('/event?name=clicked')">Test control</button><audio id="sample" src="/surround.mp4" autoplay muted></audio><script>const previous=localStorage.getItem('fixture');localStorage.setItem('fixture','kept');fetch('/event?name=ready&cookie=${cookie}&stored='+previous);sample.onended=()=>fetch('/event?name=decoded');document.onkeydown=e=>fetch('/event?name=key&key='+encodeURIComponent(e.key));</script>`);}else if(url.pathname==='/surround.mp4'){res.setHeader('Content-Type','audio/mp4');res.end(await fs.readFile(fixture));}else if(url.pathname==='/event'){events.push(Object.fromEntries(url.searchParams));res.end('ok');}else{res.writeHead(404);res.end();}
 });await new Promise(done=>server.listen(0,'127.0.0.1',done));const url='http://127.0.0.1:'+server.address().port,executable=path.resolve(__dirname,'../vendor/streaming/RealMedia.Streaming.exe'),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function wait(predicate,message){const end=Date.now()+15000;while(Date.now()<end){if(predicate())return;await delay(50);}throw Error(message);}
 try{
  session=await createStreamingHost({url,directory,executable,spawn,allowLoopback:true});await wait(()=>events.some(e=>e.name==='decoded'),'E-AC-3 sample did not complete');
  await wait(()=>session.audio?.channels===6,'Browser did not report six decoded channels');assert.match(session.audio.codec,/eac3|e-ac-3|ec-3/i);
  await session.input({action:'right',spatial:false});await wait(()=>events.some(e=>e.key==='ArrowRight'),'Private remote key did not reach owned web page');
  const info=await session.describe();assert.ok(info.width>0&&info.height>0);await session.input({action:'screen-tap',frame:'11111111-1111-1111-1111-111111111111',x:100/(info.width-1),y:150/(info.height-1)});await wait(()=>events.some(e=>e.name==='clicked'),'Private mirror tap did not reach button');
  assert.equal(await session.close(),'CLOSED');await delay(800);
  session=await createStreamingHost({url,directory,executable,spawn,allowLoopback:true});await wait(()=>events.filter(e=>e.name==='ready').length>=2,'Second host did not load');const ready=events.filter(e=>e.name==='ready').at(-1);assert.equal(ready.cookie,'true');assert.equal(ready.stored,'kept');assert.equal(await session.close(),'CLOSED');
  console.log('PASS shipping WebView2 host: E-AC-3 decode completed with six-channel decoder metadata, private remote key/mirror tap, close/Home protocol and retained isolated cookie/localStorage. Physical surround and paid service playback not measured.');
 }finally{session?.stop();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
