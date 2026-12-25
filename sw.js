/* Only the public Become Fit intro. Bump the release when the shell changes. */
'use strict';
const base=self.registration.scope;
const url=path=>new URL(path,base).href;
const prefix='become-fit:/become-fit/:';
const release=prefix+'7';
const page=url('?v=7');
const entries=new Set(['','index.html','?v=4','?v=5','?v=6','?v=7'].map(url));
const shell=['journey.js?v=7','studio.css?v=6'].map(url);
const scenery=['assets/alpine.webp?v=4','assets/roman.woff2','assets/song.woff2',
 'assets/signet.svg','assets/icon.png'].map(url);
const assets=new Set([...shell,...scenery]);
const phone=url('assets/bloom-phone.mp4?v=6'),compact=url('assets/bloom-compact.mp4?v=7');
const films=new Map([
 [phone,5502355],[compact,1614323],
 [url('assets/bloom-lite.mp4?v=4'),4309526],
]);
const openCache=()=>caches.open(release);

self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(new URL(base).pathname!=='/become-fit/')throw Error('Unexpected scope');
 const response=await fetch(page,{cache:'no-cache'});
 if(response.status!==200||response.redirected||!(await response.clone().text()).includes('src="journey.js?v=7"')){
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
 if(names.includes(prefix+'6')){
  try{
   const before=await caches.open(prefix+'6'),current=await openCache();
   for(const src of [phone,...scenery]){
    const saved=await before.match(src);
    if(!saved||saved.status!==200)continue;
    if(src===phone&&Number(saved.headers.get('Content-Length'))!==films.get(phone))continue;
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
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const key=req.mode==='navigate'&&entries.has(req.url)?page:req.url;
 if(key!==page&&!assets.has(key)&&!films.has(key))return;
 if(req.headers.has('Range')&&!films.has(key))return;
 event.respondWith(read(req,key).catch(()=>null).then(hit=>hit||fetch(req)));
});
