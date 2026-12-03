'use strict';

// Set up GitHub through its CLI/browser login, without handling a password or embedding a token.

const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {createInterface}=require('node:readline/promises');
const {portableGitHubCLI,installPortableGitHubCLI}=require('./github-cli.cjs');
const projectRoot=path.resolve(__dirname,'..');
function repositoryName(owner,name){
 if(!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(owner||''))throw Error('Use a valid GitHub owner/account name.');
 if(!/^[a-zA-Z0-9_.-]{1,100}$/.test(name||'')||['.','..'].includes(name)||/\.git$/i.test(name))throw Error('Use a repository name with letters, numbers, dots, hyphens or underscores, without a .git suffix.');
 return `${owner}/${name}`;
}
function githubRemote(value){
 if(!value)return '';
 let match=/^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?$/.exec(value.trim());
 if(!match){let url;try{url=new URL(value.trim());}catch{return null;}const https=url.protocol==='https:'&&!url.username;const ssh=url.protocol==='ssh:'&&url.username==='git';if((!https&&!ssh)||url.hostname!=='github.com'||url.port||url.password||url.search||url.hash)return null;match=/^\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.pathname);}
 if(!match)return null;try{return repositoryName(match[1],match[2]);}catch{return null;}
}
async function askQuestion(message){const rl=createInterface({input:process.stdin,output:process.stdout});try{return (await rl.question(message)).trim();}finally{rl.close();}}
function runCommand(file,args,options={}){
 const result=spawnSync(file,args,{cwd:options.cwd,env:options.env,windowsHide:true,encoding:'utf8',timeout:options.timeout,stdio:options.capture?['pipe','pipe','pipe']:'inherit',input:options.input});
 return {code:result.status??1,stdout:result.stdout||'',stderr:result.stderr||'',missing:result.error?.code==='ENOENT',launchError:result.error?.message||''};
}
function appDirectories(root,environment,exists=fs.existsSync){
 if(!environment.APPDATA)throw Error('Run this setup on Windows with APPDATA available.');
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
 const candidates=[...new Set([pkg.productName,pkg.name].filter(Boolean).map(name=>path.join(environment.APPDATA,name)))];
 const present=candidates.filter(folder=>exists(folder));return present.length?present:[candidates[0]];
}

// Only updater preferences and a local URL reference are written; media/library files are untouched.

function saveConnection({root,appDirectory,repository}){
 const url='https://github.com/'+repository,filename=path.join(appDirectory,'app-updates.json');let previous={},original;
 if(fs.existsSync(filename)){original=fs.readFileSync(filename,'utf8');try{previous=JSON.parse(original);}catch{throw Error('Existing update settings are not valid JSON; they were not overwritten.');}if(!previous||typeof previous!=='object'||Array.isArray(previous))throw Error('Existing update settings are invalid; they were not overwritten.');}
 fs.mkdirSync(appDirectory,{recursive:true});
 if(original&&previous.repository!==url)fs.copyFileSync(filename,path.join(appDirectory,`app-updates.before-github-setup-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.json`),fs.constants.COPYFILE_EXCL);
 const temp=filename+'.setup-'+crypto.randomBytes(6).toString('hex')+'.tmp';
 try{fs.writeFileSync(temp,JSON.stringify({...previous,repository:url,automatic:previous.automatic===true}),{flag:'wx',mode:0o600});fs.renameSync(temp,filename);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
 const note=path.join(root,'local-config','github-update-source.txt');fs.mkdirSync(path.dirname(note),{recursive:true});
 fs.writeFileSync(note,`Real Media Launcher - connected GitHub update source\n\nApp update URL: ${url}\nRelease downloads: ${url}/releases\nGit remote: ${url}.git\nDefault branch: main\nApp settings: ${filename}\n\nRestart the app, then open Menu > App updates > Check for updates.\nWait for the Windows app update workflow to publish the first release.\n`,{mode:0o600});
 return {url,filename,note};
}
async function setupGitHub({root=projectRoot,options={},ask=askQuestion,command=runCommand,environment=process.env,exists=fs.existsSync,save=saveConnection,output=console.log,findPortable=portableGitHubCLI,installPortable=installPortableGitHubCLI,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 root=path.resolve(root);const env={...environment,GH_HOST:'github.com'};
 const invoke=(file,args,extra={})=>command(file,args,{cwd:root,env,...extra});
 const checked=(file,args,extra={})=>{const result=invoke(file,args,extra);if(result.missing)throw Error(`${path.basename(file)} was not found. Install it and rerun setup.`);if(result.code!==0)throw Error(`${path.basename(file)} ${args[0]||''} failed (exit ${result.code}). Check authentication/permissions and rerun; nothing is force-pushed.`);return result;};

 // Dry-run is offline and performs no installation, authentication, Git mutation or settings writes.

 if(options.dryRun){const repo=repositoryName(options.owner||'YOUR-ACCOUNT',options.name||'real-media-launcher');output(`PREVIEW ONLY: public https://github.com/${repo}; push committed HEAD to main; configure GitHub-owned Actions; save updater URL; start Windows release. No commands or writes performed.`);return {preview:true,repository:repo};}

 // Publish only a fully committed project, leaving untracked personal files and every branch intact.

 const gitRoot=checked('git',['rev-parse','--show-toplevel'],{capture:true}).stdout.trim();
 if(path.resolve(gitRoot).toLowerCase()!==root.toLowerCase())throw Error('Run setup from the root of this app repository.');
 if(checked('git',['status','--porcelain=v1','--untracked-files=no'],{capture:true}).stdout.trim())throw Error('Review and commit all tracked changes first. This script never stages or commits files for you. Untracked personal files are not uploaded.');
 const required=['SETUP-GITHUB.cmd','scripts/setup-github.cjs','scripts/github-cli.cjs','docs/GITHUB-SETUP.md','package.json','package-lock.json','.github/workflows/windows-release.yml','scripts/check-release.cjs','scripts/release-config.cjs','scripts/update-build-metadata.cjs','electron/app-updates.cjs','electron/network-keepalive.cjs','electron/network-probe.ps1','updates-ui.js'];
 checked('git',['ls-files','--error-unmatch','--',...required],{capture:true});
 const commit=checked('git',['rev-parse','HEAD'],{capture:true}).stdout.trim();const branch=checked('git',['rev-parse','--abbrev-ref','HEAD'],{capture:true}).stdout.trim();
 const originResult=invoke('git',['remote','get-url','origin'],{capture:true});const origin=originResult.code===0?githubRemote(originResult.stdout):'';
 if(originResult.code===0&&!origin)throw Error('Origin is not a plain GitHub HTTPS/SSH URL. It was not changed.');
 // Prefer an existing CLI even when the terminal PATH has not refreshed after an installation.

 const locations=['gh',findPortable(root),path.join(environment.ProgramFiles||'C:\\Program Files','GitHub CLI','gh.exe'),path.join(environment.LOCALAPPDATA||'','Programs','GitHub CLI','gh.exe'),path.join(environment.LOCALAPPDATA||'','Microsoft','WinGet','Links','gh.exe')].filter(Boolean);
 const locate=()=>locations.find(file=>(file==='gh'||exists(file))&&invoke(file,['--version'],{capture:true,timeout:10000}).code===0);
 let gh=locate();if(!gh){
  if(!/^y(?:es)?$/i.test(await ask('GitHub CLI is missing. Install GitHub CLI (WinGet or official portable fallback)? [y/N]: ')))throw Error('Install GitHub CLI from https://cli.github.com/ and rerun setup.');
  const probe=invoke('winget',['--version'],{capture:true,timeout:15000});
  if(probe.code===0){const installed=invoke('winget',['install','--id','GitHub.cli','--exact','--source','winget','--accept-package-agreements','--accept-source-agreements'],{capture:true,timeout:180000});if(installed.code!==0)output(`WinGet installation failed (exit ${installed.code}). Trying the official portable CLI; this is not a GitHub sign-in error.`);}
  else output('WinGet cannot start in this Windows session. Trying the official portable GitHub CLI.');
  gh=locate();if(!gh)gh=await installPortable({root,output});
 }
 let freshLogin=false;
 if(invoke(gh,['auth','status','--active','--hostname','github.com'],{capture:true}).code!==0){
  if(environment.GH_TOKEN||environment.GITHUB_TOKEN)throw Error('The token already set in this terminal is not authenticated for github.com. Correct that session authentication, or remove it from this terminal and use browser sign-in.');
  checked(gh,['auth','login','--hostname','github.com','--git-protocol','https','--web','--scopes','repo,workflow'],{env:{...env,GH_PROMPT_DISABLED:'1'}});freshLogin=true;
 }
 const api=(method,endpoint,body,allowMissing=false)=>{
  const args=['api','--hostname','github.com','--method',method,endpoint,'-H','Accept: application/vnd.github+json'];if(body!==undefined)args.push('--input','-');
  const result=invoke(gh,args,{capture:true,input:body===undefined?undefined:JSON.stringify(body)});
  if(result.code!==0){const status=Number(/HTTP\s+(\d{3})/.exec(result.stderr)?.[1]||0);if(allowMissing&&status===404)return null;const error=Error(`GitHub ${method} request failed${status?' (HTTP '+status+')':''}. Confirm account/owner permissions.`);error.status=status;throw error;}
  return result.stdout.trim()?JSON.parse(result.stdout):null;
 };
 const account=api('GET','user');const owner=options.owner||(await ask(`Repository owner [${account.login}]: `))||account.login;
 const name=options.name||(await ask('Repository name [real-media-launcher]: '))||'real-media-launcher';const repository=repositoryName(owner,name);
 if(origin&&origin.toLowerCase()!==repository.toLowerCase())throw Error('Origin already points to another repository. It was not overwritten.');
 let remote=api('GET','repos/'+repository,undefined,true);let empty=true;
 if(remote){if(remote.private||remote.archived||remote.disabled)throw Error('Use an active public repository for this update feed. Existing visibility/settings were not changed.');empty=(api('GET',`repos/${repository}/branches?per_page=1`)||[]).length===0;if(!empty&&!origin)throw Error('That repository already contains commits. Use an empty repository without an initial README/.gitignore/licence; no history is merged or overwritten.');}
 const folders=appDirectories(root,environment,exists);let appDirectory=folders[0];
 if(folders.length>1){output(folders.map((folder,index)=>`${index+1}: ${folder}`).join('\n'));const choice=(await ask('App settings folder number [1]: '))||'1';if(!/^[1-9]\d*$/.test(choice)||!folders[Number(choice)-1])throw Error('Invalid app settings folder selection.');appDirectory=folders[Number(choice)-1];}
 output(`\nReady to connect:\n  Account: ${account.login}\n  Repository: https://github.com/${repository} (${remote?'existing':'new'} PUBLIC repository)\n  Publish: committed ${commit.slice(0,12)} from local ${branch} to remote main\n  App settings: ${appDirectory}\n  Actions: ${empty?'GitHub-owned actions; read-only default token; release job grants contents:write':'existing policies retained'}\n\nPublic visibility exposes committed source and history. Untracked files are not added.\nThis configures the GitHub credential helper for this repository only. Close the app before continuing.`);
 if(await ask('Type CONNECT to create/link, push this commit and start the release: ')!=='CONNECT'){output('Cancelled. No repository, remote, push or app settings were changed.');return {cancelled:true};}
 if(!freshLogin&&!environment.GH_TOKEN&&!environment.GITHUB_TOKEN)checked(gh,['auth','refresh','--hostname','github.com','--scopes','repo,workflow'],{env:{...env,GH_PROMPT_DISABLED:'1'}});
 if(!remote){checked(gh,['repo','create',repository,'--public','--description','Windows media launcher with in-app updates']);remote=api('GET','repos/'+repository);}

 // Configure only empty dedicated repositories; existing projects keep their Actions policies.

 if(empty){api('PUT',`repos/${repository}/actions/permissions`,{enabled:true,allowed_actions:'selected'});api('PUT',`repos/${repository}/actions/permissions/selected-actions`,{github_owned_allowed:true,verified_allowed:false,patterns_allowed:[]});api('PUT',`repos/${repository}/actions/permissions/workflow`,{default_workflow_permissions:'read',can_approve_pull_request_reviews:false});}
 else if(!api('GET',`repos/${repository}/actions/permissions`).enabled)throw Error('GitHub Actions is disabled. Enable it in this repository or ask the organisation administrator, then rerun.');
 // Use a repository-local helper, so a project-local portable CLI never changes other repositories' credentials.

 const quoted="'"+gh.replace(/\\/g,'/').replace(/'/g,"'\"'\"'")+"'";
 checked('git',['config','--local','--replace-all','credential.https://github.com.helper','']);
 checked('git',['config','--local','--add','credential.https://github.com.helper',`!${quoted} auth git-credential`]);
 if(!origin)checked('git',['remote','add','origin',`https://github.com/${repository}.git`]);
 checked('git',['push','--set-upstream','origin','HEAD:refs/heads/main']);api('PATCH','repos/'+repository,{default_branch:'main'});
 output(`\nApp update URL: https://github.com/${repository}\nActions: https://github.com/${repository}/actions\nReleases: https://github.com/${repository}/releases`);
 const saved=save({root,appDirectory,repository});output(`Saved local reference: ${saved.note}\nSaved updater source: ${saved.filename}\nRestart the app after setup. Future pushes from this local branch: git push origin HEAD:main`);

 // A dispatch also handles accounts whose empty-repository default was not main at the first push.

 let started=false;for(let attempt=0;attempt<4;attempt++){try{api('POST',`repos/${repository}/actions/workflows/windows-release.yml/dispatches`,{ref:'main'});started=true;break;}catch(error){if(![404,422].includes(error.status)||attempt===3){output('Initial release was not started. Open the Actions link, select Windows app update, then Run workflow on main.');break;}await delay(2000);}}
 if(started)output('Windows release workflow requested. Wait for it to finish before checking for updates in the app.');
 return {repository,url:`https://github.com/${repository}`,started,...saved};
}
function parseOptions(args){const options={};for(let i=0;i<args.length;i++){if(args[i]==='--dry-run')options.dryRun=true;else if(args[i]==='--owner'||args[i]==='--name'){const key=args[i].slice(2);if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value for '+args[i]);options[key]=args[++i];}else throw Error('Unknown option. Use --owner, --name or --dry-run; passwords/tokens are not accepted.');}return options;}
if(require.main===module)Promise.resolve().then(()=>setupGitHub({options:parseOptions(process.argv.slice(2))})).then(result=>{if(result.started===false)process.exitCode=1;}).catch(error=>{console.error('\nSetup stopped: '+error.message);process.exitCode=1;});
module.exports={repositoryName,githubRemote,saveConnection,setupGitHub,parseOptions};
