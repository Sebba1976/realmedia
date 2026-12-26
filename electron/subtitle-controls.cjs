'use strict';

// Subtitle choices belong to one loaded local video. A stale phone list cannot change the next file.

const {randomUUID}=require('node:crypto');
function createSubtitleControls({getState,select}){
 let current,media;
 function snapshot(){
  const state=getState(),file=state?.current;
  if(!file||file.audio||!state.playing){current=null;media=null;return {available:false,tracks:[],selected:'no',message:'Play a video in the launcher to select subtitles. Streaming apps use their own subtitle controls.'};}
  if(current!==file){current=file;media=randomUUID();}
  const tracks=(state.tracks||[]).filter(track=>track.type==='sub'&&Number.isSafeInteger(track.id)&&track.id>0).slice(0,200).map(track=>({id:track.id,label:String(track.title||track.lang||'Subtitle '+track.id).slice(0,300),language:String(track.lang||'').slice(0,40)}));
  return {available:true,media,name:String(file.name||'Current video').slice(0,300),tracks,selected:tracks.some(track=>track.id===state.subtitleTrack)?state.subtitleTrack:'no'};
 }
 return {snapshot,async choose(action){const model=snapshot();if(!model.available||action.media!==model.media)throw Error('The video changed. Open Subtitles again to refresh the list.');if(action.track!=='no'&&!model.tracks.some(track=>track.id===action.track))throw Error('That subtitle track is no longer available. Open Subtitles again.');await select(action.track);return true;}};
}
module.exports={createSubtitleControls};
