param([long]$HostWindow,[int]$VideoPid,[int]$LauncherPid)
$ErrorActionPreference='Stop'

# Electron's compositor creates another child HWND. Keep only our mpv child above it.
# No foreground activation, global window changes or process termination are performed.

Add-Type @'
using System;using System.Text;using System.Threading;using System.Runtime.InteropServices;
public static class VideoStack {
 public delegate bool EnumProc(IntPtr h,IntPtr l);
 [DllImport("user32.dll")]public static extern bool IsWindow(IntPtr h);
 [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")]static extern bool EnumChildWindows(IntPtr h,EnumProc callback,IntPtr l);
 [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint command);
 [DllImport("user32.dll")]static extern bool ShowWindow(IntPtr h,int command);
 [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
 [DllImport("dwmapi.dll")]static extern int DwmSetWindowAttribute(IntPtr h,int attribute,ref uint value,int size);
 [DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int attribute,out uint value,int size);
 public static void RemoveBorder(IntPtr host){uint value;uint none=0xfffffffe;if(DwmGetWindowAttribute(host,34,out value,4)==0&&value!=none)DwmSetWindowAttribute(host,34,ref none,4);uint square=1;if(DwmGetWindowAttribute(host,33,out value,4)==0&&value!=square)DwmSetWindowAttribute(host,33,ref square,4);}
 public static int Owner(IntPtr h){uint p;GetWindowThreadProcessId(h,out p);return (int)p;}
 public static IntPtr Find(IntPtr parent,int pid){IntPtr result=IntPtr.Zero;EnumChildWindows(parent,(h,l)=>{var name=new StringBuilder(100);GetClassName(h,name,100);if(name.ToString()=="Intermediate D3D Window"&&IsWindowVisible(h))ShowWindow(h,0);if(Owner(h)==pid&&name.ToString()=="mpv")result=h;return true;},IntPtr.Zero);return result;}
 public static void Raise(IntPtr child){if(GetWindow(child,3)!=IntPtr.Zero)SetWindowPos(child,IntPtr.Zero,0,0,0,0,0x0013);}

 // Embedded native windows can route promoted touch to the host instead of mpv.
 // Observe only left presses over this visible player; never consume or record input.

 [StructLayout(LayoutKind.Sequential)]struct Point{public int x,y;}
 [StructLayout(LayoutKind.Sequential)]struct Rect{public int left,top,right,bottom;}
 [StructLayout(LayoutKind.Sequential)]struct Message{public IntPtr window;public uint message;public UIntPtr w;public IntPtr l;public uint time;public Point point;public uint extra;}
 delegate IntPtr MouseProc(int code,IntPtr message,IntPtr data);
 [DllImport("user32.dll")]static extern IntPtr SetWindowsHookEx(int type,MouseProc callback,IntPtr module,uint thread);
 [DllImport("user32.dll")]static extern IntPtr CallNextHookEx(IntPtr hook,int code,IntPtr w,IntPtr l);
 [DllImport("user32.dll")]static extern bool UnhookWindowsHookEx(IntPtr hook);
 [DllImport("user32.dll")]static extern int GetMessage(out Message message,IntPtr window,uint min,uint max);
 [DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr window,out Rect rect);
 [DllImport("user32.dll")]static extern IntPtr WindowFromPoint(Point point);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr GetModuleHandle(string name);
 [DllImport("user32.dll")]static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
 static MouseProc inputCallback;
 public static void Listen(IntPtr host,int launcher,int video){var thread=new Thread(()=>{SetThreadDpiAwarenessContext(new IntPtr(-4));IntPtr hook=IntPtr.Zero;inputCallback=(code,w,l)=>{if(code>=0&&w.ToInt64()==0x201&&IsWindowVisible(host)){var point=new Point{x=Marshal.ReadInt32(l),y=Marshal.ReadInt32(l,4)};Rect rect;if(GetWindowRect(host,out rect)&&point.x>=rect.left&&point.x<rect.right&&point.y>=rect.top&&point.y<rect.bottom){int owner=Owner(WindowFromPoint(point));if(owner==launcher||owner==video)Console.WriteLine("LOCAL");}}return CallNextHookEx(hook,code,w,l);};hook=SetWindowsHookEx(14,inputCallback,GetModuleHandle(null),0);try{Message message;while(GetMessage(out message,IntPtr.Zero,0,0)>0){}}finally{if(hook!=IntPtr.Zero)UnhookWindowsHookEx(hook);}});thread.IsBackground=true;thread.Start();}
}
'@
$hostHandle=[IntPtr]$HostWindow

# Suppress Windows 11's compositor outline and rounded corners on this video host only.
# Older Windows versions may ignore unsupported attributes; the frameless host still works.

[VideoStack]::RemoveBorder($hostHandle)
[VideoStack]::Listen($hostHandle,$LauncherPid,$VideoPid)
$reported=$false
while([VideoStack]::IsWindow($hostHandle) -and [VideoStack]::Owner($hostHandle) -eq $LauncherPid){
 [VideoStack]::RemoveBorder($hostHandle)
 $child=[VideoStack]::Find($hostHandle,$VideoPid)
 if($child -ne [IntPtr]::Zero){[VideoStack]::Raise($child);if(!$reported){[Console]::WriteLine('READY');$reported=$true}}
 Start-Sleep -Milliseconds 150
}
