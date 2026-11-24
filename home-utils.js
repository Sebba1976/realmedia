/* Shared, dependency-free Home layout functions; usable in browser and node tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.RealMediaHome=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const validSort=s=>['manual','alphabetical','numerical','date-new','date-old'].includes(s)?s:'manual';
 const key=x=>x.type+':'+x.id;
 const homeItems=(items,pins)=>{const found=new Map(items.map(x=>[key(x),x]));return (pins||[]).map(k=>found.get(k)).filter(Boolean)};
 const setPinned=(pins,id,pinned)=>pinned?(pins.includes(id)?[...pins]:[...pins,id]):pins.filter(x=>x!==id);
 const reorder=(pins,source,target)=>{if(source===target||!pins.includes(source)||!pins.includes(target))return [...pins];const next=pins.filter(x=>x!==source);next.splice(next.indexOf(target),0,source);return next};
 const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
 const dateOf=x=>Number(x.type==='file'?x.modified:(x.createdAt||x.modified||0))||0;
 const sortItems=(items,mode)=>{const next=[...items];switch(validSort(mode)){case 'alphabetical':return next.sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));case 'numerical':return next.sort((a,b)=>collator.compare(a.name,b.name));case 'date-new':return next.sort((a,b)=>dateOf(b)-dateOf(a)||collator.compare(a.name,b.name));case 'date-old':return next.sort((a,b)=>dateOf(a)-dateOf(b)||collator.compare(a.name,b.name));default:return next}};
 const orderLibrary=(items,order)=>{const ranks=new Map((order||[]).map((k,i)=>[k,i]));return [...items].sort((a,b)=>{const ar=ranks.get(key(a)),br=ranks.get(key(b));return (ar===undefined?Infinity:ar)-(br===undefined?Infinity:br)||collator.compare(a.name,b.name)})};
 const reorderLibrary=(order,allFiles,source,target)=>{const existing=[...new Set([...(order||[]),...allFiles.map(x=>'file:'+x.id)])];return reorder(existing,source,target)};
 return {validSort,homeItems,setPinned,reorder,sortItems,orderLibrary,reorderLibrary};
});
