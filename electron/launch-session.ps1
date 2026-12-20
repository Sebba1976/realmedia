param([int]$LauncherPid)
$ErrorActionPreference = 'Stop'

# Identify the launched window and ask it to close normally; never kill a process tree.

Add-Type @'
using System;
using System.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Collections.Concurrent;
using System.Threading;
using System.Runtime.InteropServices;
public static class LaunchWindow {
 static ConcurrentQueue<string> commands=new ConcurrentQueue<string>();
 public static void ReadCommands() {var thread=new Thread(()=>{string line;while((line=Console.ReadLine())!=null)commands.Enqueue(line);commands.Enqueue("STOP");});thread.IsBackground=true;thread.Start();}
 public static string Next() {string line;return commands.TryDequeue(out line)?line:null;}
 public delegate bool EnumProc(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr h, EnumProc cb, IntPtr l);
 [DllImport("shlwapi.dll", CharSet=CharSet.Unicode)] public static extern uint AssocQueryString(uint flags, uint query, string assoc, string extra, StringBuilder output, ref uint size);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 [StructLayout(LayoutKind.Sequential)]public struct Rect{public int left,top,right,bottom;}
 [StructLayout(LayoutKind.Sequential)]struct Point{public int x,y;}
 [DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out Rect r);
 [DllImport("user32.dll")]static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
 [DllImport("user32.dll")]static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")]static extern IntPtr WindowFromPoint(Point p);
 [DllImport("user32.dll")]static extern IntPtr GetAncestor(IntPtr h,uint f);
 public static Rect Bounds(IntPtr h){SetThreadDpiAwarenessContext(new IntPtr(-4));Rect r;if(!GetWindowRect(h,out r))throw new Exception("Window unavailable");return r;}

 // Absolute mirror input must land on the same tracked window, never a window covering it.

 public static void ScreenInput(IntPtr h,string action,double x,double y,int dx,int dy){var r=Bounds(h);var p=new Point{x=r.left+(int)(Math.Max(0,Math.Min(1,x))*(r.right-r.left-1)),y=r.top+(int)(Math.Max(0,Math.Min(1,y))*(r.bottom-r.top-1))};if(GetAncestor(WindowFromPoint(p),2)!=h)throw new Exception("Target is covered");if(!SetCursorPos(p.x,p.y))throw new Exception("Pointer denied");if(action=="screen-tap")Inject("click",0,0);else{if(dy!=0)Inject("scroll",0,dy);if(dx!=0){var input=new[]{new Input{data=new Data{mouse=new Mouse{data=unchecked((uint)-dx),flags=0x1000}}}};if(SendInput(1,input,Marshal.SizeOf(typeof(Input)))!=1)throw new Exception("Windows input denied");}}}
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int command);
 [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
 [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from,uint to,bool attach);
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 public static bool ControlWindow(IntPtr h){Rect r;return IsWindowVisible(h)&&IsWindowEnabled(h)&&(IsIconic(h)||GetWindowRect(h,out r)&&r.right-r.left>=100&&r.bottom-r.top>=80);}

 // A remote request is not a local keystroke, so a background helper may lack foreground activation rights.
 // Attach only responsive input queues briefly, detach in finally, then verify the original tracked target again.

 public static bool FocusTarget(IntPtr h) {
  if(!IsWindow(h)||!IsWindowEnabled(h))return false;
  if(IsIconic(h))ShowWindow(h,9);
  if(GetForegroundWindow()==h)return true;
  SetForegroundWindow(h);
  for(int n=0;n<4;n++){if(GetForegroundWindow()==h)return true;Thread.Sleep(25);}
  var foreground=GetForegroundWindow();if(foreground==IntPtr.Zero||IsHungAppWindow(h)||IsHungAppWindow(foreground))return false;
  foreach(int key in new[]{16,17,18,91,92})if((GetAsyncKeyState(key)&0x8000)!=0)return false;
  uint ignored,caller=GetCurrentThreadId(),front=GetWindowThreadProcessId(foreground,out ignored),target=GetWindowThreadProcessId(h,out ignored);
  bool attachedFront=false,attachedTarget=false;
  try{
   if(front!=caller)attachedFront=AttachThreadInput(caller,front,true);
   if(target!=caller&&target!=front)attachedTarget=AttachThreadInput(caller,target,true);
   BringWindowToTop(h);SetForegroundWindow(h);
  }finally{
   if(attachedTarget)AttachThreadInput(caller,target,false);
   if(attachedFront)AttachThreadInput(caller,front,false);
  }
  for(int n=0;n<12;n++){if(GetForegroundWindow()==h)return true;Thread.Sleep(25);}return false;
 }
 [StructLayout(LayoutKind.Sequential)] public struct Mouse {public int x,y;public uint data,flags,time;public UIntPtr extra;}
 [StructLayout(LayoutKind.Sequential)] public struct Key {public ushort code,scan;public uint flags,time;public UIntPtr extra;}
 [StructLayout(LayoutKind.Explicit)] public struct Data {[FieldOffset(0)]public Mouse mouse;[FieldOffset(0)]public Key key;}
 [StructLayout(LayoutKind.Sequential)] public struct Input {public uint type;public Data data;}
 [DllImport("user32.dll",SetLastError=true)] static extern uint SendInput(uint n, Input[] input, int size);
 static Input Keyboard(ushort code,bool up) {return new Input{type=1,data=new Data{key=new Key{code=code,flags=up?2u:0u}}};}
 public static void Inject(string action,int x,int y) {
  Input[] input;
  if(action=="home") input=new[]{Keyboard(18,false),Keyboard(115,false),Keyboard(115,true),Keyboard(18,true)};
  else if(action=="browserBack") input=new[]{Keyboard(18,false),Keyboard(37,false),Keyboard(37,true),Keyboard(18,true)};
  else if(action=="move"||action=="scroll") input=new[]{new Input{type=0,data=new Data{mouse=new Mouse{x=action=="move"?x:0,y=action=="move"?y:0,data=action=="scroll"?unchecked((uint)y):0,flags=action=="move"?1u:0x800u}}}};
  else if(action=="click") input=new[]{new Input{data=new Data{mouse=new Mouse{flags=2}}},new Input{data=new Data{mouse=new Mouse{flags=4}}}};
  else {ushort key;switch(action){case "volume-up":key=175;break;case "volume-down":key=174;break;case "play-pause":key=179;break;case "up":key=38;break;case "down":key=40;break;case "left":key=37;break;case "right":key=39;break;case "ok":key=13;break;case "back":key=27;break;default:throw new Exception("Unsupported input");} input=new[]{Keyboard(key,false),Keyboard(key,true)};}
  if(SendInput((uint)input.Length,input,Marshal.SizeOf(typeof(Input)))!=input.Length){if(action=="home"||action=="browserBack")SendInput(1,new[]{Keyboard(18,true)},Marshal.SizeOf(typeof(Input)));throw new Exception("Windows input denied");}
 }
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 [DllImport("user32.dll", SetLastError=true)] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
 public static long[] Windows() {
  var list=new List<long>(); EnumWindows((h,l)=>{if(IsWindowVisible(h))list.Add(h.ToInt64());return true;},IntPtr.Zero);return list.ToArray();
 }
 public static int Owner(IntPtr h) {uint p;GetWindowThreadProcessId(h,out p);return (int)p;}
 public static string Title(IntPtr h) {var s=new StringBuilder(1024);GetWindowText(h,s,s.Capacity);return s.ToString();}
 public static string Association(string ext) {uint size=4096;var s=new StringBuilder((int)size);return AssocQueryString(0,2,ext,null,s,ref size)==0?s.ToString():"";}
 public static string[] Paths(IntPtr h) {
  var list=new List<string>();EnumProc add=(child,l)=>{try{list.Add(Process.GetProcessById(Owner(child)).MainModule.FileName);}catch{}return true;};
  add(h,IntPtr.Zero);EnumChildWindows(h,add,IntPtr.Zero);return list.ToArray();
 }
}
'@
$before = @{}
foreach ($handle in [LaunchWindow]::Windows()) { $before[$handle] = $true }
[Console]::WriteLine('READY')
$line = [Console]::ReadLine()
if (!$line) { exit }
$config = $line | ConvertFrom-Json
# Embedded web apps use a focus-only helper pinned to the launcher's own native window.
# This route accepts directions only and can never close a window, click, or send arbitrary keys.

if ($config.navigationWindow) {
 $navigationWindow=[IntPtr]([long]$config.navigationWindow)
 if(![LaunchWindow]::IsWindow($navigationWindow) -or [LaunchWindow]::Owner($navigationWindow) -ne $LauncherPid){exit}
 while ($null -ne ($navigationLine=[Console]::ReadLine())) {
  if($navigationLine -eq 'STOP'){break}
  try {
   if(!$navigationLine.StartsWith('INPUT ')){throw 'Unsupported navigation'}
   $navigation=$navigationLine.Substring(6)|ConvertFrom-Json
   if($navigation.spatial -ne $true -or $navigation.action -notin @('up','down','left','right')){throw 'Unsupported navigation'}
   if(![LaunchWindow]::IsWindow($navigationWindow) -or [LaunchWindow]::Owner($navigationWindow) -ne $LauncherPid){throw 'Window changed'}
   if(!(Get-Command Move-TvItem -ErrorAction SilentlyContinue)){. (Join-Path $PSScriptRoot 'tv-navigation.ps1')}
   if(Move-TvItem $navigationWindow $navigation.action $true){[Console]::WriteLine('INPUT_OK')}else{[Console]::WriteLine('INPUT_FALLBACK')}
  } catch {[Console]::WriteLine('INPUT_FALLBACK')}
 }
 exit
}
# A dedicated private session can send only media keys without focusing or tracking another app window.

if ($config.systemMedia) {
 while ($null -ne ($mediaLine = [Console]::ReadLine())) {
  if ($mediaLine -eq 'STOP') { break }
  try {
   if (!$mediaLine.StartsWith('INPUT ')) { throw 'Unsupported command' }
   $mediaAction = ($mediaLine.Substring(6) | ConvertFrom-Json).action
   if ($mediaAction -notin @('volume-up','volume-down','play-pause')) { throw 'Unsupported media key' }
   [LaunchWindow]::Inject($mediaAction,0,0)
   [Console]::WriteLine('INPUT_OK')
  } catch { [Console]::WriteLine('DENIED') }
 }
 exit
}
$associatedExe = if ($config.file) { [LaunchWindow]::Association([IO.Path]::GetExtension($config.file)) } elseif ($config.protocol) { [LaunchWindow]::Association($config.protocol) } else { '' }
$target = [IntPtr]::Zero
$ownerId = 0
$startedTicks = 0
$deadline = [DateTime]::UtcNow.AddSeconds(20)
[LaunchWindow]::ReadCommands()

# Match the foreground or a new window belonging to the requested item, then freeze its identity.

while ($true) {
 if ($target -eq [IntPtr]::Zero -and [DateTime]::UtcNow -lt $deadline) {
  $foreground = [LaunchWindow]::GetForegroundWindow()
  $allWindows=@([LaunchWindow]::Windows())
  $candidates = @($foreground.ToInt64()) + @($allWindows | Where-Object { !$before.ContainsKey($_) -and $_ -ne $foreground.ToInt64() }) + @($allWindows | Where-Object { $before.ContainsKey($_) -and $_ -ne $foreground.ToInt64() })
  foreach ($handle in $candidates) {
  $candidate = [IntPtr]$handle
  if(![LaunchWindow]::ControlWindow($candidate)){continue}
  $candidateId = [LaunchWindow]::Owner($candidate)
  if ($candidateId -gt 0 -and $candidateId -ne $LauncherPid -and $candidateId -ne $PID) {
   $proc = Get-Process -Id $candidateId -ErrorAction SilentlyContinue
   if ($proc -and $proc.ProcessName -notin @('explorer','ShellExperienceHost','StartMenuExperienceHost','SearchHost','dwm') -and ($proc.ProcessName -notin @('powershell','pwsh') -or $candidateId -eq $config.pid -or $config.file)) {
    $title = [LaunchWindow]::Title($candidate)
    $matches = $candidateId -eq $config.pid -and $config.pid -gt 0
    if ($config.executable -and [IO.Path]::GetExtension($config.executable) -eq '.exe') {
     $matches = $matches -or ($proc.Path -and $proc.Path -ieq $config.executable)
    }
    if ($config.family) {
     foreach ($appPath in [LaunchWindow]::Paths($candidate)) { $matches = $matches -or $appPath.IndexOf('\WindowsApps\' + $config.family + '_', [StringComparison]::OrdinalIgnoreCase) -ge 0 }
    }
    if ($associatedExe) { $matches = $matches -or ($proc.Path -and $proc.Path -ieq $associatedExe) }
    if ($config.file) { $matches = $matches -or ($title.IndexOf([IO.Path]::GetFileName($config.file), [StringComparison]::OrdinalIgnoreCase) -ge 0) }
    if ($config.browser -and ($candidate -eq $foreground -or !$before.ContainsKey($handle))) { $matches = $matches -or $proc.ProcessName -in @('msedge','chrome','firefox','brave','opera','vivaldi') }
    # A new unrelated window is never sufficient evidence of a launch match.
    if ($matches) {
     $target = $candidate; $ownerId = $candidateId; $startedTicks = $proc.StartTime.ToUniversalTime().Ticks
     [Console]::WriteLine('TRACKED')
     break
    }
   }
  }
  }
 }
 $command = [LaunchWindow]::Next()
 if ($command) {
  if ($command -eq 'STOP') { exit }
  if ($command -eq 'INFO') {
   try {
    $current=Get-Process -Id $ownerId -ErrorAction SilentlyContinue
    if($target -eq [IntPtr]::Zero -or ![LaunchWindow]::IsWindow($target) -or !$current -or [LaunchWindow]::Owner($target) -ne $ownerId -or $current.StartTime.ToUniversalTime().Ticks -ne $startedTicks){throw 'Unavailable'}
    $rect=[LaunchWindow]::Bounds($target)
    [Console]::WriteLine('WINDOW '+(@{handle=$target.ToInt64();width=$rect.right-$rect.left;height=$rect.bottom-$rect.top}|ConvertTo-Json -Compress))
   } catch {[Console]::WriteLine('NOT_FOUND')}
  }
  if ($command.StartsWith('INPUT ')) {
   try {
    $current=Get-Process -Id $ownerId -ErrorAction SilentlyContinue
    if ($target -eq [IntPtr]::Zero -or ![LaunchWindow]::IsWindow($target) -or !$current -or [LaunchWindow]::Owner($target) -ne $ownerId -or $current.StartTime.ToUniversalTime().Ticks -ne $startedTicks) { throw 'Target unavailable' }
    [void][LaunchWindow]::FocusTarget($target)
    if ([LaunchWindow]::Owner([LaunchWindow]::GetForegroundWindow()) -ne $ownerId) { throw 'Target not focused' }
    $inputData=$command.Substring(6) | ConvertFrom-Json
    # TV arrows use accessible item geometry; unsupported screens keep their original app keys.

    if($inputData.spatial -eq $true -and $inputData.action -in @('up','down','left','right')) {
     try {
      if (!(Get-Command Move-TvItem -ErrorAction SilentlyContinue)) { . (Join-Path $PSScriptRoot 'tv-navigation.ps1') }
      if(Move-TvItem $target $inputData.action ([bool]$config.browser)) { [Console]::WriteLine('INPUT_OK'); continue }
     } catch { }
    }
    if($inputData.action -eq 'back' -and $config.browser) { $inputData.action='browserBack' }
    $moveX=[Math]::Max(-200,[Math]::Min(200,[int]$inputData.dx));$moveY=[Math]::Max(-200,[Math]::Min(200,[int]$inputData.dy))
    if($inputData.action -in @('screen-tap','screen-scroll')){[LaunchWindow]::ScreenInput($target,$inputData.action,[double]$inputData.x,[double]$inputData.y,$moveX,$moveY)}else{[LaunchWindow]::Inject($inputData.action,$moveX,$moveY)}
    [Console]::WriteLine('INPUT_OK')
   } catch {
    $reason=switch -Exact ($_.Exception.Message) {'Target unavailable' {'TARGET_UNAVAILABLE'} 'Target not focused' {'FOCUS_DENIED'} default {'INPUT_BLOCKED'}}
    [Console]::WriteLine($reason)
   }
  }
  if ($command -eq 'CLOSE' -or $command -eq 'ALT_F4') {
   if ($target -eq [IntPtr]::Zero) { [Console]::WriteLine('NOT_FOUND') }
   else {
    $current = Get-Process -Id $ownerId -ErrorAction SilentlyContinue
    if (![LaunchWindow]::IsWindow($target) -or !$current -or [LaunchWindow]::Owner($target) -ne $ownerId -or $current.StartTime.ToUniversalTime().Ticks -ne $startedTicks) {
     [Console]::WriteLine('CLOSED'); exit
    }
    $sent=$false
    if($command -eq 'ALT_F4') {
     [void][LaunchWindow]::FocusTarget($target)
     if([LaunchWindow]::Owner([LaunchWindow]::GetForegroundWindow()) -eq $ownerId) { try { [LaunchWindow]::Inject('home',0,0);$sent=$true } catch {} }
    } else { $sent=[LaunchWindow]::PostMessage($target, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) }
    if (!$sent) { [Console]::WriteLine('DENIED') }
    else {
     $closingDeadline = [DateTime]::UtcNow.AddMilliseconds(1800)
     while ([LaunchWindow]::IsWindow($target) -and [DateTime]::UtcNow -lt $closingDeadline) { Start-Sleep -Milliseconds 50 }
     if (![LaunchWindow]::IsWindow($target)) { [Console]::WriteLine('CLOSED'); exit }
     [Console]::WriteLine('PENDING')
    }
   }
  }
 }
 Start-Sleep -Milliseconds 100
}
