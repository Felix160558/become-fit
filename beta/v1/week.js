'use strict';
// Points measure completed work, not a change in the model's face scores.
// 280 independent, verified step slots require at least 94 different days.
// A haircut gives a checkmark, never a permanent point or a daily penalty.
window.AydewAscent=(()=>{
 const habits=['food','move','skin'], steps=280;
 const grade=x=>Number.isInteger(x)&&x>=0&&x<=100;
 const instant=(n)=>Number.isSafeInteger(n)&&n>0;
 const read=()=>window.AydewGoal?.range?.()||null;
 const valid=s=>s&&instant(s.anchor)&&instant(s.at)&&s.at>=s.anchor&&
  [s.base,s.aim,s.live].every(grade);
 // Only a newly returned report can update styling. Do not use the photo
 // quality checks, yesterday's checkmarks or a generated photo as today's face.
 function advance(previous,photo,goal=read()){
  const keep=valid(previous)&&previous.anchor===goal?.anchor?previous:null;
  if(!photo||!instant(goal?.anchor)||!instant(photo.at)||photo.at<goal.anchor||
     (keep&&photo.at<=keep.at)||!grade(photo.live))return keep;
  if((photo.at===goal.anchor||!keep&&photo.at===goal.source)&&grade(photo.aim))
   return {anchor:goal.anchor,at:photo.at,base:photo.live,aim:photo.aim,live:photo.live};
  return keep?{...keep,at:photo.at,live:photo.live}:null;
 }
 function map(bounds,counts,done,moment){
  const n=m=>Number.isSafeInteger(counts[m])?Math.max(0,Math.min(steps,counts[m])):0;
  const before=Math.min(steps,habits.reduce((t,m)=>t+n(m),0));
  const total=Math.min(steps,before+habits.filter(m=>done.includes(m)).length);
  const anchor=advance(moment,null,bounds);
  const short=anchor&&anchor.aim>anchor.base?
   Math.round(3000*Math.min(1,Math.max(0,(anchor.live-anchor.base)/(anchor.aim-anchor.base)))):0;
  const points=total*25+short,progress=points/10000;
  const rep=bounds?.rubric==='portrait36'&&bounds.start<bounds.target&&bounds.target<=10&&bounds.start>=0;
  const projected=rep?(bounds.start+(bounds.target-bounds.start)*progress).toFixed(2):null;
  const gains={};
  for(const m of habits)gains[m]=total<steps&&!done.includes(m)?'+0.25':'';
  return {value:(points/100).toFixed(2),progress,target:'100',gains,projected,
   today:((total-before)/4).toFixed(2),bank:(total/4).toFixed(2),style:(short/100).toFixed(2)};
 }
 return Object.freeze({map,read,advance});
})();

// Mounted only by the embedded beta diary. Before personalization, the three
// checks are daily habits. No inferred goals, health flags or calorie targets.
window.AydewWeek=({A,svg,img,esc,button,tabs})=>{
 const days=[
  ['专心吃一餐，不看手机','到窗边，看看远处','备好明天要穿的衣服'],
  ['给一餐留出完整时间','清理常用的梳子','把手机放到床外充电'],
  ['留意这一餐的饱腹感','听完一首喜欢的歌','换一条干净的枕巾'],
  ['坐下来，慢慢吃一餐','给自己留两分钟安静','备好明早要用的东西'],
  ['吃饭时关掉消息提醒','去窗边看看天色','换一条干净的面巾'],
  ['吃一餐，不看屏幕','整理一件常穿的衣服','清理床头的杂物'],
  ['想好明天的第一餐','找出本周喜欢的穿搭','回想今天做得好的一件事']
 ];
 const date=k=>new Date(k+'T12:00:00');
 const weekday=k=>date(k).getDay();
 const label=k=>(date(k).getMonth()+1)+' 月 '+date(k).getDate()+' 日';
 const mask=(s,k)=>(Number(s.basics?.[k])||0)&7;
 function home(s,stamp,offset,canStore){
  const k=A.shift(stamp,offset),marks=mask(s,k),preview=offset>0;
  const chosen=window.AydewRoutine.week.rows(stamp,offset);
  const path=preview?null:window.AydewRoutine.week.growth?.();
  const complete=chosen?chosen.length>0&&chosen.every(x=>x.done):marks===7;
  const title=preview?label(k)+'的计划':complete?'今日已完成':'今天的计划';
  const gauge=path?`<div class="target-line" role="status">成长进度 <b>${path.value}</b><i aria-hidden="true"><u style="width:${100*path.progress}%"></u></i><span>${path.target}</span><small>已积累 ${path.bank}　·　造型 +${path.style}</small></div>`:'';
  const choices=Array.from({length:7},(_,i)=>{
   const d=A.shift(stamp,i),day=i?'日一二三四五六'[weekday(d)]:'今';
   return `<button type="button" data-action="offset:${i}" aria-pressed="${offset===i}" aria-label="${label(d)}${i?'，预览':'，今天'}"><small>${day}</small><span>${date(d).getDate()}</span></button>`;
  }).join('');
  const custom=chosen?.map(({m,title,when,done})=>{
   const seal=preview?'':`<button class="check" data-action="markWeek:${m}" type="button" aria-label="${tabs[m]}完成" aria-pressed="${done}"><span class="seal">${svg('tick')}</span></button>`;
   const gain=!done&&path?.gains[m];
   const time=`<span class="desc">${when&&when!==tabs[m]?esc(when):''}${gain?'<em> '+gain+'</em>':''}</span>`;
   return `<div class="task week-task${done?' done':''}" data-module="${m}">
    <button type="button" class="taskbody" data-action="habit:${m}"><span class="when">${tabs[m]}</span>
    <span class="item"><b class="ink">${esc(title)}</b>${time}</span></button>${seal}</div>`;
  }).join('');
  const rows=chosen?(custom||'<p class="note rest-day">这天还没有安排</p>'):days[weekday(k)].map((text,i)=>{

   const done=!!(marks&(1<<i));
   const name=['餐时','白天','睡前'][i];
   const content=`<span class="when">${name}</span><span class="item"><b class="ink">${esc(text)}</b></span>`;
   const ctrl=preview?`<div class="taskbody">${content}</div>`:
    `<button type="button" class="taskbody" data-action="basic:${i}" aria-pressed="${done}">${content}<span class="seal">${svg('tick')}</span></button>`;
   return `<div class="task${done?' done':''}" data-basic="${i}">${ctrl}</div>`;
  }).join('');
  const chapters=Object.entries(tabs).map(([id,t])=>button('habit:'+id,img(id)+'<span>'+esc(t)+'</span>','chapter')).join('');
  return `<div class="overview"><h1>${title}</h1>${gauge}</div>
   ${canStore?'':'<p class="alert">当前浏览器无法保存打卡记录。</p>'}
   <section class="plan starter"><nav class="days" aria-label="未来七天">${choices}</nav>${rows}</section>
   ${chosen?'':'<nav class="chapters" aria-label="四项日常">'+chapters+'</nav>'}`;
 }
 return {home,mask,gallery:window.AydewGallery};
};
