(() => {
'use strict';
const {endpoint,spki}=window.relay;
const enc=new TextEncoder(),hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const fail=message=>{throw Error(message)};
// The opt-in pilot gets an isolated receipt. Never replace a legacy portrait.
const fragment=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
const pilot=fragment.has('ticket')||query.has('pilot');
const pilotId=query.get('pilot');
const batch=pilot&&query.get('batch')==='1';
const id=pilot?'aydew-pilot-v1-'+pilotId:'aydew-beta-v1',slot='ticket-direct-v1';
let db;
function b64(data){
 const bytes=new Uint8Array(data);
 let s='';
 for(let n=0;n<bytes.length;n+=16384)s+=String.fromCharCode(...bytes.subarray(n,n+16384));
 return btoa(s);
}
function bytes(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 const text=atob(s),out=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i);
 return out;
}
// Only sealed packets are kept in this page's memory. The durable receipt
// lets a reloaded page read the accepted job without replaying a submission.
const jobs=new Map(),maxJPEG=1500000,maxBox=4*Math.ceil((maxJPEG+28)/3);
const jobKey=a=>a.p_job+':'+a.p_owner+':'+(a.p_req||'');
const silenceMs=18000;
const done=v=>v?.status==='done'||v?.status==='failed';
function checked(v){
 if(v?.ok!==true)fail(['missing','expired','denied','busy','quota','invalid','locked','incomplete'].includes(v?.error)?v.error:'network');
 return v;
}
function evict(key){
 const item=jobs.get(key);
 if(!item)return;
 jobs.delete(key);clearTimeout(item.timeout);item.wake?.();item.stop?.();
}
// Mobile networks can leave a stream half-open. Give a returning page a
// status lookup even when the old connection never signalled EOF.
window.addEventListener('offline',()=>{
 for(const [key,item] of jobs)if(!done(item.value))evict(key);
});
function release(a){
 const prefix=a.p_job+':'+a.p_owner+':';
 for(const key of jobs.keys())if(key.startsWith(prefix))evict(key);
}
function cached(key){
 const item=jobs.get(key);
 if(item&&Date.now()>=item.until){evict(key);return}
 return item;
}
function publish(key,item,v){
 if(jobs.get(key)!==item)return;
 item.value=v;item.shown=false;
 if(done(v)){
  const expires=Date.parse(v.expires);
  item.until=Math.min(Date.now()+60000,Number.isFinite(expires)?expires:Infinity);
  item.timeout=setTimeout(()=>evict(key),Math.max(0,item.until-Date.now()));
  item.stop=null;
 }
 item.wake?.();
 item.next=new Promise(resolve=>{item.wake=resolve});
}
async function* packets(response,live){
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let text='',total=0;
 try{
  for(;;){
   const {value,done:end}=await reader.read();
   total+=value?.byteLength||0;
   if(total>(live?3*maxBox+96000:4300000))fail('network');
   const pieces=decoder.decode(value,{stream:!end}).split('\n');
   for(let i=0;i<pieces.length;i++){
    text+=pieces[i];
    if(live&&text.length>maxBox+64000)fail('network');
    if(i===pieces.length-1&&!end)break;
    if(text.trim())yield checked(JSON.parse(text));
    text='';
   }
   if(end)return;
  }
 }finally{reader.cancel().catch(()=>{})}
}
async function follow(key,item,lines,finish){
 try{
  for await(const v of lines){
   if(jobs.get(key)!==item)return;
   if(!done(v)&&!['queued','running'].includes(v.status))fail('network');
   if(v.draft!==undefined){
    if(!item.live||v.status!=='running'||typeof v.draft!=='string'||v.draft.length>maxBox||
       ![0,1].includes(v.index)||v.index<=item.lastDraft||item.value?.preview)continue;
    item.lastDraft=v.index;
   }
   if(v.usePreview===true){
    if(v.status!=='done'||!Array.isArray(v.images)||v.images[0]!==null||typeof item.value?.preview!=='string')fail('network');
    v.images[0]=item.value.preview;
   }
   publish(key,item,v);
   if(done(v))return;
  }
 }catch{/* A lost stream is recovered with status/read, never another POST to send. */}
 finally{
  if(jobs.get(key)===item&&!done(item.value)){offline(item.root);evict(key)}
  finish();
 }
}
// A proxy may buffer even the first NDJSON line. A read by the same job
// and owner is safe before acknowledgement. Missing is inconclusive while
// the single POST is in flight, so never cancel it for a read error.
async function submitPortrait(data,t,onRunning,onRoute){
 const upload=new AbortController(),probe=new AbortController();
 const first=rpc('pilot_submit',data,upload.signal,false,!!window.AydewPoints,onRoute);
 let timer;
 try{
  for(;;){
   const response=await Promise.race([first,new Promise(resolve=>{timer=setTimeout(resolve,silenceMs)})]);
   if(response)return response;
   if(document.hidden)continue;
   const read=rpc('status',auth(t),probe.signal,true).catch(()=>null);
   const packet=await Promise.race([first.then(()=>undefined),read]);
   if(packet===undefined||cached(jobKey(data)))return first;
   if(!packet)continue;
   if(done(packet)){
    upload.abort();
    const key=jobKey(data),item={};
    jobs.set(key,item);publish(key,item,packet);
    return packet;
   }
   if(packet.status==='running')onRunning?.();
  }
 }finally{clearTimeout(timer);probe.abort()}
}
// A cellular connection can stay open without delivering another byte.
// Keep the stream alive for the early photo. On silence, race one receipt
// read with the next packet. Never send the photo again.
async function portraitStatus(t,redraw=false){
 const args=auth(t),key=jobKey(args),item=cached(key);
 if(!item||done(item.value))return rpc('status',args);
 if((item.value.preview||item.value.draft)&&(redraw||!item.shown)){
  item.shown=true;return item.value;
 }
 const next=item.next;
 let timer;
 try{
  await Promise.race([next,new Promise(resolve=>{timer=setTimeout(resolve,silenceMs)})]);
 }finally{clearTimeout(timer)}
 if(cached(key)===item&&item.next===next&&!document.hidden){
  const probe=new AbortController();
  try{
   const result=await Promise.race([next,rpc('status',args,probe.signal,true)]);
   if(result&&cached(key)===item&&item.next===next){
    if(done(result)){
     const stop=item.stop;
     publish(key,item,result);stop?.();
    }else return item.value.preview||item.value.draft?item.value:result;
   }
  }catch(error){
   if(cached(key)===item&&item.value?.preview)return item.value;
   throw error;
  }finally{probe.abort()}
 }
 const current=cached(key);
 if(!current)return rpc('status',args);
 if(current.value.preview||current.value.draft)current.shown=true;
 return current.value;
}
// Both routes lead to the same receipt authority. No receipt or photo in a
// health check. Probe only on a user operation, never on entry or reset.
const alternate='https://xfncmvxrpdswevqwxwqj.supabase.co/functions/v1/aydew-route';
const business=new Set(['missing','expired','denied','busy','quota','invalid','locked','incomplete','aborted','stale']);
const connection={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
let route=null,disfavoured=null;
const other=root=>root===endpoint?alternate:endpoint;
function forgetRoute(){route=null;disfavoured=null}
window.addEventListener('offline',forgetRoute);
window.addEventListener('online',forgetRoute);
function remember(root){route={root,until:Date.now()+90000}}
function offline(root){
 if(route?.root===root)route=null;
 disfavoured={root,until:Date.now()+45000};
}
async function selectRoute(send,signal,weekSend=false){
 if(!send&&route&&Date.now()<route.until)return route.root;
 // Recheck health before every write. For a week submission give the
 // recently working route a lead over a fast health-only endpoint.
 const recent=weekSend&&route&&Date.now()<route.until?route.root:null;
 const preferred=recent||(disfavoured&&Date.now()<disfavoured.until?other(disfavoured.root):endpoint);
 const controller=new AbortController(),stop=()=>controller.abort();
 let delay,limit;
 signal?.addEventListener('abort',stop,{once:true});
 try{
  const check=async root=>{
   const r=await fetch(root+'/health',{...connection,signal:controller.signal});
   if(!r.ok)fail('network');
   const info=await r.json();
   if(info?.ok!==true||info.configured!==true||info.version!==46||
      (root===alternate&&info.route!=='backup'))fail('network');
   return root;
  };
  // Start the second probe immediately on a refusal, or after a small head start.
  let start;
  const second=new Promise(resolve=>{start=resolve;delay=setTimeout(resolve,recent?1500:200)});
  const first=check(preferred).catch(e=>{start();throw e});
  const timeout=new Promise((_,reject)=>{
   controller.signal.addEventListener('abort',()=>reject(Error('network')),{once:true});
   limit=setTimeout(stop,4800);
  });
  const root=await Promise.race([timeout,Promise.any([first,second.then(()=>check(other(preferred)))])]);
  if(signal?.aborted)fail('aborted');
  remember(root);
  return root;
 }catch{fail(signal?.aborted?'aborted':'unreachable')}
 finally{
  clearTimeout(delay);clearTimeout(limit);
  signal?.removeEventListener('abort',stop);stop();
 }
}
async function rpc(name,args,signal,probe=false,live=false,onRoute){
 if(window.relay?.direct!==true||endpoint!=='https://aydew-direct.1339089613.workers.dev'||!batch)fail('denied');
 if(signal?.aborted)fail('aborted');
 const key=jobKey(args),send=name==='pilot_submit'||name==='week_send';
 if(name==='forget')release(args);
 if(!probe&&(name==='status'||name==='week_read')){
  const item=cached(key);
  if(item&&!done(item.value)){
   // Return the first preview immediately. Subsequent reads wait on the
   // stream, waking on a new packet, timeout, cancellation or disconnect.
   if(item.value.preview&&!item.shown)item.shown=true;
   else await item.next;
   if(signal?.aborted)fail('aborted');
  }
  const current=cached(key);
  if(current){
   if(current.value.preview||current.value.draft)current.shown=true;
   return current.value;
  }
 }
 if(name==='image'){
  const v=cached(key)?.value;
  const image=v?.images?.[args.p_index]??(args.p_index===0?v?.preview:null);
  if(typeof image==='string')return {ok:true,image};
 }
 const root=await selectRoute(send,signal,name==='week_send');
 if(signal?.aborted)fail('aborted');
 onRoute?.(root===endpoint?'直连':'备用线路');
 try{
  return await transfer(root,name,args,signal,probe,live,key,send);
 }catch(e){
  if(signal?.aborted)fail('aborted');
  if(business.has(e.message))throw e;
  offline(root);
  // A failed write may already have been admitted. Only read operations
  // may cross to the other route automatically, with identical credentials.
  if(!['status','image','week_ready','week_read'].includes(name))fail('network');
  const next=other(root);
  try{
   const result=await transfer(next,name,args,signal,probe,live,key,false);
   remember(next);
   return result;
  }catch(second){
   if(signal?.aborted)fail('aborted');
   if(business.has(second.message)){remember(next);throw second}
   fail('unreachable');
  }
 }
}
async function transfer(root,name,args,signal,probe,live,key,send){
 if(signal?.aborted)fail('aborted');
 const controller=new AbortController(),stop=()=>controller.abort();
 // Bound the whole week read, including a stalled JSON body, so an
 // unresponsive cached route leaves time for the other receipt endpoint.
 const weekRead=name==='week_ready'||name==='week_read';
 let timer=setTimeout(stop,weekRead?4000:send?24000:9000),handedOff=false;
 signal?.addEventListener('abort',stop,{once:true});
 const finish=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop)};
 try{
  const r=await fetch(root+'/v1/'+name,{
   ...connection,method:'POST',
   headers:{'Content-Type':'text/plain;charset=UTF-8',...(name==='pilot_submit'?{Accept:live?'application/x-aydew55':'application/x-aydew55-still'}:{})},body:JSON.stringify(args),signal:controller.signal
  });
  const type=r.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(send&&r.ok&&type==='application/x-ndjson'&&r.body?.getReader){
   const lines=packets(r,live),first=(await lines.next()).value;
   if(first?.accepted!==true){await lines.return();fail('network')}
   clearTimeout(timer);evict(key);
   const item={root,stop,until:Infinity,live,lastDraft:-1};jobs.set(key,item);
   const lost=()=>{if(jobs.get(key)===item&&!done(item.value))evict(key)};
   controller.signal.addEventListener('abort',lost,{once:true});
   timer=setTimeout(lost,name==='week_send'?100000:260000);
   publish(key,item,{ok:true,status:'running',count:1});
   handedOff=true;
   follow(key,item,lines,finish);
   return first;
  }
  if(!r.ok||type!=='application/json')fail('network');
  // A large encrypted photo can take longer than the first response header.
  if(!weekRead){clearTimeout(timer);timer=setTimeout(stop,25000)}
  const v=checked(await r.json());
  if(!probe&&done(v)&&['status','week_read','pilot_submit','week_send'].includes(name)){
   evict(key);
   const item={};jobs.set(key,item);
   publish(key,item,v);
  }
  return v;
 }finally{if(!handedOff)finish()}
}
function weekRpc(op,args,signal){
 if(!['ready','send','read'].includes(op))fail('invalid');
 return rpc('week_'+op,args,signal);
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
const frontLimit=640000,life=48*60*60*1000;
const fresh=t=>Number.isFinite(t.began)&&t.began<=Date.now()&&Date.now()-t.began<life;
const frontAAD=t=>enc.encode('aydew-v1:'+t.job+':local-front:'+t.began);
async function clearFront(task){
 await store('readwrite',s=>{
  const key=s.get(slot);
  key.onsuccess=()=>{
   const t=key.result;
   if(t?.job===task.job&&'frontBox' in t){
    delete t.frontBox;
    s.put(t,slot);
   }
  };
 });
 delete task.frontBox;
}
// No owner, key or image is shared with a different page.
function changed(){
 try{localStorage.setItem('aydew-receipt-change',crypto.randomUUID())}catch{}
}
// A replacement keeps the previous receipt only until admission is settled.
// Stale tabs may never roll back, confirm or re-submit another tab's job.
async function swap(t,change){
 await store('readwrite',s=>{
  const q=s.get(slot);
  q.onsuccess=()=>{
   const active=q.result;
   if(active?.job!==t.job){s.transaction.abort();return}
   const next=change(active);
   if(!next){s.transaction.abort();return}
   s.put(next,slot);
  };
 });
}
async function confirmReceipt(t){
 if(t.confirmed)return;
 await swap(t,active=>{
  if(batch)return {...active,confirmed:true};
  const {previous,lastAttempt,...current}=active;
  return {...current,confirmed:true};
 });
 if(!batch)delete t.previous;
 t.confirmed=true;changed();
}
async function restore(t){
 if(!t.previous)fail('storage');
 await swap(t,a=>!a.confirmed&&a.lastAttempt===t.lastAttempt&&a.previous?.job===t.previous.job&&a.previous);
 delete t.frontBox;
 changed();
 return t.previous;
}
// A batch proof never grants photo consent and cannot change the deadline.
const accessSlot='batch-entry-v1';
async function batchAccess(until,pass){
 if(!batch||!Number.isSafeInteger(until))fail('invalid');
 if(until<=Date.now()){
  await store('readwrite',s=>s.delete(accessSlot));return;
 }
 const additionalData=enc.encode(id+':'+until);
 if(pass){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=random(12);
  const box=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,enc.encode(JSON.stringify(pass)));
  await store('readwrite',s=>s.put({key,iv,box},accessSlot));
  return;
 }
 const row=await store('readonly',s=>s.get(accessSlot));
 if(!row||row.key?.extractable!==false)return;
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData},row.key,row.box);
 return JSON.parse(new TextDecoder().decode(raw));
}
async function delivered(t){
 if(!batch||!t.confirmed||!t.batchPending)return;
 await store('readwrite',s=>{
  const q=s.get(slot);
  q.onsuccess=()=>{
   const row=q.result;
   if(row?.job!==t.job||!row.confirmed){s.transaction.abort();return}
   delete row.previous;delete row.batchPending;s.put(row,slot);s.delete(weekSlot);
  };
 });
 delete t.previous;delete t.batchPending;
}
async function open(){
 if(!crypto.subtle||!crypto.randomUUID||!window.indexedDB)fail('storage');
 if(!db)db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(id,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('local');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=request.onblocked=()=>reject(Error('storage'));
 });
 const t=batch?await weekTicket(false):await ticket();
 if(t&&'frontBox' in t&&!fresh(t))await clearFront(t);
 if(batch&&t?.previous?.frontBox&&!fresh(t.previous)){
  await swap(t,a=>{
   if(a.previous&&!fresh(a.previous))delete a.previous.frontBox;
   return a;
  });
  delete t.previous.frontBox;
 }
 try{if(t)localStorage.setItem(id+':direct','active');else localStorage.removeItem(id+':direct')}catch{}
 return t;
}
// The batch alone can retire an expired portrait into a text-only handle.
// No new database or authority: the server checks the owner on every request.
const weekSlot='week-auth-direct-v1',weekLife=7*86400000;
const weekTicket=(includeWeek=true)=>batch?store('readwrite',s=>{
 const photo=s.get(slot),week=s.get(weekSlot);
 let retained;
 week.onsuccess=()=>{
  if(!week.result)return;
  const now=Date.now(),until=week.result.until;
  if((photo.result&&!photo.result.batchPending)||!Number.isSafeInteger(until)||until<=now||until>now+weekLife)s.delete(weekSlot);
  else retained=week.result;
 };
 // Never fall back if another receipt (including a pending one) is active.
 return {get result(){return photo.result??(includeWeek?retained:undefined)}};
}):ticket();
async function drop(task,retire=false,failed=false,forget=false){
 release(auth(task));
 await store('readwrite',s=>{
  const key=s.get(slot);
  key.onsuccess=()=>{
   const row=key.result;
   if(batch&&!retire){
    const saved=s.get(weekSlot);
    saved.onsuccess=()=>{
     if(saved.result?.job===task.job&&saved.result.owner===task.owner)s.delete(weekSlot);
    };
   }
   if(row?.job!==task.job||row.owner!==task.owner)return;
   if(retire&&row.confirmed!==task.confirmed)return;
   if(batch&&!forget&&task.batchPending&&!row.batchPending)return;
   if(batch&&!forget&&row.batchPending){
    if(row.confirmed!==task.confirmed||row.confirmed&&!failed)return;
    if(!row.previous){s.delete(slot);return}
    if(row.confirmed||row.lastAttempt===task.lastAttempt)s.put(row.previous,slot);
    return;
   }
   // A stale recovery must never discard a retried or confirmed replacement.
   if(task.previous&&!batch&&(row.confirmed||row.lastAttempt!==task.lastAttempt))return;
   if(batch&&retire&&row.confirmed===true&&!row.previous){
    const {job,owner,key,confirmed}=row;
    const until=row.began+weekLife,now=Date.now();
    if(Number.isSafeInteger(until)&&until>now&&until<=now+weekLife)s.put({job,owner,key,confirmed,until},weekSlot);
    else s.delete(weekSlot);
   }
   s.delete(slot);
  };
 });
 delete task.frontBox;
 if(!await ticket())try{localStorage.removeItem(id+':direct')}catch{}
 if(batch)changed();
}
const auth=t=>({p_job:t.job,p_owner:t.owner});
function checkJPEG(raw,limit){
 if(raw.length<6||raw.length>limit||raw[0]!==255||raw[1]!==216||raw[2]!==255||
    raw.at(-2)!==255||raw.at(-1)!==217)fail('invalid');
}
async function prepare(photos,invite,previous=null,approval=null,day=false){
 if(!batch||day&&previous)fail('invalid');
 if(!Array.isArray(photos)||photos.length!==(pilot?1:3))fail('invalid');
 if(pilot){
  if((previous&&(!batch||previous.unseen||!previous.confirmed))||approval?.consent!==(day?'aydew-openai-day-1':'aydew-openai-portrait-1')||
     !/^[a-f0-9]{64}$/.test(approval.ticket)||!/^[a-f0-9]{16}$/.test(pilotId)||
     !/^[a-f0-9]{64}$/.test(invite))fail('invalid');
 }else if(approval!==null)fail('invalid');
 const files=await Promise.all(Array.from(photos,async f=>{
  if(!(f instanceof Blob)||f.type!=='image/jpeg'||!f.size||f.size>frontLimit)fail('invalid');
  const raw=new Uint8Array(await f.arrayBuffer());
  checkJPEG(raw,frontLimit);
  return raw;
 }));
 const key=await crypto.subtle.importKey('spki',bytes(spki),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
 const raw=random(32),iv=random(12),job=crypto.randomUUID(),owner=hex(random(32));
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},key,raw);
 const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 raw.fill(0);
 const payloadType=pilot?{v:day?4:3,ticket:approval.ticket,consent:approval.consent}:{v:2};
 const packed=enc.encode(JSON.stringify({...payloadType,photos:files.map(f=>b64(f.buffer))}));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('aydew-v1:'+job+':input')},aes,packed);
 packed.fill(0);
 const payload=new Uint8Array(ct.byteLength+12);payload.set(iv);payload.set(new Uint8Array(ct),12);
 const task={job,owner,key:aes,began:Date.now(),unseen:true};
 if(day){
  // A score ticket never gets a local front image, the portrait slot or week access.
  files.forEach(f=>f.fill(0));
  const data={...auth(task),p_invite:invite,p_box:b64(wrapped),p_data:b64(payload)};
  if(data.p_data.length>1140000)fail('invalid');
  return {task:{job,owner,key:aes,began:task.began,kind:'day'},data};
 }
 const localIV=random(12);
 const box=await crypto.subtle.encrypt({name:'AES-GCM',iv:localIV,additionalData:frontAAD(task)},aes,files[0]);
 files.forEach(f=>f.fill(0));
 task.frontBox={iv:localIV,box};
 const entry=previous&&!batch?{p_previous:previous.job,p_previous_owner:previous.owner}:{p_invite:invite};
 const data={...auth(task),...entry,p_box:b64(wrapped),p_data:b64(payload)};
 if(data.p_data.length>4000000)fail('invalid');
 if(batch)task.batchPending=true;
 if(previous){
  await swap(previous,current=>{
   if(!current.confirmed||current.previous||(batch&&current.unseen))return null;
   task.previous=current;
   return task;
  });
 }else await store('readwrite',s=>{
  // The prior text handle stays hidden until this job succeeds or rolls back.
  return s.add(task,slot);
 });
 const check=await ticket();
 if(check?.job!==job||check.key?.type!=='secret'||check.key.extractable)fail('storage');
 try{localStorage.setItem(id+':direct','active')}catch{}
 // The flag may already be active. Tell other tabs to retire the old portrait now.
 changed();
 return {task,data};
}
async function unseal(task,i,preview){
 const out=preview===undefined?await rpc('image',{...auth(task),p_index:i}):{image:preview};
 if(typeof out.image!=='string'||out.image.length>(i===0||i==='draft:0'||i==='draft:1'?maxBox:22000))fail('invalid');
 const sealed=bytes(out.image);
 const raw=new Uint8Array(await crypto.subtle.decrypt({
  name:'AES-GCM',iv:sealed.slice(0,12),additionalData:enc.encode('aydew-v1:'+task.job+':result:'+i)
 },task.key,sealed.slice(12)));
 return raw;
}
async function photo(task,i,preview){
 if(!Number.isInteger(i)||i<0||i>6)fail('invalid');
 const raw=await unseal(task,i,preview);
 checkJPEG(raw,maxJPEG);
 return new Blob([raw],{type:'image/jpeg'});
}
async function front(task){
 // Re-read the receipt so an older tab cannot revive a removed local copy.
 const t=await ticket();
 if(!t||t.job!==task.job||!('frontBox' in t))return null;
 try{
  if(!fresh(t))fail('expired');
  const {iv,box}=t.frontBox;
  if(!(iv instanceof Uint8Array)||iv.length!==12||!(box instanceof ArrayBuffer)||
     box.byteLength<22||box.byteLength>frontLimit+16)fail('invalid');
  const raw=new Uint8Array(await crypto.subtle.decrypt({
   name:'AES-GCM',iv,additionalData:frontAAD(t)
  },t.key,box));
  checkJPEG(raw,frontLimit);
  if(!fresh(t))fail('expired');
  return new Blob([raw],{type:'image/jpeg'});
 }catch{
  await clearFront(task);
  return null;
 }
}
const portraitNames=['五官协调','面部轮廓','眉眼神采','肤质观感','发型适配','个人辨识度与气质'];
function validPortraitSide(data,key){
 const values=data.rows.map(row=>row[key]);
 if(data[key]===null)return values.every(v=>v===null);
 if(!values.every(v=>v!==null&&Number.isInteger(v*10)))return false;
 if(data.first!==undefined){
  const f=data.first?.[key];
  if(!f||!Number.isInteger(f.mark)||f.mark<0||f.mark>100||
     ![f.highlight,f.change].every(s=>typeof s==='string'&&s.trim()&&s.length<=160&&!/[<>\x00-\x1f]|https?:\/\//i.test(s)))return false;
  const tenths=values.reduce((sum,v)=>sum+Math.round(v*10),0);
  return data[key]===Math.floor((f.mark*70+tenths*5+50)/100)/10;
 }
 if(new Set(values).size<3)return false;
 // Match the worker's integer tenths and round only once, half up.
 const weighted=values.reduce((sum,v,i)=>sum+v*10*(i===5?30:14),0);
 return data[key]===Math.floor((weighted+50)/100)/10;
}
async function report(task,i=7){
 if(i!==1&&i!==7)fail('invalid');
 const raw=await unseal(task,i);
 if(raw.length>16384)fail('invalid');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 const score=v=>v===null||Number.isFinite(v)&&v>=0&&v<=10;
 const note=(v,n)=>typeof v==='string'&&Array.from(v).length<=n;
 const pair=o=>o&&score(o.current)&&score(o.ideal);
 const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
 const frame=f=>f&&unit(f.x)&&unit(f.y)&&unit(f.w)&&f.w>0;
 if(data?.frames!==undefined&&(!frame(data.frames?.current)||!frame(data.frames?.ideal)))fail('invalid');
 if(!pair(data)||data.v!==1||!note(data.method,420)||!Array.isArray(data.rows)||
    data.rows.length>8||!data.rows.every(r=>pair(r)&&note(r.name,24)&&note(r.tip,180)))fail('invalid');
 if(data.rubric===undefined){
  // Legacy workers can return the finished images with no assessment.
  if(data.rows.length!==5&&!(data.rows.length===0&&data.current===null&&data.ideal===null))fail('invalid');
 }else if(data.rubric!=='portrait36'||data.rows.length!==portraitNames.length||
    !data.method.trim()||!data.rows.every((r,k)=>r.name===portraitNames[k]&&r.tip.trim())||
    !validPortraitSide(data,'current')||!validPortraitSide(data,'ideal'))fail('invalid');
 return data;
}
function dayAuth(t){
 if(t?.kind!=='day'||t.key?.extractable!==false||!t.job||!t.owner)fail('invalid');
 return auth(t);
}
const daily=Object.freeze({
 names:Object.freeze(portraitNames),
 create:(blob,pass)=>prepare([blob],pass.invite,null,{consent:'aydew-openai-day-1',ticket:pass.permit},true),
 submit({task,data}){
  if(dayAuth(task).p_job!==data.p_job||task.owner!==data.p_owner)fail('invalid');
  return rpc('pilot_submit',data);
 },
 status:t=>rpc('status',dayAuth(t)),
 async read(t){
  dayAuth(t);
  const raw=await unseal(t,1);
  if(raw.length>16384)fail('invalid');
  const r=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  if(r?.kind!=='day'||r.v!==1||r.rubric!=='portrait36'||'ideal' in r||
    !Number.isFinite(r.current)||!Array.isArray(r.rows)||r.rows.length!==portraitNames.length||
    !r.rows.every((a,i)=>a?.name===portraitNames[i]&& !('ideal' in a)&&
      Number.isFinite(a.current)&&a.current>=0&&a.current<=10&&
      typeof a.tip==='string'&&a.tip.trim()&&Array.from(a.tip).length<=180&&!/[<>\x00-\x1f]/.test(a.tip))||
    !validPortraitSide(r,'current'))fail('invalid');
  return {source:'day36',rubric:r.rubric,total:r.current,...(r.first?{first:r.first.current}:{}),rows:r.rows.map(x=>x.current),tips:r.rows.map(x=>x.tip)};
 },
 forget:t=>rpc('forget',dayAuth(t))
});
window.vault=Object.freeze({weekRpc,daily,pilot,pilotId,batch,batchAccess,delivered,open,ticket,weekTicket,prepare,photo,report,front,clearFront,drop,confirmReceipt,
 restore,
 async viewed(t){
  if(!t.unseen)return;
  await swap(t,current=>current.confirmed&&{...current,unseen:false});
  t.unseen=false;
 },
 async submit(data,t,onRunning,onRoute){
  if(t?.job!==data.p_job||t.confirmed||(!batch&&t.previous?.job!==data.p_previous))fail('stale');
  if(t.previous){
   // began binds the encrypted front photo. A retry renews only the upload window.
   const lastAttempt=Date.now();
   try{
    await swap(t,active=>!active.confirmed&&active.previous?.job===(batch?t.previous.job:data.p_previous)&&
      active.lastAttempt===t.lastAttempt&&{...active,lastAttempt});
   }catch{fail('stale')}
   t.lastAttempt=lastAttempt;
  }else{
   const row=await ticket();
   if(row?.job!==t.job||row.confirmed||row.previous)fail('stale');
  }
  return submitPortrait(data,t,onRunning,onRoute);
 },
 status:portraitStatus,
 // Wait on the existing reader immediately. No extra HTTP polling while live.
 connected:t=>!!cached(jobKey(auth(t))),
 latest:(t,state)=>cached(jobKey(auth(t)))?.value===state,
 async pointFrame(t,state){
  if(![0,1].includes(state.index)||typeof state.draft!=='string'||!state.draft||
     cached(jobKey(auth(t)))?.value!==state)fail('stale');
  const raw=await unseal(t,'draft:'+state.index,state.draft);
  if(raw.length>maxJPEG)fail('invalid');
  const png=raw[0]===137&&raw[1]===80&&raw[2]===78&&raw[3]===71;
  if(!png)checkJPEG(raw,maxJPEG);
  const image=new Blob([raw],{type:png?'image/png':'image/jpeg'});
  raw.fill(0);
  return image;
 },
 async forget(t){
  try{await rpc('forget',auth(t))}catch(e){if(!['missing','expired'].includes(e.message))throw e}
  if(batch)await store('readwrite',s=>{s.delete(accessSlot);if(!t.until)s.delete(weekSlot)});
  await drop(t,false,false,true);
 }
});
})();
