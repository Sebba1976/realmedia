[CmdletBinding()]
param(
    [string]$Destination = (Join-Path $env:USERPROFILE 'source\realmedia'),
    [string]$GitName = '',
    [string]$GitEmail = '',
    [switch]$SkipDependencies,
    [switch]$Plan
)
$ErrorActionPreference = 'Stop'
$repository = 'https://github.com/Sebba1976/realmedia.git'

# Run tools with separate arguments and check exit codes; never stage, commit, push or reset files.

function Invoke-Tool {
    param([string]$File, [string[]]$CommandArgs, [switch]$Capture)
    $savedPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $lines = & $File @CommandArgs 2>&1
        $result = $LASTEXITCODE
    } finally { $ErrorActionPreference = $savedPreference }
    if ($result -ne 0) { throw "$File failed (exit $result): $($lines -join [Environment]::NewLine)" }
    if ($Capture) { return ($lines -join [Environment]::NewLine) }
    $lines | ForEach-Object { Write-Host $_ }
}

# Accept only this GitHub repository, including its equivalent SSH remote; reject embedded credentials.

function Test-ProjectRemote {
    param([string]$Remote)
    return $Remote -match '^(https://github\.com/Sebba1976/realmedia(?:\.git)?/?|git@github\.com:Sebba1976/realmedia(?:\.git)?)$'
}

try {
    $target = [IO.Path]::GetFullPath($Destination)
    if ($target.TrimEnd('\') -eq [IO.Path]::GetPathRoot($target).TrimEnd('\')) { throw 'Choose a dedicated project folder, not a drive root.' }
    if ($Plan) {
        Write-Host "Repository: $repository"
        Write-Host "Project: $target"
        Write-Host 'Plan: require Windows x64, Git and Node.js 24; clone main or fast-forward a clean matching main checkout; optionally set repository-local commit identity; npm ci; npm run setup:player; npm run check.'
        Write-Host 'No commands, downloads, credentials, app settings or filesystem changes were made.'
        exit 0
    }
    if ($env:OS -ne 'Windows_NT') { throw 'This setup targets a Windows x64 development laptop.' }
    foreach ($tool in @('git.exe', 'node.exe', 'npm.cmd')) {
        if (!(Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Missing $tool. Install Git for Windows and Node.js 24, reopen PowerShell, then retry. See docs/TWO-COMPUTERS.md." }
    }
    $nodeVersion = [version](Invoke-Tool 'node.exe' @('-p', 'process.versions.node') -Capture)
    if ($nodeVersion.Major -ne 24) { throw 'Use Node.js 24 for this project, matching the Windows release workflow.' }
    if ((Invoke-Tool 'node.exe' @('-p', 'process.arch') -Capture) -ne 'x64') { throw 'Use Windows x64 Node.js for the bundled playback runtime.' }

    # Existing folders are inspected before Git fetch/pull or dependency installation is allowed.

    $existing = Test-Path -LiteralPath $target
    if ($existing -and !(Test-Path -LiteralPath $target -PathType Container)) { throw 'The destination is a file. Choose another folder.' }
    $hasFiles = $existing -and @(Get-ChildItem -LiteralPath $target -Force).Count -gt 0
    if ($hasFiles) {
        $top = Invoke-Tool 'git.exe' @('-C', $target, 'rev-parse', '--show-toplevel') -Capture
        if (![string]::Equals([IO.Path]::GetFullPath($top), $target, [StringComparison]::OrdinalIgnoreCase)) { throw 'Destination must be the repository root, not a nested folder.' }
        $origin = Invoke-Tool 'git.exe' @('-C', $target, 'remote', 'get-url', 'origin') -Capture
        if (!(Test-ProjectRemote $origin)) { throw 'Destination belongs to another repository. It was not changed.' }
        $dirty = Invoke-Tool 'git.exe' @('-C', $target, 'status', '--porcelain', '--untracked-files=normal') -Capture
        if ($dirty) { throw 'Destination has local changes or untracked files. Review and save them first, or choose a new empty folder. Nothing was staged or discarded.' }
        $branch = Invoke-Tool 'git.exe' @('-C', $target, 'branch', '--show-current') -Capture
        if ($branch -ne 'main') { throw 'Existing checkout is not on main. Finish its current branch deliberately, or choose a new folder.' }
        Write-Host 'Updating the clean main checkout (fast-forward only)...'
        Invoke-Tool 'git.exe' @('-C', $target, 'fetch', 'origin')
        $ahead = Invoke-Tool 'git.exe' @('-C', $target, 'rev-list', '--count', 'origin/main..HEAD') -Capture
        if ([int]$ahead -gt 0) { throw 'This checkout has local commits not on origin/main. Push/reconcile them before setup; no merge or reset was performed.' }
        Invoke-Tool 'git.exe' @('-C', $target, 'merge', '--ff-only', 'origin/main')
    } else {
        Write-Host "Cloning main to $target ..."
        $parent = Split-Path -Parent $target
        if (!(Test-Path -LiteralPath $parent)) { [void](New-Item -ItemType Directory -Path $parent) }
        Invoke-Tool 'git.exe' @('clone', '--branch', 'main', '--', $repository, $target)
    }

    # Identity belongs to this checkout only. Git Credential Manager handles GitHub sign-in on first push.

    if ($GitName) { Invoke-Tool 'git.exe' @('-C', $target, 'config', '--local', 'user.name', $GitName) }
    if ($GitEmail) { Invoke-Tool 'git.exe' @('-C', $target, 'config', '--local', 'user.email', $GitEmail) }
    if (!$SkipDependencies) {
        Push-Location -LiteralPath $target
        try {
            Write-Host 'Installing locked dependencies...'
            Invoke-Tool 'npm.cmd' @('ci')
            Write-Host 'Preparing the verified native player...'
            Invoke-Tool 'npm.cmd' @('run', 'setup:player')
            Write-Host 'Running project checks...'
            Invoke-Tool 'npm.cmd' @('run', 'check')
        } finally { Pop-Location }
    }
    Write-Host ''
    Write-Host "Ready: $target"
    if ($SkipDependencies) { Write-Host 'Dependencies/checks were skipped. Run npm ci, npm run setup:player and npm run check before development.' }
    Write-Host 'Open this folder in VS Code, then run .\RUN-DEVELOPMENT.cmd.'
    Write-Host 'Before changing machines: review, commit AND push. On the other machine: git status, git fetch origin, git merge --ff-only origin/main (on main), then npm ci if dependencies changed.'
    Write-Host 'Media folders, app libraries, API keys, remote pairing and credentials are configured separately on each computer.'
} catch {
    Write-Host "Setup stopped: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
