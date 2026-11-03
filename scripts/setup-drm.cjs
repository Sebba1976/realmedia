'use strict';

// Install and prepare DRM tooling before requesting any account information.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {root, runtimeTag, runtimeSource, python, run, assertRuntime, evsEnvironment, signPackage} = require('./drm-tools.cjs');

// Locate Python without executing Windows Store application aliases.
function findPython() {
  for (const [file, args] of [['py', ['-3']], ['python', []]]) {
    const result = spawnSync(file, [...args, '-c', 'import sys; assert sys.version_info >= (3, 10); print(sys.executable)'],
      {encoding: 'utf8', windowsHide: true, timeout: 15000});
    if (!result.error && result.status === 0) return result.stdout.trim();
  }
  return null;
}

// Use the npm CLI already running this script, avoiding cmd.exe argument interpolation.
function npmCommand() {
  const cli = process.env.npm_execpath;
  if (!cli || !fs.existsSync(cli)) throw new Error('Start setup using npm run drm:setup.');
  return cli;
}

async function main() {
  const flags = new Set(process.argv.slice(2));
  const accountFlags = ['--signup', '--login', '--reset-password', '--confirm-reset'];
  for (const flag of flags) if (!['--prepare-only', ...accountFlags].includes(flag)) throw new Error(`Unknown option: ${flag}`);
  if (accountFlags.filter(flag => flags.has(flag)).length > 1) throw new Error('Choose only one account option: --signup, --login, --reset-password or --confirm-reset.');
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This setup targets Windows x64 with x64 Node.js.');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) throw new Error('castLabs requires Node.js 22.12 or newer.');
  const npmCli = npmCommand();
  console.log(`Preparing castLabs ${runtimeTag}. Close any running launcher before continuing.`);
  console.log('Installers run without extra windows. Passwords are entered only in the official EVS prompts.');

  // Install missing Python for the current Windows user, then create isolated signing tools.
  let basePython = findPython();
  if (!basePython) {
    await run('winget', ['install', '--id', 'Python.Python.3.13', '--exact', '--scope', 'user', '--silent', '--accept-package-agreements', '--accept-source-agreements']);
    basePython = findPython();
    if (!basePython) {
      const candidate = path.join(process.env.LOCALAPPDATA || '', 'Programs/Python/Python313/python.exe');
      if (fs.existsSync(candidate)) basePython = candidate;
    }
    if (!basePython) throw new Error('Python was installed but cannot be located. Restart the terminal and rerun npm run drm:setup.');
  }
  if (!fs.existsSync(python)) await run(basePython, ['-m', 'venv', path.join(root, '.drm-tools/venv')]);
  await run(python, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', 'castlabs-evs==1.3.3']);

  // Git is required by npm to resolve the official castLabs release tag.
  if (spawnSync('git', ['--version'], {windowsHide: true}).status !== 0) {
    await run('winget', ['install', '--id', 'Git.Git', '--exact', '--silent', '--accept-package-agreements', '--accept-source-agreements']);
    const gitDirectory = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'cmd');
    process.env.PATH = `${gitDirectory}${path.delimiter}${process.env.PATH}`;
  }

  // Download the pinned fork and invoke its installer explicitly; ECS has no postinstall hook.
  let installed = false;
  try { assertRuntime(); installed = true; } catch {}
  if (!installed) {
    await run(process.execPath, [npmCli, 'install', '--save-dev', '--save-exact', runtimeSource, '--no-audit', '--no-fund']);
    await run(process.execPath, [path.join(root, 'node_modules/electron/install.js')]);
  }
  assertRuntime();
  await run(process.execPath, [npmCli, 'run', 'check']);
  await run(process.execPath, [npmCli, 'run', 'drm:smoke']);
  if (flags.has('--prepare-only')) {
    console.log('Installation and checks complete. Account authentication and production signing remain: npm run drm:setup');
    return;
  }

  // Let the official EVS client collect credentials without storing or logging passwords here.
  if (!process.stdin.isTTY) throw new Error('Open a VS Code terminal and run npm run drm:setup for private EVS prompts. Do not send credentials in chat.');
  // Start signup automatically on first use; reuse saved accounts on subsequent setup runs.

  // Password recovery uses official email verification and secret password prompts, preserving account details.

  const accountCommand = flags.has('--reset-password') ? 'reset' : flags.has('--confirm-reset') ? 'confirm-reset'
    : flags.has('--signup') ? 'signup' : flags.has('--login') ? 'reauth'
    : fs.existsSync(evsEnvironment().EVS_CONFIG_FILE) ? null : 'signup';
  if (accountCommand === 'signup') console.log('Creating a new castLabs EVS account. Enter the requested details and email confirmation code in the official prompts below.');
  if (accountCommand === 'reset') console.log('Requesting a password reset email. Enter your new password and email code in the official prompts below.');
  if (accountCommand === 'confirm-reset') console.log('Completing your existing password reset. Enter your new password and the code already emailed to you.');
  if (accountCommand) await run(python, ['-m', 'castlabs_evs.account', accountCommand], {interactive: true, env: evsEnvironment()});
  await signPackage(path.join(root, 'node_modules/electron/dist'), {interactive: true});
  console.log('Production runtime signature verified. Start with npm start; build signed packages with npm run build:windows.');
  console.log('Test Widevine and VMP in https://castlabs.github.io/wv-vmp-lab/ inside the launcher. Service playback requires a separate test.');
}

if (require.main === module) main().catch(error => {console.error(error.message); process.exitCode = 1;});
module.exports = {findPython, main};
