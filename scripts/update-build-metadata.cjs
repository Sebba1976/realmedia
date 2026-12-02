'use strict';

// Locally built apps can choose their update repository later; retain any publisher/signature config.

const fs=require('node:fs/promises'),path=require('node:path');
module.exports=async context=>{
 if(context.electronPlatformName!=='win32')return;
 const resources=context.packager.getResourcesDir(context.appOutDir);
 try{await fs.writeFile(path.join(resources,'app-update.yml'),JSON.stringify({updaterCacheDirName:'real-media-launcher-updater'}),{flag:'wx'});}catch(error){if(error.code!=='EEXIST')throw error;}
};
