'use strict';

// Derive a permanent DNS name from the existing profile ID, never from a changing IP or PC name.

function launcherHostname(id){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw Error('Invalid launcher ID');
 return 'rml-'+id.toLowerCase().replaceAll('-','')+'.local';
}

// Human-readable names are discovery aliases only; the persistent UUID and PIN still identify/authenticate.

function customHostname(value){
 const name=String(value||'').trim();if(!name||name.length>48||/[\x00-\x1f\x7f]/.test(name))throw Error('Enter a launcher name of 1–48 characters');
 const slug=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 if(!slug||slug.length>48)throw Error('Include letters or numbers in the launcher name');return 'rml-'+slug+'.local';
}
function pcHostname(name){const value=String(name||'').toLowerCase();return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)?value+'.local':null;}

// Resolve this name on the LAN with short-lived IPv4 records; advertise the preferred physical LAN.

function advertiseLauncher({id,addresses,aliases=[],service,onError=()=>{},create=require('multicast-dns'),setTimer=setInterval,clearTimer=clearInterval}){
 const hostname=launcherHostname(id),names=[...new Set([hostname,...aliases.filter(Boolean)])],blocked=new Set(),ownAddresses=new Set(addresses()),mdns=create({reuseAddr:true});
 // Standard DNS-SD lets iOS discover the host through Bonjour without a raw multicast entitlement.

 const serviceType='_realmedia._tcp.local',instance=hostname.slice(0,-6)+'.'+serviceType;
 const serviceRecords=ttl=>!service?[]:[
  {name:serviceType,type:'PTR',class:'IN',ttl,data:instance},
  {name:instance,type:'SRV',class:'IN',flush:true,ttl,data:{priority:0,weight:0,port:service.port,target:hostname}},
  {name:instance,type:'TXT',class:'IN',flush:true,ttl,data:['id='+id,'name='+String(service.name||'Launcher').slice(0,80),'scheme='+service.scheme]}
 ];
 const records=(ttl,selected=names,type='A')=>{for(const ip of addresses())ownAddresses.add(ip);return selected.filter(name=>!blocked.has(name)).flatMap(name=>type==='TXT'?[{name,type:'TXT',class:'IN',flush:true,ttl,data:['rml-id='+id]}]:addresses().slice(0,1).map(data=>({name,type:'A',class:'IN',flush:true,ttl,data})));};
 let closed=false,last='',timer;
 const send=(ttl=30)=>{if(!closed){const answers=[...records(ttl),...records(ttl,names.filter(name=>name!==hostname),'TXT'),...serviceRecords(ttl)];if(answers.length)mdns.respond({answers},error=>{if(error&&!closed)onError(error);});}};
 mdns.on('error',onError);mdns.on('warning',onError);
 mdns.on('query',(packet,remote)=>{
  if(closed)return;
  if(remote&&!require('./remote-network.cjs').localAddress(remote.address))return;
  const questions=(packet.questions||[]).filter(q=>{const name=q.name.toLowerCase().replace(/\.$/,'');return names.includes(name)&&['A','TXT','ANY'].includes(q.type)||service&&[serviceType,instance].includes(name)&&['PTR','SRV','TXT','ANY'].includes(q.type);});
  if(!questions.length)return;
  // Legacy DNS clients use an ephemeral source port and need a unicast reply with the query ID.

  const ttl=remote&&remote.port!==5353?10:30;
  const answers=questions.flatMap(q=>{const name=q.name.toLowerCase().replace(/\.$/,'');return [serviceType,instance].includes(name)?[...serviceRecords(ttl),...records(ttl,[hostname])]:records(ttl,[name],q.type==='TXT'?'TXT':'A');});
  if(!answers.length)return;
  if(remote&&remote.port!==5353)mdns.respond({id:packet.id,questions,answers},remote,error=>{if(error&&!closed)onError(error);});else mdns.respond({answers},error=>{if(error&&!closed)onError(error);});
 });
 mdns.on('response',packet=>{for(const record of [...(packet.answers||[]),...(packet.additionals||[])]){
  const name=String(record.name||'').toLowerCase();if(name===hostname||!names.includes(name)||blocked.has(name)||record.ttl===0)continue;
  const otherId=record.type==='TXT'&&(Array.isArray(record.data)?record.data:[record.data]).map(x=>String(x)).find(x=>x.startsWith('rml-id='));
  if((record.type==='A'&&!ownAddresses.has(record.data))||(otherId&&otherId!=='rml-id='+id)){blocked.add(name);onError(Error('Launcher name is already in use: '+name+'. Choose another custom name.'));}
 }});
 mdns.on('ready',()=>{if(closed)return;last=addresses()[0]||'';send();timer=setTimer(()=>{const current=addresses()[0]||'';if(current!==last){last=current;send();}},5000);timer?.unref?.();});
 return {hostname,stop(){if(closed)return;send(0);closed=true;clearTimer(timer);mdns.destroy();}};
}
module.exports={launcherHostname,customHostname,pcHostname,advertiseLauncher};
