'use strict';

// Cache only the remote shell; authentication and commands always require the live launcher.

const CACHE='real-media-remote-0.15.9',ASSETS=['/','/remote.js','/mirror.js','/remote.css','/manifest.webmanifest','/icon.svg'];

// Activate only after the complete replacement shell is cached; a failed download keeps the old worker.

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting();
})()));

// Refresh already-open remote windows once per upgrade, including old pages without update listeners.

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const previous=(await caches.keys()).filter(key=>key.startsWith('real-media-remote-')&&key!==CACHE);
 await Promise.all(previous.map(key=>caches.delete(key)));await self.clients.claim();
 if(previous.length){const windows=await self.clients.matchAll({type:'window'});for(const client of windows)if(new URL(client.url).origin===self.location.origin)void client.navigate(client.url).catch(()=>{});}
})()));

// Serve one consistent shell version; pairing, controls and mirror frames always bypass caches.

self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!ASSETS.includes(url.pathname))return;
 event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(event.request)));
});
