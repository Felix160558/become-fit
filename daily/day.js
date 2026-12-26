/* Four independent daily forms. Everything entered here stays in this browser. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const db = window.Daybook;
const plans=window.DailyPlanner,glow=window.CheckGlow;
const goal=window.AydewGoal;
const care={skin:'按平时习惯洁面',hair:'对镜整理发型'};
const pct=n=>Number((100*n).toFixed(1))+'%';
function gainText(before,after){
 if(!before||!after||after.progress<=before.progress)return '';
 const delta=Math.round(100*after.value)-Math.round(100*before.value);
 return delta>0?'+'+(delta/100).toFixed(2)+' 分':'+'+pct(after.progress-before.progress);
}
function drawGoal(el,g){
 const higher=g.target>g.start;
 const top=node('span','path-line');
 top.append(node('span','','七日计划 '+pct(g.progress)));
 if(higher)top.append(node('strong','','计划分 '+g.value.toFixed(2)+' / '+g.target.toFixed(2)));
 const bar=el.querySelector('.path-meter')||node('progress','path-meter');
 bar.max=1;bar.value=g.progress;bar.setAttribute('aria-label','七日计划完成度');
 const note=higher?'实拍 '+g.start.toFixed(1)+' 分 · 仅在复拍后更新':'四项各占 25% · 漏打可顺延';
 if(bar.parentNode){
  el.firstChild.replaceWith(top);
  el.lastChild.textContent=note;
 }else el.replaceChildren(top,bar,node('span','path-note',note));
}
let guidePlan=null;
const groupDone=(data,id)=>plans.count(plans.parse(id,data[id]));
const guideCount=data=>groupDone(data,'food')+groupDone(data,'move');
const kinds = {
 food:{
  name:'饮食', context:'餐次', choices:['早餐','午餐','晚餐','加餐'],
  task:'吃什么，吃多少', examples:['喝一杯牛奶','加一份青菜','吃一份豆腐','吃一个橘子'],
  record:'餐后记录', amount:'蛋白质', unit:'克', note:'这一餐感觉如何', hint:'喜欢这个搭配吗？', buy:'例如，纯牛奶 1 盒'
 },
 skin:{
  name:'护肤', context:'护理时间', choices:['早晨','晚间','外出前'],
  task:'护理步骤', examples:['涂常用的保湿乳','用常用的洁面乳洗脸','涂防晒霜'],
  record:'用后感受', feeling:'肤感', values:['舒适','偏干','偏油','不适'], note:'使用记录', hint:'用的产品和感受', buy:'例如，保湿乳 1 瓶'
 },
 hair:{
  name:'发型', context:'打理方式', choices:['试梳','修剪','留长'],
  task:'想试的造型或细节', examples:['试一次自然三七分','修短耳边的碎发','拍一张正面照，记录刘海长度'],
  record:'打理记录', feeling:'自己打理', values:['很顺手','还可以','有点难'], note:'给理发师的话', hint:'比如，顶部保留长度，两侧修干净', buy:'例如，发夹 2 枚'
 },
 move:{
  name:'运动健身', context:'地点', choices:['在家','户外','健身房'],
  task:'动作和时长或次数', examples:['晚饭后轻松走 5 分钟','去公园散步 10 分钟','在跑步机上慢走 5 分钟'],
  record:'训练感受', feeling:'体感', values:['轻松','刚好','有点累'], note:'实际完成', hint:'比如，走了 8 分钟', buy:'例如，运动袜 1 双'
 }
};
const ids=Object.keys(kinds);
const entryDateFmt = new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',weekday:'short'});
const labelDate = iso => entryDateFmt.format(new Date(iso+'T12:00:00')).replace('周','  周');
let today=db.today(),date=today,day={},active='',initial=null,context='',feeling='',locked=false;
let toastTimer,midnightTimer,suggested='';
const dialog=$('sheet'),body=$('sheetBody');
const on=(id,fn)=>$(id).addEventListener('click',fn);
function node(tag,cls='',text=''){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 n.textContent=text;
 return n;
}
function svg(name){
 const ns='http://www.w3.org/2000/svg';
 const s=document.createElementNS(ns,'svg'),u=document.createElementNS(ns,'use');
 s.setAttribute('aria-hidden','true');u.setAttribute('href','#'+name);s.append(u);return s;
}
function button(label,action,cls=''){
 const b=node('button',cls,label);b.type='button';b.addEventListener('click',action);return b;
}
function showText(id,text){
 const el=$(id);el.hidden=!text;el.textContent=text||'';
}
function message(text){
 clearTimeout(toastTimer);
 showText('toast',text);
 toastTimer=setTimeout(()=>{$('toast').hidden=true},2200);
}
function showSheet(title,content){
 glow.dismiss();
 clearTimeout(toastTimer);$('toast').hidden=true;
 $('sheetTitle').textContent=title;body.replaceChildren(...content);
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function closeSheet(){if(dialog.open)dialog.close()}
on('dismiss',closeSheet);
dialog.addEventListener('click',event=>{
 if(event.target===dialog&&event.clientY<dialog.getBoundingClientRect().top)closeSheet();
});
function confirmChange(title,detail,yes,fn,no='取消'){
 const yesBtn=button(yes,()=>{closeSheet();fn()},'gold');
 const cancel=button(no,closeSheet,'minor');
 showSheet(title,[node('p','',detail),yesBtn,cancel]);
}
function handleError(error){
 if(error.code==='CONFLICT'){
  confirmChange('记录有变化','另一个页面改过这条记录。重新载入会放弃本页还没保存的修改。','重新载入',()=>{
   db.resetPending(date);
   if(active)edit(active,false,!guidePlan);else home();
  },'继续查看');
 }else if(error.code==='ACTIONS_FULL'||error.code==='BUYS_FULL'){
  closeSheet();
  const text=error.code==='ACTIONS_FULL'?'这天已有三件事，清空行动后仍可保存记录。':'这天的购物清单已满，去掉新物品后仍可保存记录。';
  if(active)showText('editStatus',text);
  else message(text);
 }else{
  closeSheet();
  message(error.code==='UNREADABLE_DAY'?'这天的记录无法读取，原记录已保留。':'这次没有保存，请检查填写内容。');
 }
}
function counts(data){
 const rows=Object.values(data);
 return {tasks:rows.filter(r=>r.action).length,done:rows.filter(r=>r.done).length,
         buys:rows.filter(r=>r.buy).length,bought:rows.filter(r=>r.bought).length};
}
function storageState(){
 const temporary=!db.persistent();
 $('storageInfo').textContent=temporary?'仅本页有效 · 查看说明':'仅存于此浏览器';
 showText('warning',temporary?'浏览器存储受限，本次修改可能在关闭后消失。':'');
}
function load(){
 try{day=db.get(date);locked=false}
 catch{day={};locked=true}
 storageState();
}
function dateName(iso){
 if(iso===today)return '今天';
 if(iso===db.shift(today,-1))return '昨天';
 if(iso===db.shift(today,1))return '明天';
 return labelDate(iso).split(' ')[0];
}
function dayTitle(){
 return date===today?'今日计划':date===db.shift(today,1)?'明日计划':date===db.shift(today,-1)?'昨日计划':'当日计划';
}
function statusText(r){
 if(!r)return '';
 if(r.action)return [r.fields.context,r.action].filter(Boolean).join(' · ');
 const {feeling,note,protein}=r.fields;
 return feeling||note||(protein?'蛋白质 '+protein+' 克':'')||(r.buy?'购物 · '+r.buy:'已记录');
}
function check(id,field,label){
 const basic=field==='care22';
 const yes=field==='bought'?'买到':'完成';
 const pressed=basic?day[id]?.fields.care22==='1':day[id][field];
 const future=field!=='bought'&&date>today&&goal?.read();
 const b=button('',()=>{
  const r=day[id];
  try{
   if(field!=='bought'&&date>db.today()&&goal?.read())return;
   const next={...r};
   if(basic){
    next.fields={...r?.fields};
    if(pressed)delete next.fields.care22;
    else next.fields.care22='1';
   }else next[field]=!pressed;
   const previous=goal?.read();
   day=db.put(date,id,next,r??null);
   renderHome();
   const gain=gainText(previous,goal?.read());
   if(gain)message(gain.endsWith('分')?'计划 '+gain:'计划进度 '+gain);
   if(field==='bought')shopping();
   const focusTarget=document.querySelector('button[data-check="'+field+'-'+id+'"]');
   if(focusTarget)focusTarget.focus({preventScroll:true});
  }catch(err){handleError(err)}
 },'check');
 b.dataset.check=field+'-'+id;
 b.setAttribute('aria-label',yes+'「'+label+'」');
 b.setAttribute('aria-pressed',String(pressed));
 b.disabled=!!future;
 b.append(svg('tick'));
 return b;
}
function renderHome(){
 const c=counts(day);
 const amt=guideCount(day);
 $('daytitle').textContent=dayTitle();
 $('date').textContent=labelDate(date);
 $('datepick').setAttribute('aria-label',date+'，切换日期');
 const g=goal?.read();
 $('home').classList.toggle('has-path',!!g&&!locked);
 if(g&&!locked)drawGoal($('progress'),g);
 else $('progress').textContent=locked?'无法读取这天的记录，已保留原数据':
  [amt?'行动值 +'+plans.value(amt):'',c.tasks?'自定计划 '+c.done+' / '+c.tasks:''].filter(Boolean).join('　·　')||'三餐和运动已排好，做完打勾';
 $('chapters').replaceChildren();
 ids.forEach(id=>{
  const r=day[id],name=kinds[id].name,el=node('div','chapter'+(r?.done?' done':''));
  const basic=care[id]&&!r?.action&&((g&&!locked&&(date>today||goal.includes(date)))||r?.fields.care22==='1');
  if(basic)el.classList.toggle('done',r?.fields.care22==='1');
  el.dataset.id=id;
  const open=button('',()=>edit(id),'chapter-main');
  const visual=node('span','thumb');
  visual.setAttribute('aria-hidden','true');
  visual.append(node('span','still'));
  const copy=node('span','chapter-copy');
  copy.append(node('span','chapter-name',name));
  if(plans.known(id)){
   const n=groupDone(day,id);
   const detail=id==='food'?'三餐':'居家训练';
   const line=n===3?detail+'已完成':n?detail+'  '+n+' / 3':id==='food'?'查看三餐份量':'查看居家安排';
   el.classList.toggle('full',n===3);
   copy.append(node('span','chapter-summary',r?.action&&!n?statusText(r):line));
  }else if(basic)copy.append(node('span','chapter-summary',care[id]));
  else if(r)copy.append(node('span','chapter-summary',statusText(r)));
  else if(c.tasks>=3)copy.append(node('span','chapter-summary',c.buys>=3?'可记感受':'可记感受或采购'));
  open.append(visual,copy);open.disabled=locked;
  el.append(open);
  if(r?.action)el.append(check(id,'done',r.action));
  else if(basic)el.append(check(id,'care22',care[id]));
  else open.append(svg('next'));
  $('chapters').append(el);
 });
 showText('count',c.buys?c.bought+'/'+c.buys:'');
 $('shopping').disabled=locked;
 storageState();
}
function home(focus=false){
 glow.cancel();guidePlan=null;
 if(active&&history.state?.dailyForm===active)history.back();
 else if(!location.hash)history.replaceState(navigation(),'',location.pathname+location.search);
 closeSheet();active='';initial=null;
 $('entry').hidden=true;$('home').hidden=false;
 load();renderHome();
 document.title='四项日常 · AYDEW';
 window.scrollTo(0,0);
 if(focus)$('daytitle').focus({preventScroll:true});
}
function chooseDate(iso){
 if(!iso||iso<'1900-01-01'||iso>'2099-12-31')return;
 date=iso;
 home(true);
}
function options(group,label,choices,value,set){
 const row=node('div','options');
 group.setAttribute('aria-label',label);
 for(const opt of choices){
  const b=button(opt,()=>{
   const next=b.getAttribute('aria-pressed')==='true'?'':opt;
   for(const child of row.children)child.setAttribute('aria-pressed',String(child===b&&!!next));
   set(next);updateForm();
  });
  b.setAttribute('aria-pressed',String(opt===value));row.append(b);
 }
 group.append(row);
}
function fields(kind,r){
 const area=$('recordFields');
 area.replaceChildren();
 if(kind.amount){
  const label=node('label','',kind.amount+'（选填）');label.htmlFor='protein';
  const line=node('div','line'),input=node('input');input.inputMode='decimal';
  input.id='protein';input.value=r?.fields.protein||'';input.placeholder='知道再填';input.maxLength=7;
  input.setAttribute('aria-label','这一餐的蛋白质，克');
  line.append(input,node('span','unit',kind.unit));area.append(label,line);
 }else{
  const group=node('fieldset');
  group.append(node('legend','',kind.feeling));
  options(group,kind.feeling,kind.values,feeling,v=>feeling=v);area.append(group);
 }
 const label=node('label','',kind.note);label.htmlFor='note';
 const note=node('textarea');note.id='note';note.rows=1;note.maxLength=240;
 note.placeholder=kind.hint;note.value=r?.fields.note||'';
 area.append(label,note);
}
function example(){
 const kind=kinds[active];
 return kind.examples[Math.max(0,kind.choices.indexOf(context))];
}
function resize(input){
 if(!input||input.offsetWidth===0)return;
 input.style.height='auto';
 input.style.height=Math.min(input.scrollHeight,164)+'px';
}
function read(){
 const action=$('action').value.trim(),buy=$('buy').value.trim();
 const fields={context,feeling,note:$('note').value.trim(),protein:$('protein')?.value.trim()||''};
 if(!action&&care[active]&&initial?.fields.care22==='1')fields.care22='1';
 if(initial?.fields?.[plans.planKey])fields[plans.planKey]=initial.fields[plans.planKey];
 for(const key of Object.keys(fields))if(!fields[key])delete fields[key];
 return {action,buy,fields,done:!!initial?.done&&action===initial.action&&context===(initial.fields.context||''),
  bought:!!initial?.bought&&buy===initial.buy};
}
function changed(){
 if(!active||guidePlan)return false;
 const cur=read(),prev=initial||{action:'',buy:'',fields:{}};
 return cur.action!==prev.action||cur.buy!==prev.buy||['context','feeling','note','protein'].some(k=>cur.fields[k]!==prev.fields[k]);
}
function updateForm(){
 if(!active||guidePlan)return;
 const cur=read(),hasNote=!!(cur.fields.feeling||cur.fields.note||cur.fields.protein);
 $('example').hidden=!!cur.action||$('action').disabled;
 $('action').placeholder=$('action').disabled?'已排满，可单独记一笔':'例如，'+example();
 $('erase').hidden=!cur.action;
 $('purchases').classList.toggle('filled',!!cur.buy);
 $('record').classList.toggle('filled',hasNote);
 $('save').textContent=initial?'保存修改':cur.action||(!cur.buy&&!hasNote&&!$('action').disabled)?
  (date===today?'加入今天':'加入计划'):cur.buy&&!hasNote?'加入购物清单':'保存记录';
 $('save').disabled=!(cur.action||cur.buy||hasNote);
 resize($('action'));resize($('note'));
}
function navigation(id='',manual=false){
 return {dailyForm:id,localDay:date,follow:date===today,manual};
}
function restoreDay(){
 const state=history.state;
 if(!state?.localDay)return;
 const iso=state.follow?today:state.localDay;
 if(typeof iso!=='string'||iso<'1900-01-01'||iso>'2099-12-31')return;
 try{if(db.shift(iso,0)===iso)date=iso}catch{}
}
function edit(id,fromHistory=false,manual=false){
 glow.cancel();
 closeSheet();load();
 if(locked){home(true);return message('这天的记录无法读取，已保留原数据。')}
 if(!active&&!fromHistory)history.pushState(navigation(id,manual),'','#'+id);
 else history.replaceState(navigation(id,manual),'','#'+id);
 suggested='';
 active=id;initial=day[id]||null;
 const kind=kinds[id],c=counts(day);
 document.title=kind.name+' · AYDEW';
 $('home').hidden=true;$('entry').hidden=false;
 $('entry').dataset.kind=id;
 $('category').textContent=kind.name;
 $('entryDate').textContent=labelDate(date);
 const guided=plans.known(id)&&!manual;
 $('entry').classList.toggle('guided',guided);
 $('editor').hidden=guided;$('guide').hidden=!guided;
 guidePlan=null;
 if(guided){
  startPlan();
  window.scrollTo(0,0);$('category').focus({preventScroll:true});
  return;
 }
 $('context').replaceChildren();
 context=initial?.fields.context||'';feeling=initial?.fields.feeling||'';
 options($('context'),kind.context,kind.choices,context,v=>{
  context=v;
  if(v&&suggested&&$('action').value===suggested)$('action').value=suggested=example();
 });
 $('question').textContent=kind.task;
 $('action').value=initial?.action||'';
 $('buy').value=initial?.buy||'';$('buy').placeholder=kind.buy;
 $('noteTitle').textContent=kind.record;
 fields(kind,initial);
 const full=c.tasks>=3&&!initial?.action,buyFull=c.buys>=3&&!initial?.buy;
 $('action').disabled=full;$('buy').disabled=buyFull;
 showText('actionLimit',full?'这天的三件事已排满，仍可补充记录。':'');
 showText('buyLimit',buyFull?'购物清单已有三项。':'');
 $('record').open=full||!!(initial?.fields.note||initial?.fields.feeling||initial?.fields.protein);
 $('purchases').open=!!initial?.buy&&!initial.action;
 $('remove').hidden=!initial||!hasCustomData(initial);
 showText('editStatus','');
 updateForm();
 window.scrollTo(0,0);$('category').focus({preventScroll:true});
}
$('editor').addEventListener('input',e=>{
 if(e.target===$('action'))suggested='';
 showText('editStatus','');updateForm();
});
$('action').addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.isComposing&&!event.shiftKey){event.preventDefault();event.target.blur()}
});
on('example',()=>{
 if(!$('action').value.trim()){
  if(!context)$('context').querySelector('button').click();
  $('action').value=suggested=example();updateForm();
 }
});
on('erase',()=>{$('action').value='';updateForm();$('action').focus()});
function back(){
 if(changed())confirmChange('放弃修改？','还没有保存这次填写的内容。','放弃修改',()=>home(true),'继续填写');
 else home(true);
}
on('back',back);
window.addEventListener('popstate',()=>{
 const target=plans.accept(location.hash.slice(1));
 if(active&&!$('finale').hidden){
  history.pushState(navigation(active), '', '#'+active);glow.cancel();return;
 }
 if(active&&dialog.open){
  history.pushState(navigation(active,!guidePlan),'','#'+active);closeSheet();return;
 }
 if(active&&changed()){
  history.pushState(navigation(active,true),'','#'+active);back();return;
 }
 restoreDay();
 if(ids.includes(target))edit(target,true,history.state?.manual===true);
 else if(active)home(true);
 else{load();renderHome()}
});
for(const id of ['purchases','record'])$(id).addEventListener('toggle',()=>{
 if(!active||guidePlan||!$(id).open)return;
 resize($('note'));
 const rect=$(id).getBoundingClientRect();
 if(rect.bottom>innerHeight)$(id).scrollIntoView({block:'nearest'});
});
$('editor').addEventListener('submit',event=>{
 event.preventDefault();
 if(!active||guidePlan||$('save').disabled)return;
 const record=read(),g=record.fields.protein;
 if(g&&!/^\d{1,4}([.]\d{1,2})?$/.test(g)){
  $('record').open=true;$('protein').focus();
  return showText('editStatus','蛋白质请填写克数，例如 12.5。不确定可以留空。');
 }
 try{
  day=db.put(date,active,record,initial);
  const added=!initial,wasDone=initial?.done&&!record.done;
  home(true);
  message(!db.persistent()?'这次修改仅本页可见':wasDone?'行动有变化，请重新勾选':added?'已加入'+dateName(date):'已保存');
 }catch(err){handleError(err)}
});
on('remove',()=>{
 if(!initial)return;
 const keepKey=care[active]?'care22':plans.planKey,keep=initial.fields[keepKey];
 confirmChange('删除这条记录？',labelDate(date)+'的'+kinds[active].name+'自定计划、感受和采购会一起删除。'+(keep?'推荐清单和打卡会保留。':''),'删除',()=>{
  try{db.put(date,active,keep?{fields:{[keepKey]:keep}}:null,initial);home(true);message('已删除')}catch(err){handleError(err)}
 });
});


function hasCustomData(record){
 return !!(record&&(record.action||record.buy||Object.keys(record.fields).some(k=>k!==plans.planKey&&k!=='care22')));
}
function startPlan(){
 const broken=initial?.fields[plans.planKey]&&!plans.parse(active,initial);
 if(broken){
  home(true);message('清单暂时无法读取，原记录已保留。');return;
 }
 guidePlan=plans.build(date,active,initial);
 $('planStatus').textContent='';
 $('category').textContent=active==='food'?(date===today?'今日三餐':'三餐计划'):(date===today?'今日运动':'居家运动');
 drawPlan();
}
function drawPlan(){
 const food=active==='food';
 $('planList').replaceChildren();
 plans.rows(guidePlan).forEach((item,index)=>{
  const row=button('',()=>toggleStep(index,row),'step');
  row.dataset.step=String(index);row.disabled=date>today;
  row.setAttribute('aria-pressed',String(guidePlan.checks[index]));
  row.setAttribute('aria-label',item.title+'，'+item.lines.join('，'));
  const copy=node('span','step-text'),title=node('span','step-title');
  title.append(node('span','ink',item.title));
  if(!food)title.append(node('span','ink step-amount',item.lines[0]));
  copy.append(title);
  for(const s of item.lines.slice(food?0:1))copy.append(node('span','ingredients ink',s));
  const seal=node('span','seal');seal.append(svg('tick'));
  row.append(copy,seal,node('span','gain','+0.05'));
  $('planList').append(row);
 });
 drawProgress();
}
function drawProgress(g=goal?.read()){
 const n=plans.count(guidePlan),food=active==='food',ended=n===3;
 const activity={walk:'室内步行',strength:'居家力量',light:'轻松活动'};
 const summary=food?'全天蛋白质约 '+plans.metrics(guidePlan)+' 克':activity[guidePlan.mode];
 $('guideMeta').textContent=summary+'　·　'+(ended?'全部完成':'已完成 '+n+' / 3');
 $('planHint').textContent=date>today?'预览计划，当天可打卡':n?
  (date===today?'今日':dateName(date))+'行动值 +'+plans.value(guideCount(day))+'　·　再点可撤销':
  food?'点一行打勾　·　米饭每碗约 250 克熟重':'点一行打勾　·　疼痛或不适时请停止';
 $('guide').classList.toggle('has-path',!!g);
 let path=$('guidePath');
 if(g){
  if(!path){path=node('div');path.id='guidePath';$('guideMeta').after(path)}
  drawGoal(path,g);
  if(date<=today&&n)$('planHint').textContent=goal.includes(date)?'再点可撤销 · 四项各占 25%':'目标设定前的记录不计进度';
 }else path?.remove();
 $('whyText').textContent=food?'份量说明':'动作说明';
 $('swapText').textContent=ended?'回看动效':food?'换一餐':'轻松一点';
 $('swap').hidden=!ended&&!food&&plans.pack(plans.lighten(guidePlan))===plans.pack(guidePlan);
 $('swap').setAttribute('aria-haspopup',ended?'false':'dialog');
}
function storePlan(next){
 if(!guidePlan||next.kind!==active||locked)return false;
 const fields={...initial?.fields};
 const idle=!plans.count(next)&&!next.replaced;
 const source=idle&&plans.build(date,active,null);
 if(idle&&source.mode===next.mode&&next.ids.join(',')===source.ids.join(',')){
  delete fields[plans.planKey];
 }else fields[plans.planKey]=plans.pack(next);
 try{
  day=db.put(date,active,{...initial,fields},initial);
  initial=day[active]||null;guidePlan=next;storageState();
  return true;
 }catch(err){handleError(err);return false}
}
function toggleStep(i,row){
 if(!guidePlan||date>today||!$('finale').hidden)return;
 if(db.today()!==today){checkDate();return}
 const checked=!guidePlan.checks[i];
 const pick={...guidePlan,checks:guidePlan.checks.slice()};
 pick.checks[i]=checked;
 const before=goal?.read();
 if(!storePlan(pick))return;
 const after=goal?.read();
 row.querySelector('.gain').textContent=after?gainText(before,after):'+0.05';
 row.setAttribute('aria-pressed',String(checked));
 drawProgress(after);
 const total=guideCount(day),n=plans.count(pick);
 $('planStatus').textContent=plans.rows(pick)[i].title+(checked?'完成':'已撤销')+'，本组 '+n+' 项，'+(after?'计划完成 '+pct(after.progress):'行动值 '+plans.value(total));
 if(n>=2)glow.prepare();
 glow.mark(row,checked,n===3,active,total,date===today?'今日':dateName(date));
}
function explain(section,note){
 const p=node('p','explain');
 p.append(node('b','',section),document.createTextNode(note));return p;
}
function choice(title,notes,fn){
 const el=button('',fn,'guideChoice'),copy=node('span','option-text');
 copy.append(node('strong','',title));
 for(const note of notes)copy.append(node('span','',note));
 el.append(copy,svg('next'));return el;
}
function moreFood(i){
 const selected=plans.rows(guidePlan)[i],items=[];
 const pool=plans.alternatives(date,guidePlan,i);
 items.push(node('p','quiet-note','只替换'+selected.title+'，其他餐和打卡不变。'));
 let offset=0;
 const show=()=>{
  const options=pool.slice(offset,offset+3);
  const list=options.map(r=>choice(r.lines[0],[r.lines[1]+'　·　约 '+r.protein+' 克蛋白质'],()=>{
   if(!storePlan(plans.replace(guidePlan,i,r.id)))return;
   closeSheet();drawPlan();message('已替换'+selected.title);
  }));
  const controls=node('div','mini-actions');
  controls.append(button('重新选餐',swapPlan,'minor'));
  if(pool.length>3)controls.append(button('再看几种',()=>{offset=offset+3>=pool.length?0:offset+3;show()},'minor'));
  showSheet('换一份'+selected.title,[...items,...list,controls]);
 };
 show();
}
function swapPlan(){
 if(!guidePlan)return;
 const n=plans.count(guidePlan);
 if(n===3){
  glow.replay(active,guideCount(day),date===today?'今日':dateName(date));return;
 }
 if(active==='food'){
  const rows=plans.rows(guidePlan).flatMap((m,i)=>guidePlan.checks[i]?[]:[choice(m.title,m.lines,()=>moreFood(i))]);
  showSheet('想换哪一餐？',rows);
 }else{
  const easier=plans.lighten(guidePlan);
  const items=plans.rows(easier).map((m,i)=>explain(m.title+(easier.checks[i]?' · 已完成':''),m.lines.join('，')));
  items.push(button('换成这组',()=>{
   if(!storePlan(easier))return;
   closeSheet();drawPlan();message('已调轻，完成的动作已保留');
  },'gold'));
  showSheet('轻松一点',items);
 }
}
function sourceLink(title,url){
 const anchor=node('a','',title);
 anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer';return anchor;
}
function showGuideInfo(){
 if(!guidePlan)return;
 const food=active==='food',settings=plans.profile(guidePlan.code),parts=[];
 const reason=settings.push?'按居家力量训练、保留肌肉的方向搭配。':'';
 const refs=node('p','quiet-note');
 if(food){
  parts.push(explain('饭和肉怎么看','1 碗饭按约 250 克熟饭估算。肉、鱼按熟的可食部分称，约一掌。蔬菜 2 拳约 200 克，燕麦按干重。'),
   explain('为什么这样配',reason+'以每天约 '+settings.goal+' 克蛋白质为参考，分到三餐。份量是起点，饿了可以加主食或加餐。蛋白质为估算，包装食品看标签。'));
  for(const m of plans.rows(guidePlan))parts.push(explain(m.title+' · 约 '+m.protein+' 克蛋白质',m.detail));
  parts.push(node('p','quiet-note','有过敏或医嘱限食时请先核对食材，特殊饮食按医嘱。'));
  refs.append(sourceLink('膳食搭配','https://dg.cnsoc.org/article/04/J4-AsD_DR3OLQMnHG0-jZA.html'),'　',sourceLink('食物蛋白质参考','https://www.healthlinkbc.ca/healthlinkbc-files/protein-and-your-health'));
 }else{
  for(const m of plans.rows(guidePlan))parts.push(explain(m.title+' · '+m.lines[0],m.detail));
  parts.push(explain('今天按能力来',(settings.push?'保留俯卧撑，加入腿部和核心练习。':'')+'每周穿插力量和步行。中途累了就休息，结束后慢走放松。不适或疼痛立即停止，昨天漏掉的不用补。'));
  refs.append(sourceLink('居家动作参考','https://www.nhs.uk/live-well/exercise/strength-exercises/'),'　',sourceLink('活动量参考','https://www.cdc.gov/physical-activity-basics/adding-adults/what-counts.html'));
 }
 if(goal?.read())parts.push(explain('七日计划怎么算','饮食、运动、护肤、发型各占 25%。每天分别计 3、3、1、1 项，自定打卡可抵同类一项。每类累计七天份，漏打可顺延。设定前的打卡不计入，撤销会重算。计划分按完成比例折算，实拍分只在复拍后更新。'));
 else parts.push(explain('行动值怎么算','每一餐或一个动作计 0.05 分，撤销会扣回。饮食与运动合计最多 0.30 分。分数只记录打卡，不能用来判断体脂或力量变化。'));
 if(food)parts.push(node('p','quiet-note','餐单由 AI 预先编排，手机结合份量偏好和近 14 天的换餐选择，在本地搭配。没有实时读取健康数据。'));
 parts.push(refs);
 if(hasCustomData(initial)||goal?.read())parts.push(button(hasCustomData(initial)?'查看原有记录':'自定计划',()=>edit(active,false,true),'minor'));
 showSheet(food?'份量说明':'动作说明',parts);
}
on('swap',swapPlan);
on('why',showGuideInfo);

function openBuy(id){
 edit(id,false,true);
 if(active===id){
  $('purchases').open=true;
  if(!initial?.fields.note)$('record').open=false;
  $('buy').focus();
 }
}
function choosePurchase(){
 return ids.filter(id=>!day[id]?.buy).map(id=>{
  const b=button('',()=>openBuy(id),'listrow date-row');
  b.append(node('span','',kinds[id].name),svg('plus'));
  return b;
 });
}
function shopping(){
 const rows=ids.filter(id=>day[id]?.buy);
 const items=[];
 if(!rows.length){
  items.push(node('p','',date===today?'今天不用买。':'这天没有采购安排。'));
  items.push(node('p','','在下方选一项，填入需要的物品和数量。'));
  items.push(...choosePurchase());
 }
 for(const id of rows){
  const r=day[id],el=node('div','listrow'+(r.bought?' checked':''));
  const e=button('',()=>openBuy(id));
  e.append(node('small','',kinds[id].name),node('span','',r.buy));
  el.append(e,check(id,'bought',r.buy));items.push(el);
 }
 if(rows.length){
  const c=counts(day);
  items.unshift(node('p','',labelDate(date)+'　已买 '+c.bought+' / '+c.buys));
  if(rows.length<3)items.push(button('添加物品',()=>{
   showSheet('选择分类',[...choosePurchase(),button('返回清单',shopping,'minor')]);
  },'minor'));
  else items.push(button('返回计划',closeSheet,'minor'));
 }
 showSheet('购物清单',items);
}
on('shopping',shopping);
function week(start,asReview){
 const items=[];
 let recorded=0,done=0,tasks=0;
 for(let i=0;i<7;i++){
  const iso=db.shift(start,i);
  const b=button('',()=>chooseDate(iso),'listrow date-row');
  const isToday=iso===today;
  const label=iso.slice(5,10).replace('-',' / ')+'    '+(isToday?'今天':'周'+'日一二三四五六'[new Date(iso+'T12:00:00').getDay()]);
  b.setAttribute('aria-current',String(date===iso));
  const l=node('span','',label);
  let text='',quiet=false;
  try{
   const data=db.get(iso),c=counts(data),entries=Object.keys(data).length;
   const basic=['skin','hair'].filter(id=>!data[id]?.action&&data[id]?.fields.care22==='1').length;
   const num=guideCount(data)+basic;
   const slots=6+((basic||goal?.includes(iso))?['skin','hair'].filter(id=>!data[id]?.action).length:0);
   if(entries)recorded++;
   tasks+=c.tasks+(num?slots:0);done+=c.done+num;
   quiet=entries===0;
   text=num?'打卡 '+num+' / '+slots+(c.tasks?' · 自定 '+c.done+'/'+c.tasks:''):c.tasks?'完成 '+c.done+' / '+c.tasks:entries?'有记录':iso>today?'未安排':'无记录';
  }catch{text='无法读取';b.disabled=true}
  b.append(l,node('span',quiet?'quiet':'',text),svg('next'));items.push(b);
 }
 if(asReview){
  const recap=recorded?'最近七天有 '+recorded+' 天留下记录'+(tasks?'，完成了 '+done+' / '+tasks+' 件事。':'。'):'最近七天还没有记录。';
  items.unshift(node('p','',recap));
 }
 return items;
}
function calendar(pivot=date){
 const panel=node('div','jump');
 const field=node('input');field.type='date';field.value=pivot;
 field.min='1900-01-01';field.max='2099-12-31';field.setAttribute('aria-label','指定日期');
 field.addEventListener('change',()=>{if(field.validity.valid)chooseDate(field.value)});
 const prev=button('',()=>calendar(db.shift(pivot,-7)));
 const next=button('',()=>calendar(db.shift(pivot,7)));
 prev.setAttribute('aria-label','上一周');next.setAttribute('aria-label','下一周');
 prev.disabled=db.shift(pivot,-7)<field.min;next.disabled=db.shift(pivot,7)>field.max;
 prev.append(svg('prev'));next.append(svg('next'));panel.append(prev,field,next);
 const start=db.shift(pivot,-((new Date(pivot+'T12:00:00').getDay()+6)%7));
 showSheet('选择日期',[panel,...week(start,false),button('回到今天',()=>chooseDate(today),'minor')]);
}
on('datepick',()=>calendar());
on('review',()=>showSheet('七日回顾',week(db.shift(today,-6),true)));
on('storageInfo',()=>{
 const items=[node('p','',db.persistent()?
  '计划和记录保存在当前浏览器，没有上传到服务器。换浏览器或设备不会同步，清除网站数据后记录会丢失。':
  '当前浏览器限制存储，修改可能只在本页有效。关闭页面前请自行留存。')];
 if(goal?.read()){
  items.push(button('移除计划目标',()=>{
   confirmChange('移除本机目标？','清除这台设备上的实拍分、目标分和计划进度，保留打卡记录。','移除目标',()=>{
    if(goal.clear()){home(true);message('已移除计划目标')}else message('目标未清除，请检查存储设置');
   });
  },'remove'));
 }
 if(Object.keys(day).length){
  const target=date,prior=day;
  items.push(button('清除'+dateName(target)+'的记录',()=>{
   confirmChange('清除当日记录？',labelDate(target)+'的四项记录和购物清单都会删除。其他日期会保留。','确认清除',()=>{
    try{db.clear(target,prior);home(true);message(db.pending(target)?'仅清除了本页记录':'已清除当日记录')}catch(err){handleError(err)}
   });
  },'remove'));
 }
 showSheet('记录保存在哪里？',items);
});
function refreshGoal(){
 if(guidePlan)drawProgress();
 else if(!active)renderHome();
}
window.addEventListener('storage',event=>{
 if(event.key===goal?.key||event.key===null){
  glow.cancel();
  if(!active)load();
  refreshGoal();
 }
});
db.onChange(iso=>{
 if(iso!==date){if(goal?.includes(iso))refreshGoal();return}
 if(db.pending(iso)){message('本页有未存入浏览器的记录，暂未同步。');return}
 if(guidePlan){
  glow.cancel();closeSheet();load();
  if(locked){home(true);return}
  initial=day[active]||null;startPlan();message('这天的打卡已同步');return;
 }
 if(active)return showText('editStatus','其他页面刚改过这天的记录，保存时会核对。');
 if(dialog.open)closeSheet();
 load();renderHome();
});
function checkDate(){
 const now=db.today();
 if(now!==today){
  const wasToday=date===today;today=now;
  if(guidePlan){
   glow.cancel();closeSheet();if(wasToday)date=today;
   edit(active,true);
   if(wasToday&&guidePlan)message('已切换到今天');
  }else if(wasToday&&!active&&!dialog.open)date=today;
  if(!active){load();renderHome()}
  else updateForm();
 }
 clearTimeout(midnightTimer);
 const next=new Date();next.setHours(24,0,0,80);
 midnightTimer=setTimeout(checkDate,+next-Date.now());
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){
  checkDate();
  if(!active&&!dialog.open){load();renderHome()}
  else if(guidePlan&&!dialog.open){
   load();
   if(locked)home(true);
   else if(JSON.stringify(day[active]||null)!==JSON.stringify(initial)){
    initial=day[active]||null;startPlan();
   }
  }
 }
});
window.addEventListener('resize',()=>{if(active&&!guidePlan){resize($('action'));resize($('note'))}});
// Strip the optional preset from the fragment immediately. No body measurements.
const start=plans.accept(location.hash.slice(1));
restoreDay();
home();checkDate();
if(ids.includes(start)){
 if(history.state?.dailyForm===start)edit(start,true,history.state?.manual===true);
 else{
  history.replaceState(navigation(),'',location.pathname+location.search);
  edit(start);
 }
}
})();
