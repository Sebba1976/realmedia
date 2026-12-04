# Work on the desktop and laptop

GitHub is the shared source. Commit **and push** before leaving one computer; pull before editing on the other. A commit alone stays on that computer. Both computers can work over the Internet without sharing Wi-Fi or keeping the desktop running. Work offline if needed, then push before handing off.

## Prepare the Windows x64 laptop once

1. Install [Git for Windows](https://git-scm.com/install/windows). Keep Git Credential Manager enabled and allow Git from PowerShell/other software. It handles browser sign-in for GitHub on your first push; do not put passwords or tokens into scripts.
2. Install the **Node.js 24 x64 Windows installer**, matching this project's release workflow. Select version 24 on the [official Node download page](https://nodejs.org/en/download) if a newer major is offered. npm is included.
3. Install [Visual Studio Code](https://code.visualstudio.com/download) if needed. Open a new PowerShell terminal after installation so PATH is refreshed. No GitHub CLI, WinGet, administrator terminal or new GitHub repository is needed for this script.
4. Publish this setup change from the desktop using the commit/push commands supplied with it. The repository is already `https://github.com/Sebba1976/realmedia.git`; do not run SETUP-GITHUB.cmd again to create another repository.

Download the standalone setup script to Downloads on the laptop. It can clone the project even though the project is not on the laptop yet:

```powershell
Set-Location "$env:USERPROFILE\Downloads"
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/Sebba1976/realmedia/main/SETUP-LAPTOP.ps1" -OutFile ".\SETUP-LAPTOP.ps1"
notepad .\SETUP-LAPTOP.ps1
```

Review and close Notepad, then run it with your desired folder and commit identity. Replace the name/email examples with your own; your GitHub private noreply email is suitable. They identify commits, not your login:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\SETUP-LAPTOP.ps1 -Destination "$env:USERPROFILE\source\realmedia" -GitName "Sebastiaan" -GitEmail "YOUR-GITHUB-EMAIL"
```

ExecutionPolicy Bypass applies only to that process; it does not change your global policy. Alternatively copy SETUP-LAPTOP.ps1 from this desktop to Downloads and run the same command. The raw download exists only after this change has been pushed to main.

The script checks Git/Node 24 x64, clones main, sets only repository-local identity when supplied, runs npm ci, prepares the checksum-verified mpv runtime and runs npm run check. It never stages/commits/pushes files, configures GitHub policies, changes global Git credentials, or copies production app data. If interrupted, it leaves the checkout/tools in place for inspection and retry. Re-running accepts only a clean matching main checkout, refuses untracked/dirty files or local-only commits, and fast-forwards without merging/resetting. Dependencies are recreated from the lockfile; originals/media are untouched. Git authentication or protected-branch restrictions are not bypassed.

Preview without changing/downloading anything:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\SETUP-LAPTOP.ps1 -Destination "$env:USERPROFILE\source\realmedia" -Plan
```

`-SkipDependencies` prepares only the Git checkout; it deliberately skips npm/player/checks. For normal first setup, omit it. If Git or Node is missing, use the official installers above, reopen PowerShell, then retry. If an existing folder is refused, review it or choose a new dedicated folder; do not delete work to force setup through.

Open the project and start development:

```powershell
Set-Location "$env:USERPROFILE\source\realmedia"
code .
.\RUN-DEVELOPMENT.cmd
```

You can also use VS Code → File → Open Folder. The desktop's path remains `E:\TMP_PWA\real_media_launcher`; the laptop's path can differ. Read AGENTS.md and docs/DEV_LOG.md for project requirements and recent decisions. App development runs locally; BUILD-WINDOWS.cmd remains the optional installer build entry point.

## Before starting on either computer

Close any development app before reinstalling dependencies. First inspect git status. If there are source changes, save/commit them deliberately before switching branches or pulling. Existing personal notes need not be uploaded; do not stage them by accident.

For finished work shared on main:

```powershell
git status
git fetch origin
git switch main
git merge --ff-only origin/main
npm ci
npm run setup:player
.\RUN-DEVELOPMENT.cmd
```

Git can create local main from origin/main on the first switch if needed. These commands also work on the desktop after its current feature branch has been completed, committed and pushed. If fast-forward is refused, stop and reconcile the histories; do not force-push or reset. You can omit npm ci when package.json/package-lock.json have not changed and dependencies are already installed. The setup script itself is more conservative about untracked files than this manual Git workflow, so do not run it over the desktop's personal notes just to switch machines.

## Before leaving a computer

Use the exact file list supplied with each change. To stage modified tracked files without picking up unrelated new personal files:

```powershell
git status
git diff
git add -u
git diff --cached --stat
git commit -m "Describe the completed change"
git push origin HEAD:main
```

New source files also need staging explicitly, for example `git add -- scripts/new-helper.cjs`; use their actual names. Review everything staged before committing. On your first laptop push, complete GitHub's browser sign-in as Sebba1976 when prompted. If commit identity is missing, set it locally with `git config --local user.name "Your name"` and `git config --local user.email "Your email"`.

Do not switch computers until push succeeds. The next computer should show the same commit with `git log -1 --oneline` after pulling. GitHub's Windows app update workflow runs for main: a new app version builds/publishes an update, while an already-published version is left unchanged. Advancing the app iteration is required once per completed requested change, not for changing computers, cloning, pulling, checking or rebuilding. The agent normally includes that bump in its changes; do not repeat it.

## Hand off unfinished work without publishing it

Use a shared feature branch while a task is unfinished. On the first computer, before editing:

```powershell
git switch -c work/current-task
```

After reviewing/staging/committing the work, push that branch rather than main:

```powershell
git push -u origin HEAD
```

On the laptop, fetch and check out the same branch the first time:

```powershell
git fetch origin
git switch --track origin/work/current-task
```

If it already exists locally, use `git switch work/current-task` then `git pull --ff-only`. Commit and push with `git push` before switching back. Do not repeat `git switch -c` or `--track` for an existing local branch. Main-only release jobs do not publish feature-branch checkpoints. When the change is complete, test and merge the reviewed branch into main (or use a pull request), then push main. A pull request is optional unless repository protection requires it. Work on one computer at a time for the same branch; simultaneous edits can require a real merge.

## What stays separate

Git shares tracked source, lockfile, instructions and development logs. It does not transfer installed dependencies, dist installers, downloaded player tools, GitHub credentials, ignored API keys, media, app libraries/databases, local paths or phone pairing. Configure laptop media folders and personal app settings locally; export/import supported app settings only if you explicitly want the same library. Remote launcher IDs belong to each app profile—do not clone production app-data folders to make two PCs share an identity.

Keep each checkout in an ordinary local folder, not a OneDrive/Dropbox-synchronised working tree. Git handles source handoff; file-sync tools should not concurrently copy .git, node_modules or live app data. If both machines acquired different commits, fetch and inspect `git log --oneline --graph --all -12`, then reconcile deliberately. Never use force push, destructive reset or automatic cleanup to hide a failed handoff.

The fast-forward behavior follows the [official Git documentation](https://git-scm.com/docs/git-pull). No credentials are needed for this public clone; writes require your own authenticated GitHub account.
