'use strict';

// Prune only after a complete traversal. Missing/unreadable roots never reach this transaction.
// References are cleaned atomically while original files, folders and unrelated preferences remain intact.

async function reconcileFolderIndex(folderId,paths,{removeFolder=false}={}){
 const present=new Set(paths.map(value=>folderId+':'+value));
 const removed=(await getAll('files')).filter(file=>file.folderId===folderId&&!present.has(file.id)).map(file=>file.id);
 if(!removed.length&&!removeFolder)return 0;
 const missing=new Set(removed),keep=value=>!missing.has(value)&&!(String(value).startsWith('file:')&&missing.has(String(value).slice(5)));
 let prefs;
 await new Promise((resolve,reject)=>{
  const transaction=db.transaction(removeFolder?['folders','files','playlists','prefs']:['files','playlists','prefs'],'readwrite');
  transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error||Error('Index cleanup aborted'));
  for(const id of removed)transaction.objectStore('files').delete(id);
  if(removeFolder)transaction.objectStore('folders').delete(folderId);
  const lists=transaction.objectStore('playlists'),request=lists.getAll();request.onsuccess=()=>{for(const list of request.result){const items=(list.items||[]).filter(id=>!missing.has(id));if(items.length!==(list.items||[]).length)lists.put({...list,items});}};
  const settings=transaction.objectStore('prefs'),get=settings.get('settings');get.onsuccess=()=>{prefs={...(get.result||{}),id:'settings'};for(const key of ['homePins','libraryOrder','hiddenFileIds'])if(Array.isArray(prefs[key]))prefs[key]=prefs[key].filter(keep);if(Array.isArray(prefs.photoAlbums))prefs.photoAlbums=prefs.photoAlbums.map(album=>({...album,items:(album.items||[]).filter(id=>!missing.has(id))}));settings.put(prefs);};
 });
 if(Array.isArray(prefs?.photoAlbums)&&typeof photoAlbums!=='undefined')photoAlbums=prefs.photoAlbums;homePins=(prefs?.homePins||homePins).filter(keep);libraryOrder=(prefs?.libraryOrder||libraryOrder).filter(keep);hiddenFileIds=(prefs?.hiddenFileIds||hiddenFileIds).filter(keep);
 return removed.length;
}
