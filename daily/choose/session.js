/* Optional phone journal for the embedded beta. Demos remain session-only.
   The persisted payload contains selected enums, validated model slots,
   opaque pending IDs and checkmarks. Never trust HTML or stored task titles. */
(function(root){
'use strict';
const S=root.AydewPlanStream,C=root.AydewContract,Q=root.AydewQuestions;
if(!S.beta)return;
const G=root.AydewGrowth;
const ids=Object.keys(Q.goals),valid=m=>ids.includes(m);
const host=S.host;
const age=(from,to)=>Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000);
// A clock or routine change may put an existing entry ahead of today.
// Retention is distinct from availability. Only expired entries are folded.
const retained=(date,stamp)=>typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&age(date,stamp)<7;
// Expiring a three-day plan must never expire the reward ledger or saved choices.
const span=p=>(p?.format||p?.request?.version)==='growth-1'?3:7;
const keepPlan=(p,stamp)=>retained(p.date,stamp)&&age(p.date,stamp)<span(p);
const active=(date,stamp,plan)=>retained(date,stamp)&&age(date,stamp)>=0&&age(date,stamp)<span(plan);
const responses=['none','ease','keep','grow'];
function summary(x){
 if(!x||!Q.valid(Q.intent,x.aim)||!responses.includes(x.feedback)||!Number.isInteger(x.done)||x.done<0||x.done>7||
    !Number.isInteger(x.week)||x.week<1||x.week>52)return null;
 return {aim:x.aim,feedback:x.feedback,done:x.done,week:x.week};
}
// Fold a completed plan before the rolling journal drops its earliest day.
// Count only explicit checks, including those for days later hidden from Today.
// Level, variant, planned count and optional step stay local. No past
// questionnaire or extra field is added to a fresh remote request.
function reviewed(x){
 const result=summary(x),p=x?.training;
 if(result&&x.cycle===3){
  result.cycle=3;
  result.past=G.history(x.past||[]);
 }
 if(result&&[1,2].includes(p?.level)&&[1,2,3,4].includes(p?.expected)&&[0,1,2].includes(p?.tier)&&
    Number.isInteger(p.program)&&p.program>=0&&p.program<324)
  result.training={level:p.level,expected:p.expected,tier:p.tier,program:p.program};
 return result;
}
function countsForReview(m,plan,date,record){
 if(m!=='move'||!['week-3','growth-1'].includes(plan.format))return true;
 if(record?.moveMode==='complete'||record?.moveMode==='recover')return false;
 const i=age(plan.date,date);
 return root.AydewProgram.workoutKind(plan.facts,span(plan)===3?G.index(plan.coach,i):i)!=='rest';
}
function finish(m,plan,history,previous){
 const past=previous?.cycle===3?[...(previous.past||[]),{done:previous.done,feedback:previous.feedback}].slice(-2):[];
 const done=Object.entries(history).filter(([date,h])=>
  active(plan.date,date,plan)&&h.done?.includes(m)&&countsForReview(m,plan,date,h)).length;
 const adjusted=m==='move'&&Object.entries(history).some(([date,h])=>active(plan.date,date,plan)&&h.moveMode&&h.done?.includes(m));
 const training=!adjusted&&m==='move'&&['week-3','growth-1'].includes(plan.format)?root.AydewProgram.reviewState(plan):null;
 return {...(span(plan)===3?{cycle:3,past}:{}),aim:plan.coach?.aim||'steady',week:plan.coach?.week||1,done:Math.min(7,done),feedback:'none',...(training?{training}:{})};
}
function parse(request){
 return (request.version==='growth-1'?G:request.version==='week-3'?root.AydewProgram:request.version==='week-2'?root.AydewAdvisor:C).parseRequest(request);
}
function local(m,facts,date,coach,modern=false,format=modern&&G?G.version:''){
 if(format==='growth-1'){
  const pref=summary(coach)||{aim:'steady',feedback:'none',done:0,week:1};
  return {...G.local(m,facts,{...pref,current:'',ideal:'',focus:'',partner:''}),date};
 }
 if(modern&&m!=='hair'&&root.AydewProgram){
  const pref=summary(coach)||{aim:'steady',feedback:'none',done:0,week:1};
  return {...root.AydewProgram.local(m,facts,{...pref,current:'',ideal:'',focus:'',partner:''}),date};
 }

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
function choices(m,a){
 const opts={};
 for(const q of Q.questions[m]){
  if(q.key==='adult'||!Object.hasOwn(a,q.key))continue;
  C.check(Q.valid(q,a[q.key],a));
  opts[q.key]=a[q.key];
 }
 return opts;
}
// One previous summary and one expiring set of selections per module.
// This stays inside the sealed book, never in the view or a model request.
function archive(old,stamp,leaving){
 const out={};
 for(const m of ids){
  const review=summary(leaving?.reviews[m])||summary(old?.[m]?.review);
  const prior=leaving?.answers[m]&&!leaving.pending[m]?
   {answers:leaving.answers[m],date:leaving.dates[m],adult:leaving.adult}:old?.[m];
  const row={};
  if(review)row.review=review;
  if(prior?.answers&&retained(prior.date,stamp)){
   row.answers=choices(m,prior.answers);row.date=prior.date;
   if((m==='food'||m==='move')&&['yes','no','unknown'].includes(prior.adult))row.adult=prior.adult;
  }
  if(review||row.answers)out[m]=row;
 }
 return out;
}
function restore(raw,stamp){
 const out={reviews:{},answers:{},plans:{},pending:{},chosen:[],bank:{},history:{},adult:undefined,dates:{}};
 if(raw==null)return out;
 C.check(raw.v===1||raw.v===2);
 out.look=raw.look||null;
 for(const m of ids){
  const a=raw.answers[m],p=raw.plans[m],r=raw.pending[m];
  const review=reviewed(raw.reviews?.[m]);
  if(review)out.reviews[m]=review;
  if(p&&!raw.parked?.includes?.(m)&&age(p.date,stamp)>=span(p)){
   out.reviews[m]=finish(m,{date:p.date,coach:summary(p.coach),facts:p.facts,format:p.format,tier:p.tier},raw.history,review);
  }
  if(a&&retained(raw.dates[m],stamp)){
   out.dates[m]=raw.dates[m];
   out.answers[m]=choices(m,a);
  }
  if(p&&keepPlan(p,stamp)){
   if(p.source==='live'){
    const api=p.format==='growth-1'?G:p.format==='week-3'?root.AydewProgram:p.coach?root.AydewAdvisor:C;
    const ctx=api.prepare(m,p.facts,p.coach);
    C.check(Array.isArray(p.parts)&&p.parts.length===span(p));
    out.plans[m]={source:'live',date:p.date,...(ctx.program||ctx.growth?{format:p.format}:{}),facts:ctx.facts,parts:p.parts,...(p.coach?{coach:p.coach}:{}),week:p.parts.map((x,i)=>api.slot(ctx,i+1,x))};
   }else{
    C.check(p.source==='local');
    out.plans[m]=local(m,p.facts,p.date,p.coach,p.format==='week-3',p.format||'');
   }
  }
  if(m==='move'&&['week-3','growth-1'].includes(out.plans[m]?.format)&&[1,2].includes(p.tier)){
   out.plans[m]=root.AydewProgram.advance({...out.plans[m],tier:p.tier});
  }
  if(r&&keepPlan(r,stamp)&&r.request?.module===m){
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
  const adjusted=done.includes('move')&&['complete','recover','light','brief'].includes(d.moveMode);
  if(retained(k,stamp))out.history[k]={done,stronger:d.stronger===true,bloom:d.bloom===true,...(adjusted?{moveMode:d.moveMode}:{})};
  else if(/^\d{4}-\d\d-\d\d$/.test(k)&&age(k,stamp)>=7)carry(out.bank,done);
 }
 return out;
}
function connect(hooks){
 let book,ready=false,blocked=false,chain=Promise.resolve(),sync=false,epoch=0;
 let saved={};
 // After migration, v1-only tabs refuse to edit the new format. The book
 // transaction also rejects their in-flight writes against a stale revision.
 function pack(raw,stamp){
  if(!raw?.edition)return raw;
  saved=archive(saved,stamp);
  return {...raw,v:2,archive:saved};
 }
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
  const release=host.edition?.()||0;
  const previous=Number.isSafeInteger(data?.edition)?data.edition:0;
  const fresh=release>previous;
  state.edition=fresh?release:previous;
  state.parked=Object.keys(state.plans).filter(m=>fresh||data?.parked?.includes?.(m));
  saved=archive(data?.archive,stamp,fresh?state:null);
  if(fresh){
   state.answers={};state.dates={};state.adult=undefined;state.reviews={};state.chosen=[];
   // Keep only validated submissions recoverable, with their original dates.
   // Commit the edition now so settling a receipt never resets newer work.
   for(const [m,r] of Object.entries(state.pending)){
    const {adult,...answers}=r.request.answers;
    state.answers[m]=answers;state.dates[m]=r.date;
    if(adult)state.adult=adult;
   }
   if(state.history[stamp])state.history[stamp].stronger=false;
  }
  // Remove expired text from disk even if the user only opens the app.
  const expired=date=>age(date,stamp)>=7;
  if(data&&(fresh||state.edition&&data.v===1||
   Object.values(data.dates).some(expired)||Object.keys(data.history).some(expired)||
   [...Object.values(data.plans),...Object.values(data.pending),...Object.values(data.archive||{})].some(p=>p?.date&&!keepPlan(p,stamp)))){
   const cleaned={...data,edition:state.edition,parked:state.parked,answers:state.answers,dates:state.dates,adult:state.adult,
    pending:state.pending,chosen:state.chosen,history:state.history,bank:state.bank,reviews:state.reviews,
    plans:Object.fromEntries(Object.keys(state.plans).map(m=>[m,data.plans[m]]))};
   await book.save(pack(cleaned,stamp));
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
   await book.save(pack(raw,host.context().stamp));
   if(clear)saved={};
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
root.AydewWeekSession=Object.freeze({keepPlan,countsForReview,connect,local,age,active,retained,carry,finish,parse});
})(window);
