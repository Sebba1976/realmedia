'use strict';

// Verify independent three-second movement timing, including repeated stationary input and cleanup.

const test=require('node:test'),assert=require('node:assert/strict');
const {createIdleCursor}=require('../cursor-idle.js');
test('cursor hides after three seconds and only changed coordinates reset its timer',()=>{
 let callback,delay,scheduled=0;const visible=[];const cursor=createIdleCursor(hidden=>visible.push(hidden),{setTimeout(fn,ms){callback=fn;delay=ms;return ++scheduled;},clearTimeout(){}});
 cursor.start();assert.equal(delay,3000);cursor.move(50,60);const count=scheduled;cursor.move(50,60);assert.equal(scheduled,count);callback();assert.deepEqual(visible,[true]);cursor.move(51,60);assert.deepEqual(visible,[true,false]);assert.equal(delay,3000);cursor.hide();assert.equal(visible.at(-1),true);cursor.move(51,60);assert.equal(visible.at(-1),true);cursor.move(52,60);assert.equal(visible.at(-1),false);cursor.stop();const stopped=scheduled;cursor.move(100,100);assert.equal(scheduled,stopped);
});
