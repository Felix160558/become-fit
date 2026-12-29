/* Demos stay in this tab. Embedded weekly state uses its own on-device journal. Only a provisioned host enables text generation. */
(()=>{
'use strict';
const Q=window.AydewQuestions,S=window.AydewExamples,ids=Object.keys(Q.goals);
const $=id=>document.getElementById(id),app=$('app'),view=$('view'),back=$('back'),exit=$('exit');
const start=new Date();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const path=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
const arrow=path('M4 12h16m-6-6 6 6-6 6'),right=path('m9 5 7 7-7 7'),check=path('m5 12 5 5 9-10');
const btn=(cmd,label,cls='',attr='')=>'<button data-go="'+cmd+'" class="'+cls+'" '+attr+'>'+label+'</button>';
const link=(cmd,text)=>btn(cmd,text,'text');
const sub=(tag,name,help='')=>'<div class="topic"><div class="chapter">'+tag+'</div><h1 tabindex="-1">'+name+'</h1>'+(help?'<p class="help">'+help+'</p>':'')+'</div>';
const explain=(title,text)=>'<details name="guide"><summary>'+title+'</summary><p>'+esc(text)+'</p></details>';
let pendingScreen=null;
let id='',page='home',day=0,adult,focusKey='',editor='',busy=false,toast;
const answers={},plans={},chosen=new Set(),completed=new Set();
const jobs={},stream=window.AydewPlanStream;
const active=(m=id)=>beta?shortFlow(m,answers[m]||{}):Q.flow(m,answers[m]||{},adult);
const {beta,host}=stream,session=window.AydewWeekSession;
// Only explicit choices are journaled as answers. Suggestions are projected
// afresh into the editable review, never used as clearance or diary history.
const suggestions={
 food:{meals:'varies',target:'either',target3:'either',anchor:'next',budget:'low',menu:'pick',window:'pick',prep:'five',tools:'ready',taste:'light'},
 skin:{zone:'whole',oil:'mid',trigger:'unknown',crowd:'layers',shelf:'none',sun:'outside',spf:'no',timing:'short'},
 hair:{texture:'unknown',density:'unknown',time:'quick',tool:'hand',cut:'keep'},
 move:{focus:'whole',reserve:'unknown',pace:'unknown',gear:'body',noise:'quiet',days:'two',time:'five',window:'any'}
};
const suggestionText={
 food:{meals:['餐次','不固定餐次'],anchor:['用餐时机','下一餐'],budget:['单餐预算','20 元以内'],menu:['点单方式','自己选菜'],window:['选菜方式','按份点菜'],tools:['备餐方式','用现成食物']},
 skin:{zone:['护理部位','全脸'],oil:['观察时间','中午'],crowd:['精简步骤','减少叠涂'],shelf:['日常产品','不指定产品'],sun:['遮阳提醒','按户外活动安排'],spf:['日常防晒','优先遮阳'],timing:['护肤时间','只留一步']},
 hair:{texture:['自然状态','不指定'],density:['发丝手感','不指定']},
 move:{reserve:['上次感受','不确定'],pace:['步行基础','不确定'],noise:['环境','安静，不跳跃'],window:['时间','不固定']}
};
const gate=m=>m==='food'?'limit':m==='move'?'risk':'';
const confirmsAge=(m,key,v)=>key===gate(m)&&(m==='food'?['none','plant','some'].includes(v):v==='no');
function shortFlow(m,a){
 const k=gate(m),questions=Q.questions[m];
 // A refusal or urgent symptom is actionable at any age.
 if(a.aim&&k&&adult===undefined&&a[k]&&(k==='risk'?a[k]!=='no':['allergy','unknown'].includes(a[k]))){
  return {state:'hold',hold:k==='limit'?'diet':a[k]==='urgent'?'urgent':'move',steps:questions.filter(q=>q.key==='aim'||q.key===k)};
 }
 const info=Q.flow(m,{...suggestions[m],...a},adult);
 if(info.question?.key==='adult'){
  info.question=questions.find(q=>q.key===k);
  info.steps[info.steps.length-1]=info.question;
 }
 info.steps=info.steps.filter(q=>!Object.hasOwn(suggestions[m],q.key));
 return info;
}
let eligibility=null;
function checkAccess(m,force=false){
 if(!force&&eligibility?.m===m&&Date.now()-eligibility.time<30000)return eligibility.promise;
 const promise=stream.available(m);
 eligibility={m,time:Date.now(),promise};
 return promise;
}
let look=null,reviews={},drafts={};
const guided=beta&&!!window.AydewAdvisor&&typeof host.profile==='function';
const longGoals={steady:'更易坚持',fresh:'更有精神',neat:'清爽利落',confident:'更自信'};
const reactions={ease:'再简单些',keep:'保持节奏',grow:'想再巩固'};
const partner=m=>m==='food'?'move':m==='move'?'food':'';
const reviewing=m=>guided&&reviews[m]&&!plans[m]&&!pending[m]&&!jobs[m];

let stamp=beta?host.context().stamp:null,locked=[],bank={},history={},pending={},dates={},memoryOnly=false,ready=!beta;
const index=(m=id)=>beta&&plans[m]?.date?session.age(plans[m].date,stamp):0;
const running=m=>plans[m]&&(!beta||session.active(plans[m].date,stamp));
const upcoming=m=>beta&&[plans[m]?.date,pending[m]?.date,dates[m]].find(d=>d>stamp);
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function blocked(m){return beta&&locked.includes(m)}
function abort(m){jobs[m]?.control?.abort();delete jobs[m]}
function clearAll(){
 for(const m of ids){clearPlan(m);delete answers[m]}
 reviews={};drafts={};eligibility=null;adult=undefined;look=null;bank={};history={};pending={};dates={};
}
function load(data,now){
 saving=null;clearAll();memoryOnly=false;stamp=now;reviews=data.reviews||{};adult=data.adult;history=data.history;bank=data.bank;dates=data.dates;pending=data.pending;
 Object.assign(answers,data.answers);Object.assign(plans,data.plans);
 for(const m of data.chosen)chosen.add(m);
 locked=host.context().limited;
 restoreMarks();ready=true;look=data.look??null;measure(false);
 home();
 if(pendingScreen){
  const {module,offset}=pendingScreen;pendingScreen=null;window.AydewWeekView.show(module,offset);
 }
}
function restoreMarks(){
 completed.clear();
 for(const m of history[stamp]?.done||[])if(chosen.has(m)&&running(m)&&!blocked(m))completed.add(m);
 stronger=!!(history[stamp]?.stronger&&plans.move?.week[index('move')]?.extra&&!blocked('move'));
}
function snapshot(){
 const week={};
 for(const [m,p] of Object.entries(plans)){
  week[m]={date:p.date,source:p.source,facts:p.facts,parts:p.parts,coach:p.coach};
 }
 // Visibility, edits and a paused activity cannot undo a saved check.
 // Only toggleDaily writes done, including an explicit undo.
 history[stamp]={done:history[stamp]?.done||[],stronger,bloom:!!history[stamp]?.bloom};
 return {v:1,reviews,answers,dates,adult,plans:week,pending,chosen:Array.from(chosen),bank,history,look};
}
function storageFailure(){
 memoryOnly=true;
 if(!ready){locked=host.context().limited;ready=true;home()}
 note('无法保存到这台设备。已保留原记录。');
}
const journal=beta?session.connect({snapshot,load,failed:storageFailure}):null;
const stash=()=>journal?.persist();
function refreshDay(){
 if(!beta||!ready)return false;
 const ctx=host.context();
 if(ctx.stamp===stamp&&same(locked,ctx.limited))return false;
 locked=ctx.limited;stamp=ctx.stamp;let expired=false;
 for(const m of ids){
  if(blocked(m)||jobs[m]&&jobs[m].date!==stamp)abort(m);
  if(plans[m]&&!session.retained(plans[m].date,stamp)){
   const review=reviews[m]=session.finish(m,plans[m],history);
   // A pending tick belongs to the old week. Show the committed count
   // until its transaction settles, even across a calendar jump.
   if(saving?.m===m&&session.active(plans[m].date,saving.date)){
    saving.fold={review,done:review.done};
    review.done+=saving.wasDone?1:-1;
   }
   delete drafts[m];removeWeek(m);expired=true;
  }
  if(pending[m]&&!session.retained(pending[m].date,stamp)){delete pending[m];expired=true}
  if(dates[m]&&!session.retained(dates[m],stamp)){delete dates[m];delete answers[m]}
 }
 if(!answers.food&&!answers.move)adult=undefined;
 for(const k of Object.keys(history))if(k!==saving?.date&&!session.retained(k,stamp)){
  if(session.age(k,stamp)>=7)session.carry(bank,history[k].done);
  delete history[k];
 }
 restoreMarks();home();
 if(expired){
  if(saving)saving.rollover=true;
  else stash();
 }
 return true;
}
function prefill(m){
 const a=answers[m];
 if(!beta)return;
 const hints=host.context().prefill[m]||{};
 for(const q of Q.questions[m]){
  const v=hints[q.key];
  if(!Object.hasOwn(a,q.key)&&v&&Object.hasOwn(q.choices,v)&&Q.match(a,q.when))a[q.key]=v;
 }
}
function install(m,plan){
 if(beta){
  plan.date=stamp;delete pending[m];dates[m]=stamp;
  chosen.add(m);eligibility=null;
  completed.delete(m);if(m==='move')stronger=false;
 }
 plans[m]=plan;
 stash()?.then(ok=>{if(ok&&plans[m]===plan)host.changed?.()});
}
function resumeOriginal(m){
 const item=pending[m];
 if(!item||!same(item.request.answers,active(m).facts))return false;
 const context=session.parse(item.request);
 const job={...item,context,cards:[],error:'paused'};
 jobs[m]=job;return true;
}
function readOnly(m){
 const title=m==='food'?'饮食建议已暂停':'今天先不加练';
 draw('hold',sub(Q.goals[m],title,'日记里有需要注意的情况。可以回到日记，核对「我的资料」和今天的状态。')+
  btn('diary','回到日记'+arrow,'cta')+link('home','先看其他项目'));
}

let stronger=false;
const present=(m,t,i)=>m==='move'&&i===index(m)&&stronger&&t?.extra?
 {...t,title:t.extra.title,note:t.extra.note+t.note}:t;
const headline=(m,x)=>x.advice&&['skin','hair'].includes(m)?x.advice.title:x.title;
const current=(m=id)=>!blocked(m)&&present(m,plans[m]?.week[index(m)],index(m));
// Scene, diary and finish share one projection. Exclude the optimistic
// toggle while waiting for its IndexedDB transaction to commit.
function measure(redraw=true){
 if(!ready||!beta||!host.measure||busy||!journal?.available()&&redraw)return;
 const next=host.measure(look);
 if(same(next,look))return;
 // On load the journal becomes writable only after the load hook finishes.
 if(!redraw){setTimeout(()=>measure(),0);return}
 const old=look;look=next;
 stash().then(ok=>{
  if(look!==next)return;
  if(!ok)look=old;
  if(page==='home')home(true);else host.changed?.();
 });
}
function growth(){
 if(!beta||!ready)return null;
 const counts={...bank};
 for(const [k,h] of Object.entries(history))if(k<stamp)session.carry(counts,k===saving?.date?saving.previous:h.done);
 const done=ids.filter(m=>saving?.m===m&&saving.date===stamp?saving.wasDone:history[stamp]?.done?.includes(m));
 return host.project?.(counts,done,look)||null;
}
function meter(path){
 if(!path)return !beta&&completed.size?'<p class="score" role="status">今日打卡　'+completed.size+' 次</p>':'';
 const span=220;
 return '<div class="ascent" role="status"><span>成长进度</span><b>'+path.value+'</b>'+
  '<svg viewBox="0 0 224 12" aria-hidden="true"><path d="M2 6h220"/><path d="M2 6h'+(path.progress*span)+'"/><circle cx="'+(2+path.progress*span)+'" cy="6" r="4"/></svg>'+
  '<span>'+path.target+'</span><small>已积累 '+path.bank+'　·　造型 +'+path.style+'</small></div>';
}
function note(text){
 clearTimeout(toast);$('notice').hidden=false;$('notice').textContent=text;
 toast=setTimeout(()=>$('notice').hidden=true,2300);
}
function draw(next,html,keep=false){
 window.AydewPlaces.cancel();
 page=next;app.dataset.page=page;
 if(id)app.dataset.id=id;else delete app.dataset.id;
 back.hidden=!beta&&page==='home';exit.hidden=false;
 exit.lang=page==='ask'?'en':'zh-CN';
 exit.textContent=page==='home'?'重置':page==='ask'?'Later':'四项';
 exit.setAttribute('aria-label',page==='home'?'重置本周安排':page==='ask'?'Later':'全部项目');
 if(page==='review'&&beta&&host.more){
  exit.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h.01M12 12h.01M21 12h.01" stroke-width="3.25"/></svg>';
  exit.setAttribute('aria-label','更多');
  exit.setAttribute('aria-haspopup','dialog');
 }else exit.removeAttribute('aria-haspopup');
 exit.hidden=page==='home'&&!Object.keys(answers).some(m=>Object.keys(answers[m]).length)&&adult===undefined||page==='clear';
 if(page==='home'&&Object.keys(reviews).length)exit.hidden=false;
 $('notice').hidden=true;
 const y=window.scrollY;
 view.classList.remove('in');view.innerHTML=html;
 if(!keep){void view.offsetHeight;view.classList.add('in');window.scrollTo(0,0);view.querySelector('h1')?.focus({preventScroll:true})}
 else window.scrollTo(0,y);
}
function home(keep=false){
 if(beta)host.changed?.();
 id='';focusKey=editor='';day=0;
 const rows=Array.from(chosen).filter(m=>current(m));
 const path=growth();
 const entries=beta?'':rows.map(m=>{
  const t=current(m),done=completed.has(m);
  return '<div class="entry '+(done?'done':'')+'">'+btn('open.'+m,'<small>'+Q.goals[m]+' · '+esc(t.when)+'</small><b>'+esc(headline(m,t))+'</b>','')+
   btn('tick.'+m,'<i>'+(done?check:'')+'</i>','tick','aria-label="'+Q.goals[m]+'完成" aria-pressed="'+done+'"')+'</div>';
 }).join('');
 const tiles=ids.map(m=>{
  const s=active(m),started=Object.keys(answers[m]||{}).length>0;
  const status=blocked(m)?'暂缓安排':pending[m]&&!jobs[m]?'查看进度':plans[m]?'已安排':jobs[m]?(jobs[m].error?'查看选择':'正在安排'):!started?Q.kinds[m]:s.state==='hold'?'暂缓安排':stream.demo&&s.state==='ready'?'查看示例选择':'接着上次';
  const gain=path?.gains[m],hold=s.state==='hold'||blocked(m);
  const hint=upcoming(m)?'稍后再看':reviewing(m)&&!hold&&reviews[m].feedback==='none'?'七天回顾':beta&&!hold&&!jobs[m]&&!pending[m]?
   (completed.has(m)?'已完成':gain||(!plans[m]&&!started?(m==='hair'?'随照片更新':''):status)):status;
  if(beta&&rows.length){
   const task=rows.includes(m)&&current(m),done=!!task&&completed.has(m);
   const name=esc(Q.goals[m]);
   const gainLabel=hint.startsWith('+')?'<em class="gain">'+hint+'</em>':'';
   const when=task&&m==='move'?task.when.replace(/^白天空档\s*·\s*/,''):task?.when;
   const label=task?'<small>'+name+' · '+esc(when)+gainLabel+'</small><b>'+esc(headline(m,task))+'</b>':
    '<b>'+name+'</b>'+(gainLabel||(!hint?'':'<small>'+esc(hint)+'</small>'))+right;
   const tick=task?btn('tick.'+m,'<i>'+(done?check:'')+'</i>','tick','aria-label="'+name+'完成" aria-pressed="'+done+'"'):'';
   return '<div class="entry '+m+(done?' done':'')+(task?'':' slot')+'">'+
    btn('open.'+m,'<i class="token" aria-hidden="true"></i><span>'+label+'</span>','item-link')+tick+'</div>';
  }
  return btn('open.'+m,'<b>'+Q.goals[m]+'</b>'+(hint?'<small class="'+(hint.startsWith('+')?'gain':'')+'">'+hint+'</small>':''),'tile '+m);
 }).join('');
 draw('home','<div class="cover'+(rows.length?' arranged':'')+'"><h1 tabindex="-1">'+(rows.length&&rows.every(m=>completed.has(m))?'今日已完成':rows.length?'今天的计划':'七日计划')+'</h1>'+
  meter(path)+(entries?'<div class="daily">'+entries+'</div>':'')+
  '<div class="tiles">'+tiles+'</div>'+(beta&&!memoryOnly?'':'<p class="caption">'+(beta?'仅本页可见，关闭后不保留':stream.live?'确认后只提交所选项目':stream.demo?'离线演示　·　关闭后不保留答案':'本地预览　·　关闭后不保留答案')+'</p>')+'</div>',keep);
}
function open(m){
 const date=upcoming(m);
 if(date){
  home();
  return note(date+' 再来查看。');
 }
 id=m;day=index(m);editor='';answers[id]??={};
 if(beta){
  if(blocked(m))return readOnly(m);
  if(reviewing(m)&&reviews[m].feedback==='none'&&active(m).state!=='hold')return reflect();
  prefill(m);
  if(!pending[m]&&endedAccess(jobs[m]?.error))abort(m);
  if(!jobs[m]&&resumeOriginal(m))day=0;
 }
 if(jobs[m]){day=0;return result()}
 if(plans[m])return result();
 if(beta&&m!=='move'&&active().state!=='hold')checkAccess(m,true);
 resume();
}
function resume(){
 const state=active();
 if(state.state==='hold')return hold(state);
 if(state.state==='ready')return review();
 ask(state.question);
}
function ask(q){
 focusKey=q.key;
 const merged=beta&&q.key===gate(id)&&adult===undefined;
 const val=q.key==='adult'?adult:answers[id][q.key];
 if(beta&&id!=='move')checkAccess(id);
 const opts=Object.entries(q.choices).map(([v,t])=>{
  const on=val===v;
  const admits=merged&&confirmsAge(id,q.key,v);
  const label=admits?'已满 18 岁 · '+(v==='none'?'没有饮食限制':t):t;
  return btn('choose.'+v,'<span>'+esc(label)+'</span>'+(on?check:right),'glass answer','aria-pressed="'+on+'"');
 }).join('');
 const steps=beta?Q.questions[id].filter(item=>item.key!=='adult'&&!Object.hasOwn(suggestions[id],item.key)&&Q.match(answers[id],item.when)).map(item=>item.key):null;
 if(beta&&id==='hair'&&steps.length===1)steps.push('detail');
 const meter=beta&&(editor||!steps.includes(q.key))?'':'<div class="track" aria-hidden="true">'+(steps||[0,1,2]).map((k,i)=>'<i class="'+((beta?q.key===k:q.section===i)?'on':'')+'"></i>').join('')+'</div>';
 const topic=Q.goals[id]+(beta?'':'　·　'+['我的目标','日常习惯','具体偏好'][q.section])+meter;
 draw('ask',sub(topic,esc(q.title),esc(q.help))+'<div class="options'+(merged?' age-check':'')+'">'+opts+(merged?link('age','未满 18 岁或先不回答'):'')+'</div><div class="question-end" aria-hidden="true"></div>');
}
function removeWeek(m){
 if(m==='move')stronger=false;
 delete plans[m];chosen.delete(m);completed.delete(m);
}
function clearPlan(m){
 abort(m);delete pending[m];removeWeek(m);
}
function choose(value){
 const question=Q.questions[id].find(q=>q.key===focusKey);
 if(!question||!Object.hasOwn(question.choices,value))return;
 if(beta&&adult===undefined&&confirmsAge(id,focusKey,value))adult='yes';
 if(focusKey==='adult'){
  if(adult!==value){clearPlan('food');clearPlan('move')}
  adult=value;
 }else{
  if(answers[id][focusKey]!==value){if(beta)abort(id);else clearPlan(id)}
  answers[id][focusKey]=value;
 }
 // Discard any earlier choices made irrelevant by this answer, including nested conditions.
 for(const q of Q.questions[id])if(!Q.match(beta?{...suggestions[id],...answers[id]}:answers[id],q.when))delete answers[id][q.key];
 if(beta){dates[id]=stamp;prefill(id)}
 const status=active();
 if(status.state==='hold'){
   clearPlan(id);
   if(status.hold!=='adult'){
    const key=status.steps.at(-1).key;
    const index=Q.questions[id].findIndex(q=>q.key===key);
    for(const q of Q.questions[id].slice(index+1))delete answers[id][q.key];
   }
 }
 editor='';stash();resume();
}
function revisit(key){
 const q=Q.questions[id].find(q=>q.key===key);
 if(!q)return;
 editor=page;ask(q);
}
function hold(info){
 const [title,message]=Q.holds[info.hold];
 const key=info.hold==='adult'?'adult':info.steps.at(-1).key;
 draw('hold',sub(Q.goals[id],title,message)+btn('home','先看其他项目'+arrow,'cta')+link('edit.'+key,'修改刚才的选择'));
}
const moveReasons={
 entry:'请从原内测链接打开。',
 absent:'这里没有理想照记录，请回到原入口。',
 pending:'理想照还未完成，请先查看生成进度。',
 expired:'本次在线安排已到期。',
 used:'本次运动生成次数已用完。',
 quota:'在线生成额度已用完。',
 limited:'服务正忙或额度不足，请稍后再试。',
 busy:'服务正忙，请稍后再试。',
 missing:'未找到在线记录，请回到原入口。',
 denied:'当前记录无法使用在线生成。',
 device:'当前浏览器不支持，请在原设备打开。',
 storage:'暂时读不到本机记录，请重新打开。',
 locked:'影像记录有变，请重新检查。',
 invalid:'未能确认在线资格，请重新检查。',
 network:'未连上服务，请检查网络。'
};
function reflect(){
 const r=reviews[id];
 const choices=Object.entries(reactions).map(([key,label])=>btn('reflect.'+key,
  '<span>'+label+'<small>'+route(id,key)+'</small></span>'+right,'glass answer','aria-pressed="'+(key===r.feedback)+'"')).join('');
 draw('reflect',sub(Q.goals[id]+'　·　七天回顾','上期打卡 '+r.done+' 天',
  (r.done?'记录只代表打卡。':'没打卡也可以继续。')+'下一周，想怎么安排？')+
  '<div class="options">'+choices+'</div><p class="caption">反馈保存在本机。选择在线生成时才会随本项提交。</p>'+link('home','稍后再看'));
}
function route(m,key){
 const paths={
  food:['留一个容易找到的搭配，忙时少做选择。','按原来的用餐时机搭配。','换个用餐场景，也试着认出同样的搭配。'],
  move:['累了就提前结束，不补练。','保持原来的节奏，恢复日照常休息。','关注动作是否平稳，先不加量。'],
  hair:['只整理最在意的一处。','沿用最顺手的打理方式。','出门后再看，哪里最容易散开？'],
  skin:['少改动，先看哪一步最舒服。','维持熟悉、舒服的步骤。','同一时段再观察，看看是否更舒服。']
 };
 return paths[m][{ease:0,keep:1,grow:2}[key]??1];
}
function contextFor(m){
 const other=partner(m),draft=drafts[m]??={};
 let profile=null;
 if(!other){
  try{profile=host.profile?.(m)}catch{}
 }
 const text={};
 for(const k of ['current','ideal','focus'])text[k]=typeof profile?.[k]==='string'&&profile[k].length<=96?profile[k]:'';
 const paired=other&&running(other)&&!blocked(other)?plans[other].facts.aim:'';
 const prior=reviews[m],curr=plans[m]?.coach;
 const linked=other&&running(other)&&!blocked(other)?plans[other].coach?.aim:null;
 const coach={
  aim:draft.aim||curr?.aim||prior?.aim||linked||'steady',
  current:'',ideal:'',focus:'',partner:'',
  feedback:prior?.feedback||'none',done:prior?.done||0,week:prior?Math.min(52,prior.week+1):1
 };
 if(profile){
  // Skip a rejected observation BEFORE showing the permission summary.
  const accepted={...coach};
  for(const key of ['current','ideal','focus']){
   try{
    window.AydewAdvisor.cleanCoach(m,{...accepted,[key]:text[key]});
    accepted[key]=text[key];
   }catch{text[key]=''}
  }
 }
 const available=!!paired||Object.values(text).some(Boolean);
 const previouslyOff=plans[m]?.source==='live'&&curr&&!curr.current&&!curr.ideal&&!curr.focus&&!curr.partner;
 const include=available&&(draft.share??!previouslyOff);
 if(include)Object.assign(coach,text,{partner:paired});
 return {coach,available,include};
}
function comparison(c){
 return Object.entries({current:'原照',ideal:'理想照',focus:'关注点'}).map(([k,label])=>
  c[k]?'<div><dt>'+label+'</dt><dd>'+esc(c[k])+'</dd></div>':'').join('');
}
function preferences(m,{coach:c,available,include}){
 const other=partner(m),r=reviews[m];
 const aims=Object.entries(longGoals).map(([v,t])=>btn('goal.'+v,t,'','aria-pressed="'+(v===c.aim)+'"')).join('');
 const paired=c.partner?Q.goals[other]+'目标 · '+Q.questions[other][0].choices[c.partner]:'';
 const sharing=available?'<div class="reference">'+btn('share',other?'参考另一项计划':'参考照片中的差异','switch','role="switch" aria-checked="'+include+'"')+
  (include?'<dl>'+(paired?'<div><dd>'+esc(paired)+'</dd></div>':comparison(c))+'</dl>':'')+'</div>':'';
 return '<section class="intent"><h2>长期想要的变化</h2><div class="aims" role="group" aria-label="长期目标">'+aims+'</div>'+
  (r?btn('reflect','上期打卡 '+r.done+' 天 · '+(reactions[r.feedback]||'选择节奏')+(reviewing(m)?right:''),'recap',reviewing(m)?'':'disabled'):'')+
  sharing+'<p>在线生成只发送本页确认的文字，不发送照片。'+(other?'不使用人像评价。':'以你的选择为准，不推断年龄或健康状况。')+'</p></section>';
}
const approval=(info,coach)=>JSON.stringify([info.facts,coach]);
let reviewSeq=0,approved='';
function phoneReview(info,rows,keep){
 const m=id,seq=++reviewSeq,previous=plans[m],job=jobs[m];
 approved='';
 const input=guided?contextFor(m):null;
 const old=previous&&same(previous.facts,info.facts)&&(!guided||input.coach.aim===(previous.coach?.aim||'steady')&&
  (previous.source!=='live'||['current','ideal','focus','partner'].every(k=>input.coach[k]===(previous.coach?.[k]||''))));
 const signature=approval(info,input?.coach);
 const stale=()=>page!=='review'||seq!==reviewSeq||id!==m||!same(active(m).facts,info.facts);
 const local=()=>btn(old?'continue':'local','本机安排'+arrow,'cta warm');
 const localLink=()=>link(old?'continue':'local','本机安排');
 const render=(label,caption,second='')=>{
  if(stale())return;
  const target=view.querySelector('.sticky');
  if(target)target.innerHTML=label+(caption?'<p class="caption">'+esc(caption)+'</p>':'')+second;
 };
 draw('review',sub(Q.goals[m],'确认偏好')+'<section class="summary">'+rows+'</section>'+(input&&!job&&(!pending[m]||!same(pending[m].request.answers,info.facts))?preferences(m,input):'')+'<div class="sticky" aria-live="polite"></div>',keep);
 if(job)return render(btn('continue','回到本次安排'+arrow,'cta'),'');
 if(old&&previous.source==='live')return render(btn('continue','查看本次安排'+arrow,'cta'),'');
 if(history[stamp]?.done?.includes(m)){
  if(!previous)return render(btn('home','回到我的计划'+arrow,'cta'),'今天已完成，明天再安排。');
  return render(btn('continue','查看已完成的安排'+arrow,'cta'),chosen.has(m)?'今天已打勾，撤销完成后才能替换。':'今天已完成，重新加入后可以查看打勾记录。');
 }
 if(pending[m]&&same(pending[m].request.answers,info.facts))
  return render(btn('recover','查看原进度'+arrow,'cta'),'只查上次结果，不会重复生成。',link('local','本机安排'));
 if(memoryOnly||!journal.available())return render(local(),'无法持久保存，暂时只在此页显示。');
 render('<div class="connecting" role="status">正在确认连接…</div>','',localLink());
 // Ask only at confirmation for exercise. A failed check while answering
 // should never follow someone to this screen after the network recovers.
 const access=m==='move'?stream.moveAccess():checkAccess(m).then(ok=>ok?'ready':'unavailable');
 access.then(status=>{
  if(stale())return;
  if(status!=='ready'){
   if(m==='move'){
    const hint=Object.hasOwn(moveReasons,status)?moveReasons[status]:moveReasons.network;
    const keepPlan=previous?btn('continue','查看原计划'+arrow,'cta'):local();
    const retry=link('review','重新检查');
    const replace=previous&&!old?link('local','用本机安排替换原计划'):'';
    if(['busy','network','locked','invalid','limited'].includes(status))
     return render(btn('review','重新检查'+arrow,'cta warm'),hint,(previous?link('continue','回到原计划'):localLink())+replace);
    return render(keepPlan,hint,retry+replace);
   }
   const localButton=old?btn('continue','本机安排'+arrow,'cta'):local();
   return render(localButton,'暂时无法在线生成',link('review','重新检查连接'));
  }
  approved=signature;
  render(btn('plan','OpenAI 生成'+arrow,'cta warm','aria-description="点按即同意将本页确认的偏好、目标和参考文字交给 OpenAI 生成七日计划，不含照片。"'),
   previous?'成功后替换本项安排。':'',localLink());
 });
}
function phoneMake(local){
 const m=id,info=active();
 if(blocked(m))return readOnly(m);
 if(info.state!=='ready')return resume();
 if(history[stamp]?.done?.includes(m))return result();
 if(jobs[m]&&!local)return result();
 const coach=guided?contextFor(m).coach:undefined;
 if(!local&&(!approved||approval(info,coach)!==approved||!journal.available()))return review();
 approved='';day=0;
 if(local){
  abort(m);install(m,session.local(m,info.facts,stamp,coach));return result();
 }
 eligibility=null;let job;
 try{job=stream.create(m,info.facts,coach)}
 catch{return note('请核对参考文字，或关闭参考后再试。')}
 job.date=stamp;jobs[m]=job;pending[m]={date:stamp,request:job.request};
 return receive(m,job,false);
}
const endedAccess=code=>['http-403','http-410','expired','quota','denied','missing'].includes(code);
const finalError=code=>endedAccess(code)||['locked','http-409','http-422','incomplete','unavailable','invalid','storage'].includes(code);
function phoneFailure(job,art,keep){
 const code=job.error,missing=finalError(code);
 const title=code==='paused'?'上次的安排还没取回':missing?'这次没能生成计划':'连接中断了';
 const text=plans[id]?'原计划和打卡都已保留。':'已保留你的选择。';
 draw('result',art+'<section class="reading"><h2>'+title+'</h2><p class="copy">'+text+'</p></section>'+
 (!missing?btn('resume','查看原进度'+arrow,'cta'):'')+
 (plans[id]?btn('previous','回到原计划',missing?'cta':'text'):'')+
 btn('local','本机安排',missing&&!plans[id]?'cta':'text')+
 (missing?link('recheck','重新检查连接'):link('review','调整选择')),keep);
}
// Paint a tick only after the encrypted journal transaction completes.
// The host and the week sheet use the same mutation and the same history.
let saving=null;
async function toggleDaily(m){
 if(busy||!chosen.has(m)||!current(m))return false;
 const wasDone=completed.has(m),date=stamp;
 const set=done=>{if(done)completed.add(m);else completed.delete(m)};
 if(!beta){set(!wasDone);home(true);return true}
 if(!journal.available()){
  if(window.frameElement?.hidden)host.failed?.();
  else note('这次未能保存，请重试。');
  return false;
 }
 busy=true;
 const token=saving={m,wasDone,date,previous:history[date]?.done||[]};
 set(!wasDone);
 try{
  const allDone=!wasDone&&ids.every(x=>!chosen.has(x)||!current(x)||completed.has(x));
  const record=history[date]??={done:[]},first=allDone&&!record.bloom;
  const previous=record.done;
  record.done=wasDone?previous.filter(x=>x!==m):[...new Set([...previous,m])];
  if(first)record.bloom=true;
  const ok=await stash();
  if(saving!==token)return false;
  if(!ok){
   history[date].done=previous;
   if(first)history[date].bloom=false;
  }
  if(stamp!==date){
   // The previous date settled while the new day was already visible.
   // Publish only committed credit. Never toggle or celebrate on the new day.
   saving=null;
   if(ok&&token.fold)token.fold.review.done=token.fold.done;
   if(ok&&token.rollover)stash();
   if(page==='home')home(true);else host.changed?.();
   if(!ok)host.failed?.();
   return false;
  }
  if(!ok){
   set(wasDone);snapshot();
   if(window.frameElement?.hidden)host.failed?.();
   else note('这次未能保存，请重试。');
   return false;
  }
  saving=null;home(true);
  if(!wasDone)host.earned?.(date,m,first,growth());
  return true;
 }finally{
  if(saving===token)saving=null;
  busy=false;
 }
}
function launchPhone(){
 app.classList.add('embedded');
 draw('loading','<div class="ghost" role="status" aria-label="正在打开七日计划"><i></i><i></i><i></i></div>');
 exit.hidden=true;
 rootEvents();
 journal.init();
 function homeRows(date,offset){
  if(!ready||date!==stamp)return null;
  const available=Array.from(chosen).filter(m=>running(m)&&!blocked(m));
  if(!available.length)return null;
  return available.flatMap(m=>{
   const i=index(m)+offset,dayTask=present(m,plans[m].week[i],i);
   if(!dayTask)return [];
   return [{m,title:headline(m,dayTask),when:dayTask.when,done:!offset&&(saving?.m===m&&saving.date===stamp?saving.wasDone:completed.has(m))}];
  });
 }
 function show(module,offset=0){
  if(!ready){pendingScreen={module,offset};return}
  measure();refreshDay();
  if(ids.includes(module)){
   if(busy)return;
   open(module);
   if(offset>0&&page==='result'&&!jobs[id]&&plans[id]?.week[index()+offset]){
    day=index()+offset;result();
   }
  }else if(module===null)home();
  else if(page==='review'){eligibility=null;review(true)}
  else if(page==='home')home();
 }
 function rootEvents(){
  window.AydewWeekView=Object.freeze({show,sync:refreshDay,homeRows,growth,measure,loaded:()=>ready,
   hasPlan:()=>ready&&ids.some(running),
   tick:(m,date)=>{
    if(!ready||busy||refreshDay()||date!==stamp||!window.frameElement?.hidden)return false;
    return toggleDaily(m);
   }
  });

  // Refresh eligibility after returning from verification. This path only
  // sends the module to the host, never the answers or a generation request.
  const checkAgain=()=>{
   if(!ready||document.hidden||window.frameElement?.hidden||refreshDay())return;
   if(page==='review'||page==='ask'){eligibility=null;if(page==='review')review(true);else if(id!=='move')checkAccess(id)}
  };
  addEventListener('pageshow',e=>{if(e.persisted)checkAgain()});
  addEventListener('online',checkAgain);
  addEventListener('storage',e=>{
   if(id==='move'&&page==='review'&&e.key==='aydew-receipt-change')checkAgain();
  });
  document.addEventListener('visibilitychange',checkAgain);
 }
}

function review(keep=false){
 const info=active();
 if(info.state!=='ready')return resume();
 const fields=Q.questions[id].filter(q=>Object.hasOwn(info.facts,q.key));
 if(beta){
  let user='',suggested='';
  for(const q of fields){
   const key=q.key,recommend=key!=='adult'&&!Object.hasOwn(answers[id],key);
   const [label,text]=recommend&&suggestionText[id][key]||[Q.label(id,key),q.choices[info.facts[key]]];
   const row=btn('edit.'+key,'<span>'+esc(label)+'</span><b>'+esc(text)+'</b>'+right,'pickrow');
   if(recommend)suggested+=row;else user+=row;
  }
  return phoneReview(info,'<div class="your-picks">'+user+'</div>'+
   (suggested?'<h2 class="suggested">推荐安排 · 可修改</h2><div class="defaults">'+suggested+'</div>':''),keep);
 }
 const rows=fields.map(q=>
  btn('edit.'+q.key,'<span>'+Q.label(id,q.key)+'</span><b>'+esc(q.choices[info.facts[q.key]])+'</b>'+right,'pickrow')).join('');

 const known=plans[id]||jobs[id];
 const label=known?'查看本次安排':(stream.live?'同意并生成七日':'生成七日')+Q.goals[id]+'计划';
 const caption=known?'沿用这次选择':stream.live?'仅提交本项选择，由 OpenAI 生成文字。照片不发送。':stream.demo?'离线演示　·　示例可修改，不扣费':'本地规则示例　·　不扣费';
 draw('review',sub(Q.goals[id],'确认偏好')+'<section class="summary">'+rows+'</section><div class="sticky">'+
  btn('plan',label+arrow,'cta warm')+'<p class="caption">'+caption+'</p></div>');
}
function make(local=false){
 if(beta)return phoneMake(local);
 const info=active();
 if(info.state!=='ready')return resume();
 day=0;
 if(plans[id])return result();
 if(local||!stream.enabled){
  clearPlan(id);
  plans[id]=S(id,answers[id],adult);return result();
 }
 if(jobs[id])return result();
 const job=stream.create(id,info.facts);
 jobs[id]=job;
 return receive(id,job,false);
}
async function receive(m,job,replay){
 const control=job.control=new AbortController();
 job.cards=[];job.error='';day=0;result();
 const valid=()=>jobs[m]===job&&job.control===control;
 const refresh=()=>{
  if(id===m&&page==='result')result(true);
  else if(page==='home')home(true);
 };
 const timer=setTimeout(()=>control.abort(),beta?150000:45000);
 try{
  if(beta&&!replay&&!await journal.persist())throw Error('storage');
  if(!valid()||control.signal.aborted)return;
  const plan=await stream.read(job,x=>{
   if(!valid()||control.signal.aborted)return;
   job.cards.push(x);
   if(m!==id||page!=='result')return;
   if(job.cards.length===1)result(true);
   else progress(job);
  },control.signal,replay);
  if(!valid()||control.signal.aborted)return;
  if(beta){
   refreshDay();
   if(blocked(m)||!valid())return;
  }
  delete jobs[m];install(m,plan);refresh();
 }catch(e){
  if(!valid())return;
  job.error=e.message||'incomplete';job.cards=[];if(m===id)day=0;
  // A definitive refusal cannot be resumed after a relaunch. Keep the
  // questionnaire and previous plan. A network failure still keeps its ID.
  if(beta&&endedAccess(job.error)&&pending[m]?.request.requestId===job.request.requestId){
   delete pending[m];stash();
  }
  refresh();
 }finally{clearTimeout(timer)}
}
function progress(job){
 const n=job.cards.length;
 view.querySelectorAll('.week button').forEach((b,i)=>b.disabled=i>=n);
 const line=view.querySelector('.stream-line');
 if(line){line.dataset.count=n;line.setAttribute('aria-valuenow',n)}
}
function failed(job,art,keep){
 const ended=['locked','http-403','http-409','http-410','http-422','incomplete'].includes(job.error);
 const msg=job.error==='http-403'?'暂时没有生成权限':job.error==='http-429'?'当前请求较多':ended?'这次没能完成七天安排':'连接中断了';
 draw('result',art+'<section class="reading"><h2>'+msg+'</h2><p class="copy">选择还在。可以先看本地示例。</p></section>'+
  (!ended&&job.error!=='http-429'?btn('resume','查看原进度'+arrow,'cta'):'')+
  btn('example','查看本地示例',ended?'cta':'text')+link('review','调整选择'),keep);
}
function intensity(x){
 if(id!=='move'||day!==index()||x.rest||!x.extra||completed.has('move'))return '';
 if(stronger)return '<div class="effort"><span>加强版</span>'+link('standard','恢复标准')+'</div>';
 return '<details class="strength" name="guide"><summary>再强一点</summary><p>'+esc(x.extra.note)+'</p><small>动作稳定、有余力且没有不适时再选。</small>'+
   btn('strong','有余力，试试加强版','glass lift')+'</details>';
}
function localGuide(x,f){
 const chosen=Q.questions[id].find(q=>q.key==='aim').choices[f.aim];
 const checks={
  hair:{lift:'松手后，发根还能留一点空隙吗？',part:'正面看，露出的额头和你选的范围一样吗？',side:f.side==='glass'?'戴好眼镜再看，镜腿旁的发丝还会鼓起来吗？':'转头再回正，耳边的轮廓还顺吗？',curl:'放开手，发尾落下时还保留喜欢的弧度吗？'}[f.aim],
  skin:{dry:'照常洗脸后，比较同一个部位的紧绷感。',oil:'在相同时段留意油光和舒适度，别只看镜子里的反光。',calm:'想想今天有没有不舒服，当时刚做过什么？',less:'比起平时，少了哪一步仍觉得舒服？'}[f.aim],
  food:f.aim==='regular'?'到了约好的用餐时机，能顺利吃上这餐吗？':'看看餐盘，主食、蔬菜和蛋白质来源都找得到吗？',
  move:x.rest?'今天有没有充分休息？错过的活动无需补做。':f.aim==='stamina'||f.aim==='start'?'活动时能轻松说话吗？感觉累就停下来。':'最后的动作还像开始时一样平稳吗？不稳就停。'
 };
 const reason={
  hair:'先试「'+chosen+'」，松手后看自然落点，再决定是否保留这个造型。',
  skin:'你在意的是「'+chosen+'」。先稳定日常步骤，才容易分辨哪一步让你舒服。',
  food:'围绕「'+chosen+'」，先把这一餐放到你平时能做到的场景里。',
  move:x.rest?'给活动之间留出恢复时间，今天不用追赶进度。':'你想「'+chosen+'」，这次按你能留出的时间安排，结束时保留余力。'
 };
 return {why:reason[id],check:checks[id],easy:x.rest?'照常休息就好。':route(id,'ease'),
  next:x.rest?'等下一次安排再活动，不追加训练。':route(id,'grow')};
}
function guidance(x,plan){
 const c=plan.coach;
 const a=x.advice||localGuide(x,plan.facts);
 const line=(label,text)=>text?'<div><dt>'+label+'</dt><dd>'+esc(text)+'</dd></div>':'';
 const main=c.feedback==='ease'?a.easy:c.feedback==='grow'?a.next:c.feedback==='keep'?
  (x.rest?'今天只休息，下次照常安排。':route(id,'keep')):'';
 const steps=[x.cue&&x.why,x.note,(id==='food'||id==='hair'&&!x.salon)&&x.detail].filter(Boolean).join('');
 const specifics=id==='food'&&x.cue?x.detail:(x.advice&&['hair','skin'].includes(id)?x.title+'。':'')+steps;
 const ref=comparison(c);
 const focus={steady:'下次到这个时刻，哪一步最容易再做？',fresh:'做完后，留意自己感觉是否更有精神。',neat:'记下最让你觉得清爽的一处变化。',confident:'哪一个细节让你更自在？下次可以保留。'};
 return '<div class="guidance">'+(main?'<p class="pace"><b>'+reactions[c.feedback]+'</b>'+esc(main)+'</p>':'')+
  '<details name="guide"><summary>'+(a.title&&!['hair','skin'].includes(id)?esc(a.title):'为什么适合我，怎么做')+'</summary><dl>'+
  line('为什么适合你',a.why)+line('怎么做',a.how)+line(id==='food'?'搭配说明':x.rest?'恢复安排':'具体步骤',specifics)+
  (ref?'<div class="compare"><dt>本次参考</dt><dd><dl>'+ref+'</dl></dd></div>':'')+
  '</dl></details><details name="guide"><summary>怎么看变化 · 下次怎么做</summary><dl>'+
  line('留意一下',a.check)+line(longGoals[c.aim],focus[c.aim])+
  (main===a.easy?'':line('忙的时候',a.easy))+(main===a.next?'':line('再巩固',a.next))+
  '</dl></details></div>';
}
function reading(x,ready){
 if(!x)return '<div class="ghost" role="status" aria-label="正在准备今天的安排"><i></i><i></i><i></i></div>';
 const p=s=>s?'<p class="copy">'+esc(s)+'</p>':'';
 const small=s=>s?'<small>'+esc(s)+'</small>':'';
 const tip=x.cue||x.why;
 const stop=id==='move'&&!x.rest?small(x.detail):'';
 const serving=id==='food'&&x.cue?p(x.why)+p(x.note):'';
 const hidden=id==='food'&&x.cue?p(x.detail):p(x.cue?x.why:'')+p(x.note)+(id!=='move'&&!x.salon?small(x.detail):'');
 const extras=hidden?'<details class="steps" name="guide"><summary>'+(id==='food'?'用餐说明':x.rest?'恢复安排':'具体步骤')+'</summary>'+hidden+'</details>':'';
 const nearby=ready&&(id==='hair'&&x.salon||id==='move'&&!x.rest&&plans[id].facts.place==='gym');
 const guidedPlan=ready&&guided&&plans[id]?.coach;
 const guide=(x.local?small('当天的在线建议未通过偏好或安全检查，已沿用本机安排。'):'')+(guidedPlan?guidance(x,plans[id]):'');
 const safety=guidedPlan&&id==='skin'?small(x.detail):'';
 const tailor=guidedPlan&&x.salon&&plans[id].week[5]?.advice?.how;
 const salon=tailor&&/我想|请|希望|帮我/.test(tailor)?tailor+' '+x.salon:x.salon;
 const more=ready?'<div class="layers">'+(guidedPlan?'':extras)+intensity(x)+(salon?explain('给理发师看',salon):'')+'</div>':'';
 return '<div class="when">'+esc(x.when)+'</div><h2>'+esc(headline(id,x))+'</h2><p class="personal">'+esc(tip)+'</p>'+serving+stop+safety+guide+more+
  (nearby?window.AydewPlaces.html(id,plans[id].facts):'');
}
function result(keep=false){
 const job=jobs[id],plan=job?null:plans[id];
 if(!plan&&!job)return resume();
 const facts=plan?.facts||job.context.facts;
 const source=beta&&plan?.week?.[day]?.local?'本机安排':beta&&plan?.source==='live'?'OpenAI 生成':beta&&plan?.source==='local'?'本机安排':'七日计划';
 const art=sub(Q.goals[id]+'　·　'+source,Q.questions[id][0].choices[facts.aim]);
 if(job?.error)return beta?phoneFailure(job,art,keep):failed(job,art,keep);
 const base=beta?new Date((plan?.date||stamp)+'T12:00:00'):start;
 const now=plan?index():0;
 const week=plan?.week||job.cards,x=present(id,week[day],day);
 const dates=Array.from({length:7},(_,i)=>{
   const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+i,12);
   const name=i===now?'今天':'周'+'日一二三四五六'[d.getDay()];
   return btn('day.'+i,'<small>'+name+'</small>'+String(d.getDate()).padStart(2,'0'),'','aria-pressed="'+(i===day)+'" aria-label="'+(d.getMonth()+1)+'月'+d.getDate()+'日"'+(i>=week.length?' disabled':''));
 }).join('');
 const bar=job?'<div class="stream-line" data-count="'+week.length+'" role="progressbar" aria-label="生成七日安排" aria-valuemin="0" aria-valuemax="7" aria-valuenow="'+week.length+'"></div>':'';
 const copy=reading(x,!!plan);
 const gain=beta&&day===now&&!completed.has(id)?growth()?.gains[id]:'';
 const action=job?'<div class="stream-placeholder" role="status">'+(x?'正在补齐七天':'正在安排今天')+'</div>':
  day!==now?btn('home','回到我的计划'+arrow,'cta'):
  beta&&chosen.has(id)?'<div class="included"><span>已加入今天</span>'+btn('add','撤销','undo','aria-label="从今天移除"')+'</div>':
  btn('add',chosen.has(id)?'从今天移除':'加入今天'+(gain?'　'+gain:'')+arrow,'cta');
 const past=beta&&!job&&day<now;
 const dayKey=past?Object.keys(history).find(k=>session.age(plan.date,k)===day):null;
 const pastMark=past?(history[dayKey]?.done?.includes(id)?'已完成':'未记录'):'';
 const tag=job?(stream.demo?'离线演示　·　预览中':'计划预览'):
  beta&&memoryOnly?'仅在本页显示，当前无法保存':plan.source==='live'?'AI 定制':plan.source==='demo'?'离线演示　·　未调用 AI':stream.live?'当前展示本地规则示例':'本地规则示例　·　未调用 AI';
 draw('result',art+'<div class="week" role="group" aria-label="选择日期">'+dates+'</div>'+bar+
  '<section class="reading" aria-live="polite">'+(past?'<small class="past-mark">'+pastMark+'</small>':'')+copy+'</section>'+action+
  (!job?link('review','调整选择'):'')+(!beta||memoryOnly?'<p class="caption">'+tag+'</p>':''),keep);
}
async function leavePhone(){
 if(busy)return;
 busy=true;
 try{await journal.flush();host.leave()}finally{busy=false}
}
function goBack(){
 if(beta&&(page==='home'||page==='loading'))return leavePhone();
 if(beta&&host.chapter?.()===id&&(page==='result'||page==='hold'))return leavePhone();
 if(page==='result'||page==='clear'||page==='hold'||page==='reflect')return home();
 if(page==='review'&&(plans[id]||jobs[id]))return result();
 if(editor){editor='';return resume()}
 const seq=active().steps;
 const idx=page==='ask'?seq.findIndex(q=>q.key===focusKey):seq.length;
 return idx>0?ask(seq[idx-1]):beta&&host.chapter?.()===id?leavePhone():home();
}
function act(el){
 if(beta&&refreshDay())return;
 const [cmd,v]=el.dataset.go.split('.');
 if(guided&&page==='review'&&(cmd==='goal'||cmd==='share')){
  const draft=drafts[id]??={};
  if(cmd==='goal'&&Object.hasOwn(longGoals,v))draft.aim=v;
  if(cmd==='share')draft.share=!contextFor(id).include;
  review(true);view.querySelector('[data-go="'+el.dataset.go+'"]')?.focus({preventScroll:true});return;
 }
 if(cmd==='reflect'&&guided&&reviewing(id)){
  if(page==='review')return reflect();
  if(page==='reflect'&&Object.hasOwn(reactions,v)){
   reviews[id].feedback=v;stash();return open(id);
  }
 }
 if(cmd==='open')open(v);
 if(cmd==='age'&&beta)return revisit('adult');
 if(cmd==='choose')choose(v);
 if(cmd==='edit')revisit(v);
 if(cmd==='review'){eligibility=null;review(beta&&page==='review')}
 if(cmd==='recheck'&&beta&&finalError(jobs[id]?.error)){
  // A definitive rejection used to loop from the review back to itself.
  // A dropped connection must instead resume using the original request.
  abort(id);delete pending[id];stash();
  return review();
 }
 if(cmd==='home')home();
 if(cmd==='plan')make();
 if(cmd==='diary'&&beta)return leavePhone();
 if(cmd==='local'&&beta)return make(true);
 if(cmd==='continue'&&beta){day=jobs[id]?0:index();return result()}
 if(cmd==='previous'&&beta){abort(id);delete pending[id];day=index();stash();return result()}
 if(cmd==='recover'&&beta&&resumeOriginal(id))return receive(id,jobs[id],true);
 if(cmd==='resume'&&jobs[id]?.error)receive(id,jobs[id],true);
 if(cmd==='example'&&jobs[id]?.error)make(true);
 if((cmd==='strong'||cmd==='standard')&&page==='result'&&id==='move'&&day===index()&&current()?.extra&&!completed.has('move')){
  stronger=cmd==='strong';stash();result(true);
 }
 if(cmd==='day'&&(plans[id]?.week||jobs[id]?.cards)?.[Number(v)]){day=Number(v);result(true)}
 if(cmd==='add'&&plans[id]&&day===index()&&!blocked(id)&&!jobs[id]){
   const selected=id;
   if(chosen.has(id)){chosen.delete(id);completed.delete(id)}
   else{
    chosen.add(id);
    if(beta&&history[stamp]?.done?.includes(id))completed.add(id);
   }
   stash();home();
   if(beta&&host.chapter?.()===selected&&chosen.has(selected))return leavePhone();
 }
 if(cmd==='tick')toggleDaily(v);
 if(cmd==='reset'){
   if(beta){
    busy=true;
    journal.erase().then(ok=>{if(ok){clearAll();home()}else note('请重试清除本周计划')})
     .catch(()=>note('未能清除本周计划')).finally(()=>busy=false);
   }else{clearAll();home()}
 }
}
view.addEventListener('click',e=>{
 const el=e.target.closest('button[data-go]');
 if(!el||busy||!view.contains(el))return;
 const choice=el.dataset.go.startsWith('choose.');
 if(choice){busy=true;el.classList.add('chosen');el.setAttribute('aria-pressed','true')}
 const run=()=>{busy=false;if(view.contains(el))act(el)};
 if(choice&&!reduced.matches)setTimeout(run,155);else run();
});
back.onclick=()=>{if(!busy)goBack()};
exit.onclick=()=>{
 if(busy)return;
 if(beta&&page==='review'&&host.more)return host.more();
 if(beta&&page==='ask'&&host.chapter?.()===id)return leavePhone();
 if(page!=='home')return home();
 draw('clear',sub('七日计划','重新开始？',beta?'清除定制计划和成长进度，保留原日记和照片。':'清除本次预览的选择和打勾，原有的资料不会变。')+
  btn('home','保留安排','cta')+link('reset',beta?'清除定制计划':'清除本次预览'));
};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!busy&&page!=='home')goBack()});
if(beta)launchPhone();else if(stream.demo&&rootDemo()){
 if(window.AydewMockPlan.showToday)make();else review();
}else home();
function rootDemo(){
 const sample=window.AydewMockPlan.example;
 if(!sample)return false;
 for(const item of [sample,...(window.AydewMockPlan.others||[])]){
  const checked=window.AydewContract.prepare(item.module,item.answers);
  const {adult:age,...rest}=checked.facts;
  if(age)adult=age;
  answers[item.module]=rest;
 }
 id=sample.module;return true;
}
})();
