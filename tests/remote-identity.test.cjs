'use strict';

// Check stable identity and address refresh independently of real router multicast permissions.

const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {launcherHostname,advertiseLauncher}=require('../electron/remote-identity.cjs');
const id='11111111-2222-3333-4444-555555555555';
test('the complete persistent ID gives a unique hostname without accepting arbitrary DNS names',()=>{
 assert.equal(launcherHostname(id),'rml-11111111222233334444555555555555.local');assert.equal(launcherHostname(id.toUpperCase()),launcherHostname(id));assert.throws(()=>launcherHostname('evil.example'));assert.throws(()=>launcherHostname('../anything'));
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
