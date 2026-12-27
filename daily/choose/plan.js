/* Deterministic offline examples. Only a complete, validated answer set can produce a week.
   The production model policy and its inputs live outside the public site. */
(function(root){
'use strict';
const Q=typeof module!=='undefined'&&module.exports?require('./questions.js'):root.AydewQuestions;
const label=(id,k,v)=>Q.questions[id].find(x=>x.key===k).choices[v];
function food(a,d){
 const turn=a.target||a.target3||'';
 const anchor=a.meals==='varies'?{wake:'起床后的第一餐',pause:'下一次休息吃饭时',next:'下一餐'}[a.anchor]:
   a.meals==='two'? {first:'第一餐',last:'第二餐',either:['第一餐','第二餐'][d%2]}[turn]:
   {first:'早餐',mid:'午餐',last:'晚餐',either:['午餐','晚餐','早餐'][d%3]}[turn];
 const meals={
  tofu:['豆腐','青菜','米饭','青菜豆腐饭'],egg:['鸡蛋','番茄','面条','番茄鸡蛋面'],
  chicken:['鸡肉','青菜','米饭','鸡肉青菜饭'],mushroom:['豆腐','蘑菇和小白菜','米饭','菌菇豆腐饭'],
  beef:['牛肉','西兰花','米饭','西兰花牛肉饭'],beans:['黄豆','时蔬','玉米','玉米杂蔬豆碗']
 };
 const order=a.limit==='plant'?['tofu','beans','mushroom']:a.budget==='low'?['tofu','egg','chicken']:['chicken','egg','tofu','beef','mushroom','chicken','beans'];
 const parts=meals[a.dish||order[d%order.length]];
 const [protein,veg,grain,name]=parts;
 const shop=a.source==='cook'?(a.prep==='five'||a.tools==='ready'?'用现成熟食搭配':a.tools==='heat'?'加热现成餐食':a.prep==='quarter'?'做一份简餐':'在家准备一餐'):
  a.source==='canteen'?{box:'在食堂选套餐',pick:'在窗口配餐',buffet:'在自选区搭配'}[a.window]:
  {box:'点一份套餐',pick:'单点搭配',fast:'外卖搜这道菜'}[a.menu];
 const money={low:'价格以页面为准，超过 20 元就换店，不加购。',mid:'在 20 至 40 元的预算里选，不合适就换店。',open:'优先选能确认配菜的店。'}[a.budget]||'';
 const portion={mix:'先看有没有一份'+protein+'，主食和菜都保留。',balance:'先选一份'+veg+'，再配上'+grain+'和'+protein+'。',regular:'先给'+anchor+'留出时间，按平时舒服的量吃。'}[a.aim];
 const seasoning={light:'口味选清淡。',rich:'调味单放，按喜好加。',plain:'尽量保留原味。'}[a.taste];
 const line=a.source==='order'&&a.menu==='fast'?'搜「'+name+'」':(a.source==='cook'?'配一份':'选一份')+name;
 const cap={low:'20 元以内',mid:'20 至 40 元',open:'预算灵活'}[a.budget];
 const where=a.source==='order'?'外卖':a.source==='canteen'?'食堂':a.prep==='five'?'现成搭配':a.tools==='heat'?'加热即可':'在家';
 const compact={
  when:[anchor==='第一餐'&&a.meals==='two'?'起床后的第一餐':anchor,where,cap].filter(Boolean).join(' · '),
  why:protein+'、'+veg+'、'+grain+'各一份，按饭量调整。',
  note:a.limit==='plant'?'确认配料、汤底和调味也都为植物来源。':a.limit==='some'?'只选确认能接受的食材。':'',
  detail:'这是一餐的搭配示例，全天热量和蛋白质还没有估算。'
 };
 return {when:anchor,title:line,why:shop+'。'+portion,compact,
  note:protein+'、'+veg+'、'+grain+'各一份，按平时食量调整。'+seasoning+money+(a.limit==='plant'?'确认配料、汤底和调味也都为植物来源。':'')+(a.limit==='some'?'只选你确认能接受的食材。':''),
  detail:'这是一餐的搭配示例，全天热量和蛋白质还没有估算。'};
}
function skin(a,d){
 const hasCream=['cream','both'].includes(a.shelf),hasWash=['wash','both'].includes(a.shelf);
 const zone={cheek:'两颊',t:'额头和鼻周',whole:'全脸'}[a.zone];
 const calm={rub:'用柔软毛巾按干水分',heat:'用温水轻轻清洗',new:'今天沿用熟悉的步骤',unknown:'留意一次泛红前的情形'};
 const less={wash:'把反复清洗改成轻柔清洗一次',layers:'今天不叠加新的可选产品',think:'沿用上次舒服的日常步骤'};
 const cue={am:'早上洗脸时',pm:'晚上洗脸时',short:'下次洗脸时'}[a.timing];
 const wash=hasWash?'用熟悉的洁面轻洗一次':'用指腹轻轻洗脸';
 const sun=a.sun!=='inside'&&([1,4].includes(d)||a.sun==='outside'&&d===3);
 let title,when=cue,why;
 if(d===6){
   title='记下一件让皮肤舒服的事';why='只留下一项容易坚持、用后没有不适的做法。';
 }else if(sun){
   when=a.sun==='way'?'通勤出门前':'户外活动前';
   title=a.spf==='yes'?'按标签使用一直耐受的防晒':'准备一顶能遮阳的宽檐帽';
   why=a.spf==='yes'?'沿用原来的产品，户外按标签补涂。':'先利用遮挡和阴凉处，不临时加新产品。';
 }else if(a.aim==='dry'){
   title=hasCream?'洗后给'+zone+'薄涂熟悉的保湿':'用柔软毛巾轻轻按干'+zone;
   why=hasCream?'趁皮肤还微湿时涂，重点照顾容易干紧的地方。':'先减少擦拭，留意干紧感有没有变化。';
 }else if(a.aim==='oil'){
   const observe=d%2===0;
   if(observe)when={early:'早上起床时',mid:'中午',late:'傍晚'}[a.oil];
   title=observe?'留意一次最先出油的部位':wash;
   why='今天只观察变化，不额外增加洗脸次数。';
 }else if(a.aim==='less'){
   title=less[a.crowd];why='原有医嘱和必要的防晒照常保留。';
 }else{
   title=calm[a.trigger];why='先从一件容易回想的事开始，不推断泛红的病因。';
 }
 const stable=a.feel==='react'?'偶尔敏感，先不换新产品。':'先维持舒服的步骤。';
 const available={both:'沿用熟悉的洁面和保湿。',cream:'只沿用耐受的保湿。',wash:'沿用耐受的洁面。',none:'不要求购买新品。'}[a.shelf];
 return {when,title,why,note:stable+available,detail:'如出现刺痛或明显红肿，先停止新尝试，必要时咨询皮肤科医生。'};
}
function hair(a,d){
 const focus={
  lift:{front:'额前发根',top:'头顶发根',back:'后脑发根'}[a.lift],
  part:{little:'让额前留一小道缝',half:'轻分额发，露出半边额头',full:'顺着发流向侧后方拨开'}[a.part],
  side:{ear:'把耳边发束顺向耳后',glass:'理顺镜腿旁的头发',wide:'沿太阳穴向下收拢发束'}[a.side],
  curl:{soft:'用手托出一道松弯',wave:'顺着原来的卷束轻托',end:'用指尖托起发尾'}[a.curl]
 }[a.aim];
 const title=a.aim==='lift'?'轻抬'+focus:focus;
 const feel={flat:'从发根开始，不把发梢压回头顶。',puff:'沿自然生长方向收拢，不硬压。',wave:'沿原卷度整理，不拉直。',straight:'顺着发流，不强求持久卷度。',unknown:'先顺着自然干后的走向。'}[a.texture];
 const technique=a.time==='quick'?'只用手指整理一个位置。':a.tool==='air'?'用温和风量顺发流移动，避开眼睛。':a.tool==='comb'&&a.texture!=='wave'?'用梳子轻轻引导发流。':'用手指分开一小束。';
 const weight={fine:'少量发束就好，尽量保留厚度。',thick:'粗硬发丝容易弹回，松手后再看一次。',normal:'先看放手后的自然落点。',unknown:'先试一小束。'}[a.density];
 const request={
  lift:'我想让'+focus+'有点支撑，发尾仍然自然。',
  part:'我想要的露额程度是「'+(a.part?label('hair','part',a.part):'')+'」，请顺我的发流试一下。',
  side:{ear:'我想让耳边不容易翘起来。',glass:'我平时戴眼镜，希望戴上以后，镜腿旁不会鼓起来。',wide:'希望从正面看，两侧的头发能自然收一点。'}[a.side],
  curl:'我喜欢「'+(a.curl?label('hair','curl',a.curl):'')+'」这种感觉，想保留自然发质。'
 }[a.aim];
 const length={short:'短的地方可以先留长',ear:'请先保留耳边的长度',shoulder:'先保留肩颈附近的长度',long:'我想保留过肩的长度'}[a.length];
 const salon=a.cut==='keep'?'':request+(a.cut==='trim'?'今天先小修，':'我愿意换个轮廓，')+length+'。早上我能花的时间是'+label('hair','time',a.time)+'，能教我怎么打理吗？';
 const daily=[weight,'松手等一会儿，再看发束停在哪里。','只整理一边，在镜子里对比两侧。','试着减少一半的打理时间。','出门后留意哪部分最容易散开。',salon?'决定修剪前，先和理发师确认能保留的长度。':'重复最容易做好的那一步。','留下这周最容易复现的做法。'][d];
 const how=a.side==='glass'?({air:'先戴好眼镜，挑出压住的发丝。用温和的风顺着发流向后带，避开眼睛。',comb:'戴好眼镜，用梳子把被镜腿压住的发丝轻轻带到耳后。',hand:'先戴好眼镜，用指尖挑出被压住的发丝，顺着发流向后带。'}[a.tool||'hand']):technique+feel;
 return {when:'早上 · '+label('hair','time',a.time),title,why:how,note:a.side==='glass'&&d===1?feel:daily,detail:salon?'给理发师看':'先自己试，无需剪发或添工具。',salon};
}
function move(a,d){
 const slots={one:[0],two:[0,3],three:[0,2,5],four:[0,2,4,6]}[a.days];
 const idx=slots.indexOf(d);
 const when={wake:'起床后',day:'白天空档',night:'晚上',any:'有空时'}[a.window];
 const max={five:5,ten:10,twenty:20,thirty:30}[a.time],start=a.base==='new';
 const cap=Math.min(max,{new:8,some:15,regular:30}[a.base]);
 const quiet=a.noise==='quiet';
 const walk=a.place==='out'?'在平地轻松走':a.place==='gym'?'在馆内平地慢走':quiet?'在家轻放脚步慢走':'在家原地走';
 const stop='出现疼痛、头晕或胸闷就停下。突发胸痛、快晕倒或严重气短时请立即求助。';
 if(idx<0)return {when:'恢复日',title:'今天不用补练',why:'这周安排 '+slots.length+' 天活动，今天留给恢复。',note:'下次按原计划继续。',rest:true};
 const strength=!!a.focus&&(idx===0||idx===2||idx===1&&slots.length===2&&(a.focus==='whole'||a.aim==='strength'));
 if(!strength){
   const t=Math.min(cap,{short:3,middle:10,long:20,unknown:3}[a.pace]||cap,a.aim==='start'?5:30);
   const extra=!start&&t>=5&&t<cap&&a.pace==='long'&&a.adult==='yes'&&a.risk==='no'?{title:walk+' '+(t+1)+' 分钟',note:'只多走 1 分钟，保持原来的速度。'}:null;
   return {when,title:walk+' '+t+' 分钟',why:'前后放慢，保持能轻松说话的速度。',note:'走累了就休息，提前结束也可以。',extra,detail:stop};
 }
 const legs=a.focus==='legs'||(a.focus==='whole'&&idx===0);
 const name=legs?(a.place==='out'?'扶稳做浅蹲':'椅子坐站'):a.place==='out'?'站姿肩胛后收':'靠墙俯卧撑';
 const cue=legs?(a.place==='out'?'在平地扶稳固定栏杆，只蹲到舒服的位置。':'用无轮、稳固的椅子，双脚踩稳，缓慢站起坐下。'):a.place==='out'?'站稳，双臂弯成 W 形，放松肩膀，肩胛轻轻靠近再放松。':'手掌与肩同高扶稳墙面，屈肘靠近，再慢慢推回。';
 const restart=start||['unknown','few'].includes(a.reserve);
 const reps=restart?4:(a.base==='some'?6:8)+(a.reserve==='easy'?1:0),sets=restart||cap<10?1:cap>=15?3:2;
 const gear={bell:'哑铃先放一边，确认熟悉的重量后再加。',band:'先徒手熟悉动作，再决定是否用弹力带。',body:'这次只用自重。'}[a.gear]||'';
 const warm=Math.min(3,Math.floor(cap/2));
 const extra=!restart&&sets>=2&&a.risk==='no'&&a.adult==='yes'&&['right','easy'].includes(a.reserve)
  ?{title:name+(sets===2?'，先做 '+reps+' 次，再做 '+(reps+1)+' 次':'，前两组各 '+reps+' 次，末组 '+(reps+1)+' 次'),note:'只把最后一组从 '+reps+' 次加到 '+(reps+1)+' 次。'}:null;
 return {when:when+' · 最多 '+max+' 分钟',title:name+' '+sets+' 组，每组 '+reps+' 次',
   why:'先'+walk+' '+warm+' 分钟。'+cue,extra,
   note:(sets>1?'组间休息约 1 分钟。':'')+'保留余力，时间到了就结束。'+gear,detail:stop};
}
const rules={food,skin,hair,move};
function examples(id,answers,adult){
 const result=Q.flow(id,answers,adult);
 if(result.state!=='ready')return result;
 return {...result,week:Array.from({length:7},(_,i)=>rules[id](result.facts,i))};
}
if(typeof module!=='undefined'&&module.exports)module.exports=examples;
else root.AydewExamples=examples;
})(globalThis);
