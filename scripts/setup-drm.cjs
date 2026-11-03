'use strict';

// Install and prepare DRM tooling before requesting any account information.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {createInterface} = require('node:readline/promises');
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
  for (const flag of flags) if (!['--prepare-only', '--signup', '--login'].includes(flag)) throw new Error(`Unknown option: ${flag}`);
  if (flags.has('--signup') && flags.has('--login')) throw new Error('Choose either --signup or --login.');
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
  let accountCommand = flags.has('--signup') ? 'signup' : flags.has('--login') ? 'reauth' : null;
  if (!accountCommand && !fs.existsSync(evsEnvironment().EVS_CONFIG_FILE)) {
    const prompt = createInterface({input: process.stdin, output: process.stdout});
    try {
      let answer;
      do { answer = (await prompt.question('EVS account: [1] Log in, [2] Sign up: ')).trim(); } while (!['1', '2'].includes(answer));
      accountCommand = answer === '2' ? 'signup' : 'reauth';
    } finally { prompt.close(); }
  }
  if (accountCommand) await run(python, ['-m', 'castlabs_evs.account', accountCommand], {interactive: true, env: evsEnvironment()});
  await signPackage(path.join(root, 'node_modules/electron/dist'), {interactive: true});
  console.log('Production runtime signature verified. Start with npm start; build signed packages with npm run build:windows.');
  console.log('Test Widevine and VMP in https://castlabs.github.io/wv-vmp-lab/ inside the launcher. Service playback requires a separate test.');
}

if (require.main === module) main().catch(error => {console.error(error.message); process.exitCode = 1;});
module.exports = {findPython, main};
