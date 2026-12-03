'use strict';

// Install an official checksum-verified portable CLI into ignored project tools, without WinGet/admin/PATH changes.

const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
function portableGitHubCLI(root){
 const base=path.resolve(root,'.drm-tools','github-cli');
 try{const record=JSON.parse(fs.readFileSync(path.join(base,'installation.json'),'utf8')),exe=path.resolve(base,record.executable);if(exe.startsWith(base+path.sep)&&path.basename(exe).toLowerCase()==='gh.exe'&&fs.existsSync(exe))return exe;}catch{}
 return '';
}
async function limitedDownload(url,max,request){
 const response=await request(url,{headers:{'User-Agent':'RealMediaLauncher-GitHub-Setup'},signal:AbortSignal.timeout(120000)});
 if(!response.ok)throw Error('Official GitHub CLI download failed: HTTP '+response.status);
 if(response.url){const final=new URL(response.url);if(final.protocol!=='https:'||!['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(final.hostname))throw Error('Unexpected GitHub download destination');}
 if(Number(response.headers.get('content-length'))>max)throw Error('GitHub CLI download is larger than expected');
 if(!response.body)throw Error('Official GitHub CLI download returned no data');
 let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>max)throw Error('GitHub CLI download exceeded its size limit');chunks.push(Buffer.from(chunk));}return Buffer.concat(chunks);
}
function nativeCommand(file,args){const r=spawnSync(file,args,{windowsHide:true,encoding:'utf8',timeout:30000});return {code:r.status??1,stdout:r.stdout||'',stderr:r.stderr||''};}
async function installPortableGitHubCLI({root=path.resolve(__dirname,'..'),request=fetch,command=nativeCommand,arch=process.arch,output=console.log}={}){
 const architecture={x64:'amd64',arm64:'arm64'}[arch];if(!architecture)throw Error('Portable GitHub CLI supports Windows x64 and ARM64. Install manually from https://cli.github.com/.');
 const release=JSON.parse((await limitedDownload('https://api.github.com/repos/cli/cli/releases/latest',2*1024*1024,request)).toString('utf8'));
 if(!/^v\d+\.\d+\.\d+$/.test(release.tag_name)||release.draft||release.prerelease)throw Error('Unexpected official GitHub CLI release metadata');
 const version=release.tag_name.slice(1),assetName=`gh_${version}_windows_${architecture}.zip`,checksumName=`gh_${version}_checksums.txt`;
 const asset=name=>{const item=release.assets?.find(value=>value.name===name),expected=`https://github.com/cli/cli/releases/download/${release.tag_name}/${name}`;if(!item||item.browser_download_url!==expected)throw Error('Official GitHub CLI release asset missing: '+name);return expected;};
 const checksums=(await limitedDownload(asset(checksumName),1024*1024,request)).toString('utf8');
 const line=checksums.split(/\r?\n/).map(value=>/^([a-f0-9]{64})\s+\*?(.+?)\s*$/i.exec(value)).find(value=>value?.[2]===assetName);if(!line)throw Error('Official checksum missing for '+assetName);
 output(`Downloading official GitHub CLI ${release.tag_name} (${architecture})…`);
 const bytes=await limitedDownload(asset(assetName),64*1024*1024,request),digest=crypto.createHash('sha256').update(bytes).digest('hex');if(digest.toLowerCase()!==line[1].toLowerCase())throw Error('GitHub CLI checksum mismatch; nothing was extracted or executed');
 const base=path.resolve(root,'.drm-tools','github-cli');fs.mkdirSync(base,{recursive:true});const work=fs.mkdtempSync(path.join(base,'download-')),archive=path.join(work,assetName),extracted=path.join(work,'extracted');fs.mkdirSync(extracted);fs.writeFileSync(archive,bytes);

 // Check every archive entry stays in the new extraction folder before invoking Windows' built-in tar.

 const listing=command('tar.exe',['-tf',archive]);if(listing.code!==0)throw Error('Could not inspect the CLI archive. Install manually from https://cli.github.com/.');
 const entries=listing.stdout.split(/\r?\n/).filter(Boolean);if(!entries.length||entries.some(entry=>{const target=path.resolve(extracted,entry);return !target.startsWith(extracted+path.sep)||/^[\\/]|^[a-z]:/i.test(entry)||entry.split(/[\\/]/).includes('..');}))throw Error('Unsafe path in GitHub CLI archive');
 if(command('tar.exe',['-xf',archive,'-C',extracted]).code!==0)throw Error('Could not extract GitHub CLI. Install manually from https://cli.github.com/.');
 const exe=path.join(extracted,'bin','gh.exe');if(!fs.existsSync(exe)||command(exe,['--version']).code!==0)throw Error('Extracted GitHub CLI could not start');
 fs.writeFileSync(path.join(work,checksumName),checksums);const temp=path.join(work,'installation.json');fs.writeFileSync(temp,JSON.stringify({version,sha256:digest,executable:path.relative(base,exe)}));fs.renameSync(temp,path.join(base,'installation.json'));
 output('Portable GitHub CLI is ready. No system PATH changes were made.');return exe;
}
if(require.main===module){const cached=portableGitHubCLI(path.resolve(__dirname,'..'));(cached&&nativeCommand(cached,['--version']).code===0?Promise.resolve(cached):installPortableGitHubCLI()).then(exe=>console.log(exe)).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={portableGitHubCLI,installPortableGitHubCLI};
