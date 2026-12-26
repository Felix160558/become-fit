/* Only the public AYDEW shell and scenery. Bump the release when the shell changes. */
'use strict';
const base=self.registration.scope;
const url=path=>new URL(path,base).href;
const prefix='become-fit:/become-fit/:';
const release=prefix+'17';
const page=url('?v=17');
const entries=new Set(['','index.html','?v=4','?v=5','?v=6','?v=7','?v=11','?v=17'].map(url));
const shell=['journey.js?v=17','studio.css?v=17','assets/aydew-180.png','manifest.webmanifest?v=17'].map(url);
const scenery=['assets/alpine.webp?v=4','assets/roman.woff2','assets/song.woff2',
 'assets/signet.svg?v=17','assets/icon.png?v=17','assets/aydew-512.png'].map(url);
const assets=new Set([...shell,...scenery]);
const phone=url('assets/bloom-phone.mp4?v=6'),compact=url('assets/bloom-compact.mp4?v=7');
const films=new Map([
 [phone,5502355],[compact,1614323],
 [url('assets/bloom-lite.mp4?v=4'),4309526],
]);
// These files are never prefetched at install or by an opening-film message.
const transition=new Map([
 [url('assets/retreat.mp4?v=11'),['video/mp4',1935054]],
 [url('assets/retreat-lite.mp4?v=11'),['video/mp4',613910]],
 [url('assets/horizon.webp?v=11'),['image/webp',46780]],
]);
const openCache=()=>caches.open(release);

self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(new URL(base).pathname!=='/become-fit/')throw Error('Unexpected scope');
 const response=await fetch(page,{cache:'no-cache'});
 const html=await response.clone().text();
 if(response.status!==200||response.redirected||!html.includes('src="journey.js?v=17"')||!html.includes('href="studio.css?v=17"')){
  throw Error('Release not ready');
 }
 const cache=await openCache();
 await cache.addAll(shell.map(src=>new Request(src,{cache:'force-cache'})));
 await cache.put(page,response);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 // Preserve unchanged, verified public files already saved by the previous release.
 const previous=[prefix+'11',prefix+'7',prefix+'6'].find(name=>names.includes(name));
 if(previous){
  try{
   const before=await caches.open(previous),current=await openCache();
   for(const src of [...films.keys(),...transition.keys(),...scenery]){
    const saved=await before.match(src);
    if(!saved||saved.status!==200||saved.redirected||saved.headers.has('Content-Range'))continue;
    const expected=transition.get(src)||(films.has(src)?['video/mp4',films.get(src)]:null);
    if(expected&&(Number(saved.headers.get('Content-Length'))!==expected[1]||
       saved.headers.get('Content-Type')?.split(';')[0]!==expected[0]))continue;
    await current.put(src,saved);
   }
  }catch{}
 }
 await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==release).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));

// Store only a complete response, never a 206 from the video element.
// Browsers can reuse a complete HTTP cache entry after playback.
const saving=new Map();
async function save(src){
 const cache=await openCache();
 if(await cache.match(src))return;
 const response=await fetch(src,{cache:'force-cache'});
 if(response.status!==200||response.redirected||response.headers.has('Content-Range'))return;
 if(films.has(src)){
  const body=await response.blob();
  if(body.type.split(';')[0]!=='video/mp4'||body.size!==films.get(src))return;
  await cache.put(src,new Response(body,{headers:videoHeaders(body.size)}));
 }else await cache.put(src,response);
}
function once(src){
 if(!saving.has(src))saving.set(src,save(src).catch(()=>{}).finally(()=>saving.delete(src)));
 return saving.get(src);
}
self.addEventListener('message',event=>{
 if(!event.source||!entries.has(event.source.url.split('#')[0]))return;
 const src=event.data?.film;
 const list=films.has(src)?[src,...scenery]:scenery;
 event.waitUntil(Promise.all(list.map(once)));
});

const videoHeaders=size=>({'Content-Type':'video/mp4','Content-Length':String(size),'Accept-Ranges':'bytes'});
// WebKit may probe just bytes 0-1 before asking for the rest of a movie.
async function partial(response,range){
 const m=/^bytes=(\d*)-(\d*)$/i.exec(range);
 if(!m||!(m[1]||m[2]))return null;
 const body=await response.blob(),size=body.size;
 const lo=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const hi=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(lo>hi)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 return new Response(body.slice(lo,hi+1),{status:206,headers:{
  ...videoHeaders(hi-lo+1),'Content-Range':'bytes '+lo+'-'+hi+'/'+size
 }});
}
async function read(request,key){
 const cache=await openCache();
 let hit=await cache.match(key);
 // After a slow first visit the compact cut can start instantly. On completion
 // the requested phone version is saved for subsequent playback.
 if(!hit&&key===phone)hit=await cache.match(compact);
 if(!hit&&key===compact)hit=await cache.match(phone);
 if(!hit)return null;
 const range=request.headers.get('Range');
 return range?partial(hit,range):hit;
}
async function storeTransition(key,response){
 const [mime,size]=transition.get(key);
 if(response.status!==200||response.redirected||response.headers.has('Content-Range')||
    response.headers.get('Content-Type')?.split(';')[0]!==mime)return;
 const data=await response.blob();
 if(data.size!==size)return;
 const headers=mime==='video/mp4'?videoHeaders(size):{'Content-Type':mime,'Content-Length':String(size)};
 const cache=await openCache();
 await cache.put(key,new Response(data,{headers}));
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const key=req.mode==='navigate'&&entries.has(req.url)?page:req.url;
 const scenic=transition.has(key);
 if(!scenic&&key!==page&&!assets.has(key)&&!films.has(key))return;
 const ranged=req.headers.has('Range');
 if(ranged&&!films.has(key)&&transition.get(key)?.[0]!=='video/mp4')return;
 // Return the original stream immediately. Persist a copy of the same request
 // in the background, so a cold start never downloads the transition twice.
 let savingScene;
 const result=read(req,key).catch(()=>null).then(async hit=>{
  if(hit)return hit;
  const response=await fetch(req);
  if(scenic&&!ranged)savingScene=storeTransition(key,response.clone()).catch(()=>{});
  return response;
 });
 event.respondWith(result);
 if(scenic&&!ranged)event.waitUntil(result.then(()=>savingScene).catch(()=>{}));
});
