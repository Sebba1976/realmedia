'use strict';

// Reuse already-installed Android build tools; keep a new test-only signing key away from production signing files.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),base=path.join(root,'.drm-tools/android-tv-audio');
function run(file,args,env={}){const result=spawnSync(file,args,{encoding:'utf8',windowsHide:true,env:{...process.env,...env},maxBuffer:2*1024*1024});if(result.status!==0)throw Error(result.stdout+result.stderr);return result.stdout;}
(async()=>{
 const tools=JSON.parse(await fs.readFile(path.join(root,'.drm-tools/android/tools.json'),'utf8'));for(const key of ['javac','java','keytool','jar','aapt2','zipalign','d8','apksigner','platform'])await fs.access(tools[key]);
 await fs.mkdir(base,{recursive:true});const work=await fs.mkdtemp(path.join(base,'probe-build-')),classes=path.join(work,'classes'),dex=path.join(work,'dex'),resources=path.join(work,'resources'),unsigned=path.join(work,'unsigned.apk'),aligned=path.join(work,'aligned.apk');for(const dir of [classes,dex,resources])await fs.mkdir(dir);
 run(tools.aapt2,['link','-o',unsigned,'--manifest',path.join(__dirname,'AndroidManifest.xml'),'-I',tools.platform,'--version-code','1','--version-name','1']);
 run(tools.javac,['-encoding','UTF-8','-source','8','-target','8','-classpath',tools.platform,'-d',classes,path.join(__dirname,'AudioProbe.java')]);
 const files=[];async function collect(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())await collect(file);else if(file.endsWith('.class'))files.push(file);}}await collect(classes);
 run(tools.java,['-cp',tools.d8,'com.android.tools.r8.D8','--release','--min-api','29','--lib',tools.platform,'--output',dex,...files]);run(tools.jar,['uf',unsigned,'-C',dex,'classes.dex']);run(tools.zipalign,['-f','4',unsigned,aligned]);
 const key=path.join(base,'probe-only.p12'),passwordRecord=path.join(base,'probe-only-password.txt');let password;try{password=await fs.readFile(passwordRecord,'utf8');await fs.access(key);}catch(error){const existing=await Promise.all([key,passwordRecord].map(file=>fs.access(file).then(()=>true,()=>false)));if(existing.some(Boolean))throw Error('Incomplete test signing files; restore the pair or use a new owned lab directory.');password=crypto.randomBytes(24).toString('hex');run(tools.keytool,['-genkeypair','-keystore',key,'-storetype','PKCS12','-alias','lab-only','-keyalg','RSA','-keysize','2048','-validity','365','-dname','CN=Disposable RML Audio Lab','-storepass:env','RML_LAB_PASSWORD'],{RML_LAB_PASSWORD:password});await fs.writeFile(passwordRecord,password,{flag:'wx'});}
 const apk=path.join(base,'audio-probe.apk');run(tools.java,['-jar',tools.apksigner,'sign','--ks',key,'--ks-key-alias','lab-only','--ks-pass','env:RML_LAB_PASSWORD','--out',apk,aligned],{RML_LAB_PASSWORD:password});run(tools.java,['-jar',tools.apksigner,'verify',apk]);run(tools.zipalign,['-c','4',apk]);console.log('PASS isolated offline guest probe compiled, signed and aligned: '+apk);
})().catch(error=>{console.error(error.message);process.exitCode=1;});
