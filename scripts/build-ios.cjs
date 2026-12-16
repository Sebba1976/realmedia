'use strict';

// Build a real arm64 iPhone/iPad IPA using Apple's Mac SDK; the user's sideloading tool supplies signing.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
async function buildIOS(){
 if(process.platform!=='darwin')throw Error('iOS compilation requires macOS with Xcode. Use the iOS remote IPA GitHub workflow or run BUILD-IOS.command on a Mac.');
 const version=require('../package.json').version,build=version.split('.').map(Number).reduce((n,x,i)=>n+x*(i===0?1000000:i===1?10:1),0),base=path.join(root,'.drm-tools');await fs.mkdir(base,{recursive:true});
 const work=await fs.mkdtemp(path.join(base,'ios-build-')),payload=path.join(work,'Payload'),app=path.join(payload,'RealMediaRemote.app');await fs.mkdir(app,{recursive:true});await fs.mkdir(path.join(root,'dist'),{recursive:true});
 const run=(file,args,cwd=root)=>{const r=spawnSync(file,args,{cwd,encoding:'utf8',maxBuffer:8*1024*1024});if(r.status!==0)throw Error((r.stdout+r.stderr).trim()||file+' failed');return r.stdout.trim();};
 const nativeTest=path.join(work,'native-tests');run('xcrun',['swiftc','-swift-version','5',path.join(root,'ios/RemoteAddress.swift'),path.join(root,'ios/tests/main.swift'),'-o',nativeTest]);console.log(run(nativeTest,[]));
 const sdk=run('xcrun',['--sdk','iphoneos','--show-sdk-path']);
 run('xcrun',['--sdk','iphoneos','swiftc','-swift-version','5','-O','-sdk',sdk,'-target','arm64-apple-ios15.4','-module-name','RealMediaRemote','-framework','UIKit','-framework','WebKit',path.join(root,'ios/RemoteAddress.swift'),path.join(root,'ios/RemoteApp.swift'),'-o',path.join(app,'RealMediaRemote')]);
 const plist=(await fs.readFile(path.join(root,'ios/Info.plist'),'utf8')).replaceAll('__VERSION__',version).replaceAll('__BUILD__',String(build));await fs.writeFile(path.join(app,'Info.plist'),plist);
 const icons=path.join(work,'icons');await fs.mkdir(icons);run('xcrun',['swift',path.join(root,'ios/make-icons.swift'),icons]);
 const assets=path.join(work,'Assets.xcassets'),set=path.join(assets,'AppIcon.appiconset');await fs.mkdir(set,{recursive:true});
 const images=[],specs=[['iphone',20,[2,3]],['iphone',29,[2,3]],['iphone',40,[2,3]],['iphone',60,[2,3]],['ipad',20,[1,2]],['ipad',29,[1,2]],['ipad',40,[1,2]],['ipad',76,[1,2]],['ipad',83.5,[2]],['ios-marketing',1024,[1]]];
 for(const [idiom,size,scales]of specs)for(const scale of scales){const pixels=size*scale,filename=`icon-${pixels}.png`;await fs.copyFile(path.join(icons,filename),path.join(set,filename));images.push({idiom,size:size+'x'+size,scale:scale+'x',filename});}
 await fs.writeFile(path.join(set,'Contents.json'),JSON.stringify({images,info:{version:1,author:'xcode'}}));
 const partial=path.join(work,'icon-info.plist');run('xcrun',['actool','--compile',app,'--platform','iphoneos','--minimum-deployment-target','15.4','--app-icon','AppIcon','--target-device','iphone','--target-device','ipad','--output-partial-info-plist',partial,assets]);
 const merged={...JSON.parse(run('plutil',['-convert','json','-o','-',path.join(app,'Info.plist')])),...JSON.parse(run('plutil',['-convert','json','-o','-',partial]))};
 await fs.writeFile(path.join(app,'Info.plist'),JSON.stringify(merged));run('plutil',['-convert','xml1',path.join(app,'Info.plist')]);await fs.copyFile(path.join(icons,'icon-192.png'),path.join(app,'RemoteBadge.png'));
 run('plutil',['-lint',path.join(app,'Info.plist')]);run('xcrun',['codesign','--force','--sign','-','--timestamp=none',app]);run('xcrun',['codesign','--verify','--deep','--strict',app]);
 const binary=run('xcrun',['lipo','-archs',path.join(app,'RealMediaRemote')]);if(binary!=='arm64')throw Error('Unexpected iOS architecture: '+binary);
 const identity=run('/usr/libexec/PlistBuddy',['-c','Print :CFBundleIdentifier',path.join(app,'Info.plist')]);if(identity!=='com.realapps.mediaremote')throw Error('iOS package identity mismatch');
 const ipa=path.join(root,'dist',`Real-Media-Remote-${version}-unsigned.ipa`);run('/usr/bin/ditto',['-c','-k','--sequesterRsrc','--keepParent',payload,ipa]);
 const list=run('/usr/bin/unzip',['-Z1',ipa]);if(!list.includes('Payload/RealMediaRemote.app/RealMediaRemote')||!list.includes('Payload/RealMediaRemote.app/Info.plist')||list.includes('embedded.mobileprovision'))throw Error('Unexpected sideload IPA structure');
 const checksum=crypto.createHash('sha256').update(await fs.readFile(ipa)).digest('hex');await fs.writeFile(ipa+'.sha256',checksum+'  '+path.basename(ipa)+'\n');
 await fs.writeFile(ipa+'.build.json',JSON.stringify({version,build,architecture:binary,bundleId:identity,sdk:path.basename(sdk),sourceCommit:run('git',['rev-parse','HEAD']),sha256:checksum,signing:'ad-hoc code seal only; requires user Apple-account re-signing/provisioning for installation'},null,2));
 console.log('PASS compiled arm64 IPA, native tests, resources, ad-hoc seal, identity/structure and SHA-256: '+ipa);
}
if(require.main===module)buildIOS().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={buildIOS};
