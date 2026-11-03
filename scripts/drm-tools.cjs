'use strict';

// Keep the reviewed Windows runtime and signing client reproducible.
const path = require('node:path');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const runtimeTag = 'v44.9.3+wvcus';
const runtimeSource = `https://github.com/castlabs/electron-releases#${runtimeTag}`;
const python = path.join(root, '.drm-tools', 'venv', 'Scripts', 'python.exe');

// Run installers without additional windows; keep authentication on the user's terminal.
function run(file, args, {interactive = false, env = {}} = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd: root, shell: false, windowsHide: !interactive,
      stdio: interactive ? 'inherit' : ['ignore', 'inherit', 'inherit'],
      env: {...process.env, ...env}
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => code === 0 ? resolve() : reject(new Error(
      `${path.basename(file)} failed (${signal || code}). Resolve the error above and rerun npm run drm:setup.`
    )));
  });
}

// Prevent build hooks from signing stock Electron or silently skipping account setup.
function assertRuntime() {
  const installed = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/electron/package.json'), 'utf8'));
  const version = fs.readFileSync(path.join(root, 'node_modules/electron/dist/version'), 'utf8').trim().replace(/^v/, '');
  if (installed.version !== runtimeTag.slice(1) || version !== installed.version) {
    throw new Error('The reviewed castLabs runtime is not installed. Run npm run drm:setup first.');
  }
}

// EVS owns its token cache; keep that cache outside source and packaged application files.
function evsEnvironment() {
  return {
    EVS_CONFIG_FILE: path.join(root, '.drm-tools', 'evs', 'config.json'),
    EVS_CACHE_FILE: path.join(root, '.drm-tools', 'evs', 'cache.json'),
    EVS_KIND: 'streaming'
  };
}

// Sign only when required by EVS, then verify the resulting production streaming signature.
async function signPackage(directory, {interactive = false} = {}) {
  assertRuntime();
  if (!fs.existsSync(python)) throw new Error('EVS tooling is missing. Run npm run drm:setup first.');
  const options = {interactive, env: evsEnvironment()};
  const flags = interactive ? [] : ['--no-ask'];
  await run(python, ['-m', 'castlabs_evs.vmp', ...flags, 'sign-pkg', directory], options);
  await run(python, ['-m', 'castlabs_evs.vmp', '--no-ask', 'verify-pkg', directory], options);
}

module.exports = {root, runtimeTag, runtimeSource, python, run, assertRuntime, evsEnvironment, signPackage};
