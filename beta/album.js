(() => {
'use strict';
// The importing page creates a fresh frame only on an explicit user action.
const origin=location.origin;
if(parent===window||parent!==top||origin==='null')return;
const paths=['daily/','personal/'].flatMap(dir=>['','index.html'].map(file=>
 new URL('../'+dir+file,location.href).pathname));
function allowed(){
 try{return parent.location.origin===origin&&paths.includes(parent.location.pathname)}
 catch{return false}
}
const fail=code=>{throw Error(code)};
async function sourceFor(job){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(job));
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
// vault.report validates the schema. Send only presentation fields, even if
// future report versions include additional private metadata.
function presentation(r){
 const frame=({x,y,w})=>({x,y,w});
 const {v,current,ideal,method,rows,frames}=r;
 const result={v,current,ideal,method,rows:rows.map(({name,current,ideal,tip})=>({name,current,ideal,tip}))};
 if(r.rubric==='portrait36')result.rubric=r.rubric;
 if(frames)result.frames={current:frame(frames.current),ideal:frame(frames.ideal)};
 return result;
}
async function decode(blob){
 if(!(blob instanceof Blob)||blob.type!=='image/jpeg')fail('invalid');
 const image=new Image(),url=URL.createObjectURL(blob);
 try{
  image.src=url;
  await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)fail('invalid');
 }finally{URL.revokeObjectURL(url)}
}
async function read(){
 if(!window.vault)fail('network');
 const t=await vault.open();
 if(!t)fail('missing');
 if(!t.confirmed||t.previous)fail('pending');
 const status=await vault.status(t);
 const expires=Date.parse(status.expires);
 if(!Number.isFinite(expires))fail('invalid');
 if(expires<=Date.now())fail('expired');
 if(['running','queued'].includes(status.status))fail('pending');
 if(status.status!=='done'||![2,8].includes(status.items))fail('invalid');
 const slot=status.items===2?0:6;
 const [front,ideal,report,source]=await Promise.all([
  vault.front(t),vault.photo(t,slot),vault.report(t,slot+1),sourceFor(t.job)
 ]);
 await Promise.all([decode(ideal),front&&decode(front)]);
 const active=await vault.ticket();
 if(!active)fail('missing');
 if(active.job!==t.job||!active.confirmed||active.previous)fail('pending');
 if(expires<=Date.now())fail('expired');
 const age=Date.now()-active.began;
 const keep=active.frontBox&&age>=0&&age<48*60*60*1000;
 return {front:keep?front:null,ideal,report:presentation(report),source};
}
async function receive({origin:sender,source,data}){
 if(sender!==origin||source!==parent||!allowed()||data?.type!=='aydew:read-pair')return;
 const {nonce}=data;
 if(typeof nonce!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(nonce))return;
 removeEventListener('message',receive);
 let result;
 try{result=await read()}
 catch(e){
  const code=e?.message;
  const error=['missing','expired','pending','network'].includes(code)?code:
   code==='storage'||code==='denied'?'missing':code==='busy'?'pending':
   e instanceof TypeError||e?.name==='AbortError'?'network':'invalid';
  result={error};
 }
 if(allowed())parent.postMessage({type:'aydew:pair',nonce,...result},origin);
}
addEventListener('message',receive);
})();
