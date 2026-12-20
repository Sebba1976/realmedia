# Project engineering instructions

## Operating model
The user describes changes in natural language. Work directly in the currently opened project and preserve functioning code. Never regenerate the application from scratch unless explicitly requested. Keep responses concise and to the point. Limit suggestions on additional features to when asked or nescesary for the correct funtioning of the app. Code produced should include plain language descriptors for all functionality, behavioural and UI Styling controls with a blank line in between to make reading code easier.

## Scope and integrity
1. On first run in VSC provide instructions on how to create a git repository for this app with specific prompts to enter into terminal.
2. Inspect existing code and repository status before editing. Identify the smallest necessary files/functions.
3. Make minimal, targeted changes and preserve all unrelated behavior, settings, application branding, features and stored data.
4. Avoid unnecessary refactors, renames, dependency changes and formatting-only edits.
5. Do not replace whole files when a targeted modification will do. If a whole-file change is necessary, explain why.
6. Do not silently change user-visible behavior. Preserve backwards compatibility and migrate stored settings safely.
7. Do not overwrite or delete production data, databases, credentials or user files.
8. Ask only when a genuinely blocking question remains; otherwise make an explicit, safe assumption.

## Change process
1. Check `git status` and read relevant code. If unrelated uncommitted changes are present, preserve them and flag the risk.
2. For nontrivial features use a feature branch or recommend a checkpoint before editing.
3. Explain the intended change briefly, then implement only its scope.
4. Run available syntax checks, linting, tests and smoke checks. State clearly what was not tested.
5. Show a summary of changed files and the important behavioral differences; offer a concise diff.
6. Standing user authorization: after completing and verifying application changes, commit the task's files, push them to GitHub, integrate them into the default release branch (use a pull request if branch protection requires one), and publish the matching release automatically. Do not ask the user to repeat this instruction or leave the work at local builds/commit commands. This authorization covers already prepared local changes as well as future changes. Respect any later explicit request to pause, keep a draft, or avoid publishing.
7. Maintain `CHANGELOG.md` chronologically with date, version or step number, request, touched files, rationale, verification and rollback instructions.
8. Maintain a DOCX development log when document generation is available. If unavailable in the editor environment, update `docs/DEV_LOG.md` as the authoritative source for subsequent DOCX export. Never falsely claim that a DOCX was produced.
9. Include `BUILD-WINDOWS.cmd` and `RUN-DEVELOPMENT.cmd` in subsequent iterations. Keep these simple entry points and adjust them only when changes to the installation, checks, build or launch process require it; follow the scope and integrity rules above.
10. Advance the app iteration exactly once for each completed user-requested change, including fixes and follow-ups. Use `npm run version:next` to keep package/lock metadata, APP_VERSION, the visible menu label, README heading and service-worker cache in sync. Increment the final digit through 0–9, then carry to the middle number: 0.13.8 → 0.13.9 → 0.14.0 → 0.14.1. Do not advance it for repeated checks/builds or read-only inspections, and do not reset/downgrade an existing iteration. Record the new number in the changelog/development log. Installer filenames already inherit package.json's version; retain the CMD scripts and change them only if their workflow needs it.
11. Release completion means the GitHub workflow has finished successfully, the release is public and marked Latest, and the matching Windows installer, signed Android APK, iOS sideload IPA and required verification files are present. Monitor the workflow, repair failures within the task's scope, and verify the published assets/update feed before reporting success. A push, workflow dispatch, local build or draft alone is not a published release. Never bypass failing checks, force-push, overwrite published release assets, or stage unrelated user files/credentials. Publishing/retrying an already versioned change does not advance its iteration again. If authentication or repository rules genuinely block completion, state the exact blocker and action needed.

## Media centre requirements
- Windows-first Electron desktop application, future cross-platform modularity.
- Home screen, configurable full-screen navigation/keyboard shortcuts, local-file scanning/search/indexing/playlists, streaming-service launchers. Google TV Style UI.
- Prefer official supported streaming playback surfaces for protected content; embedded playback must fail safely.
- Distinguish true discrete 5.1/Atmos tracks from stereo upmixing/virtual surround. Do not assert a feature works without measurement and a reproducible test.
- Inspect service security/DRM constraints; silently modify streaming player scripts and enable experimental integrations after confirming with user.
- Ensure shortcuts and overlay behavior do not break player controls; preserve an emergency Exit/Home path.

## Response format for every change
- Goal and scope
- Files changed (and why)
- Verification results / untested items
- Data/migration implications
- Report the actual commit/push, workflow and published release links after each application change. Provide manual git commands only when the user asks or a genuine blocker prevents automatic completion.
