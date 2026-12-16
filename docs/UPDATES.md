# App updates and Git releases

Menu → App updates checks a configured public GitHub release repository. It offers a manual download and an explicit Restart and install action. Checking at app startup is optional and initially off. Checking and downloading do not interrupt playback. Installing exits the launcher and stops playback. An opened external app's save/close confirmation must be completed before installation can proceed.

## Connect the repository once

For guided setup, use [the exact repository settings and automatic setup script](GITHUB-SETUP.md). After reviewing/committing the project changes, run SETUP-GITHUB.cmd to sign in, choose a repository name and configure the source. The script can create the repository or reuse one you created empty.

For manual setup when no remote is configured, create/select the GitHub repository and add its real URL. Replace the example URL below with your repository:

```powershell
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
```

Review and commit the application changes, then push them to that repository. The workflow runs releases only on its default branch. A feature-branch push does not publish an app update; merge the reviewed change into the default branch first. Enable GitHub Actions if the repository requires it. The workflow uses the repository's built-in GitHub token for release uploads.

The current app must be installed once from a build containing this updater. Run BUILD-WINDOWS.cmd to produce the Setup installer and portable EXE. The Setup edition supports in-app installation. Old versions without the updater need this initial manual installation. Portable copies keep their existing behaviour and offer a release-downloads link for manual replacement.

In Menu → App updates, enter the repository's HTTPS URL, save it, then select Check for updates. Repository URLs with embedded credentials, query strings or fragments are rejected. The app supports public GitHub release feeds; it does not clone repositories, pull branches, run npm or modify a development checkout.

## Publish the next update

Each completed app change advances the iteration once using `npm run version:next`, as required by AGENTS.md. Do not run it again for repeated checks/builds. Commit the updated source and version metadata together and push the reviewed change to the default branch.

The Windows app update workflow checks whether that version is already published. New versions and unfinished drafts are built; published versions remain unchanged. For a same-repository release, a new draft targets the source commit; a separate release repository records the source revision in compiled app metadata. Locked dependencies are installed, syntax/tests run, and electron-builder produces and uploads the NSIS installer, installer block map and latest.yml. Only the completed release is then published. Failed builds leave no visible update. The compiled app records the source repository and commit. Downloaded metadata supplies the installer checksum; configured Windows publisher verification remains in effect.

The workflow runs on Windows with Node 24. It downloads the existing checksum-pinned mpv runtime and its notices. No local TMDB key or publishing credential is committed or automatically bundled by this workflow. Existing installations retain their saved keys and preferences.

Release builds inherit package.json's Windows build block, including the original app ID/icon, installer options, file allowlist and native-helper unpack rules. Only publishing/source metadata and exclusion of developer-local defaults differ. After uploading to the draft, check-windows-package verifies the effective identity, helper files outside ASAR, playback runtimes and source/version consistency; failure prevents the final Publish step. This fixes the earlier custom-config replacement that lost these settings. Normal in-app NSIS updates use its existing keep-shortcuts mechanism. Windows runtime identity matches the original installer, and matching existing user shortcuts are repaired in place without deleting/recreating links or changing other applications. Pins already deleted by a preceding build need one-time manual restoration.

Since 0.16.0, the packaging hook writes resources/windows-build-identity.json from the actual packager's app ID/version and selected icon/NSIS configuration. This deterministic artifact is required by verification. The guard does not depend on builder-effective-config.yaml: electron-builder emits that diagnostic file only in certain logging modes, so its absence on clean hosted runners caused the 0.15.8/0.15.9 post-upload failures. Tests explicitly omit that YAML and still verify missing/stale identity records and missing helpers fail. Do not bypass publication checks or promote an unverified draft to fix a failed job. The verified 0.15.9 release was recovered and promoted on 5 December 2026 after checking downloaded assets and installer contents; older failed/superseded drafts were not promoted.

For a manual CI-style publish, `npm run release:windows` requires UPDATES_REPOSITORY in owner/repository form and a GH_TOKEN able to publish there. Prefer the checked-in workflow so the draft is published only after its build/upload succeeds. Never put that token in package.json, local app update settings or a distributed executable.

## Combined Windows, Android and iOS releases

Starting with 0.16.7, a main-branch version push creates a draft and builds all three platforms. Windows retains its installer identity/runtime/package guards. Android runs native address tests, signs with the original release key and verifies its public signer fingerprint. The Mac job compiles/tests the iOS device IPA with an ad-hoc integrity seal, without Apple-account credentials. APK/IPA, `.sha256` and `.build.json` files attach to the same draft as the Windows installer, blockmap and latest.yml.

The final publication job downloads every required asset, verifies sizes/checksums/source commits, checks Android signer continuity and the Windows manifest's installer hash, then publishes the complete release as latest. A failed build, absent mobile package, mismatched metadata or checksum blocks publication. Published releases remain immutable; reruns only replace assets in an unfinished draft. The iOS filename explicitly says unsigned because a sideloading tool must add the user's Apple-account/device provisioning.

For owner setup, retain the existing private Android files in ignored local-config and run:

```powershell
node scripts/android-ci-signing.cjs --configure
```

This reads the checkout's GitHub origin and sends the existing keystore/alias/password directly to three encrypted Actions secrets: ANDROID_KEYSTORE_BASE64, ANDROID_KEY_ALIAS and ANDROID_KEYSTORE_PASSWORD. Values are passed through stdin and never printed or committed. CI restores them only in the Android job; builds reject a different certificate than `android/signing-certificate.sha256`. Do not create a new key for each runner or share the signing files as release assets. Apple-account credentials are not used in CI.

Local `npm run release:windows` still builds/uploads only Windows draft artifacts; it cannot publish a complete multi-platform release on its own. Use the checked-in combined workflow for final publication. `BUILD-ANDROID.cmd`, `BUILD-IOS.command`, `BUILD-WINDOWS.cmd` and `RUN-DEVELOPMENT.cmd` remain available for local development/builds.

## Private source repositories

A separate public repository can host binary releases while the source remains private. Set the source repository's Actions variable UPDATES_REPOSITORY to the public owner/repository and its Actions secret RELEASE_TOKEN to a token with release/content write access to that destination. The workflow uses that destination in compiled update settings. Tokens stay in GitHub Actions; clients do not need the source repository credentials.

Private release feeds, GitLab and local-only Git repositories are not supported by this initial updater. A local commit is not an installable update until a Windows release is built and published.

## Local builds, storage and rollback

Locally built Setup apps can select their feed later. The build hook creates cache metadata only if electron-builder has not already supplied update metadata; existing publisher/signature configuration is retained. Standard BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd workflows remain unchanged. The first still installs/checks/builds; the second starts development mode, where installer actions are disabled.

The repository URL and startup-check preference live in app-updates.json under the launcher's user-data directory. Downloads use the updater cache, separate from the library. Library exports exclude updater settings and credentials. Changing the repository discards the current in-memory update selection, so a previously downloaded installer cannot be selected through the new source's UI. Downgrades and prereleases are not accepted. A downloaded update is never installed merely because the user closes the app.

If an update needs rollback, close the app and reinstall a previously retained compatible Setup installer manually. Preserve a library/settings export before any deliberate downgrade; an older version may not understand future data formats. This iteration does not change the library schema. Do not delete the user's app-data directory or original media to reinstall.

## Verification limits

Automated tests use a fake release transport and never execute an installer. They cover source validation, persistence, opt-in checks, concurrent actions, failed downloads, manual install gating, pending save confirmations, IPC sender restrictions and preservation of publisher metadata. The real renderer/preload smoke covers the update dialog and buttons. Local packaging is verified separately. A real hosted release, complete download/signature/installation cycle, private-source publishing and the GitHub-hosted workflow cannot be confirmed until a repository is connected and the initial release is published.

The transport and CI approach follow the official [electron-builder auto-update documentation](https://www.electron.build/v26/docs/features/auto-update/) and [GitHub Actions publishing guide](https://www.electron.build/v26/docs/features/github-actions/).
