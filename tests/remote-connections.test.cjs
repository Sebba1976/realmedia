'use strict';

// Check certificate-free LAN controls, public read-only recovery and safe name changes with isolated settings.

const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {createRemoteServer,validateAction}=require('../electron/remote-server.cjs');
test('new media and Home actions remain a strict bounded command set',()=>{
 for(const action of ['volume-up','volume-down','play-pause'])assert.deepEqual(validateAction({action,exec:'ignored'}),{action});
 assert.deepEqual(validateAction({action:'shortcut',key:'shortcut:example'}),{action:'shortcut',key:'shortcut:example'});
 for(const key of ['https://evil.example','shell:cmd.exe','shortcut:', 'file:'+ 'x'.repeat(1025)])assert.throws(()=>validateAction({action:'shortcut',key}));
});
test('HTTP needs a PIN but no certificate, and discovery exposes no controls or pairing secrets',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'rml-connection-test-'));assert.equal(path.dirname(directory),os.tmpdir());const port=24000+Math.floor(Math.random()*3000),actions=[];
 const server=await createRemoteServer({directory,port,setupPort:port+1,discovery:false,identityDiscovery:false,onAction:async action=>{actions.push(action);return true;},onShortcuts:async()=>({items:[{key:'shortcut:example',name:'Example',image:null}]})});
 t.after(async()=>{await server.stop();await fs.rm(directory,{recursive:true,force:true});});
 await server.configure({enabled:true,pin:'1357',useCustomName:true,customName:'Living Room'});const original=server.status();
 const request=(route,{data,token,origin,host}={})=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:port+1,path:route,method:data?'POST':'GET',headers:{Host:host||'localhost:'+(port+1),...(token?{Authorization:'Bearer '+token}:{}),...(origin?{Origin:origin}:{}),...(data?{'Content-Type':'application/json'}:{})}},res=>{let raw='';res.on('data',chunk=>raw+=chunk);res.on('end',()=>{let body;try{body=JSON.parse(raw);}catch{body=raw;}resolve({code:res.statusCode,body,headers:res.headers});});});req.on('error',reject);req.end(data?JSON.stringify(data):undefined);});
 const identity=await request('/api/identity',{origin:'https://another-remote.local:9292'});assert.equal(identity.code,200);assert.equal(identity.body.name,'Living Room');assert.equal(identity.body.namedUrl,'http://rml-living-room.local:'+(port+1));assert.equal(identity.headers['access-control-allow-origin'],'https://another-remote.local:9292');
 for(const key of ['pin','pinHash','salt','devices','key','cert'])assert.equal(key in identity.body,false);
 assert.equal((await request('/api/identity',{origin:'https://10.attacker.example'})).code,403);
 assert.equal((await request('/api/control',{data:{action:'play-pause'}})).code,401);assert.equal(actions.length,0);
 assert.equal((await request('/api/pair',{data:{pin:'1357'},origin:'https://attacker.example'})).code,403);
 const paired=await request('/api/pair',{data:{pin:'1357'}});assert.equal(paired.code,200);const token=paired.body.token;
 assert.equal((await request('/api/shortcuts',{token})).body.items[0].name,'Example');
 assert.equal((await request('/api/control',{token,origin:'http://another-remote.local:9291',data:{action:'volume-up'}})).code,403);
 assert.equal((await request('/api/control',{token,data:{action:'volume-up'}})).code,200);assert.deepEqual(actions,[{action:'volume-up'}]);
 await server.configure({enabled:true,useCustomName:true,customName:'Family TV'});assert.equal(server.status().id,original.id);assert.equal(server.status().fingerprint,original.fingerprint);assert.equal(server.status().pairedDevices,1);
 assert.equal((await request('/api/status',{token})).body.name,'Family TV');assert.equal((await request('/api/status',{token,host:original.hostname+':'+(port+1)})).code,200,'The immutable ID address remains valid');
 await server.configure({enabled:true,useCustomName:false});assert.equal((await request('/api/status',{token})).body.name,os.hostname());
 await assert.rejects(server.configure({enabled:true,useCustomName:true,customName:'!!!'}));assert.equal(server.status().running,true,'Invalid names do not stop the working server');
 await server.configure({enabled:true,simpleRemote:false});assert.equal(server.status().simpleRemote,false);assert.equal((await request('/api/control',{token,data:{action:'play-pause'}})).code,403);
});
