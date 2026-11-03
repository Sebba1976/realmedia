'use strict';

// Check signing process boundaries without using a real account or contacting EVS.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {EventEmitter} = require('node:events');

function signingTools({version = '44.9.3+wvcus', exitCode = 0} = {}) {
  const calls = [];
  const module = {exports: {}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../scripts/drm-tools.cjs'), 'utf8'), {
    module, __dirname: path.join(__dirname, '../scripts'), process,
    require(id) {
      if (id === 'node:fs') return {existsSync: () => true, readFileSync: file => file.endsWith('package.json') ? JSON.stringify({version}) : version};
      if (id === 'node:child_process') return {spawn(file, args, options) {
        calls.push({file, args, options});
        const child = new EventEmitter();
        queueMicrotask(() => child.emit('exit', exitCode, null));
        return child;
      }};
      return require(id);
    }
  });
  return {...module.exports, calls};
}

test('automated package signing verifies success without credential prompts', async () => {
  const tools = signingTools();
  await tools.signPackage('C:/build directory');
  assert.equal(tools.calls.length, 2);
  assert.equal(tools.calls[0].args.at(-2), 'sign-pkg');
  assert.equal(tools.calls[1].args.at(-2), 'verify-pkg');
  for (const call of tools.calls) {
    assert.ok(call.args.includes('--no-ask'));
    assert.equal(call.args.at(-1), 'C:/build directory');
    assert.equal(call.options.shell, false);
    assert.equal(call.options.windowsHide, true);
    assert.equal(call.options.stdio[0], 'ignore');
    assert.equal(call.options.env.EVS_KIND, 'streaming');
    assert.ok(call.options.env.EVS_CONFIG_FILE.includes('.drm-tools'));
  }
});

test('failed signing stops verification and propagates failure to the build', async () => {
  const tools = signingTools({exitCode: 1});
  await assert.rejects(tools.signPackage('C:/build'), /failed/);
  assert.equal(tools.calls.length, 1);
});

test('stock or unexpected runtimes are rejected before any signing request', async () => {
  const tools = signingTools({version: '37.0.0'});
  await assert.rejects(tools.signPackage('C:/build'), /castLabs runtime is not installed/);
  assert.equal(tools.calls.length, 0);
});
