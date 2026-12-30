'use strict';
// Reuse the approved file and v80 cache. Network, progress and playback
// all consume one response. Warm visits bypass the streaming pipeline.
window.AydewDawn=(()=>{
const openingAsset='v1/dawn-master-1080.mp4',openingBytes=44547153;
// A separate, single-slot cache for the public opening only. The film's
// content, not the beta edition or the invite URL, controls reuse.
const masterDigest='2b1f579f69b7af8e80a38ff7b6c2879e98e025a9268eff0bb6659caafae84f5f';
async function validMaster(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==openingBytes)return false;
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===masterDigest;
}
function filmSlot(bytes){
 return new Promise(resolve=>{
  let db,tx,settled=false;
  const timer=setTimeout(()=>finish(null),bytes?5000:1200);
  function finish(value){
   if(settled)return;
   settled=true;clearTimeout(timer);
   if(!value&&tx)try{tx.abort()}catch{}
   db?.close();resolve(value);
  }
  try{
   const open=indexedDB.open('aydew.public.opening',1);
   open.onblocked=open.onerror=()=>finish(null);
   open.onupgradeneeded=()=>open.result.createObjectStore('media');
   open.onsuccess=()=>{
    db=open.result;
    if(settled){db.close();return}
    db.onversionchange=()=>db.close();
    try{
     tx=db.transaction('media',bytes?'readwrite':'readonly');
     const store=tx.objectStore('media');
     // An atomic replacement keeps one master and no partial downloads.
     const op=bytes?store.put(bytes,'master'):store.get('master');
     tx.onabort=tx.onerror=()=>finish(null);
     tx.oncomplete=()=>finish(op.result||null);
    }catch{finish(null)}
   };
  }catch{finish(null)}
 });
}
async function rememberMaster(bytes){
 try{
  // Leave generous space for the album and unsent work. Caching is optional.
  const space=await navigator.storage?.estimate?.();
  if(space&&space.quota-space.usage<openingBytes+128*1024*1024)return;
  await filmSlot(bytes);
 }catch{}
}

async function source(first,signal){
 if(first&&globalThis.crypto?.subtle){
  try{
   const bytes=await filmSlot();
   if(!signal.aborted&&await validMaster(bytes))return {bytes};
  }catch{} // Private storage may be unavailable.
 }
 if(signal.aborted)return {};
 const response=await fetch(openingAsset,{cache:first?'force-cache':'reload',priority:'high',
  credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer',signal});
 if(response.status!==200)throw Error('media');
 return {response,start:performance.now()};
}
function begin(first){
 const controller=new AbortController();
 const result=source(first,controller.signal).catch(error=>({error}));
 return {controller,result};
}
// Only a complete, current QR invitation enters the opening unconditionally.
// Other navigations must let the application decide about outstanding work.
function prime(){
 const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));
 const until=Number(q.get('until'))*1000;
 if(q.get('batch')!=='1'||!/^[a-f0-9]{16}$/.test(q.get('pilot'))||
    !Number.isSafeInteger(until)||until<=Date.now()||!['join','ticket'].every(k=>/^[a-f0-9]{64}$/.test(h.get(k)))||
    matchMedia('(prefers-reduced-motion:reduce)').matches)return null;
 return begin(true);
}
let early=prime();
function take(first){
 const job=early||begin(first);
 early=null;
 return job;
}

const unpack=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
function player(movie,index,signal,fail){
 const Type=[window.MediaSource,window.ManagedMediaSource].find(T=>T?.isTypeSupported?.(index.mime));
 if(!Type)return null;
 const source=new Type(),url=URL.createObjectURL(source);
 let buffer,closed=false;
 function wait(event,target,action){
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(bad,2400);
   function done(){
    clearTimeout(timer);
    target.removeEventListener(event,ok);
    target.removeEventListener('error',bad);
    signal.removeEventListener('abort',bad);
   }
   function ok(){done();resolve()}
   function bad(){done();reject(Error('media buffer'))}
   target.addEventListener(event,ok);
   target.addEventListener('error',bad);
   signal.addEventListener('abort',bad);
   try{action()}catch{bad()}
  });
 }
 const append=bytes=>wait('updateend',buffer,()=>buffer.appendBuffer(bytes));
 async function open(){
  await wait('sourceopen',source,()=>{movie.src=url});
  if(closed||signal.aborted)return;
  source.duration=16;
  buffer=source.addSourceBuffer(index.mime);
  // The master uses a two-frame edit list for AVC reordering.
  buffer.timestampOffset=-2/60;
  await append(unpack(index.init));
 }
 let chain=open().catch(fail);
 return {
  add(part,bytes){
   chain=chain.then(async()=>{
    if(closed||signal.aborted)return;
    const header=unpack(part[3]),segment=new Uint8Array(header.length+bytes.length);
    segment.set(header);segment.set(bytes,header.length);
    await append(segment);
   }).catch(fail);
  },
  async finish(){
   await chain;
   if(!closed&&!signal.aborted)source.endOfStream();
  },
  close(){closed=true;URL.revokeObjectURL(url)}
 };
}
// Estimate how many bytes must already be in hand to meet EVERY subsequent
// decode deadline, including both point-cloud bursts. Cover the first five
// seconds in full, then reserve 24% bandwidth and .7 s of decoder lead.
// A short window rejects a fast initial burst followed by a slower link.
function runway(parts,start){
 const samples=[[start,0]];
 const minimum=parts[parts.findIndex(([frame])=>frame>=5*60)-1][1];
 let tick=0,needed=openingBytes;
 return n=>{
  const now=performance.now();
  if(now-tick<75)return needed;
  tick=now;
  samples.push([now,n]);
  while(samples.length>2&&samples[1][0]<now-1400)samples.shift();
  const [at,old]=samples[0];
  if(now-start<180||now===at)return needed;
  let recent=0;
  while(recent+1<samples.length&&samples[recent+1][0]<=now-500)recent++;
  const [last,before]=samples[recent];
  const speed=760*Math.min(n/(now-start),(n-old)/(now-at),(n-before)/(now-last));
  needed=minimum;
  for(const [frame,end] of parts){
   needed=Math.max(needed,end-speed*Math.max(0,frame/60-.70));
  }
  return needed;
 };
}

async function load(job,movie,{progress,ready,complete,fail}){
 const {signal}=job.controller;
 const {bytes,response,start,error}=await job.result;
 if(signal.aborted)return;
 if(error)throw error;
 const index=window.AydewDawnIndex;
 let stream=null,started=false,verified=null,resume=0;
 function full(data){
  if(signal.aborted)return;
  const url=URL.createObjectURL(new Blob([data],{type:'video/mp4'}));
  signal.addEventListener('abort',()=>URL.revokeObjectURL(url),{once:true});
  movie.onerror=fail;
  movie.src=url;
  if(resume>0)movie.currentTime=resume;
  ready();
 }
 if(bytes){complete();full(bytes);return}
 function fallback(){
  if(!stream||signal.aborted)return;
  resume=started?movie.currentTime:0;
  stream.close();stream=null;
  movie.onerror=null;
  movie.pause();
  if(verified)full(verified);
 }
 if(index&&globalThis.crypto?.subtle&&response.body?.getReader){
  try{
   movie.onerror=fallback;
   stream=player(movie,index,signal,fallback);
   signal.addEventListener('abort',()=>stream?.close(),{once:true});
  }catch{fallback()}
 }
 let data;
 if(!response.body?.getReader)data=new Uint8Array(await response.arrayBuffer());
 else{
  const reader=response.body.getReader();
  data=new Uint8Array(openingBytes);
  const threshold=stream&&runway(index.parts,start);
  let n=0,k=0;
  while(!signal.aborted){
   const {done,value}=await reader.read();
   if(done)break;
   if(signal.aborted)return;
   data.set(value,n);n+=value.length;
   while(stream&&k<index.parts.length&&index.parts[k][1]<=n){
    const part=index.parts[k],from=k?index.parts[k-1][1]:index.start;
    const payload=data.subarray(from,part[1]);
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',payload));
    if(signal.aborted)return;
    if(btoa(String.fromCharCode(...hash))!==part[2])throw Error('invalid frame');
    stream?.add(part,payload);
    k++;
   }
   if(!started){
    const goal=stream?threshold(n):openingBytes;
    progress(Math.min(99,Math.floor(100*n/goal)));
    if(stream&&performance.now()-start>=700&&n>=goal&&n<openingBytes&&movie.buffered.length&&movie.buffered.end(0)>=5){
     started=true;ready();
    }
   }
  }
  if(n!==openingBytes)throw Error('incomplete');
 }
 if(signal.aborted)return;
 const save=!!globalThis.crypto?.subtle;
 if(data.length!==openingBytes||save&&!await validMaster(data.buffer))throw Error('invalid film');
 if(signal.aborted)return;
 verified=data.buffer;
 if(stream){
  try{await stream.finish()}catch{fallback()}
  if(signal.aborted)return;
  if(stream&&!started){started=true;ready()}
 }else full(verified);
 complete();
 if(save)void rememberMaster(verified);
}
return Object.freeze({take,load});
})();
