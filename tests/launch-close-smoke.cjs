'use strict';

// Close only disposable WinForms fixtures using the same native helper as Home.

const {spawn} = require('node:child_process');
const {once} = require('node:events');
const fs = require('node:fs/promises'), path = require('node:path'), assert = require('node:assert/strict');
const {createLaunchSession} = require(process.env.RML_PACKAGED_APP?path.join(process.env.RML_PACKAGED_APP,'electron','launch-session.cjs'):'../electron/launch-session.cjs');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixtures = [], sessions = [];
(async () => {
 const output = path.resolve(__dirname, '../.drm-tools/launch-close-verification');
 await fs.mkdir(output, {recursive: true});
 const fixture = path.join(output, 'fixture.ps1');
 await fs.writeFile(fixture, `param([switch]$Prompt,[int]$HelperPid)
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System;using System.Runtime.InteropServices;using System.Drawing;
public static class FixtureFocus {
 [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point p);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll")] public static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr extra);
 [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int p);
}
'@ -ReferencedAssemblies System.Drawing
$form = New-Object Windows.Forms.Form
$form.Text = 'Example.Movie.mp4 - Real Media Launcher disposable close fixture'
$form.Width = 420; $form.Height = 180; $form.TopMost = $true
$button=New-Object Windows.Forms.Button
$button.Dock='Fill';$button.Text='Mirror tap fixture';$button.add_Click({[Console]::WriteLine('TAPPED')});$form.Controls.Add($button)
$script:firstClose = $true
if ($Prompt) { $form.add_FormClosing({param($sender,$event) if($script:firstClose){$event.Cancel=$true;$script:firstClose=$false}}) }
$form.add_Shown({$form.Hide(); $form.Show(); $form.Activate();
 if($HelperPid){$point=$form.PointToScreen([Drawing.Point]::new(40,60));[uint32]$windowOwner=0;[void][FixtureFocus]::GetWindowThreadProcessId([FixtureFocus]::WindowFromPoint($point),[ref]$windowOwner);if($windowOwner -eq $PID){[Windows.Forms.Cursor]::Position=$point;[FixtureFocus]::mouse_event(2,0,0,0,[UIntPtr]::Zero);[FixtureFocus]::mouse_event(4,0,0,0,[UIntPtr]::Zero);[void][FixtureFocus]::AllowSetForegroundWindow($HelperPid)}}
 [Console]::WriteLine('SHOWN')})
[void]$form.ShowDialog()
`);
 const unknown = await createLaunchSession({spawn, launcherPid: process.pid, timeoutMs: 10000});
 assert.ok(unknown); sessions.push(unknown); unknown.arm(2147483000);
 assert.equal(await unknown.close(), 'NOT_FOUND'); unknown.stop();
 for (const scenario of [{prompt:false}, {prompt:true}, {prompt:false,file:'C:\\Synthetic\\Example.Movie.mp4'}, {prompt:false,altF4:true}]) {
  const {prompt,file} = scenario;
  const session = await createLaunchSession({spawn, launcherPid: process.pid, target:{file}, timeoutMs: 10000});
  assert.ok(session, 'Native helper must compile and become ready'); sessions.push(session);
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', fixture, ...(prompt ? ['-Prompt'] : []), ...(scenario.altF4?['-HelperPid',String(session.helperPid)]:[])], {windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
  fixtures.push(child);
  const exit = once(child, 'exit');
  session.arm(file ? 0 : child.pid);
  await new Promise((resolve, reject) => {
   const timer = setTimeout(() => reject(Error('Fixture did not show')), 10000);
   child.stdout.on('data', data => {if(String(data).includes('SHOWN')){clearTimeout(timer);resolve();}});
   child.once('error', reject);
  });
  await delay(700);
  if(scenario.altF4){assert.equal(await session.input({action:'left'}),'INPUT_OK');const info=await session.describe();assert.ok(info.handle>0&&info.width>100&&info.height>100);let tapped=false;child.stdout.on('data',data=>{if(String(data).includes('TAPPED'))tapped=true;});assert.equal(await session.input({action:'screen-tap',x:.5,y:.5}),'INPUT_OK');await delay(150);assert.equal(tapped,true,'Normalized mirror input clicks only the tracked fixture');assert.equal(await session.input({action:'screen-scroll',x:.5,y:.5,dx:0,dy:-120}),'INPUT_OK');}
  const status = await session.close(scenario.altF4?'ALT_F4':'CLOSE');
  assert.equal(status, prompt ? 'PENDING' : 'CLOSED');
  if (prompt) {assert.equal(child.exitCode, null); assert.equal(await session.close(), 'CLOSED');}
  await exit; session.stop();
 }
 console.log('PASS real native launch identification, file-player title matching, normal close, refused close/retry, unmatched-window safety, focused arrow input and Alt-F4');
})().catch(error => {console.error(error.stack);process.exitCode=1;}).finally(() => {
 for(const session of sessions)session.stop();
 for(const child of fixtures)if(child.exitCode===null)child.kill();
});
