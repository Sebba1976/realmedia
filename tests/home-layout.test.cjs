'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const home=require('../home-utils.js');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const pkg=require('../package.json');
test('indexed media cannot appear on Home without a deliberate pin',()=>{
 const items=[{id:'website',type:'shortcut',name:'Streamer'},{id:'movie',type:'file',name:'Movie 1'},{id:'playlist',type:'playlist',name:'Best films'}];
 assert.deepEqual(home.homeItems(items,['shortcut:website']).map(x=>x.name),['Streamer']);
 assert.deepEqual(home.homeItems(items,['shortcut:website','file:movie','playlist:playlist']).map(x=>x.name),['Streamer','Movie 1','Best films']);
 assert.match(app,/const all=\[\.\.\.enriched,\.\.\.files\.map/);
 assert.doesNotMatch(app,/files\.slice\(\)\.sort\(\(a,b\)=>b\.modified-a\.modified\)\.slice\(0,16\)/);
});
test('pin and remove maintain stable order and prevent duplicate tiles',()=>{
 let p=['shortcut:a','playlist:b'];p=home.setPinned(p,'file:c',true);p=home.setPinned(p,'file:c',true);assert.deepEqual(p,['shortcut:a','playlist:b','file:c']);p=home.setPinned(p,'playlist:b',false);assert.deepEqual(p,['shortcut:a','file:c']);
});
test('reordering inserts before target without dropping other pinned items',()=>{
 const src=['shortcut:a','file:b','playlist:c','shortcut:d'];assert.deepEqual(home.reorder(src,'shortcut:d','file:b'),['shortcut:a','shortcut:d','file:b','playlist:c']);assert.deepEqual(src,['shortcut:a','file:b','playlist:c','shortcut:d']);assert.deepEqual(home.reorder(src,'missing','file:b'),src);
});
test('alphabetical, natural numerical, and date orders work',()=>{
 const items=[{name:'Film 10',type:'file',modified:200},{name:'Film 2',type:'file',modified:100},{name:'Film 1',type:'file',modified:300}];
 assert.deepEqual(home.sortItems(items,'numerical').map(x=>x.name),['Film 1','Film 2','Film 10']);
 assert.deepEqual(home.sortItems(items,'date-new').map(x=>x.modified),[300,200,100]);
 assert.deepEqual(home.sortItems(items,'date-old').map(x=>x.modified),[100,200,300]);
 assert.deepEqual(home.sortItems(items,'alphabetical').map(x=>x.name),['Film 1','Film 10','Film 2']);
 assert.equal(home.validSort('bad'),'manual');
});
test('Home pins and selected ordering are stored and exported',()=>{
 assert.match(app,/savePreferences\(\{homePins,libraryOrder,sortMode\}\)/);
 assert.match(app,/prefs:\{autoScan,appearance,artworkPrefs:/);
 assert.match(app,/Array\.isArray\(data\.prefs\?\.homePins\)/);
 assert.match(html,/id="sortMode"/);
 assert.match(app,/if\(e.pointerType!==.mouse.\)/);
 assert.match(pkg.version,/^\d+\.\d+\.[0-9]$/);
 assert.ok(pkg.build.files.includes('home-utils.js'));
});
