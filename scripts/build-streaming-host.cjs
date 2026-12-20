'use strict';

// Reproduce the owned WebView2 host from a pinned official Microsoft SDK; no global SDK install is required.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const sdk={version:'1.0.4402.50',sha512:'424rmGU0W+m74G3HM6s+MvPDZa8hGdIsU87vRgVDkzKg67q5Hp2t7quzdEXWqh1KkofUHkcgwHj2dZts1fDR0Q=='};
async function buildStreamingHost(){
 if(process.platform!=='win32')throw Error('The Windows streaming host must be compiled on Windows');
 const root=path.resolve(__dirname,'..'),cache=path.join(root,'.drm-tools','webview2-sdk'),output=path.join(root,'vendor','streaming');await fs.mkdir(cache,{recursive:true});await fs.mkdir(output,{recursive:true});const archive=path.join(cache,sdk.version+'.zip');
 let bytes;try{bytes=await fs.readFile(archive);}catch{const url=`https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${sdk.version}/microsoft.web.webview2.${sdk.version}.nupkg`,response=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('Official WebView2 SDK download failed: HTTP '+response.status);const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>25*1024*1024)throw Error('WebView2 SDK exceeds size limit');chunks.push(Buffer.from(chunk));}bytes=Buffer.concat(chunks);}
 if(crypto.createHash('sha512').update(bytes).digest('base64')!==sdk.sha512)throw Error('WebView2 SDK checksum mismatch');await fs.writeFile(archive,bytes);
 const work=await fs.mkdtemp(path.join(cache,'build-')),q=value=>"'"+value.replaceAll("'","''")+"'";
 const run=(file,args)=>{const result=spawnSync(file,args,{encoding:'utf8',windowsHide:true,maxBuffer:2*1024*1024});if(result.status!==0)throw Error((result.stdout+result.stderr).trim()||'Streaming host build failed');return result.stdout;};
 run('powershell.exe',['-NoProfile','-NonInteractive','-Command',`$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory(${q(archive)},${q(work)})`]);
 for(const name of ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'])await fs.copyFile(path.join(work,'lib','net462',name),path.join(output,name));
 await fs.copyFile(path.join(work,'runtimes','win-x64','native','WebView2Loader.dll'),path.join(output,'WebView2Loader.dll'));
 // Reuse the same reviewed spatial selector rather than keeping a second implementation in the browser host.

 const navigation=await fs.readFile(path.join(root,'electron','tv-navigation.ps1'),'utf8'),source=/-TypeDefinition @'\r?\n([\s\S]*?)\r?\n'@/.exec(navigation)?.[1];if(!source)throw Error('Navigation source not found');const navigationFile=path.join(work,'TvItemNavigation.cs');await fs.writeFile(navigationFile,source);
 const framework=path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319'),compiler=path.join(framework,'csc.exe');
 const executable=path.join(output,'RealMedia.Streaming.exe');
 run(compiler,['/nologo','/target:exe','/platform:x64','/out:'+executable,'/win32icon:'+path.join(root,'icons','icon.ico'),...['System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Web.Extensions.dll',path.join(framework,'WPF','WindowsBase.dll'),path.join(framework,'WPF','UIAutomationClient.dll'),path.join(framework,'WPF','UIAutomationTypes.dll'),path.join(output,'Microsoft.Web.WebView2.Core.dll'),path.join(output,'Microsoft.Web.WebView2.WinForms.dll')].map(value=>'/reference:'+value),path.join(root,'electron','streaming-host.cs'),navigationFile]);
 const licence=await fs.readFile(path.join(work,'LICENSE.txt'),'utf8').catch(()=>null);if(!licence)throw Error('Microsoft WebView2 SDK licence is missing');await fs.writeFile(path.join(output,'WebView2-LICENSE.txt'),licence);
 const files={};for(const name of ['RealMedia.Streaming.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt'])files[name]=crypto.createHash('sha256').update(await fs.readFile(path.join(output,name))).digest('hex');
 const sources={};for(const name of ['electron/streaming-host.cs','electron/tv-navigation.ps1'])sources[name]=crypto.createHash('sha256').update(await fs.readFile(path.join(root,name))).digest('hex');
 await fs.writeFile(path.join(output,'build.json'),JSON.stringify({version:require('../package.json').version,sdk:sdk.version,files,sources},null,2));console.log('PASS Windows streaming host compiled with pinned WebView2 SDK '+sdk.version);return output;
}
module.exports=async context=>{if(context.electronPlatformName==='win32')await buildStreamingHost();};module.exports.buildStreamingHost=buildStreamingHost;
if(require.main===module&&process.platform==='win32')buildStreamingHost().catch(error=>{console.error(error.message);process.exitCode=1;});
