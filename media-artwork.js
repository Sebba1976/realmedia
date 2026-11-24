'use strict';
// Pure metadata matching and fallback helpers; no filesystem or network access.
const MEDIA_ICON_DEFAULTS={mp3:'♫',flac:'♫',wav:'♫',m4a:'♫',aac:'♫',ogg:'♫',opus:'♫',wma:'♫',aiff:'♫',mp4:'▶',mkv:'▶',mov:'▶',avi:'▶',webm:'▶',m4v:'▶',wmv:'▶',mpeg:'▶',mpg:'▶',ts:'▶'};
const safeExtension=name=>(String(name||'').split('.').pop()||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,12);
function guessTitle(name){return String(name||'').replace(/\.[^.]+$/,'').replace(/[._]+/g,' ').replace(/\b(1080p|2160p|720p|bluray|brrip|webrip|web-dl|x264|x265|h264|h265|hevc|aac|dvdrip)\b/gi,' ').replace(/\s+/g,' ').trim()}

// Remove episode and release suffixes before searching, keeping the year as a separate match constraint.

function lookupTitle(title, group){
 let query=String(title||'').replace(/\[[^\]]*\]/g,' ').replace(/[._]/g,' ');
 if(group==='series')query=query.split(/\b(?:s\d{1,2}\s*e\d{1,3}|\d{1,2}x\d{1,3}|season\s*\d+)\b/i)[0];
 query=query.replace(/\s+[([]?(?:19|20)\d{2}\b.*$/,'').replace(/\b(?:2160p|1080p|720p|480p|bluray|brrip|webrip|web[- ]?dl|hdtv|x26[45]|h26[45]|hevc|remux)\b.*$/i,'');
 return query.replace(/[()]/g,' ').replace(/\s+/g,' ').replace(/[ -]+$/,'').trim();
}
function normalizedTitle(s){return String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\b(the|a|an)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function yearFromText(s){const found=[...String(s||'').matchAll(/(?<!\d)(?:19|20)\d{2}(?!\d)/g)];const last=found.at(-1);return last&&(last.index>0||found.length>1)?Number(last[0]):null}
function confidentMatch(query,match,queryYear,resultYear){const a=normalizedTitle(query).replace(/\b(?:19|20)\d{2}\b/g,'').trim(),b=normalizedTitle(match).replace(/\b(?:19|20)\d{2}\b/g,'').trim();if(!a||!b||a.length<3||a!==b)return false;if(queryYear&&resultYear&&Math.abs(Number(queryYear)-Number(resultYear))>1)return false;return true}
function fallbackFor(item,custom={}){const ext=safeExtension(item.name||item.path);return custom[ext]||MEDIA_ICON_DEFAULTS[ext]|| (item.group==='music'?'♫':item.group==='series'?'▣':'▶')}
if(typeof module!=='undefined')module.exports={MEDIA_ICON_DEFAULTS,safeExtension,guessTitle,lookupTitle,normalizedTitle,yearFromText,confidentMatch,fallbackFor};
if(typeof window!=='undefined')window.RealMediaArtwork={MEDIA_ICON_DEFAULTS,safeExtension,guessTitle,lookupTitle,normalizedTitle,yearFromText,confidentMatch,fallbackFor};
