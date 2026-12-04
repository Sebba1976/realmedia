'use strict';

// Exercise Windows bootstrap refusals against disposable repositories, never the user's checkout.

const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const script=path.resolve(__dirname,'../SETUP-LAPTOP.ps1');
const run=(destination,extra=[])=>spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-Destination',destination,'-SkipDependencies',...extra],{encoding:'utf8',windowsHide:true,timeout:20000});
const git=(cwd,args)=>{const r=spawnSync('git',['-C',cwd,...args],{encoding:'utf8',windowsHide:true});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'rml-laptop test-'));assert.equal(path.dirname(root),os.tmpdir());t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root;}
test('laptop setup preview creates no checkout and rejects a drive-root destination',{skip:process.platform!=='win32'},t=>{
 const root=fixture(t),target=path.join(root,'not-created');const r=run(target,['-Plan']);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(fs.existsSync(target),false);assert.match(r.stdout,/No commands/);
 const bad=run(path.parse(root).root,['-Plan']);assert.equal(bad.status,1);assert.match(bad.stdout,/dedicated project folder/);
});
test('laptop setup refuses another origin and dirty matching checkouts without changing files',{skip:process.platform!=='win32'},t=>{
 const root=fixture(t);git(root,['init','--initial-branch=main']);git(root,['remote','add','origin','https://github.com/other/project.git']);fs.writeFileSync(path.join(root,'personal.txt'),'keep this');
 const wrong=run(root);assert.equal(wrong.status,1);assert.match(wrong.stdout,/another repository/);assert.equal(fs.readFileSync(path.join(root,'personal.txt'),'utf8'),'keep this');
 git(root,['remote','set-url','origin','https://github.com/Sebba1976/realmedia.git']);const dirty=run(root);assert.equal(dirty.status,1);assert.match(dirty.stdout,/local changes or untracked files/);assert.equal(git(root,['status','--porcelain']),'?? personal.txt');
});
test('laptop setup refuses a different branch before contacting the network',{skip:process.platform!=='win32'},t=>{
 const root=fixture(t);git(root,['init','--initial-branch=laptop-work']);git(root,['remote','add','origin','https://github.com/Sebba1976/realmedia.git']);const result=run(root);assert.equal(result.status,1);assert.match(result.stdout,/not on main/);assert.equal(git(root,['branch','--show-current']),'laptop-work');
});
