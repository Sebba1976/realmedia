'use strict';

// Give the renderer short-lived image URLs, not unrestricted filesystem/protocol access.

const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const extensions=new Set(['.jpg','.jpeg','.png','.webp','.gif','.bmp','.tif','.tiff','.avif','.heic','.heif','.ico']);
function createPhotoSource(fetchFile){const entries=new Map();return {
 async open(root,relative){if(typeof root!=='string'||typeof relative!=='string'||path.isAbsolute(relative))throw Error('Invalid image path');const [base,file]=await Promise.all([fs.realpath(root),fs.realpath(path.resolve(root,relative))]);const inside=path.relative(base,file);if(inside==='..'||inside.startsWith('..'+path.sep)||path.isAbsolute(inside)||!extensions.has(path.extname(file).toLowerCase()))throw Error('Image is outside its source or unsupported');const info=await fs.stat(file);if(!info.isFile())throw Error('Not an image file');const token=crypto.randomUUID();entries.set(token,file);if(entries.size>8)entries.delete(entries.keys().next().value);return 'rml-photo://image/'+token;},
 release(url){try{entries.delete(new URL(url).pathname.slice(1));}catch{}},
 async handle(request){const parsed=new URL(request.url),file=parsed.hostname==='image'?entries.get(parsed.pathname.slice(1)):null;if(!file)return new Response('Image URL expired',{status:404});return fetchFile(pathToFileURL(file).href);}
 };}
module.exports={createPhotoSource};
