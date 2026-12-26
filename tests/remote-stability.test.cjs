'use strict';

// Execute the real remote client with controlled network replies and clock; no phone credentials or timers escape.

const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const client=fs.readFileSync(path.join(__dirname,'../remote/remote.js'),'utf8');
const id='11111111-2222-3333-4444-555555555555',info={id,name:'Living Room',urls:[],namedUrl:'https://rml-living-room.local:9292'};
const reply=(body,status=200)=>({ok:status<400,status,json:async()=>body,text:async()=>JSON.stringify(body)});
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
function element(){return {hidden:false,value:'',textContent:'',dataset:{},style:{setProperty(){}},classList:{add(){},remove(){}},children:[],setAttribute(){},focus(){},replaceChildren(){this.children=[];},append(...items){this.children.push(...items);}};}
async function fixture(handler){
 const elements=new Map(),get=name=>{if(!elements.has(name))elements.set(name,element());return elements.get(name);};
 const storage=new Map([['realMediaRemoteToken','paired-token'],['realMediaLauncherId',id]]),timers=new Map(),requests=[],events={};let now=100000,timerId=0;
 const location={origin:'https://localhost:9292',protocol:'https:',port:'9292',reload(){assert.fail('Unexpected reload');},replace(){assert.fail('Discovery must not navigate');}};
 const context=vm.createContext({URL,AbortController,TypeError,Date:{now:()=>now},isSecureContext:true,location,navigator:{},
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
  document:{hidden:false,activeElement:null,getElementById:get,querySelectorAll:()=>[],createElement:element,body:element(),documentElement:element(),addEventListener:(name,fn)=>{events[name]=fn;}},
  window:{addEventListener(){}},setInterval(){},setTimeout(fn,delay){const key=++timerId;timers.set(key,{fn,delay});return key;},clearTimeout:key=>timers.delete(key),
  fetch:async(url,options)=>{requests.push({url,options});return await (handler?.(url,options)??reply(info));}
 });
 vm.runInContext(client,context);await vm.runInContext('connect()',context);
 return {get,context,requests,storage,events,timers,run:source=>vm.runInContext(source,context),advance:ms=>{now+=ms;}};
}
const working=f=>{assert.equal(f.run('isConnected'),true);assert.equal(f.get('connectionPanel').hidden,true);};

test('remote subtitle menu selects the current file track or Off and returns to controls',async()=>{
 const media='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',model={available:true,media,name:'Fixture',selected:1,tracks:[{id:1,label:'English'},{id:2,label:'French'}]};
 const f=await fixture((url,options)=>url==='/api/subtitles'?reply(model):url==='/api/control'?reply({ok:true}):reply(info));working(f);
 await f.run('showSubtitles()');assert.equal(f.run('selectedView'),'subtitles');assert.equal(f.get('controls').hidden,true);assert.equal(f.get('subtitleChoices').children.length,3);
 await f.get('subtitleChoices').children[2].onclick();assert.equal(f.run('selectedView'),'controls');assert.equal(f.get('subtitlesSection').hidden,true);const sent=JSON.parse(f.requests.filter(item=>item.url==='/api/control').at(-1).options.body);assert.equal(sent.track,2);assert.equal(sent.media,media);assert.equal(sent.action,'subtitle');
 await f.run('showSubtitles()');await f.get('subtitleChoices').children[0].onclick();assert.equal(JSON.parse(f.requests.filter(item=>item.url==='/api/control').at(-1).options.body).track,'no');
});
test('a late subtitle response cannot reopen a dismissed view or overwrite pairing',async()=>{
 const pending=deferred(),f=await fixture(url=>url==='/api/subtitles'?pending.promise:reply(info));const opening=f.run('showSubtitles()');f.run('showControls()');pending.resolve(reply({available:true,media:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',tracks:[{id:1,label:'English'}]}));await opening;
 assert.equal(f.run('selectedView'),'controls');assert.equal(f.get('subtitlesSection').hidden,true);assert.equal(f.get('subtitleChoices').children.length,0);assert.equal(f.storage.get('realMediaRemoteToken'),'paired-token');
});

test('remote display modes persist independently from pairing and reject unknown palettes',async()=>{
 const f=await fixture();assert.equal(f.run('document.documentElement.dataset.display'),'dark');
 for(const mode of ['light','eink-color','eink-mono','dark']){f.get('remoteDisplay').value=mode;f.run("$('remoteDisplay').onchange()");assert.equal(f.run('document.documentElement.dataset.display'),mode);assert.equal(JSON.parse(f.storage.get('realMediaRemoteDisplay')),mode);working(f);}
 assert.equal(f.run("applyRemoteDisplay('unknown')"),'dark');assert.equal(f.storage.get('realMediaRemoteToken'),'paired-token');
});

test('TV arrows are explicit and native keys plus signed mousepad scrolling remain available',async()=>{
 const commands=[],f=await fixture((url,options)=>{if(url==='/api/control'){commands.push(JSON.parse(options.body));return reply({result:true});}});
 await f.run("send('right')");assert.deepEqual(commands.pop(),{action:'right',spatial:true});
 f.get('remoteNavigation').value='native';f.run("$('remoteNavigation').onchange()");await f.run("send('left')");assert.deepEqual(commands.pop(),{action:'left',spatial:false});assert.equal(JSON.parse(f.storage.get('realMediaRemoteNavigation')),'native');
 f.get('scrollUp').onclick();await f.run('commandQueue');assert.deepEqual(commands.pop(),{action:'scroll',dx:0,dy:120});
 f.get('scrollDown').onclick();await f.run('commandQueue');assert.deepEqual(commands.pop(),{action:'scroll',dx:0,dy:-120});working(f);
});

test('one missed heartbeat keeps controls, view and pairing; a healthy response cancels retry',async()=>{
 let broken=false;const f=await fixture(url=>{if(broken&&url==='/api/status')throw new TypeError('Wi-Fi wake');});
 working(f);f.run("selectedView='shortcuts';document.querySelectorAll=()=>[];");broken=true;await f.run('connect()');
 working(f);assert.equal(f.run('selectedView'),'shortcuts');assert.equal(f.storage.get('realMediaRemoteToken'),'paired-token');
 assert.equal(f.requests.filter(x=>x.url.endsWith('/api/identity')).length,1,'Healthy heartbeats do not depend on an extra discovery probe');
 broken=false;await f.run('connect()');working(f);assert.equal(f.get('remoteNotice').hidden,true);assert.equal(f.run('healthFailures'),0);
});

test('busy, throttled and PC confirmation replies never open connection settings',async()=>{
 let status=409;const f=await fixture(url=>url==='/api/control'?reply(status===200?{result:false}:{error:'Previous command still running'},status):undefined);
 for(status of [409,429,400,200]){assert.equal(await f.run("send('up')"),false);working(f);assert.equal(f.run('connectionRequested'),false);}
});

test('rapid controls are serialized and preserve order while a native command is slow',async()=>{
 const first=deferred(),seen=[];let active=0,max=0;
 const f=await fixture(async(url,options)=>{if(url!=='/api/control')return reply(info);active++;max=Math.max(max,active);seen.push(JSON.parse(options.body).action);if(seen.length===1)await first.promise;active--;return reply({result:true});});
 const all=f.run("Promise.all([send('up'),send('down'),send('ok')])");await Promise.resolve();first.resolve();
 assert.deepEqual(Array.from(await all),[true,true,true]);assert.equal(max,1);assert.deepEqual(seen,['up','down','ok']);working(f);
});

test('confirmed outage opens recovery, recovery hides it, and revoked pairing fails immediately',async()=>{
 let mode='healthy';const f=await fixture(()=>{if(mode==='offline')throw new TypeError('Offline');if(mode==='revoked')return reply({error:'Pair again'},401);});
 mode='offline';await f.run('connect()');working(f);f.advance(6000);await f.run('connect()');working(f);
 f.advance(6000);await f.run('connect()');assert.equal(f.run('isConnected'),false);assert.equal(f.get('connectionPanel').hidden,false);
 mode='healthy';await f.run('connect()');working(f);
 mode='revoked';await f.run('connect()');assert.equal(f.run('isConnected'),false);assert.equal(f.get('pair').hidden,false);
});

test('an automatic discovery result cannot overwrite or navigate a recovered session',async()=>{
 const waiting=deferred();let phase='healthy';const f=await fixture(url=>{
  if(phase==='search'&&url.startsWith('https://rml-living-room.local'))return waiting.promise;
  if(phase==='search')throw new TypeError('Offline');
 });
 f.run('connectionState(false)');phase='search';const scan=f.run('findActiveLaunchers(true)');await Promise.resolve();await Promise.resolve();
 phase='healthy';await f.run('connect()');working(f);waiting.resolve(reply(info));await scan;
 working(f);assert.equal(f.get('status').textContent,'');
});

test('a failed old heartbeat cannot erase a newer successful control reply',async()=>{
 const waiting=deferred();let wait=false;const f=await fixture(url=>url==='/api/status'&&wait?waiting.promise:url==='/api/control'?reply({result:true}):undefined);
 wait=true;const health=f.run('connect()');await Promise.resolve();assert.equal(await f.run("send('up')"),true);
 waiting.resolve(Promise.reject(new TypeError('Old connection reset')));await health;working(f);assert.equal(f.run('healthFailures'),0);
});

test('forgetting during a request prevents its late success from restoring the old session',async()=>{
 const waiting=deferred();const f=await fixture(url=>url==='/api/control'?waiting.promise:undefined);
 const command=f.run("send('up')");await Promise.resolve();f.run("$('forget').onclick()");waiting.resolve(reply({result:true}));
 assert.equal(await command,false);assert.equal(f.storage.has('realMediaRemoteToken'),false);assert.equal(f.run('isConnected'),false);
});

test('a different identity is rejected before a saved credential is sent',async()=>{
 const f=await fixture(()=>reply({...info,id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'}));
 assert.equal(f.run('isConnected'),false);assert.equal(f.requests.some(x=>x.options.headers?.Authorization),false);
});

test('an uncertain command is never replayed and discards controls queued before that failure',async()=>{
 let controls=0;const f=await fixture(url=>{if(url==='/api/control'){controls++;throw new TypeError('Reply lost');}});
 const results=await f.run("Promise.all([send('play-pause'),send('up'),send('ok')])");
 assert.deepEqual(Array.from(results),[false,false,false]);await f.run('connect()');working(f);assert.equal(controls,1);
});

test('late successful input cannot restore a session whose token was just revoked',async()=>{
 const waiting=deferred();let revoked=false;const f=await fixture(url=>url==='/api/control'?waiting.promise:url==='/api/status'&&revoked?reply({error:'Pair again'},401):undefined);
 const command=f.run("send('up')");await Promise.resolve();revoked=true;await f.run('connect()');
 waiting.resolve(reply({result:true}));assert.equal(await command,false);assert.equal(f.run('isConnected'),false);assert.equal(f.get('pair').hidden,false);
});
