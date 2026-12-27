'use strict';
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
 const prompts={
  food:['给一餐留点时间','下一餐把手机放远些，留意食物的味道。'],
  skin:['换一条干净的毛巾','把常用的面巾洗净，摊开晾干。'],
  hair:['清理梳子','取下缠在梳齿上的头发。'],
  move:['留出活动的空间','把脚边的杂物收好，留出一块平整的地方。']
 };
 const date=k=>new Date(k+'T12:00:00');
 const weekday=k=>date(k).getDay();
 const label=k=>(date(k).getMonth()+1)+' 月 '+date(k).getDate()+' 日';
 const mask=(s,k)=>(Number(s.basics?.[k])||0)&7;
 function home(s,stamp,offset,canStore){
  const k=A.shift(stamp,offset),marks=mask(s,k),preview=offset>0;
  const title=preview?label(k)+'的计划':marks===7?'今日已完成':'今天的计划';
  const choices=Array.from({length:7},(_,i)=>{
   const d=A.shift(stamp,i),day=i?'日一二三四五六'[weekday(d)]:'今';
   return `<button type="button" data-action="offset:${i}" aria-pressed="${offset===i}" aria-label="${label(d)}${i?'，预览':'，今天'}"><small>${day}</small><span>${date(d).getDate()}</span></button>`;
  }).join('');
  const rows=days[weekday(k)].map((text,i)=>{
   const done=!!(marks&(1<<i));
   const name=['餐时','白天','睡前'][i];
   const content=`<span class="when">${name}</span><span class="item"><b class="ink">${esc(text)}</b></span>`;
   const ctrl=preview?`<div class="taskbody">${content}</div>`:
    `<button type="button" class="taskbody" data-action="basic:${i}" aria-pressed="${done}">${content}<span class="seal">${svg('tick')}</span></button>`;
   return `<div class="task${done?' done':''}" data-basic="${i}">${ctrl}</div>`;
  }).join('');
  const chapters=Object.entries(tabs).map(([id,t])=>button('habit:'+id,img(id)+'<span>'+esc(t)+'</span>','chapter')).join('');
  return `<div class="overview"><h1>${title}</h1></div>
   ${canStore?'':'<p class="alert">当前浏览器无法保存打卡记录。</p>'}
   <section class="plan starter"><nav class="days" aria-label="未来七天">${choices}</nav>${rows}</section>
   <nav class="chapters" aria-label="四项日常">${chapters}</nav>`;
 }
 function detail(key){
  if(!Object.hasOwn(prompts,key))return '';
  const [name,how]=prompts[key];
  return `<div class="lead"><h1>${esc(name)}</h1><p>${esc(how)}</p></div>`+button('public-options','按我的情况安排','subtle');
 }
 return {home,detail,mask,gallery:window.AydewGallery};
};
