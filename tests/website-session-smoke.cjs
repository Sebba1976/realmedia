'use strict';

// Use only a disposable Edge profile and local synthetic login, never Amazon or the user's browser data.

const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const {createLaunchSession}=require(process.env.RML_PACKAGED_APP?path.join(process.env.RML_PACKAGED_APP,'electron/launch-session.cjs'):'../electron/launch-session.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));let server,session,mode,browser;
const reports=new Map();
async function until(check){const deadline=Date.now()+20000;while(Date.now()<deadline){if(await check())return;await delay(100);}throw Error('Browser session fixture timed out');}
(async()=>{
 const root=path.resolve(__dirname,'..'),folder=await fs.mkdtemp(path.join(root,'.drm-tools/edge-signin-')),profile=path.join(folder,'profile');
 let edge;for(const base of [process.env['PROGRAMFILES(X86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean)){const file=path.join(base,'Microsoft/Edge/Application/msedge.exe');try{await fs.access(file);edge=file;break;}catch{}}
 assert.ok(edge,'Installed Edge required for this smoke');
 server=http.createServer(async(req,res)=>{
  if(req.url.startsWith('/report/')){let body='';for await(const chunk of req)body+=chunk;reports.set(Number(req.url.split('/').pop()),JSON.parse(body));res.end('ok');return;}
  const round=req.url==='/second'?2:1;res.setHeader('Content-Type','text/html');res.end(`<!doctype html><title>RML disposable sign-in fixture ${round}</title><h1>Disposable sign-in fixture</h1><script>
  if(${round}===1){document.cookie='rmlFixture=retained; Max-Age=3600; SameSite=Lax; Path=/';localStorage.setItem('rmlFixture','retained');}
  setInterval(()=>fetch('/report/${round}',{method:'POST',body:JSON.stringify({cookie:document.cookie,stored:localStorage.getItem('rmlFixture'),fullscreen:innerHeight>=screen.height-2&&innerWidth>=screen.width-2,inner:[innerWidth,innerHeight],screen:[screen.width,screen.height]})}).catch(()=>{}),200);
  </script>`);
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 for(const round of [1,2]){
  // A PID-only closer cannot select the user's already-open Edge windows.

  session=await createLaunchSession({spawn,launcherPid:process.pid,timeoutMs:10000});assert.ok(session);
  const helper=process.env.RML_PACKAGED_APP?path.join(process.env.RML_PACKAGED_APP+'.unpacked','electron/window-mode.ps1'):path.join(root,'electron/window-mode.ps1');
  mode=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',helper,'-Mode','fullscreen','-ProcessName','msedge.exe'],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  let output='',errors='';mode.stdout.on('data',chunk=>output+=chunk);mode.stderr.on('data',chunk=>errors+=chunk);await until(()=>output.includes('READY'));
  browser=spawn(edge,['--new-window','--start-fullscreen',`http://127.0.0.1:${server.address().port}/${round===1?'first':'second'}`,'--no-first-run','--no-default-browser-check','--disable-background-mode','--user-data-dir='+profile],{windowsHide:false,stdio:'ignore'});
  session.arm(browser.pid);mode.stdin.write(String(browser.pid)+'\n');
  try{await until(()=>reports.get(round)?.fullscreen);}catch(error){console.error({round,output,errors,report:reports.get(round),browserExit:browser.exitCode});throw error;}assert.ok(output.includes('APPLIED'),'Helper applied fullscreen');
  assert.match(reports.get(round).cookie,/rmlFixture=retained/);assert.equal(reports.get(round).stored,'retained');
  assert.equal(await session.close(),'CLOSED');await until(()=>browser.exitCode!==null);
  session.stop();session=null;mode.kill();mode=null;browser=null;
 }
 console.log('PASS actual Edge normal-profile fullscreen, persistent cookie/localStorage after a full browser restart, and safe window close');
})().catch(error=>{console.error(error.stack);process.exitCode=1;}).finally(()=>{session?.stop();mode?.kill();browser?.kill();server?.closeAllConnections();server?.close();});
