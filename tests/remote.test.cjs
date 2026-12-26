'use strict';

// Exercise real TLS, authentication, persistence and revocation without a production profile.

const test=require('node:test'),assert=require('node:assert/strict'),https=require('node:https'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {createCertificate}=require('../electron/remote-tls.cjs');
const {createRemoteServer,validateAction}=require('../electron/remote-server.cjs');
test('local certificates validate their signature, key and network names',()=>{
 const pair=createCertificate(['localhost','127.0.0.1','192.168.1.40']);const cert=new crypto.X509Certificate(pair.cert);
 assert.ok(cert.verify(cert.publicKey));assert.ok(cert.checkPrivateKey(crypto.createPrivateKey(pair.key)));assert.equal(cert.checkIP('192.168.1.40'),'192.168.1.40');assert.equal(cert.checkHost('localhost'),'localhost');
});

// Force the rare serial prefix that previously made OpenSSL refuse a newly generated certificate.

test('a leading-zero random serial produces a certificate accepted by the real TLS stack',t=>{
 const original=crypto.randomBytes;t.mock.method(crypto,'randomBytes',size=>size===16?Buffer.from('00010000000000000000000000000000','hex'):original(size));
 const pair=createCertificate(['localhost','127.0.0.1']);assert.doesNotThrow(()=>require('node:tls').createSecureContext({key:pair.key,cert:pair.cert}));
 const cert=new crypto.X509Certificate(pair.cert);assert.ok(cert.verify(cert.publicKey));assert.ok(cert.checkPrivateKey(crypto.createPrivateKey(pair.key)));
});
test('remote actions are restricted and trackpad movement is bounded',()=>{
 assert.deepEqual(validateAction({action:'right',spatial:true}),{action:'right',spatial:true});assert.deepEqual(validateAction({action:'left',spatial:false}),{action:'left',spatial:false});assert.deepEqual(validateAction({action:'up'}),{action:'up'});assert.throws(()=>validateAction({action:'up',spatial:'true'}),/navigation/);assert.deepEqual(validateAction({action:'home',spatial:true}),{action:'home'});
 assert.throws(()=>validateAction({action:'exec',command:'calc'}));assert.throws(()=>validateAction({action:'move',dx:NaN,dy:0}));assert.deepEqual(validateAction({action:'move',dx:900,dy:-300}),{action:'move',dx:200,dy:-200});
 const frame='11111111-1111-1111-1111-111111111111';assert.throws(()=>validateAction({action:'screen-tap',frame,x:2,y:.5}));assert.throws(()=>validateAction({action:'screen-tap',frame:'bad',x:.5,y:.5}));assert.deepEqual(validateAction({action:'screen-scroll',frame,x:.2,y:.3,dx:300,dy:-300}),{action:'screen-scroll',frame,x:.2,y:.3,dx:200,dy:-200});
});
test('legacy pairing and certificate are preserved until explicit permanent-address migration',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-remote-test-')),id=crypto.randomUUID(),pair=createCertificate(['localhost','127.0.0.1']),salt='fixture',device={hash:'existing-device-hash',created:1};
 await fs.writeFile(path.join(directory,'remote-settings.json'),JSON.stringify({enabled:true,id,name:'Legacy',salt,pinHash:crypto.scryptSync('1234',salt,32).toString('hex'),devices:[device],...pair}));
 const port=31000+Math.floor(Math.random()*1000),server=await createRemoteServer({directory,port,setupPort:port+1,discovery:false,identityDiscovery:false,onAction:async()=>true});
 t.after(async()=>{await server.stop();await fs.rm(directory,{recursive:true,force:true});});
 await server.start();assert.equal(server.status().stableReady,false);assert.equal(server.status().pairedDevices,1);assert.equal(server.status().id,id);assert.equal(server.status().fingerprint,new crypto.X509Certificate(pair.cert).fingerprint256);
 await server.configure({enabled:true,renewCertificate:true});assert.equal(server.status().stableReady,true);assert.equal(server.status().id,id);assert.equal(server.status().pairedDevices,1);
 const saved=JSON.parse(await fs.readFile(path.join(directory,'remote-settings.json'),'utf8'));assert.deepEqual(saved.devices,[device]);assert.equal(saved.salt,salt);assert.ok(new crypto.X509Certificate(saved.cert).checkHost(server.status().hostname));
});
test('PIN handshake gates control, persists devices, rejects hostile origins and revokes access',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-remote-test-'));const port=22000+Math.floor(Math.random()*5000),seen=[];
 let captures=0,subtitleReads=0;let server=await createRemoteServer({directory,port,setupPort:port+1,discovery:false,identityDiscovery:false,onSubtitles:()=>{subtitleReads++;return {available:true,tracks:[{id:1,label:'English'}]};},onScreen:async()=>{captures++;return {id:'11111111-1111-1111-1111-111111111111',image:Buffer.from('jpeg')};},onAction:async value=>{seen.push(value);return true;}});
 t.after(async()=>{await server.stop();await fs.rm(directory,{recursive:true,force:true});});
 assert.equal(server.status().enabled,false);await assert.rejects(server.configure({enabled:true}));await assert.rejects(server.configure({enabled:true,pin:'12'}));
 await server.configure({enabled:true,pin:'1357'});
 const originalStatus=server.status();assert.ok(originalStatus.id);assert.ok(originalStatus.stableReady);
 const certificate=JSON.parse(await fs.readFile(path.join(directory,'remote-settings.json'),'utf8')).cert;
 assert.equal(new crypto.X509Certificate(certificate).checkHost(originalStatus.hostname),originalStatus.hostname);
 const request=(route,data,token,origin,host)=>new Promise((resolve,reject)=>{const req=https.request({hostname:'localhost',servername:host&&!host.startsWith('attacker.')?host.split(':')[0]:'localhost',port,path:route,method:data?'POST':'GET',ca:certificate,headers:{...(host?{Host:host}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{}),...(data?{'Content-Type':'application/json'}:{})}},res=>{let body='';res.on('data',chunk=>body+=chunk);res.on('end',()=>{let result;try{result=JSON.parse(body);}catch{result=body;}resolve({code:res.statusCode,body:result});});});req.on('error',reject);req.end(data?JSON.stringify(data):undefined);});
 assert.equal((await request('/api/control',{action:'home'})).code,401);
 assert.equal((await request('/api/status',null,null,null,'attacker.local:'+port)).code,403);
 assert.equal((await request('/api/screen')).code,401);assert.equal(captures,0);
 assert.equal((await request('/api/subtitles')).code,401);assert.equal(subtitleReads,0);
 assert.equal((await request('/api/pair',{pin:'0000'})).code,401);
 const paired=await request('/api/pair',{pin:'1357'});assert.equal(paired.code,200);const token=paired.body.token;assert.equal(paired.body.id,originalStatus.id);assert.equal(paired.body.stableUrl,originalStatus.stableUrl);
 assert.equal((await request('/api/subtitles',null,token,'https://attacker.example')).code,403);assert.equal(subtitleReads,0);assert.equal((await request('/api/subtitles',null,token)).body.tracks[0].label,'English');assert.equal(subtitleReads,1);
 assert.equal((await request('/api/status',null,token,null,originalStatus.hostname+':'+port)).body.id,originalStatus.id);
 assert.equal((await request('/api/control',{action:'home'},token,'https://attacker.example')).code,403);
 assert.equal((await request('/api/screen',null,token,'https://attacker.example')).code,403);assert.equal(captures,0);assert.equal((await request('/api/screen',null,token)).body,'jpeg');assert.equal(captures,1);
 assert.equal((await request('/api/control',{action:'exec'},token)).code,400);
 assert.equal((await request('/api/control',{action:'home'},token)).code,200);assert.deepEqual(seen,[{action:'home'}]);
 assert.equal((await request('/remote.js')).code,200);assert.equal((await request('/manifest.webmanifest')).body.display,'standalone');
 await server.stop();server=await createRemoteServer({directory,port,setupPort:port+1,discovery:false,onAction:async()=>true});await server.start();
 assert.equal((await request('/api/status',null,token)).code,200);assert.equal(server.status().stableUrl,originalStatus.stableUrl);assert.equal(server.status().fingerprint,originalStatus.fingerprint);
 await server.configure({enabled:true,pin:'2468'});
 assert.equal((await request('/api/status',null,token)).code,401);
 for(let i=0;i<5;i++)assert.equal((await request('/api/pair',{pin:'0000'})).code,401);
 assert.equal((await request('/api/pair',{pin:'2468'})).code,429);
 const saved=await fs.readFile(path.join(directory,'remote-settings.json'),'utf8');assert.ok(!saved.includes('"pin":'));assert.ok(!saved.includes(token));
});
