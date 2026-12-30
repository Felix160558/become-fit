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
const active=(m=id)=>Q.flow(m,answers[m]||{},adult);
const {beta,host}=stream,session=window.AydewWeekSession;
// Coalesce probes. Only a successful, recent read may be used for submission.
// The cached promise never contains a receipt, a questionnaire or a generation.
let eligibility=null;
function checkAccess(m){
 const old=eligibility;
 if(old?.m===m&&(old.until===null||Date.now()<old.until))return old.promise;
 const entry=eligibility={m,until:null};
 entry.promise=stream.access(m).catch(()=>'network').then(status=>{
  if(eligibility===entry){
   if(status==='ready')entry.until=Date.now()+26000;
   else eligibility=null;
  }
  return status;
 });
 return entry.promise;
}
let showAge=false,submission=null,openedDay=-1,edition=0,parked={};
let look=null,reviews={},drafts={};
const guided=beta&&!!window.AydewAdvisor&&typeof host.profile==='function';
const longGoals=Q.intent.choices;
const reactions={ease:'再简单些',keep:'保持节奏',grow:'想再巩固'};
const partner=m=>m==='food'?'move':m==='move'?'food':'';
const reviewing=m=>guided&&reviews[m]&&!plans[m]&&!pending[m]&&!jobs[m];

let stamp=beta?host.context().stamp:null,locked=[],bank={},history={},pending={},dates={},memoryOnly=false,ready=!beta;
let moveToday='';
const index=(m=id)=>beta&&plans[m]?.date?session.age(plans[m].date,stamp):0;
const cycleDay=(p,i)=>p?.format==='growth-1'?window.AydewGrowth.index(p.coach,i):i;
const running=m=>plans[m]&&(!beta||session.active(plans[m].date,stamp,plans[m]));
const upcoming=m=>beta&&[plans[m]?.date,pending[m]?.date,dates[m]].find(d=>d>stamp);
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function blocked(m){return beta&&locked.includes(m)}
function abort(m){jobs[m]?.control?.abort();delete jobs[m]}
function clearAll(){
 for(const m of ids){clearPlan(m);delete answers[m]}
 parked={};reviews={};drafts={};eligibility=null;adult=undefined;look=null;bank={};history={};pending={};dates={};
}
function load(data,now){
 saving=null;clearAll();memoryOnly=false;stamp=now;reviews=data.reviews||{};adult=data.adult;history=data.history;bank=data.bank;dates=data.dates;pending=data.pending;
 Object.assign(answers,data.answers);Object.assign(plans,data.plans);
 edition=data.edition||0;
 for(const m of data.parked||[]){parked[m]=plans[m];delete plans[m]}
 for(const m of data.chosen)chosen.add(m);
 const ctx=host.context();locked=ctx.limited;moveToday=ctx.moveToday||'';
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
 for(const [m,p] of Object.entries({...parked,...plans})){
  week[m]={date:p.date,source:p.source,facts:p.facts,parts:p.parts,coach:p.coach,...(p.format?{format:p.format}:{}),...(p.tier?{tier:p.tier}:{})};
 }
 // Visibility, edits and a paused activity cannot undo a saved check.
 // Only toggleDaily writes done, including an explicit undo.
 const mode=history[stamp]?.moveMode;
 history[stamp]={done:history[stamp]?.done||[],stronger,bloom:!!history[stamp]?.bloom,...(mode?{moveMode:mode}:{})};
 return {v:1,edition,parked:Object.keys(parked),reviews,answers,dates,adult,plans:week,pending,chosen:Array.from(chosen),bank,history,look};
}
function storageFailure(){
 memoryOnly=true;
 if(!ready){const ctx=host.context();locked=ctx.limited;moveToday=ctx.moveToday||'';ready=true;home()}
 note('无法保存到这台设备。已保留原记录。');
}
const journal=beta?session.connect({snapshot,load,failed:storageFailure}):null;
const stash=()=>journal?.persist();
function refreshDay(){
 if(!beta||!ready)return false;
 const ctx=host.context();
 if(ctx.stamp===stamp&&same(locked,ctx.limited)&&(ctx.moveToday||'')===moveToday)return false;
 moveToday=ctx.moveToday||'';
 locked=ctx.limited;stamp=ctx.stamp;let expired=false;
 for(const m of ids){
  if(parked[m]&&!session.keepPlan(parked[m],stamp)){delete parked[m];expired=true}
  if(blocked(m)||jobs[m]&&jobs[m].date!==stamp)abort(m);
  if(plans[m]&&!session.keepPlan(plans[m],stamp)){
   const review=reviews[m]=session.finish(m,plans[m],history,reviews[m]);
   // A pending tick belongs to the old week. Show the committed count
   // until its transaction settles, even across a calendar jump.
   if(saving?.m===m&&session.active(plans[m].date,saving.date,plans[m])&&session.countsForReview(m,plans[m],saving.date,history[saving.date])){
    saving.fold={review,done:review.done};
    review.done+=saving.wasDone?1:-1;
   }
   delete drafts[m];removeWeek(m);expired=true;
  }
  if(pending[m]&&!session.keepPlan(pending[m],stamp)){delete pending[m];expired=true}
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
function install(m,plan){
 if(beta){
  if(m==='move'&&['week-3','growth-1'].includes(plan.format))plan=window.AydewProgram.advance(plan,reviews[m]);
  plan.date=stamp;delete pending[m];dates[m]=stamp;
  chosen.add(m);eligibility=null;
  delete parked[m];
  if(history[stamp]?.done?.includes(m))completed.add(m);else completed.delete(m);
  if(m==='move')stronger=false;
 }
 plans[m]=plan;
 stash()?.then(ok=>{if(ok&&plans[m]===plan)host.changed?.()});
}
function resumeOriginal(m){
 const item=pending[m];
 if(!item)return false;
 // A 67 journal can lack fields that were formerly supplied at review.
 // Restore only the validated, already-submitted branch for recovery.
 if(!same(item.request.answers,active(m).facts)){
  const {adult:age,...values}=item.request.answers;
  if(age&&adult!==age||Object.entries(answers[m]||{}).some(([k,v])=>values[k]!==v))return false;
  answers[m]=values;
 }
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
function present(m,t,i){
 if(m!=='move'||!t||i!==index(m))return t;
 if(t.kind){
  const mode=moveToday==='complete'?moveToday:history[stamp]?.moveMode||moveToday;
  return mode?window.AydewProgram.today(t,Q.daily(m,plans[m].facts,cycleDay(plans[m],i)),mode):t;
 }
 return stronger&&t.extra?{...t,title:t.extra.title,note:t.extra.note+t.note}:t;
}
// The provider's short headline can be generic. Always lead with the
// action corresponding to the selected branch, even with an empty AI cue.
const headline=(m,x,i=index(m))=>x.meals?x.meals.map(t=>t.short).join(' · '):beta&&plans[m]&&(m==='hair'||m==='skin')?
 dailyTask(m,x,plans[m].facts,cycleDay(plans[m],i))[0]:x.title;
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
 page=next;app.dataset.page=page;submission=null;
 if(id)app.dataset.id=id;else delete app.dataset.id;
 back.hidden=!beta&&page==='home';exit.hidden=false;
 exit.lang='zh-CN';
 exit.textContent=page==='home'?'重置':page==='ask'?'稍后':'四项';
 exit.setAttribute('aria-label',page==='home'?'重置本轮安排':page==='ask'?'稍后再选':'全部项目');
 if(page==='review'&&beta&&host.more){
  exit.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h.01M12 12h.01M21 12h.01" stroke-width="3.25"/></svg>';
  exit.setAttribute('aria-label','更多');
  exit.setAttribute('aria-haspopup','dialog');
 }else exit.removeAttribute('aria-haspopup');
 exit.hidden=page==='home'&&!Object.keys(answers).some(m=>Object.keys(answers[m]).length)&&adult===undefined||page==='clear';
 if(page==='home'&&(Object.keys(reviews).length||Object.keys(parked).length))exit.hidden=false;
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
  const hint=upcoming(m)?'稍后再看':reviewing(m)&&!hold&&reviews[m].feedback==='none'?'上轮回顾':beta&&!hold&&!jobs[m]&&!pending[m]?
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
 draw('home','<div class="cover'+(rows.length?' arranged':'')+'"><h1 tabindex="-1">'+(rows.length&&rows.every(m=>completed.has(m))?'今日已完成':rows.length?'今天的计划':'成长计划')+'</h1>'+
  meter(path)+(entries?'<div class="daily">'+entries+'</div>':'')+
  '<div class="tiles">'+tiles+'</div>'+(beta&&!memoryOnly?'':'<p class="caption">'+(beta?'仅本页可见，关闭后不保留':stream.live?'确认后只提交所选项目':stream.demo?'离线演示　·　关闭后不保留答案':'本地预览　·　关闭后不保留答案')+'</p>')+'</div>',keep);
}
function open(m){
 warmWeek(m);
 const date=upcoming(m);
 if(date){
  home();
  return note(date+' 再来查看。');
 }
 id=m;day=index(m);openedDay=-1;editor='';answers[id]??={};showAge=adult===undefined;
 if(beta){
  if(blocked(m))return readOnly(m);
  if(reviewing(m)&&reviews[m].feedback==='none'&&active(m).state!=='hold')return reflect();
  if(!pending[m]&&finalError(jobs[m]?.error))abort(m);
  if(!jobs[m]&&resumeOriginal(m))day=0;
 }
 if(jobs[m]){day=0;return result()}
 if(plans[m])return result();
 if(beta&&active().state!=='hold')checkAccess(m);
 resume();
}
function resume(){
 const state=active();
 if(state.state==='hold')return hold(state);
 if(state.state==='ready')return review();
 ask(state.question);
}
// Questions follow the active branch. Rewinding does not turn skipped
// alternatives into answers. A shared age answer is asked only once.
function steps(){
 return Q.questions[id].filter(q=>(q.key!=='adult'||showAge)&&Q.match(answers[id],q.when));
}
// A tap edits the current answer. Only the arrow commits and opens its branches.
function choiceList(q,val){
 const active=Q.valid(q,val,answers[id])?val:'';
 const opts=Object.entries(q.choices).filter(([v])=>Q.allowed(q,v,answers[id])).map(([v,t])=>{
  const on=Q.has(active,v);
  const mark=q.multi?'<span class="choice-mark" aria-hidden="true">'+check+'</span>':on?check:right;
  return btn((q.multi?'toggle.':'choose.')+v,'<span>'+esc(t)+'</span>'+mark,'glass answer','aria-pressed="'+on+'"');
 }).join('');
 if(!q.multi)return '<div class="options">'+opts+'</div><div class="question-end" aria-hidden="true"></div>';
 return '<div class="options picks" data-selected="'+active+'">'+opts+'</div>'+
  btn('advance',arrow,'glass advance','aria-label="下一步"'+(active?'':' disabled'));
}
function editSelection(q,el,key){
 const list=el.closest('.picks');
 if(!list||!q?.multi)return;
 const value=Q.toggle(q,list.dataset.selected,key,answers[id]);
 list.dataset.selected=value;
 for(const row of list.querySelectorAll('button[data-go]')){
  row.setAttribute('aria-pressed',String(Q.has(value,row.dataset.go.split('.')[1])));
 }
 view.querySelector('[data-go="advance"]').disabled=!value;
}
function ask(q){
 focusKey=q.key;
 if(q.key==='adult')showAge=true;
 const val=q.key==='adult'?adult:answers[id][q.key];
 const part=beta?steps().map(x=>x.key):[0,1,2];
 const meter='<div class="track" aria-hidden="true">'+part.map(k=>'<i class="'+((beta?q.key===k:q.section===k)?'on':'')+'"></i>').join('')+'</div>';
 const topic=Q.goals[id]+(beta?'':'　·　'+['我的目标','日常习惯','具体偏好'][q.section])+meter;
 draw('ask',sub(topic,esc(q.title),esc(q.help))+choiceList(q,val));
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
 if(!question||!Q.valid(question,value,answers[id]))return;
 if(focusKey==='adult'){
  if(adult!==value){clearPlan('food');clearPlan('move')}
  adult=value;
 }else{
  if(answers[id][focusKey]!==value){if(beta)abort(id);else clearPlan(id)}
  answers[id][focusKey]=value;
 }
 // Discard any earlier choices made irrelevant by this answer, including nested conditions.
 for(const q of Q.questions[id]){
  if(!Q.match(answers[id],q.when)||!Q.valid(q,answers[id][q.key],answers[id]))delete answers[id][q.key];
 }
 if(beta)dates[id]=stamp;
 const status=active();
 if(status.state==='hold'){
   clearPlan(id);
   if(status.hold!=='adult'){
    const key=status.steps.at(-1).key;
    const index=Q.questions[id].findIndex(q=>q.key===key);
    for(const q of Q.questions[id].slice(index+1))delete answers[id][q.key];
   }
 }
 editor='';stash();
 if(beta&&status.state!=='hold'){
  const list=steps(),i=list.findIndex(q=>q.key===focusKey);
  if(i>=0&&list[i+1])return ask(list[i+1]);
 }
 resume();
}
function revisit(key){
 const q=Q.questions[id].find(q=>q.key===key);
 if(!q)return;
 editor=beta?'':page;ask(q);
}
function hold(info){
 const [title,message]=Q.holds[info.hold];
 const key=info.hold==='adult'?'adult':info.steps.at(-1).key;
 draw('hold',sub(Q.goals[id],title,message)+btn('home','先看其他项目'+arrow,'cta')+link('edit.'+key,'修改刚才的选择'));
}
const accessReasons={
 entry:'请从原内测链接打开。',
 absent:'这里没有理想照记录，请回到原入口。',
 pending:'理想照还未完成，请先查看生成进度。',
 expired:'本次在线安排已到期。',
 used:'本轮已生成过，下一轮可再次生成。',
 quota:'在线生成额度已用完。',
 limited:'服务正忙或额度不足，请稍后再试。',
 busy:'服务正忙，请稍后再试。',
 missing:'未找到在线记录，请回到原入口。',
 denied:'当前记录无法使用在线生成。',
 device:'当前浏览器不支持，请在原设备打开。',
 storage:'暂时读不到本机记录，请重新打开。',
 locked:'影像记录有变，请重新检查。',
 invalid:'未能确认在线资格，请重新检查。',
 network:'暂时没连上服务。选择已保留，点生成可重试。'
};
const reactionLabel=(m,key)=>m==='move'&&key==='grow'?'想小幅进阶':reactions[key];
function reflect(){
 const r=reviews[id];
 const choices=Object.entries(reactions).map(([key,label])=>btn('reflect.'+key,
  '<span>'+reactionLabel(id,key)+'<small>'+route(id,key)+'</small></span>'+right,'glass answer','aria-pressed="'+(key===r.feedback)+'"')).join('');
 draw('reflect',sub(Q.goals[id]+'　·　上轮回顾',(id==='move'&&r.training?'训练打卡 ':'上期打卡 ')+r.done+' 天',
  (id==='move'&&r.training?'恢复日不计入训练。':r.done?'记录只代表打卡。':'没打卡也可以继续。')+'接下来三天，想怎么安排？')+
  '<div class="options">'+choices+'</div><p class="caption">反馈保存在本机。选择在线生成时才会随本项提交。</p>'+link('home','稍后再看'));
}
function route(m,key){
 const paths={
  food:['留一个容易找到的搭配，忙时少做选择。','按原来的用餐时机搭配。','换个用餐场景，也试着认出同样的搭配。'],
  move:['累了就提前结束，不补练。','保持原来的节奏，恢复日照常休息。','完成计划、恢复好且还有余力，才尝试小幅进阶。'],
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
  // Only offer the exact set the parent can verify. Never show or send a partial rewrite.
  const accepted={...coach};
  for(const key of ['current','ideal','focus']){
   try{
    window.AydewAdvisor.cleanCoach(m,{...accepted,[key]:text[key]});
    accepted[key]=text[key];
   }catch{for(const k of Object.keys(text))text[k]='';break}
  }
 }
 const available=!!paired||Object.values(text).some(Boolean);
 // Consent refers to the exact text displayed, never to future album updates.
 const reference={...text,partner:paired};
 const include=available&&draft.share===true&&same(reference,draft.reference);
 if(include)Object.assign(coach,reference);
 return {coach,available,include,reference};
}
function comparison(c){
 return Object.entries({current:'原照',ideal:'理想照',focus:'关注点'}).map(([k,label])=>
  c[k]?'<div><dt>'+label+'</dt><dd>'+esc(c[k])+'</dd></div>':'').join('');
}
function askIntent(){
 focusKey='intent';
 const aim=drafts[id]?.aim||plans[id]?.coach?.aim||reviews[id]?.aim;
 draw('ask',sub(Q.goals[id]+'　·　长期目标',Q.intent.title)+choiceList(Q.intent,aim));
}
function askReference(input){
 focusKey='reference';
 const d=drafts[id],r=input.reference,other=partner(id);
 const label=other?Q.goals[other]+'目标':'照片观察';
 const copy=other?'<p>'+esc(Q.describe(Q.questions[other][0],r.partner))+'</p>':'<dl>'+comparison(r)+'</dl>';
 const option=(v,t)=>btn('share.'+v,'<span>'+t+'</span>'+right,'glass answer');
 d.shown=r;
 draw('ask',sub(Q.goals[id]+'　·　可选参考','要参考'+label+'吗？',other?'只分享目标，不分享另一份计划。':'仅使用下方文字，不发送照片。')+
  '<section class="sample-note">'+copy+'</section><div class="options">'+option('yes','参考'+label)+option('no','只按我的选择')+'</div>');
}
const approval=(info,coach)=>JSON.stringify([info.facts,coach]);
let approved='';
function phoneReview(info,keep){
 const m=id,previous=plans[m],job=jobs[m],input=guided?contextFor(m):null;
 const draft=drafts[m]??={};
 approved='';
 if(job)return result();
 if(pending[m]&&resumeOriginal(m))return result();
 // Renew with the saved goal. Never carry consent for optional observations.
 if(guided&&!draft.aim&&reviews[m]&&!previous)draft.aim=reviews[m].aim;
 if(guided&&!draft.aim)return askIntent();
 if(input?.available&&(draft.share===undefined||draft.share&&!input.include))return askReference(input);
 const old=previous&&same(previous.facts,info.facts)&&(!guided||input.coach.aim===(previous.coach?.aim||'steady')&&
  (previous.source!=='live'||['current','ideal','focus','partner'].every(k=>input.coach[k]===(previous.coach?.[k]||''))));
 const signature=approval(info,input?.coach);
 const art=sub(Q.goals[m]+'　·　成长计划','为你安排这三天');
 const only=(cmd,name,reason)=>draw('review',art+'<section class="finish">'+btn(cmd,name+arrow,'cta warm')+
  '<p class="caption">'+esc(reason)+'</p></section>',keep);
 if(old&&previous.source==='live')return only('continue','查看我的计划','选择没有变化，沿用本轮计划。');
 if(!parked[m]&&history[stamp]?.done?.includes(m)){
  if(!previous)return only('home','回到我的计划','今天已完成，明天再安排。');
  return only('continue','查看我的计划','今天已打勾，撤销完成后才能替换。');
 }
 if(memoryOnly||!journal.available())return only(old?'continue':'local','本机安排','当前无法保存在线进度，仅在此页显示。');
 const what=['选择和目标',input?.include?(partner(m)?'关联目标':'所选照片观察'):'',reviews[m]?'上轮反馈和近期打卡摘要':''].filter(Boolean).join('、');
 const copy='点按后将'+what+'以文字发给 OpenAI，不发送照片。';
 const local=old?'continue':'local';
 const label='生成我的定制计划';
 draw('review',art+'<section class="finish"><p class="disclosure" id="consent">'+esc(copy)+
  (previous?'成功后会替换本轮的'+Q.goals[m]+'计划。':'')+'</p>'+
  btn('plan',label+arrow,'cta warm','aria-describedby="consent"')+
  '<p role="status" class="caption" id="access-note"></p><div class="alternative"></div></section>',keep);
 const action=view.querySelector('[data-go=plan]'),msg=$('access-note'),other=view.querySelector('.alternative');
 const intent=submission={local,waiting:false};
 const current=()=>submission===intent&&page==='review'&&id===m&&same(active(m).facts,info.facts);
 const show=status=>{
  if(!current()||intent.waiting)return;
  action.disabled=false;
  action.innerHTML=label+arrow;
  msg.textContent=status==='ready'?'':accessReasons[status]||accessReasons.network;
  const permanent=['expired','used','quota','denied','absent','missing','device','entry'].includes(status);
  action.hidden=permanent;
  other.innerHTML=!permanent?'':(previous?link('continue','回到原计划'):'')+
   (old&&previous?'':btn(local,previous?'用本机安排替换原计划':'本机安排',permanent?'cta':'text'))+
   (permanent?link('review','重新检查连接'):'');
 };
 intent.send=async()=>{
  if(intent.waiting||!current()||action.hidden)return;
  intent.waiting=true;
  action.disabled=true;action.textContent='正在连接…';msg.textContent='';other.replaceChildren();
  const status=await checkAccess(m);
  if(!current())return;
  intent.waiting=false;
  if(status!=='ready')return show(status);
  if(document.hidden||window.frameElement?.hidden||refreshDay())return show('ready');
  if(guided&&approval(active(m),contextFor(m).coach)!==signature)return review();
  approved=signature;
  phoneMake(false);
 };
 // Qualification is read-only. A tap during a slow probe waits for that
 // same probe, then starts exactly one job without another confirmation.
 checkAccess(m).then(show);
}
function phoneMake(local){
 const m=id,info=active();
 if(blocked(m))return readOnly(m);
 if(info.state!=='ready')return resume();
 if(!parked[m]&&history[stamp]?.done?.includes(m))return result();
 if(jobs[m]&&!local)return result();
 const coach=guided?contextFor(m).coach:undefined;
 if(!local&&(!approved||approval(info,coach)!==approved||!journal.available()))return review();
 approved='';day=0;openedDay=-1;
 if(local){
  abort(m);install(m,session.local(m,info.facts,stamp,coach,beta&&guided));return result();
 }
 eligibility=null;let job;
 try{
  job=stream.create(m,info.facts,coach);
  if(job.context.growth&&reviews[m]?.past?.length)job.request.past=window.AydewGrowth.history(reviews[m].past);
 }
 catch{review(true);return note('请核对参考文字，或关闭参考后再试。')}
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
 (missing?link('recheck','重新检查连接'):link('home','先看其他项目')),keep);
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
  const previous=record.done,priorMode=record.moveMode;
  if(m==='move'){
   const adjusted=current(m)?.moveMode;
   if(wasDone||!adjusted)delete record.moveMode;
   else record.moveMode=adjusted;
  }
  record.done=wasDone?previous.filter(x=>x!==m):[...new Set([...previous,m])];
  if(first)record.bloom=true;
  const ok=await stash();
  if(saving!==token)return false;
  if(!ok){
   history[date].done=previous;
   if(priorMode)history[date].moveMode=priorMode;else delete history[date].moveMode;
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
 draw('loading','<div class="ghost" role="status" aria-label="正在打开成长计划"><i></i><i></i><i></i></div>');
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
   return [{m,title:headline(m,dayTask,i),when:dayTask.when,done:!offset&&(saving?.m===m&&saving.date===stamp?saving.wasDone:completed.has(m))}];
  });
 }
 function show(module,offset=0){
  if(!ready){pendingScreen={module,offset};return}
  measure();refreshDay();
  if(ids.includes(module)){
   if(busy)return;
   open(module);
   if(offset>0&&page==='result'&&!jobs[id]&&plans[id]?.week[index()+offset]){
    day=openedDay=index()+offset;result();view.querySelector('.expanded')?.scrollIntoView({block:'start'});
   }
  }else if(module===null)home();
  else if(page==='review'&&!submission?.waiting){eligibility=null;review(true)}
  else if(page==='home')home();
 }
 function rootEvents(){
  window.AydewWeekView=Object.freeze({show,sync:refreshDay,homeRows,growth,measure,loaded:()=>ready,
   hasPending:()=>!ready||!!saving||ids.some(m=>jobs[m]||pending[m]),
   hasPlan:()=>ready&&ids.some(running),
   canLocal:()=>!!submission&&!submission.waiting&&!busy,
   local:()=>{
    if(!submission||submission.waiting||busy||refreshDay())return;
    if(submission.local==='continue')return result();
    return make(true);
   },
   tick:(m,date)=>{
    if(!ready||busy||refreshDay()||date!==stamp||!window.frameElement?.hidden)return false;
    return toggleDaily(m);
   }
  });

  // Refresh eligibility after returning from verification. This path only
  // sends the module to the host, never the answers or a generation request.
  const checkAgain=()=>{
   if(!ready||document.hidden||window.frameElement?.hidden||refreshDay())return;
   if(submission?.waiting)return;
   if(page!=='home')warmWeek(id);
   if(page==='review'||page==='ask'){eligibility=null;if(page==='review')review(true);else checkAccess(id)}
  };
  addEventListener('pageshow',e=>{if(e.persisted)checkAgain()});
  addEventListener('online',checkAgain);
  addEventListener('storage',e=>{
   if(!e.key||e.key==='aydew-receipt-change'){
    eligibility=null;
    if(submission?.waiting)submission=null;
    checkAgain();
   }
  });
  document.addEventListener('visibilitychange',checkAgain);
 }
}

function review(keep=false){
 const info=active();
 if(info.state!=='ready')return resume();
 if(beta)return phoneReview(info,keep);
 const fields=Q.questions[id].filter(q=>Object.hasOwn(info.facts,q.key));
 const rows=fields.map(q=>
  btn('edit.'+q.key,'<span>'+Q.label(id,q.key)+'</span><b>'+esc(Q.describe(q,info.facts[q.key]))+'</b>'+right,'pickrow')).join('');

 const known=plans[id]||jobs[id];
 const label=known?'查看本次安排':(stream.live?'同意并生成七日':'生成七日')+Q.goals[id]+'计划';
 const caption=known?'沿用这次选择':stream.live?'仅提交本项选择，由 OpenAI 生成文字。照片不发送。':stream.demo?'离线演示　·　示例可修改，不扣费':'本地规则示例　·　不扣费';
 draw('review',sub(Q.goals[id],'确认偏好')+'<section class="summary">'+rows+'</section><div class="sticky">'+
  btn('plan',label+arrow,'cta warm')+'<p class="caption">'+caption+'</p></div>');
}
function make(local=false){
 if(beta)return local?phoneMake(true):submission?.send();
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
   if(beta||m!==id||page!=='result')return;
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
  if(beta&&finalError(job.error)&&pending[m]?.request.requestId===job.request.requestId){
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
  food:'围绕「'+chosen+'」，按你平时的餐次和用餐方式来安排。',
  move:x.rest?'给活动之间留出恢复时间，今天不用追赶进度。':'你想「'+chosen+'」，这次按你能留出的时间安排，结束时保留余力。'
 };
 return {why:reason[id],check:checks[id],easy:x.rest?'照常休息就好。':route(id,'ease'),
  next:x.rest?'等下一次安排再活动，不追加训练。':route(id,'grow')};
}
// Keep actions, tools and quantities tied to the validated selection. Model
// commentary can add context, but never displaces the executable instruction.
function actionable(text){
 return {food:/点单|备注|搭配|餐|外卖|口味|菜单|配菜|饭|主食|豆|蛋|肉|菜|面条|调味/,
  move:/坐|脚|肩|走|推|姿势|呼吸|背|墙|椅|膝|肘|放松|休息/,
  hair:/头发|发束|发流|发根|发梢|耳|镜|蓬|后脑|梳|发尾|指尖|头顶|分缝|刘海|额/,
  skin:/毛巾|洗|涂|轻按|脸|遮阳|帽|手指|指腹|泛红|阴凉|额头|鼻|面颊|皮肤|补涂|油光/}[id].test(text);
}
function method(x,f){
 const steps=[];
 if(id==='food'){
  const dish=dailyTask(id,x,f,day)[0];
  const how=f.source==='order'?{box:'在套餐里找「'+dish+'」',fast:'在外卖里搜「'+dish+'」',pick:'在菜单里分别选好主菜和配菜'}[f.menu]:
   f.source==='canteen'?{box:'到食堂先看套餐里有没有「'+dish+'」',pick:'在窗口分别选菜和主食',buffet:'按下面的搭配去自选区夹菜'}[f.window]:
   f.prep==='five'||f.tools==='ready'?'把现成的熟食和主食装进同一餐盘':f.tools==='heat'?'按包装说明加热现成餐食':'把主食、蔬菜和主菜配成一餐';
  steps.push(how+'。',x.cue?x.why:x.compact?.why||x.note);
  const taste={light:'口味选清淡',rich:'调味单放，按喜好加',plain:'尽量保留原味'}[f.taste];
  const budget={low:'总价不超过 20 元',mid:'总价选在 20 至 40 元之间'}[f.budget];
  steps.push([taste,budget].filter(Boolean).join('，')+'。');
  steps.push(x.compact?.note||x.cue&&x.note);
 }else if(id==='move'){
  steps.push(...(x.why.match(/[^。]+。?/gu)||[]),x.note);
 }else if(id==='hair'){
  steps.push(x.why,x.note);
 }else if(id==='skin'){
  if(x.title.includes('泛红')){
   steps.push('照常洗脸后照镜子，看看有没有泛红。','如果有，记下位置和刚才做过的事。下次在相同光线下对照。');
  }else if(x.title.includes('舒服的事')){
   steps.push('回想最近哪一次洗完脸最舒服，把当时那一步写下来。');
  }else{
   steps.push(x.title+'。',x.why);
  }
  steps.push(x.note);
 }
 const extra=x.advice?.how;
 // Place relevant optional technique alongside the fixed steps, never in
 // place of them. Keep broad coaching inside the explanation instead.
 if(extra&&(plans[id]?.format==='growth-1'||actionable(extra))&&!steps.includes(extra))steps.push(extra);
 return '<ol class="method">'+steps.filter(Boolean).map(text=>'<li>'+esc(text)+'</li>').join('')+'</ol>';
}
function guidance(x,plan,i=day){
 const c=plan.coach;
 if(plan.format==='growth-1'){
  const a=x.advice||{},ref=comparison(c);
  return (a.check?'<p class="day-tip"><b>看效果</b>'+esc(a.check)+'</p>':'')+
   (a.why||ref?'<details class="guide-extra" name="guide"><summary>为什么这样安排</summary>'+
    (a.why?'<p>'+esc(a.why)+'</p>':'')+(ref?'<dl>'+ref+'</dl>':'')+'</details>':'');
 }
 const a=x.advice||localGuide(x,Q.daily(id,plan.facts,cycleDay(plan,i)));
 const line=(label,text)=>text?'<div><dt>'+label+'</dt><dd>'+esc(text)+'</dd></div>':'';
 const main=c.feedback==='ease'?a.easy:c.feedback==='grow'?a.next:c.feedback==='keep'?
  (x.rest?'今天只休息，下次照常安排。':route(id,'keep')):'';
 const ref=comparison(c);
 const focus={steady:'下次到这个时刻，哪一步最容易再做？',fresh:'做完后，留意自己感觉是否更有精神。',neat:'记下最让你觉得清爽的一处变化。',confident:'哪一个细节让你更自在？下次可以保留。'};
 return '<div class="guidance">'+(main?'<p class="pace"><b>'+reactionLabel(id,c.feedback)+'</b>'+esc(main)+'</p>':'')+
  '<details name="guide"><summary>为什么这样安排</summary><dl>'+
  line('结合你的偏好',a.why)+line('小提示',x.cue)+(a.how&&!actionable(a.how)?line('补充建议',a.how):'')+
  (id==='food'&&!x.meals||id==='hair'&&!x.salon?line('说明',x.detail):'')+
  (ref?'<div class="compare"><dt>本次参考</dt><dd><dl>'+ref+'</dl></dd></div>':'')+
  '</dl></details><details name="guide"><summary>怎么看变化 · 下次怎么做</summary><dl>'+
  line('留意一下',a.check)+Q.values(c.aim).map(k=>line(longGoals[k],focus[k])).join('')+
  (main===a.easy?'':line('忙的时候',a.easy))+(main===a.next?'':line('再巩固',a.next))+
  '</dl></details></div>';
}
function reading(x,ready,i=day){
 if(!x)return '<div class="ghost" role="status" aria-label="正在准备今天的安排"><i></i><i></i><i></i></div>';
 const p=s=>s?'<p class="copy">'+esc(s)+'</p>':'';
 const small=s=>s?'<small>'+esc(s)+'</small>':'';
 const tip=x.cue||x.why;
 const stop=id==='move'&&!x.rest?small(x.detail):'';
 const serving=id==='food'&&x.cue?p(x.why)+p(x.note):'';
 const hidden=id==='food'&&x.cue?p(x.detail):p(x.cue?x.why:'')+p(x.note)+(id!=='move'&&!x.salon?small(x.detail):'');
 const extras=hidden?'<details class="steps" name="guide"><summary>'+(id==='food'?'用餐说明':x.rest?'恢复安排':'具体步骤')+'</summary>'+hidden+'</details>':'';
 const facts=ready&&Q.daily(id,plans[id].facts,cycleDay(plans[id],i));
 const nearby=ready&&(id==='hair'&&x.salon||id==='move'&&!x.rest&&facts.place==='gym');
 const guidedPlan=ready&&guided&&plans[id]?.coach;
 const guide=(x.local?small('当天的在线建议未通过偏好或安全检查，已沿用本机安排。'):'')+(guidedPlan?guidance(x,plans[id],i):'');
 const safety=guidedPlan&&id==='skin'?small(x.detail):'';
 const tailor=guidedPlan&&x.salon&&plans[id].format!=='growth-1'&&plans[id].week[5]?.advice?.how;
 const salon=tailor&&/我想|请|希望|帮我/.test(tailor)?tailor+' '+x.salon:x.salon;
 const more=ready?'<div class="layers">'+(guidedPlan?'':extras)+intensity(x)+(salon?explain('给理发师看',salon):'')+'</div>':'';
 return (beta?'':'<div class="when">'+esc(x.when)+'</div><h2>'+esc(headline(id,x,i))+'</h2>')+(guidedPlan?method(x,facts):'<p class="personal">'+esc(tip)+'</p>'+serving)+stop+safety+guide+more+
  (nearby?window.AydewPlaces.html(id,facts):'');
}
// A tile is chosen from the *validated day's task*, never its position in
// the week. A rotated menu or a locally recovered day keeps the right photo.
const dishes=['鸡肉青菜饭','番茄鸡蛋面','青菜豆腐饭','西兰花牛肉饭','菌菇豆腐饭','玉米杂蔬豆碗'];
const warmed=new Map();
function warmWeek(m){
 if(!beta||!ids.includes(m)||document.hidden||window.frameElement?.hidden||
    navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
 function sheet(name,group='week'){
  const key=group+'-'+name;
  if(warmed.has(key))return warmed.get(key);
  const image=new Image();
  image.fetchPriority='low';image.decoding='async';
  const done=new Promise(ok=>{
   image.onerror=()=>{warmed.delete(key);ok(false)};
   image.onload=()=>ok(true);
  });
  warmed.set(key,done);
  image.src='../art/'+key+'.webp';
  image.decode().catch(()=>{});
  return done;
 }
 // The selected chapter first. Only these chapters can use the second sheet.
 const main=sheet(m);
 main.then(ok=>{
  if(!ok||id!==m||page==='home'||document.hidden||window.frameElement?.hidden)return;
  if(m!=='hair'&&guided)sheet(m,'steps');
  if(m!=='food')sheet('light');
 });
}
function skinAction(t,f,i){
 const name=t.title;
 if(name.includes('宽檐帽')){
  if(i===3)return ['戴帽走有树荫的一侧',12];
  if(i===4)return ['出门前备好宽檐帽',13];
  return ['出门戴上宽檐帽',3];
 }
 if(name.includes('防晒'))return ['按标签涂常用防晒',4];
 if(name.includes('舒服的事'))return ['记下洗后最舒服的做法',7];
 if(name.includes('薄涂'))return [name.replace('洗后给','').replace('熟悉的保湿','常用保湿'),2];
 if(name.includes('毛巾'))return [name.replace('柔软毛巾轻轻','软毛巾').replace('水分','脸'),0];
 if(name.includes('出油'))return ['照镜子看哪里先出油',6];
 if(name.includes('泛红')){
  if(i===0)return ['洗脸后看哪里泛红',6];
  if(i===2)return ['记下泛红前做了什么',7];
  return [i===5?'对照上次泛红的位置':'留意洗后有无泛红',6];
 }
 if(name.includes('温水'))return ['用温水轻轻洗脸',1];
 if(name.includes('洁面'))return ['用熟悉的洁面轻洗一次',5];
 if(name.includes('反复清洗'))return ['轻洗一次，不反复洗',1];
 if(name.includes('叠加'))return ['今天先不叠加新品',8];
 if(name.includes('熟悉的步骤')||name.includes('沿用上次')){
  if(f.shelf==='wash')return ['沿用熟悉的洁面',5];
  if(f.shelf==='cream')return ['沿用熟悉的保湿',2];
  if(f.shelf==='both')return ['沿用原来的洁面和保湿',8];
  return ['照常洗脸，不试新品',1];
 }
 return [name,1];
}
function hairAction(t,f,i){
 const glass=f.side==='glass';
 const picture=glass?4:{lift:0,part:1,side:2,curl:3}[f.aim];
 if(i===6)return [glass?'戴好眼镜再理顺发丝':t.title,glass?14:picture];
 if(i===5&&t.salon)return ['剪发前确认保留的长度',7];
 if(i===4)return [glass?'看看镜腿旁有无翘发':'出门看哪里容易散开',glass?14:8];
 if(i===2)return [glass?'对镜比较两侧发束':'对镜比较整理前后',8];
 if(glass){
  if(i===0)return ['挑出镜腿压住的发丝',4];
  if(f.tool==='comb')return ['把压住的发丝梳向耳后',6];
  if(f.tool==='air')return ['顺着发流向后轻吹',5];
  return [i===1?'顺着发流往后理':i===5?'把耳边发丝顺到耳后':'理顺镜腿旁的头发',i===3?4:2];
 }
 if(i===1)return ['松手看发束的落点',8];
 return [t.title,picture];
}
function dailyTask(m,t,f,i){
 if(t.kind)return [t.caption||t.title,t.pic??-1,t.duration?t.duration+' 分钟':''];
 const combined=Q.values(f.aim).length>1;
 f=Q.daily(m,f,i);
 if(m==='hair'&&combined&&i<4)return [t.title,f.side==='glass'?4:{lift:0,part:1,side:2,curl:3}[f.aim]];
 const name=t.title;
 if(m==='food'){
  const label=name.replace(/^(?:搜「|选一份|配一份)|」$/g,'');
  const when=t.when.split(' · ')[0];
  return [label,dishes.indexOf(label),({'起床后的第一餐':'第一餐','下一次休息吃饭时':'休息时'})[when]||when];
 }
 if(m==='skin')return skinAction(t,f,i);
 if(m==='hair')return hairAction(t,f,i);
 if(t.rest)return ['休息',[2,9,10,11,2,10,11][i]];
 const photo=name.includes('坐站')?0:name.includes('靠墙')?1:name.includes('浅蹲')?4:name.includes('肩胛')?5:3;
 const sets=name.match(/^(.+?) (\d+) 组，每组 (\d+) 次$/);
 if(sets)return [sets[1],photo,sets[2]+' × '+sets[3]];
 const walk=name.match(/^(.+?) (\d+) 分钟$/);
 if(walk)return [walk[1],photo,walk[2]+' 分钟'];
 return [name,photo];
}
// Keep the seven-day list compact. Only mount the open day's instructions.
function picture(pic){
 if(!Number.isInteger(pic)||pic<0)return '';
 const cls=pic>=18?'focus-art step-'+(pic-18):(pic>=9?'light ':'')+'cell-'+(pic%9);
 return '<span aria-hidden="true" class="moment '+cls+'"></span>';
}
function mealCells(task,done,local){
 const entries=task.meals.map(t=>'<span class="meal-cell">'+picture(t.pic)+'<b>'+esc(t.short)+'</b></span>').join('');
 return '<span class="meal-strip">'+entries+'</span>'+(local?'<span class="local-meal">本机</span>':'')+(done?check:right);
}
function duration(s){
 const m=Math.floor(s/60),r=s%60;
 return (m?m+' 分':'')+(r?(m?' ':'')+r+' 秒':'钟');
}
function dayGuide(t,plan,i){
 const facts=Q.daily(id,plan.facts,cycleDay(plan,i));
 const tip=(title,text)=>text?'<p class="day-tip"><b>'+esc(title)+'</b>'+esc(text)+'</p>':'';
 const row=(name,content,pic,qty='')=>'<li>'+picture(pic)+'<div><div class="line-head"><b>'+esc(name)+'</b>'+(qty?'<span>'+esc(qty)+'</span>':'')+'</div><p>'+esc(content)+'</p></div></li>';
 const list=html=>'<ul class="method details-list">'+html+'</ul>';
 const panel=(title,html)=>'<details class="guide-extra" name="guide"><summary>'+title+'</summary>'+html+'</details>';
 const cue=t.advice?.how;
 const detail=t.local?'<small>当天沿用本机安排。</small>':'';
 const more=plan.coach&&!t.moveMode?guidance(t,plan,i):'';
 let html='';
 if(t.meals){
  html=list(t.meals.map(x=>row(x.name,x.method,x.pic,x.time)).join(''))+
   tip(t.loose?'任选':'赶时间',t.loose?'看你的饭点选搭配，不必把三份都吃完。':t.detail)+
   tip('点餐与搭配',t.note)+tip('搭配重点',t.why);
 }else if(t.kind==='skin'){
  html=tip('今天重点',t.action)+list(t.routines.map(([k,v])=>row(k,v)).join(''))+
   tip('选择产品',t.note)+tip('频率',t.why)+'<small>'+esc(t.detail)+'</small>';
 }else if(t.lifts){
  const dose=e=>e.sets+' 组 × '+(e.unit==='侧'?'每侧 ':'')+e.reps+(e.unit==='秒'?' 秒':' 次')+(e.bump?' ＊':'');
  html=tip('热身 '+duration(t.warm),t.warmCue)+
   tip('组间休息',t.restSeconds+' 秒，换动作也留同样时间。每项按顺序做完再换。')+
   list(t.lifts.map(e=>row(e.name,e.cue,e.pic,dose(e))).join(''))+
   (t.walk?tip('轻有氧 '+t.walk+' 分钟','休息后在平地轻快走动，保持能说完整句话的速度。'):'')+
   tip('放松 '+duration(t.cool),'放慢脚步，等呼吸平稳再结束。')+
   tip('强度',t.why)+tip(t.lifts.some(e=>e.bump)?'＊ 可选进阶':'节奏',t.note)+
   '<small>'+esc(t.detail)+'</small>'+
   panel('动作吃力时怎么调整',t.lifts.map(e=>tip(e.name+' · '+e.area,e.scale)).join(''));
 }else if(t.segments){
  html=list(t.segments.map(([name,n,body,pic])=>row(name,body,pic,n+' 分钟')).join(''))+
   tip('强度',t.why)+tip('节奏',t.note)+'<small>'+esc(t.detail)+'</small>';
 }else html=tip('今天',t.why)+tip('接下来',t.note);
 const technique=cue&&cue!==t.action&&(plan.format==='growth-1'||actionable(cue))?tip(t.meals?'用餐提示':t.rest?'恢复提示':'小技巧',cue):'';
 const nearby=id==='move'&&!t.rest&&facts.place==='gym'?window.AydewPlaces.html(id,facts):'';
 return (t.adjustment?tip('今天调整',t.adjustment):'')+html+technique+detail+more+nearby;
}
function rowLabel([label,pic,amount],done,local){
 const image=picture(pic);
 return image+'<b>'+esc(label)+'</b>'+(amount?'<span class="dose">'+esc(amount)+'</span>':'')+
  (local?'<span class="local-tag">本机</span>':'')+(done?check:right);
}
// Keep the context for the entire week visible. Only one day's explanation
// is mounted, so the map, exercise controls and imperative IDs stay unique.
function calendar(plan,base,now,art,keep){
 const range=Array.from({length:plan.week.length},(_,i)=>new Date(base.getFullYear(),base.getMonth(),base.getDate()+i,12));
 const date=d=>(d.getMonth()+1)+'月'+d.getDate()+'日';
 const meals=plan.week[0].meals;
 const meal=!meals&&id==='food'&&plan.week[0].when.split(' · ')[0];
 const common=meal&&plan.week.every(t=>t.when.split(' · ')[0]===meal);
 const rows=range.map((d,i)=>{
  const task=present(id,plan.week[i],i),expanded=openedDay===i;
  const today=i===now,week=today?'今天':'周'+'日一二三四五六'[d.getDay()];
  const past=Object.keys(history).find(k=>session.age(plan.date,k)===i);
  const done=today?completed.has(id):i<now&&history[past]?.done?.includes(id);
  const name=date(d)+' '+week;
  const local=task.local&&plan.source==='live';
  const text=esc(task.when)+(local?' · 本机安排':'')+(done?' · 已完成':'');
  const summary=dailyTask(id,task,plan.facts,cycleDay(plan,i));
  if(common)summary[2]='';
  const title=esc(task.meals?task.meals.map(t=>t.time+' '+t.name).join('，'):headline(id,task,i));
  const toggle=btn('day.'+i,task.meals?mealCells(task,done,local):rowLabel(summary,done,local),'row-toggle','aria-expanded="'+expanded+'" aria-label="'+name+' '+text+' '+title+'"');
  const detail=expanded?'<tr class="unfold"><td colspan="2"><section class="reading" aria-label="'+name+'的做法">'+
   '<div class="when">'+name+' · '+text+'</div>'+(id==='move'&&!task.rest?'<h2>'+title+'</h2>':'')+(task.kind?dayGuide(task,plan,i):reading(task,true,i))+'</section></td></tr>':'';
  const style=[today?'today':'',expanded?'expanded':'',task.rest?'rest':'',done?'ticked':''].join(' ');
  return '<tr class="date-row '+style+'"><th scope="row">'+week+'</th><td>'+toggle+'</td></tr>'+detail;
 }).join('');
 const action=chosen.has(id)?'<div class="included"><span>已加入今天</span>'+btn('add','撤销','undo','aria-label="从今天移除"')+'</div>':
  btn('add','加入今天'+(growth()?.gains[id]?'　'+growth().gains[id]:'')+arrow,'cta');
 const period=date(range[0])+' — '+date(range.at(-1))+(common?'　·　'+esc(meal):'');
 const headers=meals?'<thead aria-hidden="true"><tr><th></th><th><div class="meal-strip">'+
  meals.map(t=>'<span class="meal-cell">'+esc(t.time)+'</span>').join('')+'</div></th></tr></thead>':'';
 const table='<table class="calendar'+(meals?' all-meals':'')+'" aria-label="'+Q.goals[id]+'成长计划">'+headers+'<tbody>'+rows+'</tbody></table>';
 draw('result',art+'<p class="period">'+period+'</p>'+table+action+link('review','调整选择')+
  (memoryOnly?'<p class="caption">仅在本页显示，当前无法保存</p>':''),keep);
}
// Keep the calendar visible even when all four goals are selected.
function aimTitle(m,value){
 const choices=Q.questions[m][0],full=Q.describe(choices,value);
 if(full.length<=11)return full;
 const short={
  food:{mix:'增肌减脂',balance:'均衡',regular:'规律'},
  skin:{dry:'干紧',oil:'出油',calm:'泛红',less:'精简'},
  hair:{lift:'蓬松',part:'分缝',side:'两侧',curl:'弧度'},
  move:{mix:'增肌减脂',strength:'力量',stamina:'耐力',start:'习惯'}
 };
 return Q.values(value).map(k=>short[m][k]||choices.choices[k]).join('、');
}
function result(keep=false){
 const job=jobs[id],plan=job?null:plans[id];
 if(!plan&&!job)return resume();
 const facts=plan?.facts||job.context.facts;
 const source=beta&&plan?.week?.every(x=>x.local)?'本机安排':beta&&plan?.source==='live'?'OpenAI 生成':beta&&plan?.source==='local'?'本机安排':'成长计划';
 const art=sub(Q.goals[id]+'　·　'+source,aimTitle(id,facts.aim));
 if(job?.error)return beta?phoneFailure(job,art,keep):failed(job,art,keep);
 const base=beta?new Date((plan?.date||stamp)+'T12:00:00'):start;
 const now=plan?index():0;
 if(beta&&plan)return calendar(plan,base,now,art,keep);
 if(beta&&job){
  const selected=aimTitle(id,facts.aim);
  return draw('result',sub(Q.goals[id]+'　·　'+esc(selected),'正在安排这三天')+
   '<p class="subtitle" role="status">正在生成三天的'+Q.goals[id]+'计划</p>'+
   '<div class="ghost waiting" aria-hidden="true"><i></i><i></i><i></i></div>',keep);
 }
 const week=plan?.week||job.cards,x=present(id,week[day],day);
 const dates=Array.from({length:7},(_,i)=>{
   const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+i,12);
   const name=i===now?'今天':'周'+'日一二三四五六'[d.getDay()];
   return btn('day.'+i,'<small>'+name+'</small>'+String(d.getDate()).padStart(2,'0'),'','aria-pressed="'+(i===day)+'" aria-label="'+(d.getMonth()+1)+'月'+d.getDate()+'日"'+(i>=week.length?' disabled':''));
 }).join('');
 const bar=job?'<div class="stream-line" data-count="'+week.length+'" role="progressbar" aria-label="生成七日安排" aria-valuemin="0" aria-valuemax="7" aria-valuenow="'+week.length+'"></div>':'';
 const copy=reading(x,!!plan);
 const action=job?'<div class="stream-placeholder" role="status">'+(x?'正在补齐七天':'正在安排今天')+'</div>':
  day!==now?btn('home','回到我的计划'+arrow,'cta'):
  btn('add',chosen.has(id)?'从今天移除':'加入今天'+arrow,'cta');
 const tag=job?(stream.demo?'离线演示　·　预览中':'计划预览'):
  plan.source==='live'?'AI 定制':plan.source==='demo'?'离线演示　·　未调用 AI':stream.live?'当前展示本地规则示例':'本地规则示例　·　未调用 AI';
 draw('result',art+'<div class="week" role="group" aria-label="选择日期">'+dates+'</div>'+bar+
  '<section class="reading" aria-live="polite">'+copy+'</section>'+action+
  (!job?link('review','调整选择'):'')+'<p class="caption">'+tag+'</p>',keep);
}
async function leavePhone(){
 if(busy)return;
 busy=true;
 try{await journal.flush();host.leave()}finally{busy=false}
}
function goBack(){
 if(beta&&(page==='home'||page==='loading'))return leavePhone();
 if(beta&&page==='result'&&openedDay!==-1&&plans[id]&&!jobs[id]){
  const prev=openedDay;openedDay=-1;result(true);
  view.querySelector('[data-go="day.'+prev+'"]')?.scrollIntoView({block:'nearest'});return;
 }
 if(beta&&host.chapter?.()===id&&(page==='result'||page==='hold'))return leavePhone();
 if(page==='result'||page==='clear'||page==='hold'||page==='reflect')return home();
 if(beta&&(page==='ask'||page==='review')){
  if(page==='review'&&guided)return contextFor(id).available?askReference(contextFor(id)):askIntent();
  if(focusKey==='reference')return askIntent();
  const list=steps(),i=page==='review'||focusKey==='intent'?list.length:list.findIndex(q=>q.key===focusKey);
  if(i>0)return ask(list[i-1]);
  if(plans[id])return result();
  return host.chapter?.()===id?leavePhone():home();
 }
 if(page==='review'&&(plans[id]||jobs[id]))return result();
 if(editor){editor='';return resume()}
 const seq=active().steps;
 const idx=page==='ask'?seq.findIndex(q=>q.key===focusKey):seq.length;
 return idx>0?ask(seq[idx-1]):beta&&host.chapter?.()===id?leavePhone():home();
}
function act(el){
 if(beta&&refreshDay())return;
 let [cmd,v]=el.dataset.go.split('.');
 if(page==='ask'&&(cmd==='toggle'||cmd==='advance')){
  const q=focusKey==='intent'?Q.intent:Q.questions[id].find(x=>x.key===focusKey);
  if(cmd==='toggle')return editSelection(q,el,v);
  v=view.querySelector('.picks')?.dataset.selected;
  if(!q?.multi||!Q.valid(q,v,answers[id]))return;
  cmd=q===Q.intent?'goal':'choose';
 }
 if(guided&&page==='ask'&&(cmd==='goal'||cmd==='share')){
  const draft=drafts[id]??={};
  if(cmd==='goal'&&focusKey==='intent'&&Q.valid(Q.intent,v)){
   draft.aim=v;
   const input=contextFor(id);
   if(input.available)return askReference(input);
  }else if(cmd==='share'&&focusKey==='reference'&&draft.shown){
   draft.share=v==='yes';draft.reference=draft.shown;
  }else return;
  return review();
 }
 if(cmd==='reflect'&&guided&&reviewing(id)){
  if(page==='review')return reflect();
  if(page==='reflect'&&Object.hasOwn(reactions,v)){
   reviews[id].feedback=v;stash();return open(id);
  }
 }
 if(cmd==='open')open(v);

 if(cmd==='choose')choose(v);
 if(cmd==='edit')revisit(v);
 if(cmd==='review'){
  eligibility=null;
  if(beta&&page==='result'&&!jobs[id]){
   if(!answers[id])answers[id]={};
   if(plans[id]){
    const {adult:age,...explicit}=plans[id].facts;
    answers[id]=explicit;showAge=!!age;
    drafts[id]={aim:plans[id].coach?.aim};
   }
   checkAccess(id);
   return ask(Q.questions[id][0]);
  }
  return review(beta&&page==='review');
 }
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
 if(cmd==='day'&&(plans[id]?.week||jobs[id]?.cards)?.[Number(v)]){
  day=Number(v);
  if(beta)openedDay=openedDay===day?-1:day;
  result(true);
  if(beta){
   const row=view.querySelector('[data-go="day.'+day+'"]');
   row?.focus({preventScroll:true});
   if(openedDay!==-1)row?.scrollIntoView({block:'start'});
   else row?.scrollIntoView({block:'nearest'});
  }
 }
 if(cmd==='add'&&plans[id]&&(beta||day===index())&&!blocked(id)&&!jobs[id]){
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
    journal.erase().then(ok=>{if(ok){clearAll();home()}else note('请重试清除本轮计划')})
     .catch(()=>note('未能清除本轮计划')).finally(()=>busy=false);
   }else{clearAll();home()}
 }
}
view.addEventListener('pointerdown',e=>{
 if(busy||page!=='home')return;
 const target=e.target.closest('button[data-go^="open."]');
 if(target)warmWeek(target.dataset.go.slice(5));
},{passive:true});
view.addEventListener('click',e=>{
 const el=e.target.closest('button[data-go]');
 if(!el||busy||!view.contains(el))return;
 const choice=/^(choose|goal|share)\./.test(el.dataset.go);
 if(choice){busy=true;el.classList.add('chosen');el.setAttribute('aria-pressed','true')}
 const run=()=>{busy=false;if(view.contains(el))act(el)};
 if(choice&&!reduced.matches)setTimeout(run,155);else run();
});
back.onclick=()=>{if(!busy)goBack()};
exit.onclick=()=>{
 if(busy)return;
 if(beta&&page==='review'&&host.more&&!submission?.waiting)return host.more();
 if(beta&&page==='ask'&&host.chapter?.()===id)return leavePhone();
 if(page!=='home')return home();
 draw('clear',sub('成长计划','重新开始？',beta?'清除定制计划和成长进度，保留原日记和照片。':'清除本次预览的选择和打勾，原有的资料不会变。')+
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
