'use strict';

// Verify the requested numbering rule, including the carry after iteration nine.

const test=require('node:test'),assert=require('node:assert/strict');
const {nextVersion}=require('../scripts/bump-version.cjs');
test('iterations advance once and carry the final digit after nine',()=>{
 assert.equal(nextVersion('0.13.1'),'0.13.2');
 assert.equal(nextVersion('0.13.8'),'0.13.9');
 assert.equal(nextVersion('0.13.9'),'0.14.0');
 assert.equal(nextVersion('0.14.0'),'0.14.1');
 assert.equal(nextVersion('0.99.9'),'0.100.0');
 assert.throws(()=>nextVersion('0.13.10'));
});
