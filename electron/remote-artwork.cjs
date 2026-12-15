'use strict';

// Remote tiles receive image bytes, never source URLs that might contain local paths or private query keys.

async function remoteArtwork(model,fetchImage){
 await Promise.all((model.items||[]).map(async item=>{
  if(!item.image||item.image.startsWith('data:image/'))return;
  const source=item.image;item.image=null;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
  try{
   const url=new URL(source);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return;
   const response=await fetchImage(url.href,{credentials:'omit',signal:controller.signal}),type=(response.headers.get('content-type')||'').split(';')[0].toLowerCase();
   if(!response.ok||!/^image\/(png|jpeg|webp|gif|avif)$/.test(type)||Number(response.headers.get('content-length'))>2*1024*1024)return;
   const reader=response.body.getReader(),chunks=[];let size=0;
   while(true){const value=await reader.read();if(value.done)break;size+=value.value.length;if(size>2*1024*1024){await reader.cancel();return;}chunks.push(Buffer.from(value.value));}
   item.image='data:'+type+';base64,'+Buffer.concat(chunks).toString('base64');
  }catch{/* Keep the existing glyph if the thumbnail is unavailable. */}finally{clearTimeout(timer);controller.abort();}
 }));return model;
}
module.exports={remoteArtwork};
