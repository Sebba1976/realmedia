'use strict';

// Verify updater failures cannot strand the launcher during startup.
const test = require('node:test');
const assert = require('node:assert/strict');
const {prepareDrm} = require('../electron/drm.cjs');

test('stock Electron remains usable without the components API', async () => {
  assert.deepEqual(await prepareDrm(undefined), {ready: false, error: null});
});

test('DRM waits for Widevine and checks its installed version', async () => {
  let release;
  const components = {WIDEVINE_CDM_ID: 'widevine', whenReady: ids => {
    assert.deepEqual(ids, ['widevine']);
    return new Promise(resolve => {release = resolve;});
  }, status: () => ({widevine: {version: '4.10.test'}})};
  let complete = false;
  const pending = prepareDrm(components).then(result => {complete = true; return result;});
  await Promise.resolve();
  assert.equal(complete, false);
  release();
  assert.equal((await pending).version, '4.10.test');
});

test('download failure and absent CDM version return recoverable errors', async () => {
  const failed = await prepareDrm({whenReady: async () => {throw new Error('Download failed');}});
  assert.equal(failed.ready, false);
  assert.equal(failed.error, 'Download failed');
  const missing = await prepareDrm({whenReady: async () => {}, status: () => ({})});
  assert.match(missing.error, /no installed version/);
});

test('a stalled updater reaches its deadline instead of blocking Home forever', async () => {
  const result = await prepareDrm({whenReady: () => new Promise(() => {})}, 10);
  assert.equal(result.ready, false);
  assert.match(result.error, /timed out/);
});
