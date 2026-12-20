'use strict';

// Verify the private helper protocol handles split output, close retries and startup failure.

const test = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const {createLaunchSession} = require('../electron/launch-session.cjs');

test('launch-session sends structured identity and waits for native close results', async () => {
  const child = new EventEmitter(), writes = [];
  child.stdout = new EventEmitter(); child.stdin = new EventEmitter();
  let response = 'PENDING', killed = false;
  child.kill = () => {killed = true;};
  child.stdin.write = line => {
    writes.push(line);
    if (line === 'CLOSE\n') queueMicrotask(() => {child.stdout.emit('data', response.slice(0, 2)); child.stdout.emit('data', response.slice(2) + '\n');});
    if(line==='INFO\n')queueMicrotask(()=>child.stdout.emit('data','WINDOW {"handle":123,"width":800,"height":600}\n'));
  };
  const session = await createLaunchSession({launcherPid: 12, target: {file: 'C:\\A folder\\A "name".mp4'}, spawn: (executable, args, options) => {
    assert.equal(executable, 'powershell.exe'); assert.equal(options.shell, false);
    assert.ok(args.includes('12')); assert.ok(args.some(arg => arg.endsWith('launch-session.ps1')));
    queueMicrotask(() => {child.stdout.emit('data', 'REA'); child.stdout.emit('data', 'DY\r\n');});
    return child;
  }});
  session.arm(123);
  assert.equal(JSON.parse(writes[0]).pid, 123);
  assert.equal(JSON.parse(writes[0]).file, 'C:\\A folder\\A "name".mp4');
  assert.equal(await session.close(), 'PENDING');
  assert.deepEqual(await session.describe(),{handle:123,width:800,height:600});
  assert.equal(killed, false);
  response = 'CLOSED'; assert.equal(await session.close(), 'CLOSED');
  session.stop(); assert.equal(killed, true);
});

test('a missing native helper degrades safely without blocking the launch', async () => {
  const child = new EventEmitter(); child.stdout = new EventEmitter(); child.stdin = new EventEmitter();
  let killed = false; child.kill = () => {killed = true;};
  const result = await createLaunchSession({launcherPid: 12, spawn: () => {queueMicrotask(() => child.emit('error', Error('Unavailable'))); return child;}});
  assert.equal(result, null); assert.equal(killed, true);
});

// Preserve actionable focus errors from the native helper instead of turning them into a timeout.

test('native control failure statuses survive the private helper protocol',async()=>{
 const child=new EventEmitter();child.stdout=new EventEmitter();child.stdin=new EventEmitter();child.kill=()=>{};let response='FOCUS_DENIED';
 child.stdin.write=line=>{if(line.startsWith('INPUT '))queueMicrotask(()=>child.stdout.emit('data',response+'\n'));};
 const session=await createLaunchSession({launcherPid:12,spawn:()=>{queueMicrotask(()=>child.stdout.emit('data','READY\n'));return child;}});
 try{session.arm(123);for(const status of ['FOCUS_DENIED','TARGET_UNAVAILABLE','INPUT_BLOCKED']){response=status;assert.equal(await session.input({action:'right'}),status);}}
 finally{session.stop();}
});

// Exercise the real media-only pipe without pressing any volume/play keys on the developer's PC.

test('Windows media-only helper rejects window input and arbitrary commands', {skip:process.platform!=='win32',timeout:45000}, async t=>{
 // Fresh hosted runners can spend more than five seconds starting PowerShell and compiling Add-Type.
 // Extend only this native integration test; keep the app's normal startup and command limits unchanged.

 const {spawn}=require('node:child_process');let diagnostics='',outcome='still starting';const started=Date.now();
 const session=await createLaunchSession({spawn:(file,args,options)=>{
  const child=spawn(file,args,{...options,stdio:['pipe','pipe','pipe']});
  const capture=chunk=>{diagnostics=(diagnostics+String(chunk)).slice(-8000);};
  child.stdout.on('data',capture);child.stderr.on('data',capture);
  child.on('error',error=>{outcome=error.message;});child.on('exit',(code,signal)=>{outcome=`exit ${code}, signal ${signal}`;});return child;
 },launcherPid:process.pid,target:{systemMedia:true},timeoutMs:30000});
 t.diagnostic('Native helper startup: '+(Date.now()-started)+' ms');
 assert.ok(session,'PowerShell helper did not become ready within 30 seconds ('+outcome+'). Output: '+diagnostics);
 try{session.arm();assert.equal(await session.input({action:'click'}),'DENIED');assert.equal(await session.close('CLOSE'),'DENIED');}
 finally{session.stop();}
});
