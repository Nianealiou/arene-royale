// Service worker AreneRoyale — cache app + personnages
const V='ar-202611281000-char',FILES=[
  './','./index.html','./manifest.webmanifest',
  './icon-192.png','./icon-512.png','./icon-maskable-512.png',
  './fflate.min.js','./FBXLoader.js','./char-anim.js',
  './models/KinemIQ_Mannequin.fbx',
  './models/anims/Idle_relaxed.fbx',
  './models/anims/Walk_forwards.fbx',
  './models/anims/Run_jog_forwards.fbx',
  './models/anims/Run_sprint.fbx',
  './models/anims/Idle_crouching.fbx',
  './models/anims/Walk_crouched_forwards.fbx',
  './models/anims/Jump_in_the_air.fbx',
  './models/anims/Death_fall_backwards.fbx'
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()).catch(err=>console.warn('SW cache',err)))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res&&res.ok&&new URL(e.request.url).origin===location.origin){const c=res.clone();caches.open(V).then(k=>k.put(e.request,c))}return res}).catch(()=>caches.match('./index.html'))))});
