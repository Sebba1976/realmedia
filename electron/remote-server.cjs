'use strict';

// The local HTTPS server grants only fixed remote actions after PIN pairing.
// PINs are salted/hashed; permanent random device tokens can be revoked from the launcher.

const https=require('node:https'),http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),dgram=require('node:dgram');
const {createCertificate}=require('./remote-tls.cjs');
const {launcherHostname,customHostname,pcHostname,advertiseLauncher}=require('./remote-identity.cjs');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const {localAddress,networkAddresses,certificateWarning}=require('./remote-network.cjs');
const addresses=()=>networkAddresses(os.networkInterfaces());
const actions=new Set(['up','down','left','right','ok','back','home','move','click','scroll','screen-tap','screen-scroll','menu','hide-pointer','volume-up','volume-down','play-pause','shortcut','subtitle']);
function validateAction(data){
 if(!data||!actions.has(data.action))throw Error('Unsupported remote action');
 const result={action:data.action};
 // Subtitle changes require a concrete current-file token and an available positive track ID, or Off.

 if(data.action==='subtitle'){if(typeof data.media!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.media))throw Error('Invalid subtitle video');if(data.track!=='no'&&(!Number.isSafeInteger(data.track)||data.track<1))throw Error('Invalid subtitle track');result.media=data.media;result.track=data.track;}
 // Only a boolean on directional input can request accessibility-based item navigation.

 if(['up','down','left','right'].includes(data.action)&&data.spatial!==undefined){if(typeof data.spatial!=='boolean')throw Error('Invalid navigation mode');result.spatial=data.spatial;}
 if(data.action==='shortcut'){if(typeof data.key!=='string'||data.key.length>1024||! /^(shortcut|playlist|file):.+$/.test(data.key))throw Error('Invalid shortcut');result.key=data.key;}
 if(data.action.startsWith('screen-')){if(typeof data.frame!=='string'||!/^[-a-f0-9]{36}$/.test(data.frame))throw Error('Invalid frame');result.frame=data.frame;for(const key of ['x','y']){if(typeof data[key]!=='number'||!Number.isFinite(data[key])||data[key]<0||data[key]>1)throw Error('Invalid screen position');result[key]=data[key];}}
 if(data.action==='move'||data.action==='scroll'||data.action==='screen-scroll')for(const key of ['dx','dy']){if(typeof data[key]!=='number'||!Number.isFinite(data[key]))throw Error('Invalid movement');result[key]=Math.max(-200,Math.min(200,Math.round(data[key])));}
 return result;
}
async function createRemoteServer({directory,onAction,onScreen,onShortcuts,onSubtitles,port=9292,setupPort=9291,discovery=true,identityDiscovery=true}){
 await fs.mkdir(directory,{recursive:true});
 const filename=path.join(directory,'remote-settings.json');
 let settings;
 try{settings=JSON.parse(await fs.readFile(filename,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;settings={enabled:false,id:crypto.randomUUID(),name:os.hostname(),devices:[]};}
 const hostname=launcherHostname(settings.id),stableUrl=`https://${hostname}:${port}`;
 const displayName=()=>settings.useCustomName?settings.customName:os.hostname();
 const alias=()=>settings.useCustomName?customHostname(settings.customName):pcHostname(os.hostname())||hostname;
 const hasNameCertificate=()=>{try{return !!new crypto.X509Certificate(settings.cert).checkHost(alias());}catch{return false;}};
 const publicIdentity=(secure=true)=>({id:settings.id,name:displayName(),pcName:os.hostname(),customName:settings.customName||'',useCustomName:!!settings.useCustomName,hostname:alias(),stableUrl:secure?(stableReady()?stableUrl:null):`http://${hostname}:${setupPort}`,urls:urls(secure),remoteVersion:require('../package.json').version,namedUrl:secure?(hasNameCertificate()?`https://${alias()}:${port}`:null):`http://${alias()}:${setupPort}`});
 const stableReady=()=>{try{return !!new crypto.X509Certificate(settings.cert).checkHost(hostname);}catch{return false;}};
 let server,bootstrap,socket,identity,error='',identityError='',busy=false;
 const peers=new Map(),attempts=new Map(),rates=new Map();
 let pairingQueue=Promise.resolve();
 const save=async()=>{const temp=filename+'.tmp';await fs.writeFile(temp,JSON.stringify(settings),{mode:0o600});await fs.rename(temp,filename);};
 const urls=(secure=true)=>addresses().map(ip=>`${secure?'https':'http'}://${ip}:${secure?port:setupPort}`);
 const status=()=>({simpleRemote:settings.simpleRemote!==false,httpUrls:urls(false),simpleUrl:`http://${alias()}:${setupPort}`,pcName:os.hostname(),customName:settings.customName||'',useCustomName:!!settings.useCustomName,namedHostname:alias(),namedUrl:`https://${alias()}:${port}`,nameCertificateReady:hasNameCertificate(),id:settings.id,hostname,stableUrl,stableSetupUrl:`http://${hostname}:${setupPort}`,stableReady:stableReady(),identityError,enabled:settings.enabled,running:!!server,error,certificateWarning:stableReady()?certificateWarning(settings.cert,[]):certificateWarning(settings.cert,addresses())||'Refresh the certificate once to enable the permanent launcher-ID address, then trust it on the phone.',name:displayName(),urls:urls(),setupUrls:addresses().map(ip=>`http://${ip}:${setupPort}`),pairedDevices:settings.devices.length,fingerprint:settings.cert?new crypto.X509Certificate(settings.cert).fingerprint256:null});
 const json=(res,code,value)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 const body=async req=>{let result='';for await(const chunk of req){result+=chunk;if(Buffer.byteLength(result)>2048)throw Error('Request too large');}return JSON.parse(result||'{}');};
 const announce=()=>{if(socket)socket.send(Buffer.from(JSON.stringify({service:'real-media-remote-v1',id:settings.id,name:displayName(),hostname:alias(),httpUrls:settings.simpleRemote===false?[]:urls(false),urls:urls()})),49292,'239.255.55.55',()=>{});};
 const handle=async(req,res)=>{
  if(!localAddress(req.socket.remoteAddress))return json(res,403,{error:'Local network access only'});
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self' http: https:; img-src 'self' blob: data: http: https:; frame-ancestors 'none'; base-uri 'none'");
  const allowedHosts=new Set(['localhost','127.0.0.1',hostname,alias(),...addresses()]);
  const secure=!!req.socket.encrypted;
  let origin;try{origin=new URL((secure?'https://':'http://')+req.headers.host);}catch{return json(res,403,{error:'Invalid host'});}
  const route=req.url.split('?')[0],publicRead=req.method==='GET'&&['/api/identity','/api/discover'].includes(route);
  if(!allowedHosts.has(origin.hostname)||origin.port!==String(secure?port:setupPort))return json(res,403,{error:'Origin denied'});
  if(req.headers.origin&&req.headers.origin!==origin.origin){
   let caller;try{caller=new URL(req.headers.origin);}catch{return json(res,403,{error:'Origin denied'});}
   if(!publicRead||!['http:','https:'].includes(caller.protocol)||!((require('node:net').isIPv4(caller.hostname)&&localAddress(caller.hostname))||caller.hostname==='localhost'||/^[a-z0-9-]+\.local$/.test(caller.hostname)))return json(res,403,{error:'Origin denied'});
   res.setHeader('Access-Control-Allow-Origin',caller.origin);res.setHeader('Vary','Origin');
  }
  if(publicRead){if(route==='/api/identity')return json(res,200,publicIdentity(secure));announce();await new Promise(resolve=>setTimeout(resolve,700));return json(res,200,{instances:[publicIdentity(secure),...Array.from(peers.values()).filter(x=>Date.now()-x.seen<60000).map(peer=>secure?peer:{...peer,urls:peer.httpUrls||[],stableUrl:null,namedUrl:peer.hostname&&peer.httpUrls?.[0]?`http://${peer.hostname}:${peer.httpUrls[0].split(':').pop()}`:null})]});}
  try{
   if(req.method==='POST'&&route==='/api/pair'){
    const ip=req.socket.remoteAddress,key='all';const now=Date.now();
    for(const id of [ip,key]){const a=attempts.get(id);if(a&&a.until>now&&a.count>=(id===key?20:5))return json(res,429,{error:'Too many attempts. Try again in 15 minutes.'});}
    // Count before reading/deriving so simultaneous guesses cannot bypass the limit.
    for(const id of [ip,key]){let a=attempts.get(id);if(!a||a.until<=now)a={count:0,until:now+900000};a.count++;attempts.set(id,a);}
    const data=await body(req);
    const derived=crypto.scryptSync(String(data.pin),settings.salt,32).toString('hex');
    if(!/^\d{4}$/.test(data.pin)||derived!==settings.pinHash)return json(res,401,{error:'Incorrect PIN'});
    const token=crypto.randomBytes(32).toString('base64url');
    const write=pairingQueue.then(async()=>{if(settings.devices.length>=50)throw Error('Device limit reached. Revoke devices in launcher.');settings.devices.push({hash:hash(token),created:now});await save();});pairingQueue=write.catch(()=>{});await write;
    return json(res,200,{token,...publicIdentity(secure)});
   }
   if(route.startsWith('/api/')){
    const token=req.headers.authorization?.replace(/^Bearer /,'');
    if(!token||!settings.devices.some(device=>device.hash===hash(token)))return json(res,401,{error:'Pair this device using the launcher PIN'});
    if(req.method==='GET'&&route==='/api/status')return json(res,200,publicIdentity(secure));
    if(req.method==='GET'&&route==='/api/subtitles'){if(!onSubtitles)return json(res,409,{error:'Subtitle selection is not available in this player'});return json(res,200,await onSubtitles());}
    if(req.method==='GET'&&route==='/api/shortcuts'){if(!onShortcuts)return json(res,409,{error:'Shortcuts are not ready'});return json(res,200,await onShortcuts());}
    if(req.method==='GET'&&route==='/api/screen'){
     if(!onScreen)return json(res,409,{error:'Screen preview unavailable'});
     const frame=await onScreen();res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'no-store, private','Vary':'Authorization','X-Remote-Frame':frame.id});return res.end(frame.image);
    }
    if(req.method==='POST'&&route==='/api/control'){
     const now=Date.now();let rate=rates.get(token);if(!rate||now-rate.at>1000)rate={at:now,count:0};rate.count++;rates.set(token,rate);
     if(rate.count>40)return json(res,429,{error:'Slow down'});
     const action=validateAction(await body(req));
     if(busy)return json(res,409,{error:'Previous command still running'});
     busy=true;try{const result=await onAction(action);return json(res,200,{ok:true,result});}finally{busy=false;}
    }
    return json(res,404,{error:'Unknown request'});
   }
   const assets={'/':'index.html','/remote.js':'remote.js','/mirror.js':'mirror.js','/remote.css':'remote.css','/manifest.webmanifest':'manifest.webmanifest','/sw.js':'sw.js','/icon.svg':'icon.svg'};
   if(req.method!=='GET'||!assets[route])return json(res,404,{error:'Not found'});
   const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'}[path.extname(assets[route])];
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});const file=await fs.readFile(path.join(__dirname,'../remote',assets[route]));res.end(route==='/'?file.toString('utf8').replace('<html ',`<html data-remote-version="${require('../package.json').version}" `):file);
  }catch(e){if(!res.headersSent)json(res,400,{error:e.message});else res.end();}
 };
 const stop=async()=>{identity?.stop();identity=null;identityError='';if(socket){try{socket.close();}catch{}socket=null;}for(const s of [server,bootstrap])if(s){s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}server=null;bootstrap=null;};
 const start=async()=>{
  if(!settings.enabled||server)return;
  if(!settings.key||!settings.cert){Object.assign(settings,createCertificate(['localhost','127.0.0.1',hostname,alias(),...addresses()].filter(Boolean)));await save();}
  const listen=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(s===server?port:setupPort,'0.0.0.0',resolve);});
  try{
   server=https.createServer({key:settings.key,cert:settings.cert},(req,res)=>void handle(req,res));server.requestTimeout=5000;server.headersTimeout=5000;await listen(server);
   bootstrap=http.createServer((req,res)=>{
    if(!localAddress(req.socket.remoteAddress)){res.writeHead(403);return res.end('Local network access only');}
    if(settings.simpleRemote===false&&req.url.startsWith('/api/'))return json(res,403,{error:'Certificate-free remote is disabled. Use HTTPS.'});
    if(settings.simpleRemote!==false&&req.url!=='/certificate.crt')return void handle(req,res);
    if(req.url==='/certificate.crt'){res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename="Real-Media-Remote.crt"'});return res.end(settings.cert);}
    res.writeHead(200,{'Content-Type':'text/html','X-Content-Type-Options':'nosniff'});res.end('<meta name="viewport" content="width=device-width"><h1>Real Media Remote setup</h1><p>Install and trust this local certificate on this device, then open the HTTPS remote address shown in the launcher. Compare its SHA-256 fingerprint with the launcher first.</p><p><a href="/certificate.crt">Download certificate</a></p><p>Launcher ID: '+settings.id+'. After trusting the certificate, use the permanent address: <a href="'+stableUrl+'">'+stableUrl+'</a>. Pair and install the remote from that address so it survives IP changes. If this is an older certificate, refresh it once in the launcher first.</p><p>iPhone/iPad: install the downloaded profile in Settings, then enable full trust under General → About → Certificate Trust Settings. Android: install it as a CA certificate under Security → Encryption & credentials. Laptop: import into your trusted root certificates.</p>');
   });await listen(bootstrap);
   if(discovery){socket=dgram.createSocket({type:'udp4',reuseAddr:true});socket.on('error',e=>{error='Discovery unavailable: '+e.message;});socket.on('message',data=>{try{const peer=JSON.parse(data);if(peer.service==='real-media-remote-v1'&&peer.id!==settings.id&&typeof peer.name==='string'&&Array.isArray(peer.urls)&&peer.urls.every(url=>/^https:\/\/\d+\.\d+\.\d+\.\d+:\d+$/.test(url))){if(peers.size<100||peers.has(peer.id))peers.set(peer.id,{id:peer.id,name:peer.name.slice(0,100),urls:peer.urls,httpUrls:Array.isArray(peer.httpUrls)&&peer.httpUrls.every(url=>/^http:\/\/\d+\.\d+\.\d+\.\d+:\d+$/.test(url))?peer.httpUrls:[],hostname:typeof peer.hostname==='string'&&/^[a-z0-9-]+\.local$/.test(peer.hostname)?peer.hostname:null,seen:Date.now()});}else if(peer.query)announce();}catch{}});socket.bind(49292,()=>{try{socket.addMembership('239.255.55.55');socket.setMulticastTTL(1);socket.send(Buffer.from('{"query":true}'),49292,'239.255.55.55',()=>{});announce();}catch(e){error=e.message;}});}
   if(identityDiscovery){try{identity=advertiseLauncher({id:settings.id,addresses,aliases:[alias()],service:{name:displayName(),port:settings.simpleRemote===false?port:setupPort,scheme:settings.simpleRemote===false?'https':'http'},onError:e=>{identityError='Permanent-address discovery unavailable: '+e.message;}});}catch(e){identityError='Permanent-address discovery unavailable: '+e.message;}}
   error='';
  }catch(e){error=e.message;await stop();throw e;}
 };
 return {status,start,stop,async configure(data){await pairingQueue;const customName=data.customName===undefined?(settings.customName||''):String(data.customName).trim();const useCustomName=data.useCustomName===undefined?!!settings.useCustomName:!!data.useCustomName;if(useCustomName)customHostname(customName);if(customName.length>48||/[\x00-\x1f\x7f]/.test(customName))throw Error('Use a launcher name of at most 48 characters');if(data.pin!==undefined&&!/^\d{4}$/.test(data.pin))throw Error('PIN must contain exactly four digits');if(data.enabled&&!settings.pinHash&&!data.pin)throw Error('Set a PIN first');await stop();if(data.pin!==undefined){settings.salt=crypto.randomBytes(16).toString('hex');settings.pinHash=crypto.scryptSync(data.pin,settings.salt,32).toString('hex');settings.devices=[];}if(data.revoke)settings.devices=[];if(data.renewCertificate){delete settings.cert;delete settings.key;}if(data.simpleRemote!==undefined)settings.simpleRemote=!!data.simpleRemote;settings.customName=customName;settings.useCustomName=useCustomName;settings.enabled=!!data.enabled;await save();await start();return status();}};
}
module.exports={createRemoteServer,validateAction};
