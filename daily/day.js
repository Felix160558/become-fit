/* Four independent daily forms. Everything entered here stays in this browser. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const db = window.Daybook;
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
   if(active)edit(active);else home();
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
 const yes=field==='done'?'完成':'买到';
 const b=button('',()=>{
  const r=day[id];
  try{
   day=db.put(date,id,{...r,[field]:!r[field]},r);
   renderHome();
   if(field==='bought')shopping();
   const next=document.querySelector('button[data-check="'+field+'-'+id+'"]');
   if(next)next.focus({preventScroll:true});
  }catch(err){handleError(err)}
 },'check');
 b.dataset.check=field+'-'+id;
 b.setAttribute('aria-label',yes+'「'+label+'」');
 b.setAttribute('aria-pressed',String(day[id][field]));
 b.append(svg('tick'));
 return b;
}
function renderHome(){
 const c=counts(day);
 $('daytitle').textContent=dayTitle();
 $('date').textContent=labelDate(date);
 $('datepick').setAttribute('aria-label',date+'，切换日期');
 $('progress').textContent=locked?'无法读取这天的记录，已保留原数据':c.tasks?
  '已完成 '+c.done+' / '+c.tasks: Object.keys(day).length?'已记录 '+Object.keys(day).length+' 项':'选一项开始，每天最多三件事';
 $('chapters').replaceChildren();
 ids.forEach(id=>{
  const r=day[id],name=kinds[id].name,el=node('div','chapter'+(r?.done?' done':''));
  el.dataset.id=id;
  const open=button('',()=>edit(id),'chapter-main');
  const visual=node('span','thumb'),img=node('img');
  img.src='art/'+id+'.webp';img.alt='';img.decoding='async';visual.append(img);
  const copy=node('span','chapter-copy');
  copy.append(node('span','chapter-name',name));
  if(r)copy.append(node('span','chapter-summary',statusText(r)));
  else if(c.tasks>=3)copy.append(node('span','chapter-summary',c.buys>=3?'可记感受':'可记感受或采购'));
  open.append(visual,copy);open.disabled=locked;
  el.append(open);
  if(r?.action)el.append(check(id,'done',r.action));
  else open.append(svg('next'));
  $('chapters').append(el);
 });
 showText('count',c.buys?c.bought+'/'+c.buys:'');
 $('shopping').disabled=locked;
 storageState();
}
function home(focus=false){
 if(active&&history.state?.dailyForm===active)history.back();
 closeSheet();active='';initial=null;
 $('entry').hidden=true;$('home').hidden=false;
 load();renderHome();
 document.title='四项日常 · Become Fit';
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
 for(const key of Object.keys(fields))if(!fields[key])delete fields[key];
 return {action,buy,fields,done:!!initial?.done&&action===initial.action&&context===(initial.fields.context||''),
  bought:!!initial?.bought&&buy===initial.buy};
}
function changed(){
 if(!active)return false;
 const cur=read(),prev=initial||{action:'',buy:'',fields:{}};
 return cur.action!==prev.action||cur.buy!==prev.buy||['context','feeling','note','protein'].some(k=>cur.fields[k]!==prev.fields[k]);
}
function updateForm(){
 if(!active)return;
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
function edit(id,fromHistory=false){
 closeSheet();load();
 if(locked)return message('这天的记录无法读取，已保留原数据。');
 if(!active&&!fromHistory)history.pushState({dailyForm:id},'','#'+id);
 // A same-document deep link may create a hash entry with no state.
 if(fromHistory&&history.state?.dailyForm!==id)history.replaceState({dailyForm:id},'','#'+id);
 suggested='';
 active=id;initial=day[id]||null;
 const kind=kinds[id],c=counts(day);
 document.title=kind.name+' · Become Fit';
 $('home').hidden=true;$('entry').hidden=false;
 $('entry').dataset.kind=id;
 $('category').textContent=kind.name;
 $('entryDate').textContent=labelDate(date);
 $('art').src='art/'+id+'.webp';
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
 $('remove').hidden=!initial;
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
 const target=location.hash.slice(1);
 if(active&&dialog.open){
  history.pushState({dailyForm:active},'','#'+active);closeSheet();return;
 }
 if(active&&changed()){
  history.pushState({dailyForm:active},'','#'+active);back();return;
 }
 if(ids.includes(target))edit(target,true);
 else if(active)home(true);
});
for(const id of ['purchases','record'])$(id).addEventListener('toggle',()=>{
 if(!active||!$(id).open)return;
 resize($('note'));
 const rect=$(id).getBoundingClientRect();
 if(rect.bottom>innerHeight)$(id).scrollIntoView({block:'nearest'});
});
$('editor').addEventListener('submit',event=>{
 event.preventDefault();
 if(!active||$('save').disabled)return;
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
 confirmChange('删除这条记录？',labelDate(date)+'的'+kinds[active].name+'计划、感受和采购会一起删除。','删除',()=>{
  try{db.put(date,active,null,initial);home(true);message('已删除')}catch(err){handleError(err)}
 });
});


function openBuy(id){
 edit(id);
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
   if(entries)recorded++;
   tasks+=c.tasks;done+=c.done;
   quiet=entries===0;
   text=c.tasks?'完成 '+c.done+' / '+c.tasks:entries?'有记录':iso>today?'未安排':'无记录';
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
 if(Object.keys(day).length){
  const target=date,prior=day;
  items.push(button('清除'+dateName(target)+'的记录',()=>{
   confirmChange('清除当日记录？',labelDate(target)+'的四项记录和购物清单都会删除。其他日期会保留。','确认清除',()=>{
    try{db.clear(target,prior);home(true);message('已清除当日记录')}catch(err){handleError(err)}
   });
  },'remove'));
 }
 showSheet('记录保存在哪里？',items);
});
db.onChange(iso=>{
 if(iso!==date)return;
 if(active)return showText('editStatus','其他页面刚改过这天的记录，保存时会核对。');
 if(dialog.open)closeSheet();
 load();renderHome();
});
function checkDate(){
 const now=db.today();
 if(now!==today){
  const wasToday=date===today;today=now;
  if(wasToday&&!active&&!dialog.open)date=today;
  if(!active){load();renderHome()}
  else updateForm();
 }
 clearTimeout(midnightTimer);
 const next=new Date();next.setHours(24,0,0,80);
 midnightTimer=setTimeout(checkDate,+next-Date.now());
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){checkDate();if(!active&&!dialog.open){load();renderHome()}}
});
window.addEventListener('resize',()=>{if(active){resize($('action'));resize($('note'))}});
// Deep links contain category names only. No dates, notes or tasks in URLs.
const start=location.hash.slice(1);
home();checkDate();
if(ids.includes(start)){
 if(history.state?.dailyForm===start)edit(start,true);
 else{
  history.replaceState(null,'',location.pathname+location.search);
  edit(start);
 }
}
})();
