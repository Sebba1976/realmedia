'use strict';

// Verify private host control and profile boundaries without starting browsers or using service accounts.

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {streamingUrl,createStreamingHost}=require('../electron/streaming-host.cjs');
test('streaming URLs keep credentials/local files out and permit loopback only for internal tests',()=>{
 for(const url of ['file:///C:/secret','javascript:alert(1)','http://example.org','https://user:pass@example.org'])assert.throws(()=>streamingUrl(url));
 assert.equal(streamingUrl('https://tv.apple.com/').origin,'https://tv.apple.com');assert.throws(()=>streamingUrl('http://127.0.0.1:1234/'));assert.equal(streamingUrl('http://127.0.0.1:1234/',true).hostname,'127.0.0.1');assert.throws(()=>streamingUrl('http://example.org/',true));
});
test('owned streaming controls are serialized, bounded to fixed actions and do not expose a page bridge',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-stream-host-'));assert.equal(path.dirname(directory),os.tmpdir());t.after(()=>fs.rm(directory,{recursive:true,force:true}));const executable=path.join(directory,'fixture.exe');await fs.writeFile(executable,'fixture');
 const child=new EventEmitter();child.pid=321;child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.stdin=new EventEmitter();let configuration,commands=[],active=0,max=0;child.kill=()=>child.emit('exit',0);
 child.stdin.write=line=>{const value=JSON.parse(line);if(!configuration){configuration=value;queueMicrotask(()=>child.stdout.emit('data','READY {"handle":123}\n'));return;}commands.push(value);active++;max=Math.max(max,active);setTimeout(()=>{active--;child.stdout.emit('data','RESULT '+JSON.stringify({id:value.id,status:value.command==='info'?'WINDOW':value.command==='close'?'CLOSED':'INPUT_OK',window:{handle:123,width:800,height:600}})+'\n');if(value.command==='close')child.emit('exit',0);},5);};
 const session=await createStreamingHost({url:'https://tv.apple.com/',directory,executable,spawn:(file,args,options)=>{assert.equal(file,executable);assert.deepEqual(args,[]);assert.equal(options.shell,false);return child;}});
 assert.ok(configuration.profile.startsWith(path.join(directory,'profiles')+path.sep));assert.equal(configuration.url,'https://tv.apple.com/');assert.equal(configuration.allowLoopback,false);assert.equal(session.kind,'streaming-host');
 assert.deepEqual(await Promise.all([session.input({action:'right',spatial:true}),session.input({action:'scroll',dx:0,dy:120})]),['INPUT_OK','INPUT_OK']);assert.equal(max,1);assert.equal(commands[0].action.spatial,true);assert.equal(commands[1].action.dy,120);assert.throws(()=>session.input({action:'exec'}),/Unsupported/);
 assert.deepEqual(await session.describe(),{handle:123,width:800,height:600});assert.equal(await session.close(),'CLOSED');assert.equal(await session.close(),'CLOSED');
});

// Page slowness must not close the movie; a subsequent successful command can recover normally.

test('a slow streaming control times out without killing playback',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-stream-timeout-'));assert.equal(path.dirname(directory),os.tmpdir());t.after(()=>fs.rm(directory,{recursive:true,force:true}));const executable=path.join(directory,'fixture.exe');await fs.writeFile(executable,'fixture');
 const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.stdin=new EventEmitter();let first=true,killed=false;child.kill=()=>{killed=true;child.emit('exit',0);};
 child.stdin.write=line=>{const value=JSON.parse(line);if(first){first=false;queueMicrotask(()=>child.stdout.emit('data','READY {}\n'));}else if(value.command==='close')queueMicrotask(()=>{child.stdout.emit('data','RESULT '+JSON.stringify({id:value.id,status:'CLOSED'})+'\n');child.emit('exit',0);});};
 const session=await createStreamingHost({url:'https://example.org',directory,executable,spawn:()=>child});assert.equal(await session.input({action:'right'}),'UNAVAILABLE');assert.equal(killed,false);assert.equal(await session.close(),'CLOSED');
});
