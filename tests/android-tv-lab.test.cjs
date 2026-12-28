'use strict';

// The optional SDK lab must stop before running tools or writing an acceptance record without explicit consent.

const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),script=path.join(root,'labs/android-tv-audio/runtime.cjs'),record=path.join(root,'.drm-tools/android-tv-audio/sdk-license-acceptance.json');
test('TV guest ownership accepts Windows console line endings and rejects other AVDs',()=>{const {matchesOwnedName}=require('../labs/android-tv-audio/runtime.cjs');assert.equal(matchesOwnedName('RML_TV_Audio_Lab\r\r\nOK\r\r\n'),true);for(const name of ['Personal_AVD','RML_TV_Audio_Lab_copy','OK\nRML_TV_Audio_Lab',''])assert.equal(matchesOwnedName(name),false);});
test('TV lab installation without explicit SDK acceptance performs no writes',()=>{const before=fs.existsSync(record)?fs.readFileSync(record):null,result=spawnSync(process.execPath,[script,'install'],{encoding:'utf8',windowsHide:true});assert.equal(result.status,1);assert.match(result.stderr,process.platform==='win32'?/explicitly pass --accept-sdk-license/:/Windows x64/);assert.deepEqual(fs.existsSync(record)?fs.readFileSync(record):null,before);});
test('TV lab rejects invalid playback channel requests before reaching any device',()=>{for(const value of ['1','3','9','NaN']){const result=spawnSync(process.execPath,[script,'probe','--play',value],{encoding:'utf8',windowsHide:true});assert.equal(result.status,1);assert.match(result.stderr,process.platform==='win32'?/only 2, 6 or 8 channels/:/Windows x64/);}});
