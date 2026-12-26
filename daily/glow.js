/* Visual feedback follows a successful write. It never changes a score. */
(() => {
'use strict';
const el=name=>document.getElementById(name);
const sheet=el('finale'),field=el('stardust'),mountain=sheet.querySelector('.light-scene');
const flare=sheet.querySelector('.light-flare'),text=sheet.querySelector('.reward');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,PI,pow,max,min}=Math;
const clamp=n=>min(1,max(0,n));
function ease(a,b,t){
 const u=clamp((t-a)/(b-a));return u*u*(3-2*u);
}
const seconds=3.8;
let clock=0,readyTimer=0,sparkFrame=0,sparks=[],sprite,peak,focusBefore,overflow='',frame=0;
let poster,preloaded=false;
function prepare(){
 if(preloaded||reduced.matches)return;
 preloaded=true;
 poster=new Image();poster.decoding='async';poster.fetchPriority='low';
 poster.src='../assets/alpine.webp?v=4';
}
function dotSprite(){
 const bitmap=document.createElement('canvas');
 bitmap.width=bitmap.height=48;
 const p=bitmap.getContext('2d'),g=p.createRadialGradient(24,24,0,24,24,24);
 g.addColorStop(0,'#fff9d0');g.addColorStop(.15,'#f7bb4c');
 g.addColorStop(.28,'#d48c39dc');g.addColorStop(.65,'#faad452b');g.addColorStop(1,'#ffcb5400');
 p.fillStyle=g;p.fillRect(0,0,48,48);return bitmap;
}
function stopSparks(){
 cancelAnimationFrame(sparkFrame);sparkFrame=0;sparks.length=0;
 if(!field.hidden){field.hidden=true;field.width=field.height=0}
}
function paintSparks(now){
 const ctx=field.getContext('2d');
 if(!ctx||reduced.matches||document.hidden)return stopSparks();
 const w=field.clientWidth,h=field.clientHeight;
 const dpr=min(devicePixelRatio||1,2,Math.sqrt(1200000/max(1,w*h)));
 if(field.width!==Math.round(w*dpr)||field.height!==Math.round(h*dpr)){
  field.width=Math.round(w*dpr);field.height=Math.round(h*dpr);
 }
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
 sparks=sparks.filter(s=>now-s.birth<s.life);
 for(const s of sparks){
  const t=(now-s.birth)/s.life;if(t<0)continue;
  const p=1-pow(1-t,2.6);
  const x=s.x+s.dx*p,y=s.y+s.dy*p+s.gravity*t*t;
  const size=s.r*(1-t*.52);
  ctx.globalAlpha=clamp(s.lum*ease(0,.09,t)*(1-ease(.22,1,t))*(.9+.1*cos(17*t+s.dx)));
  ctx.drawImage(sprite,x-size,y-size,size*2,size*2);
 }
 ctx.globalAlpha=1;
 if(sparks.length)sparkFrame=requestAnimationFrame(paintSparks);else stopSparks();
}
function sparkle(button){
 if(reduced.matches)return;
 const now=performance.now(),seal=button.querySelector('.seal').getBoundingClientRect();
 if(!sprite)sprite=dotSprite();
 field.hidden=false;
 for(let i=0;i<52;i++){
  const a=2*PI*Math.random(),r=16+Math.random()**1.7*55;
  sparks.push({birth:now+Math.random()*102,life:490+Math.random()*550,
   x:seal.x+seal.width*.5+cos(a)*11,y:seal.y+seal.height*.5+sin(a)*11,
   dx:r*cos(a),dy:r*sin(a)-18,gravity:13+Math.random()*18,r:1.7+Math.random()**2*5.1,lum:.36+Math.random()*.6});
 }
 button.querySelectorAll('.ink').forEach((ink,l)=>{
  const box=ink.getBoundingClientRect();
  for(let i=0;i<21;i++){
   const u=i/21;
   sparks.push({birth:now+50+65*l+410*(1-pow(1-u,.36)),life:200+Math.random()*450,
    x:box.x+box.width*u,y:box.y+box.height/2,dx:Math.random()*11+2,dy:-2-Math.random()**2*20,
    gravity:Math.random()*12,r:1.25+Math.random()*2.5,lum:.28+Math.random()*.44});
  }
 });
 if(!sparkFrame)sparkFrame=requestAnimationFrame(paintSparks);
}
function dismiss(){
 clearTimeout(readyTimer);readyTimer=0;
 cancelAnimationFrame(frame);frame=0;
 peak?.destroy();peak=null;
 if(sheet.hidden)return;
 sheet.hidden=true;
 el('book').inert=false;
 document.body.style.overflow=overflow;
 if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
 focusBefore=null;
}
function cancel(){
 dismiss();stopSparks();
}
function show(kind,count,when='今日'){
 if(document.hidden||!sheet.hidden)return;
 stopSparks();
 focusBefore=document.activeElement;overflow=document.body.style.overflow;
 const all=count===6;
 const title=all?'饮食与运动都完成了':kind==='food'?'三餐已完成':'运动已完成';
 const g=window.AydewGoal?.read();
 sheet.classList.toggle('has-path',!!g);
 const score=g?Number((g.progress*100).toFixed(1))+'%':DailyPlanner.value(count);
 el('awardTitle').textContent=title;
 el('awardUnits').textContent=g?'七日计划进度'+(g.target>g.start?' · 计划分 '+g.value.toFixed(2):''):when+'行动值 · 已完成 '+count+' 项';
 sheet.setAttribute('aria-label',title+'，'+(g?'七日计划进度 ':when+'行动值 ')+score+'，轻触返回');
 sheet.hidden=false;el('book').inert=true;document.body.style.overflow='hidden';
 sheet.focus({preventScroll:true});
 const calm=reduced.matches;
 // Align the canvas blossom with the summit in the 1:2 still, including
 // shorter Safari viewports where a center crop would move it off the ridge.
 let width=0,height=0;
 function fitScene(){
  const w=sheet.clientWidth,h=sheet.clientHeight;
  if(width===w&&height===h)return;
  width=w;height=h;
  const size=max(w*1.12,h*.56);
  mountain.style.backgroundSize='100% 100%, '+size+'px '+(size*2)+'px';
  mountain.style.backgroundPosition='0 0, '+(w*.5-size*.543)+'px '+(h*.345-size*.644)+'px';
 }
 if(!calm&&typeof window.SummitLight==='function'){
  try{peak=window.SummitLight(el('glow'),kind==='food'?117:219,all)}catch{peak=null}
 }
 clock=performance.now();
 const digit=el('awardScore'),end=el('rewardEnd');
 function paint(now){
  const t=clamp((now-clock)/(calm?2100:seconds*1000));
  if(t>=1||document.hidden)return dismiss();
  fitScene();
  const light=ease(.11,.36,t)*(1-ease(.47,.96,t));
  sheet.style.opacity=calm?'1':String(ease(0,.112,t)*(1-ease(.894,1,t)));
  mountain.style.opacity=calm?'.69':String(.21+.68*ease(.12,.4,t)-.29*ease(.64,.95,t));
  flare.style.opacity=calm?'0':String(light*.74);
  const intro=calm?1:ease(.23,.445,t);
  text.style.opacity=String(intro);
  text.style.transform='translateY('+((1-intro)*14)+'px)';
  const n=calm?count*5:Math.round(count*5*(1-pow(1-ease(.262,.488,t),2)));
  const amount=g?score:(n/100).toFixed(2);
  if(digit.textContent!==amount)digit.textContent=amount;
  end.style.opacity=calm?'1':String(ease(.58,.7,t));
  if(peak)try{peak.draw(t)}catch{peak.destroy();peak=null}
  frame=requestAnimationFrame(paint);
 }
 paint(clock);
}
function mark(btn,on,finished,kind,total,when){
 dismiss();
 btn.classList.remove('hit');
 if(!on){stopSparks();return}
 if(!reduced.matches){
  void btn.offsetWidth;btn.classList.add('hit');
  try{sparkle(btn)}catch{stopSparks()}
 }
 if(finished)readyTimer=setTimeout(()=>show(kind,total,when),reduced.matches?80:720);
}
function replay(kind,total,when){cancel();show(kind,total,when)}
sheet.addEventListener('click',dismiss);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.hidden){e.preventDefault();dismiss()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
window.addEventListener('pagehide',cancel);
window.addEventListener('scroll',stopSparks,{passive:true});
reduced.addEventListener?.('change',cancel);
window.CheckGlow=Object.freeze({prepare,mark,cancel,dismiss,replay});
})();
