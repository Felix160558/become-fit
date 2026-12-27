(function(){
'use strict';
const name='aydew-week-book-v1', table='week';
const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const encoder=new TextEncoder();
const localListeners=new Set();

// All crypto runs outside IDB. Check the revision and replace both entries
// in one transaction. Erase never needs to deserialize the previous key.
function transact(write, run){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(table);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   try{
    const tx=db.transaction(table,write?'readwrite':'readonly');
    let result, failure;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(failure||tx.error||Error('aborted'));
    const store=tx.objectStore(table);
    const head=store.get('revision');
    head.onsuccess=()=>{
     try{result=run(store,head.result??null)}
     catch(error){failure=error; tx.abort()}
    };
   }catch(error){reject(error)}
   finally{db.close()}
  };
 });
}

function listen(onChanged){
 let channel;
 try{channel=new BroadcastChannel(name)}catch{}
 if(channel){
  channel.onmessage=()=>onChanged();
  return {send:()=>channel.postMessage(1), close:()=>channel.close()};
 }
 const changed=e=>{if(e.key===name)onChanged()};
 localListeners.add(changed);
 window.addEventListener('storage',changed);
 return {
  send(revision){
   for(const other of localListeners){
    if(other!==changed)queueMicrotask(()=>{if(localListeners.has(other))other({key:name})});
   }
   localStorage.setItem(name,revision);
  },
  close(){localListeners.delete(changed); window.removeEventListener('storage',changed)}
 };
}

async function replace(data,expected,events,closed){
 const id=(data===null?'empty-':'full-')+Array.from(bytes(16)).join('.');
 let payload;
 if(data!==null){
  const plain=encoder.encode(JSON.stringify(data));
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=bytes(12);
  const encrypted=await crypto.subtle.encrypt(
   {name:'AES-GCM',iv,additionalData:encoder.encode(id)},key,plain);
  payload={key,iv,encrypted};
 }
 await transact(true,(store,revision)=>{
  if(closed())throw Error('closed');
  if(expected!==undefined&&expected!==revision)throw Error('conflict');
  store.put(id,'revision');
  if(payload)store.put(payload,'payload');
  else store.delete('payload');
 });
 // A missed notification must never make a committed write appear to fail.
 try{events.send(id)}catch{}
 return id;
}

async function open(onChanged=()=>{}){
 let expected, closed=false;
 const events=listen(onChanged);
 async function read(){
  if(closed)throw Error('closed');
  const {id,body}=await transact(false,(store,id)=>({id,body:store.get('payload')}));
  let data=null;
  if(id!==null&&!id.startsWith('empty-')){
   const {key,iv,encrypted}=body.result;
   const decoded=await crypto.subtle.decrypt(
    {name:'AES-GCM',iv,additionalData:encoder.encode(id)},key,encrypted);
   data=JSON.parse(new TextDecoder().decode(decoded));
  }
  if(closed)throw Error('closed');
  expected=id;
  return data;
 }
 async function save(data){
  if(closed)throw Error('closed');
  if(expected===undefined)throw Error('read-first');
  if(data!==null&&(typeof data!=='object'||Array.isArray(data)))throw Error('invalid');
  expected=await replace(data,expected,events,()=>closed);
 }
 function close(){closed=true; events.close()}
 return Object.freeze({read,save,close});
}

async function erase(){
 const events=listen(()=>{});
 try{await replace(null,undefined,events,()=>false)}
 finally{events.close()}
}
window.AydewWeekBook=Object.freeze({open,erase});
})();
