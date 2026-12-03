# Set up GitHub for Real Media Launcher updates

Use a single public GitHub repository for the simplest setup. You can choose its name; `real-media-launcher` is the suggested default. Public visibility exposes the committed source and Git history. Review them before publishing. Ignoring a secret file does not remove anything already committed to history.

## If you are creating the repository on github.com now

Use these settings:

| Setting | Value |
| --- | --- |
| Owner | Your GitHub account, or an organisation where you can create/administer repositories |
| Repository name | `real-media-launcher`, or your chosen name without a `.git` suffix |
| Description | Windows media launcher with in-app updates |
| Visibility | **Public** for the current updater's public release feed |
| Add a README | **Unchecked** |
| Add .gitignore | **None / unchecked**; this project already has its own |
| Choose a licence | **None during creation**; do not initialise an extra commit/file |
| Default branch | **main**; the script sets it after the first push |

Create it empty. The setup script can reuse an empty public repository with the chosen owner/name. If you have not created it yet, let the script create it. An unrelated non-empty repository is refused; the script never merges unrelated history, deletes a repository or force-pushes. If you need private source, use the separate public release-repository arrangement in UPDATES.md instead of this single-public-repository script.

## Prepare the local files

Close Real Media Launcher so it will reload the saved update source on its next start. Install Git and Node.js 24 LTS if they are not already available. The script finds an existing GitHub CLI even if PATH has not refreshed. If none is available, it offers installation, tries WinGet when usable, and falls back to GitHub's official portable ZIP with SHA-256 verification. The portable copy stays in this project's ignored .drm-tools/github-cli folder, without administrator access or system PATH changes. The manual alternative is https://cli.github.com/.

Review the current app changes in VS Code and the terminal:

```powershell
cd E:\TMP_PWA\real_media_launcher
git status
git diff
git diff --cached
```

Commit the reviewed project changes before running setup. Include the new setup script/guide, the workflow and all app files needed for this iteration. The current workspace has changes from previous iterations already staged; review those too. The setup script refuses pending tracked changes and requires the release files to be committed. It never stages or commits files, and it does not upload untracked personal notes, old patches, installers, credentials or media files. Already tracked files and history are included in a Git push, so review those deliberately.

For the currently supplied changes, after that review:

```powershell
git add -u
git add -- SETUP-GITHUB.cmd scripts/setup-github.cjs scripts/github-cli.cjs tests/github-setup.test.cjs tests/github-cli.test.cjs docs/GITHUB-SETUP.md
git diff --cached --stat
git commit -m "feat: add GitHub setup automation and portable CLI fallback in 0.15.4"
```

`git add -u` includes all modified tracked files, including any AGENTS.md changes. Review the staged list before committing; untracked personal files are not included. Do not make this commit again if the changes are already committed and the tracked working tree is clean.

If Git asks for your name/email when committing, configure the identity you want on those commits with `git config --local user.name` and `git config --local user.email`. Your GitHub profile's private noreply address can be used for email. This is commit identity, separate from browser authentication.

## Run automatic setup

From this project's PowerShell terminal:

```powershell
.\SETUP-GITHUB.cmd
```

Or supply the owner and repository name up front:

```powershell
.\SETUP-GITHUB.cmd --owner YOUR-GITHUB-USERNAME --name real-media-launcher
```

The script:

1. Checks that the app's tracked/release files are committed.
2. Finds GitHub CLI (PATH, standard install locations, or its cached portable copy), or offers WinGet/official portable installation.
3. Reuses its authenticated GitHub account, or opens GitHub's browser login. Complete the browser/device-code authorisation using your account. Browser authentication is requested explicitly; terminal Git-helper configuration prompts are suppressed for this sign-in. Setup configures the repository-local helper after CONNECT. The CLI requests `repo` and `workflow` access for repository setup and workflow-file pushes.
4. Lets you choose the owner and name. An existing `origin` pointing somewhere else is refused.
5. Shows the exact public repository, committed revision, branch destination and app settings folder. Type **CONNECT** only after reviewing this preview.
6. Creates/reuses the empty public repository, configures its Actions permissions, connects `origin`, and pushes the current committed revision to remote **main**. It keeps your local branch name and does not force-push.
7. Sets GitHub's default branch to main, saves the update source and requests the initial Windows release workflow.

Authentication is handled by GitHub CLI. The script does not ask for your GitHub password, accept a token command-line argument, print a token or put credentials in the repository/app. GitHub CLI manages its own login storage. The script configures its GitHub credential helper in this repository's local Git config only, preserving other repositories' Git credential-helper configuration. A portable copy need not be added to system PATH. Existing session tokens are used through the CLI; if they are invalid, correct that terminal's authentication first. If an older login cannot push workflow files, refresh it with `gh auth refresh --hostname github.com --scopes repo,workflow` and authorise in the browser.

An offline preview is also available. It performs no installation, sign-in, Git commands, network calls or settings writes:

```powershell
.\SETUP-GITHUB.cmd --dry-run --owner YOUR-GITHUB-USERNAME --name real-media-launcher
```

## If WinGet fails or reports no package identity

This is a Windows package-manager launch/install problem, before GitHub sign-in. The updated setup detects it and uses the official portable CLI. It does not reset WinGet sources, repair Windows packages, request elevation, or treat this as an account/password failure. Downloads are restricted to GitHub's CLI releases and verified against their published SHA-256 checksums before extraction/execution. Archive paths are checked, and a failed verification cannot replace the cached CLI.

The CLI-only bootstrap can also be run separately; it does not authenticate, alter Git remotes, push code or change app settings:

```powershell
node scripts/github-cli.cjs
```

It prints the full executable path. For this repository, after committing the reviewed fix, retry:

```powershell
.\SETUP-GITHUB.cmd --owner Sebba1976 --name realmedia
```

The script discovers the portable copy automatically. A bare `gh` command in another terminal may still be unavailable because system PATH was deliberately not changed. Use the printed executable path for manual GitHub CLI commands. Restarting the app is still required after the setup later saves its source URL.

## Repository settings applied by the script

For a new/empty dedicated repository, under Settings → Actions → General, the script enables Actions with GitHub-owned actions allowed. The workflow uses `actions/checkout` and `actions/setup-node`, so third-party action permissions are unnecessary. The default workflow token is read-only; the release workflow itself explicitly requests `contents: write` to upload releases. GitHub Actions approving pull requests remains disabled. No personal access token or extra Actions secret is needed for the same public source/release repository: GitHub provides its built-in GITHUB_TOKEN automatically.

An existing non-empty matching project keeps its current Actions policies. Organisation rules may require an administrator to permit the required actions or publishing. The script reports permission errors and does not try to bypass those policies. Branch protection is not added by this setup; pre-existing rules may reject the initial push.

## Find the exact URL for the app

After successful connection, your exact URL is printed and saved in:

```text
E:\TMP_PWA\real_media_launcher\local-config\github-update-source.txt
```

That per-machine reference is ignored by Git. For a repository called `real-media-launcher` owned by your account, the app source is `https://github.com/YOUR-GITHUB-USERNAME/real-media-launcher` — without `.git` and without `/releases`.

The script also saves that URL in the selected Windows profile's `app-updates.json`, preserving its existing startup-check preference and other fields. If both product-name and package-name profile folders exist, it asks which to use. An existing different source is backed up before replacement. The script never changes the library database, PINs, paired devices, media folders or files. Restart the app, then open Menu → App updates to verify the URL and optionally enable startup checks.

Wait for Actions → **Windows app update** to finish successfully. Its completed release appears under the repository's Releases page. If initial dispatch could not start, open Actions, select Windows app update and Run workflow on **main**. The script prints that situation explicitly and returns an unsuccessful completion code; it does not claim the release was started.

If the installed app has no App updates menu yet, install the Setup edition from the first completed release once. Later versions can then be downloaded and installed from within the app. Portable copies use manual release downloads.

## Future changes and recovery

Advance the iteration once per completed app change as required by AGENTS.md; repeat checks/builds do not advance it. Commit the reviewed app/version changes, then push from the local branch used by setup:

```powershell
git push origin HEAD:main
```

The workflow builds a new version and publishes its installer/update metadata. A commit that keeps an already published version number does not replace that release.

If setup stops partway through, it leaves existing branches/history intact and does not delete a newly created repository. Resolve the reported authentication, policy or branch conflict and rerun with the same owner/name. Do not use a force-push to bypass a rejected push. A local `origin` mismatch must be reviewed separately. App settings are saved only after a successful push/default-branch update; the generated reference and any update-settings backup remain local.

This script is supplied for you to run. Development verification uses mocks and an offline preview; no real repository has been created, credentials used or source published during its testing.

Official references: [GitHub CLI browser authentication](https://cli.github.com/manual/gh_auth_login), [repository creation](https://cli.github.com/manual/gh_repo_create), and [Actions permissions](https://docs.github.com/en/rest/actions/permissions).
