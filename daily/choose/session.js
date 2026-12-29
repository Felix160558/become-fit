/* Optional phone journal for the embedded beta. Demos remain session-only.
   The persisted payload contains selected enums, validated model slots,
   opaque pending IDs and checkmarks. Never trust HTML or stored task titles. */
(function(root){
'use strict';
const S=root.AydewPlanStream,C=root.AydewContract,Q=root.AydewQuestions;
if(!S.beta)return;
const ids=Object.keys(Q.goals),valid=m=>ids.includes(m);
const host=S.host;
const age=(from,to)=>Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000);
// A clock or routine change may put an existing entry ahead of today.
// Retention is distinct from availability. Only expired entries are folded.
const retained=(date,stamp)=>typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&age(date,stamp)<7;
const active=(date,stamp)=>retained(date,stamp)&&age(date,stamp)>=0;
const aims=['steady','fresh','neat','confident'],responses=['none','ease','keep','grow'];
function summary(x){
 if(!x||!aims.includes(x.aim)||!responses.includes(x.feedback)||!Number.isInteger(x.done)||x.done<0||x.done>7||
    !Number.isInteger(x.week)||x.week<1||x.week>52)return null;
 return {aim:x.aim,feedback:x.feedback,done:x.done,week:x.week};
}
// Fold a completed plan before the rolling journal drops its earliest day.
// Count only explicit checks, including those for days later hidden from Today.
function finish(m,plan,history){
 const done=Object.entries(history).filter(([date,h])=>active(plan.date,date)&&h.done?.includes(m)).length;
 return {aim:plan.coach?.aim||'steady',week:plan.coach?.week||1,done:Math.min(7,done),feedback:'none'};
}
function parse(request){
 return (request.version==='week-2'?root.AydewAdvisor:C).parseRequest(request);
}
function local(m,facts,date,coach){

 const ctx=C.prepare(m,facts);
 const week=ctx.pools.map(([x])=>x);
 const pref=summary(coach);
 return {source:'local',week,facts:ctx.facts,date,...(pref?{coach:{...pref,current:'',ideal:'',focus:'',partner:''}}:{})};
}
// Keep no old answers or tasks beyond the seven-day journal. For older
// completions only four bounded counters are needed in the same sealed book.
function carry(counts,done){
 for(const m of ids)if(done.includes(m))counts[m]=Math.min(280,(counts[m]||0)+1);
}
function restore(raw,stamp){
 const out={reviews:{},answers:{},plans:{},pending:{},chosen:[],bank:{},history:{},adult:undefined,dates:{}};
 if(raw==null)return out;
 C.check(raw.v===1);
 out.look=raw.look||null;
 for(const m of ids){
  const a=raw.answers[m],p=raw.plans[m],r=raw.pending[m];
  const review=summary(raw.reviews?.[m]);
  if(review)out.reviews[m]=review;
  if(p&&age(p.date,stamp)>=7){
   out.reviews[m]=finish(m,{date:p.date,coach:summary(p.coach)},raw.history);
  }
  if(a&&retained(raw.dates[m],stamp)){
   out.dates[m]=raw.dates[m];
   const opts=out.answers[m]={};
   for(const q of Q.questions[m]){
    if(q.key==='adult'||!Object.hasOwn(a,q.key))continue;
    C.check(typeof a[q.key]==='string'&&Object.hasOwn(q.choices,a[q.key]));
    opts[q.key]=a[q.key];
   }
  }
  if(p&&retained(p.date,stamp)){
   if(p.source==='live'){
    const api=p.coach?root.AydewAdvisor:C;
    const ctx=api.prepare(m,p.facts,p.coach);
    C.check(Array.isArray(p.parts)&&p.parts.length===7);
    out.plans[m]={source:'live',date:p.date,facts:ctx.facts,parts:p.parts,...(p.coach?{coach:p.coach}:{}),week:p.parts.map((x,i)=>api.slot(ctx,i+1,x))};
   }else{
    C.check(p.source==='local');
    out.plans[m]=local(m,p.facts,p.date,p.coach);
   }
  }
  if(r&&retained(r.date,stamp)&&r.request?.module===m){
   parse(r.request);out.pending[m]=r;
  }
 }
 if((out.answers.food||out.answers.move)&&['yes','no','unknown'].includes(raw.adult))out.adult=raw.adult;
 out.chosen=[...new Set(raw.chosen.filter(m=>valid(m)&&out.plans[m]))];
 for(const m of ids){
  const n=raw.bank?.[m];
  if(Number.isInteger(n)&&n>0&&n<=280)out.bank[m]=n;
 }
 for(const [k,d] of Object.entries(raw.history)){
  const done=[...new Set(d.done.filter(valid))];
  if(retained(k,stamp))out.history[k]={done,stronger:d.stronger===true,bloom:d.bloom===true};
  else if(/^\d{4}-\d\d-\d\d$/.test(k)&&age(k,stamp)>=7)carry(out.bank,done);
 }
 return out;
}
function connect(hooks){
 let book,ready=false,blocked=false,chain=Promise.resolve(),sync=false,epoch=0;
 function queue(run){
  chain=chain.then(run).catch(e=>{
   if(e.message==='conflict'){reload();return false}
   blocked=true;hooks.failed();return false;
  });
  return chain;
 }
 async function read(){
  const data=await book.read();
  const {stamp}=host.context();
  const state=restore(data,stamp);
  // Remove expired text from disk even if the user only opens the app.
  if(data&&[...Object.values(data.plans),...Object.values(data.pending)].some(p=>p&&age(p.date,stamp)>=7)){
   const cleaned={...data,answers:state.answers,dates:state.dates,adult:state.adult,
    pending:state.pending,chosen:state.chosen,history:state.history,bank:state.bank,reviews:state.reviews,
    plans:Object.fromEntries(Object.keys(state.plans).map(m=>[m,data.plans[m]]))};
   await book.save(cleaned);
  }
  hooks.load(state,stamp);
  ready=true;blocked=false;
  return true;
 }
 function reload(){
  // Discard queued stale snapshots after another tab has saved or cleared.
  sync=true;
  const token=++epoch;
  return queue(async()=>{
   if(token!==epoch)return false;
   try{return await read()}finally{if(token===epoch)sync=false}
  });
 }
 function persist(clear=false){
  if(!ready||blocked||sync)return Promise.resolve(false);
  const raw=clear?null:JSON.parse(JSON.stringify(hooks.snapshot()));
  const token=epoch;
  return queue(async()=>{
   if(blocked||token!==epoch)return false;
   await book.save(raw);
   return token===epoch;
  });
 }
 return {
  init:()=>queue(async()=>{book=await root.AydewWeekBook.open(reload);return read()}),
  persist,flush:()=>chain,available:()=>ready&&!blocked&&!sync,
  erase:async()=>{
   await chain;
   if(!book)throw Error('unavailable');
   if(blocked||!ready){await root.AydewWeekBook.erase();return reload()}
   return persist(true);
  }
 };
}
root.AydewWeekSession=Object.freeze({connect,local,age,active,retained,carry,finish,parse});
})(window);
