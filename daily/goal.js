/* Recalculate from the existing diary so undo, deletion and a second tab
 * always agree. Only the goal and day-one offsets need a separate record. */
(() => {
'use strict';
const db=window.Daybook,plans=window.DailyPlanner;
const key='aydew:goal:v1', dailyKey='aydew.daily.v27';
const ids=['food','move','skin','hair'];
const limit=[3,3,1,1];
const score=n=>Number.isFinite(n)&&n>=0&&n<=10;
function counts(day){
 return ids.map((id,i)=>{
  const row=day[id];
  const n=plans.known(id)?plans.count(plans.parse(id,row)):Number(row?.fields.care22==='1');
  return Math.min(limit[i],n+Number(!!row?.done));
 });
}
// Six units per day represent both halves and thirds exactly. Keep v1 base
// in its original tick counts so existing goals require no migration.
const dailyUnits=6, cap=7*dailyUnits;
const validBase=(a,max)=>Array.isArray(a)&&a.length===4&&
 a.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=max[i]);
function current(){
 return JSON.parse(window.localStorage.getItem(dailyKey));
}
function ticks(state,iso){
 const d=state?.d?.[iso], done=d?.done;
 const meals=(d?.mealCount??state?.p?.mealCount)===2?2:3;
 const food=Number(done?.first===true)+Number(done?.second===true)+
  Number(meals===3&&done?.third===true);
 return [food*dailyUnits/meals,done?.exercise===true?6:0,
  d?.skin?.status==='done'?6:0,d?.hair?.status==='done'?6:0];
}
function load(raw){
 try{
  const g=JSON.parse(raw);
  if(g&&score(g.start)&&score(g.target)&&db.shift(g.date,0)===g.date&&
     validBase(g.base,limit)&&(!('base27' in g)||validBase(g.base27,[6,6,6,6])))return g;
 }catch{}
 return null;
}
function goal(){
 try{return load(window.localStorage.getItem(key))}catch{return null}
}
function read(state){
 const g=goal();
 if(!g)return null;
 if(state===undefined){
  try{state=current()}catch{/* Legacy progress remains readable. */}
 }
 const {start,target}=g,today=db.today();
 const units=[0,0,0,0];
 // Merge each category before subtracting day-one credit. Switching
 // interfaces must never count the same work twice.
 for(let iso=g.date;iso<=today;iso=db.shift(iso,1)){
  const earned=ticks(state,iso);
  try{
   counts(db.get(iso)).forEach((n,i)=>{
    earned[i]=Math.max(earned[i],n*dailyUnits/limit[i]);
   });
  }catch{/* Skip only the unreadable legacy day. */}
  earned.forEach((n,i)=>{
   const before=iso===g.date?Math.max(g.base[i]*dailyUnits/limit[i],g.base27?.[i]??0):0;
   units[i]=Math.min(cap,units[i]+Math.max(0,n-before));
  });
  if(iso===today||units.every(n=>n===cap))break;
 }
 const progress=units.reduce((a,b)=>a+b,0)/(cap*ids.length);
 const value=target<=start?start:progress===1?target:start+(target-start)*progress;
 const result={start,target,progress,value};
 if(g.rubric==='portrait36')result.rubric=g.rubric;
 return result;
}
function set(start,target,rubric,anchor){
 if(!score(start)||!score(target))return null;
 try{
  const raw=window.localStorage.getItem(key);
  if(raw!==null&&!load(raw))return null;
  const date=db.today(),base=counts(db.get(date)),state=current(),base27=ticks(state,date);
  const record={start,target,date,base,base27};
  if(rubric==='portrait36')record.rubric=rubric;
  if(Number.isSafeInteger(anchor)&&anchor>0){
   // Updating a portrait pair does not restart an existing styling range.
   const first=load(raw)?.anchor;
   record.anchor=Number.isSafeInteger(first)&&first>0&&first<=anchor?first:anchor;
   record.source=anchor;
  }
  window.localStorage.setItem(key,JSON.stringify(record));
  return read(state);
 }catch{return null}
}
function clear(){
 try{window.localStorage.removeItem(key);return true}catch{return false}
}
window.AydewGoal=Object.freeze({set,clear,read,range:()=>{
 const g=goal();
 return g&&{date:g.date,start:g.start,target:g.target,rubric:g.rubric,anchor:g.anchor,source:g.source};
},includes:iso=>{
 const g=goal();
 return !!g&&iso>=g.date&&iso<=db.today();
},key});
})();
