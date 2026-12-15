'use strict';

const test=require('node:test'),assert=require('node:assert/strict');
const {remoteArtwork}=require('../electron/remote-artwork.cjs');
test('thumbnail export replaces source/query URLs with bytes and omits credentials',async()=>{
 const model={items:[{image:'https://images.example/logo.png?private=key'},{image:'file:///private/image.png'},{image:'data:image/png;base64,AA=='}]};let seen;
 await remoteArtwork(model,async(url,options)=>{seen={url,options};return new Response(Buffer.from('image'),{headers:{'Content-Type':'image/png'}});});
 assert.equal(seen.options.credentials,'omit');assert.match(model.items[0].image,/^data:image\/png;base64,/);assert.equal(model.items[1].image,null);assert.equal(model.items[2].image,'data:image/png;base64,AA==');assert.ok(!JSON.stringify(model).includes('private=key'));
});
test('bad and oversized artwork safely becomes the original glyph fallback',async()=>{
 for(const response of [new Response('not an image',{headers:{'Content-Type':'text/html'}}),new Response('x',{headers:{'Content-Type':'image/png','Content-Length':String(3*1024*1024)}})]){const model={items:[{image:'https://images.example/a'}]};await remoteArtwork(model,async()=>response);assert.equal(model.items[0].image,null);}
});
