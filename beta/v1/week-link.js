// Parent-only adapter. No bootstrap requests. Questionnaire enums mirror daily/choose/questions.js.
(()=>{
'use strict';
const catalog={
 food:[
  ["aim","mix balance regular"],
  ["adult","yes"],
  ["limit","some plant none"],
  ["dish","tofu egg chicken",["limit","some"]],
  ["meals","two three varies"],
  ["target","first last either",["meals","two"]],
  ["target3","first mid last either",["meals","three"]],
  ["anchor","wake pause next",["meals","varies"]],
  ["source","order canteen cook"],
  ["budget","low mid open",["source","order"]],
  ["menu","box pick fast",["source","order"]],
  ["window","box pick buffet",["source","canteen"]],
  ["prep","five quarter long",["source","cook"]],
  ["tools","ready heat pot",["source","cook"]],
  ["taste","light rich plain"],
 ],
 skin:[
  ["aim","dry oil calm less"],
  ["feel","react ok"],
  ["zone","cheek t whole",["aim","dry"]],
  ["oil","early mid late",["aim","oil"]],
  ["trigger","rub new heat unknown",["aim","calm"]],
  ["crowd","wash layers think",["aim","less"]],
  ["shelf","both cream wash none"],
  ["sun","inside way outside"],
  ["spf","yes no",["sun","way","outside"]],
  ["timing","am pm short"],
 ],
 hair:[
  ["aim","lift part side curl"],
  ["lift","front top back",["aim","lift"]],
  ["part","little half full",["aim","part"]],
  ["side","ear glass wide",["aim","side"]],
  ["curl","soft wave end",["aim","curl"]],
  ["texture","flat puff wave straight unknown"],
  ["density","fine thick normal unknown"],
  ["time","quick short long"],
  ["tool","hand comb air",["time","short","long"]],
  ["cut","keep trim new"],
  ["length","short ear shoulder long",["cut","trim","new"]],
 ],
 move:[
  ["aim","mix strength stamina start"],
  ["adult","yes"],
  ["risk","no"],
  ["base","new some regular"],
  ["focus","whole legs upper",["aim","mix","strength"]],
  ["reserve","few right easy unknown",[["aim","mix","strength"],["base","some","regular"]]],
  ["pace","short middle long unknown",["aim","stamina","start"]],
  ["place","home out gym"],
  ["gear","body bell band",[["place","home"],["aim","strength","mix"]]],
  ["noise","quiet free",["place","home"]],
  ["days","one two three four"],
  ["time","five ten twenty thirty"],
  ["window","wake day night any"],
 ],
};
const prefix='aydew-week-key-1:',enc=new TextEncoder();
const fail=code=>{throw Error(code)};
const check=value=>{if(!value)fail('invalid')};
const valid=m=>typeof m==='string'&&Object.hasOwn(catalog,m);
const shape=(x,keys)=>check(x&&typeof x==='object'&&!Array.isArray(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)));
function request(x){
 shape(x,['version','purpose','module','requestId','answers']);
 const {version,purpose,module,requestId,answers}=x;
 check(version==='week-1'&&purpose==='aydew-plan-text-1'&&valid(module)&&typeof requestId==='string'&&/^[a-f0-9]{32}$/.test(requestId));
 const facts={},match=r=>!r||(Array.isArray(r[0])?r.every(match):r.slice(1).includes(facts[r[0]]));
 for(const [k,values,when] of catalog[module]){
  if(!match(when))continue;
  const value=answers?.[k];
  check(values.split(' ').includes(value));
  facts[k]=value;
 }
 shape(answers,Object.keys(facts));
 return {version,purpose,module,requestId,answers:facts};
}
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const aes=(iv,aad)=>({name:'AES-GCM',iv,additionalData:enc.encode(aad)});
async function seal(key,aad,plain){
 const iv=random(12),cipher=await crypto.subtle.encrypt(aes(iv,aad),key,plain);
 const box=new Uint8Array(12+cipher.byteLength);
 box.set(iv);box.set(new Uint8Array(cipher),12);return b64(box);
}
async function unseal(key,aad,s){
 check(typeof s==='string'&&s.length<=49152);
 const box=decode(s);
 return new Uint8Array(await crypto.subtle.decrypt(aes(box.slice(0,12),aad),key,box.slice(12)));
}
const known=['quota','denied','expired','busy','network','incomplete','locked','missing','invalid','aborted'];
function ensure(signal){if(signal.aborted)fail('aborted')}
async function bounded(signal,ms,work){
 const ctrl=new AbortController(),stop=()=>ctrl.abort();
 const timer=setTimeout(stop,ms);
 try{
  if(signal?.aborted)fail('aborted');
  signal?.addEventListener('abort',stop,{once:true});
  return await Promise.race([new Promise((_,reject)=>ctrl.signal.addEventListener('abort',()=>reject(Error('network')),{once:true})),work(ctrl.signal)]);
 }catch(e){
  fail(signal?.aborted?'aborted':known.includes(e?.message)?e.message:'network');
 }finally{
  clearTimeout(timer);signal?.removeEventListener('abort',stop);stop();
 }
}
function setup(){
 const {vault,relay}=window;
 if(vault?.batch!==true||typeof vault.weekRpc!=='function'||relay?.direct!==true||!relay.spki||!crypto.subtle||!navigator.locks?.request)fail('missing');
 return {vault,spki:relay.spki};
}
async function readTicket(host,signal){
 ensure(signal);
 const t=await (host.vault.weekTicket||host.vault.ticket)();
 ensure(signal);
 return t;
}
async function receipt(host,signal,prior){
 return verifyReceipt(host,await readTicket(host,signal),prior);
}
function verifyReceipt(host,t,prior){
 if(!t||t.confirmed!==true||typeof t.job!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(t.job)||
  typeof t.owner!=='string'||!/^[a-f0-9]{64}$/.test(t.owner)||t.key?.type!=='secret'||t.key.extractable!==false||
  t.key.algorithm?.name!=='AES-GCM'||t.key.algorithm.length!==256||!['encrypt','decrypt'].every(u=>t.key.usages.includes(u)))fail('missing');
 if(window.vault!==host.vault||prior&&(t.job!==prior.job||t.owner!==prior.owner))fail('locked');
 return {job:t.job,owner:t.owner,key:t.key};
}
async function rpc(h,t,signal,op,args={}){
 await receipt(h,signal,t);
 ensure(signal);
 const v=await h.vault.weekRpc(op,{p_job:t.job,p_owner:t.owner,...args},signal);
 await receipt(h,signal,t);
 if(v?.ok!==true)fail(known.includes(v?.error)?v.error:'network');
 return v;
}
function accessState(r,module){
 if(!Array.isArray(r.used)||!r.used.every(valid)||typeof r.available!=='boolean')return 'invalid';
 if(r.used.includes(module))return 'used';
 if(r.used.length>=4)return 'invalid';
 // The Worker uses one flag for both its budget and concurrency checks.
 return r.available?'ready':'limited';
}
async function available(module){
 try{
  if(module!==undefined&&!valid(module))return false;
  return await bounded(null,4900,async signal=>{
   const h=setup(),t=await receipt(h,signal);
   return accessState(await rpc(h,t,signal,'ready'),module)==='ready';
  });
 }catch{return false}
}
// Only a reason code crosses into the questionnaire. Readiness sends no answers.
async function moveAccess(){
 if(!window.vault?.batch)return 'entry';
 let h;
 try{h=setup()}catch{return 'device'}
 try{
  return await bounded(null,4900,async signal=>{
   let row;
   try{row=await readTicket(h,signal)}catch{return 'storage'}
   if(!row)return 'absent';
   if(row.confirmed!==true)return 'pending';
   const t=verifyReceipt(h,row);
   try{return accessState(await rpc(h,t,signal,'ready'),'move')}
   catch(e){
    // A portrait in progress also fails the service's completed-parent test.
    if(e.message==='expired'&&row.batchPending)return 'pending';
    throw e;
   }
  });
 }catch(e){return e.message}
}
// Only expiry and a sealed AES key + digest survive refresh. The job, module
// and request id are bound by AAD. Never replace an unreadable or foreign key.
async function credential(t,r,aad,plain,resume,signal){
 const name=prefix+r.requestId;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',plain));
 return navigator.locks.request(prefix,{signal},async()=>{
  ensure(signal);
  const now=Date.now();
  for(let i=localStorage.length-1;i>=0;i--){
   const k=localStorage.key(i);
   if(!k?.startsWith(prefix)||k===name)continue;
   const exp=Number(localStorage.getItem(k)?.split('.')[0]);
   if(exp<=now)localStorage.removeItem(k);
  }
  const old=localStorage.getItem(name);
  if(old!==null){
   const [exp,box]=old.split('.');
   if(!/^\d{13}$/.test(exp)||Number(exp)<=now)fail('expired');
   const data=await unseal(t.key,aad+'local:'+exp,box).catch(()=>fail('locked'));
   try{
    if(data.length!==64||!digest.every((v,i)=>data[i+32]===v))fail('locked');
    return data.slice(0,32);
   }finally{data.fill(0)}
  }
  if(resume)fail('missing');
  const exp=now+20*60000,data=random(64);
  try{
   data.set(digest,32);
   const box=await seal(t.key,aad+'local:'+exp,data);
   ensure(signal);
   localStorage.setItem(name,exp+'.'+box);
   return data.slice(0,32);
  }finally{data.fill(0)}
 });
}
function result(raw,r){
 const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 shape(v,['version','requestId','module','days']);
 const {requestId,module}=r;
 check(v.version===r.version&&v.requestId===requestId&&v.module===module&&Array.isArray(v.days)&&v.days.length===7);
 const rows=v.days.map((value,i)=>{
  shape(value,['pick','basis','cue']);
  check(Number.isInteger(value.pick)&&value.pick>=0&&value.pick<7&&typeof value.basis==='string'&&Object.hasOwn(r.answers,value.basis)&&!['adult','risk'].includes(value.basis)&&
   typeof value.cue==='string'&&value.cue.length>=5&&value.cue.length<=48&&!/[<>\p{C}]/u.test(value.cue));
  return {requestId,module,type:'day',day:i+1,value};
 });
 rows.push({requestId,module,type:'done'});
 return enc.encode(rows.map(x=>JSON.stringify(x)+'\n').join(''));
}
function pause(signal){
 ensure(signal);
 return new Promise(resolve=>{
  const timer=setTimeout(wake,1800);
  function wake(){clearTimeout(timer);signal.removeEventListener('abort',wake);resolve()}
  signal.addEventListener('abort',wake,{once:true});
 });
}
async function connect(input,signal,resume=false){
 return bounded(signal,114500,async active=>{
  const r=request(input),h=setup(),t=await receipt(h,active);
  const aad='aydew-week-1:'+t.job+':'+r.requestId+':'+r.module+':';
  const plain=enc.encode(JSON.stringify(r));
  let key,raw;
  try{
   raw=await credential(t,r,aad,plain,resume,active);
   key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
   if(!resume){
    const pub=await crypto.subtle.importKey('spki',decode(h.spki),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
    const p_box=b64(await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,raw));
    const p_data=await seal(key,aad+'input',plain);
    await rpc(h,t,active,'send',{p_req:r.requestId,p_module:r.module,p_box,p_data});
   }
  }finally{raw?.fill(0);plain.fill(0)}
  for(;;){
   const state=await rpc(h,t,active,'read',{p_req:r.requestId});
   if(state.status==='failed')fail('incomplete');
   if(state.status==='done'){
    let bytes;
    try{bytes=result(await unseal(key,aad+'result',state.data),r)}catch{fail('invalid')}
    await receipt(h,active,t);
    return new ReadableStream({start(c){c.enqueue(bytes);c.close()}});
   }
   if(!['queued','running'].includes(state.status))fail('invalid');
   await pause(active);
  }
 });
}
window.AydewWeekLink=Object.freeze({available,moveAccess,connect});
})();
