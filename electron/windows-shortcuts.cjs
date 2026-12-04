'use strict';

// Repair this executable's existing links in place; never delete links, create pins or alter other apps.

const path=require('node:path');
async function repairWindowsShortcuts({directories,executable,appId,shell,storage=require('node:fs/promises')}){
 const sameTarget=value=>path.win32.normalize(value||'').toLowerCase()===path.win32.normalize(executable).toLowerCase();
 let repaired=0;
 async function visit(directory){
  let entries;try{entries=await storage.readdir(directory,{withFileTypes:true});}catch{return;}
  for(const entry of entries){
   if(entry.isSymbolicLink())continue;
   const file=path.join(directory,entry.name);
   if(entry.isDirectory()){await visit(file);continue;}
   if(!entry.isFile()||!entry.name.toLowerCase().endsWith('.lnk'))continue;
   try{const link=shell.readShortcutLink(file);if(!sameTarget(link.target))continue;
    if(link.appUserModelId===appId&&sameTarget(link.icon)&&link.iconIndex===0)continue;
    // Update only identity/icon; Electron retains target, arguments, working directory and description.

    if(shell.writeShortcutLink(file,'update',{appUserModelId:appId,icon:executable,iconIndex:0}))repaired++;
   }catch{/* A protected or unreadable shortcut is left untouched. */}
  }
 }
 for(const directory of directories)if(directory)await visit(directory);
 return repaired;
}
module.exports={repairWindowsShortcuts};
