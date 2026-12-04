'use strict';

// Exercise worker lifecycle failures and cache ownership without a real phone or production profile.

const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function worker(keys=[],failInstall=false){
 const handlers={},deleted=[],navigated=[],state={skipped:0,claimed:0};
 const self={location:{origin:'https://launcher.local:9292'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>state.skipped++,clients:{claim:async()=>state.claimed++,matchAll:async()=>[{url:'https://launcher.local:9292/',navigate:async url=>navigated.push(url)}]}};
 const cache={addAll:async()=>{if(failInstall)throw Error('Offline');},match:async()=>({cached:true})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../remote/sw.js'),'utf8'),{self,caches:{keys:async()=>keys,delete:async key=>deleted.push(key),open:async()=>cache},Request:class{constructor(url){this.url=url;}},URL,fetch:async()=>({network:true})});
 return {handlers,deleted,navigated,state,async event(name){let work;handlers[name]({waitUntil:promise=>work=promise});await work;}};
}
test('a complete upgrade reloads clients once and deletes only previous remote caches',async()=>{
 const w=worker(['real-media-remote-old','unrelated-cache']);await w.event('install');assert.equal(w.state.skipped,1);await w.event('activate');assert.deepEqual(w.deleted,['real-media-remote-old']);assert.equal(w.navigated.length,1);assert.equal(w.state.claimed,1);
});
test('first install never reloads and a failed shell download cannot skip to a broken worker',async()=>{
 const first=worker(['unrelated-cache']);await first.event('activate');assert.equal(first.navigated.length,0);assert.equal(first.deleted.length,0);
 const failed=worker([],true);await assert.rejects(failed.event('install'),/Offline/);assert.equal(failed.state.skipped,0);
});
test('API controls, pairing and mirror requests bypass shell caching',async()=>{
 const w=worker();for(const pathname of ['/api/pair','/api/control','/api/screen']){let handled=false;w.handlers.fetch({request:{method:'GET',url:'https://launcher.local:9292'+pathname},respondWith:()=>handled=true});assert.equal(handled,false);}
 let result;w.handlers.fetch({request:{method:'GET',url:'https://launcher.local:9292/remote.js'},respondWith:value=>result=value});assert.equal((await result).cached,true);
});
