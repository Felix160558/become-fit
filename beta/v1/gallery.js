'use strict';
// A real horizontal scroll view: edge cards remain tappable, and a vertical
// gesture is never turned into a selection or a photo upload.
window.AydewGallery=(root,{keys,rows,tiles,slot,focus,pick,open,history,personal,legacy})=>{
 const doc=root.ownerDocument,win=doc.defaultView;
 const labels=['起点','今天','理想'];
 const wrap=root.closest('.profile'),cap=wrap.querySelector('.cap');
 const more=cap.querySelector('[data-action=profileMenu]');
 const action=(id,label)=>`<button type="button" data-action="${id}">${label}</button>`;
 wrap.querySelector('.gallery-options')?.remove();
 const opts=doc.createElement('div');
 opts.className='gallery-options';opts.hidden=true;opts.id='galleryOptions';
 opts.innerHTML=(history?action('roll','每日留影'):'')+(personal?action('edit','编辑资料'):'')+
  (legacy?action('pull','取回影像'):'')+action('privacy','隐私与数据');
 cap.append(opts);
 more.setAttribute('aria-controls',opts.id);
 function options(show){opts.hidden=!show;more.setAttribute('aria-expanded',String(show))}
 options(false);
 more.onclick=e=>{e.stopPropagation();options(opts.hidden)};
 wrap.onclick=e=>{if(!more.contains(e.target))options(false)};
 const dots=labels.map((t,i)=>`<button type="button" data-select="${i}">${t}</button>`).join('');
 root.innerHTML=`<div class="triptych" role="group" aria-label="我的影像">${tiles}</div>
  <nav class="photo-steps" aria-label="选择照片">${dots}</nav>
  <div class="photo-foot"><button type="button" class="glass-action"></button></div>`;
 const strip=root.querySelector('.triptych'),cta=root.querySelector('.glass-action');
 const cards=[...strip.querySelectorAll('.atile')],tabs=[...root.querySelectorAll('[data-select]')];
 let active=keys.indexOf(slot);
 if(active===-1)active=rows[1]?1:rows[2]?2:rows[0]?0:1;
 const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
 const title=i=>cards[i].querySelector('small').textContent;
 function update(i){
  active=i;focus(keys[i]);
  tabs.forEach((b,n)=>{
   const current=n===i;
   b.setAttribute('aria-pressed',String(current));
   cards[n].classList.toggle('in-view',current);
   cards[n].setAttribute('aria-label',labels[n]+(current?(rows[n]?'，查看照片':n===1?'，拍照':'，从相册添加'):'，移到中间'));
  });
  const row=rows[i],score=title(i);
  const text=!row?(i===1?'从相册选择':'从相册添加'):
    / 分$/.test(score)&&row.meta.rubric==='portrait36'?score+'　查看六项':
    score==='已分析'?'查看分析':'照片详情';
  cta.textContent=text;
  cta.dataset.role=keys[i];
 }
 const center=i=>cards[i].offsetLeft+(cards[i].offsetWidth-strip.clientWidth)/2;
 let drag=null,swiped=false,frame=0,settle=0;
 // The highlighted tab and the release destination use the very same midpoint.
 // At an exact tie, stay with the card where the gesture started.
 function nearest(left){
  let best=drag?.anchor??active;
  for(let i=0;i<cards.length;i++){
   if(Math.abs(left-center(i))<Math.abs(left-center(best)))best=i;
  }
  return best;
 }
 function repaint(){
  if(!root.isConnected||!strip.clientWidth)return;
  const step=center(1)-center(0);
  if(!step)return;
  const progress=(strip.scrollLeft-center(0))/step;
  const which=nearest(strip.scrollLeft);
  if(active!==which)update(which);
  cards.forEach((card,i)=>{
   const d=Math.max(-1,Math.min(1,i-progress)),fall=Math.abs(d);
   card.style.setProperty('--zoom',reduce.matches?1:(1-fall*.138).toFixed(4));
   card.style.setProperty('--fade',(1-fall*.38).toFixed(3));
   card.style.setProperty('--glow',(35-d*32).toFixed(1)+'%');
   card.style.setProperty('--pull',(-d*6.7).toFixed(2)+'%');
   card.style.setProperty('--refract',(-d*step*.92).toFixed(1)+'px');
  });
 }
 function stop(){
  win.clearTimeout(settle);
  win.cancelAnimationFrame(frame);frame=0;
 }
 function go(i,animated=true){
  stop();
  if(!strip.clientWidth)return;
  const from=strip.scrollLeft,to=center(i),distance=to-from;
  if(!animated||reduce.matches||Math.abs(distance)<1){
   strip.scrollLeft=to;repaint();return;
  }
  const start=win.performance.now(),ms=Math.min(320,170+Math.abs(distance)*.55);
  function glide(now){
   const t=Math.max(0,Math.min(1,(now-start)/ms));
   strip.scrollLeft=to-distance*(1-t)**3;
   repaint();
   frame=t<1?win.requestAnimationFrame(glide):0;
  }
  frame=win.requestAnimationFrame(glide);
 }
 // A finger keeps its Touch identifier even when WebKit hands scrolling
 // to the browser and cancels the associated pointer. Never drive it twice.
 if(win.PointerEvent||'ontouchstart' in win){
  strip.classList.add('drag-snap');
  function start(p,id,touch){
   stop();swiped=false;
   drag={id,touch,x:p.clientX,y:p.clientY,left:strip.scrollLeft,anchor:active};
  }
  function horizontal(p){
   if(swiped)return true;
   const dx=p.clientX-drag.x,dy=p.clientY-drag.y;
   if(Math.max(Math.abs(dx),Math.abs(dy))<6)return false;
   swiped=true;
   if(Math.abs(dy)>=Math.abs(dx)){drag=null;go(active);return false}
   return true;
  }
  function dragTo(p){
   const lo=center(Math.max(0,drag.anchor-1)),hi=center(Math.min(cards.length-1,drag.anchor+1));
   strip.scrollLeft=Math.max(lo,Math.min(hi,drag.left+drag.x-p.clientX));
  }
  function finish(p){
   // Cancel events may carry (0,0). Settle the last visible position instead.
   if(p&&horizontal(p))dragTo(p);
   if(!drag)return;
   const target=nearest(strip.scrollLeft);
   drag=null;go(target);
  }
  function cancel(){
   swiped=true;if(drag)finish();
  }
  strip.addEventListener('touchstart',e=>{
   if(e.touches.length!==1)return cancel();
   const p=e.touches[0];start(p,p.identifier,true);
  },{passive:true});
  strip.addEventListener('touchmove',e=>{
   if(!drag?.touch)return;
   const p=e.touches[0];
   if(e.touches.length!==1||p.identifier!==drag.id)return cancel();
   if(!horizontal(p)||!e.cancelable)return;
   // Preserve vertical scrolling and pinch. When the UA is already
   // scrolling, its scroll events drive repaint instead of a second delta.
   e.preventDefault();dragTo(p);
  },{passive:false});
  strip.addEventListener('touchend',e=>{
   if(!drag?.touch)return;
   const p=e.changedTouches[0];
   if(e.touches.length||!p||p.identifier!==drag.id)return cancel();
   finish(p);
  },{passive:true});
  strip.addEventListener('touchcancel',cancel,{passive:true});
  strip.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||drag?.touch)return;
   start(e,e.pointerId,false);
  };
  strip.onpointermove=e=>{
   if(drag?.touch||e.pointerId!==drag?.id)return;
   const first=!swiped;
   if(!horizontal(e))return;
   if(first)try{strip.setPointerCapture(e.pointerId)}catch{}
   dragTo(e);
  };
  strip.onpointerup=strip.onpointercancel=e=>{
   if(drag?.touch||e.pointerId!==drag?.id)return;
   if(e.type==='pointerup')finish(e);else cancel();
  };
  strip.onlostpointercapture=e=>{
   if(e.target===strip&&!drag?.touch&&e.pointerId===drag?.id)cancel();
  };
  strip.addEventListener('click',e=>{
   if(swiped&&(e.detail||e.pointerType==='touch')){e.preventDefault();e.stopPropagation()}
  },true);
 }
 // Trackpads and browser-driven scrolls can still stop between two cards.
 strip.onscroll=()=>{
  if(frame)return;
  repaint();
  if(drag)return;
  win.clearTimeout(settle);
  settle=win.setTimeout(()=>{
   if(root.isConnected&&!drag&&Math.abs(strip.scrollLeft-center(active))>1)go(active);
  },135);
 };

 strip.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();go(Math.min(2,Math.max(0,active+(e.key==='ArrowRight'?1:-1))));
 };
 cards.forEach((card,i)=>{
  card.classList.remove('center');
  const img=card.querySelector('img');
  if(img)img.draggable=false;
  else{
   const pane=card.querySelector('.apic');
   const glass=doc.createElement('span');
   glass.className='silk';glass.setAttribute('aria-hidden','true');
   pane.prepend(glass);
  }
  card.onclick=event=>{
   event.stopPropagation();options(false);
   if(i!==active||Math.abs(strip.scrollLeft-center(i))>2)return go(i);
   if(rows[i])open('portrait:'+keys[i]);
   else pick(i,i===1);
  };
  tabs[i].onclick=()=>go(i);
 });
 cta.onclick=()=>rows[active]?open('portrait:'+keys[active]):pick(active,false);
 update(active);go(active,false);
 const observer=new win.ResizeObserver(()=>{
  if(!root.isConnected)return;
  const rect=cards[0].getBoundingClientRect();
  strip.style.setProperty('--sky-y',(win.innerHeight/2-rect.top-rect.height/2).toFixed(1)+'px');
  if(!drag)go(active,false);
 });
 observer.observe(strip);
 return ()=>{observer.disconnect();stop();wrap.onclick=null;more.onclick=null};
};
