/* Repack GitHub Pages PWA worker, v2026.12.28.12.
   Network first for app shell/assets; never intercept Microsoft Forms or cache
   SharePoint data, employee identifiers, or packouts.json.
*/
const CACHE = 'repack-shell-2026.12.28.12';
const BASE = new URL(self.registration.scope);
const SHELL = new URL('index.html', BASE).href;
const ALLOW = /\.(?:html|js|css|png|svg|webmanifest)$/i;
self.addEventListener('install', event => {self.skipWaiting();});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('repack-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET') return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin || !url.pathname.startsWith(BASE.pathname)) return;
  if(/(?:\/packouts\.json|\/version\.json|\/service-worker\.js)$/i.test(url.pathname)) return;
  const navigation=request.mode==='navigate';
  if(!navigation&&!ALLOW.test(url.pathname))return;
  event.respondWith((async()=>{
    try {
      // Always request current version, not WebKit's existing HTTP cached response.
      const live=await fetch(new Request(request,{cache:'no-store'}));
      if(live.ok&&live.type==='basic'){
        const cache=await caches.open(CACHE);
        // Cache only public static app resources; never third-party/employee data.
        event.waitUntil((async()=>{
          const one=live.clone();
          const two=navigation?live.clone():null;
          await cache.put(request,one);
          if (two) await cache.put(SHELL,two);
        })());
      }
      return live;
    } catch(e) {
      const cache=await caches.open(CACHE);
      return (await cache.match(request)) || (navigation ? await cache.match(SHELL) : undefined) || Response.error();
    }
  })());
});
