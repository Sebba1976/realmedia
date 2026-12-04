'use strict';

// Keep renamed pins at their paths and repair only shortcuts targeting this exact installation.

const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {repairWindowsShortcuts}=require('../electron/windows-shortcuts.cjs');
test('shortcut repair retains paths/options, skips other apps and never creates or deletes links',async()=>{
 const executable='C:\\Apps\\Real Media Launcher.exe',appId='com.realapps.medialauncher',directory='pins',writes=[];
 const entries=['My renamed launcher.lnk','Other app.lnk','Broken.lnk'].map(name=>({name,isDirectory:()=>false,isFile:()=>true,isSymbolicLink:()=>false}));
 const links=new Map([[path.join(directory,entries[0].name),{target:executable.toLowerCase(),args:'--custom',cwd:'C:\\Apps',description:'My pin',icon:'old.ico',appUserModelId:'old.id'}],[path.join(directory,entries[1].name),{target:'C:\\Other\\App.exe',icon:'other.ico'}]]);
 const shell={readShortcutLink:file=>{if(!links.has(file))throw Error('Unreadable');return links.get(file);},writeShortcutLink:(file,operation,details)=>{assert.equal(operation,'update');assert.ok(links.has(file));writes.push(file);Object.assign(links.get(file),details);return true;}};
 const options={directories:[directory,'missing'],executable,appId,shell,storage:{readdir:async dir=>{if(dir==='missing')throw Error('Not found');return entries;}}};
 assert.equal(await repairWindowsShortcuts(options),1);assert.deepEqual(writes,[path.join(directory,entries[0].name)]);
 const repaired=links.get(writes[0]);assert.equal(repaired.args,'--custom');assert.equal(repaired.description,'My pin');assert.equal(repaired.cwd,'C:\\Apps');assert.equal(repaired.appUserModelId,appId);assert.equal(repaired.icon,executable);
 assert.equal(await repairWindowsShortcuts(options),0);assert.equal(links.size,2);
});
