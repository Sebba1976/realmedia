'use strict';

// Publication is permitted only after every Windows/Android/iOS asset, checksum and source record is complete.

const crypto=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const {names,repository,releaseInfo,validateMetadata}=require('./mobile-release.cjs');
async function verifyRelease({repo,version,commit,signer,token,request=fetch}){
 const release=await releaseInfo(repo,version,token,request),files=names(version),assets=new Map((release.assets||[]).map(x=>[x.name,x]));
 const required=[files.windows,files.windows+'.blockmap','latest.yml',...['android','ios'].flatMap(target=>[files[target],files[target]+'.sha256',files[target]+'.build.json'])];
 for(const name of required)if(!assets.has(name))throw Error('Release is incomplete: missing '+name);
 async function read(name,max=1024*1024){
  const asset=assets.get(name);if(!asset||!Number.isSafeInteger(asset.id)||asset.size>max)throw Error('Invalid/oversized release asset: '+name);
  const response=await request(`https://api.github.com/repos/${repository(repo)}/releases/assets/${asset.id}`,{headers:{Accept:'application/octet-stream',Authorization:'Bearer '+token,'User-Agent':'Real-Media-Release'},signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error('Could not verify release asset: '+name);const sha256=crypto.createHash('sha256'),sha512=crypto.createHash('sha512'),chunks=[];let size=0;
  for await(const chunk of response.body){size+=chunk.length;if(size>max)throw Error('Release asset exceeded its bound');sha256.update(chunk);sha512.update(chunk);if(max<=1024*1024)chunks.push(Buffer.from(chunk));}
  if(size!==asset.size)throw Error('Release asset size mismatch: '+name);
  const digest=sha256.digest('hex');if(asset.digest&&asset.digest!=='sha256:'+digest)throw Error('GitHub digest mismatch: '+name);
  return {sha256:digest,sha512:sha512.digest('base64'),text:Buffer.concat(chunks).toString('utf8')};
 }
 const windows=await read(files.windows,384*1024*1024),yaml=(await read('latest.yml')).text;await read(files.windows+'.blockmap',16*1024*1024);
 const yamlVersion=/^version:\s*['"]?([^\s'"]+)/m.exec(yaml)?.[1],yamlPath=/^path:\s*['"]?([^\r\n'"]+)/m.exec(yaml)?.[1],sha512=/^sha512:\s*([^\s]+)/m.exec(yaml)?.[1];
 if(yamlVersion!==version||yamlPath!==files.windows||sha512!==windows.sha512)throw Error('Windows updater manifest does not match the verified installer');
 for(const target of ['android','ios']){
  const name=files[target],binary=await read(name,128*1024*1024),checksum=(await read(name+'.sha256')).text,meta=JSON.parse((await read(name+'.build.json')).text);
  if(!checksum.startsWith(binary.sha256+'  '+name))throw Error(target+' downloaded package checksum mismatch');
  validateMetadata(target,meta,{version,commit,signer,sha256:binary.sha256});
 }
 console.log('PASS complete Windows, Android and iOS release: source, signer, sizes, checksums and update manifest');return true;
}
if(require.main===module){const root=path.resolve(__dirname,'..');fs.readFile(path.join(root,'android/signing-certificate.sha256'),'utf8').then(signer=>verifyRelease({repo:process.env.UPDATES_REPOSITORY||process.env.GITHUB_REPOSITORY,version:require('../package.json').version,commit:process.env.GITHUB_SHA,signer:signer.trim(),token:process.env.GH_TOKEN})).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={verifyRelease};
