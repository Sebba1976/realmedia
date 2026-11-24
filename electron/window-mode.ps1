# Real Media Launcher - Windows window-mode helper (v0.5).
# Starts BEFORE the application, snapshots window handles and then watches for a new
# top-level window owned by the requested application. No elevated permissions.
param(
  [ValidateSet('maximized','fullscreen')][string]$Mode = 'maximized',
  [Parameter(Mandatory=$true)][string]$ProcessName
)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class RmlWindows {
  public delegate bool EnumProc(IntPtr hwnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc callback, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd, int command);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr info);
  public static IntPtr[] Windows() {
    var found = new System.Collections.Generic.List<IntPtr>();
    EnumWindows((hwnd, unused) => { if(IsWindowVisible(hwnd)) found.Add(hwnd); return true; }, IntPtr.Zero);
    return found.ToArray();
  }
  public static void F11() {
    keybd_event(0x7A,0,0,UIntPtr.Zero);
    keybd_event(0x7A,0,2,UIntPtr.Zero);
  }
}
'@
$existing = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($handle in [RmlWindows]::Windows()) { [void]$existing.Add($handle.ToInt64().ToString()) }
[Console]::Out.WriteLine('READY')
[Console]::Out.Flush()
$line = [Console]::ReadLine()
if ($null -eq $line -or $line -notmatch '^\d+$') { exit 2 }
$targetPid = [int]$line
$expected = [System.IO.Path]::GetFileNameWithoutExtension($ProcessName)
# chrome_proxy.exe hands off its window to chrome.exe, often an existing process.
if ($expected -ieq 'chrome_proxy') { $expected = 'chrome' }
$deadline = [DateTime]::UtcNow.AddSeconds(18)
$found = [IntPtr]::Zero
while ([DateTime]::UtcNow -lt $deadline) {
  foreach ($handle in [RmlWindows]::Windows()) {
    if ($existing.Contains($handle.ToInt64().ToString())) { continue }
    [uint32]$ownerPid = 0
    [void][RmlWindows]::GetWindowThreadProcessId($handle, [ref]$ownerPid)
    try {
      $owner = Get-Process -Id $ownerPid -ErrorAction Stop
      if ($owner.Id -eq $targetPid -or $owner.ProcessName -ieq $expected) {
        $found = $handle
        break
      }
    } catch { }
  }
  if ($found -ne [IntPtr]::Zero) { break }
  Start-Sleep -Milliseconds 200
}
if ($found -eq [IntPtr]::Zero) { [Console]::Out.WriteLine('NOT_FOUND'); exit 3 }
[RmlWindows]::ShowWindow($found, 3) | Out-Null
[RmlWindows]::BringWindowToTop($found) | Out-Null
if ($Mode -eq 'fullscreen') {
  # F11 works in Chrome/Edge and some media players; applications may ignore it.
  [void][RmlWindows]::SetForegroundWindow($found)
  Start-Sleep -Milliseconds 450
  if ([RmlWindows]::GetForegroundWindow() -eq $found) { [RmlWindows]::F11() }
  else { [Console]::Out.WriteLine('FOCUS_DENIED') }
}
[Console]::Out.WriteLine('APPLIED')
[Console]::Out.Flush()
# Watch the actual window, not chrome_proxy.exe (which may exit immediately).
while ([RmlWindows]::IsWindow($found)) { Start-Sleep -Milliseconds 500 }
[Console]::Out.WriteLine('CLOSED')
