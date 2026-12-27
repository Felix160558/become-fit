/* Only exact, public AYDEW resources. Never intercept private origins, codes or uploads. */
'use strict';
const base=self.registration.scope;
const url=path=>new URL(path,base).href;
const prefix='become-fit:/become-fit/:';
const release=prefix+'28';
const page=url('?v=28');
const entries=new Set(['','index.html','?v=4','?v=5','?v=6','?v=7','?v=11','?v=17','?v=18','?v=19','?v=20','?v=20.1','?v=21','?v=22','?v=23','?v=25','?v=26','?v=27','?v=27.1','?v=28','?try=20'].map(url));
const shell=['journey.js?v=28','invite.js?v=20','studio.css?v=28','assets/aydew-512.png?v=19','assets/wordmark.svg?v=22','assets/wordmark-day.svg?v=22','apple-touch-icon.png','manifest.webmanifest?v=19'].map(url);
const scenery=['assets/alpine.webp?v=4','assets/roman.woff2','assets/rose.webp?v=4',
 'assets/signet.svg?v=19','assets/icon.png?v=19'].map(url);
const extras=['assets/capture.webp','assets/study.webp'].map(url);
const daily=url('daily/?v=28');
const dailyEntries=new Set(['','index.html','?v=14','?v=17','?v=18','?v=19','?v=20','?v=21','?v=22','?v=23','?v=25','?v=26','?v=27','?v=27.1','?v=28'].map(path=>url('daily/'+path)));
const classic=url('daily/classic.html?v=28');
const classicEntries=new Set([classic,url('daily/classic.html'),url('daily/classic.html?v=27')]);
const dailyMarker='<meta name="aydew-daily-release" content="28">';
const dailyAssets=new Map([
 [url('daily/song.woff2?v=27'),url('daily/song.woff2?v=28')],
 [url('assets/alpine.webp'),url('assets/alpine.webp?v=4')],
 [url('assets/wordmark-day.svg'),url('assets/wordmark-day.svg?v=22')]]);
const dayFiles=['classic.css?v=28','day.css?v=22','plan.css?v=22','day.js?v=22','store.js?v=14','plan.js?v=14',
 'goal.js?v=28','song.woff2?v=28','glow.js?v=22','summit.js?v=14','manifest.webmanifest?v=19','art/morning.webp','art/lake.woff2',
 'art/food.webp','art/skin.webp','art/hair.webp','art/move.webp'].map(path=>url('daily/'+path));
const assets=new Set([...shell,...scenery,...extras,daily,classic,...dayFiles]);
const films=new Map([
 [url('assets/bloom-phone.mp4?v=6'),5502355],[url('assets/bloom-compact.mp4?v=7'),1614323],
 [url('assets/bloom-lite.mp4?v=4'),4309526],
]);
// Transition assets are loaded only when the UI asks for them.
const transition=new Map([
 [url('assets/retreat.mp4?v=11'),['video/mp4',1935054]],
 [url('assets/retreat-lite.mp4?v=11'),['video/mp4',613910]],
 [url('assets/horizon.webp?v=11'),['image/webp',46780]],
]);
const media=new Map([...transition,...Array.from(films,([link,size])=>[link,['video/mp4',size]])]);
const openCache=()=>caches.open(release);

const priorReleases=['27.1','27','26','25','23','22','21','20.1','20','19','18','17','11','7','6'].map(v=>prefix+v);
async function keepDownloads(cache){
 const names=await caches.keys();

 const reuse=new Set([...media.keys(),...scenery,...extras,...dayFiles]);
 // 27.1 used a separate 27 cache for playback on mobile.
 for(const previous of priorReleases.filter(name=>names.includes(name))){
  const before=await caches.open(previous);
  for(const req of await before.keys()){
   // Reuse only allowlisted, unchanged public URLs. Never copy an entire cache.
   if(req.method!=='GET'||!reuse.has(req.url))continue;
   try{
    const saved=await before.match(req);
    if(!saved||saved.status!==200||saved.redirected||saved.headers.has('Content-Range'))continue;
    const expected=media.get(req.url);
    if(expected&&(Number(saved.headers.get('Content-Length'))!==expected[1]||
       saved.headers.get('Content-Type')?.split(';')[0]!==expected[0]))continue;
    await cache.put(req.url,saved);
    reuse.delete(req.url);
   }catch{/* A single unavailable optional asset must not discard the others. */}
  }
 }
}


self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(new URL(base).pathname!=='/become-fit/')throw Error('Unexpected scope');
 const response=await fetch(page,{cache:'no-cache'});
 const html=await response.clone().text();
 if(response.status!==200||response.redirected||!html.includes('src="journey.js?v=28"')||
    !html.includes('href="studio.css?v=28"')||!html.includes('src="invite.js?v=20"'))throw Error('Release not ready');
 const cache=await openCache();
 const [current,calendar]=await Promise.all([daily,classic].map(src=>fetch(src,{cache:'no-cache',redirect:'error',credentials:'omit'})));
 if(current.status!==200||calendar.status!==200||
    !(await current.clone().text()).includes(dailyMarker)||
    !(await calendar.clone().text()).includes('goal.js?v=28'))throw Error('Daily release not ready');
 await keepDownloads(cache).catch(()=>{});
 const required=[...shell,...dayFiles,...dailyAssets.values(),url('assets/signet.svg?v=19')];
 await Promise.all([...new Set(required)].map(async src=>{
  if(await cache.match(src))return;
  await cache.add(new Request(src,{cache:'force-cache',redirect:'error',credentials:'omit'}));
 }));
 await Promise.all([cache.put(page,response),cache.put(daily,current),cache.put(classic,calendar)]);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(n=>priorReleases.includes(n)).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));

const videoHeaders=size=>({'Content-Type':'video/mp4','Content-Length':String(size),'Accept-Ranges':'bytes'});
// Keep a complete, validated file. A probe or truncated response is never a movie.
async function persist(src,response){
 if(response.redirected)return;
 const expected=media.get(src);
 if(!expected){
  if(response.status!==200||response.headers.has('Content-Range'))return;
  if(src===daily&&!(await response.clone().text()).includes(dailyMarker))return;
  if(src===classic&&!(await response.clone().text()).includes('goal.js?v=28'))return;
  return (await openCache()).put(src,response);
 }
 const [type,size]=expected;
 if(response.headers.get('Content-Type')?.split(';')[0]!==type)return;
 const range=response.headers.get('Content-Range');
 if(response.status===206?range!=='bytes 0-'+(size-1)+'/'+size:response.status!==200||range)return;
 const data=await response.blob();
 if(data.size!==size)return;
 const headers=type==='video/mp4'?videoHeaders(size):{'Content-Type':type,'Content-Length':String(size)};
 await (await openCache()).put(src,new Response(data,{headers}));
}
const saving=new Map();
function once(src,fn){
 if(!saving.has(src))saving.set(src,fn().catch(()=>{}).finally(()=>saving.delete(src)));
 return saving.get(src);
}
function warm(src){
 return once(src,async()=>{
  if(await (await openCache()).match(src))return;
  await persist(src,await fetch(src,{cache:'force-cache',redirect:'error',credentials:'omit'}));
 });
}
self.addEventListener('message',event=>{
 if(!event.source||!entries.has(event.source.url.split('#')[0]))return;
 const {film,extras:more}=event.data||{};
 event.waitUntil((async()=>{
  if(films.has(film))await warm(film);
  await Promise.all(scenery.map(warm));
  if(more){
   await Promise.all(extras.map(warm));
   for(let i=0;i<dayFiles.length;i+=3)await Promise.all(dayFiles.slice(i,i+3).map(warm));
   await warm(daily);
  }
 })());
});

// WebKit may ask for bytes 0-1 first. Never switch files between byte ranges.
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
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 // Some engines retain the client-side #login fragment on navigations.
 const target=req.url.split('#')[0];
 const navigation=req.mode==='navigate';
 const key=navigation&&entries.has(target)?page:navigation&&dailyEntries.has(target)?daily:
  navigation&&classicEntries.has(target)?classic:(dailyAssets.get(target)||target);
 if(key!==page&&!assets.has(key)&&!media.has(key))return;
 const range=req.headers.get('Range');
 if(range&&media.get(key)?.[0]!=='video/mp4')return;
 let save;
 const result=(async()=>{
  const hit=await openCache().then(cache=>cache.match(key)).catch(()=>null);
  if(hit){
   const out=range?await partial(hit,range):hit;
   if(out)return out;
  }
  const response=key===target?await fetch(req):await fetch(key,{cache:'no-cache',redirect:'error',credentials:'omit'});
  // Leave the network stream with the player and store a copy only for a full request.
  const size=media.get(key)?.[1];
  if(key!==page&&!saving.has(key)&&(!range||size&&response.headers.get('Content-Range')==='bytes 0-'+(size-1)+'/'+size)){
   const copy=response.clone();
   save=once(key,()=>persist(key,copy));
  }
  return response;
 })();
 event.respondWith(result);
 event.waitUntil(result.then(()=>save).catch(()=>{}));
});
