'use strict';

// Bootstrap downloads/extraction are mocked; checksum and path failures must stop before execution.

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {portableGitHubCLI,installPortableGitHubCLI}=require('../scripts/github-cli.cjs');
function fixture(t,changes={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rml-cli-bootstrap-'));assert.equal(path.dirname(root),os.tmpdir());t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const name='gh_2.0.0_windows_amd64.zip',sumName='gh_2.0.0_checksums.txt',prefix='https://github.com/cli/cli/releases/download/v2.0.0/',bytes=Buffer.from('fixture archive'),digest=crypto.createHash('sha256').update(bytes).digest('hex'),commands=[],requests=[];
 const release={tag_name:'v2.0.0',draft:false,prerelease:false,assets:[{name,browser_download_url:changes.badOrigin?'https://example.test/gh.zip':prefix+name},{name:sumName,browser_download_url:prefix+sumName}]};
 const request=async url=>{requests.push(url);if(url.endsWith('/latest'))return new Response(JSON.stringify(release));if(url.endsWith(sumName))return new Response(`${changes.badHash?'0'.repeat(64):digest}  ${name}\n`);if(url===prefix+name)return new Response(bytes,{headers:changes.tooLarge?{'content-length':String(65*1024*1024)}:{}});throw Error('Unexpected request');};
 const command=(file,args)=>{commands.push({file,args});if(args[0]==='-tf')return {code:0,stdout:changes.traversal?'../outside.exe\n':'bin/gh.exe\nLICENSE\n'};if(args[0]==='-xf'){const target=args[args.indexOf('-C')+1];fs.mkdirSync(path.join(target,'bin'));fs.writeFileSync(path.join(target,'bin','gh.exe'),'fixture only');}return {code:0,stdout:'fixture CLI version'};};
 return {root,commands,requests,options:{root,request,command,arch:'x64',output:()=>{}}};
}
test('a verified official portable release is installed into ignored tools and can be found again',async t=>{
 const f=fixture(t),exe=await installPortableGitHubCLI(f.options);assert.ok(exe.startsWith(path.join(f.root,'.drm-tools','github-cli')+path.sep));assert.equal(portableGitHubCLI(f.root),exe);assert.equal(f.commands.at(-1).args[0],'--version');assert.equal(f.requests.length,3);
});
test('checksum mismatch, untrusted asset URL and oversized download never extract or execute',async t=>{
 for(const changes of [{badHash:true},{badOrigin:true},{tooLarge:true}]){const f=fixture(t,changes);await assert.rejects(installPortableGitHubCLI(f.options));assert.equal(f.commands.length,0);assert.equal(portableGitHubCLI(f.root),'');}
});
test('archive paths escaping the new tools folder are refused before extraction',async t=>{
 const f=fixture(t,{traversal:true});await assert.rejects(installPortableGitHubCLI(f.options),/Unsafe path/);assert.deepEqual(f.commands.map(call=>call.args[0]),['-tf']);assert.equal(fs.existsSync(path.join(f.root,'outside.exe')),false);
});
test('cached executable pointers cannot escape the tools directory',t=>{
 const f=fixture(t),base=path.join(f.root,'.drm-tools','github-cli');fs.mkdirSync(base,{recursive:true});fs.writeFileSync(path.join(f.root,'gh.exe'),'outside fixture');fs.writeFileSync(path.join(base,'installation.json'),JSON.stringify({executable:'../../gh.exe'}));assert.equal(portableGitHubCLI(f.root),'');
});
