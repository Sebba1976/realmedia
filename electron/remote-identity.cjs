'use strict';

// Derive a permanent DNS name from the existing profile ID, never from a changing IP or PC name.

function launcherHostname(id){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw Error('Invalid launcher ID');
 return 'rml-'+id.toLowerCase().replaceAll('-','')+'.local';
}

// Resolve this name on the LAN with short-lived IPv4 records; advertise the preferred physical LAN.

function advertiseLauncher({id,addresses,onError=()=>{},create=require('multicast-dns'),setTimer=setInterval,clearTimer=clearInterval}){
 const hostname=launcherHostname(id),mdns=create({reuseAddr:true}),records=ttl=>addresses().slice(0,1).map(data=>({name:hostname,type:'A',class:'IN',flush:true,ttl,data}));
 let closed=false,last='',timer;
 const send=(ttl=30)=>{if(!closed){const answers=records(ttl);if(answers.length)mdns.respond({answers},error=>{if(error&&!closed)onError(error);});}};
 mdns.on('error',onError);mdns.on('warning',onError);
 mdns.on('query',(packet,remote)=>{
  if(closed)return;
  if(remote&&!require('./remote-network.cjs').localAddress(remote.address))return;
  const questions=(packet.questions||[]).filter(q=>q.name.toLowerCase().replace(/\.$/,'')===hostname&&['A','ANY'].includes(q.type));
  if(!questions.length)return;
  // Legacy DNS clients use an ephemeral source port and need a unicast reply with the query ID.

  if(remote&&remote.port!==5353)mdns.respond({id:packet.id,questions,answers:records(10)},remote,error=>{if(error&&!closed)onError(error);});else send();
 });
 mdns.on('ready',()=>{if(closed)return;last=addresses()[0]||'';send();timer=setTimer(()=>{const current=addresses()[0]||'';if(current!==last){last=current;send();}},5000);timer?.unref?.();});
 return {hostname,stop(){if(closed)return;send(0);closed=true;clearTimer(timer);mdns.destroy();}};
}
module.exports={launcherHostname,advertiseLauncher};
