'use strict';

// Exercise current-file subtitle selection without opening real accounts, files or desktop players.

const test=require('node:test'),assert=require('node:assert/strict');
const {createSubtitleControls}=require('../electron/subtitle-controls.cjs'),{validateAction}=require('../electron/remote-server.cjs');
test('subtitle snapshots expose safe labels, selected track and an opaque current-video token',async()=>{
 const current={name:'Test video',filename:'C:\\private\\video.mkv'},state={current,playing:true,subtitleTrack:3,tracks:[{id:1,type:'audio'},{id:3,type:'sub',lang:'eng'},{id:4,type:'sub',title:'French'},{id:-1,type:'sub'}]},selected=[];
 const controller=createSubtitleControls({getState:()=>state,select:async track=>selected.push(track)}),model=controller.snapshot();assert.equal(model.selected,3);assert.deepEqual(model.tracks.map(track=>track.id),[3,4]);assert.equal(JSON.stringify(model).includes('private'),false);assert.equal(controller.snapshot().media,model.media);
 await controller.choose(validateAction({action:'subtitle',media:model.media,track:4}));await controller.choose({media:model.media,track:'no'});assert.deepEqual(selected,[4,'no']);
 await assert.rejects(controller.choose({media:model.media,track:1}),/no longer available/);
 state.current={...current};await assert.rejects(controller.choose({media:model.media,track:3}),/video changed/);assert.notEqual(controller.snapshot().media,model.media);
 state.current=null;assert.equal(controller.snapshot().available,false);await assert.rejects(controller.choose({media:model.media,track:'no'}),/video changed/);
});
test('loading, audio-only and unsupported players do not advertise local subtitle controls',()=>{
 for(const state of [null,{current:{audio:true},playing:true},{current:{},playing:false}])assert.equal(createSubtitleControls({getState:()=>state,select:()=>assert.fail()}).snapshot().available,false);
});
test('remote subtitle commands reject malformed tokens and non-integer or arbitrary track commands',()=>{
 const media='11111111-2222-3333-4444-555555555555';for(const track of [0,-1,1.5,'3','auto','../../x',NaN])assert.throws(()=>validateAction({action:'subtitle',media,track}),/subtitle track/);
 assert.throws(()=>validateAction({action:'subtitle',media:'file.mkv',track:'no'}),/subtitle video/);assert.deepEqual(validateAction({action:'subtitle',media,track:3,command:'exec'}),{action:'subtitle',media,track:3});
});
