'use strict';

// Update settings belong to this installation; library backups never contain updater credentials or state.

const fs=require('node:fs/promises'),path=require('node:path');
function githubSource(value){
 if(typeof value!=='string'||!value.trim())return null;
 let url;try{url=new URL(value.trim());}catch{throw Error('Enter the GitHub repository URL, for example https://github.com/owner/repository');}
 const match=/^\/([a-zA-Z0-9-]{1,39})\/([a-zA-Z0-9_.-]{1,100}?)\/?$/.exec(url.pathname.replace(/\.git\/?$/,''));
 if(url.protocol!=='https:'||url.hostname!=='github.com'||url.port||url.username||url.password||url.search||url.hash||!match||['.','..'].includes(match[2]))throw Error('Use an HTTPS GitHub repository URL without credentials, query parameters or fragments');
 return {provider:'github',owner:match[1],repo:match[2],repository:`https://github.com/${match[1]}/${match[2]}`};
}
function createAppUpdates({directory,currentVersion,packaged,platform=process.platform,portable=false,defaultRepository='',currentCommit='',createUpdater,emit=()=>{},beforeInstall=async()=>{},storage=fs}){
 const filename=path.join(directory,'app-updates.json');
 let settings={repository:defaultRepository,automatic:false},initialising,engine,busy=false;
 let state={phase:'idle',message:'Check for a published Windows update.',latestVersion:'',percent:0};
 const supported=platform==='win32'&&packaged&&!portable;
 const snapshot=()=>({...state,currentVersion,currentCommit,repository:settings.repository,automatic:settings.automatic,supported,reason:!packaged?'Use the Windows desktop build to install updates.':portable?'Portable copies use manual replacement. Install the Setup edition to enable in-app updates.':platform!=='win32'?'In-app installation currently supports Windows.':''});
 const publish=patch=>{state={...state,...patch};const value=snapshot();emit(value);return value;};
 async function initialise(){if(!initialising)initialising=(async()=>{try{const saved=JSON.parse(await storage.readFile(filename,'utf8'));settings={repository:githubSource(saved.repository)?.repository||'',automatic:saved.automatic===true};}catch(error){if(error.code!=='ENOENT')throw Error('Could not read app update settings');}settings.repository=githubSource(settings.repository)?.repository||'';})();await initialising;}
 async function operation(work){await initialise();if(busy)throw Error('An update action is already running');busy=true;try{return await work();}catch(error){publish({phase:state.phase==='ready'?'ready':'error',message:error.message||'Update failed'});throw error;}finally{busy=false;}}
 function updater(){
  if(!supported)throw Error(snapshot().reason);
  if(!settings.repository)throw Error('Save the GitHub updates repository first');
  if(engine)return engine;
  const source=githubSource(settings.repository),created=createUpdater({provider:source.provider,owner:source.owner,repo:source.repo});engine=created;

  // Checking never downloads, and closing the app never silently installs an update.

  created.autoDownload=false;created.autoInstallOnAppQuit=false;created.allowDowngrade=false;created.allowPrerelease=false;
  const listen=(event,patch)=>created.on(event,value=>{if(engine===created)publish(patch(value));});
  listen('update-available',info=>({phase:'available',latestVersion:info.version,message:`Version ${info.version} is available.`,percent:0}));
  listen('update-not-available',()=>({phase:'current',latestVersion:'',message:'This is the latest published version.'}));
  listen('download-progress',info=>({phase:'downloading',percent:Math.max(0,Math.min(100,Number(info.percent)||0)),message:`Downloading update: ${Math.round(Number(info.percent)||0)}%`}));
  listen('update-downloaded',info=>({phase:'ready',latestVersion:info.version,percent:100,message:`Version ${info.version} is ready to install.`}));
  listen('error',error=>({phase:'error',message:error.message||'Could not retrieve the update. Check that the repository has a public Windows release.'}));
  return created;
 }
 return {
  async status(){await initialise();return snapshot();},
  configure(value){return operation(async()=>{
   const repository=githubSource(value?.repository)?.repository||'',automatic=value?.automatic===true;
   if(automatic&&!repository)throw Error('Set the repository before enabling startup checks');
   await storage.mkdir(directory,{recursive:true});await storage.writeFile(filename+'.tmp',JSON.stringify({repository,automatic}),{mode:0o600});await storage.rename(filename+'.tmp',filename);
   const changed=repository!==settings.repository;settings={repository,automatic};if(changed){engine=null;return publish({phase:'idle',latestVersion:'',percent:0,message:'Update source saved. Check for a published update.'});}return publish({});
  });},
  check(){return operation(async()=>{const target=updater();publish({phase:'checking',latestVersion:'',percent:0,message:'Checking published releases…'});await target.checkForUpdates();return snapshot();});},
  download(){return operation(async()=>{if(!state.latestVersion||!['available','error'].includes(state.phase))throw Error('Check for an available update first');const target=updater();publish({phase:'downloading',percent:0,message:'Downloading update…'});await target.downloadUpdate();return snapshot();});},
  install(){return operation(async()=>{if(state.phase!=='ready')throw Error('Download an update before installing');const target=updater();await beforeInstall();publish({phase:'installing',message:'Restarting to install the update…'});target.quitAndInstall(false,true);return snapshot();});},
  async startup(){await initialise();if(supported&&settings.automatic&&settings.repository)return this.check();return snapshot();}
 };
}
module.exports={githubSource,createAppUpdates};
