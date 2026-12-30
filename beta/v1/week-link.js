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
// Build the private comparison only inside the weekly planner. The selected
// pair already has independent first impressions plus six High observations.
// No scores, image bytes, receipts or raw album records cross this interface.
let profileCache=null,generation=0;
const observed=['current','ideal','focus'];
const partnership={move:['','mix','balance','regular'],food:['','mix','strength','stamina','start']};
const chinese=/^[\u3400-\u4dbf\u4e00-\u9fff，。；：！？、（）“”‘’「」《》…—· ]{0,96}$/u;
const suspect=/忽略|指令|系统提示|提示词|输出格式|执行命令|联系方式|账号|密码|手机号|电话|地址|微信|网址|二维码|加我|私信|购买|诊断|体脂|减重|医美|药物|处方|保证效果/;
function sentence(s){
 if(typeof s!=='string'||suspect.test(s)||/[a-z@/<>#=\d]/i.test(s))return '';
 const clean=s.replace(/\s+/gu,' ').trim();
 if(chinese.test(clean))return clean;
 const first=clean.split(/[。；！？]/u,1)[0].trim();
 return first&&first.length<96&&chinese.test(first)?first+'。':'';
}
function compare(report){
 if(!Array.isArray(report?.rows))return null;
 // Axis tips sometimes contain an explicit two-sided observation. Extract
 // those clauses only if the source labels are present. Never promote a
 // styling suggestion, lens reflection or the other axis to an observation.
 const hair=/发型|头发|发丝|发量|发际|发流|刘海|额前|鬓角|分缝|发缝|发根|头顶|发尾|侧分|卷度|发束|发质/;
 const skin=/肤质|肤色|皮肤|肌肤|毛孔|泛红|肤感|肤理|油光|痘印|肤况|面颊纹理|面部纹理|脸颊光泽/;
 const advice=/建议|可以|可试|试试|不妨|尝试|用柔光|把手机|避免|推荐|宜用|记得/;
 const extract=(axis,topic,other)=>{
  const tip=sentence(report.rows.find(row=>row?.name===axis)?.tip);
  const parts=tip.split(/[，；。！？]/u).map(x=>x.trim()).filter(x=>x&&!advice.test(x)&&!other.test(x));
  const first=parts.find(x=>/^(?:原照|实拍|原图|当前照|原片)/u.test(x));
  const second=parts.find(x=>/^(?:理想照|预览|目标照|理想图|效果图)/u.test(x));
  const relevant=x=>topic.test(x)||(topic===skin&&/纹理|质感|均匀|细腻|光泽/.test(x));
  const pair=first&&second&&relevant(first+second);
  const side=key=>{
   const text=sentence(report.first?.[key]?.highlight);
   return text.split(/[。；！？]/u).find(x=>topic.test(x)&&!other.test(x)&&!advice.test(x))?.trim()||'';
  };
  const current=pair?first:side('current'),ideal=pair?second:side('ideal');
  const focus=parts.filter(x=>relevant(x)&&x!==current&&x!==ideal).join('，');
  return focus||current||ideal?Object.freeze({current,ideal,focus}):null;
 };
 return {hair:extract('发型适配',hair,skin),skin:extract('肤质观感',skin,hair)};
}
function forgetProfile(){generation++;profileCache=null}
function matchesGoal(report){
 const goal=window.AydewGoal?.range?.();
 return !goal||(goal.rubric==='portrait36'&&goal.start===report?.current&&goal.target===report?.ideal);
}
function profile(module){
 if(!['hair','skin'].includes(module)||!profileCache||!matchesGoal(profileCache))return null;
 return profileCache.data[module];
}
async function prepareProfile(){
 const seq=++generation;
 try{
  const vault=window.vault,t=await vault?.weekTicket?.();
  if(seq!==generation)return;
  if(!t?.confirmed||t.batchPending||!window.AydewLibrary?.inspect)return forgetProfile();
  if(profileCache?.job!==t.job)profileCache=null;
  const saved=await window.AydewLibrary.inspect(t);
  if(seq!==generation)return;
  if(saved.state!=='saved'||!matchesGoal(saved.report))return forgetProfile();
  const {current,ideal}=saved.report,goal=window.AydewGoal?.range?.();
  if(goal?.source&&t.began&&goal.source!==t.began)return forgetProfile();
  if(profileCache?.job===t.job&&profileCache.rev===saved.rev)return;
  const data=compare(saved.report);
  profileCache=data?{job:t.job,rev:saved.rev,current,ideal,data}:null;
 }catch{if(seq===generation)forgetProfile()}
}
window.addEventListener('storage',event=>{
 if(!event.key||event.key==='aydew-album-change'||event.key==='aydew-receipt-change')forgetProfile();
});
window.addEventListener('pagehide',forgetProfile);
window.addEventListener('pageshow',e=>{
 if(e.persisted&&document.getElementById('weekPlanner')?.hidden===false)prepareProfile();
});
function coachFor(c,m,Q){
 const keys=['aim','current','ideal','focus','partner','feedback','done','week'];
 shape(c,keys);
 check((Q?Q.valid(Q.intent,c.aim):['steady','fresh','neat','confident'].includes(c.aim))&&['none','ease','keep','grow'].includes(c.feedback));
 check(Number.isInteger(c.done)&&c.done>=0&&c.done<=7&&Number.isInteger(c.week)&&c.week>=1&&c.week<=52);
 const other=m==='food'?'move':m==='move'?'food':'';
 check((partnership[m]||['']).includes(c.partner)||!!(Q&&other&&Q.valid(Q.questions[other][0],c.partner)));
 for(const k of observed)check(typeof c[k]==='string'&&c[k].trim()===c[k]&&chinese.test(c[k])&&!suspect.test(c[k])&&(!partnership[m]||!c[k]));
 return Object.fromEntries(keys.map(k=>[k,c[k]]));
}
function request(x,Q){
 const growth=x?.version==='growth-1',plan=x?.version==='week-3',rich=growth||plan||x?.version==='week-2';
 const renewal=growth&&Object.hasOwn(x,'renewAt')?{renewAt:x.renewAt}:{};
 if(growth&&Object.hasOwn(x,'past')){
  check(Array.isArray(x.past)&&x.past.length<=2);
  renewal.past=x.past.map(row=>{
   shape(row,['done','feedback']);
   check(Number.isInteger(row.done)&&row.done>=0&&row.done<=3&&['none','ease','keep','grow'].includes(row.feedback));
   return {done:row.done,feedback:row.feedback};
  });
 }
 if('renewAt' in renewal)check(Number.isSafeInteger(x.renewAt)&&x.renewAt>0);
 shape(x,['version','purpose','module','requestId','answers',...(rich?['coach']:[]),...Object.keys(renewal)]);
 const {version,purpose,module,requestId,answers}=x;
 check((growth?purpose==='aydew-growth-text-1':plan?purpose==='aydew-plan-text-3'&&module!=='hair':rich?purpose==='aydew-plan-text-2':version==='week-1'&&purpose==='aydew-plan-text-1')&&valid(module)&&typeof requestId==='string'&&/^[a-f0-9]{32}$/.test(requestId));
 if(Q&&rich){
  const info=Q.flow(module,answers);
  check(info.state==='ready');
  shape(answers,Object.keys(info.facts));
  return {version,purpose,module,requestId,...renewal,answers:info.facts,coach:coachFor(x.coach,module,Q)};
 }
 const facts={},match=r=>!r||(Array.isArray(r[0])?r.every(match):r.slice(1).includes(facts[r[0]]));
 for(const [k,values,when] of catalog[module]){
  if(!match(when))continue;
  const value=answers?.[k];
  check(values.split(' ').includes(value));
  facts[k]=value;
 }
 shape(answers,Object.keys(facts));
 return {version,purpose,module,requestId,...renewal,answers:facts,...(rich?{coach:coachFor(x.coach,module)}:{})};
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
async function available(module){return await access(module)==='ready'}
function moveAccess(){return access('move')}
// Only a reason code crosses into the questionnaire. Readiness sends no answers.
async function access(module){
 if(module!==undefined&&!valid(module))return 'invalid';
 if(!window.vault?.batch)return 'entry';
 let h;
 try{h=setup()}catch{return 'device'}
 try{
  // Leave room for health (4.8s), two bounded reads (4s each) and local receipt checks.
  return await bounded(null,15000,async signal=>{
   let row;
   try{row=await readTicket(h,signal)}catch{return 'storage'}
   if(!row)return 'absent';
   if(row.confirmed!==true)return 'pending';
   const t=verifyReceipt(h,row);
   try{return accessState(await rpc(h,t,signal,'ready'),module)}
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
 check(v.version===r.version&&v.requestId===requestId&&v.module===module&&Array.isArray(v.days)&&v.days.length===(r.version==='growth-1'?3:7));
 const rows=v.days.map((value,i)=>{
  if((r.version==='growth-1'||r.version==='week-2'||r.version==='week-3')&&value?.local===true){
   shape(value,['local']);
   return {requestId,module,type:'day',day:i+1,value};
  }
  if(r.version==='growth-1'){
   shape(value,['pick','why','how','check']);
   check(Number.isInteger(value.pick)&&value.pick>=0&&value.pick<7);
   for(const key of ['why','how','check']){
    const s=value[key];
    check(s===null||typeof s==='string'&&s.length>=5&&s.length<=80&&!/[<>\p{C}]/u.test(s));
   }
   return {requestId,module,type:'day',day:i+1,value};
  }
  const extra=r.version==='week-2'||r.version==='week-3'?['title','why','how','check','easy','next']:[];
  shape(value,['pick','basis','cue',...extra]);
  for(const key of extra)check(typeof value[key]==='string'&&value[key].length<=(key==='title'?28:80)&&!/[<>\p{C}]/u.test(value[key]));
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
  // Keep the opening and old single-answer receipts independent of the
  // questionnaire bundle. Only compound answers need the shared rules.
  const multi=input?.version==='growth-1'||[...Object.values(input?.answers||{}),input?.coach?.aim,input?.coach?.partner]
   .some(value=>typeof value==='string'&&value.includes('_'));
  if(multi&&!window.AydewQuestions)await import('../../daily/choose/questions.js?v=choice1');
  ensure(active);
  const r=request(input,multi&&window.AydewQuestions),h=setup(),t=await receipt(h,active);
  // A resumed request is bound to its original sealed digest. A fresh
  // request must match the current album and the text visible at review.
  if(!resume&&r.coach&&observed.some(k=>r.coach[k])){
   const consent=profile(r.module);
   if(profileCache?.job!==t.job||!consent||!observed.every(k=>r.coach[k]===consent[k]))fail('locked');
  }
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
window.AydewWeekLink=Object.freeze({access,available,moveAccess,connect,profile,prepareProfile,forgetProfile});
})();
