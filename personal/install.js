'use strict';
// No fetch handler or cache. Only an installed, same-scope app asks
// for this once. No request is issued to either cookie storage path.
const base=new URL(self.registration.scope);
const dec=s=>Uint8Array.from(atob(s.replaceAll('_','/').replaceAll('-','+')),c=>c.charCodeAt(0));
async function restore(){
 if(!self.cookieStore)return '';
 async function read(kind){
   const c=await self.cookieStore.get({url:new URL('install.js/.aydew-'+kind+'/',base).href,name:'__Secure-aydew-'+kind});
   return c?.value;
 }
 const [keyData,box]=await Promise.all([read('device'),read('pass')]);
 if(!keyData||!box)return '';
 const [iv,bytes]=box.split('.');
 const key=await crypto.subtle.importKey('raw',dec(keyData),'AES-GCM',false,['decrypt']);
 const data={name:'AES-GCM',iv:dec(iv),additionalData:new TextEncoder().encode(base.pathname)};
 return new TextDecoder().decode(await crypto.subtle.decrypt(data,key,dec(bytes)));
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('message',e=>{
 const p=e.ports[0];
 if(e.data!=='initial' ||!p||!e.source?.url||e.source.type!=='window'||e.source.frameType==='nested')return;
 const u=new URL(e.source.url);
 if(u.origin!==base.origin||u.pathname!==base.pathname||e.origin!==base.origin)return;
 e.waitUntil(restore().catch(()=>'').then(value=>{p.postMessage(value);p.close()}));
});
