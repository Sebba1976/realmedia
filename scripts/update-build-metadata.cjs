'use strict';

// Locally built apps can choose their update repository later; retain any publisher/signature config.

const fs=require('node:fs/promises'),path=require('node:path');
module.exports=async context=>{
 if(context.electronPlatformName!=='win32')return;
 const resources=context.packager.getResourcesDir(context.appOutDir);
 // This record is produced on every Windows build, unlike electron-builder's optional debug YAML.
 // Select only identity fields so publishing credentials and local configuration never enter it.

 const {appInfo,config}=context.packager;
 await fs.writeFile(path.join(resources,'windows-build-identity.json'),JSON.stringify({appId:appInfo.id,version:appInfo.version,win:{icon:config.win?.icon},nsis:config.nsis},null,2));
 try{await fs.writeFile(path.join(resources,'app-update.yml'),JSON.stringify({updaterCacheDirName:'real-media-launcher-updater'}),{flag:'wx'});}catch(error){if(error.code!=='EEXIST')throw error;}
};
