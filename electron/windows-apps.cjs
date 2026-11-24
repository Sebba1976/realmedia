'use strict';

// Resolve Store applications by their stable registered ID, never by a versioned WindowsApps folder.

const {execFile} = require('node:child_process');
const validAppId = value => typeof value === 'string' && /^[A-Za-z0-9._-]+![A-Za-z0-9._-]+$/.test(value);
function listStoreApps() {
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new(); @(Get-StartApps | Where-Object { $_.AppID -like '*!*' } | Select-Object Name,AppID) | ConvertTo-Json -Compress"],
    {windowsHide: true, timeout: 15000, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8'}, (error, stdout) => {
      if (error) return reject(new Error('Could not list installed Store apps: ' + error.message));
      try {
        const result = JSON.parse(stdout.replace(/^\uFEFF/, '') || '[]');
        resolve((Array.isArray(result) ? result : [result]).filter(x => validAppId(x.AppID)));
      } catch { reject(new Error('Windows returned an unreadable application list.')); }
    });
  });
}

// Recover existing shortcuts only when exactly one registered app matches the package identity.

function storeIdFromPath(filename, apps) {
  const match = String(filename).match(/[\\/]WindowsApps[\\/]([^\\/]+)_\d+(?:\.\d+){3}_[^_]+_[^_]*_([^\\/]+)[\\/]/i);
  if (!match) return null;
  const family = `${match[1]}_${match[2]}`.toLowerCase();
  const matches = apps.filter(app => app.AppID.split('!')[0].toLowerCase() === family);
  if (matches.length !== 1) throw new Error('Select this app from Installed Store apps in the shortcut editor; its package has multiple or missing launch entries.');
  return matches[0].AppID;
}

module.exports = {validAppId, listStoreApps, storeIdFromPath};
