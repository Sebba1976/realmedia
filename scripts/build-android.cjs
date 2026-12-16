'use strict';

// Build and sign a small native Android remote with official SDK tools, without changing desktop dependencies.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {setupAndroid}=require('./setup-android.cjs'),root=path.resolve(__dirname,'..');
async function buildAndroid(){
 const tools=await setupAndroid(),version=require('../package.json').version,parts=version.split('.').map(Number),versionCode=parts[0]*1000000+parts[1]*10+parts[2];
 const expectedSigner=(await fs.readFile(path.join(root,'android/signing-certificate.sha256'),'utf8')).trim();if(!/^[a-f0-9]{64}$/.test(expectedSigner))throw Error('Invalid public Android signer fingerprint');
 const work=await fs.mkdtemp(path.join(root,'.drm-tools/android-build-')),classes=path.join(work,'classes'),dex=path.join(work,'dex'),generated=path.join(work,'generated');
 for(const dir of [classes,dex,generated,path.join(root,'dist')])await fs.mkdir(dir,{recursive:true});
 const run=(file,args,env={})=>{const result=spawnSync(file,args,{encoding:'utf8',windowsHide:true,env:{...process.env,...env},maxBuffer:4*1024*1024});if(result.status!==0)throw Error((result.stdout+result.stderr).trim()||'Android build command failed');return result.stdout+result.stderr;};
 const resources=path.join(work,'resources.zip'),unsigned=path.join(work,'unsigned.apk'),aligned=path.join(work,'aligned.apk');
 run(tools.aapt2,['compile','--dir',path.join(root,'android/res'),'-o',resources]);
 run(tools.aapt2,['link','-o',unsigned,'--manifest',path.join(root,'android/AndroidManifest.xml'),'-I',tools.platform,'--java',generated,'--version-code',String(versionCode),'--version-name',version,resources]);
 const javaFiles=[];async function collect(directory,suffix,output){for(const entry of await fs.readdir(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())await collect(file,suffix,output);else if(file.endsWith(suffix))output.push(file);}}
 await collect(path.join(root,'android/src'),'.java',javaFiles);await collect(generated,'.java',javaFiles);
 run(tools.javac,['-encoding','UTF-8','-source','8','-target','8','-classpath',tools.platform,'-d',classes,...javaFiles]);
 const testClasses=path.join(work,'tests');await fs.mkdir(testClasses);run(tools.javac,['-encoding','UTF-8','-classpath',classes,'-d',testClasses,path.join(root,'android/tests/RemoteAddressTest.java')]);
 process.stdout.write(run(tools.java,['-cp',classes+path.delimiter+testClasses,'RemoteAddressTest']));
 const classFiles=[];await collect(classes,'.class',classFiles);
 run(tools.java,['-cp',tools.d8,'com.android.tools.r8.D8','--release','--min-api','26','--lib',tools.platform,'--output',dex,...classFiles]);
 run(tools.jar,['uf',unsigned,'-C',dex,'classes.dex']);run(tools.zipalign,['-f','4',unsigned,aligned]);

 // Keep one private signing identity across builds so a later APK can update without deleting pairing.

 const privateDir=path.join(root,'local-config'),record=path.join(privateDir,'android-signing.json'),keystore=path.join(privateDir,'android-signing.p12');await fs.mkdir(privateDir,{recursive:true});
 let signing;try{signing=JSON.parse(await fs.readFile(record,'utf8'));await fs.access(keystore);}catch(error){
  const existing=await Promise.all([record,keystore].map(file=>fs.access(file).then(()=>true,()=>false)));if(existing.some(Boolean))throw Error('Android signing files are incomplete. Restore both private files; do not replace an existing signing identity.');
  throw Error('Restore the existing Android signing files or encrypted CI secrets. Published APK updates require the original signing identity.');
 }
 const apk=path.join(root,'dist','Real-Media-Remote-'+version+'.apk');
 run(tools.java,['-jar',tools.apksigner,'sign','--ks',keystore,'--ks-key-alias',signing.alias,'--ks-pass','env:RML_ANDROID_STOREPASS','--out',apk,aligned],{RML_ANDROID_STOREPASS:signing.password});
 const verification=run(tools.java,['-jar',tools.apksigner,'verify','--verbose','--print-certs',apk]);
 if(!verification.includes('Verified using v2 scheme (APK Signature Scheme v2): true')||!verification.includes('Verified using v3 scheme (APK Signature Scheme v3): true'))throw Error('APK signature verification did not pass');
 const signer=/Signer #1 certificate SHA-256 digest: ([a-f0-9]{64})/.exec(verification)?.[1];if(signer!==expectedSigner)throw Error('Android signer differs from existing installed remote packages');
 run(tools.zipalign,['-c','4',apk]);
 const manifest=run(tools.aapt2,['dump','badging',apk]);if(!manifest.includes("package: name='com.realapps.mediaremote'")||!manifest.includes("versionName='"+version+"'")||!manifest.includes("launchable-activity: name='com.realapps.mediaremote.MainActivity'")||!/(?:minSdkVersion|sdkVersion):'26'/.test(manifest))throw Error('APK identity/version/entry point mismatch');
 const sha256=crypto.createHash('sha256').update(await fs.readFile(apk)).digest('hex');await fs.writeFile(apk+'.sha256',sha256+'  '+path.basename(apk)+'\n');
 const source=run('git',['rev-parse','HEAD']).trim();await fs.writeFile(apk+'.build.json',JSON.stringify({version,build:versionCode,bundleId:'com.realapps.mediaremote',sourceCommit:source,signerSha256:signer,sha256},null,2));
 await fs.writeFile(path.join(work,'verification.txt'),manifest+'\n'+verification);
 console.log('PASS signed Android APK identity/version, v2/v3 signature and SHA-256: '+apk);
 return {apk,work};
}
if(require.main===module)buildAndroid().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={buildAndroid};
