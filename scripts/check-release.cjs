'use strict';

// A published version is immutable; only new versions or unfinished drafts are built and uploaded.

const fs=require('node:fs');
const {githubSource}=require('../electron/app-updates.cjs');
async function releaseNeeded({repository,version,token,request=fetch}){
 const source=githubSource('https://github.com/'+repository);if(!source||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid release repository or version');
 const response=await request(`https://api.github.com/repos/${source.owner}/${source.repo}/releases/tags/v${version}`,{headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'User-Agent':'Real-Media-Launcher-Release'},signal:AbortSignal.timeout(15000)});
 if(response.status===404)return true;if(!response.ok)throw Error('Could not inspect existing release: HTTP '+response.status);return (await response.json()).draft===true;
}
if(require.main===module){
 releaseNeeded({repository:process.env.UPDATES_REPOSITORY||process.env.GITHUB_REPOSITORY,version:require('../package.json').version,token:process.env.GH_TOKEN}).then(publish=>{
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`publish=${publish}\n`);
  console.log(publish?'New version or draft: build Windows, Android and iOS packages.':'Version already published: keep it unchanged. Increment the app version for the next update.');
 }).catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={releaseNeeded};
