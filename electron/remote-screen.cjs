'use strict';

// Capture only the controlled surface on demand. Frames stay in memory and share a bounded refresh rate.

const crypto=require('node:crypto');
function createRemoteScreen({getTarget,now=Date.now}){
 let cached,pending;const frames=new Map();
 async function frame(){
  if(pending)return pending;
  if(cached&&now()-cached.at<500)return cached;
  pending=(async()=>{const target=await getTarget();if(!target)throw Error('No controlled screen is available');if(cached&&cached.key===target.key&&now()-cached.at<500)return cached;
   const image=await target.capture();if(!image||image.isEmpty())throw Error('This app does not provide a screen preview');const size=image.getSize(),preview=size.width>1280?image.resize({width:1280}):image;
   const result={id:crypto.randomUUID(),key:target.key,at:now(),image:preview.toJPEG(65)};for(const [id,item]of frames)if(now()-item.at>5000)frames.delete(id);while(frames.size>=12)frames.delete(frames.keys().next().value);frames.set(result.id,result);cached=result;return result;
  })();try{return await pending;}finally{pending=null;}
 }

 // Reject taps after an app change or expiry instead of applying old coordinates to another app.

 async function input(action){const previous=frames.get(action.frame);if(!previous||now()-previous.at>5000)throw Error('Preview expired. Wait for a fresh screen.');const target=await getTarget();if(!target||target.key!==previous.key)throw Error('Screen changed. Wait for a fresh screen.');return target.input(action);}
 return {frame,input,clear(){cached=null;frames.clear();}};
}
module.exports={createRemoteScreen};
