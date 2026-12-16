'use strict';

// Restore the existing Android signing identity only from encrypted Actions secrets; never log key/password data.

const fs=require('node:fs/promises'),path=require('node:path'),{spawnSync}=require('node:child_process');
async function restoreSigning({directory=path.resolve(__dirname,'../local-config'),env=process.env}={}){
 const encoded=env.ANDROID_KEYSTORE_BASE64,alias=env.ANDROID_KEY_ALIAS,password=env.ANDROID_KEYSTORE_PASSWORD;
 if(!encoded||!alias||!password||!/^[A-Za-z0-9+/=\r\n]+$/.test(encoded)||!/^[a-zA-Z0-9_.-]{1,80}$/.test(alias))throw Error('Configure the three Android signing secrets before building a release.');
 const bytes=Buffer.from(encoded,'base64');if(bytes.length<100||bytes.length>1024*1024)throw Error('Invalid Android signing key size');
 await fs.mkdir(directory,{recursive:true});
 await fs.writeFile(path.join(directory,'android-signing.p12'),bytes,{flag:'wx',mode:0o600});
 await fs.writeFile(path.join(directory,'android-signing.json'),JSON.stringify({alias,password}),{flag:'wx',mode:0o600});
}

// One-time owner setup sends the existing private files directly to the repository's encrypted secrets API.

async function configureSigning(){
 const root=path.resolve(__dirname,'..'),remote=spawnSync('git',['remote','get-url','origin'],{cwd:root,encoding:'utf8',windowsHide:true});
 if(remote.status!==0)throw Error('Cannot read the checkout origin');
 const source=require('../electron/app-updates.cjs').githubSource(remote.stdout.trim()),repo=source.owner+'/'+source.repo;
 const cli=require('./github-cli.cjs').portableGitHubCLI(root)||'gh',folder=path.join(root,'local-config');
 const signing=JSON.parse(await fs.readFile(path.join(folder,'android-signing.json'),'utf8')),key=(await fs.readFile(path.join(folder,'android-signing.p12'))).toString('base64');
 for(const [name,value]of [['ANDROID_KEYSTORE_BASE64',key],['ANDROID_KEY_ALIAS',signing.alias],['ANDROID_KEYSTORE_PASSWORD',signing.password]]){
  const result=spawnSync(cli,['secret','set',name,'--repo',repo],{input:value,encoding:'utf8',windowsHide:true});if(result.status!==0)throw Error('Could not configure encrypted secret '+name+'. Check GitHub CLI authentication/scopes.');
  console.log('Configured encrypted Actions secret: '+name);
 }
}
if(require.main===module)(process.argv.includes('--configure')?configureSigning():restoreSigning()).catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={restoreSigning};
