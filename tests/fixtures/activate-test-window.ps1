param([long]$Window,[int]$ExpectedPid)
$ErrorActionPreference='Stop'

# Activate only the smoke test's own window, using the same bounded focus routine as the application.
# A failed activation stops the test rather than clicking an unrelated window or the Windows taskbar.

$source=Get-Content -LiteralPath (Join-Path $PSScriptRoot '../../electron/launch-session.ps1') -Raw
$match=[regex]::Match($source,"(?s)Add-Type @'\r?\n(.*?)\r?\n'@")
if(!$match.Success){throw 'Test activation source was not found'}
Add-Type -TypeDefinition $match.Groups[1].Value
$handle=[IntPtr]$Window
if(![LaunchWindow]::IsWindow($handle) -or [LaunchWindow]::Owner($handle) -ne $ExpectedPid){throw 'Test window identity changed'}
if(![LaunchWindow]::FocusTarget($handle) -or [LaunchWindow]::Owner([LaunchWindow]::GetForegroundWindow()) -ne $ExpectedPid){throw 'Could not activate the test window'}
