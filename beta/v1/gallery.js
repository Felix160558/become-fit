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
  (legacy?action('pull','取回内测影像'):'')+action('privacy','隐私与数据');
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
 let frame=0,settle=0,touching=false;
 function repaint(){
  frame=0;
  if(!root.isConnected||!strip.clientWidth)return;
  const step=center(1)-center(0);
  if(!step)return;
  const progress=(strip.scrollLeft-center(0))/step;
  const which=Math.min(2,Math.max(0,Math.round(progress)));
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
 function go(i,animated=true){
  if(!strip.clientWidth)return;
  strip.scrollTo({left:center(i),behavior:animated&&!reduce.matches?'smooth':'instant'});
  if(!animated||reduce.matches)repaint();
 }
 // WebKit may finish an interrupted scroll between snap points. Only
 // recenter once momentum has stopped and the finger is off the glass.
 function settleAfterScroll(){
  win.clearTimeout(settle);
  settle=win.setTimeout(()=>{
   if(touching||!root.isConnected||!strip.clientWidth)return;
   repaint();
   if(Math.abs(strip.scrollLeft-center(active))>1.5)go(active);
  },135);
 }
 strip.addEventListener('touchstart',()=>{touching=true},{passive:true});
 for(const name of ['touchend','touchcancel'])strip.addEventListener(name,e=>{
  touching=!!e.touches.length;settleAfterScroll();
 },{passive:true});
 strip.onscroll=()=>{
  if(!frame)frame=win.requestAnimationFrame(repaint);
  settleAfterScroll();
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
  go(active,false);
 });
 observer.observe(strip);
 return ()=>{observer.disconnect();win.clearTimeout(settle);if(frame)win.cancelAnimationFrame(frame);wrap.onclick=null;more.onclick=null};
};
