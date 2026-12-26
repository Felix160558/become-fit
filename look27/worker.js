'use strict';
// AYDEW CLIP ViT-B/32. See NOTICE.txt for model provenance.
// The only network requests are for these fixed same-origin static files.
const parts = [
 [
  "v1-9e8fb93662dcbe2f.bin",
  8388608,
  "9e8fb93662dcbe2f1ee7f755c24b8ced0cc2d3677f21176625b2779a27dadf46"
 ],
 [
  "v1-a68fc824398d50ec.bin",
  8388608,
  "a68fc824398d50ec6f0e899037e6c4840b79012e4bdd56da284745b9e67fe375"
 ],
 [
  "v1-f7f9fdf1fa9f6304.bin",
  8388608,
  "f7f9fdf1fa9f630441d9f802bd21907f17dd4bf5ee9e6266d5cffba08e4f026a"
 ],
 [
  "v1-91db7e7af92ed624.bin",
  8388608,
  "91db7e7af92ed624a760bcca9de27ffc0fd089f3712b6703d4b9869112bceddd"
 ],
 [
  "v1-ccfa1b75fb955920.bin",
  8388608,
  "ccfa1b75fb955920b2d595f420363a37142b45fd294deb9d16d0fe02ef71d88a"
 ],
 [
  "v1-4661b3be5db79681.bin",
  8388608,
  "4661b3be5db796816a3911d0bdbe903e666fc2058b1313e3dd594cb0fb41e28e"
 ],
 [
  "v1-b0d9f2a03971ef0e.bin",
  8388608,
  "b0d9f2a03971ef0e1767bc9e4aee893c1fb88ba4a71f6d4d0957c9dc8ec3359c"
 ],
 [
  "v1-921b2cf7c21dab93.bin",
  8388608,
  "921b2cf7c21dab9312bdcd1fcad6d769885fbdaf57813fb0fb30f456fa473918"
 ],
 [
  "v1-8f2cae36f403fb09.bin",
  8388608,
  "8f2cae36f403fb09490f1f7b3dc6c0caa27e341323d78dcaff72b8b7d0ceed26"
 ],
 [
  "v1-53a6d63ba7fa2668.bin",
  8388608,
  "53a6d63ba7fa2668759c9c299508f2163be2218f4ec7426e63adaeb6d40fa85a"
 ],
 [
  "v1-bb1700028cd1337d.bin",
  4832284,
  "bb1700028cd1337d19ad4b783feadcfe9c60570180262f325221bfb30b4fd274"
 ]
];
const kernel = ["mat.wasm", 1308, "6a22409cb4e5a9cf2df1ee97ff2f3e61a2b59a87f983dd7445b4e98c5a52054c"];
const bytes = parts.reduce((a,p)=>a+p[1],0);
const offset=2*1024*1024;
const scratch=offset+bytes;
let ready;
const cacheName='aydew-look27-clip-v1';
function indexedAssets(){
  return new Promise((resolve,reject)=>{
    const request=self.indexedDB.open(cacheName,1);
    let abandoned=false;
    const timer=setTimeout(()=>{abandoned=true;reject(Error('storage-timeout'));},4000);
    request.onupgradeneeded=()=>request.result.createObjectStore('assets');
    request.onerror=()=>{clearTimeout(timer);reject(request.error);};
    request.onsuccess=()=>{
      clearTimeout(timer);
      const db=request.result;
      if(abandoned){db.close();return;}
      db.onversionchange=()=>db.close();
      const run=(url,data)=>new Promise((done,fail)=>{
        const tx=db.transaction('assets',data?'readwrite':'readonly');
        const store=tx.objectStore('assets');
        const query=data?store.put(data,url.pathname):store.get(url.pathname);
        tx.oncomplete=()=>done(query.result);
        tx.onabort=()=>fail(tx.error);
      });
      resolve({read:url=>run(url),write:run,close:()=>db.close()});
    };
  });
}
async function httpAssets(){
  const cache=await self.caches.open(cacheName);
  return {
    async read(url){const res=await cache.match(url.href);return res&&res.arrayBuffer();},
    write:(url,data)=>cache.put(url.href,new Response(data)),
    close(){}
  };
}
async function storage(){
  if(self.location.protocol!=='https:'||self.location.pathname!=='/become-fit/look27/worker.js')return;
  // WebKit's transient CacheStorage can vanish upon a whole-page reload.
  // Select one backend per load. Only the 12 fixed model files are eligible.
  const ua=self.navigator.userAgent;
  const webkit=/AppleWebKit/i.test(ua)&&(!/(?:Chrome|Chromium|Edg|OPR)\//.test(ua)||/iPhone|iPad|iPod/.test(ua));
  const order=webkit?[indexedAssets,httpAssets]:[httpAssets,indexedAssets];
  for(const open of order){
    try{return await open();}catch{}
  }
}
async function checked(data,length,hash) {
  if(!(data instanceof ArrayBuffer)||data.byteLength!==length) throw Error('model-size');
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==hash) throw Error('model-hash');
  return data;
}
async function asset([file,length,hash],cache) {
  const url=new URL(file,self.location.href);
  if(cache)try {
    const found=await cache.read(url);
    if(found)return await checked(found,length,hash);
  }catch{ /* Corrupt or evicted. Refetch from the fixed asset URL. */ }
  const response=await fetch(url,{
    credentials:'omit', mode:'same-origin', redirect:'error', referrerPolicy:'no-referrer',
    cache:'no-store'
  });
  if(!response.ok) throw Error('model-fetch');
  const data=await checked(await response.arrayBuffer(),length,hash);
  if(cache)try{
    await cache.write(url,data);
  }catch{ /* No storage quota needed to score. */ }
  return data;
}
async function load(id) {
  const cache=await storage();
  try{return await loadAssets(id,cache);}
  finally{if(cache)cache.close();}
}
async function loadAssets(id,cache) {
  let loaded=0;
  const pages=Math.ceil((scratch+4*1024*1024)/65536);
  let memory,fast;
  try {
    const wasm=await asset(kernel,cache);
    memory=new WebAssembly.Memory({initial:pages,maximum:pages});
    const {instance}=await WebAssembly.instantiate(wasm,{env:{memory}});
    if(instance.exports.__heap_base.value<=offset) fast=instance.exports.dense;
  } catch { /* SIMD unavailable or blocked by CSP. Use the JS CPU path. */ }
  const buffer=memory?memory.buffer:new ArrayBuffer(pages*65536);
  // Three bounded download lanes. Static assets only.
  let next=0,at=offset,failed=false;
  async function lane(){
    while(!failed&&next<parts.length) {
      const item=parts[next++],pos=at;
      at+=item[1];
      const part=await asset(item,cache);
      if(failed)return;
      new Uint8Array(buffer,pos,item[1]).set(new Uint8Array(part));
      loaded+=item[1];
      self.postMessage({id,loaded,total:bytes});
    }
  }
  try{await Promise.all([lane(),lane(),lane()]);}
  catch(e){failed=true;throw e;}
  return {buffer,fast};
}
function denseJS(x,y,buffer,pos,m,k,n){
  const scale=new Float32Array(buffer,pos,n),bias=new Float32Array(buffer,pos+4*n,n);
  const w=new Int8Array(buffer,pos+8*n,n*k);
  for(let c=0;c<n;c+=8){
    for(let r=0;r<m;r++){
      let a=0,b=0,d=0,e=0,f=0,g=0,h=0,l=0;
      for(let j=r*k,t=c*k,end=j+k;j<end;j++,t+=8){
        const z=x[j];
        a+=z*w[t]; b+=z*w[t+1]; d+=z*w[t+2]; e+=z*w[t+3];
        f+=z*w[t+4];g+=z*w[t+5];h+=z*w[t+6];l+=z*w[t+7];
      }
      let p=r*n+c;
      y[p]=a*scale[c]+bias[c];y[p+1]=b*scale[c+1]+bias[c+1];
      y[p+2]=d*scale[c+2]+bias[c+2];y[p+3]=e*scale[c+3]+bias[c+3];
      y[p+4]=f*scale[c+4]+bias[c+4];y[p+5]=g*scale[c+5]+bias[c+5];
      y[p+6]=h*scale[c+6]+bias[c+6];y[p+7]=l*scale[c+7]+bias[c+7];
    }
  }
}
function attention(q,k,v,out) {
  const weights=new Float64Array(50);
  for(let h=0;h<768;h+=64)for(let r=0;r<50;r++){
    const start=r*768+h;
    let max=-Infinity,total=0;
    for(let j=0;j<50;j++){
      let a=0,t=j*768+h;
      for(let i=0;i<64;i++)a+=q[start+i]*k[t+i];
      weights[j]=a/8;
      max=Math.max(max,weights[j]);
    }
    for(let j=0;j<50;j++)total+=(weights[j]=Math.exp(weights[j]-max));
    for(let i=0;i<64;i++){
      let a=0;
      for(let j=0,t=h+i;j<50;j++,t+=768)a+=weights[j]*v[t];
      out[start+i]=a/total;
    }
  }
}
// x*Phi(x), using the Abramowitz-Stegun erf approximation (7.1.26).
function gelu(x) {
  for(let i=0;i<x.length;i++){
    const a=x[i],t=1/(1+.3275911*Math.abs(a)*Math.SQRT1_2);
    const tail=.5*t*(.254829592+t*(-.284496736+t*(1.421413741+t*(-1.453152027+t*1.061405429))))*Math.exp(-.5*a*a);
    x[i]=a*(a<0?tail:1-tail);
  }
}
function score(rgb,{buffer,fast}) {
  let cursor=offset,free=scratch;
  function read(n){cursor+=4*n;return new Float32Array(buffer,cursor-4*n,n);}
  function temp(n){free+=4*n;return new Float32Array(buffer,free-4*n,n);}
  function dense(a,b,m,k,n){
    if(fast)fast(a.byteOffset,b.byteOffset,cursor,m,k,n);
    else denseJS(a,b,buffer,cursor,m,k,n);
    cursor+=n*(k+8);
  }
  function norm(a,b,m){
    const w=read(768),bias=read(768);
    for(let r=0;r<m;r++){
      let mean=0,variance=0,start=r*768;
      for(let i=0;i<768;i++)mean+=a[start+i];
      mean/=768;
      for(let i=0;i<768;i++)variance+=(a[start+i]-mean)**2;
      const inv=1/Math.sqrt(variance/768+1e-5);
      for(let i=0;i<768;i++)b[start+i]=(a[start+i]-mean)*inv*w[i]+bias[i];
    }
  }
  const count=50*768,x=temp(count),z=temp(count),q=temp(count),k=temp(count),v=temp(count),wide=temp(count*4);
  const mean=read(3),std=read(3);
  let index=0;
  for(let py=0;py<224;py+=32)for(let px=0;px<224;px+=32)
    for(let j=0;j<32;j++)for(let t=(224*(py+j)+px)*3,end=t+96;t<end;t++)
      wide[index++]=(rgb[t]/255-mean[t%3])/std[t%3];
  x.set(read(768));
  const pos=read(count);
  dense(wide,x.subarray(768),49,3072,768);
  for(let i=0;i<count;i++)x[i]+=pos[i];
  norm(x,x,50);
  for(let layer=0;layer<12;layer++){
    norm(x,z,50);
    dense(z,q,50,768,768);
    dense(z,k,50,768,768);
    dense(z,v,50,768,768);
    attention(q,k,v,z);
    dense(z,q,50,768,768);
    for(let i=0;i<count;i++)x[i]+=q[i];
    norm(x,z,50);
    dense(z,wide,50,768,3072);
    gelu(wide);
    dense(wide,q,50,3072,768);
    for(let i=0;i<count;i++)x[i]+=q[i];
  }
  norm(x,z,1);
  dense(z,q,1,768,512);
  const texts=read(20*512),temperature=read(1)[0];
  if(cursor!==scratch)throw Error('model-layout');
  let length=0;
  for(let i=0;i<512;i++)length+=q[i]*q[i];
  const mult=temperature/Math.sqrt(length);
  const scores=[0,0,0,0,0];
  for(let j=0;j<10;j++){
    let diff=0;
    for(let i=0,t=j*1024;i<512;i++,t++)diff+=q[i]*(texts[t+512]-texts[t]);
    scores[j>>1]+=5/(1+Math.exp(diff*mult));
  }
  if(!scores.every(Number.isFinite))throw Error('model-score');
  return scores;
}
self.onmessage=async ({data:{id,head,body}})=>{
  let model;
  try{
    for(const crop of [head,body])if(crop!=null&&(!(crop instanceof Uint8Array)||crop.length!==224*224*3))throw Error('bad-rgb');
    const scores=[null,null,null,null,null];
    if(head||body){
      if(!ready)ready=load(id).catch(e=>{ready=null;throw e;});
      model=await ready;
      if(head)scores[0]=score(head,model)[0];
      if(body)scores.splice(1,4,...score(body,model).slice(1));
    }
    self.postMessage({id,scores});
  }catch(e){
    self.postMessage({id,error:/^(?:bad-rgb|model-[a-z]+)$/.test(e.message)?e.message:'model-unavailable'});
  }finally{
    if(model)new Uint8Array(model.buffer,scratch).fill(0);
    for(const crop of [head,body])if(crop instanceof Uint8Array)crop.fill(0);
  }
};
