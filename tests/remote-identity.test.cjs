'use strict';

// Check stable identity and address refresh independently of real router multicast permissions.

const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {launcherHostname,customHostname,pcHostname,advertiseLauncher}=require('../electron/remote-identity.cjs');
const id='11111111-2222-3333-4444-555555555555';
test('the complete persistent ID gives a unique hostname without accepting arbitrary DNS names',()=>{
 assert.equal(launcherHostname(id),'rml-11111111222233334444555555555555.local');assert.equal(launcherHostname(id.toUpperCase()),launcherHostname(id));assert.throws(()=>launcherHostname('evil.example'));assert.throws(()=>launcherHostname('../anything'));
});
test('custom names are short readable aliases and PC names retain their network label',()=>{
 assert.equal(customHostname('Living Room'),'rml-living-room.local');assert.equal(customHostname('Café TV'),'rml-cafe-tv.local');assert.equal(pcHostname('Media-PC'),'media-pc.local');
 for(const name of ['', '!!!','x'.repeat(49),'Room\nTV'])assert.throws(()=>customHostname(name));assert.equal(pcHostname('not.a.host'),null);
});
test('duplicate aliases are stopped without losing the immutable identity or reacting to own previous IP',()=>{
 const mdns=new EventEmitter(),sent=[],errors=[];let address='192.168.1.20',tick;
 mdns.respond=(packet,callback)=>{sent.push(packet);callback?.();};mdns.destroy=()=>{};
 const alias=customHostname('Living Room'),instance=advertiseLauncher({id,aliases:[alias],addresses:()=>[address],create:()=>mdns,onError:error=>errors.push(error.message),setTimer:fn=>{tick=fn;},clearTimer(){}});
 mdns.emit('ready');address='192.168.1.40';tick();mdns.emit('response',{answers:[{name:alias,type:'A',ttl:30,data:'192.168.1.20'}]});assert.equal(errors.length,0);
 mdns.emit('response',{answers:[{name:alias,type:'TXT',ttl:30,data:[Buffer.from('rml-id=other-launcher')]}]});assert.match(errors[0],/already in use/);
 const count=sent.length;mdns.emit('query',{questions:[{name:alias,type:'A'}]});assert.equal(sent.length,count);
 mdns.emit('query',{questions:[{name:launcherHostname(id),type:'A'}]});assert.equal(sent.length,count+1);instance.stop();
});
test('mDNS follows changed addresses, ignores unrelated queries and shuts down cleanly',()=>{
 const mdns=new EventEmitter(),sent=[],errors=[];let address='192.168.1.20',tick,destroyed=false;
 mdns.respond=(packet,callback)=>{sent.push(packet);callback?.();};mdns.destroy=()=>{destroyed=true;};
 const instance=advertiseLauncher({id,addresses:()=>[address,'172.21.144.1'],create:()=>mdns,onError:e=>errors.push(e.message),setTimer:fn=>{tick=fn;return 1;},clearTimer:()=>{tick=null;}});
 mdns.emit('ready');assert.equal(sent[0].answers[0].data,address);assert.equal(sent[0].answers.length,1);
 mdns.emit('query',{questions:[{name:'other.local',type:'A'}]});assert.equal(sent.length,1);
 address='192.168.1.45';tick();assert.equal(sent.at(-1).answers[0].data,address);
 mdns.emit('query',{questions:[{name:launcherHostname(id).toUpperCase()+'.',type:'A'}]});assert.equal(sent.at(-1).answers[0].data,address);assert.equal(sent.at(-1).answers[0].ttl,30);
 mdns.emit('error',Error('blocked'));assert.deepEqual(errors,['blocked']);instance.stop();assert.equal(sent.at(-1).answers[0].ttl,0);assert.equal(destroyed,true);assert.equal(tick,null);instance.stop();
});

test('Bonjour advertises a resolvable private endpoint and withdraws it without exposing pairing secrets',()=>{
 const mdns=new EventEmitter(),sent=[];mdns.respond=(packet,callback)=>{sent.push(packet);callback?.();};mdns.destroy=()=>{};
 const instance=advertiseLauncher({id,addresses:()=>['192.168.1.20'],service:{port:9291,scheme:'http',name:'Living Room'},create:()=>mdns,setTimer(){},clearTimer(){}});
 mdns.emit('ready');
 mdns.emit('query',{questions:[{name:'_realmedia._tcp.local',type:'PTR'}]});
 const records=sent.at(-1).answers,ptr=records.find(x=>x.type==='PTR'),srv=records.find(x=>x.type==='SRV'),txt=records.find(x=>x.type==='TXT');
 assert.equal(srv.name,ptr.data);assert.equal(srv.data.target,launcherHostname(id));assert.equal(srv.data.port,9291);
 assert.ok(records.some(x=>x.type==='A'&&x.name===srv.data.target&&x.data==='192.168.1.20'));
 assert.deepEqual(txt.data,['id='+id,'name=Living Room','scheme=http']);
 instance.stop();assert.ok(sent.at(-1).answers.filter(x=>['PTR','SRV','TXT'].includes(x.type)).every(x=>x.ttl===0));
});
