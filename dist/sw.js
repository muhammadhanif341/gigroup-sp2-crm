const CACHE='gigroup-offline-stock-out-v2';
const shell=['/','/offline.html','/theme.js','/theme.css','/dark-theme.css','/language.js','/language.css','/print-header.js','/print-header.css','/inventory-cards.css','/xlsx.full.min.js','/jsQR.js','/qr-generator.js','/inventory-labels.js','/item-photos.js','/sap-completion.js','/pwa.js','/workshop.js','/workshop.css','/purchase-requests.js','/offline-stock-out.js','/cloud.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('gigroup-offline-') && key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  const path=url.pathname==='/index.html'?'/':url.pathname;
  if(!shell.includes(path))return;
  event.respondWith((async()=>{
    try{
      const res=await fetch(req,{cache:'no-cache'});
      if(res.ok&&!url.search){const cache=await caches.open(CACHE);await cache.put(path,res.clone())}
      return res;
    }catch{
      return (await caches.match(path))||Response.error();
    }
  })());
});
