/* Shared questionnaire. Only explicit enum values from active branches enter a plan. */
(function(root){
'use strict';
const goals={food:'饮食',skin:'护肤',hair:'发型',move:'运动'};
const kinds={food:'从下一餐开始',skin:'找到舒服的日常',hair:'蓬松与线条',move:'找到自己的节奏'};
const q=(key,title,choices,impact,section=1,when=null,help='')=>({key,title,choices,impact,section,when,help});
const age=q('adult','你已满 18 岁吗？',{yes:'已满 18 岁',no:'还没有',unknown:'先不回答'},
 '饮食和运动共用这一次确认。信息不明时不提供成人安排。',0,null,'只确认一次，饮食和运动共用。');
const questions={
food:[
 q('aim','饮食上想改善什么？',{mix:'增肌减脂',balance:'搭配更均衡',regular:'吃得更规律'},'按你的餐次安排全天搭配，忙时也有备选。',0),
 age,
 q('limit','吃东西有哪些限制？',{allergy:'有食物过敏或饮食医嘱',some:'有些食物我不吃',plant:'只吃植物性食物',none:'都没有',unknown:'还不确定'},'过敏、医嘱或不确定时，暂停具体食谱。只按明确能接受的食材安排。',0),
 q('dish','哪些搭配都可以吃？',{tofu:'豆腐、青菜和米饭',egg:'鸡蛋、番茄和面条',chicken:'鸡肉、青菜和米饭',other:'这些都不合适'},'挑食时只使用选中的组合。都不合适就先不下发食谱。',0,['limit','some']),
 q('meals','一天通常吃几餐？',{two:'两餐',three:'三餐',varies:'其他或不固定'},'两餐、三餐分别排满全天。餐次不固定时每天给几种搭配任选。'),
 q('target','哪几顿最难安排？',{first:'起床后的第一餐',last:'第二餐',either:'差不多'},'两餐都会安排，为较难安排的那顿多备一种忙时做法。',1,['meals','two']),
 q('target3','哪些餐容易凑合？',{first:'早餐',mid:'午餐',last:'晚餐',either:'差不多'},'三餐都会安排，为这顿多备一种忙时做法。',1,['meals','three']),
 q('anchor','什么时刻比较好记？',{wake:'起床后',pause:'工作或上课的间隙',next:'下一次准备吃饭时'},'用生活事件代替固定闹钟。',1,['meals','varies']),
 q('source','平时主要怎么吃饭？',{order:'点外卖',canteen:'吃食堂',cook:'自己做'},'分别生成点单、窗口选菜或备餐动作。'),
 q('budget','每餐通常花多少？',{low:'20 元以内',mid:'超过 20 元，最多 40 元',open:'预算灵活'},'限制点单组合与加购。不猜当地价格。',2,['source','order']),
 q('menu','平时怎么点外卖？',{box:'常点固定套餐',pick:'喜欢自己选菜',fast:'搜到合适的就点'},'给套餐替换、选菜顺序或一条搜索短语。',2,['source','order']),
 q('window','食堂一般怎么选菜？',{box:'固定套餐',pick:'按份点菜',buffet:'自助称重'},'决定按套餐找替代，还是按食材分开挑选。',2,['source','canteen']),
 q('prep','做饭能留出多少时间？',{five:'5 分钟以内',quarter:'大约 15 分钟',long:'半小时左右'},'时间短时只组合现成熟食，不安排从生食开始的长步骤。',2,['source','cook']),
 q('tools','厨房里有什么能用？',{ready:'只能用现成食物',heat:'可以加热',pot:'能开火做饭'},'决定用现成餐、加热还是烹调。',2,['source','cook']),
 q('taste','喜欢什么口味？',{light:'清爽一点',rich:'喜欢浓一点',plain:'原味就好'},'改变调味或点单备注，不更换确认过的主食材。',2)
],
skin:[
 q('aim','想改善什么？',{dry:'洗完脸干紧',oil:'容易出油',calm:'容易泛红',less:'想少用几样'},'按日常困扰安排，不根据照片诊断。',0),
 q('feel','最近护肤，感觉怎样？',{sore:'现在有刺痛、红肿或破损',care:'正在治疗或有医嘱',react:'偶尔敏感，现在还好',ok:'一直挺舒服',unknown:'说不准'},'明显不适、治疗中或信息不明时暂停新建议。敏感时只考虑明确耐受的步骤。',0),
 q('zone','哪里最容易干紧？',{cheek:'两颊',t:'额头和鼻周',whole:'全脸'},'保湿提醒只针对不舒服的部位。',1,['aim','dry']),
 q('oil','什么时候开始觉得油？',{early:'起床就有',mid:'到了中午',late:'傍晚以后'},'把观察放到对应时段，不根据出油次数加洗。',1,['aim','oil']),
 q('trigger','什么时候容易泛红？',{rub:'擦脸的时候',new:'刚换产品时',heat:'遇热时',unknown:'不太确定'},'决定先减少摩擦、减少换新还是记录环境。',1,['aim','calm']),
 q('crowd','哪些步骤比较费时？',{wash:'反复清洁',layers:'一层层涂产品',think:'每天纠结用什么'},'只简化可选步骤，保留原有医嘱。',1,['aim','less']),
 q('shelf','哪些是一直用着舒服的？',{both:'洁面和保湿都有',cream:'只有保湿',wash:'只有洁面',none:'暂时没有'},'只使用明确耐受的现有产品。没有就从手法做起。'),
 q('sun','白天在户外多吗？',{inside:'大部分时间在室内',way:'主要是通勤',outside:'经常在户外'},'把遮阳提醒放在出门前。长时间户外单独考虑防晒。'),
 q('spf','有一直用得舒服的防晒吗？',{yes:'有，一直在用',no:'没有或不确定'},'有就沿用，未确认耐受时优先遮阳，不直接推荐新品。',2,['sun','way','outside']),
 q('timing','哪段时间最从容？',{am:'早上',pm:'晚上',short:'都忙，只留一步'},'安排每天的护理重点。忙碌时只改一个细节。',2)
],
hair:[
 q('aim','想调整发型的哪里？',{lift:'头顶的蓬松感',part:'分缝和露额',side:'两侧的利落感',curl:'发丝的自然弧度'},'由本人指定想带进生活的细节，不默认同一种分缝。',0),
 q('lift','哪里最容易塌？',{front:'额前',top:'头顶',back:'后脑勺'},'把打理动作定位到选中的发根。',0,['aim','lift']),
 q('part','你喜欢露出多少额头？',{little:'只露一点',half:'露出一半左右',full:'尽量露出来'},'决定分缝位置与额前保留的发束。',0,['aim','part']),
 q('side','两侧最困扰你的是？',{ear:'耳朵附近外翘',glass:'戴眼镜会压乱',wide:'太阳穴两侧太蓬'},'针对耳边、镜腿或两侧蓬度给动作。',0,['aim','side']),
 q('curl','更喜欢哪种弧度？',{soft:'松松的一道弯',wave:'保留自己的卷度',end:'只有发尾微弯'},'按真实发质说明手法和可能的限制。',0,['aim','curl']),
 q('texture','自然干后，头发怎样？',{flat:'贴头皮',puff:'容易向外翘',wave:'有自然卷',straight:'比较顺直',unknown:'说不准'},'决定是否沿发流梳理、留住卷度或减少两侧堆积。'),
 q('density','头发给你的感觉是？',{fine:'细软，容易散',thick:'粗硬，不太听话',normal:'介于两者之间',unknown:'不确定'},'决定每次处理多少发束、要不要保留重量。不从照片猜发量。'),
 q('time','早上愿意花多久打理？',{quick:'不到 1 分钟',short:'大约 3 分钟',long:'5 分钟以上'},'决定手理一步还是可以分区整理。'),
 q('tool','会用什么工具？',{hand:'只想用手',comb:'梳子',air:'吹风机'},'只有时间允许才问工具。没有工具也应有可行版本。',2,['time','short','long']),
 q('cut','这次能接受多大变化？',{keep:'先自己打理，不剪',trim:'可以小修',new:'想换个发型'},'不剪直接出日常动作。愿意剪才补问长度，并提供理发沟通句。',2),
 q('length','现在的头发大概到哪儿？',{short:'耳朵以上',ear:'耳边到下巴',shoulder:'下巴到肩膀',long:'过肩'},'明确可保留的长度或先试剪的范围，不猜厘米数。',2,['cut','trim','new'])
],
move:[
 q('aim','这周更想练出什么？',{mix:'增肌减脂',strength:'力量更好',stamina:'耐力更好',start:'先养成习惯'},'决定以力量、轻有氧或建立习惯为主。',0),
 age,
 q('risk','现在运动，有什么要顾虑的？',{urgent:'正在胸痛、快晕倒或严重气短',pain:'有伤痛、运动不适或医嘱',no:'没有这些情况',unknown:'还不确定'},'运动限制或未确认时暂停。急症直接显示求助提示。',0,null,'如有多种情况，优先选最上面适用的一项。'),
 q('base','最近一个月，每周主动运动几次？',{new:'很少运动',some:'每周 1 至 2 次',regular:'每周 3 次以上'},'结合最近的运动频率和训练感受，安排动作与组数。'),
 q('focus','更想先练哪里？',{whole:'全身都练',legs:'下肢',upper:'上肢'},'决定第一个力量动作和训练顺序。',1,['aim','mix','strength']),
 q('reserve','上次练完一组力量动作，还能做几次？',{few:'最后几次已经很吃力',right:'还能稳稳做 2 至 3 次',easy:'还能做很多次',unknown:'没练过或记不清'},'按上一次真实感受选择，不需要现场测试。',1,[['aim','mix','strength'],['base','some','regular']],'凭印象选，不用现在做一组。'),
 q('pace','平时能轻松连续走多久？',{short:'不到 10 分钟',middle:'10 至 20 分钟',long:'20 分钟以上',unknown:'不确定'},'按目前能力安排轻松走，不做极限测试。',1,['aim','stamina','start']),
 q('place','在哪儿练最方便？',{home:'在家',out:'户外',gym:'健身房'},'决定可用场地。不能在家完成的动作不出现在居家版。'),
 q('gear','在家能用什么？',{body:'只用自重',bell:'有哑铃',band:'有弹力带'},'只对居家力量目标补问。不凭器械推断负重能力。',1,[['place','home'],['aim','strength','mix']]),
 q('noise','家里的动静有限制吗？',{quiet:'需要安静，不跳跃',free:'正常走动没问题'},'有邻里限制时用轻放脚步或坐姿替代。',1,['place','home']),
 q('days','这周能留几天运动？',{one:'1 天',two:'2 天',three:'3 天',four:'4 天或以上'},'力量日之间留出恢复时间，第四天可做轻有氧。',2),
 q('time','一次最多能留多久？',{five:'5 分钟',ten:'10 分钟',twenty:'20 分钟',thirty:'30 分钟'},'预留热身和休息时间，按能从容完成的量起步。',2),
 q('window','什么时候最容易坚持？',{wake:'起床后',day:'白天空档',night:'晚上',any:'每天不固定'},'用生活时机或空档安排提醒，不默认所有人早起。',2)
]};
const holds={
 adult:['先保留这份兴趣','饮食和训练是给成年人安排的。你可以先看看发型或护肤。'],
 diet:['先确认能吃什么','先按已有的饮食要求安排。请和医生或营养师确认适用范围后，再定具体食谱。'],
 dish:['换组搭配再开始','这几样都不合适，就先不指定食材。你可以回去改选择，或先看其他项目。'],
 skin:['先让皮肤舒服些','先别加新产品。明显不适或症状持续时，请咨询皮肤科医生。正在治疗时遵循原医嘱。'],
 urgent:['先停下，尽快求助','请立即停止活动，联系当地急救服务。请身边的人陪你。'],
 move:['这次先不安排训练','先和医生确认可以做哪些活动。等情况明确了，再回来改这一项。']
};
// One code is the original wire value. Multiple codes use catalog order, so
// a different tap order does not change a request, a saved week or its consent.
const intent={key:'intent',title:'你期待怎样的改变？',
 choices:{steady:'更易坚持',fresh:'更有精神',neat:'清爽利落',confident:'更自信'},multi:[]};
const compatible={
 food:{aim:[],limit:['none','unknown'],dish:['other'],target:['either'],target3:['either'],
  anchor:[],source:[],menu:[],window:[],tools:['ready'],taste:[]},
 skin:{aim:[],feel:['unknown'],zone:['whole'],trigger:['unknown'],crowd:[],timing:['short']},
 hair:{aim:[],lift:[],side:[],curl:[],texture:['unknown'],tool:['hand']},
 move:{aim:[],focus:['whole'],place:[],gear:['body'],window:['any']}
};
const conflicts={
 skin:{feel:[['sore','react','ok']]},
 hair:{texture:[['wave','straight']],curl:[['soft','end']]}
};
for(const [id,keys] of Object.entries(compatible)){
 for(const q of questions[id])if(Object.hasOwn(keys,q.key)){
  q.multi=keys[q.key];q.conflicts=conflicts[id]?.[q.key]||[];
 }
}
const values=v=>typeof v==='string'&&v&&v.length<=64?v.split('_'):[];
const has=(v,k)=>values(v).includes(k);
const intersect=(v,options)=>values(v).some(k=>options.includes(k));
function compatiblePair(q,a,b){
 return !!q.multi&&a!==b&&!q.multi.includes(a)&&!q.multi.includes(b)&&
  !q.conflicts?.some(set=>set.includes(a)&&set.includes(b));
}
function allowed(q,k,facts){
 return Object.hasOwn(q.choices,k)&&
   !(q.key==='dish'&&has(facts?.limit,'plant')&&k!=='tofu'&&k!=='other');
}
function valid(q,v,facts){
 if(typeof v!=='string'||!v||v.length>64)return false;
 if(!v.includes('_'))return allowed(q,v,facts);
 if(!q.multi)return false;
 const selected=values(v);
 if(selected.length>Object.keys(q.choices).length)return false;
 return Object.keys(q.choices).filter(k=>selected.includes(k)).join('_')===v&&
  selected.every((k,i)=>allowed(q,k,facts)&&selected.slice(0,i).every(other=>compatiblePair(q,k,other)));
}
function toggle(q,current,key,facts){
 if(!allowed(q,key,facts))return current;
 const before=values(current),remove=before.includes(key);
 return Object.keys(q.choices).filter(k=>allowed(q,k,facts)&&(remove?k!==key&&before.includes(k):
  k===key||before.includes(k)&&compatiblePair(q,k,key))).join('_');
}
const describe=(q,v)=>values(v).map(k=>q.choices[k]).join('、');
const match=(a,rule)=>!rule||(Array.isArray(rule[0])?rule.every(x=>match(a,x)):intersect(a[rule[0]],rule.slice(1)));
// Keep the full answer for the journal and the model. Resolve bounded daily
// choices once for the local plan, server candidates, advice checks and UI.
const multiple=f=>Object.values(f).some(v=>typeof v==='string'&&v.includes('_'));
const activityDays={one:[0],two:[0,3],three:[0,2,5],four:[0,2,4,6]};
function daily(id,facts,day){
 if(!multiple(facts))return facts;
 const result={...facts},d=Math.max(0,day|0);
 const pick=(key,index=d)=>{
  const options=values(facts[key]);
  if(options.length>1)result[key]=options[index%options.length];
 };
 const round=key=>Math.floor(d/Math.max(1,values(facts[key]).length));
 pick('aim');
 if(id==='food'){
  for(const key of ['target','target3','anchor','source','taste','dish'])pick(key);
  // Change the secondary preference at the next occurrence of its source.
  for(const key of ['menu','window','tools'])pick(key,round('source'));
 }else if(id==='hair'){
  for(const key of ['lift','side','curl'])pick(key,round('aim'));
  pick('tool');pick('texture');
 }else if(id==='skin'){
  pick('timing');
  for(const key of ['zone','trigger','crowd'])pick(key,round('aim'));
 }else if(id==='move'){
  const slots=activityDays[facts.days]||[],idx=Math.max(0,slots.indexOf(d));
  // Alternate across actual sessions, not calendar dates. Keep the same
  // recovery days and never turn a scheduled walk into an extra strength day.
  const goals=values(facts.aim);
  const lifts=goals.filter(k=>k==='mix'||k==='strength'),walks=goals.filter(k=>k==='start'||k==='stamina');
  const walk=i=>!lifts.length||i===3||i===1&&walks.length>0||
   i===2&&(facts.base!=='regular'||!['right','easy'].includes(facts.reserve));
  const count=slots.slice(0,idx).filter((_,i)=>!walk(i)).length;
  if(walk(idx)&&walks.length)result.aim=walks[(idx-count)%walks.length];
  else if(lifts.length)result.aim=lifts[count%lifts.length];
  pick('focus',count);pick('place',idx);pick('window',idx);
  const places=values(facts.place);
  const priorHome=slots.slice(0,idx).filter((_,i)=>!walk(i)&&places[i%places.length]==='home').length;
  pick('gear',priorHome);
 }
 // Fields for other branches stay in the full answer, never in the day's
 // recipe, equipment, salon or location instructions. Keep safety limits.
 for(const q of questions[id]){
  if(!match(result,q.when)&&!(id==='move'&&['reserve','pace'].includes(q.key)))delete result[q.key];
 }
 return result;
}
// Only choices that vary need an additional daily label. Keep raw consent,
// age and safety answers out of model input, including on multi-select days.
function schedule(id,facts){
 if(!multiple(facts))return;
 const varying=questions[id].filter(q=>q.multi&&values(facts[q.key]).length>1&&q.key!=='limit');
 return Array.from({length:7},(_,i)=>{
  const a=daily(id,facts,i),out={};
  for(const q of varying)if(a[q.key])out[q.key]=describe(q,a[q.key]);
  return out;
 });
}
function flow(id,answers={},adult){
 if(!Object.hasOwn(goals,id))throw new TypeError('module');
 const facts={},steps=[];
 for(const question of questions[id]){
  const k=question.key;
  if(!match(facts,question.when))continue;
  const useKnown=k==='adult'&&['yes','no','unknown'].includes(adult);
  const value=useKnown?adult:answers[k];
  if(!useKnown)steps.push(question);
  if(!valid(question,value,facts))return {state:'ask',question,steps,facts};
  facts[k]=value;
  let hold='';
  if(k==='adult'&&value!=='yes')hold='adult';
  if(k==='limit'&&intersect(value,['allergy','unknown']))hold='diet';
  if(k==='dish'&&value==='other')hold='dish';
  if(k==='feel'&&intersect(value,['sore','care','unknown']))hold='skin';
  if(k==='risk'&&value!=='no')hold=value==='urgent'?'urgent':'move';
  if(hold)return {state:'hold',hold,steps,facts};
 }
 return {state:'ready',steps,facts};
}
const short={adult:'年龄',aim:'目标',limit:'饮食限制',dish:'可选食材',meals:'用餐习惯',target:'重点餐',target3:'重点餐',anchor:'用餐时机',source:'用餐方式',budget:'单餐预算',menu:'点单习惯',window:'食堂形式',prep:'备餐时间',tools:'厨房条件',taste:'口味',feel:'近期状态',zone:'部位',oil:'出油时段',trigger:'常见情形',crowd:'最耗时',shelf:'耐受产品',sun:'日晒情况',spf:'日常防晒',timing:'护肤时间',lift:'易塌部位',part:'露额程度',side:'具体困扰',curl:'喜欢的弧度',texture:'自然状态',density:'发丝手感',time:'打理时间',tool:'打理工具',cut:'改动幅度',length:'当前长度',risk:'运动限制',base:'近期频率',focus:'偏重',reserve:'上次感受',pace:'步行基础',place:'场地',gear:'器械',noise:'环境',days:'本周频率'};
const label=(id,k)=>id==='move'&&k==='time'?'单次时长':id==='move'&&k==='window'?'时间':short[k];
const catalog={goals,kinds,questions,holds,flow,match,label,intent,values,has,intersect,valid,allowed,toggle,describe,multiple,daily,schedule,activityDays};
if(typeof module!=='undefined'&&module.exports)module.exports=catalog;
else root.AydewQuestions=catalog;
})(globalThis);
