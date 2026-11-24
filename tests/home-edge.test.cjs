'use strict';

// Exercise fullscreen edge activation and timer cleanup without taking over the desktop.

const test = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const {attachEdgeReveal, buttonBounds} = require('../electron/home-button.cjs');

for (const edge of ['left', 'right']) test(`hidden ${edge} edge reveals without focus and cleans up after Home`, t => {
  let now = 10000, tick, stopped = false, point = {x: 0, y: 0};
  t.mock.method(Date, 'now', () => now);
  const bounds = buttonBounds({x: -1920, y: -100, width: 1920, height: 1080}, {edge, offset: 100});
  const overlay = new EventEmitter();
  const messages = [], shapes = [], calls = [];
  Object.assign(overlay, {
    isDestroyed: () => false,
    setShape: value => shapes.push(value),
    setAlwaysOnTop: (...args) => calls.push(['top', ...args]),
    showInactive: () => calls.push(['inactive']),
    moveTop: () => calls.push(['raise']),
    focus: () => assert.fail('The overlay must not take focus from the player'),
    webContents: {send: (...args) => messages.push(args)}
  });
  attachEdgeReveal(overlay, {getCursorScreenPoint: () => point}, bounds, edge, {
    setInterval: callback => {tick = callback; return 42;},
    clearInterval: id => {assert.equal(id, 42); stopped = true;}
  });
  assert.equal(shapes.at(-1)[0].width, 8);
  overlay.emit('ready-to-show');
  assert.deepEqual(messages.at(-1), ['home-button:reveal', false]);
  point = {x: edge === 'left' ? bounds.x : bounds.x + bounds.width - 1, y: bounds.y - 1};
  tick();
  assert.equal(shapes.at(-1)[0].width, 8, 'Do not trigger outside the configured height');
  point.y = bounds.y + 24;
  tick();
  assert.equal(shapes.at(-1)[0].width, 116);
  assert.deepEqual(messages.at(-1), ['home-button:reveal', true]);
  assert.ok(calls.some(row => row[0] === 'raise'));
  point = {x: 2000, y: 0};
  now += 3100;
  tick();
  assert.equal(shapes.at(-1)[0].width, 8);

  // A touch reveal keeps a separate tap possible even while the mouse is elsewhere.

  overlay.edgeShape(true);
  now += 1000;
  tick();
  assert.equal(shapes.at(-1)[0].width, 116);
  overlay.emit('hide');
  assert.equal(stopped, true);
  const before = calls.length;
  tick();
  assert.equal(calls.length, before);
});
