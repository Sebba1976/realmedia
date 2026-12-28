'use strict';

// Standalone optional lab runtime. No launcher imports, shared profiles, guest patches or automatic commercial app installs.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawn,execFile}=require('node:child_process'),net=require('node:net');
const root=path.resolve(__dirname,'../..'),base=path.join(root,'.drm-tools/android-tv-audio'),sdk=path.join(base,'sdk'),avds=path.join(base,'avds'),name='RML_TV_Audio_Lab',serial='emulator-5560';
const env={...process.env,ANDROID_SDK_ROOT:sdk,ANDROID_HOME:sdk,ANDROID_AVD_HOME:avds,ANDROID_USER_HOME:path.join(base,'android-user'),ANDROID_EMULATOR_HOME:path.join(base,'emulator-user')};
const adb=path.join(sdk,'platform-tools/adb.exe'),emulator=path.join(sdk,'emulator/emulator.exe'),plan=require('./packages.json'),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const run=(file,args,timeout=30000)=>new Promise((resolve,reject)=>execFile(file,args,{env,windowsHide:true,timeout,maxBuffer:4*1024*1024},(error,stdout,stderr)=>error?reject(Error((stdout+stderr).trim()||error.message)):resolve(stdout.trim())));
const portAvailable=()=>new Promise(resolve=>{const server=net.createServer();server.once('error',()=>resolve(false));server.listen(5560,'127.0.0.1',()=>server.close(()=>resolve(true)));});
async function digest(file){const hash=crypto.createHash('sha1');let size=0;for await(const chunk of require('node:fs').createReadStream(file)){hash.update(chunk);size+=chunk.length;}return {sha1:hash.digest('hex'),size};}
async function install(accepted){
 if(!accepted)throw Error('Review '+plan.terms+' and explicitly pass --accept-sdk-license only after accepting those terms. No packages installed.');
 await fs.mkdir(base,{recursive:true});await fs.writeFile(path.join(base,'sdk-license-acceptance.json'),JSON.stringify({terms:plan.terms,license:plan.license,acceptedAt:new Date().toISOString(),scope:plan.packages.map(item=>item.id)},null,2));
 for(const item of plan.packages){const archive=path.join(base,path.basename(new URL(item.url).pathname));let current;try{current=await digest(archive);}catch{}
  if(current?.sha1!==item.sha1||current?.size!==item.size){console.log('Downloading official '+item.id+' ('+Math.round(item.size/1024/1024)+' MiB)');const response=await fetch(item.url,{signal:AbortSignal.timeout(600000)});if(!response.ok)throw Error('SDK download failed: '+response.status);const handle=await fs.open(archive,'w');let size=0;try{for await(const chunk of response.body){size+=chunk.length;if(size>item.size)throw Error('SDK archive exceeds expected size');await handle.write(chunk);}}finally{await handle.close();}current=await digest(archive);}
  if(current.sha1!==item.sha1||current.size!==item.size)throw Error('SDK archive checksum/size mismatch: '+item.id);
  const destination=path.join(base,item.destination);await fs.mkdir(destination,{recursive:true});console.log('Extracting verified '+item.id);await run('tar.exe',['-xf',archive,'-C',destination],240000);
 }
 const folder=path.join(avds,name+'.avd');await fs.mkdir(folder,{recursive:true});await fs.writeFile(path.join(avds,name+'.ini'),'avd.ini.encoding=UTF-8\npath='+folder+'\ntarget=android-36\n');
 await fs.writeFile(path.join(folder,'config.ini'),['AvdId='+name,'avd.ini.encoding=UTF-8','image.sysdir.1=system-images/android-36/android-tv/x86_64/','abi.type=x86_64','tag.id=android-tv','hw.cpu.arch=x86_64','hw.cpu.ncore=2','hw.ramSize=2048','hw.lcd.width=1280','hw.lcd.height=720','hw.lcd.density=213','hw.gpu.enabled=yes','hw.gpu.mode=auto','hw.keyboard=yes','hw.dPad=yes','hw.mainKeys=yes','hw.audioInput=no','hw.audioOutput=yes','hw.camera.back=none','hw.camera.front=none','disk.dataPartition.size=4G','showDeviceFrame=no','fastboot.forceColdBoot=yes'].join('\n')+'\n');
 console.log('PASS official SDK archives and isolated TV AVD prepared. Windows features and production Android tools untouched.');
}
function matchesOwnedName(value){return String(value).split(/\r?\n/)[0].trim()===name;}
async function ownedGuest(){const value=await run(adb,['-s',serial,'emu','avd','name']);if(!matchesOwnedName(value))throw Error('Refusing to control an emulator not owned by this lab');}
async function start(){
 await fs.mkdir(env.ANDROID_EMULATOR_HOME,{recursive:true});await fs.mkdir(env.ANDROID_USER_HOME,{recursive:true});
 await fs.access(path.join(base,'sdk-license-acceptance.json'));const acceleration=await run(emulator,['-accel-check']);await fs.writeFile(path.join(base,'acceleration.txt'),acceleration);console.log(acceleration);
 if(!await portAvailable())throw Error('Port 5560 is occupied; no existing emulator will be stopped.');
 await run(adb,['start-server']);const log=await fs.open(path.join(base,'emulator.log'),'w');const args=['-avd',name,'-port','5560','-accel','on','-gpu','software','-no-window','-no-snapshot','-no-boot-anim'];const child=spawn(emulator,args,{env,windowsHide:true,stdio:['ignore',log.fd,log.fd]});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});await log.close();child.unref();await fs.writeFile(path.join(base,'owned-runtime.json'),JSON.stringify({pid:child.pid,name,serial,args,started:new Date().toISOString()},null,2));
 console.log('Waiting for the isolated accelerated TV guest…');let ready=false;for(let i=0;i<90;i++){await delay(2000);try{if(await run(adb,['-s',serial,'shell','getprop','sys.boot_completed'],4000)==='1'){ready=true;break;}}catch{}}
 if(!ready)throw Error('TV guest did not finish booting. Inspect the owned emulator.log; no software-CPU fallback was used.');await ownedGuest();console.log('PASS accelerated official TV image booted: '+name);
}
async function probe(play){
 if(![0,2,6,8].includes(play))throw Error('Diagnostic playback accepts only 2, 6 or 8 channels; omit --play for silent capability queries.');await ownedGuest();await run(adb,['-s',serial,'install','-r',path.join(base,'audio-probe.apk')]);
 const id=crypto.randomUUID(),directory=await fs.mkdtemp(path.join(base,'guest-'));await run(adb,['-s',serial,'shell','am','force-stop','com.realapps.tvaudioprobe']);await run(adb,['-s',serial,'shell','am','start','-n','com.realapps.tvaudioprobe/.AudioProbe','--es','run',id,'--ei','playChannels',String(play)]);
 if(play){await delay(1500);for(const service of ['media.audio_flinger','media.audio_policy'])await fs.writeFile(path.join(directory,'during-playback-'+service+'.txt'),await run(adb,['-s',serial,'shell','dumpsys',service]));}
 let report;for(let i=0;i<40;i++){await delay(500);try{const text=await run(adb,['-s',serial,'exec-out','run-as','com.realapps.tvaudioprobe','cat','files/report.json']);const value=JSON.parse(text);if(value.run===id){report=value;break;}}catch{}}
 if(!report)throw Error('Guest probe did not complete; stale reports were ignored.');await fs.writeFile(path.join(directory,'report.json'),JSON.stringify(report,null,2));
 for(const service of ['media.audio_flinger','media.audio_policy'])await fs.writeFile(path.join(directory,service+'.txt'),await run(adb,['-s',serial,'shell','dumpsys',service]));
 const packages=await run(adb,['-s',serial,'shell','pm','list','packages']);await fs.writeFile(path.join(directory,'distribution.json'),JSON.stringify({playStorePresent:packages.includes('package:com.android.vending'),googleServicesPresent:packages.includes('package:com.google.android.gms'),officialServiceAppsTested:false},null,2));
 if(report.error)throw Error('Guest reported failure: '+report.error);console.log('PASS actual guest capability/diagnostic report (delivery remains unverified): '+directory);
}
async function stop(){await ownedGuest();await run(adb,['-s',serial,'emu','kill']);for(let i=0;i<50;i++){if(await portAvailable()){console.log('Stopped only '+name+'; no app/profile files or other devices removed.');return;}await delay(200);}throw Error('Owned emulator shutdown requested, but its port has not closed; no other process was killed.');}
if(require.main===module)(async()=>{if(process.platform!=='win32')throw Error('This optional lab runtime targets Windows x64.');const command=process.argv[2];if(command==='install')await install(process.argv.includes('--accept-sdk-license'));else if(command==='start')await start();else if(command==='probe')await probe(process.argv.includes('--play')?Number(process.argv[process.argv.indexOf('--play')+1]):0);else if(command==='stop')await stop();else throw Error('Use install [--accept-sdk-license], start, probe [--play 2|6|8], or stop.');})().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={matchesOwnedName};
