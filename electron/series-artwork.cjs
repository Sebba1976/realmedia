'use strict';

// Search supported public catalogues; automatic selection requires a unique exact title/year identity.

const artwork = require('../media-artwork.js');
const referenceName = value => String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const imageURL = value => typeof value==='string' && /^https:\/\/(?:image\.tmdb\.org|(?:static\.)?tvmaze\.com|[a-z0-9.-]+\.tvmaze\.com)\//i.test(value) ? value : null;
const tmdbImage = (value, size='w500') => typeof value==='string' && /^\/[a-z0-9/_-]+\.(?:jpg|png|webp)$/i.test(value) ? `https://image.tmdb.org/t/p/${size}${value}` : null;
function score(title, year, candidate) {
 const a=referenceName(title),names=[candidate.title,...candidate.aliases||[]].map(referenceName);
 const b=names.find(name=>name===a)||names[0];
 const tokens=new Set(a.split(' ')),other=new Set(b.split(' '));
 const overlap=[...tokens].filter(token=>other.has(token)).length;
 let result=a===b?100:Math.round(100*overlap/Math.max(tokens.size,other.size,1));
 if(year&&candidate.year)result+=Number(year)===Number(candidate.year)?15:-Math.min(40,Math.abs(Number(year)-Number(candidate.year))*8);
 return result;
}
function rankCandidates(title, year, candidates) {
 const merged=[];
 for(const candidate of [...candidates].sort((a,b)=>Number(b.source==='TMDB')-Number(a.source==='TMDB'))){
  if(!candidate.poster)continue;
  const duplicate=merged.find(item=>item.source!==candidate.source&&referenceName(item.title)===referenceName(candidate.title)&&item.year&&item.year===candidate.year);
  if(duplicate){duplicate.backdrop ||= candidate.backdrop;duplicate.alternate={source:candidate.source,id:candidate.id};continue}
  merged.push({...candidate,score:score(title,year,candidate)});
 }
 const ranked=merged.filter(item=>item.score>=40).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,12);
 const sameTitle=ranked.filter(item=>[item.title,...item.aliases||[]].some(name=>referenceName(title)===referenceName(name)));
 const sameYear=year?sameTitle.filter(item=>Number(item.year)===Number(year)):[];
 const exact=sameYear.length?sameYear:sameTitle.filter(item=>!year||!item.year||Math.abs(Number(year)-Number(item.year))<=1);
 return {candidates:ranked,best:exact.length===1?exact[0]:null,ambiguous:exact.length>1};
}
function createSeriesArtwork(getJSON) {
 async function search({title,year=null,tmdbKey=''}) {
  if(typeof title!=='string'||!title.trim()||title.length>300)throw Error('Enter a series title between 1 and 300 characters.');
  const query=artwork.lookupTitle(title,'series'),candidates=[],warnings=[];
  if(!query)throw Error('Enter the main series name without episode numbers.');
  const requests=[(async()=>{
   try{const data=await getJSON('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(query));for(const {show} of data){if(!show)continue;candidates.push({source:'TVmaze',id:show.id,title:show.name,year:show.premiered?.slice(0,4)||null,poster:imageURL(show.image?.original||show.image?.medium),backdrop:null,description:String(show.summary||'').replace(/<[^>]*>/g,''),url:show.url||''})}}
   catch{warnings.push('TVmaze is unavailable.');}
  })()];
  if(tmdbKey)requests.push((async()=>{
   try{const url=new URL('https://api.themoviedb.org/3/search/tv');url.searchParams.set('api_key',String(tmdbKey).slice(0,200));url.searchParams.set('query',query);url.searchParams.set('include_adult','false');const data=await getJSON(url);for(const show of data.results||[])candidates.push({source:'TMDB',id:show.id,title:show.name,aliases:[show.original_name].filter(Boolean),year:show.first_air_date?.slice(0,4)||null,poster:tmdbImage(show.poster_path),backdrop:tmdbImage(show.backdrop_path,'w1280'),description:show.overview||'',url:`https://www.themoviedb.org/tv/${show.id}`})}
   catch{warnings.push('TMDB is unavailable or its API key was rejected.');}
  })());
  await Promise.all(requests);
  return {...rankCandidates(query,year,candidates),warnings};
 }
 async function details({source,id,tmdbKey=''}) {
  if(!Number.isSafeInteger(Number(id))||Number(id)<=0)throw Error('Invalid series reference ID.');
  const seasons={};
  if(source==='TVmaze'){
   const results=await Promise.allSettled([getJSON(`https://api.tvmaze.com/shows/${Number(id)}/images`),getJSON(`https://api.tvmaze.com/shows/${Number(id)}/seasons`)]);
   const images=results[0].status==='fulfilled'?results[0].value:[],seasonData=results[1].status==='fulfilled'?results[1].value:[];
   for(const season of seasonData){const poster=imageURL(season.image?.original||season.image?.medium);if(poster)seasons[String(season.number)]=poster}
   const background=images.filter(image=>image.type==='background').sort((a,b)=>Number(b.main)-Number(a.main))[0];
   return {backdrop:imageURL(background?.resolutions?.original?.url||background?.resolutions?.medium?.url),seasons};
  }
  if(source==='TMDB'&&tmdbKey){
   const url=new URL(`https://api.themoviedb.org/3/tv/${Number(id)}`);url.searchParams.set('api_key',String(tmdbKey).slice(0,200));const data=await getJSON(url);
   for(const season of data.seasons||[]){const poster=tmdbImage(season.poster_path);if(poster)seasons[String(season.season_number)]=poster}
   return {backdrop:tmdbImage(data.backdrop_path,'w1280'),seasons};
  }
  return {seasons};
 }
 return {search,details};
}

module.exports={createSeriesArtwork,rankCandidates,score};
