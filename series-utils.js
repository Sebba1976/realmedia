'use strict';

// Derive a non-destructive show, season and episode hierarchy from names and folder hints.

const RealMediaSeries = (() => {
 const clean = value => String(value || '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').trim();
 const key = value => clean(value).normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
 const natural = (a, b) => String(a).localeCompare(String(b), undefined, {numeric:true, sensitivity:'base'});
 const number = value => value !== '' && value !== null && value !== undefined && Number.isInteger(Number(value)) && Number(value)>=0 && Number(value)<=9999 ? Number(value) : null;
 function episodeInfo(file) {
  const parts=String(file.path||file.name||'').replace(/\\/g,'/').split('/').filter(Boolean);
  const name=String(file.name||parts.at(-1)||'').replace(/\.[a-z0-9]{1,8}$/i,'');
  const normalizedName=clean(name);
  const episode=normalizedName.match(/\bS(\d{1,3})[ ._-]*E(\d{1,4})(?=\D|$)/i)||normalizedName.match(/\b(\d{1,3})x(\d{1,4})(?=\D|$)/i);
  const namedSeason=normalizedName.match(/\b(?:season|series)[ -]*(\d{1,3})\b/i);
  const namedEpisode=clean(name).match(/\b(?:episode|ep|e)[ -]*(\d{1,4})\b/i);
  const seasonFolders=parts.slice(0,-1).map((part,index)=>({part:clean(part),index}));
  const seasonFolder=seasonFolders.findLast(entry=>/\b(?:season|series|s)[ -]*\d{1,3}\b/i.test(entry.part)||/^specials$/i.test(entry.part));
  const seasonMatch=seasonFolder?.part.match(/\b(?:season|series|s)[ -]*(\d{1,3})\b/i);
  let season=episode?Number(episode[1]):namedSeason?Number(namedSeason[1]):seasonMatch?Number(seasonMatch[1]):seasonFolder&&/^specials$/i.test(seasonFolder.part)?0:null;
  let ep=episode?Number(episode[2]):namedEpisode?Number(namedEpisode[1]):null;
  let title=episode?clean(normalizedName.slice(0,episode.index)):namedSeason?clean(normalizedName.slice(0,namedSeason.index)):'';
  if(!title&&seasonFolder){
   const prefix=clean(seasonFolder.part.slice(0,seasonMatch?.index||0));
   title=prefix||clean(parts[seasonFolder.index-1]);
  }
  if(!title){const parents=parts.slice(0,-1).filter(part=>! /^(?:series|shows|tv|television|media|videos|specials)$/i.test(clean(part))&&! /^(?:season|series|s)[ -]*\d+$/i.test(clean(part)));title=clean(parents.at(-1))||clean(name)}
  const yearMatch=title.match(/(?:^|\s|\()((?:19|20)\d{2})(?:\)|$)/);
  let year=yearMatch&&yearMatch.index>0?Number(yearMatch[1]):null;
  title=clean(title.replace(/\s*\((?:19|20)\d{2}\)\s*$/,'').replace(/\s+(?:19|20)\d{2}\s*$/,''));
  if(file.seriesTitle)title=clean(file.seriesTitle);
  if(Object.hasOwn(file,'seriesSeason'))season=number(file.seriesSeason);
  if(Object.hasOwn(file,'seriesEpisode'))ep=number(file.seriesEpisode);
  if(Object.hasOwn(file,'seriesYear'))year=number(file.seriesYear);
  return {title:title||'Unidentified series',year,season,episode:ep,identified:!!(episode||namedSeason||seasonFolder||file.seriesTitle),showId:key(title||'Unidentified series')+(year?'|'+year:'')};
 }
 function shows(files, settings={}) {
  const groups=new Map();
  for(const file of files){
   if(file.seriesExcluded)continue;
   const info=episodeInfo(file);
   if(file.group!=='series'&&!(['movies','series'].includes(file.group)&&info.identified))continue;
   if(!groups.has(info.showId))groups.set(info.showId,{id:info.showId,type:'series-show',name:info.title,year:info.year,episodes:[]});
   groups.get(info.showId).episodes.push({...file,seriesInfo:info});
  }
  return [...groups.values()].map(show=>{
   const prefs=settings[show.id]||{};
   const fallback=show.episodes.find(file=>file.embeddedArtwork||file.onlineArtwork||file.localArtwork||file.manualArtwork);
   return {...show,name:prefs.reference?.title||show.name,year:prefs.reference?.year||show.year,manualArtwork:prefs.customIcon||null,onlineArtwork:prefs.poster||null,localArtwork:fallback?.embeddedArtwork||fallback?.onlineArtwork||fallback?.localArtwork||fallback?.manualArtwork||null,seasonCount:new Set(show.episodes.map(file=>file.seriesInfo.season)).size};
  }).sort((a,b)=>natural(a.name,b.name)||(a.year||0)-(b.year||0));
 }
 function seasons(show, settings={}) {
  const groups=new Map();
  for(const file of show.episodes){const season=file.seriesInfo.season;const id=season===null?'unknown':String(season);if(!groups.has(id))groups.set(id,{id,type:'series-season',season,name:season===null?'Other episodes':season===0?'Specials':'Series '+season,episodes:[],onlineArtwork:settings.seasons?.[id]||show.onlineArtwork,localArtwork:show.localArtwork});groups.get(id).episodes.push(file)}
  return [...groups.values()].sort((a,b)=>(a.season??Infinity)-(b.season??Infinity));
 }
 function episodes(season) {return [...season.episodes].sort((a,b)=>(a.seriesInfo.episode??Infinity)-(b.seriesInfo.episode??Infinity)||natural(a.name,b.name)||natural(a.path,b.path));}
 function episodeLabel(file) {
  const info=file.seriesInfo||episodeInfo(file);
  let title=file.manualTitle||file.metadataTitle||clean(String(file.name||'').replace(/\.[a-z0-9]{1,8}$/i,''))
   .replace(/^.*?\b(?:s\d{1,3}\s*e\d{1,4}(?:e\d+)?|\d{1,3}x\d{1,4}|episode\s*\d{1,4})\b[ -]*/i,'')
   .replace(/\b(?:1080p|2160p|720p|480p|bluray|webrip|web[- ]?dl|hdtv|x26[45]|h26[45]|hevc)\b.*$/i,'').trim();
  if(info.episode===null)return title||file.name;
  return 'Episode '+info.episode+(title?' — '+title:'');
 }
 function background(value={}, defaults={enabled:true,opacity:0.12}) {return {enabled:typeof value.backgroundEnabled==='boolean'?value.backgroundEnabled:defaults.enabled,opacity:Number.isFinite(Number(value.backgroundOpacity))?Math.max(0,Math.min(1,Number(value.backgroundOpacity))):defaults.opacity};}
 return {episodeInfo,shows,seasons,episodes,episodeLabel,natural,background};
})();

if(typeof module!=='undefined')module.exports=RealMediaSeries;
if(typeof window!=='undefined')window.RealMediaSeries=RealMediaSeries;
