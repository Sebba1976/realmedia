'use strict';

// Check grouping, playback safety settings and recording matching without relying on an audio device.

const test=require('node:test'),assert=require('node:assert/strict');
const music=require('../music-utils.js');
const {playerOptions,subtitleProperties}=require('../electron/native-player.cjs');
const {createMusicReference}=require('../electron/music-reference.cjs');
test('music groups artists, separates same-name albums, searches genres and preserves catalogue entries',()=>{
 const tracks=[{id:'a',name:'Track 10.flac',artist:'A',album:'Hits',genre:'Rock; Jazz',trackNumber:10},{id:'b',name:'Track 2.flac',artist:'A',album:'Hits',genre:'Rock',trackNumber:2},{id:'c',name:'Other.flac',artist:'B',album:'Hits',genre:'Classical'}];
 assert.deepEqual(music.groups(tracks,'artist',{artists:['Empty'],albums:[]}).map(group=>group.name),['A','B','Empty']);assert.equal(music.groups(tracks,'album').length,2);assert.equal(music.groups(tracks,'genre').length,3);assert.equal(music.matches(tracks[0],'jazz'),true);assert.equal([...tracks].sort(music.trackSort)[0].id,'b');assert.equal(music.artist({...tracks[0],musicArtist:'Manual'}),'Manual');assert.equal(music.album({...tracks[0],musicAlbum:'Manual album'}),'Manual album');assert.equal(music.shuffled(tracks,()=>0).length,3);assert.equal(tracks[0].id,'a');
});
test('player cache and channel settings are bounded, with passthrough opt-in',()=>{assert.deepEqual(playerOptions({buffer:9999,channels:'anything'}),{buffer:300,channels:'auto-safe',passthrough:false,subtitlesOff:false,subtitleAppearance:false,subtitleColor:'#ffffff',subtitleSize:100});assert.equal(playerOptions({buffer:-1}).buffer,0);assert.equal(playerOptions({passthrough:'yes'}).passthrough,false);assert.equal(playerOptions({channels:'5.1,stereo'}).channels,'5.1,stereo');});
test('subtitle default is opt-in and accepts only a boolean',()=>{assert.equal(playerOptions().subtitlesOff,false);assert.equal(playerOptions({subtitlesOff:true}).subtitlesOff,true);assert.equal(playerOptions({subtitlesOff:'true'}).subtitlesOff,false);});

// Imported preferences cannot inject mpv styles or silently enable appearance overrides.

test('subtitle appearance validates colours, bounds size and preserves default styling',()=>{assert.equal(playerOptions({subtitleAppearance:'true'}).subtitleAppearance,false);assert.equal(playerOptions({subtitleColor:'red,FontName=other'}).subtitleColor,'#ffffff');assert.equal(playerOptions({subtitleColor:'#ABCDEF'}).subtitleColor,'#abcdef');assert.equal(playerOptions({subtitleSize:Infinity}).subtitleSize,100);assert.equal(playerOptions({subtitleSize:900}).subtitleSize,200);assert.equal(playerOptions({subtitleSize:-20}).subtitleSize,50);assert.deepEqual(subtitleProperties(playerOptions()),{'sub-color':'#ffffff','sub-scale':1,'sub-ass-style-overrides':[]});});
test('subtitle appearance overrides only colour and relative text size',()=>{assert.deepEqual(subtitleProperties(playerOptions({subtitleAppearance:true,subtitleColor:'#123456',subtitleSize:150})),{'sub-color':'#123456','sub-scale':1.5,'sub-ass-style-overrides':['PrimaryColour=&H00563412']});});

test('MusicBrainz recording choices retain ambiguity and coalesce repeated searches',async()=>{let calls=0;const search=createMusicReference(async()=>{calls++;return {recordings:[{id:'11111111-1111-1111-1111-111111111111',title:'A Song','artist-credit':[{name:'Artist'}],score:100,releases:[{title:'Album',date:'2001-01-01'}]},{id:'22222222-2222-2222-2222-222222222222',title:'A Song','artist-credit':[{name:'Artist'}],score:95,releases:[{title:'Live'}]}]};});const [a,b]=await Promise.all([search({title:'A Song',artist:'Artist'}),search({title:'A Song',artist:'Artist'})]);assert.equal(a.length,2);assert.equal(a[0].exact,true);assert.equal(a[0].year,'2001');assert.equal(b.length,2);assert.equal(calls,1);});
