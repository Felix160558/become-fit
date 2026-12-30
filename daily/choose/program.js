/* A plan contains seven whole days. Only the selected option index and checked coaching
   text travel back from the model. Rebuild recipes, intervals and steps from answers.
   Preserve the week-1 and week-2 readers for old receipts and saved journals. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const Q=node?require('./questions.js'):root.AydewQuestions;
const {check,shape}=node?require('./contract.js'):root.AydewContract;
const A=node?require('./advisor.js'):root.AydewAdvisor;
const version='week-3',purpose='aydew-plan-text-3';
const cycle=(list,i)=>list[i%list.length];
// Name, short caption, atlas cell and a practical check when assembling this dish.
const dishes=[
 ['鸡肉青菜饭','鸡肉饭',0,'把熟鸡肉切成小块，配青菜和米饭，酱汁另放。'],
 ['番茄鸡蛋拌面','番茄拌面',1,'把熟鸡蛋和番茄汁拌进面里，确认有看得见的蛋块。'],
 ['青菜豆腐饭','豆腐饭',2,'用成块熟豆腐配一份青菜，和米饭分区盛。'],
 ['西兰花牛肉饭','牛肉饭',3,'把熟牛肉片和西兰花分别摆在米饭上，蔬菜另占一边。'],
 ['菌菇豆腐饭','菌菇饭',4,'把熟菌菇、豆腐块和小白菜配齐，米饭单独盛。'],
 ['玉米黄豆时蔬碗','玉米豆碗',5,'把熟黄豆、玉米粒和时蔬拌匀，保留整粒黄豆。'],
 ['鸡丝青菜粥','鸡丝粥',18,'取稠米粥，拌入撕细的熟鸡肉和切碎的熟青菜。'],
 ['豆腐青菜粥','豆腐粥',19,'把熟豆腐掰成小块放进稠米粥，再拌入熟青菜。'],
 ['番茄鸡蛋汤面','鸡蛋汤面',20,'用番茄清汤配面，放上全熟鸡蛋，汤和面分开装。'],
 ['全麦馒头配豆浆','馒头豆浆',21,'搭配无糖熟豆浆和黄瓜片，馒头按平时的食量拿。'],
 ['菠菜鸡蛋三明治','鸡蛋吐司',22,'把全熟鸡蛋和熟菠菜夹进两片全麦吐司。'],
 ['香蕉酸奶燕麦碗','酸奶燕麦',23,'原味酸奶拌即食燕麦，临吃前再放香蕉片。'],
 ['红薯配鸡蛋','红薯鸡蛋',24,'把熟红薯掰开，配全熟鸡蛋和黄瓜片。'],
 ['香菇菜包配豆浆','菜包豆浆',25,'挑香菇青菜馅的包子，配一杯无糖熟豆浆。'],
 ['苹果豆浆燕麦','苹果燕麦',26,'用熟豆浆泡即食燕麦，开吃前放入苹果片。'],
 ['清蒸鱼西兰花饭','蒸鱼饭',27,'选蒸熟的鱼，剔净鱼刺，配西兰花和米饭。'],
 ['番茄牛肉面','牛肉面',28,'选有熟牛肉片的番茄汤面，面和汤分开装。'],
 ['鸡肉蔬菜卷','鸡肉卷',29,'用全麦饼卷熟鸡肉、胡萝卜和黄瓜条，收紧两端。'],
 ['南瓜鹰嘴豆糙米碗','南瓜豆碗',30,'把熟鹰嘴豆、南瓜和西兰花铺在糙米饭上。'],
 ['香菇青菜豆腐面','豆腐面',31,'把熟豆腐块、青菜与香菇配进汤面，留意汤底。'],
 ['青菜豆腐饭团','豆腐饭团',32,'把青菜切碎，配熟豆腐丁和米饭，分成小饭团。'],
 ['鸡肉青菜饭团','鸡肉饭团',33,'把熟鸡丝和青菜包进米饭，握紧收口后直接吃。'],
 ['番茄鸡蛋浇面','鸡蛋浇面',1,'番茄和全熟鸡蛋单独装，吃时浇在面上，保留些番茄汁。']
];
const sets={
 normal:[[10,11,12,9,14,13,6],[0,3,19,17,15,2,16],[4,1,15,18,8,0,5]],
 value:[[9,6,12,10,7,13,8],[2,1,0,5,19,21,4],[5,4,2,8,0,19,20]],
 plant:[[9,7,13,14,20,9,7],[4,5,2,19,4,18,5],[19,20,5,18,2,4,19]],
 chicken:[[6],[0],[21]],egg:[[8],[1],[22]],tofu:[[7],[2],[20]]
};
function mealDay(a,d,pick){
 const fixed=Q.has(a.limit,'some'),vegan=Q.has(a.limit,'plant');
 const menu=sets[fixed?a.dish:vegan?'plant':a.budget==='low'?'value':'normal'];
 const two=a.meals==='two',loose=a.meals==='varies';
 const tags=two?['第一餐','第二餐']:loose?['搭配一','搭配二','搭配三']:['早餐','午餐','晚餐'];
 const turn=a.target||a.target3;
 const focus=loose?0:turn==='first'?0:turn==='last'?tags.length-1:turn==='mid'?1:d%tags.length;
 const when=loose?{wake:'起床后的第一餐',pause:'休息时',next:'下一餐'}[a.anchor]:tags[focus];
 const sel=[];
 const meals=tags.map((time,i)=>{
  const k=two?i+1:i;
  const list=menu[k];
  // Avoid the same dish twice on one day. A restricted ingredient set may
  // legitimately have just two preparations. Never guess a third ingredient.
  let n=cycle(list,d+(!two&&i===0?0:pick));
  for(let j=1;j<list.length&&sel.includes(n);j++)n=cycle(list,d+pick+j);
  if(fixed)n=cycle(menu.flat(),i+d);
  sel.push(n);
  const [name,short,pic,assemble]=dishes[n];
  let method=assemble;
  const parts=name.replace('配','、');
  if(a.source==='order'){
   const select=a.menu==='fast'?'搜「'+name+'」':a.menu==='box'?'找「'+name+'」套餐':'按「'+name+'」分项选菜';
   method=select+'。'+(n===9?'搭黄瓜片和无糖豆浆。':n===12?'加上黄瓜片，蛋选全熟。':n===11?'选原味酸奶和即食燕麦，香蕉单放。':
    n===14?'确认用纯豆浆配即食燕麦。':n===16||n===8||n===19?'备注汤面分装。':n===17?'确认卷里有鸡肉和蔬菜。':
    n===0?'选能看见鸡肉和青菜的饭，酱汁分装。':n===3?'优先选牛肉片配西兰花，饭菜分装。':
    n===2?'确认有成块豆腐和青菜，调味另放。':n===4?'要有豆腐和青菜的菌菇饭，留意配料表。':
    n===15?'选清蒸做法，配西兰花和饭，吃前留意鱼刺。':n===13?'确认是香菇青菜馅，豆浆选无糖。':
    n===1?'用番茄和全熟鸡蛋拌面。':n===22?'全熟鸡蛋和番茄浇头另装。':n===10?'选全熟蛋和菠菜夹馅。':n===6?'确认粥里有鸡丝和青菜。':n===7?'选豆腐和青菜都能看清的稠粥。':n===18||n===5?'确认有熟豆类和蔬菜。':'看清馅料，再按食量选。');
   if(vegan&&n===19)method+='确认面条、汤底都用纯植物原料。';
  }else if(a.source==='canteen'){
   method={box:'选有'+parts+'的套餐。',pick:'在对应窗口找'+parts+'。',buffet:'自选区按这份搭配取餐。'}[a.window]+
    (n===8||n===16||n===19||n===22?'面和浇头各自取，汤底看清配料。':n===10||n===12?'鸡蛋选全熟，搭蔬菜。':n===9||n===13||n===14?'豆浆选无糖。':
     n===11?'选原味酸奶配即食燕麦。':n===6||n===7?'选能看到配料的稠粥。':[0,2,3,4,15].includes(n)?'先挑配菜和主菜，再按饭量盛饭。':'看清配料，按饭量拿取。');
  }else if(a.prep==='five'||a.tools==='ready')method='用现成、可直接吃的「'+name+'」。'+
   ([6,7,8,9,11,12,14,22].includes(n)?assemble:n===1?'番茄、全熟蛋和熟面拌匀。':
     n===5||n===18?'豆类确认熟透能即食，单独装好。':n===15?'配好米饭和蔬菜，吃之前先剔鱼刺。':
     [0,2,3,4].includes(n)?'只选现做或即食的熟菜和米饭，拌料另放。':'看清每样配料，用能直接吃的组合。');
  else if(a.tools==='heat')method=[9,11,14].includes(n)?method:'选已做好的「'+name+'」，按包装说明彻底加热后再吃。';
  return {time,name,short,pic,method};
 });
 const budget={low:'每餐合计看实付，超过 20 元就换同类店。',mid:'每餐按 20 至 40 元筛选，以下单实付为准。',open:''}[a.budget]||'';
 const taste={light:'口味清淡，少油少盐。',rich:'调味单放，尝过再拌。',plain:'保留原味，不另加酱。'}[a.taste];
 const caution=vegan?'逐餐确认主食、馅料、汤底和调味都为纯植物来源。':fixed?'只用你选定的那组食材，配料不清就换一份。':'';
 const meal=meals[focus].name;
 const easy=a.source==='order'?'把符合预算的「'+meal+'」收藏，忙时先核对配料再复点。':a.source==='canteen'?'先去卖「'+meal+'」的窗口，赶时间就直接选对应组合。':'赶时间就用现成的「'+meal+'」组合，按食用说明准备。';
 const why={mix:'优先配齐蛋白质来源和主食，按运动量与饥饿感调整份量。',balance:'留意这顿有没有主食和蛋白质来源，蔬果也放进一天里。',regular:'给'+when+'留出固定空档，忙时提前备好。'}[a.aim];
 return {kind:'food',when:loose?when:two?'两餐':'早 · 午 · 晚',title:when+' · '+meal,meals,focus,loose,
  note:[taste,budget,caution].join(''),why,detail:easy,
  brief:meals.map(t=>t.time+' '+t.name).join('、')+'。重点在'+when+'的'+meal+'。'};
}

// Keep the base routine consistent. Change a single observation or technique,
// without turning seven days into seven unfamiliar products.
function skinDay(a,d,calmWeek){
 const cream=['both','cream'].includes(a.shelf),wash=['both','wash'].includes(a.shelf);
 const reactive=a.feel==='react'||calmWeek,outside=a.sun!=='inside',spf=outside&&a.spf==='yes';
 const zone={cheek:'两颊',t:'额头和鼻周',whole:'全脸'}[a.zone]||'皮肤';
 const key={early:'起床后',mid:'中午',late:'傍晚'}[a.oil];
 const trigger={rub:'擦脸后',heat:'遇热后',new:'换产品后',unknown:'泛红时'}[a.trigger];
 const rush=a.timing==='short',focusTime=rush?'洗脸时':a.timing==='am'?'早上':'晚上';
 const cleanser=wash?'用耐受的温和洁面轻洗':'用温水和指腹轻洗';
 const type=a.aim==='dry'?'无香保湿霜':a.aim==='oil'?'轻薄、不易堵塞毛孔的保湿乳':'无香保湿乳或霜';
 const seal=cream?(reactive?'轻按干，等皮肤干爽再薄涂':'轻按至微湿，随即薄涂')+'常用保湿'+(a.zone?'，重点在'+zone:''):'用软毛巾轻按吸水';
 const outdoor=spf?'出门前约 15 分钟涂常用防晒，放在保湿之后。持续户外约每 2 小时补涂，游泳或大量出汗后及时补涂。':
  outside?(a.sun==='way'?'出门带宽檐帽，通勤优先走背阴一侧。':'出门戴宽檐帽，久留户外优先找有遮挡的地方。'):'临时外出可戴宽檐帽，优先走阴凉处。';
 const start=wash&&a.aim==='oil'?cleanser:'用温水轻洗';
 const routines=rush?[['日常',cleanser+'，'+seal+'。只调整今天这一处。']]:
  [['每天早上',start+'，'+seal+'。'],['每天晚上',cleanser+'，冲净后'+seal+'。']];
 if(outside)routines.splice(1,0,[a.sun==='way'?'通勤前':'户外',cream?outdoor:outdoor.replace('，放在保湿之后','')]);
 const types=[wash?'温和、不含磨砂颗粒的洁面':null,cream?type:null,spf?'广谱、耐水、SPF 30 及以上的防晒':null].filter(Boolean);
 const note=types.length?'在用惯的产品里优先选'+types.join('、')+'。不需要为计划换新。':'没有确认耐受的产品，先改清洁手法，不要求添置。';
 const regular=a.aim==='oil'?'常规洁面早晚各至多一次。大量出汗后可轻洗，不为油光反复清洁。':'日常早晚各轻洗一次，不反复揉搓。';
 const sunStep=spf?['核对常用防晒的标签',19,'检查是否广谱、耐水且达到 SPF 30。按标签用量均匀涂到暴露部位，别靠多抹保湿代替防晒。','出门前']:
  outside?['把遮阳安排进通勤路线',3,'先看哪段路最晒，把宽檐帽放在出门随手可取的地方，露天等候时找树荫。','出门前']:
  ['软面巾只轻按',25,'用干净的软毛巾贴一下就移开，不从一侧来回拖到另一侧。',focusTime];
 if(a.sun==='outside'&&!spf)sunStep[0]='先挑一处能遮阳的位置';
 if(!cream)sunStep[2]=sunStep[2].replace('，别靠多抹保湿代替防晒','');
 const protect=spf?['检查防晒是否需要补涂',4,'如果今天会长时间在户外，把常用防晒放在随身包里。按标签补涂，流汗或下水后别等到回家。','白天']:
  outside?['提前找好休息的阴凉处',12,'观察最常停留的位置，把等车或休息的地点挪到有遮挡的一侧。','白天']:null;
 const gentle=wash?['换成指腹轻洗',rush?33:reactive?23:29,'先用温水打湿，再把常用洁面在指腹抹开。轻轻带过，不用刷具或磨砂颗粒。']:
  ['指腹轻洗，不来回搓',1,'温水打湿后让指腹轻轻带过皮肤，冲净就停，不用毛巾当洗脸布。'];
 const dry=[
  cream?['洗后给'+zone+'保湿',reactive?2:24,reactive?'洗完先轻按吸水。等'+zone+'干爽再薄涂常用保湿，手指顺一个方向轻铺。':'洗完别等到绷紧。'+zone+'还微湿时点上常用保湿霜，轻轻铺开。']:
    [zone+'轻按吸水',0,'用干净软毛巾在'+zone+'轻按再移开，擦到不滴水就停，不来回拖拉。'],
  ['先调水温再洗'+zone,1,'先用手背试水，以温而不烫为准。让水轻轻流过'+zone+'，别用热水长时间冲。'],
  wash?['把洁面彻底冲净',rush?22:30,'指腹轻带过'+zone+'，用温水冲掉残留的洁面。不要为了追求干涩感再洗一轮。']:
   ['准备一条柔软干净的面巾',26,'把柔软、清洁的面巾放在手边。'+zone+'用干净的一面轻按，不用粗糙的边缘擦。'],
  outside?sunStep:['对照洗前和洗后的紧绷感',20,'在同一个位置轻轻做个表情。留意'+zone+'是刚洗完就紧，还是稍后才开始紧。'],
  cream?['检查'+zone+'有没有漏涂',32,'照镜子看'+zone+'，将常用保湿分点轻铺。已经舒服的地方不反复揉搓。']:
   ['洗后把面巾平铺晾干',25,'吸掉水珠后把面巾展开晾干。下次用柔软干净的一面，避开粗硬的折边。'],
  ['比较早晚哪次更干紧',20,'保持水温和手法相同，早晚洗后分别留意'+zone+'。记下哪次先出现紧绷，不多洗一次来验证。',rush?'洗后':'晚上'],
  ['回顾'+zone+'的舒适度',7,'对照第一天，'+zone+'的紧绷出现得更晚了吗？留下最舒服的水温或按干手法。持续干裂或不适请就诊。','晚上']
 ];
 const oil=[
  ['找到最先出油的位置',6,'在'+key+'照镜子，只记下最先有油光的区域。区分油光和窗边反光，不用手来回摸。',key],
  gentle,
  cream?['油光处也保留轻薄保湿',18,'洗后把常用保湿乳平铺一层。等它自然吸收，看看油光出现时是否还伴有紧绷。']:
   ['把吸水改成轻按',25,'用干净软毛巾吸走水滴，别来回擦到发涩。留意洗后是否反而觉得绷。'],
  outside?sunStep:['核对洗脸的时机',20,'把原来的清洁时间和'+key+'出油的时间对一对。白天看到反光，不为去油再多洗脸。',key],
  ['把汗水和油光分开看',26,'如果刚运动或天气热，先到阴凉处。出汗后轻洗，平时的油光不用靠反复清洗处理。',key],
  ['留意洗后的舒适度',20,'在和第一天相同的光线下看一眼。洗完发紧、稍后又泛油时，别继续加强清洁。',key],
  ['按出油时段回看记录',7,'回看'+key+'的记录。比较油光最先出现的地方和洗后的紧绷感，保留洗后更舒服的手法。','晚上']
 ];
 const situation={
  rub:['把擦脸改成轻按',0,'把干净软面巾盖在水珠上，轻按后垂直拿开。别在同一处来回摩擦。','收起粗硬的洗脸布',26,'洗脸前先把会磨皮肤的布放到一旁。用指腹冲洗，毛巾只负责吸掉水珠。','吸水时手上有没有横向拖拉'],
  heat:['洗前把水调到温而不烫',1,'先用手背试水，避免热水直冲。刚从炎热环境回来，先到凉爽处再洗。','遇热先离开热源',12,'把休息的位置移到通风或有遮挡的地方。让皮肤慢慢凉下来，不直接冰敷。','降温后泛红是否慢慢减轻'],
  new:['先收起最近换的那件',27,'把最近换用、引起不适的非处方护肤品放到一边。今天只保留确认舒服的做法，不主动重试。','把最近换用的时间记下来',7,'把换产品的日期和不适出现的时间记在一起。无需为验证原因再次使用。','沿用原有步骤后是否舒服'],
  unknown:['洗脸后看哪里泛红',6,'同一光线下照镜子，记下泛红的位置，以及刚才是否遇热、擦脸或换过产品。','分清当时的环境和手法',20,'下次自然出现泛红时，记下是在冲水、按干还是换环境之后。不为验证主动刺激皮肤。','何时出现泛红、何时缓和']
 }[a.trigger];
 const calm=situation&&[
  situation.slice(0,3),a.trigger==='rub'?gentle:['给皮肤减少摩擦',0,'洗完用干净软面巾轻按吸水，避开粗糙边缘。别为擦掉红色反复揉搓。'],
  situation.slice(3,6),outside?sunStep:['洗脸前先试水温',1,'用手背试水，以温而不烫为准。冲净就停，避免热水久冲。'],
  cream?['等皮肤干爽再涂保湿',31,'轻按吸水，等皮肤干爽再用常用保湿。用指腹轻铺，感觉刺痛就停。']:
    wash?['检查冲洗是否充分',28,'洗后轻轻冲净残留泡沫，不用毛巾或刷子继续打圈。']:
    ['换用面巾干净的一面',25,'用柔软干净的一面吸走水珠，用后展开晾干。别来回擦到皮肤发热。'],
  ['在相同光线下再看一次',20,'回到第一次照镜子的位置，比较'+trigger+'的感受，留意'+situation[6]+'。不要反复触摸。'],
  ['记下泛红时的情形',7,'把两次记录放在一起看，先保留最舒服的做法。持续或加重的泛红请咨询皮肤科。','晚上']
 ];
 const simpler={
  wash:['洗净就停，不重复清洁','把原来连续洗几遍改成一次轻柔清洁。温水冲净，不追求洗到发涩。'],
  layers:['收起一件可选的叠涂品','先拿掉功能相近、可省的一层。保留必要防护和医生安排的步骤。'],
  think:['让洗漱台只留常用步骤','把需要的东西按使用顺序放好。每次从同一端开始，不临时翻找。']
 }[a.crowd];
 const less=simpler&&[
  [simpler[0],a.crowd==='wash'?1:cream||wash?27:26,simpler[1]],
  gentle,cream?['只留常用的一种保湿',32,'洗完薄涂一层已经耐受的保湿即可，暂时收起功能相同的其他用品。']:
   ['把面巾放在伸手能取的位置',25,'洗前备好干净面巾，冲净后直接轻按吸水，省去反复擦洗。'],
  outside?sunStep:['把早上流程排顺',20,start+'，再'+seal+'。把完成顺序记下来，明早照这个顺序。','早上'],
  ['精简晚上的清洁动作',wash?21:0,cleanser+'，冲净后轻轻按干。只留下用完感觉舒服的步骤。','晚上'],
  protect||['准备一套忙时做法',26,'把洗脸后马上要用的东西放在一起，忙时照样轻洗、按干，不叠加额外步骤。'],
  ['选出最省心的顺序',7,'与第一天相比，'+{wash:'有没有少一次不必要的清洁',layers:'少一层后是否依然舒服',think:'还需要临时决定用什么吗'}[a.crowd]+'？只保留容易做、感觉也舒服的顺序。','晚上']
 ];
 const [title,pic,action,when=focusTime]={dry,oil,calm,less}[a.aim][d];
 const detail=(reactive?'偶尔敏感时不叠加新品。':'')+'出现刺痛或明显红肿就暂停引起不适的产品，持续不适请咨询皮肤科医生。';
 return {kind:'skin',title,pic,when,action,routines,note,detail,why:regular,brief:title+'。'+action};
}

// [label, illustration, primary area, form cue, regression, counting unit].
// The model cannot change counts, intervals, schedule, or prescribe a load.
const moves={
 squat:['徒手深蹲',18,'腿臀','双脚踩稳，髋向后下方坐，膝盖跟脚尖同向。脚跟不离地，呼气站起。','缩小下蹲幅度，站稳再继续。'],
 push:['俯卧撑',19,'胸肩、手臂','手掌略宽于肩，头、髋和脚跟成一线。肘向斜后方弯，胸口和髋同时推起。','腰开始下塌就改为跪姿或靠墙，做不稳就停。'],
 split:['原地弓步蹲',20,'腿臀、平衡','两脚前后分开，像踩在两条平行线上。重心向下，前脚掌和脚跟都踩实，做完换侧。','缩小幅度，扶稳固定支撑物；站不稳就停止。','侧'],
 plank:['平板支撑',21,'核心','肘在肩正下方，前臂压地，收腹收臀，头到脚跟成一线。持续呼吸。','可以双膝着地。腰下塌前就结束。','秒'],
 bridge:['臀桥',22,'臀部、腿后侧','仰卧屈膝踩稳，呼气抬髋到肩髋膝成线。慢慢放下，别把腰拱起来。','只抬到能稳住腰背的位置。'],
 knee:['跪姿俯卧撑',23,'胸肩、手臂','双手略宽于肩，头到膝盖保持一线。屈肘缓慢下降，呼气将身体一起推起。','膝盖需有软垫。没有合适地面就改成靠墙推。'],
 sit:['屈膝仰卧起坐',24,'腹部','只在熟悉且腰颈舒适时做。屈膝踩地，双手交叉在胸前，呼气缓慢起身，控制落下。','不抱头、不借惯性。没练过就改为小幅卷腹，只抬肩胛；腰颈不适就停。'],
 back:['站姿夹背',25,'肩胛、上背','手臂摆成 W 形，肩膀放松，肘向后带，轻收肩胛再慢慢放开。','减小手臂抬高的幅度，不耸肩。'],
 row:['哑铃俯身划船',26,'背部、手臂','只用熟悉的轻重量。屈髋微屈膝，背部平直，肘沿肋侧拉向髋部后慢放。','不熟悉重量就放下哑铃，改为站姿夹背。'],
 goblet:['哑铃杯式深蹲',27,'腿臀','双手稳握熟悉的轻哑铃贴近胸前。髋向后坐，膝跟脚尖同向，呼气站起。','没学过负重深蹲或拿不稳时改为徒手。'],
 bug:['仰卧交替伸展',28,'核心、协调','仰卧，手伸向上方，髋膝弯曲。呼气时缓慢伸出对侧的手和腿，腰背不拱，回位换边。','先让双手不动，脚跟交替轻点地。','侧'],
 hinge:['徒手髋屈伸',29,'臀部、腿后侧','膝微屈、髋向后推，上身随髋前倾，脊柱保持自然。臀腿发力还原。','缩小前倾角度，别用弯腰代替屈髋。'],
 band:['弹力带水平拉开',30,'上背、肩后侧','检查带子完好。双手在胸前握稳轻阻力带，略屈肘，肩膀下沉，向两侧拉开后慢放。','不朝脸拉。带子破损或动作生疏就改为徒手夹背。'],
 reverse:['后撤弓步蹲',32,'腿臀、平衡','脚向后退一步，身体平稳下沉，前膝沿脚尖方向。以前脚推地回位，左右交替。','先做小幅原地弓步。失去平衡就停。','侧'],
 march:['站姿交替提膝',33,'核心、平衡','身体直立，缓慢交替抬膝，脚掌轻放，腰背不向后仰。','降低提膝高度，需要时扶稳。','侧'],
 chair:['椅子坐站',0,'腿臀','用无轮且稳固的椅子抵墙。双脚踩实，上身略前倾，站直再慢慢坐回。','没有稳固的椅子就做小幅徒手蹲。'],
 wall:['靠墙俯卧撑',1,'胸肩、手臂','双掌与肩同高撑稳墙面，身体成一线，屈肘靠近再推回。脚底保持防滑。','向墙靠近一步，减小前倾幅度。'],
 shallow:['扶稳浅蹲',4,'腿臀','在平地扶牢固定栏杆，脚跟踩实，屈髋屈膝到舒服的高度，缓缓还原。','没有安全支撑就取消这项，不借活动物体支撑。']
};
const activityDays=Q.activityDays;
const minutes={five:5,ten:10,twenty:20,thirty:30};
function workoutKind(a,d){
 a=Q.daily('move',a,d);
 const idx=activityDays[a.days].indexOf(d);
 if(idx<0)return 'rest';
 if(!a.focus||idx===3)return 'pace';
 // Three strength sessions need established experience and comfortable recovery.
 if(idx===2&&(a.base!=='regular'||!['right','easy'].includes(a.reserve)))return 'pace';
 return 'strength';
}
const stop='疼痛、头晕或胸闷时立即停止。突发胸痛、快晕倒或严重气短时请立即寻求急救。';
function workload(a,coach){
 const low=a.base==='new'||['unknown','few'].includes(a.reserve);
 const softer=coach.feedback==='ease'||coach.week>1&&!coach.done;
 const level=low?0:Math.max(0,(a.base==='regular'?2:1)-(softer?1:0));
 return {level,softer};
}
// Carry a step across weeks only for a comparable program. The variant
// number stays in the journal. No new fields are sent to the model.
function variant(a){
 const axes=[
  [a.aim,['mix','strength']], [a.focus,['whole','legs','upper']],
  [a.place,['home','gym','out']], [a.gear||'body',['body','bell','band']],
  [a.time,['ten','twenty','thirty']], [a.reserve,['right','easy']]
 ];
 let code=0;
 for(const [value,keys] of axes){
  if(!keys.includes(value))return null;
  code=code*keys.length+keys.indexOf(value);
 }
 return code;
}
function planned(a,coach,format){
  if(format!=='growth-1')return activityDays[a.days]?.length;
  const start=(coach.week-1)*3;
  return [0,1,2].filter(i=>workoutKind(a,(start+i)%7)!=='rest').length;
}
function reviewState(plan){
 if(!plan?.facts?.focus||![version,'growth-1'].includes(plan.format)||!plan.coach)return;
 const {level}=workload(plan.facts,plan.coach);
 const expected=planned(plan.facts,plan.coach,plan.format);
 if(!level||!expected||minutes[plan.facts.time]<10)return;
 const program=variant(plan.facts);
 if(program!==null)return {level,expected,tier:plan.tier||0,program};
}
function advance(plan,prior){
 if(![version,'growth-1'].includes(plan.format)||!plan.facts.focus)return plan;
 const c=plan.coach,a=plan.facts,previous=prior?.training;
 const {level}=workload(a,c);
 const priorCoach={...c,week:c.week-1};
 const expected=planned(a,priorCoach,plan.format);
 const eligible=level>0&&a.reserve==='easy'&&minutes[a.time]>=10&&c.week>1&&
    ['grow','keep'].includes(c.feedback)&&c.done>=Math.max(2,expected);
 let tier=0;
 if(eligible&&prior&&previous?.level===level&&previous.program===variant(a)&&previous.expected===c.done&&
    previous.expected===expected&&c.done===prior.done){
  tier=Math.min(2,previous.tier+(c.feedback==='grow'?1:0));
 }else if(eligible&&!prior&&[1,2].includes(plan.tier)){
  // Reload re-applies the stored tier to clean reconstructed slots exactly once.
  tier=plan.tier;
 }
 const week=plan.week.map(t=>{
  if(!tier||!t.lifts)return t;
  const target=t.lifts.find(l=>l.unit==='次'&&['squat','knee','push','bridge','back','hinge'].includes(l.key));
  if(!target)return t;
  // Do not sacrifice rest, form, or another exercise for a higher number.
  const extra=Math.min(tier,target.sets,Math.floor((t.ceiling*60-t.seconds)/4));
  if(extra<=0)return t;
  const seconds=t.seconds+extra*4;
  const note='上次完成了计划。只在动作熟悉、恢复好且有余力时，'+target.name+
    (extra===1?'最后一组可多做 1 次。':'最后两组每组可多做 1 次。')+'吃力就按原次数或停下，不加重量。';
  return {...t,lifts:t.lifts.map(l=>l===target?{...l,bump:extra}:l),note,seconds,duration:Math.ceil(seconds/60)};
 });
 return {...plan,week,tier:week.some(t=>t.lifts?.some(l=>l.bump))?tier:0};
}
function cardio(a,idx,when,coach,onlyWalk=false){
 const limit=minutes[a.time],pace={short:5,unknown:5,middle:15,long:30}[a.pace]||15;
 const easy=coach.feedback==='ease'||a.aim==='start'||a.base==='new'||pace<10||a.focus&&a.reserve==='few';
 const duration=Math.min(limit,pace,a.base==='new'?10:a.base==='some'?20:30,easy?10:30);
 const slow=duration<10?1:duration===10?2:3,center=duration-2*slow;
 const route=a.place==='out'?'平坦步道':a.place==='gym'?'馆内平地':'家中平地';
 const flow=['先放慢脚步，放松肩颈。','步幅略小，落脚轻，手臂自然前后摆。','先选一段平路，转弯前放慢。','从容易控制的速度开始，走完仍能说完整句话。'];
 // Light preparation belongs to aerobic/regularity goals only. It is
 // already budgeted inside the session. Recovery walks stay uncomplicated.
 const prep=onlyWalk||a.focus?[]:center<6?['back']:['back',idx%2?'hinge':'march'];
 const blocks=prep.map(key=>{
  const [name,pic,,cue]=moves[key];
  const count=key==='march'?'每侧 2 次':'4 次';
  return [name,1,'放慢做 1 组，'+count+'。'+cue+'本分钟余下时间放松，至少休息 30 秒。',pic];
 });
 const minutesWalking=center-blocks.length;
 const intervals=!a.focus&&!easy&&idx%2===1&&minutesWalking>=6;
 const paceCue=intervals?'稍快走 2 分钟、轻松走 1 分钟，交替至本段结束。':
  ['保持自然步幅，肩膀放松，速度以能交谈为准。','脚掌轻落，转弯先减速，保持能说话的节奏。','直立看前方，双臂自然摆，不用刻意迈大步。','保持舒适速度，每次换方向时留意呼吸。'][idx];
 return {kind:'pace',rest:false,when,title:intervals?'夹背与变速走':a.focus?'恢复性健走':onlyWalk?'轻松走':prep.includes('march')?'提膝与健走':prep.includes('hinge')?'屈髋与健走':'夹背与轻松走',duration,pic:a.place==='out'?31:3,
  segments:[['热身',slow,'在'+route+'慢走，'+flow[idx]],...blocks,['主段',minutesWalking,paceCue],['放松',slow,'逐渐放慢，等呼吸平稳再结束。']],
  why:'全程以能完整说话为准。'+(a.noise==='quiet'?'脚掌轻放，不跳跃。':'步速放在舒适范围内。'),note:'感觉吃力就缩短或停下，不追赶时间。',detail:stop,
  prep:blocks.map(([name])=>name),brief:route+'，'+(blocks.length?'准备动作：'+blocks.map(([name])=>name).join('、')+'。':'')+(intervals?'快慢交替':'匀速行走')+'，以能完整说话为准。'};
}
function strength(a,idx,when,coach,pick){
 const {level,softer}=workload(a,coach);
 const outdoor=a.place==='out',short=minutes[a.time]===5;
 const ceiling=Math.min(minutes[a.time],level===0?(softer?10:15):level===1?20:30);
 const gear=level>0&&!short?a.gear:'body';
 const beginner=level===0,firm=level===2&&!short;
 const pull=gear==='bell'?'row':gear==='band'?'band':'back';
 const press=outdoor?'back':beginner?'wall':firm&&idx!==1?'push':'knee';
 const basic=beginner?(outdoor?'shallow':'chair'):gear==='bell'&&firm?'goblet':'squat';
 const leg=idx===0?basic:beginner?'squat':idx===1?'split':firm?'reverse':'squat';
 const core=outdoor?'march':beginner?'bug':idx===1?(firm&&a.reserve==='easy'?'sit':'bug'):'plank';
 const hinge=outdoor||idx===1?'hinge':'bridge';
 const upper=a.focus==='upper',lower=a.focus==='legs';
 const first=upper||!lower&&idx===1;
 // The user can only fit two movements in five minutes. Rotate the pair
 // rather than squeezing a long routine into a short window.
 const main=first?[press,leg]:[leg,press];
 if(short&&idx===1)main[first?0:1]=pull;
 if(short&&idx===2)main[lower?0:1]=lower?hinge:core;
 let secondary=idx===1?[pull,core,hinge]:idx===2?['hinge',pull,'bug']:[core,pull,hinge];
 if(upper)secondary=[pull,idx===2?'bug':core,hinge];
 if(lower)secondary=[hinge,idx===2?'bug':core,pull];
 if(outdoor)secondary=['hinge','march',idx?'squat':beginner?'march':'split'];
 if(pick&&!outdoor){
  // Second safe option changes the accessory emphasis, not the recovery budget.
  const alternate=beginner?'march':core==='plank'&&idx===0?'bug':'plank';
  secondary=upper?[pull,hinge,alternate]:lower?[hinge,pull,alternate]:[pull,alternate,hinge];
 }
 const keys=[...new Set([...main,...secondary])].filter(x=>!beginner||!['split','reverse','sit'].includes(x));
 const n=Math.min(keys.length,short?2:ceiling<=10?3:ceiling<20?4:5);
 const warm=short?90:ceiling<=10?150:ceiling<20?210:300;
 const cool=short?45:ceiling<=10?60:120;
 const rest=short?60:firm&&a.aim==='strength'?90:ceiling>=20?75:60;
 const base=Math.max(4,(beginner?6:level===1?8:10)-(softer?2:0)-(a.aim==='strength'&&level?1:0)-
     (level&&a.reserve==='right'?1:0));
 const lifts=keys.slice(0,n).map(key=>{
  const [name,pic,area,cue,scale,unit='次']=moves[key];
  const reps=unit==='秒'?[10,15,a.reserve==='right'?20:25][level]:unit==='侧'?Math.max(3,Math.ceil(base/2)):
     key==='push'||key==='sit'?Math.max(5,base-3):base;
  return {key,name,pic,area,cue,scale,unit,reps,sets:1,bump:0};
 });
 const seconds=t=>t.unit==='秒'?t.reps:t.reps*(t.unit==='侧'?8:4);
 const budget=ceiling*60;
 const cost=()=>warm+cool+lifts.reduce((s,t)=>s+t.sets*(seconds(t)+rest)+10,0)-rest;
 // For a combined goal, keep at least one day with an unhurried aerobic
 // finish. Rest after the last set is included before the walk begins.
 const finish=a.aim==='mix'&&ceiling>=20&&(idx===1||a.days==='one');
 const aerobic=finish?(ceiling===30?5:3):0;
 const allowance=budget-(finish?60*aerobic+rest:0);
 while(lifts.length>2&&cost()>allowance)lifts.pop();
 const max=level===0?1:level===1?2:3;
 const priority=upper?[press,pull]:lower?[leg,hinge]:main;
 const order=[...lifts].sort((one,two)=>Number(priority.includes(two.key))-Number(priority.includes(one.key)));
 for(let set=2;set<=max;set++)for(const lift of order){
  if(lift.sets!==set-1)continue;
  lift.sets++;
  if(cost()>allowance)lift.sets--;
 }
 const left=budget-cost()-rest;
 const walk=a.aim==='mix'&&left>=120?Math.floor(left/60):0;
 const total=cost()+(walk?rest+60*walk:0);
 const labels={squat:'深蹲',push:'俯卧撑',split:'弓步',plank:'平板',bridge:'臀桥',knee:'跪姿推撑',
  sit:'仰卧起坐',back:'夹背',row:'划船',goblet:'杯式深蹲',bug:'核心',hinge:'髋屈伸',band:'拉带',
  reverse:'后撤弓步',march:'提膝',chair:'坐站',wall:'靠墙推撑',shallow:'浅蹲'};
 const title=lifts.slice(0,2).map(t=>labels[t.key]).join('与');
 const caption=title.length<=6?title:title.replace('后撤弓步','弓步').replace('杯式深蹲','深蹲').replace('跪姿推撑','跪姿推').replace('靠墙推撑','靠墙推');
 const warmCue=outdoor?'选平坦防滑处，轻松走动，轻绕肩，做小幅屈髋。':
  short?'轻步走动，活动肩和髋。身体还没热开就只热身。':
  ['先慢走，再活动肩和髋，用小幅度徒手预演第一个动作。','慢走后轻绕肩。分开双脚，缓慢左右移重心，先找到平衡。','小步走热身。交替向后点地，再做几次轻柔的屈髋。'][idx];
 const why=(level===0?'用轻松幅度熟悉动作，每组保留至少 3 次余力。':
   '每组结束时应还能稳稳做 2 至 3 次。'+(lifts.some(l=>l.unit==='秒')?'支撑时腰背一旦不稳就停。':'动作变形就提前结束。'))+
  (a.noise==='quiet'?'落脚轻，不跳跃。':'')+(short?'时间短，只熟悉动作，不做高强度组。':'');
 const note=softer?'这次先减量，没做完的组不补。':
  ['休息不够就延长，时间到了少做一组，不赶速度。','左右分开计次。两边不一样稳时，按较吃力那侧能做好的次数练。','回看最后一组是否和第一组一样稳。动作已经吃力，下次先减量。'][idx];
 const tempo=!softer&&idx===1&&!lifts.some(l=>l.unit==='侧')?'动作还原时放慢速度，保持自然呼吸。不要为了完成次数而加快动作。':note;
 const brief=lifts.map(t=>t.name+' '+t.sets+'组×'+t.reps+(t.unit==='侧'?'次/侧':t.unit)).join('、');
 return {kind:'strength',when,title,caption,pic:lifts[0].pic,lifts,warm,warmCue,cool,restSeconds:rest,walk,seconds:total,ceiling,
  duration:Math.ceil(total/60),why,note:tempo,detail:stop,brief:brief+'，组间'+rest+'秒。'+(walk?'末尾轻松走动。':'')+why};
}
// A phone-only adjustment never changes the stored model receipt or a future day.
function today(t,facts,mode){
 if(t.rest)return t;
 if(mode==='complete'||mode==='recover'&&t.lifts){
  const completed=mode==='complete';
  return {kind:'rest',when:'恢复日',rest:true,pic:2,moveMode:mode,title:completed?'今天已经练过':'力量训练后恢复',
   why:completed?'日记已记录今天的训练，不再安排第二次。':'昨天已经做过力量训练，今天给肌肉恢复时间。',
   note:'不用把这一节挤到明天。恢复好后，按原来的日期继续。'};
 }
 if(mode!=='light'&&mode!=='brief')return t;
 const a={...facts,time:'five'};
 const coach={week:1,done:0,feedback:'ease'};
 // A tired day favors gentle movement, never a second workout or an
 // automatic step up. A shorter window can keep two simple movements.
 const session=mode==='light'||t.segments?cardio({...a,pace:'short'},0,t.when,coach,mode==='light'):strength(a,0,t.when,coach,0);
 return {...session,moveMode:mode,adjustment:mode==='light'?'日记显示今天需要轻一点。只轻松走动，感觉累就休息。':'今天留出的时间较短。只做短版，不赶原来的组数。'};
}
function train(a,d,coach,pick){
 const idx=activityDays[a.days].indexOf(d),kind=workoutKind(a,d);
 const when={wake:'起床后',day:'白天空档',night:'晚上',any:'有空时'}[a.window];
 if(kind==='strength')return strength(a,idx,when,coach,pick);
 if(kind==='pace')return cardio(a,idx,when,coach);
 const next=activityDays[a.days].find(n=>n>d);
 const follow=next===undefined?'今天留给恢复，下一次按安排开始。':(next===d+1?'明天':(next-d)+' 天后')+'是下一次计划。';
 const notes=['','留意昨天用力的部位。如果走路或上下楼仍受影响，下一次先延后。','看看睡醒后是否还感觉疲惫。没有恢复好就多休息。','回想上一回结束时的余力，记下哪个动作最先变得不稳。','今天不补做落下的组数。按平时作息休息。','为下次留足准备时间。如果仍有明显不适就暂停。','回顾近期实际完成的训练，记录最后一组是否从容。'];
 return {kind:'rest',when:'恢复日',rest:true,pic:[2,9,10,11,2,9,10][d],title:'休息',why:notes[d],note:follow,brief:'恢复日，不安排动作。'};
}

// A short, structured menu keeps the numeric prescription out of free text.
// Within an eligible session the model may rank complete, compatible choices.
function prepare(module,answers,coach){
 check(['move','skin','food'].includes(module));
 const info=Q.flow(module,answers);
 check(info.state==='ready');
 const {facts}=info;
 shape(answers,Object.keys(facts));
 const labels={},keys=[];
 for(const q of Q.questions[module]){
  if(!Object.hasOwn(facts,q.key))continue;
  check(facts[q.key]===answers[q.key]);
  if(q.key==='adult'||q.key==='risk')continue;
  keys.push(q.key);labels[q.key]=[q.title,Q.describe(q,facts[q.key])];
 }
 const preferences=A.cleanCoach(module,coach);
 const pools=Array.from({length:7},(_,d)=>{
  const a=Q.daily(module,facts,d);
  if(module==='skin')return [skinDay(a,d,Q.has(facts.aim,'calm'))];
  if(module==='food'){
   const main=mealDay(a,d,0);
   // Vary within the day without overlapping adjacent days' menus.
   if(Q.has(facts.limit,'some'))return [main];
   const alt=mealDay(a,d,3);
   return alt.brief===main.brief?[main]:[main,alt];
  }
  const first=train(a,d,preferences,0);
  if(!first.lifts||first.lifts.length<3||a.place==='out')return [first];
  const second=train(a,d,preferences,1);
  return first.brief===second.brief?[first]:[first,second];
 });
 return {module,facts,labels,keys,pools,coach:preferences,program:true,...(Q.multiple(facts)?{daily:Q.schedule(module,facts)}:{})};
}
function parseRequest(input){
 shape(input,['version','purpose','module','requestId','answers','coach']);
 check(input.version===version&&input.purpose===purpose&&typeof input.requestId==='string'&&/^[a-f0-9]{32}$/.test(input.requestId));
 return prepare(input.module,input.answers,input.coach);
}
function local(module,answers,coach){
 const ctx=prepare(module,answers,coach);
 return {facts:ctx.facts,coach:ctx.coach,source:'local',format:version,week:ctx.pools.map(([first])=>first)};
}
const api=Object.freeze({version,purpose,prepare,parseRequest,slot:A.slot,local,workoutKind,reviewState,advance,today});
if(node)module.exports=api;else root.AydewProgram=api;
})(globalThis);
