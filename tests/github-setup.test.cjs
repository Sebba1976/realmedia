'use strict';

// Mock all Git/GitHub commands so testing cannot publish code, authenticate, install tools or mutate remotes.

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {repositoryName,githubRemote,saveConnection,setupGitHub,parseOptions}=require('../scripts/setup-github.cjs');
function fixture(t,changes={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rml-github-setup-'));assert.equal(path.dirname(root),os.tmpdir());t.after(()=>fs.rmSync(root,{recursive:true,force:true}));fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({name:'real-media-launcher',productName:'Real Media Launcher'}));
 const calls=[],saved=[],messages=[];let remoteCreated=false,versionChecks=0;
 const command=(file,args,extra)=>{
  calls.push({file,args,extra});if(args[0]==='--version'&&changes.cliMissing&&versionChecks++===0)return {code:1,stdout:'',stderr:'',missing:true};if(args[0]==='auth'&&args[1]==='status'&&changes.authMissing)return {code:1,stdout:'',stderr:'not authenticated'};const ok=stdout=>({code:0,stdout:stdout||'',stderr:''});
  if(file==='git'){
   if(args[0]==='rev-parse')return ok(args.includes('--show-toplevel')?root:args.includes('--abbrev-ref')?'feature/fixture':'a'.repeat(40));
   if(args[0]==='status')return ok(changes.dirty?' M app.js':'');
   if(args[0]==='remote'&&args[1]==='get-url')return changes.origin?ok(changes.origin):{code:2,stdout:'',stderr:'no origin'};
   if(args[0]==='push'&&changes.pushFails)return {code:1,stdout:'',stderr:'non-fast-forward'};
   return ok();
  }
  if(args[0]==='repo'&&args[1]==='create'){remoteCreated=true;return ok();}
  if(args[0]!=='api')return ok();
  const method=args[args.indexOf('--method')+1],endpoint=args[args.indexOf('--method')+2];
  if(endpoint==='user')return ok(JSON.stringify({login:'owner'}));
  if(endpoint==='repos/owner/launcher'&&method==='GET')return changes.existing||remoteCreated?ok(JSON.stringify({private:!!changes.private,archived:false})): {code:1,stdout:'',stderr:'Not Found (HTTP 404)'};
  if(endpoint.includes('/branches'))return ok(JSON.stringify(changes.nonempty?[{name:'main'}]:[]));
  if(endpoint.endsWith('/actions/permissions')&&method==='GET')return ok(JSON.stringify({enabled:true}));
  if(endpoint.endsWith('/dispatches')&&changes.dispatchFails)return {code:1,stdout:'',stderr:'Forbidden (HTTP 403)'};
  return ok();
 };
 const options={root,options:{owner:'owner',name:'launcher'},environment:{APPDATA:path.join(root,'profile')},command,exists:()=>false,findPortable:()=>'',installPortable:async()=>path.join(root,'portable-fixture','gh.exe'),ask:async message=>changes.cancel?'CANCEL':message.includes('Install GitHub CLI')?'yes':'CONNECT',save:value=>{saved.push(value);return {note:'local-reference',filename:'app-settings',url:'https://github.com/'+value.repository};},output:message=>messages.push(message),delay:async()=>{}};
 return {root,calls,saved,messages,options};
}
test('repository and remote validation rejects command-like names and credential URLs',()=>{
 assert.equal(repositoryName('owner','real-media_launcher'),'owner/real-media_launcher');assert.equal(githubRemote('https://github.com/owner/launcher.git'),'owner/launcher');assert.equal(githubRemote('git@github.com:owner/launcher.git'),'owner/launcher');assert.equal(githubRemote('ssh://git@github.com/owner/launcher.git'),'owner/launcher');
 for(const name of ['../app','app;whoami','app.git','..'])assert.throws(()=>repositoryName('owner',name));assert.equal(githubRemote('https://secret@github.com/owner/app'),null);assert.equal(githubRemote('https://example.test/owner/app'),null);
});
test('offline preview performs no command or settings write',async()=>{
 const result=await setupGitHub({options:{dryRun:true,owner:'owner',name:'launcher'},command:()=>{throw Error('command must not run');},save:()=>{throw Error('write must not run');},output:()=>{}});assert.equal(result.preview,true);assert.deepEqual(parseOptions(['--owner','owner','--name','launcher','--dry-run']),{owner:'owner',name:'launcher',dryRun:true});assert.throws(()=>parseOptions(['--token','secret']));assert.throws(()=>parseOptions(['fixture-not-a-real-token']),error=>!error.message.includes('fixture-not-a-real-token'));
});
test('new public repository setup configures minimal Actions permissions and only pushes committed HEAD',async t=>{
 const f=fixture(t);const result=await setupGitHub(f.options);assert.equal(result.started,true);assert.equal(f.saved.length,1);
 assert.ok(f.calls.some(call=>call.args[0]==='repo'&&call.args.includes('--public')));assert.ok(f.calls.some(call=>call.file==='git'&&call.args.join(' ')==='push --set-upstream origin HEAD:refs/heads/main'));
 const permissions=f.calls.find(call=>call.args.includes('repos/owner/launcher/actions/permissions/workflow'));assert.deepEqual(JSON.parse(permissions.extra.input),{default_workflow_permissions:'read',can_approve_pull_request_reviews:false});
 assert.ok(f.calls.some(call=>call.args.includes('repos/owner/launcher/actions/workflows/windows-release.yml/dispatches')));
 assert.equal(f.calls.some(call=>call.file==='git'&&['add','commit','reset','checkout','switch'].includes(call.args[0])),false);assert.equal(f.calls.some(call=>call.args.includes('--force')),false);assert.equal(f.calls.some(call=>call.args.includes('--with-token')||call.args[1]==='token'),false);
});
test('pending tracked changes stop setup before authentication or any external changes',async t=>{
 const f=fixture(t,{dirty:true});await assert.rejects(setupGitHub(f.options),/commit all tracked changes/);assert.equal(f.calls.every(call=>call.file==='git'),true);assert.equal(f.saved.length,0);
});
test('conflicting origins, private repositories and unrelated remote histories are preserved',async t=>{
 for(const changes of [{origin:'https://github.com/other/app.git'},{existing:true,private:true},{existing:true,nonempty:true}]){
  const f=fixture(t,changes);await assert.rejects(setupGitHub(f.options));assert.equal(f.saved.length,0);assert.equal(f.calls.some(call=>call.file==='git'&&call.args[0]==='push'),false);assert.equal(f.calls.some(call=>call.args[0]==='repo'&&call.args[1]==='create'),false);
 }
});
test('cancellation and refused push never write updater settings',async t=>{
 for(const changes of [{cancel:true},{pushFails:true}]){const f=fixture(t,changes);const result=await setupGitHub(f.options).catch(error=>error);assert.ok(result.cancelled||result instanceof Error);assert.equal(f.saved.length,0);}
});
test('an existing matching repository retains its Actions policies',async t=>{
 const f=fixture(t,{existing:true,nonempty:true,origin:'https://github.com/owner/launcher.git'});await setupGitHub(f.options);assert.equal(f.calls.some(call=>call.args.includes('PUT')&&call.args.some(arg=>arg.includes('/actions/permissions'))),false);
});
test('a failed initial workflow request is reported instead of claiming a release started',async t=>{
 const f=fixture(t,{dispatchFails:true});const result=await setupGitHub(f.options);assert.equal(result.started,false);assert.equal(f.saved.length,1);assert.ok(f.messages.some(message=>message.includes('Initial release was not started')));
});
test('saving the source preserves updater preferences and backs up a replaced source',t=>{
 const f=fixture(t),folder=path.join(f.root,'app-profile');fs.mkdirSync(folder);const filename=path.join(folder,'app-updates.json');fs.writeFileSync(filename,JSON.stringify({repository:'https://github.com/old/repo',automatic:true,futurePreference:7}));
 const result=saveConnection({root:f.root,appDirectory:folder,repository:'owner/launcher'});assert.deepEqual(JSON.parse(fs.readFileSync(filename,'utf8')),{repository:'https://github.com/owner/launcher',automatic:true,futurePreference:7});assert.ok(fs.readdirSync(folder).some(name=>name.startsWith('app-updates.before-github-setup-')));assert.match(fs.readFileSync(result.note,'utf8'),/https:\/\/github.com\/owner\/launcher/);
});

test('missing CLI/browser login is delegated to official tools without passing a password/token',async t=>{
 const f=fixture(t,{cliMissing:true,authMissing:true});await setupGitHub(f.options);assert.ok(f.calls.some(call=>call.file==='winget'&&call.args.includes('GitHub.cli')));const login=f.calls.find(call=>call.args[0]==='auth'&&call.args[1]==='login');assert.ok(login.args.includes('--web'));assert.equal(login.extra.env.GH_PROMPT_DISABLED,'1');assert.ok(login.args.includes('repo,workflow'));assert.equal(login.args.includes('--with-token'),false);
});
test('an invalid existing session token stops before browser login and never appears in output',async t=>{
 const f=fixture(t,{authMissing:true});f.options.environment.GH_TOKEN='fixture-not-a-real-token';await assert.rejects(setupGitHub(f.options),/token already set/);assert.equal(f.calls.some(call=>call.args[0]==='auth'&&call.args[1]==='login'),false);assert.equal(f.messages.join(' ').includes('fixture-not-a-real-token'),false);assert.equal(f.saved.length,0);
});
test('malformed existing updater settings are not overwritten',t=>{
 const f=fixture(t),folder=path.join(f.root,'invalid-profile');fs.mkdirSync(folder);const filename=path.join(folder,'app-updates.json');fs.writeFileSync(filename,'not valid json');assert.throws(()=>saveConnection({root:f.root,appDirectory:folder,repository:'owner/launcher'}));assert.equal(fs.readFileSync(filename,'utf8'),'not valid json');
});

test('unusable WinGet falls back to the official portable installer without a WinGet install attempt',async t=>{
 const f=fixture(t),base=f.options.command;let installed=0;
 f.options.command=(file,args,extra)=>{if(file==='gh'&&args[0]==='--version')return {code:1,stdout:'',stderr:''};if(file==='winget')return {code:1,stdout:'',stderr:'The process has no package identity'};return base(file,args,extra);};
 f.options.installPortable=async()=>{installed++;return path.join(f.root,'portable','gh.exe');};
 await setupGitHub(f.options);assert.equal(installed,1);assert.equal(f.calls.some(call=>call.file==='winget'&&call.args[0]==='install'),false);assert.ok(f.messages.some(message=>message.includes('WinGet cannot start')));
});
test('a failed WinGet installation also uses portable fallback',async t=>{
 const f=fixture(t),base=f.options.command;let installed=0;
 f.options.command=(file,args,extra)=>{if(file==='gh'&&args[0]==='--version')return {code:1,stdout:'',stderr:''};if(file==='winget')return {code:args[0]==='--version'?0:1,stdout:'',stderr:''};return base(file,args,extra);};
 f.options.installPortable=async()=>{installed++;return path.join(f.root,'portable','gh.exe');};await setupGitHub(f.options);assert.equal(installed,1);assert.ok(f.messages.some(message=>message.includes('WinGet installation failed')));
});
test('credential helpers remain repository-local and safely quote portable paths',async t=>{
 const f=fixture(t),base=f.options.command,exe=path.join(f.root,"CLI's tools",'gh.exe');f.options.findPortable=()=>exe;f.options.exists=file=>file===exe;
 f.options.command=(file,args,extra)=>file==='gh'&&args[0]==='--version'?{code:1,stdout:'',stderr:''}:base(file,args,extra);await setupGitHub(f.options);
 const helper=f.calls.find(call=>call.file==='git'&&call.args.includes('--add')&&call.args.includes('credential.https://github.com.helper'));assert.ok(helper.args.includes('--local'));assert.ok(helper.args.at(-1).includes("'\"'\"'"));assert.equal(f.calls.some(call=>call.args.includes('--global')||(call.args[0]==='auth'&&call.args[1]==='setup-git')),false);
});
