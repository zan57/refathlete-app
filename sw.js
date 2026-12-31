const CACHE='refathlete-mobile-2.7';
const SHELL=['./','./index.html','./atlas.css','./mobile.css','./training_engine.js','./load_readiness.js','./flow_planner.js','./atlas_core.js','./atlas_ui.js','./gym_metrics.js','./gym_policy.js','./gym_editor.js','./motion_previews.js','./motion_ui.js','./strength_progress.js','./strength_ui.js','./exercise_catalog.js','./studio_ui.js','./fit_export.js','./web_bridge.js','./mobile_gym.js','./web_ui.js','./food_catalog.json','./manifest.webmanifest','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(CACHE).then(async c=>{
  if(e.request.mode==='navigate'){try{const r=await fetch(e.request);if(r.ok)await c.put('./index.html',r.clone());return r}catch{return await c.match('./index.html')||await c.match('./')}}
  const hit=await c.match(e.request);if(hit)return hit;
  const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone());return r
 }))
});
