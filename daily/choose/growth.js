/* Shared three-day projection. Keep weekly frequency, rest days and meal
   rotations independent from the length of a check-in cycle. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const {check,shape}=node?require('./contract.js'):root.AydewContract;
const A=node?require('./advisor.js'):root.AydewAdvisor;
const P=node?require('./program.js'):root.AydewProgram;
const version='growth-1',purpose='aydew-growth-text-1',days=3;
const index=(coach,i)=>((coach.week-1)*days+i)%7;
const fields=['how','why','check'];
function prepare(module,answers,coach){
 const base=(module==='hair'?A:P).prepare(module,answers,coach);
 const offsets=Array.from({length:days},(_,i)=>index(base.coach,i));
 return {...base,growth:true,offsets,pools:offsets.map(d=>base.pools[d]),
  daily:base.daily&&offsets.map(d=>base.daily[d])};
}
function history(rows){
 check(Array.isArray(rows)&&rows.length<=2);
 return rows.map(row=>{
  shape(row,['done','feedback']);
  check(Number.isInteger(row.done)&&row.done>=0&&row.done<=3&&['ease','keep','grow','none'].includes(row.feedback));
  return {done:row.done,feedback:row.feedback};
 });
}
function parseRequest(x){
 shape(x,['version','purpose','requestId','module','answers','coach',...(Object.hasOwn(x,'past')?['past']:[]),...(Object.hasOwn(x,'renewAt')?['renewAt']:[])]);
 check(x.version===version&&x.purpose===purpose&&typeof x.requestId==='string'&&/^[a-f0-9]{32}$/.test(x.requestId));
 if(Object.hasOwn(x,'renewAt'))check(Number.isSafeInteger(x.renewAt)&&x.renewAt>0);
 return {...prepare(x.module,x.answers,x.coach),past:history(x.past===undefined?[]:x.past)};
}
function validate(ctx,i,pick,advice){
 const item=ctx.pools[i][pick];
 check(!!item);
 A.verify(ctx,ctx.offsets[i]+1,item,advice,true);
 return item;
}
function slot(ctx,day,value){
 check(Number.isInteger(day)&&day>0&&day<=days);
 const i=day-1;
 if(value?.local===true){
  shape(value,['local']);
  return {...ctx.pools[i][0],local:true};
 }
 shape(value,['pick',...fields]);
 const {pick,...advice}=value;
 check(Number.isInteger(pick)&&pick>=0);
 const good=Object.fromEntries(Object.entries(advice).filter(([,s])=>s!==null));
 check(Object.keys(good).length>0);
 const item=validate(ctx,i,pick,good);
 return {...item,advice:good,partial:Object.keys(good).length<fields.length};
}
function local(module,answers,coach){
 const ctx=prepare(module,answers,coach);
 return {facts:ctx.facts,coach:ctx.coach,source:'local',format:version,week:ctx.pools.map(pool=>pool[0])};
}
const api=Object.freeze({version,purpose,days,index,fields,history,prepare,parseRequest,slot,local,validate});
if(node)module.exports=api;else root.AydewGrowth=api;
})(globalThis);
