'use strict';

// Keep grouped navigation separate from file records so playlists, playback and existing Home pins still use file IDs.

let seriesLocation={showId:null,seasonId:null},seriesScroll=new Map();
let seriesSettings=Object.create(null),seriesAppearance={enabled:true,opacity:0.12};
const seriesPending=new Map();let seriesReferencesBusy=false;
function visibleSeriesShows(){return RealMediaSeries.shows(files.filter(file=>!isMediaHidden(file)||(includeHiddenSearch&&$('search').value.trim())),seriesSettings)}
function currentSeriesShow(){return visibleSeriesShows().find(show=>show.id===seriesLocation.showId)}
function seriesViewKey(){return (seriesLocation.showId||'all')+'\n'+(seriesLocation.seasonId??'all')}
function navigateSeries(showId=null,seasonId=null){seriesScroll.set(seriesViewKey(),window.scrollY);seriesLocation={showId,seasonId};render();window.scrollTo(0,seriesScroll.get(seriesViewKey())||0)}
function seriesItems(query){
 const shows=visibleSeriesShows();
 if(!seriesLocation.showId)return shows.filter(show=>(show.name+' '+(show.year||'')+' '+show.episodes.map(file=>RealMediaSeries.episodeLabel(file)+' '+file.name).join(' ')).toLowerCase().includes(query));
 const show=shows.find(item=>item.id===seriesLocation.showId);if(!show)return [];
 const seasons=RealMediaSeries.seasons(show,seriesSettings[show.id]);
 if(seriesLocation.seasonId===null)return seasons.filter(season=>!query||(season.name+' '+season.episodes.map(file=>file.name).join(' ')).toLowerCase().includes(query));
 const season=seasons.find(item=>item.id===seriesLocation.seasonId);
 return season?RealMediaSeries.episodes(season).filter(file=>(RealMediaSeries.episodeLabel(file)+' '+file.name+' '+file.path).toLowerCase().includes(query)).map(file=>({...file,type:'file',seriesDisplayTitle:RealMediaSeries.episodeLabel(file)})):[];
}

// Paint only a background layer; opacity never reduces card or text readability.

function renderSeriesNavigation(){
 const controls=$('seriesNavigation'),backdrop=$('seriesBackdrop');
 controls.hidden=tab!=='series';backdrop.hidden=true;backdrop.style.backgroundImage='none';
 document.body.classList.toggle('series-page',tab==='series');
 if(tab!=='series')return;
 const shows=visibleSeriesShows(),show=shows.find(item=>item.id===seriesLocation.showId);
 if(seriesLocation.showId&&!show){seriesLocation={showId:null,seasonId:null};}
 const season=show&&RealMediaSeries.seasons(show,seriesSettings[show.id]).find(item=>item.id===seriesLocation.seasonId);
 $('pageTitle').textContent=season?show.name+' — '+season.name:show?show.name:'Series';
 controls.replaceChildren();
 const button=(label,action)=>{const element=document.createElement('button');element.className='ghost';element.type='button';element.textContent=label;element.onclick=action;controls.appendChild(element)};
 if(show){button('← All series',()=>navigateSeries());if(season)button('← '+show.name,()=>navigateSeries(show.id));button((seriesSettings[show.id]?.candidates?.length?'Choose artwork · ':'Artwork & background · ')+show.name,()=>seriesArtworkEditor(show));}
 button('Series display settings',()=>seriesDisplayEditor());
 if(shows.some(item=>seriesSettings[item.id]?.reference)){
  const credit=document.createElement('small');credit.className='muted series-credit';credit.append('Artwork references: ');
  for(const [index,source] of ['TVmaze','TMDB'].entries()){if(index)credit.append(' · ');const link=document.createElement('a');link.textContent=source;link.href=source==='TVmaze'?'https://www.tvmaze.com':'https://www.themoviedb.org';link.target='_blank';link.rel='noreferrer';credit.appendChild(link)}
  controls.appendChild(credit);
 }
 if(show){
  const prefs=seriesSettings[show.id]||{},settings=RealMediaSeries.background(prefs,seriesAppearance),image=prefs.backdrop||prefs.poster||show.localArtwork;
  if(settings.enabled&&settings.opacity>0&&safeSeriesImage(image)){backdrop.style.backgroundImage=`url(${JSON.stringify(image)})`;backdrop.style.opacity=String(settings.opacity);backdrop.hidden=false;}
 }
 void queueSeriesReferences(shows);
}
function seriesCardSubtitle(item){if(item.type==='series-show'){const choices=seriesSettings[item.id]?.candidates?.length;return [item.year,item.seasonCount+' series',item.episodes.length+' episode'+(item.episodes.length===1?'':'s'),choices?choices+' artwork choices':null].filter(Boolean).join(' · ')}if(item.type==='series-season')return item.episodes.length+' episode'+(item.episodes.length===1?'':'s');return null}
function seriesActions(id,kind,x,y){const show=kind==='series-show'?visibleSeriesShows().find(item=>item.id===id):currentSeriesShow();if(!show)return;showContextMenu([{label:'Open '+(kind==='series-show'?show.name:'series'),action:()=>kind==='series-show'?navigateSeries(show.id):navigateSeries(show.id,id)},{label:'Artwork & background…',action:()=>seriesArtworkEditor(show)},{label:'Find series artwork online…',action:()=>searchSeriesArtwork(show,true)}],x,y)}
function safeSeriesImage(value){return typeof value==='string'&&(/^(?:https?:\/\/)/i.test(value)||/^data:image\/(?:jpeg|png|webp|gif|bmp);base64,/i.test(value))}
async function saveSeriesSettings(id,partial){const next=Object.assign(Object.create(null),seriesSettings);next[id]={...(seriesSettings[id]||{}),...partial};seriesSettings=next;await savePreferences({seriesSettings})}

// Show poster, year, provider and synopsis before the user accepts an uncertain identity.

function chooseArtworkCandidates(candidates,onChoose,title='Choose series artwork'){
 showModal(title,`<div class="artwork-candidates">${candidates.map((candidate,index)=>`<button type="button" class="artwork-candidate ghost" data-reference-index="${index}">${safeSeriesImage(candidate.poster)?`<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${escapeHTML(candidate.poster)}">`:'<span>▣</span>'}<span><strong>${escapeHTML(candidate.title)}</strong><small>${escapeHTML([candidate.year,candidate.source].filter(Boolean).join(' · '))}</small><span>${escapeHTML(String(candidate.description||'').slice(0,360))}</span></span></button>`).join('')}</div><p class="muted">Choose the correct title and release year. TVmaze data: CC BY-SA. TMDB artwork requires your API key.</p>`);
 document.querySelectorAll('[data-reference-index]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await onChoose(candidates[Number(button.dataset.referenceIndex)]);closeAll();render();toast('Artwork selected')}catch(error){button.disabled=false;toast(error.message)}});
}
async function applySeriesReference(show,candidate,manual=false){
 const revision=seriesSettings[show.id]?.referenceUpdatedAt;
 let details={};try{details=await window.nativeMedia?.seriesArtworkDetails?.({source:candidate.source,id:candidate.id,tmdbKey:artworkPrefs.tmdbKey})||{}}catch{}
 if(!details.backdrop&&candidate.alternate){try{const alternate=await window.nativeMedia?.seriesArtworkDetails?.({...candidate.alternate,tmdbKey:artworkPrefs.tmdbKey});details={...alternate,...details,backdrop:details.backdrop||alternate?.backdrop,seasons:{...alternate?.seasons,...details.seasons}}}catch{}}
 if(!manual&&seriesSettings[show.id]?.referenceUpdatedAt!==revision)return;
 await saveSeriesSettings(show.id,{referenceUpdatedAt:Date.now(),poster:candidate.poster,backdrop:details.backdrop||candidate.backdrop||null,seasons:details.seasons||{},reference:{source:candidate.source,id:candidate.id,title:candidate.title,year:candidate.year,url:candidate.url||''},description:candidate.description||'',candidates:[],checkedAt:Date.now(),warnings:[]});
}
async function searchSeriesArtwork(show,interactive=false,title=null,year=undefined){
 const prefs=seriesSettings[show.id]||{};title=title||prefs.searchTitle||show.name;year=year===undefined?(prefs.searchYear??show.year):year;
 if(!window.nativeMedia?.searchSeriesArtwork){if(interactive)toast('Online series artwork requires the desktop edition');return}
 const result=await window.nativeMedia.searchSeriesArtwork({title,year,tmdbKey:artworkPrefs.tmdbKey});
 if(!interactive&&seriesSettings[show.id]?.poster)return;
 if(result.best&&!interactive){await applySeriesReference(show,result.best);return}
 await saveSeriesSettings(show.id,{candidates:result.candidates||[],checkedAt:Date.now(),warnings:result.warnings||[]});
 if(interactive){if(result.candidates?.length)chooseArtworkCandidates(result.candidates,candidate=>applySeriesReference(show,candidate,true));else toast(result.warnings?.join(' ')||'No plausible series artwork was found. Refine the title or year.');}
}
async function queueSeriesReferences(shows){
 if(!artworkPrefs.online||!window.nativeMedia?.searchSeriesArtwork)return;
 for(const show of shows){const prefs=seriesSettings[show.id]||{};if(!prefs.poster&&!prefs.candidates?.length&&(!prefs.checkedAt||Date.now()-prefs.checkedAt>604800000))seriesPending.set(show.id,show)}
 if(seriesReferencesBusy)return;seriesReferencesBusy=true;
 try{while(seriesPending.size){if(!artworkPrefs.online){seriesPending.clear();break}const [id,show]=seriesPending.entries().next().value;seriesPending.delete(id);if(seriesSettings[id]?.poster||seriesSettings[id]?.candidates?.length||Date.now()-(seriesSettings[id]?.checkedAt||0)<604800000)continue;try{await searchSeriesArtwork(show)}catch{await saveSeriesSettings(id,{checkedAt:Date.now(),warnings:['Artwork lookup failed. Use Find series artwork to retry.']})}if(tab==='series')render();await new Promise(resolve=>setTimeout(resolve,200))}}finally{seriesReferencesBusy=false}
}

// Main show icons and backgrounds are separate choices; changing one never overwrites the other.

function seriesArtworkEditor(show){
 const prefs=seriesSettings[show.id]||{},background=RealMediaSeries.background(prefs,seriesAppearance);
 showModal(show.name+' — artwork & background',`<form class="form" id="seriesArtworkForm"><label>Custom main series icon<input name="icon" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><label class="toggle"><input name="clearIcon" type="checkbox"> Remove custom icon and use the matched poster</label><label>Search title<input name="query" maxlength="300" required value="${escapeHTML(prefs.searchTitle||show.name)}"></label><label>First release year (optional)<input name="year" type="number" min="1800" max="2200" value="${Number(prefs.searchYear||show.year)||''}"></label><button id="seriesSearchArtwork" type="button" class="ghost">Find artwork in online databases</button>${prefs.candidates?.length?`<button id="seriesChooseArtwork" type="button" class="ghost">Choose from ${prefs.candidates.length} possible matches</button>`:''}<p class="muted">${escapeHTML(prefs.reference?[prefs.reference.title,prefs.reference.year,prefs.reference.source].filter(Boolean).join(' · '):'No show poster selected yet. An episode preview is used as a placeholder.')}</p><label class="toggle"><input name="backgroundEnabled" type="checkbox" ${background.enabled?'checked':''}> Show this series image as the screen background</label><label>Background opacity <output id="seriesOpacityValue">${Math.round(background.opacity*100)}%</output><input name="opacity" type="range" min="0" max="100" step="1" value="${Math.round(background.opacity*100)}"></label><label class="toggle"><input name="inherit" type="checkbox" ${!Object.hasOwn(prefs,'backgroundEnabled')&&!Object.hasOwn(prefs,'backgroundOpacity')?'checked':''}> Use global background settings</label><p class="muted">The background uses a show backdrop when available, otherwise the matched poster or an episode frame. Custom icons are fitted without cropping.</p><button type="submit" class="primary">Save artwork settings</button></form>`);
 const form=$('seriesArtworkForm');form.elements.opacity.oninput=()=>{$('seriesOpacityValue').textContent=form.elements.opacity.value+'%';form.elements.inherit.checked=false};form.elements.backgroundEnabled.onchange=()=>{form.elements.inherit.checked=false};
 $('seriesSearchArtwork').onclick=async()=>{const title=form.elements.query.value.trim(),year=Number(form.elements.year.value)||null;try{await saveArtworkForm();await searchSeriesArtwork(show,true,title,year)}catch(error){toast(error.message)}};
 if($('seriesChooseArtwork'))$('seriesChooseArtwork').onclick=async()=>{try{await saveArtworkForm();chooseArtworkCandidates(seriesSettings[show.id].candidates,candidate=>applySeriesReference(show,candidate,true))}catch(error){toast(error.message)}};
 async function saveArtworkForm(){const custom=await imageFromFile(form.elements.icon.files[0]);const next={...seriesSettings[show.id],searchTitle:form.elements.query.value.trim(),searchYear:Number(form.elements.year.value)||null};if(custom)next.customIcon=custom;else if(form.elements.clearIcon.checked)delete next.customIcon;if(form.elements.inherit.checked){delete next.backgroundEnabled;delete next.backgroundOpacity}else{next.backgroundEnabled=form.elements.backgroundEnabled.checked;next.backgroundOpacity=Number(form.elements.opacity.value)/100}seriesSettings=Object.assign(Object.create(null),seriesSettings,{[show.id]:next});await savePreferences({seriesSettings})}
 form.onsubmit=async event=>{event.preventDefault();try{await saveArtworkForm();closeAll();render();toast('Series artwork settings saved')}catch(error){toast(error.message)}};
}
function seriesDisplayEditor(){showModal('Series display settings',`<form class="form" id="seriesDisplayForm"><label class="toggle"><input name="enabled" type="checkbox" ${seriesAppearance.enabled?'checked':''}> Show series backgrounds</label><label>Default background opacity <output id="seriesGlobalOpacity">${Math.round(seriesAppearance.opacity*100)}%</output><input name="opacity" type="range" min="0" max="100" value="${Math.round(seriesAppearance.opacity*100)}"></label><p class="muted">Applies when browsing a show's seasons or episodes. Individual series can override these defaults.</p><button class="primary" type="submit">Save</button></form>`);const form=$('seriesDisplayForm');form.elements.opacity.oninput=()=>{$('seriesGlobalOpacity').textContent=form.elements.opacity.value+'%'};form.onsubmit=async event=>{event.preventDefault();seriesAppearance={enabled:form.elements.enabled.checked,opacity:Number(form.elements.opacity.value)/100};await savePreferences({seriesAppearance});closeAll();render()}}
function seriesGroupingEditor(item){const info=RealMediaSeries.episodeInfo(item);showModal('Edit series grouping',`<form class="form" id="seriesGroupingForm"><label class="toggle"><input name="grouped" type="checkbox" ${item.seriesExcluded?'':'checked'}> Group this file as a series episode (uncheck to keep it in Movies)</label><label>Main series name<input name="title" required maxlength="200" value="${escapeHTML(info.title)}"></label><label>Show release year (optional)<input name="year" type="number" min="1800" max="2200" value="${info.year||''}"></label><label>Series / season number (0 = specials, blank = Other episodes)<input name="season" type="number" min="0" max="9999" value="${info.season??''}"></label><label>Episode number (optional)<input name="episode" type="number" min="0" max="9999" value="${info.episode??''}"></label><p class="muted">Only this library record changes. The original file and filename remain untouched.</p><button type="submit" class="primary">Save grouping</button></form>`);$('seriesGroupingForm').onsubmit=async event=>{event.preventDefault();const form=event.target,fresh=await req(tx('files').get(item.id));if(!fresh)return;await put('files',{...fresh,group:form.elements.grouped.checked?'series':'movies',seriesExcluded:!form.elements.grouped.checked,seriesTitle:form.elements.title.value.trim(),seriesYear:Number(form.elements.year.value)||null,seriesSeason:form.elements.season.value===''?null:Number(form.elements.season.value),seriesEpisode:form.elements.episode.value===''?null:Number(form.elements.episode.value)});closeAll();await reload()}}
