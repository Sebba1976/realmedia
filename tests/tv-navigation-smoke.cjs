'use strict';

// Run manually on a Windows desktop: a private app grid validates real accessibility focus and native key fallback.

const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const {createLaunchSession}=require('../electron/launch-session.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 if(process.platform!=='win32')throw Error('This smoke check requires a Windows desktop');
 const output=await fs.mkdtemp(path.join(os.tmpdir(),'rml-tv-grid-'));assert.equal(path.dirname(output),os.tmpdir());
 let diagnostics='',session,fixture;
 const waitFor=async(file,expected)=>{const until=Date.now()+20000;while(Date.now()<until){try{const value=await fs.readFile(path.join(output,file),'utf8');if(expected===undefined||value===expected)return value;}catch{}await delay(50);}throw Error('Fixture did not reach '+file+' '+expected+': '+diagnostics);};
 try{
  session=await createLaunchSession({spawn:(file,args,options)=>{const child=spawn(file,args,{...options,stdio:['pipe','pipe','pipe']});child.stderr.on('data',chunk=>diagnostics+=chunk);return child;},launcherPid:process.pid,timeoutMs:30000});assert.ok(session);
  fixture=spawn('powershell.exe',['-NoProfile','-STA','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'fixtures/tv-grid.ps1'),'-Output',output],{windowsHide:true,stdio:['ignore','ignore','pipe']});fixture.stderr.on('data',chunk=>diagnostics+=chunk);
  const handle=await waitFor('handle');session.arm(fixture.pid);await delay(400);
  if(process.argv.includes('--read-only')){const check=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'fixtures/tv-provider-check.ps1'),'-Window',handle],{windowsHide:true,encoding:'utf8'});assert.equal(check.status,0,check.stdout+check.stderr);console.log(check.stdout.trim());return;}
  const press=async(action,spatial=true)=>{assert.equal(await session.input({action,spatial}),'INPUT_OK',diagnostics);};
  await waitFor('focus','Card 0 0');await press('right');await waitFor('focus','Card 0 1');await press('down');await waitFor('focus','Card 1 1');await press('left');await waitFor('focus','Card 1 0');await press('up');await waitFor('focus','Card 0 0');
  await press('ok');await waitFor('clicked','Card 0 0');
  await fs.writeFile(path.join(output,'edit'),'');await waitFor('focus','Test editor');await press('left');await waitFor('focus','Test editor');
  await press('up',false);assert.equal(await fs.readFile(path.join(output,'focus'),'utf8'),'Test editor');
  assert.equal(await session.close(),'CLOSED');
  console.log('PASS real Windows UIA right/down/left/up grid focus, native Enter activation, text editing and App keys fallback');
 }finally{session?.stop();if(fixture?.exitCode===null)fixture.kill();await delay(100);assert.equal(path.dirname(output),os.tmpdir());await fs.rm(output,{recursive:true,force:true});}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
