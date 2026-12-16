'use strict';

// Keep official, verified Android and Java build tools local to this checkout; never change system PATH.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),base=path.join(root,'.drm-tools/android');
async function download(url,file,digest,algorithm){
 const res=await fetch(url,{signal:AbortSignal.timeout(180000)});if(!res.ok)throw Error('Tool download failed: '+res.status);
 const bytes=Buffer.from(await res.arrayBuffer());if(crypto.createHash(algorithm).update(bytes).digest('hex')!==digest.toLowerCase())throw Error('Tool checksum mismatch: '+path.basename(file));
 await fs.writeFile(file,bytes);
}
async function unpack(archive,directory){await fs.mkdir(directory,{recursive:true});const r=spawnSync('tar.exe',['-xf',archive,'-C',directory],{encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error(r.stderr||'Tool extraction failed');}
async function setupAndroid(){
 if(process.platform!=='win32')throw Error('BUILD-ANDROID currently supports Windows x64');
 await fs.mkdir(base,{recursive:true});const record=path.join(base,'tools.json');
 try{const saved=JSON.parse(await fs.readFile(record,'utf8'));for(const name of ['java','javac','keytool','jar','aapt2','zipalign','d8','apksigner','platform'])await fs.access(saved[name]);return saved;}catch{}
 console.log('Preparing official Android build tools and Temurin JDK 17 in .drm-tools/android…');
 const metadata=await fetch('https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows');if(!metadata.ok)throw Error('Java metadata unavailable');
 const release=(await metadata.json())[0],pkg=release.binary.package;
 if(!pkg.link.startsWith('https://github.com/adoptium/')||!/^\w{64}$/.test(pkg.checksum))throw Error('Unexpected Java download metadata');
 const jdkZip=path.join(base,'jdk.zip');await download(pkg.link,jdkZip,pkg.checksum,'sha256');await unpack(jdkZip,path.join(base,'jdk'));
 const jdkEntry=(await fs.readdir(path.join(base,'jdk'),{withFileTypes:true})).find(x=>x.isDirectory());if(!jdkEntry)throw Error('Java tools missing');const bin=path.join(base,'jdk',jdkEntry.name,'bin');
 const manifest=await fetch('https://dl.google.com/android/repository/repository2-1.xml');if(!manifest.ok)throw Error('Android metadata unavailable');const xml=await manifest.text();
 async function sdkPackage(id,folder,windows){
  const escaped=id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),entry=new RegExp('<remotePackage\\b[^>]*path="'+escaped+'"[^>]*>([\\s\\S]*?)</remotePackage>').exec(xml)?.[1];if(!entry)throw Error('Android package missing: '+id);
  const archive=[...entry.matchAll(/<archive>([\s\S]*?)<\/archive>/g)].map(x=>x[1]).find(x=>windows?x.includes('<host-os>windows</host-os>'):!x.includes('<host-os>'));if(!archive)throw Error('Android archive missing: '+id);
  const url=/<url>([^<]+)<\/url>/.exec(archive)?.[1],digest=/<checksum[^>]*>([a-f0-9]+)<\/checksum>/.exec(archive)?.[1];if(!url||url.includes('..')||!digest||![40,64].includes(digest.length))throw Error('Invalid Android package metadata');
  const zip=path.join(base,folder+'.zip');await download('https://dl.google.com/android/repository/'+url,zip,digest,digest.length===40?'sha1':'sha256');await unpack(zip,path.join(base,folder));
  return path.join(base,folder,(await fs.readdir(path.join(base,folder),{withFileTypes:true})).find(x=>x.isDirectory()).name);
 }
 const build=await sdkPackage('build-tools;35.0.0','build-tools',true),platform=await sdkPackage('platforms;android-35','platform',false);
 const tools={java:path.join(bin,'java.exe'),javac:path.join(bin,'javac.exe'),keytool:path.join(bin,'keytool.exe'),jar:path.join(bin,'jar.exe'),aapt2:path.join(build,'aapt2.exe'),zipalign:path.join(build,'zipalign.exe'),d8:path.join(build,'lib/d8.jar'),apksigner:path.join(build,'lib/apksigner.jar'),platform:path.join(platform,'android.jar')};
 for(const value of Object.values(tools))await fs.access(value);await fs.writeFile(record,JSON.stringify(tools,null,2));return tools;
}
if(require.main===module)setupAndroid().then(()=>console.log('Android tools ready.')).catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={setupAndroid};
