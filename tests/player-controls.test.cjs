'use strict';

// Verify the exact idle delay and ensure playback telemetry cannot reveal remote-hidden controls.

const test=require('node:test'),assert=require('node:assert/strict');
const {createPlayerControls}=require('../electron/player-controls.cjs');
test('controls hide after five seconds and local input restarts the delay',()=>{
 let callback,delay,cleared=0;const states=[];
 const controls=createPlayerControls(state=>states.push(state),{setTimeout(fn,ms){callback=fn;delay=ms;return 1;},clearTimeout(){cleared++;}});
 controls.start();assert.equal(delay,5000);assert.equal(controls.state().controlsVisible,true);callback();assert.equal(controls.state().controlsVisible,false);
 controls.local();assert.equal(controls.state().controlsVisible,true);controls.local();assert.ok(cleared>0);assert.equal(delay,5000);controls.dispose();
});
test('remote mode stays hidden until a deliberate local edge move or touch',()=>{
 const controls=createPlayerControls(()=>{},{setTimeout(){return 1;},clearTimeout(){}}),bounds={x:-1000,y:0,width:1000,height:700};
 controls.remote();controls.start();assert.deepEqual(controls.state(),{controlsVisible:false,remoteControl:true});
 controls.pointer({x:-20,y:690},bounds);controls.pointer({x:-20,y:690},bounds);assert.equal(controls.state().controlsVisible,false,'A stationary cursor cannot reveal remote controls');
 controls.pointer({x:-18,y:690},bounds);assert.deepEqual(controls.state(),{controlsVisible:true,remoteControl:false});
 controls.remote();assert.equal(controls.state().controlsVisible,false);controls.local();assert.equal(controls.state().controlsVisible,true);controls.stop();assert.equal(controls.state().remoteControl,false);
});
