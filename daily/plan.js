/* A small on-device planner. No anthropometrics, names, network calls or API keys.
 * Select complete meals under portion constraints, then learn from deliberate
 * selections on this device. Never infer a physiological change from a check. */
(() => {
'use strict';
const preferenceKey='become-fit:servings:v1';
const planKey='list13';
const known=id=>id==='move'||id==='food';
const defaultCode='0000';
const valid=code=>typeof code==='string'&&/^[012][012][012][01]$/.test(code);
let code=defaultCode;
try{const saved=localStorage.getItem(preferenceKey);if(valid(saved))code=saved}catch{}
function accept(route){
 // A private entry can carry four coarse portion/style choices in the fragment.
 // They never include measurements. Consume once, before building history.
 const m=/^(food|move)~(\d{4})$/.exec(route);
 if(!m||!valid(m[2]))return route;
 code=m[2];
 try{localStorage.setItem(preferenceKey,code)}catch{}
 return m[1];
}
const prep=['混合','外食','在家'];
function profile(c=code){
 return {code:c,goal:[80,90,100][+c[0]],place:prep[+c[1]],flavour:['simple','milk','cocoa'][+c[2]],push:c[3]==='1'};
}
const label=i=>['早餐','午餐','晚餐'][i];
const count=p=>p?p.checks.filter(Boolean).length:0;
const names={food:'三餐',move:'运动'};
const value=n=>(n*5/100).toFixed(2);
const meals=[];
const foodById=new Map(),moveById=new Map();
// The grams refer to edible cooked portions unless labelled dry.
// Protein estimates are rounded menu estimates, not measured intake.
function meal(id,group,protein,tags,lineA,lineB,detail){
 const item={id,group,protein,tags:tags.split(' '),lines:[lineA,lineB],detail};
 meals.push(item);foodById.set(id,item);
}
// Tags describe a menu item, never a user. First tag is the main protein.
meal('b1','am',27,'milk oats fruit home','燕麦 60 克 · 纯牛奶 300 毫升','鸡蛋 1 个 · 香蕉 1 根 · 坚果 15 克','燕麦称干重。热牛奶泡软燕麦，把香蕉切片拌进去，另配水煮蛋。');
meal('b2','am',27,'milk wheat fruit out','全麦面包 3 片 · 纯牛奶 300 毫升','鸡蛋 1 个 · 橙子 1 个 · 坚果 15 克','面包每片约 30 克。选原味坚果，鸡蛋选白煮蛋。');
meal('b3','am',26,'milk cocoa wheat out','全麦馒头 1 个 · 牛奶 300 毫升','鸡蛋 1 个 · 香蕉 1 根 · 核桃 15 克','馒头约 120 克。喜欢巧克力口感，可在牛奶里搅入 1 小勺无糖可可粉。');
meal('b4','am',26,'soy wheat fruit out','杂粮馒头 1 个 · 豆浆 350 毫升','鸡蛋 1 个 · 苹果 1 个 · 坚果 15 克','选无糖豆浆和约 120 克的杂粮馒头，搭配白煮蛋。');
meal('b5','am',28,'yogurt oats fruit home','原味酸奶 250 克 · 燕麦 70 克','鸡蛋 1 个 · 蓝莓 1 盒 · 坚果 15 克','小盒蓝莓约 125 克。用即食燕麦，克数按干重。酸奶按普通原味估算。');
meal('b6','am',29,'milk cocoa oats home','可可燕麦 65 克 · 纯牛奶 300 毫升','鸡蛋 1 个 · 苹果 1 个 · 花生 15 克','用干燕麦加 1 小勺无糖可可粉，倒入热牛奶泡开。另配水煮蛋。');
meal('b7','am',25,'milk corn fruit out','玉米 1 根 · 牛奶 300 毫升','鸡蛋 1 个 · 红薯 1 个 · 坚果 20 克','选中等大小的熟玉米和约 150 克的小红薯，搭配白煮蛋。');
meal('b8','am',28,'soy oats fruit home','燕麦 65 克 · 豆浆 350 毫升','鸡蛋 1 个 · 香蕉 1 根 · 核桃 20 克','豆浆选煮熟的无糖豆浆，用它泡开即食燕麦。燕麦按干重。');
meal('b9','am',30,'milk wheat fruit out','全麦面包 3 片 · 鲜奶 300 毫升','鸡蛋 1 个 · 苹果 1 个 · 花生 20 克','面包每片约 30 克，可夹入切片的熟鸡蛋。花生选原味。');
// Lunch and dinner include the staple, main protein and vegetables.
// Fish and poultry estimates use cooked edible weights, no bone or skin.
meal('m1','both',33,'chicken rice out','去皮鸡腿肉 80 克 · 米饭 1 碗','清炒时蔬 2 拳 · 橙子 1 个','点鸡腿饭，加一份青菜。肉按去骨后的熟重，酱汁另放。');
meal('m2','both',31,'fish rice out','清蒸鱼肉 90 克 · 米饭 1 碗','炒青菜 2 拳 · 橘子 2 个','点清蒸鱼和两小份蔬菜。鱼肉重量不含鱼骨，蔬菜可以一深一浅。');
meal('m3','both',32,'beef rice out','瘦牛肉 80 克 · 杂粮饭 1 碗','西兰花 2 拳 · 猕猴桃 1 个','可点西兰花牛肉配杂粮饭，菜少时另加一小份时蔬。');
meal('m4','both',31,'bean rice home','北豆腐 200 克 · 杂粮饭 1 碗','番茄青菜 2 拳 · 原味酸奶 150 克','用番茄和北豆腐一起炖，再拌入青菜。豆腐按约 8 克蛋白质每 100 克估算。');
meal('m5','both',34,'shrimp rice home','熟虾仁 100 克 · 米饭 1 碗','炒西兰花 2 拳 · 橙子 1 个','虾仁彻底加热至熟，配西兰花和米饭。克数不含虾壳。');
meal('m6','both',32,'pork rice out','瘦肉丝 80 克 · 米饭 1 碗','蒜蓉生菜 2 拳 · 苹果半个','点青椒肉丝和生菜。克数指挑出来的熟瘦肉量，青椒另算。');
meal('m7','both',34,'chicken noodles out','鸡丝 75 克 · 汤面 1 大碗','小青菜 2 拳 · 橘子 2 个','面条熟重约 260 克。点鸡丝面，多加青菜，汤按口味少喝。');
meal('m8','both',30,'bean rice out','家常豆腐 180 克 · 米饭 1 碗','清炒时蔬 2 拳 · 酸奶 180 克','点家常北豆腐，加一份青菜和一小杯原味酸奶。豆腐按可食部分计算。');
meal('m9','both',32,'fish rice home','煎三文鱼 100 克 · 杂粮饭 1 碗','芦笋蘑菇 2 拳 · 橘子 1 个','用少量油把三文鱼煎熟，蘑菇与芦笋一起炒熟。');
meal('m10','both',34,'beef noodles out','牛肉 75 克 · 番茄面 1 大碗','绿叶菜 2 拳 · 猕猴桃 1 个','面条熟重约 260 克。点番茄牛肉面，多加青菜。肉量不够可单加。');
meal('m11','both',33,'pork rice home','里脊肉 80 克 · 杂粮饭 1 碗','彩椒木耳 2 拳 · 梨半个','里脊切丝，与彩椒木耳一起炒熟。木耳用新鲜泡发的。');
meal('m12','both',32,'chicken rice home','鸡胸肉 75 克 · 米饭 1 碗','香菇青菜 2 拳 · 苹果半个','鸡胸肉切片，与香菇分开炒熟，最后加青菜拌匀。');
meal('m13','both',34,'fish rice out','烤鲈鱼肉 100 克 · 米饭 1 碗','清炒时蔬 2 拳 · 小橘子 2 个','优先选少酱的熟鱼肉。食堂没有鲈鱼时，可选同量清蒸白肉鱼。');
meal('m14','both',32,'shrimp rice out','白灼虾仁 90 克 · 杂粮饭 1 碗','清炒菜心 2 拳 · 橙子 1 个','点一份白灼虾，去头壳后取约 90 克虾仁。另配菜心和杂粮饭。');
meal('m15','both',32,'bean rice home','北豆腐 200 克 · 米饭 1 碗','炒青菜 2 拳 · 纯牛奶 200 毫升','用少量油将北豆腐煎至两面金黄，搭配炒青菜。牛奶也可以留到餐间喝。');
meal('m16','both',34,'beef rice home','炖牛肉 85 克 · 米饭 1 碗','炒油麦菜 2 拳 · 橘子 1 个','番茄炖瘦牛肉，牛肉按熟重。再配一盘油麦菜。');
meal('m17','both',33,'chicken rice out','白切鸡肉 80 克 · 杂粮饭 1 碗','香菇青菜 2 拳 · 苹果半个','点白切鸡和一份青菜。去骨去皮后取约 80 克，蘸汁另放。');
meal('m18','both',32,'fish rice home','蒸鳕鱼肉 95 克 · 米饭 1 碗','番茄西兰花 2 拳 · 猕猴桃 1 个','鱼肉彻底蒸熟，克数不含骨。番茄和西兰花用少量油炒熟。');

function drill(id,title,dose,cue,detail){
 moveById.set(id,{id,title,lines:[dose,cue],detail});
}
drill('warm','原地踏步','6 分钟','先慢后快，轻轻摆臂','先慢走 3 分钟，再逐渐加快脚步，配合摆臂和肩部绕环。身体微热即可。');
drill('chair','椅子坐站','2 组 × 8 次','稳住膝盖，慢慢坐下','选稳固、无轮的椅子，靠墙摆放。双脚踩实，身体稍前倾，站直再慢慢坐回去。组间休息约 1 分钟。');
drill('chair5','椅子坐站','1 组 × 5 次','用稳固的椅子，必要时扶稳','椅子靠墙，双脚踩实。身体稍前倾，慢慢站直再坐下。需要时可用双手帮助起身。');
drill('push','俯卧撑','2 组 × 10 次','身体保持一条直线，留点余力','双手略宽于肩，在防滑地面上屈肘下放，再平稳推起。组间休息约 1 分钟，动作开始变形就停。');
drill('wall','靠墙俯卧撑','2 组 × 8 次','掌心贴墙，控制身体靠近墙面','离墙约一臂远，双手与胸部同高。脚跟踩实，缓慢屈肘再推开墙面。组间休息约 1 分钟。');
drill('wall5','靠墙俯卧撑','1 组 × 5 次','身体伸直，缓慢屈肘','离墙约一臂远，掌心与胸部同高，弯曲手肘靠近墙面，再慢慢推回。');
drill('hip','站姿后抬腿','每侧 2 组 × 5 次','双手扶稳，腰背不后仰','扶着稳固的椅背，身体保持直立。慢慢向后抬起一条腿，臀部发力，停一下后放下，换边练习。');
drill('side','扶椅侧抬腿','每侧 1 组 × 5 次','脚尖向前，小幅度抬腿','扶住稳固的椅背，脚尖朝前。抬腿时保持骨盆稳定，慢慢放下，左右交替。');
drill('lift','扶椅提踵','2 组 × 8 次','双手扶稳，慢起慢落','双脚平行，扶住牢固的椅背，踮起脚跟，再慢慢落下。组间休息约 1 分钟。');
drill('bird','四点支撑伸展','左右各 5 次','对侧手脚伸开，腰背保持平稳','在稳固防滑的软垫上用双手双膝支撑。先试着抬一只手，稳定后再伸出对侧腿。缓慢收回，换边。手腕或膝盖不舒服可改轻松走。');
drill('walkin','慢走热身','3 分钟','在屋里走开，逐渐加快脚步','留出平整的通道。先轻松走，再按舒适的节奏慢慢加速。');
drill('walk','室内快走','10 分钟','步子轻快，仍能说完整句子','在家来回走或原地走，脚步放轻，不用跳。呼吸明显急促时就放慢。');
drill('walk12','室内快走','12 分钟','稳住呼吸，不用追求速度','可以原地走，也可以在平整的室内路线来回走。以能正常说话为准。');
drill('slow','轻松走一走','5 分钟','步幅放小，按舒适的速度走','家里找一段平整的通道，或在原地放松走，按自己的节奏呼吸。');
drill('cool','放松慢走','3 分钟','逐渐放慢，让呼吸恢复平稳','慢慢减速，放松双肩和手臂。呼吸还没恢复时可以多放松一会儿。');

const serial=iso=>Date.parse(iso+'T00:00:00Z')/86400000;
function random(iso,id){
 let x=serial(iso)+19;
 for(const ch of id)x=Math.imul(x^ch.charCodeAt(0),16777619);
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
 return ((x^(x>>>16))>>>0)/4294967296;
}
function parse(kind,row){
 if(!known(kind)||!row?.fields?.[planKey])return null;
 try{
  const q=JSON.parse(row.fields[planKey]);
  if(!Array.isArray(q)||q.length!==6)return null;
  const [c,ids,bits,replaced,avoided,mode]=q;
  if(!valid(c)||!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||
   ![bits,replaced].every(x=>Number.isInteger(x)&&x>=0&&x<=7)||
   !Array.isArray(avoided)||avoided.length>6||!avoided.every(a=>foodById.has(a)))return null;
  if(kind==='food'){
   if(mode!=='meal'||!ids.every((id,i)=>foodById.get(id)?.group===(i?'both':'am')))return null;
  }else if(!ids.every(id=>moveById.has(id))||!['strength','walk','light'].includes(mode))return null;
  return {kind,code:c,ids,checks:ids.map((_,i)=>!!(bits&(1<<i))),replaced,avoided,mode};
 }catch{return null}
}
function pack(p){
 const bits=p.checks.reduce((n,x,i)=>n+(x?1<<i:0),0);
 return JSON.stringify([p.code,p.ids,bits,p.replaced,p.avoided,p.mode]);
}
function recent(iso,kind){
 const records=[];
 for(let i=1;i<=14;i++){
  try{
   const r=parse(kind,Daybook.get(Daybook.shift(iso,-i))[kind]);
   if(r)records.push({...r,age:i});
  }catch{/* Unreadable dates are preserved. */}
 }
 return records;
}
// A Beta-Bernoulli preference model per meal and ingredient family.
// Positive observations are deliberate replacements, not "ate everything".
// Replaced items supply negative observations. No negative signal for an
// unreported meal. Shrink sparse histories toward a neutral prior.
function model(history,p){
 const evidence=new Map(),recentPenalty=new Map();
 function train(id,positive,w){
  const a=foodById.get(id);
  if(!a)return;
  for(const f of [id,...a.tags.slice(0,2)]){
   const v=evidence.get(f)||[1,1];v[positive?0:1]+=w;evidence.set(f,v);
  }
 }
 for(const r of history){
  const w=Math.pow(.9,r.age-1);
  r.ids.forEach((id,i)=>{
   if(r.replaced&(1<<i))train(id,true,w);
   if(r.age<5&&r.checks[i])recentPenalty.set(id,(recentPenalty.get(id)||0)+(5-r.age)*.64);
  });
  for(const id of r.avoided)train(id,false,w);
 }
 function preference(f){
  const v=evidence.get(f);
  return v?v[0]/(v[0]+v[1])-.5:0;
 }
 return m=>{
  const taste=preference(m.id)*4+preference(m.tags[0])*2+preference(m.tags[1]);
  const place=p.place==='混合'?m.group==='am'?'home':'out':p.place==='在家'?'home':'out';
  return taste-(recentPenalty.get(m.id)||0)+(m.tags.includes(place)?1.35:0)+
    (m.tags.includes(p.flavour) ? .86 : 0);
 };
}
// Vary only the cooked protein, never remove a meal or shrink its staple.
// g protein per 100 g, rounded. A normal menu stays close to the requested
// planning band even after swapping any one of its meals.
function serving(m,p){
 if(p.goal===90||m.group==='am')return m;
 const density={pork:28,beef:28,shrimp:25,chicken:29,fish:24,bean:8}[m.tags[0]];
 const grams=5*Math.round((p.goal-90)*10/density);
 const lines=m.lines.slice();
 lines[0]=lines[0].replace(/(\d+) 克/,(_,n)=>(Number(n)+grams)+' 克');
 return {...m,lines,protein:Math.round(m.protein+grams*density/100)};
}
function rankMeals(iso,p,history){
 const score=model(history,p);
 return meals.map(m=>({...serving(m,p),score:score(m)+random(iso,m.id)*2.35}));
}
function compatible(a,b){
 return a.tags[0]!==b.tags[0]&&!(a.tags.includes('noodles')&&b.tags.includes('noodles'));
}
function menu(iso,p,history){
 const ranked=rankMeals(iso,p,history);
 const am=ranked.filter(x=>x.group==='am'), mains=ranked.filter(x=>x.group==='both');
 let best=-Infinity,ids;
 for(const a of am)for(const b of mains)for(const c of mains){
  if(!compatible(b,c))continue;
  const sum=a.protein+b.protein+c.protein;
  const score=a.score+b.score+c.score-.17*Math.abs(sum-p.goal)+
   .7*random(iso,b.id+'/'+c.id)+(.33*(b.tags[0]==='bean'||c.tags[0]==='bean'));
  if(score>best){best=score;ids=[a.id,b.id,c.id]}
 }
 return {ids,mode:'meal'};
}
function training(iso,p,history){
 const day=new Date(iso+'T12:00:00').getDay();
 const earlier=history.filter(r=>r.age<=7&&count(r)===3);
 const strengthDays=earlier.filter(r=>r.mode==='strength');
 const recover=history.some(r=>r.age===1&&r.mode==='strength'&&count(r)>0);
 if([2,4,6].includes(day)&&!recover){
  let ids=['warm','chair',p.push?'push':'wall'];
  if(day===4)ids=['warm','hip','bird'];
  if(strengthDays.length>1&&day===6)ids=['warm','lift',p.push?'push':'wall'];
  return {ids,mode:'strength'};
 }
 const ready=earlier.filter(x=>x.mode==='walk').length>=3;
 return {ids:['walkin',day===0?'slow':ready?'walk12':'walk','cool'],mode:day===0?'light':'walk'};
}
function build(iso,kind,row){
 const saved=parse(kind,row);
 if(saved)return saved;
 const p=profile(),history=recent(iso,kind);
 const chosen=kind==='food'?menu(iso,p,history):training(iso,p,history);
 return {kind,code:p.code,...chosen,checks:[false,false,false],replaced:0,avoided:[]};
}
function rows(plan){
 return plan.ids.map((id,i)=>plan.kind==='food'?{...serving(foodById.get(id),profile(plan.code)),title:label(i)}:moveById.get(id));
}
function alternatives(iso,plan,i){
 if(i<0||i>2||plan.checks[i]||plan.kind!=='food')return [];
 const options=rankMeals(iso,profile(plan.code),recent(iso,'food'));
 const other=foodById.get(plan.ids[i===1?2:1]);
 const sum=rows(plan).reduce((n,r,index)=>index===i?n:n+r.protein,0);
 for(const x of options)x.score-=Math.abs(sum+x.protein-profile(plan.code).goal)*.12+(plan.avoided.includes(x.id)?4:0);
 return options.filter(x=>x.group===(i?'both':'am')&&!plan.ids.includes(x.id)&&(!i||compatible(x,other)))
  .sort((a,b)=>b.score-a.score);
}
function replace(plan,i,id){
 const next={...plan,ids:plan.ids.slice(),checks:plan.checks.slice()};
 if(plan.checks[i]||![0,1,2].includes(i))return next;
 if(plan.kind==='food'){
  if(foodById.get(id)?.group!==(i?'both':'am')||plan.ids.includes(id))return next;
  next.avoided=[...new Set([plan.ids[i],...plan.avoided])].filter(v=>v!==id).slice(0,6);
  next.replaced|=1<<i;next.ids[i]=id;
 }else{
  const easier={warm:'warm',chair:'chair5',hip:'side',lift:'side',push:'wall5',wall:'wall5',bird:'wall5',walk:'slow',walk12:'slow'};
  if(easier[plan.ids[i]])next.ids[i]=easier[plan.ids[i]];
 }
 return next;
}
function lighten(plan){
 if(plan.kind!=='move')return plan;
 if(!count(plan))return {...plan,ids:['walkin','slow','cool'],mode:'light'};
 return [0,1,2].reduce((p,i)=>replace(p,i),plan);
}
const metrics=(p)=>p?.kind==='food'?rows(p).reduce((n,m)=>n+m.protein,0):0;
window.DailyPlanner=Object.freeze({accept,known,profile,planKey,names,value,parse,pack,count,build,rows,metrics,alternatives,replace,lighten});
})();
