'use strict';

// Check a real ECS process and EME capability using an isolated profile, without touching launcher data.
const path = require('node:path');
// Launch Electron with Node-only mode cleared when invoked by an editor or automation host.

if (!process.versions.electron) {
  const {spawn} = require('node:child_process');
  const env = {...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(require('electron'), [__filename], {env, windowsHide: true, stdio: 'inherit'});
  child.once('error', error => {console.error(error.message); process.exitCode = 1;});
  child.once('exit', code => {process.exitCode = code === 0 ? 0 : 1;});
} else {
const {app, components, BrowserWindow} = require('electron');
const {prepareDrm} = require('../electron/drm.cjs');
app.setPath('userData', path.resolve(__dirname, '../.drm-tools/smoke-profile'));
const deadline = setTimeout(() => {console.error('DRM smoke check timed out.'); app.exit(1);}, 90000);

app.whenReady().then(async () => {
  const result = await prepareDrm(components, 60000);
  if (!result.ready) throw new Error(result.error || 'This is not a castLabs runtime.');
  const window = new BrowserWindow({show: false, webPreferences: {sandbox: true, contextIsolation: true, nodeIntegration: false}});
  await window.loadURL('https://castlabs.github.io/wv-vmp-lab/');
  await window.webContents.executeJavaScript(`navigator.requestMediaKeySystemAccess('com.widevine.alpha', [{
    initDataTypes: ['cenc'], videoCapabilities: [{contentType: 'video/mp4; codecs="avc1.42E01E"'}]
  }]).then(access => access.keySystem)`);
  console.log(JSON.stringify({electron: process.versions.electron, widevine: result.version, eme: 'com.widevine.alpha', playbackVerified: false}));
  clearTimeout(deadline);
  app.exit(0);
}).catch(error => {console.error(error.message); clearTimeout(deadline); app.exit(1);});
}
