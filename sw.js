const root=self.registration.scope;
const prefix='azkar-offline-';
const cacheName=prefix+'v1';
const assets=['manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].map(x=>new URL(x,root).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 const response=await fetch(root,{cache:'reload'});
 if(!response.ok||response.redirected||!(await response.clone().text()).includes('id="reader"'))throw Error('Missing reader');
 await cache.put(root,response);
 await cache.addAll(assets);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(root))return;
 const url=new URL(req.url);url.search='';url.hash='';
 const page=req.mode==='navigate'&&(url.href===root||url.href===root+'index.html');
 if(!page&&!assets.includes(url.href))return;
 const key=page?root:url.href;
 const cached=caches.open(cacheName).then(cache=>cache.match(key)).catch(()=>null);
 const fresh=fetch(req,{cache:'no-cache'}).then(async response=>{
   if(!response.ok||response.redirected)throw Error('Offline');
   if(page&&!(await response.clone().text()).includes('id="reader"'))throw Error('Incomplete page');
   const copy=response.clone();
   try{await (await caches.open(cacheName)).put(key,copy)}catch{}
   return response;
 });
 event.waitUntil(fresh.catch(()=>{}));
 event.respondWith((async()=>{
  try{
   return await Promise.race([fresh,new Promise((resolve,reject)=>setTimeout(()=>reject(Error('Timeout')),2300))]);
  }catch{
   return (await cached)||fresh;
  }
 })());
});
