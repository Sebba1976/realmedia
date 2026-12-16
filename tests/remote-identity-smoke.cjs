'use strict';

// Exercise actual multicast DNS packets and address changes using a disposable launcher ID.

const assert=require('node:assert/strict'),crypto=require('node:crypto'),os=require('node:os');
const {advertiseLauncher,launcherHostname,customHostname}=require('../electron/remote-identity.cjs');
const {networkAddresses}=require('../electron/remote-network.cjs');
const id=crypto.randomUUID(),hostname=launcherHostname(id),original=networkAddresses(os.networkInterfaces())[0];
if(!original)throw Error('A LAN connection is required for this smoke test');
let address=original,server,client;
const alias=customHostname('Smoke '+id.slice(0,8));
const service={name:'iOS smoke '+id.slice(0,8),port:9291,scheme:'http'};
const queryBonjour=()=>new Promise((resolve,reject)=>{
 const send=()=>client.query('_realmedia._tcp.local','PTR'),receive=packet=>{const records=[...(packet.answers||[]),...(packet.additionals||[])],srv=records.find(x=>x.type==='SRV'&&x.data.target===hostname);if(!srv)return;const txt=records.find(x=>x.type==='TXT'&&x.name===srv.name),ptr=records.find(x=>x.type==='PTR'&&x.data===srv.name);if(!txt||!ptr)return;assert.equal(srv.data.port,9291);assert.ok(txt.data.some(x=>String(x)==='id='+id));cleanup();resolve();};
 const timeout=setTimeout(()=>{cleanup();reject(Error('No Bonjour service reply'));},7000),interval=setInterval(send,250),cleanup=()=>{clearTimeout(timeout);clearInterval(interval);client.off('response',receive);};client.on('response',receive);send();
});
const query=(expected,name=hostname)=>new Promise((resolve,reject)=>{
 const send=()=>client.query(name,'A'),receive=packet=>{if(packet.answers.some(a=>a.name===name&&a.type==='A'&&a.data===expected&&a.ttl>0)){cleanup();resolve();}};
 const timeout=setTimeout(()=>{cleanup();reject(Error('No mDNS answer for '+expected));},7000),interval=setInterval(send,250);
 const cleanup=()=>{clearTimeout(timeout);clearInterval(interval);client.off('response',receive);};client.on('response',receive);send();
});
(async()=>{
 client=require('multicast-dns')();client.on('error',error=>console.error(error.message));
 server=advertiseLauncher({id,aliases:[alias],service,addresses:()=>[address],onError:error=>console.error(error.message)});
 await query(original);await query(original,alias);await queryBonjour();address='192.168.254.123';await query(address);await query(address,alias);server.stop();
 server=advertiseLauncher({id,aliases:[alias],service,addresses:()=>[address],onError:error=>console.error(error.message)});await query(address);await query(address,alias);await queryBonjour();
 assert.equal(server.hostname,hostname);console.log('PASS real mDNS ID/alias and Bonjour PTR/SRV/TXT after address change and responder restart');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{server?.stop();client?.destroy();});
