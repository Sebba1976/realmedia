'use strict';

// Verify composited video pixels, not merely audio/time telemetry, using disposable test windows.

if(!process.versions.electron){const {spawn}=require('node:child_process');const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(require('electron'),[__filename],{env,stdio:'inherit',windowsHide:true});child.on('exit',code=>{process.exitCode=code===0?0:1;});child.on('error',error=>{console.error(error);process.exitCode=1;});}
else{
 const {app,BrowserWindow,BaseWindow,screen,desktopCapturer}=require('electron'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{execFile}=require('node:child_process');
 const {createNativePlayer}=require('../electron/native-player.cjs');
 const output=path.resolve(__dirname,'../.drm-tools/video-surface-verification');app.setPath('userData',path.join(output,'profile'));const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));let main,player;const deadline=setTimeout(()=>app.exit(1),45000);
 app.whenReady().then(async()=>{
  await fs.mkdir(output,{recursive:true});const file=path.join(output,'Color-bars.mkv');
  await new Promise((resolve,reject)=>execFile(require('ffmpeg-static'),['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','smptebars=size=640x360:rate=24','-f','lavfi','-i','anullsrc=r=48000:cl=5.1','-t','24','-c:v','libaom-av1','-cpu-used','8','-crf','35','-c:a','libopus','-b:a','128k',file],{windowsHide:true},error=>error?reject(error):resolve()));
  main=new BrowserWindow({show:false,width:960,height:700,backgroundColor:'#772244',alwaysOnTop:true,webPreferences:{sandbox:true}});await main.loadURL('data:text/html,<body style="background:%23772244">Video surface verification</body>');main.setAlwaysOnTop(true,'screen-saver');main.show();main.focus();
  player=createNativePlayer({BrowserWindow,BaseWindow,screen:{getCursorScreenPoint:()=>({x:-10000,y:-10000})},getWindow:()=>main,executable:path.resolve(__dirname,'../vendor/mpv/mpv.exe'),logFile:path.join(output,'mpv.log'),emit(){}});
  await player.play({filename:file,id:'fixture',name:'AV1 color bars',audio:false});await delay(1200);
  if(process.env.RML_SURFACE_DEBUG){const host=BaseWindow.getAllWindows().find(win=>win!==main&&win.getParentWindow()===main);const handle=host.getNativeWindowHandle().readUInt32LE(0);const script=`Add-Type @'
using System;using System.Text;using System.Runtime.InteropServices;
public static class InspectVideo {public delegate bool E(IntPtr h,IntPtr l);[DllImport("user32.dll")]static extern bool EnumChildWindows(IntPtr h,E e,IntPtr l);[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);public static void Dump(IntPtr h){uint p;GetWindowThreadProcessId(h,out p);var s=new StringBuilder(200);GetClassName(h,s,200);Console.WriteLine(h+" visible="+IsWindowVisible(h)+" pid="+p+" class="+s);EnumChildWindows(h,(c,l)=>{uint cp;GetWindowThreadProcessId(c,out cp);var cs=new StringBuilder(200);GetClassName(c,cs,200);Console.WriteLine("child "+c+" visible="+IsWindowVisible(c)+" pid="+cp+" class="+cs);return true;},IntPtr.Zero);}}
'@
[InspectVideo]::Dump([IntPtr]${handle})`;console.log(await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-Command',script],{windowsHide:true},(error,stdout)=>error?reject(error):resolve(stdout))));}
  const display=screen.getDisplayMatching(main.getBounds());const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:display.size.width*display.scaleFactor,height:display.size.height*display.scaleFactor}});const image=sources.find(source=>source.display_id===String(display.id)).thumbnail;await fs.writeFile(path.join(output,'video.png'),image.toPNG());
  const bitmap=image.toBitmap(),size=image.getSize(),bounds=main.getContentBounds();let colors=0,samples=0;
  for(let iy=1;iy<5;iy++)for(let ix=1;ix<8;ix++){const x=Math.round((bounds.x-display.bounds.x+bounds.width*ix/8)/display.bounds.width*size.width),y=Math.round((bounds.y-display.bounds.y+(bounds.height-132)*iy/6)/display.bounds.height*size.height),offset=(y*size.width+x)*4;const values=[bitmap[offset],bitmap[offset+1],bitmap[offset+2]];if(Math.max(...values)-Math.min(...values)>60)colors++;samples++;}
  console.log(JSON.stringify({coloredSamples:colors,samples,state:player.state().playing,sourceChannels:player.state().sourceAudio?.['channel-count']}));assert.ok(colors>=10,'Actual desktop composition must contain colored video pixels');assert.equal(player.state().sourceAudio?.['channel-count'],6,'AV1 video and multichannel Opus decode together');
  const host=BaseWindow.getAllWindows().find(win=>win!==main&&win.getParentWindow()===main);
  await delay(4300);assert.equal(player.state().controlsVisible,false,'Five seconds of inactivity hides controls');assert.equal(host.getBounds().height,main.getContentBounds().height,'Video fills the former control strip');
  player.localInput();await delay(250);assert.equal(player.state().controlsVisible,true);assert.equal(host.getBounds().height,main.getContentBounds().height);
  player.remoteInput();await delay(250);await player.command({action:'pause'});await delay(250);assert.equal(player.state().controlsVisible,false,'Remote commands and playback telemetry keep the bar hidden');
  const touchScript=`Add-Type @'
using System;using System.Text;using System.Threading;using System.Runtime.InteropServices;
public static class ClickVideo {
 [StructLayout(LayoutKind.Sequential)]public struct Point{public int x,y;}
 [DllImport("user32.dll")]static extern IntPtr WindowFromPoint(Point p);
 [DllImport("user32.dll")]static extern bool IsChild(IntPtr parent,IntPtr child);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")]static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")]static extern bool GetCursorPos(out Point p);
 [DllImport("user32.dll")]static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr extra);
 public static bool Click(long host,long launcher,int x,int y){var child=WindowFromPoint(new Point{x=x,y=y});var name=new StringBuilder(100);GetClassName(child,name,100);if(child!=new IntPtr(host)&&child!=new IntPtr(launcher)&&!IsChild(new IntPtr(launcher),child)&&(!IsChild(new IntPtr(host),child)||name.ToString()!="mpv")){Console.WriteLine("Hit "+name+" child="+IsChild(new IntPtr(host),child));return false;}Point old;GetCursorPos(out old);try{SetCursorPos(x,y);mouse_event(2,0,0,0,UIntPtr.Zero);mouse_event(4,0,0,0,UIntPtr.Zero);Thread.Sleep(80);}finally{SetCursorPos(old.x,old.y);}return true;}
}
'@
[ClickVideo]::Click(${host.getNativeWindowHandle().readUInt32LE(0)},${main.getNativeWindowHandle().readUInt32LE(0)},${bounds.x+Math.round(bounds.width/2)},${bounds.y+Math.round(bounds.height/2)})`;
  const clicked=await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-Command',touchScript],{windowsHide:true},(error,stdout)=>error?reject(error):resolve(stdout)));console.log(clicked.trim());assert.ok(clicked.includes('True'),'Click only the verified native fixture');await delay(400);assert.equal(player.state().controlsVisible,true,'Native video tap reveals the controls');
  console.log('PASS AV1 video pixels, full-height video with five-second controls hide, local reveal, remote suppression and native video click reveal');
  player.stop();main.destroy();clearTimeout(deadline);app.exit(0);
 }).catch(error=>{console.error(error.stack);player?.stop();main?.destroy();clearTimeout(deadline);app.exit(1);});
}
