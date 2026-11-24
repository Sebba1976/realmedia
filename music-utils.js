(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RealMediaMusic=factory();})(globalThis,()=>{
 'use strict';

 // Keep manual catalogue choices separate from embedded/online metadata and original files.

 const artist=file=>file.musicArtist||file.artist||file.albumArtist||'Unknown artist';
 const album=file=>file.musicAlbum||file.album||'Unknown album';
 const genres=file=>String(file.musicGenre??file.genre??'Unspecified').split(/[;,]/).map(x=>x.trim()).filter(Boolean);
 const key=value=>String(value).normalize('NFKC').toLocaleLowerCase();
 const trackSort=(a,b)=>(Number(a.discNumber)||1)-(Number(b.discNumber)||1)||(Number(a.musicTrack??a.trackNumber)||9999)-(Number(b.musicTrack??b.trackNumber)||9999)||String(a.manualTitle||a.metadataTitle||a.name).localeCompare(b.manualTitle||b.metadataTitle||b.name,undefined,{numeric:true});
 const matches=(file,query)=>[file.name,file.metadataTitle,file.manualTitle,artist(file),album(file),...genres(file),file.path].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase());
 function groups(files,kind,catalogue={artists:[],albums:[]}){
  const map=new Map();
  const add=(name,by)=>{const id=kind+':'+key((by?by+'\u0000':'')+name);if(!map.has(id))map.set(id,{id,type:'music-'+kind,group:'music',name,artist:by,tracks:[]});return map.get(id);};
  for(const file of files){const names=kind==='artist'?[artist(file)]:kind==='album'?[album(file)]:genres(file);for(const name of names)add(name,kind==='album'?file.musicArtist||file.albumArtist||artist(file):'').tracks.push(file);}
  for(const entry of kind==='artist'?catalogue.artists||[]:kind==='album'?catalogue.albums||[]:[])add(typeof entry==='string'?entry:entry.name,kind==='album'?entry.artist||'Unknown artist':'');
  return [...map.values()].map(group=>({...group,manualArtwork:group.tracks.find(x=>x.manualArtwork||x.embeddedArtwork||x.onlineArtwork)?.manualArtwork||group.tracks.find(x=>x.embeddedArtwork)?.embeddedArtwork||group.tracks.find(x=>x.onlineArtwork)?.onlineArtwork})).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 }
 function shuffled(items,random=Math.random){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
 return {artist,album,genres,key,trackSort,matches,groups,shuffled};
});
