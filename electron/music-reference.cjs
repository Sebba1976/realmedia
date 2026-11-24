'use strict';

// Serialise MusicBrainz searches to respect its public-service rate limit.
// Return possible recordings for human choice; never replace manual or embedded tags silently.

const normal=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function createMusicReference(getJSON){let queue=Promise.resolve(),last=0;const cache=new Map();return query=>{
 const title=String(query.title||'').trim().slice(0,200),artist=String(query.artist||'').trim().slice(0,200);if(title.length<2)return Promise.reject(Error('Enter a song title'));
 const key=normal(title)+'|'+normal(artist);if(cache.has(key))return cache.get(key);
 const task=queue.then(async()=>{const wait=Math.max(0,1100-(Date.now()-last));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));last=Date.now();const clean=value=>value.replace(/["\\:()]/g,' ');const search=`recording:"${clean(title)}"${artist?` AND artist:"${clean(artist)}"`:''}`;const url=new URL('https://musicbrainz.org/ws/2/recording/');url.searchParams.set('query',search);url.searchParams.set('fmt','json');url.searchParams.set('limit','12');const data=await getJSON(url,{'User-Agent':'RealMediaLauncher/0.14 (local media library)'});return (data.recordings||[]).filter(item=>/^[a-f0-9-]{36}$/i.test(item.id)).map(item=>{const credits=(item['artist-credit']||[]).map(credit=>credit.name||credit.artist?.name||'').filter(Boolean).join(' / '),release=(item.releases||[])[0];return {id:item.id,title:item.title,artist:credits,album:release?.title||'',year:release?.date?.slice(0,4)||'',score:Number(item.score)||0,exact:normal(title)===normal(item.title)&&(!artist||normal(artist)===normal(credits)),genre:(item.tags||[]).sort((a,b)=>(b.count||0)-(a.count||0)).slice(0,3).map(tag=>tag.name).join(', '),source:'MusicBrainz'};}).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score);});
 queue=task.catch(()=>{});cache.set(key,task);task.catch(()=>cache.delete(key));if(cache.size>200)cache.delete(cache.keys().next().value);return task;
 };}
module.exports={createMusicReference};
