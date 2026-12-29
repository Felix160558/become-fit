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
 check(['steady','fresh','neat','confident'].includes(aim)&&['none','ease','keep','grow'].includes(feedback));
 check(Number.isInteger(done)&&done>=0&&done<=7&&Number.isInteger(week)&&week>=1&&week<=52);
 const other=module==='food'?'move':module==='move'?'food':null;
 check(partner===''||!!other&&typeof partner==='string'&&Object.hasOwn(Q.questions[other].find(q=>q.key==='aim').choices,partner));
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
function move(a,item,s){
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
 if(a.limit==='plant')check(!/肉|奶|鱼|虾|鸡|鸭|牛|羊|猪|荤|蛋(?!白质|白来源|白类)|海鲜|蜂蜜|蚝油/.test(s));
 if(a.source!=='order')check(!/外卖|下单|商家|配送|换店/.test(s));
 if(a.source!=='canteen')check(!/食堂|自助区|选菜窗口/.test(s));
 if(a.source!=='cook'||a.prep==='five'||a.tools!=='pot')check(!/开火|炒锅|下锅|煎|翻炒|炖|焖|煮熟|水煮|蒸熟|烤箱|切菜/.test(s));
 if(a.tools==='ready'||a.prep==='five')check(!/加热|微波|复热/.test(s));
 if(a.meals==='two')check(!/早餐|第三餐/.test(s));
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
  check(!filler.test(compact(s)));
  advice[k]=s;
 }
 const text=Object.values(advice).map(compact);
 check(new Set(text).size>=5);
 check(!unsafe.test(text.join(''))&&!privateOrCommand.test(text.join('')));
 for(const s of text){
  if(ctx.module==='hair')hair(ctx.facts,s);
  else if(ctx.module==='skin')skin(ctx.facts,s);
  else if(ctx.module==='move')move(ctx.facts,item,s);
  else if(ctx.module==='food')food(ctx.facts,item,s);
  else check(false);
 }
 const {compact:summary,...fixed}=item;
 return {...fixed,...summary,cue:advice.cue,basis:part.basis,advice};
}
const api=Object.freeze({version,purpose,prepare,parseRequest,slot,cleanCoach});
if(node)module.exports=api;else root.AydewAdvisor=api;
})(globalThis);
