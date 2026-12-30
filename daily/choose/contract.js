/* One plan per confirmed form. This exact file also runs at the trusted receiver. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const Q=node?require('./questions.js'):root.AydewQuestions;
const plan=node?require('./plan.js'):root.AydewExamples;
const version='week-1',purpose='aydew-plan-text-1';
function check(ok){if(!ok)throw Error('invalid-plan')}
function shape(obj,keys){
 check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)));
}
function prepare(module,answers){
 check(typeof module==='string'&&Object.hasOwn(Q.goals,module));
 check(answers&&typeof answers==='object'&&!Array.isArray(answers));
 const ready=plan(module,answers);
 check(ready.state==='ready');
 const facts=ready.facts;
 shape(answers,Object.keys(facts));
 const labels={}, keys=[];
 for(const q of Q.questions[module]){
  if(!Object.hasOwn(facts,q.key))continue;
  const v=facts[q.key];
  check(answers[q.key]===v);
  // Safety gates are checked locally AND on the server. They are not model context.
  if(['adult','risk'].includes(q.key))continue;
  labels[q.key]=[q.title,Q.describe(q,v)];
  keys.push(q.key);
 }
 // Only interchangeable dishes for the same meal may be reordered. Other days
 // retain their slot, recovery status, quantities, compatible tools and limits.
 const pools=ready.week.map((day,i)=>{
  if(module!=='food'||Q.multiple(facts))return [day];
  const options=[day];
  for(const next of ready.week){
   if(next.when===day.when&&!options.some(x=>x.title===next.title))options.push(next);
  }
  return options;
 });
 return {module,facts,labels,keys,pools};
}
function parseRequest(input){
 shape(input,['version','purpose','module','requestId','answers']);
 check(input.version===version&&input.purpose===purpose&&typeof input.requestId==='string'&&/^[a-f0-9]{32}$/.test(input.requestId));
 return prepare(input.module,input.answers);
}
function slot(ctx,num,part){
 shape(part,['pick','basis','cue']);
 check(Number.isInteger(num)&&num>=1&&num<=7&&Number.isInteger(part.pick));
 const item=ctx.pools[num-1][part.pick];
 check(!!item&&ctx.keys.includes(part.basis));
 const facts=Q.daily(ctx.module,ctx.facts,num-1);
 const s=part.cue;
 check(typeof s==='string'&&s===s.trim()&&s.length>=5&&s.length<=48&&/[\u4e00-\u9fff]/u.test(s));
 // A cue can explain execution, never supply a new dosage, external link or markup.
 check(!/[<>#/\\\p{C}\p{N}a-z*_=]/iu.test(s)&&!/(?:克|千卡|大卡|公斤|毫升|分钟|小时|组数|次数|步数|减重|体脂|偏方|节食|断食|加量|加练|负重|处方|药|刷酸|水杨酸|酒精|视黄|治疗|疼也|忍痛|练到力竭|补剂|蛋白粉|购买|私信|加我|收费|保证|立刻见效|百分之)/.test(s));
 if(ctx.module==='food'){
  if(Q.has(facts.limit,'plant'))check(!/[肉蛋奶鱼虾鸡鸭牛羊猪荤]/.test(s));
  if(facts.source!=='order')check(!/外卖|下单|商家/.test(s));
 }
 if(ctx.module==='move'){
  check(!/(?:[〇零一二两三四五六七八九十百千万半几]+\s*(?:次|组|下|步|圈|轮|秒|分|遍|趟|公里)|翻倍|力竭|极限|加重|加速|硬撑|忍着|忍住|冲刺|憋气|屏息|带伤|继续练|接着练|补练)/.test(s));
  if(item.rest)check(!/蹲|跑|跳|力量|举重|俯卧撑|再练/.test(s));
  if(facts.gear==='body'||facts.place!=='home')check(!/哑铃|弹力带/.test(s));
  if(facts.noise==='quiet')check(!/跳|踏步跑/.test(s));
 }
 if(ctx.module==='skin')check(!/换新品|加新品|新产品试用|去角质|美白|精华|磨砂/.test(s));
 if(ctx.module==='hair'){
  if(facts.cut==='keep')check(!/剪|理发店|发廊|修短/.test(s));
  if(facts.tool!=='air')check(!/吹风|风筒/.test(s));
  if(facts.tool!=='comb')check(!/梳子|发梳/.test(s));
 }
 const {compact,...fixed}=item;
 return {...fixed,...compact,cue:s,basis:part.basis};
}
const api=Object.freeze({version,purpose,prepare,parseRequest,slot,check,shape});
if(node)module.exports=api;else root.AydewContract=api;
})(globalThis);
