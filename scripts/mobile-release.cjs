'use strict';

// Upload only verified, same-version remote packages to an unfinished release; published releases stay immutable.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {githubSource}=require('../electron/app-updates.cjs');
function names(version){if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid release version');return {android:`Real-Media-Remote-${version}.apk`,ios:`Real-Media-Remote-${version}-unsigned.ipa`,windows:`Real-Media-Launcher-Setup-${version}.exe`};}
function repository(value){const source=githubSource('https://github.com/'+value);if(!source)throw Error('Invalid release repository');return source.owner+'/'+source.repo;}
async function releaseInfo(repo,version,token,request=fetch){
 names(version);const base=`https://api.github.com/repos/${repository(repo)}/releases`,options={headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'User-Agent':'Real-Media-Release'},signal:AbortSignal.timeout(20000)};
 const response=await request(base+`/tags/v${version}`,options);let release;
 // The by-tag endpoint can hide drafts. List authenticated releases to locate the unfinished draft by tag.

 if(response.status===404){for(let page=1;page<=10;page++){const listed=await request(base+'?per_page=100&page='+page,options);if(!listed.ok)throw Error('Could not inspect release drafts: HTTP '+listed.status);const entries=await listed.json();release=entries.find(x=>x.tag_name==='v'+version);if(release||entries.length<100)break;}if(!release)throw Error('Release draft was not found');}
 else {if(!response.ok)throw Error('Could not inspect release: HTTP '+response.status);release=await response.json();}
 if(release.draft!==true)throw Error('Refusing to change an already published release');return release;
}
function validateMetadata(target,meta,{version,commit,signer,sha256}){
 if(meta.version!==version||meta.sourceCommit!==commit||meta.bundleId!=='com.realapps.mediaremote'||meta.sha256!==sha256)throw Error(target+' package source/version/identity/hash mismatch');
 if(target==='android'&&meta.signerSha256!==signer)throw Error('Android release signer mismatch');
 if(target==='ios'&&meta.architecture!=='arm64')throw Error('iOS release must be an arm64 device build');
}
async function uploadMobile({target,repo,version,commit,signer,directory,token,request=fetch,command=spawnSync}){
 const filename=names(version)[target];if(!['android','ios'].includes(target))throw Error('Unknown mobile target');
 const file=path.join(directory,filename),sha256=crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
 if(!(await fs.readFile(file+'.sha256','utf8')).startsWith(sha256+'  '+filename))throw Error('Local package checksum mismatch');
 validateMetadata(target,JSON.parse(await fs.readFile(file+'.build.json','utf8')),{version,commit,signer,sha256});
 await releaseInfo(repo,version,token,request);
 const result=command('gh',['release','upload','v'+version,'--repo',repository(repo),'--clobber',file,file+'.sha256',file+'.build.json'],{encoding:'utf8',windowsHide:true});
 if(result.status!==0)throw Error('Mobile draft upload failed: '+(result.stderr||'GitHub CLI error'));console.log('Uploaded verified '+target+' package and checksums to draft v'+version);
}
if(require.main===module){const root=path.resolve(__dirname,'..');fs.readFile(path.join(root,'android/signing-certificate.sha256'),'utf8').then(signer=>uploadMobile({target:process.argv[2],repo:process.env.UPDATES_REPOSITORY||process.env.GITHUB_REPOSITORY,version:require('../package.json').version,commit:process.env.GITHUB_SHA,signer:signer.trim(),directory:path.join(root,'dist'),token:process.env.GH_TOKEN})).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={names,repository,releaseInfo,validateMetadata,uploadMobile};
