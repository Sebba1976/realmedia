'use strict';

// Check publication gates with synthetic assets, never actual credentials or live releases.

const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {names,uploadMobile,releaseInfo}=require('../scripts/mobile-release.cjs'),{verifyRelease}=require('../scripts/verify-release-assets.cjs'),{restoreSigning}=require('../scripts/android-ci-signing.cjs');
const version='0.16.7',commit='a'.repeat(40),signer='b'.repeat(64),repo='example/launcher';
function fixture(){
 const n=names(version),buffers=new Map([[n.windows,Buffer.from('verified installer')],[n.windows+'.blockmap',Buffer.from('map')]]);
 buffers.set('latest.yml',Buffer.from(`version: ${version}\npath: ${n.windows}\nsha512: ${crypto.createHash('sha512').update(buffers.get(n.windows)).digest('base64')}\n`));
 for(const target of ['android','ios']){const name=n[target],bytes=Buffer.from('remote '+target),sha256=crypto.createHash('sha256').update(bytes).digest('hex');buffers.set(name,bytes);buffers.set(name+'.sha256',Buffer.from(sha256+'  '+name+'\n'));buffers.set(name+'.build.json',Buffer.from(JSON.stringify({version,sourceCommit:commit,bundleId:'com.realapps.mediaremote',sha256,signerSha256:signer,architecture:'arm64'})));}
 let draft=true;const urls=new Map();const request=async url=>{
  if(url.includes('/releases/tags/')){urls.clear();const assets=[...buffers].map(([name,value],i)=>{urls.set('https://api.github.com/repos/'+repo+'/releases/assets/'+(i+1),value);return {name,id:i+1,size:value.length,digest:'sha256:'+crypto.createHash('sha256').update(value).digest('hex')};});return new Response(JSON.stringify({draft,assets}),{headers:{'Content-Type':'application/json'}});}
  return new Response(urls.get(url));
 };return {buffers,request,n,publish(){draft=false;},options:{repo,version,commit,signer,token:'fixture',request}};
}

test('publication requires verified Windows, Android and iOS packages from the same commit',async()=>{
 const f=fixture();assert.equal(await verifyRelease(f.options),true);
});
test('a missing phone package prevents publication',async()=>{
 const f=fixture();f.buffers.delete(f.n.ios);await assert.rejects(verifyRelease(f.options),/missing .*ipa/);
});
test('draft lookup falls back to authenticated listings when the published by-tag endpoint returns 404',async()=>{
 const seen=[],request=async url=>{seen.push(url);return url.includes('/tags/')?new Response('',{status:404}):new Response(JSON.stringify([{tag_name:'v'+version,draft:true,assets:[]}]),{headers:{'Content-Type':'application/json'}});};
 assert.equal((await releaseInfo(repo,version,'fixture',request)).draft,true);assert.equal(seen.length,2);assert.match(seen[1],/releases\?per_page=100&page=1$/);
});
test('wrong checksums, source commits, signers and Windows update manifests fail the gate',async()=>{
 for(const failure of ['checksum','source','signer','manifest']){
  const f=fixture();if(failure==='checksum')f.buffers.set(f.n.ios+'.sha256',Buffer.from('wrong'));
  else if(failure==='manifest')f.buffers.set('latest.yml',Buffer.from('version: 0.16.1\n'));
  else {const name=f.n.android+'.build.json',meta=JSON.parse(f.buffers.get(name));meta[failure==='source'?'sourceCommit':'signerSha256']='invalid';f.buffers.set(name,Buffer.from(JSON.stringify(meta)));}
  await assert.rejects(verifyRelease(f.options),/mismatch|does not match/);
 }
});
test('published releases cannot be modified or re-published by these helpers',async t=>{
 const f=fixture();f.publish();await assert.rejects(verifyRelease(f.options),/already published/);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rml-release-test-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 for(const name of [f.n.android,f.n.android+'.sha256',f.n.android+'.build.json'])await fs.writeFile(path.join(dir,name),f.buffers.get(name));let commands=0;
 await assert.rejects(uploadMobile({...f.options,target:'android',directory:dir,command:()=>{commands++;return {status:0};}}),/already published/);assert.equal(commands,0);
});
test('CI restores signing files from secrets and refuses to overwrite an existing identity',async t=>{
 const parent=await fs.mkdtemp(path.join(os.tmpdir(),'rml-signing-test-'));t.after(()=>fs.rm(parent,{recursive:true,force:true}));const directory=path.join(parent,'private');
 const env={ANDROID_KEYSTORE_BASE64:Buffer.alloc(256,3).toString('base64'),ANDROID_KEY_ALIAS:'remote',ANDROID_KEYSTORE_PASSWORD:'synthetic-private-value'};
 await restoreSigning({directory,env});assert.deepEqual(await fs.readFile(path.join(directory,'android-signing.p12')),Buffer.alloc(256,3));
 await assert.rejects(restoreSigning({directory,env}));assert.equal(JSON.parse(await fs.readFile(path.join(directory,'android-signing.json'))).password,env.ANDROID_KEYSTORE_PASSWORD);
 await assert.rejects(restoreSigning({directory:path.join(parent,'missing'),env:{}}),/Configure/);
});
