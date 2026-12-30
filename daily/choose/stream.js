/* Runs in three explicit shells. Files/Pages stay offline by default.
   A trusted host may enable a same-origin authenticated plan response. */
(function(root){
'use strict';
const C=root.AydewContract;
const mode=document.querySelector('meta[name="aydew-weeks"]')?.content||'offline';
const demo=mode==='demo',live=mode==='live';
// Only the same-origin beta host can supply a transport. The child never
// reads its receipt and needs no network permission for the model.
const host=(()=>{
 try{
  if(mode==='offline'&&root.parent!==root&&root.frameElement?.id==='weekPlanner'&&root.parent.location.origin===location.origin)
    return root.parent.AydewRoutine?.week;
 }catch{}
})();
const beta=!!host;
const link=()=>beta?root.parent.AydewWeekLink:null;
async function available(module){return await access(module)==='ready'}
function moveAccess(){return access('move')}
async function access(module){
 if(!beta)return live?'ready':'network';
 let timer;
 try{
  const bridge=link();
  // Support an older parent until both documents have been refreshed.
  const check=typeof bridge?.access==='function'?bridge.access(module):
   module==='move'&&typeof bridge?.moveAccess==='function'?bridge.moveAccess():
   Promise.resolve(bridge?.available(module)).then(ok=>ok===true?'ready':'network');
  return await Promise.race([check,new Promise(ok=>{timer=setTimeout(()=>ok('network'),16000)})]);
 }catch{return 'network'}finally{clearTimeout(timer)}
}
const route='/api/aydew/plan';
const requestId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
function create(module,facts,coach){
 const rich=beta&&!!coach&&typeof host.profile==='function';
 const api=rich&&root.AydewGrowth?root.AydewGrowth:rich&&module!=='hair'&&root.AydewProgram?root.AydewProgram:rich?root.AydewAdvisor:C;
 const context=api.prepare(module,facts,coach);
 const request={version:api.version,purpose:api.purpose,module,requestId:requestId(),answers:context.facts,...(rich?{coach:context.coach}:{})};
 if(context.growth&&host.nextCycleAt)request.renewAt=host.nextCycleAt();
 return {request,context};
}
async function connection(body,signal,resume){
 if(demo)return root.AydewMockPlan(body,signal);
 if(beta){
  const bridge=link();
  if(signal.aborted||typeof bridge?.connect!=='function')throw Error('offline');
  const result=await bridge.connect(body,signal,resume);
  if(!result?.getReader)throw Error('incomplete');
  return result;
 }
 C.check(live&&(location.protocol==='https:'||location.protocol==='http:'&&location.hostname==='127.0.0.1'));
 const r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/x-ndjson','X-Aydew-Plan':resume?'resume':'start'},
  cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',referrerPolicy:'strict-origin',
  body:JSON.stringify(body),signal});
 if(!r.ok||!r.body||!/^application\/x-ndjson\b/i.test(r.headers.get('content-type')||'')){
  await r.body?.cancel().catch(()=>{});
  throw Error('http-'+r.status);
 }
 return r.body;
}
async function read(job,onCard,signal,resume=false){
 const {request,context}=job;
 const stream=await connection(request,signal,resume);
 const r=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 const week=[],parts=[];
 let buffer='',sum=0;
 const cancel=()=>r.cancel().catch(()=>{});
 signal.addEventListener('abort',cancel,{once:true});
 try{
  while(!signal.aborted){
   const {done,value}=await r.read();
   C.check(!done&&!signal.aborted);
   sum+=value.byteLength;C.check(sum<=32768);
   buffer+=decoder.decode(value,{stream:true});
   let end;
   while((end=buffer.indexOf('\n'))!==-1){
    const record=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);
    C.check(record.requestId===request.requestId&&record.module===request.module);
    if(record.type==='done'){
     C.shape(record,['requestId','module','type']);
     C.check(week.length===context.pools.length&&!buffer.trim());
     return {state:'ready',source:beta?'live':mode,week,parts,facts:context.facts,...(request.coach?{coach:request.coach}:{}),...(context.growth||context.program?{format:request.version}:{})};
    }
    if(record.type==='error')throw Error(record.code==='locked'?'locked':'incomplete');
    C.shape(record,['requestId','module','type','day','value']);
    C.check(record.type==='day'&&record.day===week.length+1);
    const card=(context.growth?root.AydewGrowth:context.program?root.AydewProgram:request.version==='week-2'?root.AydewAdvisor:C).slot(context,record.day,record.value);
    parts.push(record.value);week.push(card);onCard(card);
   }
   C.check(buffer.length<=4096);
  }
  throw Error('aborted');
 }finally{signal.removeEventListener('abort',cancel);await cancel()}
}
root.AydewPlanStream=Object.freeze({create,read,demo,live,beta,host,access,available,moveAccess,enabled:demo||live||beta});
})(globalThis);
