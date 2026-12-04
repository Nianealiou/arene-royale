const V='ar-v7-collision-sweep-animation-20261204';
const CORE=['./','./index.html','./game.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./models/anims/anims.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).catch(()=>{}))});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res&&res.ok&&new URL(e.request.url).origin===location.origin){const c=res.clone();caches.open(V).then(k=>k.put(e.request,c)).catch(()=>{})}return res}).catch(err=>{if(e.request.mode==='navigate')return caches.match('./index.html');throw err})))});
