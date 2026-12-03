'use strict';

// Exercise actual multicast DNS packets and address changes using a disposable launcher ID.

const assert=require('node:assert/strict'),crypto=require('node:crypto'),os=require('node:os');
const {advertiseLauncher,launcherHostname}=require('../electron/remote-identity.cjs');
const {networkAddresses}=require('../electron/remote-network.cjs');
const id=crypto.randomUUID(),hostname=launcherHostname(id),original=networkAddresses(os.networkInterfaces())[0];
if(!original)throw Error('A LAN connection is required for this smoke test');
let address=original,server,client;
const query=expected=>new Promise((resolve,reject)=>{
 const send=()=>client.query(hostname,'A'),receive=packet=>{if(packet.answers.some(a=>a.name===hostname&&a.type==='A'&&a.data===expected&&a.ttl>0)){cleanup();resolve();}};
 const timeout=setTimeout(()=>{cleanup();reject(Error('No mDNS answer for '+expected));},7000),interval=setInterval(send,250);
 const cleanup=()=>{clearTimeout(timeout);clearInterval(interval);client.off('response',receive);};client.on('response',receive);send();
});
(async()=>{
 client=require('multicast-dns')();client.on('error',error=>console.error(error.message));
 server=advertiseLauncher({id,addresses:()=>[address],onError:error=>console.error(error.message)});
 await query(original);address='192.168.254.123';await query(address);server.stop();
 server=advertiseLauncher({id,addresses:()=>[address],onError:error=>console.error(error.message)});await query(address);
 assert.equal(server.hostname,hostname);console.log('PASS real mDNS queries resolve the same launcher ID before/after an address change and responder restart');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{server?.stop();client?.destroy();});
