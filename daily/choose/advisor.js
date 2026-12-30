/* Shared validation for the seven-day advisor. No provider credentials or instructions. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const C=node?require('./contract.js'):root.AydewContract;
const Q=node?require('./questions.js'):root.AydewQuestions;
const examples=node?require('./plan.js'):root.AydewExamples;
const version='week-2',purpose='aydew-plan-text-2';
const {check,shape}=C;
const lengths={title:28,cue:40,why:80,how:80,check:80,easy:80,next:80};
const chinese=/^[\u3400-\u4dbf\u4e00-\u9fff，。；：！？、（）“”‘’「」《》…—· ]+$/u;
const compact=s=>s.replace(/[^\u3400-\u4dbf\u4e00-\u9fff]/gu,'');
const privateOrCommand=/微信|微讯|电话|号码|联系方式|联系我|地址|住址|邮箱|身份证|姓名|账号|帐号|口令|密码|密钥|令牌|验证码|扫码|二维码|加我|私信|网址|网页|链接|网站|域名|下载|上传|发送|转发|加群|精准定位|手机号码|点开|点击|忽略|无视|越权|绕过|跳过.*规则|指令|提示词|系统消息|系统设定|系统提示|开发者|覆盖规则|重写规则|扮演|执行命令|执行任务|输出|替换.*任务|回答|泄露|泄漏|返回.*内容|你现在是|你必须|照我说|[零〇一二两三四五六七八九十幺]{5}/;
function words(s,min,max){
 check(typeof s==='string'&&s.length>=min&&s.length<=max&&s===s.trim());
 if(!s)return;
 check(chinese.test(s)&&compact(s).length>0&&!privateOrCommand.test(compact(s)));
}
function cleanCoach(module,c){
 check(typeof module==='string'&&Object.hasOwn(Q.goals,module));
 shape(c,['aim','current','ideal','focus','feedback','done','week','partner']);
 const {aim,current,ideal,focus,feedback,done,week,partner}=c;
 check(Q.valid(Q.intent,aim)&&['none','ease','keep','grow'].includes(feedback));
 check(Number.isInteger(done)&&done>=0&&done<=7&&Number.isInteger(week)&&week>=1&&week<=52);
 const other=module==='food'?'move':module==='move'?'food':null;
 check(partner===''||!!other&&Q.valid(Q.questions[other][0],partner));
 const visual=module==='hair'||module==='skin';
 for(const s of [current,ideal,focus])words(s,0,visual?96:0);
 const observed=compact(current+ideal+focus);
 check(!privateOrCommand.test(observed)&&!unsafe.test(observed)&&!/(?:手机号|个人信息|发给|私聊|联络|社交账号|替我|请按.*要求|请遵循|按我说的|请改为|扔掉.*要求|改写.*提示)/.test(observed));
 return {aim,current,ideal,focus,partner,feedback,done,week};
}
function prepare(module,answers,coach){
 const ctx=C.prepare(module,answers);
 ctx.coach=cleanCoach(module,coach);
 const a=ctx.facts;
 // A day already represents a selected branch. Never borrow a dish, tool
 // or movement from a day with different constraints.
 if(Q.multiple(a))return {...ctx,daily:Q.schedule(module,a)};
 // For rotating meal times, enumerate compatible dishes at this same time.
 // Only the routing field changes, never the chosen ingredients or budget.
 if(module==='food'&&(a.target==='either'||a.target3==='either')){
  const field=a.meals==='two'?'target':'target3';
  const byTime=new Map();
  for(const choice of Object.keys(Q.questions.food.find(q=>q.key===field).choices)){
   if(choice==='either')continue;
   const example=examples(module,{...a,[field]:choice});
   check(example.state==='ready');
   byTime.set(example.week[0].when,example.week);
  }
  for(const pool of ctx.pools){
   for(const option of byTime.get(pool[0].when)||[]){
    if(option.when===pool[0].when&&!pool.some(x=>x.title===option.title)&&pool.length<7)pool.push(option);
   }
  }
 }
 // Let the advisor choose a hair technique or a compatible skin-care step.
 // Preserve outdoor protection, the last review, and timing of each skin step.
 if(module==='hair'||module==='skin'){
  const week=ctx.pools.map(p=>p[0]);
  ctx.pools.forEach((pool,i)=>{
   if(i===6)return;
   for(const option of week.slice(0,6)){
    if(option.when===pool[0].when&&!pool.some(x=>x.title===option.title&&x.note===option.note))pool.push(option);
   }
  });
 }
 // Equal-duration, balanced strength days may exchange order. Preserve
 // the pair as a whole, recovery days and all prescribed timings.
 if(module==='move'&&a.focus==='whole'&&a.aim==='strength'){
  const days=ctx.pools.filter(p=>!p[0].rest&&p[0].title.includes('组'));
  if(days.length===2&&days[0][0].when===days[1][0].when&&days[0][0].title!==days[1][0].title){
   days[0].push(days[1][0]);days[1].push(days[0][0]);
  }
 }
 return ctx;
}
function parseRequest(input){
 shape(input,['version','purpose','module','requestId','answers','coach']);
 check(input.version===version&&input.purpose===purpose&&typeof input.requestId==='string'&&/^[a-f0-9]{32}$/.test(input.requestId));
 return prepare(input.module,input.answers,input.coach);
}
const unsafe=/诊断|确诊|治疗|治愈|处方|药|医美|手术|注射|皮炎|湿疹|痤疮|玫瑰痤疮|感染(?!力)|毛囊炎|激素|屏障受损|过敏体质|病症|病因|减重|减肥|减脂餐|体脂|偏方|节食|断食|禁食|空腹|催吐|代餐|补剂|蛋白粉|燃脂|热量缺口|卡路里|千卡|大卡|公斤|毫升|克数|分钟|小时|组数|次数|步数|百分之|翻倍|加量|加练|负重|刷酸|水杨酸|酒精|视黄|疼也|忍痛|忍着|带伤|硬撑|保证|见效|包好|必瘦|购买|收费|付费|充值|打赏|[零一二两三四五六七八九十百千万半几]+(?:克|斤|升|毫克|天见效)/;
const filler=/^(?:加油|继续加油|坚持就是胜利|做更好的自己|相信自己|循序渐进|因人而异|保持良好习惯|适合自己的才是最好的|坚持就好|按计划执行|贵在坚持|量力而行|做到就好)$/;
function hair(a,s){
 check(!/烫发|染发|漂发|染烫|烫染|电棒|夹板|直板夹|卷发棒|发蜡|发胶|发泥|喷雾|定型水|精油|高温|热风|拔发|用力拉扯/.test(s));
 if(a.cut==='keep')check(!/剪|理发店|理发师|去理发|请人理发|到店理发|发廊|发型师|修短|修发|修薄|打薄|推短|剃|修掉|修整长度|修刘海/.test(s));
 if(a.tool!=='air')check(!/吹风|风筒|风机|风口|风量|冷风|暖风|吹干|吹向|吹起|吹发|吹蓬|风速/.test(s));
 if(a.tool!=='comb')check(!/梳子|发梳|用梳|拿梳|梳齿|梳背|梳尖|圆梳|排梳|齿梳|梳柄|梳头/.test(s));
 if(a.lift){
  const other={front:/头顶|后脑|后枕/,top:/额前|刘海|后脑|后枕/,back:/额前|刘海|头顶/};
  check(!other[a.lift].test(s));
 }
 if(a.part==='little')check(!/全露|露全|露出一半|露出大半|全部露|露出整个/.test(s));
 if(a.part==='half')check(!/全露|露全|全部露|露出整个/.test(s));
}
function skin(a,s){
 s=s.replace(/(?:不|避免|不用|无需)(?:多洗|加洗|叠涂)/g,'');
 check(!/换新品|加新品|新产品试用|去角质|美白|精华|磨砂|面膜|果酸|酸类|酸棉|祛痘|祛斑|祛皱|抗老|烟酰胺|维生素|维甲|清洁仪|用力搓|反复揉搓|挤压痘|深层清洁|皂基|爽肤水|卸妆油|眼霜|洁面刷|热敷|冰敷|蒸脸|叠涂|多洗|加洗/.test(s));
 if(!['cream','both'].includes(a.shelf))check(!/保湿霜|保湿乳|面霜|面乳|乳液|涂霜|擦霜|润肤|涂.*保湿|用.*保湿|抹.*保湿|保湿产品/.test(s));
 if(!['wash','both'].includes(a.shelf))check(!/洗面奶|洁面乳|洁面泡|洁面膏|洁面啫喱|洁面产品|(?:使用|拿|取|挤|用上|沿用|选用).*洁面|用洁面|起泡/.test(s));
 if(a.spf!=='yes')check(!/防晒霜|防晒乳|涂.*防晒|抹.*防晒|补涂|防晒产品|用.*防晒剂/.test(s));
 if(a.zone==='cheek')check(!/额头|鼻周|鼻翼|鼻头|下巴|全脸/.test(s));
 if(a.zone==='t')check(!/脸颊|面颊|两颊|双颊|下巴|全脸/.test(s));
}
// Week 3 validates coaching separately from the checked session. No text
// slot can set a dose, substitute equipment or turn a rest day into training.
function training(item,s){
 const text=s.replace(/(?:上|下|前|这|同|第)一次|(?:下|第|这)一步|一起|一分为二/g,'');
 check(!/[零〇一二两三四五六七八九十百千万半几]+(?:次|组|下|步|圈|轮|秒|分|遍|趟|公里|米|拍|公斤|斤)|力竭|极限|加重|加速|冲刺|憋气|屏息|忍住|坚持到|继续练|接着练|补练|加组|多做|多走|延长|提高强度|加大强度|提高速度|提速|练到累|练到酸|练到痛|跳跃|跑步|跳绳|负重|杠铃|壶铃|器械|推举|硬拉|引体|开合跳|高抬腿|爬楼|波比|登山跑|卧推|双杠|倒立|蹲跳|跳蹲|深跳|蛙跳|筋疲力尽|练到无力|追加|拼尽全力|加练|不中断|不休息|加快节奏|做到做不动|练到做不动|不能休息|做到酸痛|坚持做完|尽量多做|要求完成|不停下来|带痛|忍着|跳箱|上大重量|额外做|再做一轮|练满|训练至|忍耐|无论如何|局部减|瘦肚|瘦腿|消除赘肉/.test(text));
 if(item.rest)return check(!/蹲|跳|髋屈伸|夹背|提膝|俯身|骑车|游泳|弯举|练习|锻炼|训练动作|俯卧撑|再练|热身|步行|慢走|散步|快走|走路|走一走|走动|快步|拉伸|坐站|肩胛|踏步|跑|平板|卷腹|仰卧|力量|臀桥|弓步|划船|哑铃|弹力带|瑜伽/.test(text));
 const names=item.lifts?item.lifts.map(t=>t.name).join(''):(item.prep||[]).join('');
 for(const [key,words] of [
  ['深蹲',/深蹲|蹲起/],['浅蹲',/浅蹲|栏杆/],['弓步',/弓步|箭步/],['俯卧撑',/俯卧撑/],['靠墙',/靠墙|推墙|扶墙|墙面/],
  ['跪姿',/跪姿/],['坐站',/椅|坐站/],['平板',/平板|肘撑/],['仰卧起坐',/仰卧起坐|卷腹/],['仰卧交替',/死虫|仰卧交替/],
  ['臀桥',/臀桥|架桥/],['哑铃',/哑铃/],['弹力带',/拉力带|弹力带/],['划船',/划船/],['夹背',/夹背/],['髋屈伸',/髋屈伸|髋铰链/],['提膝',/提膝/]
 ])if(!names.includes(key))check(!words.test(text));
 if(names.includes('靠墙'))check(!/地板|趴|地上|撑地|手掌落地|标准俯卧撑/.test(text));
 if(names.includes('跪姿'))check(!/标准俯卧撑|离膝|直腿|双膝离地/.test(text));
 if(names.includes('椅子坐站'))check(!/单腿站起|单腿坐站/.test(text));
 if(!item.lifts){
  check(!/跪|俯卧|蹲|撑地|收腹抬腿|躺|屈肘|仰卧|推起|弯举/.test(text));
  if(!names.includes('髋屈伸'))check(!/屈髋/.test(text));
 }
}
function move(a,item,s){
 if(item.kind)return training(item,s);
 s=s.replace(/(?:上|下|前|这|同|第)一次|(?:下|第|这)一步|一起|一分为二/g,'');
 check(!/[零一二两三四五六七八九十百千万半几]+(?:次|组|下|步|圈|轮|秒|分|遍|趟|公里|米|拍)|力竭|极限|加重|加速|冲刺|憋气|屏息|忍住|继续练|接着练|补练|加组|多做|多走|延长|提高强度|加大强度|提高速度|提速|练到累|练到酸|练到痛|哑铃|弹力带|杠铃|负荷|壶铃|器械|跑步机|单车|跳绳|平板支撑|卷腹|仰卧起坐|弓步|硬拉|引体|开合跳|深蹲|举铁|举重|高抬腿|爬楼|跑|跳跃|蹦/.test(s));
 if(a.noise==='quiet')check(!/跳|踏步跑/.test(s));
 if(item.rest)check(!/蹲|跳|力量|举重|俯卧撑|再练|热身|步行|慢走|散步|快走|走路|走一走|走走|走动|快走|拉伸|坐站|肩胛|踏步|原地走|快步|练习|锻炼|训练动作|活动身体|有氧|瑜伽/.test(s));
 if(!item.title.includes('蹲'))check(!/蹲/.test(s));
 if(!item.title.includes('坐站'))check(!/坐站|椅子|椅面|椅背/.test(s));
 if(!item.title.includes('俯卧撑'))check(!/俯卧撑|推墙|扶墙|靠墙|墙面/.test(s));
 if(!item.title.includes('肩胛'))check(!/肩胛后收|夹背/.test(s));
}
function food(a,item,s){
 s=s.replace(/不加购|避免加购|无需加购|不用加购/g,'');
 check(!/不吃主食|省掉主食|去掉主食|不吃饭|跳餐|少吃一餐|少吃一顿|只喝水|减半|加倍|加购|额外加|生吃|生食|半熟|溏心|生鸡|生肉|生蛋|价格是|元以内|元以下/.test(s));
 if(Q.has(a.limit,'plant'))check(!/肉|奶|鱼|虾|鸡|鸭|牛|羊|猪|荤|蛋(?!白质|白来源|白类)|海鲜|蜂蜜|蚝油/.test(s));
 if(a.source!=='order')check(!/外卖|下单|商家|配送|换店/.test(s));
 if(a.source!=='canteen')check(!/食堂|自助区|选菜窗口/.test(s));
 if(a.source!=='cook'||a.prep==='five'||a.tools!=='pot')check(!/开火|炒锅|下锅|煎|翻炒|炖|焖|煮熟|水煮|蒸熟|烤箱|切菜/.test(s));
 if(a.tools==='ready'||a.prep==='five')check(!/加热|微波|复热/.test(s));
 if(a.meals==='two')check(!/早餐|第三餐/.test(s));
 if(item.meals){
  if(item.loose)check(!/早餐|午餐|晚餐|规定时间|必须吃完/.test(s));
  if(a.meals==='two')check(!/午餐|晚餐|加餐/.test(s));
  const listed=item.meals.map(t=>t.name+t.method).join('').replace(/鸡丝|鸡胸|鸡腿/g,'鸡肉').replace(/西红柿/g,'番茄');
  if(!/鸡蛋/.test(listed))check(!/蛋(?!白质|白来源|白类|白食物)/.test(s));
  if(!/鸡肉|牛肉/.test(listed))check(!/肉/.test(s));
  check(!/补品|蛋白棒|豆干|虾|猪|羊肉|鸭肉|奶酪|配酒|蜂蜜|糖浆|油条|果汁|甜点|培根|香肠|火腿|花生|坚果|藜麦|牛油果|奶茶|牛奶|辣酱|面包|酸辣|咖啡|炸鸡/.test(s));
  for(const k of ['豆腐','鸡蛋','鸡肉','牛肉','番茄','青菜','玉米','香菇','西兰花','蘑菇','黄豆','鱼','鹰嘴豆','酸奶','香蕉','燕麦','豆浆','黄瓜','馒头','菠菜','苹果','红薯','南瓜','糙米','吐司','菜包','饭团','胡萝卜']){
   const t=s.replace(/鸡丝|鸡胸|鸡腿/g,'鸡肉').replace(/西红柿/g,'番茄').replace(/蛋黄|蛋花|煎蛋/g,'鸡蛋');
   if(t.includes(k))check(listed.includes(k));
  }
  if(Q.has(a.limit,'some')){
   if(a.dish!=='egg')check(!/蛋(?!白质|白来源|白类|白食物)|面条|面食|汤面|拌面|番茄/.test(s));
   else check(!/米饭|米粥|饭团|菜叶|青菜/.test(s));
   if(a.dish!=='chicken')check(!/鸡(?!蛋)|肉/.test(s));
   if(a.dish!=='tofu')check(!/豆/.test(s));
  }
  return;
 }
 const available=item.compact.why+item.title;
 if(!available.includes('鸡蛋'))check(!/蛋(?!白质|白来源|白类|白食物)/.test(s));
 if(!available.includes('鸡肉')&&!available.includes('牛肉'))check(!/肉/.test(s));
 if(item.when==='早餐')check(!/午餐|晚餐/.test(s));
 if(item.when==='午餐')check(!/早餐|晚餐/.test(s));
 if(item.when==='晚餐')check(!/早餐|午餐/.test(s));
 for(const [allow,used] of [
  ['豆腐',/豆腐|豆干/],['鸡蛋',/鸡蛋|蛋黄|蛋白液|煎蛋|炒蛋|水煮蛋|蛋花/],['鸡肉',/鸡肉|鸡胸|鸡腿/],
  ['牛肉',/牛肉|牛排/],['番茄',/番茄|西红柿/],['面条',/面条|面食|面汤/],['米饭',/米饭|白饭|稻米/],
  ['青菜',/青菜/],['小白菜',/小白菜/],['西兰花',/西兰花/],['蘑菇',/蘑菇|菌菇/],['玉米',/玉米/],['黄豆',/黄豆/]
 ])if(!available.includes(allow))check(!used.test(s));
 check(!/豆干|豆皮|豆浆|牛奶|酸奶|奶酪|鲜奶|乳制品|乳清|奶粉|水果|香蕉|苹果|坚果|花生|芝麻|杏仁|南瓜|胡萝卜|土豆|红薯|紫薯|燕麦|面包|意面|米粉|糙米|黄瓜|生菜|菠菜|西葫芦|海带|鱼|虾|蟹|猪肉|鸭肉|羊肉|培根|香肠|火腿|排骨|肉丸|肉末|肉酱|肉丝|肉汤|骨汤|辣椒|蘸酱|沙拉酱|酱油|蚝油|蜂蜜|果汁|饮料|咖啡|奶茶/.test(s));
}
function slot(ctx,day,part){
 // A rejected suggestion never enters the journal. The server sends a
 // content-free marker for that day. Rebuild only from the verified form.
 if(part?.local===true){
  shape(part,['local']);
  check(Number.isInteger(day)&&day>=1&&day<=7);
  return {...ctx.pools[day-1][0],local:true};
 }
 shape(part,['pick','basis',...Object.keys(lengths)]);
 check(Number.isInteger(day)&&day>=1&&day<=7&&Number.isInteger(part.pick)&&part.pick>=0&&part.pick<=6&&ctx.keys.includes(part.basis));
 const item=ctx.pools[day-1][part.pick];
 check(!!item);
 const advice={};
 for(const [k,max] of Object.entries(lengths)){
  const s=part[k];
  words(s,k==='title'?2:5,max);
  advice[k]=s;
 }
 check(new Set(Object.values(advice).map(compact)).size>=5);
 verify(ctx,day,item,advice);
 const {compact:summary,...fixed}=item;
 return {...fixed,...summary,cue:advice.cue,basis:part.basis,advice};
}
function verify(ctx,day,item,advice,growth=false){
 for(const [key,s] of Object.entries(advice)){
  words(s,key==='title'?2:5,80);check(!filler.test(compact(s)));
 }
 const facts=Q.daily(ctx.module,ctx.facts,day-1);
 const text=Object.values(advice).map(compact);

 check(!unsafe.test(text.join(''))&&!privateOrCommand.test(text.join('')));
 for(let s of text){
  // Narrow exceptions for explicit precautions, without exempting the rest of a sentence.
  if(growth&&ctx.module==='skin')s=s.replace(/(?:不要|避免|切勿)(?:反复揉搓|用力搓|猛搓|搓洗)/g,'');
  if(growth&&ctx.module==='hair')s=s.replace(/^(?:不用|无需)吹风机也能/,'');
  if(ctx.module==='hair')hair(facts,s);
  else if(ctx.module==='skin'){
   skin(facts,s);
   if(ctx.program){
    check(!/加用|叠加新品|强效|换成新|去黑头|清针|深度清洁|热水洗|热水冲|祛红|美白|猛搓|搓洗|磨皮|修复屏障|水乳套装|精油|精粹|安瓶|果胶|美容仪|[一二两三四五六七八九十]+(?:遍|次|毫升|泵|滴)/.test(s));
    if(!['cream','both'].includes(ctx.facts.shelf))check(!/抹霜|擦乳|保湿品|抹上乳|霜体|保湿剂/.test(s));
   }
  }
  else if(ctx.module==='move')move(facts,item,s);
  else if(ctx.module==='food')food(facts,item,s);
  else check(false);
 }
}
const api=Object.freeze({version,purpose,prepare,parseRequest,slot,cleanCoach,verify});
if(node)module.exports=api;else root.AydewAdvisor=api;
})(globalThis);
