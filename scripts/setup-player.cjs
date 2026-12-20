'use strict';

// Install a pinned portable mpv build, verify its published SHA-256 and retain its notices.
// Nothing is installed system-wide; Windows' built-in tar extracts the archive.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{execFile}=require('node:child_process');
const root=path.resolve(__dirname,'..'),target=path.join(root,'vendor/mpv');
const asset='mpv-x86_64-20261120-git-d11ffba253.7z';
const expected='45d1fda16ad15098e8193be381bcb34bd28fef1ae86148d5a7a9b3e54585560a';
const runtimeUrls=[
 'https://github.com/zhongfly/mpv-winbuild/releases/download/2026-11-20-d11ffba253/'+asset,
 'https://github.com/Sebba1976/realmedia/releases/download/runtime-mpv-20261120-d11ffba253/'+asset
];

// Upstream rolling builds can expire. The project mirror retains the exact same checksum-pinned archive.
// Only a missing/expired URL permits fallback; corrupt downloads and other server failures still stop the build.

async function downloadVerifiedArchive(urls,checksum,request=fetch){
 for(const url of urls){
  const response=await request(url,{signal:AbortSignal.timeout(180000)});
  if(response.status===404||response.status===410)continue;
  if(!response.ok)throw Error('mpv download failed: '+response.status);
  const data=Buffer.from(await response.arrayBuffer());if(crypto.createHash('sha256').update(data).digest('hex')!==checksum)throw Error('mpv checksum mismatch');
  return data;
 }
 throw Error('Pinned mpv archive is missing from both upstream and the project mirror');
}
async function notices(){
 await fs.mkdir(target,{recursive:true});
 for(const file of ['Copyright','LICENSE.GPL','LICENSE.LGPL']){try{await fs.access(path.join(target,file));}catch{const response=await fetch('https://raw.githubusercontent.com/mpv-player/mpv/d11ffba253/'+file);if(!response.ok)throw Error('Could not retrieve mpv notice '+file);await fs.writeFile(path.join(target,file),await response.text());}}
 await fs.writeFile(path.join(target,'SOURCE-REFERENCES.txt'),'Unmodified mpv executable, built by zhongfly/mpv-winbuild.\nBinary release: https://github.com/zhongfly/mpv-winbuild/releases/tag/2026-11-20-d11ffba253\nmpv source revision: https://github.com/mpv-player/mpv/tree/d11ffba253\nFFmpeg source revision: https://github.com/FFmpeg/FFmpeg/tree/9ced9e345\nBuild recipes and dependency source references: https://github.com/zhongfly/mpv-winbuild\nBuild recipes also derive from https://github.com/shinchiro/mpv-winbuild-cmake\nUpstream copyright and licence texts accompany this runtime.\n');
}
async function setup(){
 if(process.platform!=='win32')throw Error('The bundled playback runtime currently targets Windows x64');
 try{const stamp=JSON.parse(await fs.readFile(path.join(target,'runtime.json'),'utf8'));await fs.access(path.join(target,'mpv.exe'));if(stamp.sha256===expected){await notices();console.log('mpv runtime is ready');return;}}catch{}
 await fs.mkdir(path.join(root,'.drm-tools'),{recursive:true});
 const work=await fs.mkdtemp(path.join(root,'.drm-tools/player-download-'));
 console.log('Downloading verified mpv runtime…');
 const data=await downloadVerifiedArchive(runtimeUrls,expected);
 const archive=path.join(work,asset);await fs.writeFile(archive,data);const extracted=path.join(work,'extracted');await fs.mkdir(extracted);
 await new Promise((resolve,reject)=>execFile('tar.exe',['-xf',archive,'-C',extracted],{windowsHide:true,timeout:120000},error=>error?reject(error):resolve()));
 await fs.access(path.join(extracted,'mpv.exe'));await fs.mkdir(target,{recursive:true});await fs.cp(extracted,target,{recursive:true});
 await fs.writeFile(path.join(target,'runtime.json'),JSON.stringify({asset,sha256:expected,source:'https://github.com/zhongfly/mpv-winbuild',sourceCode:'https://github.com/mpv-player/mpv',release:'2026-11-20-d11ffba253'},null,2));
 await notices();console.log('mpv runtime installed; licences and build/source references are retained in vendor/mpv');
}
if(require.main===module)setup().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={setup,downloadVerifiedArchive};
