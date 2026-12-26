/* Recalculate from the existing diary so undo, deletion and a second tab
 * always agree. Only the goal and day-one offsets need a separate record. */
(() => {
'use strict';
const db=window.Daybook,plans=window.DailyPlanner;
const key='aydew:goal:v1';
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
function load(){
 try{
  const g=JSON.parse(window.localStorage.getItem(key));
  if(g&&score(g.start)&&score(g.target)&&db.shift(g.date,0)===g.date&&
     Array.isArray(g.base)&&g.base.length===4&&g.base.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=limit[i]))return g;
 }catch{}
 return null;
}
function read(){
 const g=load();
 if(!g)return null;
 const {start,target}=g,today=db.today();
 const units=[0,0,0,0];
 // Seven days' worth per category. Missing a day doesn't erase prior work.
 for(let iso=g.date;iso<=today;iso=db.shift(iso,1)){
  try{
   counts(db.get(iso)).forEach((n,i)=>{
    const earned=Math.max(0,n-(iso===g.date?g.base[i]:0));
    units[i]=Math.min(21,units[i]+earned*3/limit[i]);
   });
  }catch{/* Never edit unreadable dates or grant credit for them. */}
  if(iso===today||units.every(n=>n===21))break;
 }
 const progress=units.reduce((a,b)=>a+b,0)/84;
 const value=target<=start?start:progress===1?target:start+(target-start)*progress;
 return {start,target,progress,value};
}
function set(start,target){
 if(!score(start)||!score(target))return null;
 try{
  const date=db.today(),base=counts(db.get(date));
  window.localStorage.setItem(key,JSON.stringify({start,target,date,base}));
  return read();
 }catch{return null}
}
function clear(){
 try{window.localStorage.removeItem(key);return true}catch{return false}
}
window.AydewGoal=Object.freeze({set,clear,read,includes:iso=>{
 const g=load();
 return !!g&&iso>=g.date&&iso<=db.today();
},key});
})();
