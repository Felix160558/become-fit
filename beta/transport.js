(() => {
'use strict';
const {apikey,endpoint,spki}=window.relay;
const enc=new TextEncoder(),hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const fail=message=>{throw Error(message)};
const id='aydew-beta-v1',slot='ticket';
let db;
function b64(data){
 const bytes=new Uint8Array(data);
 let s='';
 for(let n=0;n<bytes.length;n+=16384)s+=String.fromCharCode(...bytes.subarray(n,n+16384));
 return btoa(s);
}
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function rpc(name,args){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),name==='submit'?90000:25000);
 try{
  const r=await fetch(endpoint+'/rest/v1/rpc/aydew_'+name,{
   method:'POST',redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify(args),signal:controller.signal
  });
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))fail('network');
  const value=await r.json();
  if(value?.ok!==true)fail(['missing','expired','denied','busy','quota','invalid'].includes(value?.error)?value.error:'network');
  return value;
 }finally{clearTimeout(timer)}
}
function store(mode,op){
 return new Promise((ok,no)=>{
  const tx=db.transaction('local',mode),s=tx.objectStore('local');
  let out;
  tx.oncomplete=()=>ok(out?.result);
  tx.onabort=()=>no(Error('storage'));
  try{out=op(s)}catch(e){tx.abort();no(e)}
 });
}
const ticket=()=>store('readonly',s=>s.get(slot));
async function confirmReceipt(t){
 if(t.confirmed)return;
 await store('readwrite',s=>{
  const key=s.get(slot);
  key.onsuccess=()=>{
   if(key.result?.job===t.job)s.put({...key.result,confirmed:true},slot);
  };
 });
 t.confirmed=true;
}
async function open(){
 if(!crypto.subtle||!crypto.randomUUID||!window.indexedDB)fail('storage');
 if(!db)db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(id,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('local');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=request.onblocked=()=>reject(Error('storage'));
 });
 const t=await ticket();
 try{if(t)localStorage.setItem(id,'active');else localStorage.removeItem(id)}catch{}
 return t;
}
async function drop(task){
 await store('readwrite',s=>{
  const key=s.get(slot);
  key.onsuccess=()=>{if(key.result?.job===task.job)s.delete(slot)};
 });
 if(!await ticket())try{localStorage.removeItem(id)}catch{}
}
const auth=t=>({p_job:t.job,p_owner:t.owner});
async function prepare(photos,invite){
 const key=await crypto.subtle.importKey('spki',bytes(spki),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
 const raw=random(32),iv=random(12),job=crypto.randomUUID(),owner=hex(random(32));
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},key,raw);
 const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 raw.fill(0);
 const packed=enc.encode(JSON.stringify({v:1,photos:await Promise.all(photos.map(async f=>b64(await f.arrayBuffer())))}));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('aydew-v1:'+job+':input')},aes,packed);
 packed.fill(0);
 const payload=new Uint8Array(ct.byteLength+12);payload.set(iv);payload.set(new Uint8Array(ct),12);
 const task={job,owner,key:aes,began:Date.now()};
 const data={...auth(task),p_invite:invite,p_box:b64(wrapped),p_data:b64(payload)};
 if(data.p_data.length>4000000)fail('invalid');
 // add, not put: two tabs cannot overwrite each other's only receipt.
 await store('readwrite',s=>s.add(task,slot));
 const check=await ticket();
 if(check?.job!==job||check.key?.type!=='secret'||check.key.extractable)fail('storage');
 try{localStorage.setItem(id,'active')}catch{}
 return {task,data};
}
async function unseal(task,i){
 const out=await rpc('image',{...auth(task),p_index:i});
 if(typeof out.image!=='string'||out.image.length>500000)fail('invalid');
 const sealed=bytes(out.image);
 const raw=new Uint8Array(await crypto.subtle.decrypt({
  name:'AES-GCM',iv:sealed.slice(0,12),additionalData:enc.encode('aydew-v1:'+task.job+':result:'+i)
 },task.key,sealed.slice(12)));
 return raw;
}
async function photo(task,i){
 if(!Number.isInteger(i)||i<0||i>6)fail('invalid');
 const raw=await unseal(task,i);
 if(raw[0]!==255||raw[1]!==216||raw.at(-2)!==255||raw.at(-1)!==217)fail('invalid');
 return new Blob([raw],{type:'image/jpeg'});
}
async function report(task){
 const raw=await unseal(task,7);
 if(raw.length>16384)fail('invalid');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 const score=v=>v===null||Number.isFinite(v)&&v>=0&&v<=10;
 const note=(v,n)=>typeof v==='string'&&v.length<=n;
 const pair=o=>o&&score(o.current)&&score(o.ideal);
 if(!pair(data)||data.v!==1||!note(data.method,420)||!Array.isArray(data.rows)||
    data.rows.length>8||!data.rows.every(r=>pair(r)&&note(r.name,24)&&note(r.tip,180)))fail('invalid');
 return data;
}
window.vault=Object.freeze({open,ticket,prepare,photo,report,drop,confirmReceipt,
 submit:data=>rpc('submit',data),
 status:t=>rpc('status',auth(t)),
 async forget(t){
  try{await rpc('forget',auth(t))}catch(e){if(!['missing','expired'].includes(e.message))throw e}
  await drop(t);
 }
});
})();
