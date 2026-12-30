'use strict';
(()=>{
const $=id=>document.getElementById(id),ui=$('scene'),shell=$('shell'),movie=$('movie'),sheet=$('sheet');
const svg=icon=>`<svg aria-hidden="true"><use href="#${icon}"></use></svg>`;
const b=(id,name,cl='')=>`<button type="button" data-do="${id}" class="${cl}">${name}</button>`;
let filmId=0,startY=0,ended=false,watchdog,skipClick=false;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
// Begin decoding offscreen. Only bound a wait once the user needs the page,
// so a slow download during playback cannot prematurely open the next screen.
function within(ready,ms=7800){
 let timeout;
 return Promise.race([ready,new Promise(ok=>timeout=setTimeout(()=>ok(false),ms))])
   .finally(()=>clearTimeout(timeout));
}
let coverReady,cameraReady,filmVisibility;
function prepareCover(){
 if(!coverReady){
  const art=$('homeArt');
  art.src='v1/dawn.webp?v=77';
  coverReady=art.decode().then(()=>art.naturalWidth>0,()=>false).then(ok=>{
   // A small HTML fallback keeps the same button usable offline.
   coverPainted=true;warmArtwork();
   return ok;
  });
 }
 return coverReady;
}
function prepareCamera(){
 // A deliberate entry bypasses speculation. The second example and all
 // later pages are never on the path to enabling the camera controls.
 return cameraReady??=Promise.allSettled(firstCamera.map(loadArt));
}
let filmRequest=null,resumeFilm=null,stopDawn=null;
function releaseFilm(){
 movie.removeAttribute('src');
 movie.load();
}
function filmLoader(){
 const screen=document.createElement('div');
 screen.className='dawn-wait';
 screen.innerHTML='<div class="light"></div><img class="dawn-word" alt="AYDEW" src="../assets/wordmark-day.svg">'+
  '<div class="surface waiting">'+sculptureHTML+'<div class="meter"><div class="folio-line" aria-hidden="true"></div>'+
  '<div class="dawn-bar" role="progressbar" aria-label="开场准备进度" aria-valuemin="0" aria-valuemax="100"><i></i></div></div></div>';
 const node=screen.querySelector('.waiting'),bar=node.querySelector('.dawn-bar');
 const slot=node.querySelector('.folio-line');
 const cards=[['light','晨光在找角度'],['eye','镜头在眨眼热身'],['portrait','嘘，主角要登场了']];
 const start=performance.now();
 let percent=0,card=-1,gem,closed=false,changed=0;
 function draw(){
  const i=percent<35?0:percent<75?1:2;
  // Never flash through lines just to finish the copy on a fast link.
  const now=performance.now();
  const remaining=(now-start)*(100-percent)/Math.max(1,percent);
  if(card<0||(!closed&&i>card&&remaining>1300&&now-changed>1550)){
   card=i;changed=now;study(slot,...cards[i]);
  }
  bar.setAttribute('aria-valuenow',percent);
  bar.firstElementChild.style.transform='scaleX('+percent/100+')';
  gem?.update(Math.min(99,percent));
 }
 // A warm start goes straight to the movie without spinning up WebGL.
 const timer=setTimeout(()=>{
  $('film').append(screen);
  try{gem=window.AydewJade.mount(node,false)}catch{node.classList.add('no-gl')}
  draw();
 },200);
 return {
  update(n){
   if(closed||n<=percent)return;
   percent=n;
   if(screen.isConnected)draw();
  },
  stop(fade=false){
   if(closed)return;
   closed=true;clearTimeout(timer);
   if(!screen.isConnected)return;
   function dispose(){gem?.stop();screen.remove()}
   if(!fade)return dispose();
   percent=100;draw();screen.classList.add('leaving');
   setTimeout(dispose,210);
  }
 };
}
async function finishFilm(tap=null){
 if(stage!=='intro'||ended)return;
 ended=true;filmCanSpare=resumeFilm=null;clearTimeout(watchdog);
 const id=++filmId,film=$('film');
 filmRequest?.abort();filmRequest=null;stopDawn?.();stopDawn=null;
 document.removeEventListener('visibilitychange',filmVisibility);
 movie.onwaiting=movie.onplaying=movie.onerror=movie.ontimeupdate=movie.onended=null;
 movie.pause();film.inert=true;dismissNotice();
 const ready=await within(prepareCover(),3200);
 if(id!==filmId||stage!=='intro')return;
 $('arrival').classList.toggle('ready',ready);
 film.classList.toggle('finished',movie.ended);
 film.classList.add('out');
 to('arrival');
 // Forward only the actual tap on the already visible button in the film.
 if(tap?.isTrusted)activateEntry(tap);
 setTimeout(()=>{
  if(id!==filmId||stage==='intro')return;
  film.hidden=true;
  if(movie.hasAttribute('src'))releaseFilm();
 },reduced.matches?5:360);
}
function intro(){
 const id=++filmId,film=$('film');
 ended=false;film.inert=false;film.hidden=false;film.classList.remove('out','finished');
 $('header').hidden=true;ui.hidden=true;
 if(reduced.matches)return finishFilm();
 const live=()=>id===filmId&&stage==='intro'&&!ended;
 let state='loading',attempt=0,downloaded=false;
 const hint=(text,sticky=false)=>{
  if(!live()||document.hidden)return;
  notice(text);
  if(sticky)clearTimeout(toast);
 };
 const watch=()=>{
  clearTimeout(watchdog);
  if(!live()||document.hidden)return;
  watchdog=setTimeout(()=>{
   if(!live()||document.hidden)return;
   if(state==='playing'&&movie.paused)play();
  },7800);
 };
 function retry(){
  if(!live())return;
  state='retry';clearTimeout(watchdog);
  movie.onerror=null;movie.pause();filmRequest?.abort();filmRequest=null;
  hint('开场未加载完成，轻触重试',true);
 }
 async function play(){
  if(!live()||document.hidden||!movie.hasAttribute('src')||!['ready','tap','playing'].includes(state))return;
  const token=attempt;
  state='playing';
  try{await movie.play()}catch{
   if(!live()||document.hidden||token!==attempt||!movie.paused||state==='retry')return;
   if(movie.error)return retry();
   state='tap';clearTimeout(watchdog);
   hint('轻触播放开场',true);
  }
 }
 async function prepare(){
  if(!live()||filmRequest)return;
  const token=++attempt;
  state='loading';downloaded=false;dismissNotice();clearTimeout(watchdog);
  if(movie.hasAttribute('src')){movie.onerror=null;releaseFilm()}
  stopDawn?.();
  const loader=filmLoader();
  stopDawn=loader.stop;
  try{
   if(!window.AydewDawn){
    // Let a tap recover the entry script too when a flaky connection lost it.
    if(token===1)return retry();
    await new Promise((ok,no)=>{
     const script=document.createElement('script');
     script.src='v1/dawn.js?v=87';script.onload=ok;script.onerror=no;
     document.head.append(script);
    });
    if(!live()||token!==attempt)return;
   }
   const job=window.AydewDawn.take(token===1);
   filmRequest=job.controller;
   const current=()=>live()&&token===attempt&&!job.controller.signal.aborted;
   await window.AydewDawn.load(job,movie,{
    progress(n){if(current())loader.update(n)},
    ready(){
     if(!current())return;
     prepareCover();
     state='ready';dismissNotice();play();
    },
    complete(){
     if(!current())return;
     downloaded=true;
     if(state==='buffering'){state='ready';dismissNotice();play()}
     warmArtwork();
    },
    fail(){if(current())retry()}
   });
  }catch{if(live()&&token===attempt)retry()}
 }
 filmCanSpare=()=>live()&&downloaded&&state==='playing'&&!movie.paused;
 // If the connection collapses after a fast start, hold the last decoded
 // frame once. Do not stutter through the rest, restart, or auto-skip.
 movie.onwaiting=()=>{
  if(!live()||downloaded||state!=='playing'||movie.currentTime<.05||movie.paused||movie.readyState>=3)return;
  state='buffering';movie.pause();
 };
 movie.onplaying=()=>{
  if(!live()||state!=='playing')return;
  stopDawn?.(true);stopDawn=null;dismissNotice();watch();warmArtwork();
 };
 movie.ontimeupdate=()=>{
  if(!live()||!movie.currentTime||state!=='playing')return;
  watch();
  if(coverPainted&&filmCanSpare?.())warmArtwork();
 };
 movie.onended=()=>{
  if(!live()||!movie.ended||state!=='playing')return;
  if(movie.currentTime<15.95)return retry();
  finishFilm();
 };
 resumeFilm=()=>{
  if(!live()||document.hidden)return;
  if(state==='retry')return prepare();
  if(movie.paused)play();
 };
 filmVisibility=()=>{
  if(!live())return;
  if(document.hidden){clearTimeout(watchdog);movie.pause();return}
  if(state==='retry')return hint('开场未加载完成，轻触重试',true);
  if(state==='tap')return hint('轻触播放开场',true);
  if(state==='buffering')return;
  watch();
  if(movie.paused)play();
 };
 document.addEventListener('visibilitychange',filmVisibility);
 movie.muted=true;
 prepare();
}
$('film').addEventListener('touchstart',e=>{startY=e.changedTouches[0].clientY},{passive:true});
$('film').addEventListener('touchend',e=>{if(startY-e.changedTouches[0].clientY>32){skipClick=true;finishFilm();setTimeout(()=>skipClick=false,120)}},{passive:true});
$('film').onclick=e=>{
 if(!e.isTrusted||skipClick||ended||stage!=='intro'||document.hidden)return;
 // Once the caption is fully formed the film already looks like home.
 // Honour a deliberate tap there, even during the last glint and hold.
 if(!movie.paused&&!movie.seeking&&movie.readyState>=2&&movie.currentTime>=12.94){
  const r=movie.getBoundingClientRect();
  if(Math.abs(e.clientX-r.left-r.width*.5)<=r.width*.3325&&
     Math.abs(e.clientY-r.top-r.height*.8323846)<=Math.max(22,r.width*.075))return finishFilm(e);
 }
 resumeFilm?.();
};
$('film').onkeydown=e=>{if(['ArrowUp','Escape','Enter'].includes(e.key))finishFilm()};
// Only bundled display resources. Never construct a diary, start the camera,
// request a portrait or read storage to predict the next screen.
const water=new Image(),photoCleanup=[];
const firstCamera=['v1/M.webp','v1/C.webp','v1/B.webp'];
const examples=[...firstCamera,'v1/F.webp'],afterFace=['v1/B.webp','v1/full0.webp','v1/full1.webp'];
const diaryArt=['../assets/alpine.webp','../daily/art/morning.webp'];
const diaryFiles=[
 '../daily/choose/surface.css?v=growth88','../daily/goal.js?v=28',
 ...['questions.js?v=growth88','plan.js?v=growth88','contract.js?v=growth88','advisor.js?v=growth88','program.js?v=growth88',
     'growth.js?v=growth88','stream.js?v=growth88','places.js','book.js','session.js?v=growth88','view.js?v=growth88']
    .map(file=>'../daily/choose/'+file),
 '../invite.js?v=20','../daily/song.woff2?v=28'
];
const warmed=new Map(),images=new Map([['v1/C.webp',water]]);
const spareLink=()=>!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType||'');
let scheduledArt=false,coverPainted=false,filmCanSpare=null,receivingPreview=false;
function loadArt(url){
 if(warmed.has(url))return warmed.get(url);
 let pending;
 if(url.endsWith('.webp')){
  const img=images.get(url)||new Image();
  images.set(url,img);
  if(!img.src){img.fetchPriority='low';img.decoding='async';img.src=url}
  pending=img.decode().then(()=>img.naturalWidth>0,()=>false);
 }else{
  // Match the subdocuments' actual resource type and cache key. A preload
  // does not apply CSS, run JS, or grant another origin network access.
  const hint=document.createElement('link');
  hint.rel='preload';hint.as=url.includes('.css?')?'style':url.includes('.woff2?')?'font':'script';
  if(hint.as==='font')hint.crossOrigin='anonymous';
  hint.fetchPriority='low';hint.referrerPolicy='no-referrer';hint.href=url;
  pending=new Promise(resolve=>{
   hint.onload=hint.onerror=()=>resolve();
   document.head.append(hint);
  });
  pending=within(pending,6500).finally(()=>hint.remove());
 }
 warmed.set(url,pending);
 return pending;
}
function nextArt(){
 if(document.hidden||navigator.onLine===false||!spareLink())return;
 if(stage==='intro'){
  if(!coverPainted||!filmCanSpare?.())return;
  return examples.find(src=>!warmed.has(src));
 }
 if(stage==='arrival')return examples.find(src=>!warmed.has(src));
 if(stage==='capture'&&!busy&&!draft&&!pick&&!sheet.open){
  // The current examples are in the DOM. Give those priority over the other tab.
  const visible=ui.querySelectorAll('#track img');
  if(!visible.length||[...visible].some(img=>!img.complete))return;
  return (mode==='face'?afterFace:examples).find(src=>!warmed.has(src));
 }
 if(stage==='waiting'){
  const progress=Number(ui.querySelector('.waiting')?.dataset.mark);
  if(![35,55].includes(progress)||previewURL||pointView||receivingPreview)return;
 }else if(stage!=='today'&&stage!=='pair')return;
 return diaryArt.find(src=>!warmed.has(src))||diaryFiles.find(src=>!warmed.has(src));
}
function warmArtwork(){
 if(scheduledArt||!nextArt())return;
 scheduledArt=true;
 // One low-priority item per idle turn. Re-evaluate the destination at
 // dispatch, so changing tabs, hiding the app or receiving the winner wins.
 const run=async()=>{
  try{
   const url=nextArt();
   if(!url)return;
   await within(loadArt(url),7000);
  }finally{scheduledArt=false;warmArtwork()}
 };
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:650});
 else setTimeout(run,85);
}
document.addEventListener('visibilitychange',warmArtwork);
addEventListener('online',warmArtwork);
ui.addEventListener('load',e=>{if(stage==='capture'&&e.target.matches?.('#track img'))warmArtwork()},true);
let crossing;
function endCrossing(){
 clearTimeout(crossing);
 $('arrival').classList.remove('ay-crossing');
 $('arrival').inert=false;
 $('arrival').hidden=stage!=='arrival';
}
const activateEntry=bindEntry($('enter'),null,async()=>{
 if(stage!=='arrival'||document.hidden)return;
 $('arrival').inert=true;
 await within(prepareCamera());
 if(stage!=='arrival')return;
 $('arrival').inert=false;
 if(document.hidden)return;
 const fade=!reduced.matches;
 if(fade){
   $('arrival').classList.add('ay-crossing');
   $('arrival').inert=true;
   crossing=setTimeout(endCrossing,340);
 }
 mode='face';afterCover();
 if(fade && ui.animate){
   for(const layer of [$('header'),ui])layer.animate([{opacity:0},{opacity:1}],
     {duration:235,delay:190,easing:'ease-out',fill:'backwards'});
 }
});
function capture(){
 // The optional card must not hold up the opening film.
 const ratingStyle=$('scoreCardStyle');
 if(ratingStyle&&ratingStyle.media!=='all')ratingStyle.media='all';
 const c=guide[mode],face=mode==='face';
 if(face&&draft){
  ui.innerHTML='<div class="surface capture preview"><div class="frame">'+
   '<div id="track" class="track"><img alt="已选正脸照" draggable="false"></div></div>'+
   '<div class="bar photo-actions">'+b('again','重选','pill')+
   b('generate',local?'模拟生成':'OpenAI 生成理想照','pill')+
   (canRate()?b('rate','<span class="rating-label" aria-live="polite"></span>','pill'):'')+'</div></div>';
  ui.querySelector('#track img').src=draft.url;
  const confirm=ui.querySelector('[data-do=generate]');
  if(!local)confirm.setAttribute('aria-description','仅限成年本人。点按将这张照片交给 OpenAI 评分并生成理想照。');
  ui.querySelectorAll('.photo-actions button').forEach(bindPhotoGlass);
  updateRatingButton();
  if(!water.src)water.src='v1/C.webp';
  return;
 }
 const addPhoto=`<button type="button" class="pill" data-do="library" aria-label="添加照片">${svg('add-photo')}</button>`;
 const alt=face?'正脸，目视镜头':'正面站立，从头到脚完整入镜';
 const photos=(face?['M','F']:['full0','full1']).map((k,i)=>`<img src="v1/${k}.webp" alt="${alt}，示例${i+1}" draggable="false">`).join('');
 const sample=`<div class="frame"><div id="track" tabindex="0" aria-label="左右滑动切换示例" class="track">${photos}</div><span class="label">示例</span></div>
 <div class="dots"><button aria-label="示例一" data-i="0"></button><button aria-label="示例二" data-i="1"></button></div>`;
 ui.innerHTML=`<div class="surface capture">${sample}

 <div class="bar photo-actions add-photo">${addPhoto}</div></div>`;
 if(!water.src)water.src='v1/C.webp';
 const add=ui.querySelector('[data-do=library]');
 if(local&&face)add.setAttribute('aria-description','仅限测试素材');

 const track=$('track'),dots=ui.querySelectorAll('.dots button');
 const select=i=>{c.example=i;dots.forEach((d,n)=>d.setAttribute('aria-current',String(n===i)))};
 select(c.example);track.scrollLeft=track.clientWidth*c.example;
 const slide=i=>{select(i);track.scrollTo({left:i*track.clientWidth,behavior:reduced.matches?'instant':'smooth'})};
 dots.forEach((d,i)=>d.onclick=()=>slide(i));
 track.onscroll=()=>{if(track.isConnected&&track.clientWidth)select(+(track.scrollLeft>track.clientWidth*.5))};
 track.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();slide(+(e.key==='ArrowRight'))}};
}
// Both materials share the entrance lens. It can only sample the two bundled
// landscapes. A camera stream, preview or user image never enters the surface.
function prepareLens(button, glass, still, reduced) {
  if (!window.ResizeObserver) return;
  const clear = still===water;
  const host = clear ? shell : button.parentElement;
  const lens = document.createElement('canvas');
  let lastBox;
  function prepare(){
    const w=button.clientWidth, h=button.clientHeight;
    if (!w || !h || !still.naturalWidth || reduced.matches) return;
    const W=host.clientWidth,H=host.clientHeight;
    let x=button.offsetLeft,y=button.offsetTop;
    // Match the CSS background without including the page's arrival transform.
    for(let el=button.offsetParent;el && el!==host;el=el.offsetParent){
      x+=el.offsetLeft;y+=el.offsetTop;
    }
    const scale=clear ? W*1.38/still.naturalWidth : Math.max(W/still.naturalWidth,H/still.naturalHeight);
    const sw=still.naturalWidth*scale, sh=still.naturalHeight*scale;
    const dpr=Math.min(2,devicePixelRatio||1);
    const width=Math.round(dpr*w),height=Math.round(dpr*h);
    const box=[W,H,x,y,width,height].join('/');
    if (box===lastBox && lens.isConnected) return;
    try {
      lens.width=width; lens.height=height;
      const ctx=lens.getContext('2d',{alpha:clear,willReadFrequently:true});
      if(!ctx)return;
      ctx.drawImage(still,((W-sw)*(clear ? .64 : .5)-x)*dpr,((H-sh)*(clear ? .76 : .5)-y)*dpr,sw*dpr,sh*dpr);
      const source=ctx.getImageData(0,0,width,height).data;
      const buffer=ctx.createImageData(width,height), pixels=buffer.data;
      const r=height/2;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const dx=x-Math.min(width-r,Math.max(r,x)),dy=y-r;
        const q=Math.min(1,(dx*dx+dy*dy)/(r*r));
        const bend=.61*q*q;
        const j=4*(Math.round(y-dy*bend)*width+Math.round(x-dx*bend));
        const i=4*(y*width+x);
        const light=(.46*dx+.87*dy)/r;
        const rim=q*q*(.14+.86*light*light);
        if(clear){
          // Only the luminance change from bending the water is applied.
          // Transparent centre, neutral edge, no blue or other pigment.
          const delta=(source[j]-source[i]+2*(source[j+1]-source[i+1])+source[j+2]-source[i+2])*.25;
          const bevel=rim-2.5*q*q*(1-q)*(.62+.38*light);
          const value=bevel+Math.max(-.19,Math.min(.32,delta*.017));
          pixels[i]=pixels[i+1]=pixels[i+2]=value>0?255:0;
          pixels[i+3]=value>0?value*335:-value*174;
        }else{
          pixels[i]=source[j]*.68+6+rim*(light<0?106:65);
          pixels[i+1]=source[j+1]*.68+15+rim*93;
          pixels[i+2]=source[j+2]*.68+23+rim*(light<0?74:117);
          pixels[i+3]=255;
        }
      }
      ctx.putImageData(buffer,0,0);
      lastBox=box;
      glass.append(lens);
    } catch { lens.remove(); } // The CSS lighting works on its own.
  }
  const watch=new ResizeObserver(prepare);
  watch.observe(host);
  watch.observe(button);
  still.addEventListener('load',prepare,{once:true});
  reduced.addEventListener?.('change',prepare);
  return ()=>{
    watch.disconnect();
    still.removeEventListener('load',prepare);
    reduced.removeEventListener?.('change',prepare);
  };
}

// The finger position, inner caustic and release curve are shared. Only the
// entrance waits for the glass to settle. Native pickers keep user activation.
function mountGlass(button, still) {
  const motion = reduced;
  const glass = document.createElement('span');
  glass.className = 'ay-inner';
  glass.setAttribute('aria-hidden','true');
  button.prepend(glass);
  const duration = 1000;
  glass.style.setProperty('--settle',duration+'ms');
  const dispose=still&&prepareLens(button,glass,still,motion);
  function locate(event) {
    const box = button.getBoundingClientRect();
    const pointer = event.type !== 'click' || event.detail > 0;
    const unit = x => Math.min(.98,Math.max(.02,x));
    const x = pointer ? unit((event.clientX-box.left)/box.width) : .5;
    const y = pointer ? unit((event.clientY-box.top)/box.height) : .5;
    glass.style.setProperty('--origin-x',100*x+'%');
    glass.style.setProperty('--origin-y',100*y+'%');
    glass.style.setProperty('--lean',(x-.5)*Math.min(16,box.width*.084)+'px');
    glass.style.setProperty('--tilt',(y-.5)*6+'px');
  }
  function reset(){glass.classList.remove('settling')}
  function release(event){
    if(motion.matches)return;
    locate(event);
    glass.classList.add('settling');
  }
  for (const name of ['pointerdown','pointermove']) button.addEventListener(name,event=>{
    if (!event.isPrimary || event.buttons!==1 || motion.matches) return;
    if(name==='pointerdown' && still===water)reset();
    if(!glass.classList.contains('settling'))locate(event);
  },{passive:true});
  return {motion,glass,duration,release,reset,dispose};
}
function bindPhotoGlass(button){
  const {glass,release,reset,dispose}=mountGlass(button,water);
  if(dispose)photoCleanup.push(dispose);
  button.addEventListener('click',release);
  button.addEventListener('keydown',e=>{if(!e.repeat && (e.key==='Enter'||e.key===' '))reset()});
  glass.addEventListener('animationcancel',e=>{if(e.animationName==='ay-release' && reduced.matches)reset()});
  glass.addEventListener('animationend',e=>{if(e.animationName==='ay-release')reset()});
}
function bindEntry(button, still, proceed) {
  const {motion,duration,release,reset}=mountGlass(button,still);
  let timer;
  function cancel() {
    clearTimeout(timer);
    timer=undefined;
    reset();
  }
  function finish() {
    if (timer === undefined) return;
    cancel();
    proceed();
  }
  function activate(event){
    if (!event.isTrusted || stage!=='arrival' || document.hidden || event.defaultPrevented || event.button>0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (skipClick || timer !== undefined || button.hidden || button.closest('[hidden],[inert]')) return;
    if (motion.matches) return proceed();
    release(event);
    timer=setTimeout(finish,Math.min(280,duration));
  }
  button.addEventListener('click',activate);
  for (const name of ['pagehide','popstate']) window.addEventListener(name,cancel);
  motion.addEventListener?.('change',()=>{ if (motion.matches) finish(); });
  return activate;
}
function asJpeg(canvas,q){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/jpeg',q));
}
// WebKit may attach its own EXIF header even to a new canvas. Only parse the
// encoder's JPEG, never the source file. Strip all APP and COM segments before the single scan.
async function stripMetadata(blob){
 const b=new Uint8Array(await blob.arrayBuffer());
 if(b[0]!==255||b[1]!==216)throw Error();
 const parts=[b.subarray(0,2)];
 let i=2;
 while(i+4<=b.length){
  const start=i;
  if(b[i]!==255)throw Error();
  while(b[i]===255)i++;
  const marker=b[i++],n=b[i]*256+b[i+1];
  if(n<2||i+n>b.length)throw Error();
  if(marker===0xda){
   parts.push(b.subarray(start));
   return new Blob(parts,{type:'image/jpeg'});
  }
  i+=n;
  if((marker<0xe0||marker>0xef)&&marker!==0xfe)parts.push(b.subarray(start,i));
 }
 throw Error();
}
const fingerprint=async blob=>String(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())));
let recentHash=null;
// Only reuse bytes we normalized and stripped in THIS session. Old albums and
// changed files still go through the complete decoder and metadata scrubber.
async function preparedDay(blob,expected){
 const match=recentHash&&blob.type==='image/jpeg'&&blob.size<=640000&&await fingerprint(blob)===recentHash;
 if(expected&&(!match||expected!==recentHash))throw Error('stale');
 if(!match)return prepare(blob);
 // The album's Blob belongs to a different window. Wrap, don't re-encode.
 const clean=new Blob([blob],{type:'image/jpeg'});
 return {blob:clean,url:URL.createObjectURL(clean),hash:recentHash};
}
async function prepare(f){
 if(!f||!f.size||f.size>40*1024*1024)throw Error('请选择一张 40 MB 以内的照片。');
 if(!/^image\/(jpe?g|png|webp|hei[cf])$/i.test(f.type)&&!((!f.type||f.type==='application/octet-stream')&&/\.(jpe?g|png|webp|hei[cf])$/i.test(f.name)))throw Error('请选择 JPG、PNG、WebP 或 HEIC 照片。');
 const url=URL.createObjectURL(f),im=new Image(),canvas=document.createElement('canvas');
 let period;
 try{
  await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;period=setTimeout(no,20000);im.src=url});
  const w=im.naturalWidth,h=im.naturalHeight;
  if(w*h>60000000||Math.min(w,h)<96||Math.max(w,h)>5*Math.min(w,h))throw Error();
  const ctx=canvas.getContext('2d',{alpha:false});
  for(const [size,q] of [[1280,.92],[1152,.86],[960,.79],[800,.72]]){
   const k=Math.min(1,size/Math.max(w,h));
   canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
   ctx.fillStyle='#f1f1f1';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(im,0,0,canvas.width,canvas.height);
   const blob=await stripMetadata(await asJpeg(canvas,q));
   if(blob.size>0&&blob.size<=640000){
    const hash=await fingerprint(blob);
    return {blob,url:URL.createObjectURL(blob),hash};
   }
  }
  throw Error();
 }catch{throw Error('读不到这张照片，请换一张清晰的 JPG。')}
 finally{clearTimeout(period);URL.revokeObjectURL(url);im.removeAttribute('src');canvas.width=canvas.height=1}
}

// New receipts are separate from the legacy inbox. The local album is shared.
const {vault,relay}=window;
const local=relay?.endpoint?.startsWith('http://127.0.0.1:');
const guide={face:{example:0},body:{example:0}};
// The camera and library are local. Only a tap on the preview can submit it.
let draft=null;
function clearDraft(){
 if(draft?.ratingTask)releaseRating(draft);
 free(draft?.url);draft=null;
}
let mode='face',stage='boot',pick=null,revision=0,busy=false;
let ticket=null,pending=null,front=null,ideal=null,report=null,expires=0,bodyPreview=null;
let alarm,toast,previous='capture',serial=0,queuedUntil=0,view='ideal',problem=null;
const param=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
const id=param.get('pilot'),until=Number(param.get('until'))*1000;
const validLink=vault?.batch&&/^[a-f0-9]{16}$/.test(id)&&Number.isSafeInteger(until)&&until>0;
const entry='aydew-pilot-entry-'+id;
// Edition controls the installed app and the weekly milestones. A shared
// link starts a visit, never a data reset or a new allowance.
const release=document.querySelector('meta[name="aydew-beta-release"]')?.content;
const entryEdition=/^[1-9]\d{0,5}$/.test(release)?release:'',editionKey='aydew.beta.entry.edition';
let firstVisit=false;
function enteredEdition(){
 if(!entryEdition)return routine.seen();
 try{if(Number(localStorage.getItem(editionKey))>=Number(entryEdition))return true}catch{}
 try{return Number(sessionStorage.getItem(editionKey))>=Number(entryEdition)}catch{return false}
}
const clean=location.pathname+'?v='+(entryEdition||'64')+'&pilot='+id+'&batch=1&until='+until/1000;
const proof=o=>/^[a-f0-9]{64}$/.test(o?.invite)&&/^[a-f0-9]{64}$/.test(o?.permit);
const invitation=h=>({invite:h.get('join'),permit:h.get('ticket')});
let pass=invitation(hash);
const fromInvite=validLink&&proof(pass);
// Safari may reuse an existing document when only the QR fragment changes.
// Re-enter through the normal validation path. Never put a proof in a query.
window.addEventListener('hashchange',()=>{
 if(validLink&&proof(invitation(new URLSearchParams(location.hash.slice(1)))))location.reload();
});
// For the installation QR only, keep its fragment through Add to Home
// Screen. A fragment is never sent to Pages. Clear on first entry or as
// soon as the standalone window boots, before accepting any photograph.
const strip=()=>{if(location.hash)history.replaceState(null,'',validLink?clean:location.pathname)};
if(validLink && param.get('home')==='1'&&!window.AydewRoutine.installed&&proof(pass)&&until>Date.now()){
 document.addEventListener('pointerdown',strip,{capture:true,once:true});
 document.addEventListener('keydown',strip,{capture:true,once:true});
}else strip();
if(validLink)try{
 if(proof(pass))sessionStorage.setItem(entry,JSON.stringify({...pass,until}));
 else if(!hash.toString()){
  const saved=JSON.parse(sessionStorage.getItem(entry)||'{}');
  if(saved.until===until||(!('until' in saved)&&proof(saved)))pass=saved;
 }
}catch{}
const routine=window.AydewRoutine;
const library=window.AydewLibrary;
let albumCopy=null,fetchingOld=false;
// Read an already delivered job only. A lost connection never starts a new job.
function recoverAlbum(){
 const t=ticket;
 if(fetchingOld||!signedTask()||document.hidden||!isActivity())return;
 fetchingOld=true;
 library.recover(t,()=>ticket===t&&!document.hidden&&isActivity()).catch(()=>{}).finally(()=>{fetchingOld=false});
}
const theme=document.querySelector('meta[name="theme-color"]');
let revisit=false,launchDay=routine.day(),dayPick=null;
const isActivity=()=>stage==='today'||stage==='plan';
const enabled=()=>validLink&&proof(pass)&&Date.now()<until;
const outstanding=t=>!!t&&(!t.confirmed||t.unseen||t.batchPending);
const signedTask=()=>ticket&&!outstanding(ticket);
const canRate=()=>!local&&validLink&&vault.daily?.names?.length===6;

// Retaking is a capture visit, not a deletion. Keep the receipt until admission.
let retake=null;
function clearAccess(){
 pass=null;try{sessionStorage.removeItem(entry)}catch{}
}
function startOver(){
 // A fresh visit may browse the camera while a prior job is protected.
 // Only generate() can replace a *delivered* job, after a deliberate tap.
 if(busy||(!firstVisit&&outstanding(ticket)))return;
 if(!enabled())return dialog('请打开原内测链接','请用完整链接进入，再从「更多」选择生成理想照。');
 clearTimeout(alarm);++serial;retake=ticket;mode='face';openCapture();
}
function showDay(){
 clearTimeout(alarm);++serial;
 revisit=false;releaseBody();mode='face';launchDay=routine.day();
 if(!routine.eligible()||routine.handled())return directPlan();
 to('today');
}
function directPlan(){
 previous='today';++serial;clearTimeout(alarm);to('plan');
}
function openPortrait(){
 if(!ticket)return openCapture();
 if(report&&expires>Date.now()){view='ideal';to('pair');if(expires!==Infinity)schedule(60000);return}
 discard();meter(7,'正在确认进度');resume();
}
function afterCover(){
 if(!enabled())return showDay();
 if(firstVisit){
  // Commit the intro only when capture opens. Never delete a prior portrait.
  startOver();
  if(stage==='capture'){
   routine.remember();
   try{localStorage.setItem(editionKey,entryEdition)}catch{}
   try{sessionStorage.setItem(editionKey,entryEdition)}catch{}
  }
  return;
 }
 if(ticket)return openPortrait();
 openCapture();
}
function dayCamera(){
 warmArtwork();
 const day=launchDay,at=revision;
 ui.innerHTML='<div class="surface capture diary-camera">'+
   '<div class="frame"><img class="reference" alt="正脸拍摄示例"><span class="label">示例</span></div>'+
   '<div class="bar photo-actions"><button type="button" class="pill" aria-label="今日拍照" aria-describedby="onDevice" data-do="shoot">'+svg('take')+'</button></div>'+
   '<span id="onDevice" class="sr">只在本机留存</span>'+b('skip','跳过','skip')+'</div>';
 ui.querySelector('.reference').src='v1/'+(guide.face.example?'F':'M')+'.webp';
 if(!water.src)water.src='v1/C.webp';
 bindPhotoGlass(ui.querySelector('[data-do=shoot]'));
 // A photo from My Profile also counts. No read or upload of the image is necessary.
 routine.saved().then(has=>{
  if(has&&revision===at&&stage==='today'&&!busy&&!dayPick&&routine.mark(day,true)){
   directPlan();
   if(revisit)notice('今天已留影，可在「我的资料」中查看。',{photoSaved:true});
  }
 }).catch(()=>{});
}
function skipDay(){
 if(busy||stage!=='today')return;
 if(!routine.mark(launchDay))return showDay();
 dayPick=null;directPlan();
}
function todayChooser(which){
 if(stage!=='today'||busy)return;
 if(launchDay!==routine.day()||!routine.eligible()||(!revisit&&routine.handled()))return showDay();
 const input=$(which);
 dayPick={input,at:revision,day:launchDay};input.value='';input.click();
}
for(const input of [$('todayCamera'),$('todayFile')]){
 input.oncancel=()=>{if(dayPick?.input===input)dayPick=null};
 input.onchange=async()=>{
  const request=dayPick,file=input.files?.[0];input.value='';dayPick=null;
  const live=()=>stage==='today'&&request?.input===input&&request.at===revision&&request.day===routine.day()&&(revisit||!routine.handled());
  if(!file||busy||!live())return;
  busy=true;
  for(const button of ui.querySelectorAll('button'))button.disabled=true;
  const long=setTimeout(()=>{if(live())notice('正在存入今日记录')},950);
  let photo;
  try{
   photo=await prepare(file);
   if(!live())return;
   const stored=await routine.put(photo.blob,request.day,live);
   if(live()&&routine.mark(request.day,true)){
    if(stored)recentHash=photo.hash;
    directPlan();
    if(!(stored&&routine.offerScore(request.day,photo.hash)))notice(stored?'已保存':'今日已留影',{photoSaved:true});
   }
  }catch(e){
   if(live())notice(!photo?'请换一张清晰的照片。':'未能存入本机，请重试或跳过。');
  }finally{
   clearTimeout(long);free(photo?.url);busy=false;
   if(stage==='today'){
    for(const button of ui.querySelectorAll('button'))button.disabled=false;
    if(launchDay!==routine.day()||routine.handled())showDay();
   }
  }
 };
}
let savedNotice=false;
routine.connect({
 scoreDay:validLink&&vault.daily&&!local?Object.freeze({
  enabled,
  async prepare(blob,expected){
   if(!enabled())throw Error('denied');
   const clean=await preparedDay(blob,expected);
   try{return await vault.daily.create(clean.blob,pass)}finally{free(clean.url)}
  },
  submit:req=>{if(stage!=='plan'||!enabled()||document.hidden)throw Error('denied');return vault.daily.submit(req)},
  status:vault.daily.status,read:vault.daily.read,forget:vault.daily.forget
 }):null,
 hasTicket:()=>!!ticket,canStart:enabled,portrait:openPortrait,
 weekMenu(canLocal){
  if(stage==='plan'&&!busy)dialog('AYDEW','',(canLocal?b('weekLocal','本机安排'):'')+b('weekHome','四项')+b('info','隐私与数据')+resetButton());
 },
 profileOpened(){if(savedNotice)dismissNotice()},
 weekSaveError(){notice('这次打卡未保存，请重试。')},
 weekError(){notice('暂时打不开计划，请联网后重试。')},
 offline:()=>{
  if(stage==='plan')issue('暂时打不开计划','请联网后再试。','重试',()=>{routine.retry();directPlan()});
 }
});

function dismissNotice(){
 clearTimeout(toast);savedNotice=false;
 $('notice').hidden=true;$('notice').textContent='';
}
function notice(text,{photoSaved=false}={}){
 clearTimeout(toast);savedNotice=photoSaved;
 $('notice').textContent=text;$('notice').hidden=false;
 toast=setTimeout(dismissNotice,4100);
}
function resetOverlay(){
 revision++;pick=dayPick=null;dismissNotice();if(sheet.open)sheet.close();
 window.AydewScoreCard?.close();
 $('sheetBody').replaceChildren();
}
function dialog(title,message,actions=''){
 resetOverlay();
 $('sheetBody').innerHTML='<h2 id="sheetTitle" tabindex="-1" autofocus></h2><p class="sheetText"></p>'+actions+(actions.includes('data-do="dismiss"')?'':b('dismiss','关闭','dim'));
 $('sheetTitle').textContent=title;
 const copy=$('sheetBody').querySelector('p');copy.textContent=message;copy.hidden=!message;
 sheet.showModal();$('sheetTitle').focus({preventScroll:true});
}
let weekToDelete=null;
async function deleteWeek(){
 const target=weekToDelete;weekToDelete=null;
 if(!target||busy)return;
 busy=true;
 try{
  const current=await vault.weekTicket();
  if(!current?.until||current.job!==target)return notice('本机记录已更新');
  await vault.forget(current);clearAccess();
  notice('已删除文字计划资格');
 }catch{notice('未确认删除，请联网重试。')}
 finally{busy=false}
}
function privacy(){
 weekToDelete=null;
 dialog('隐私与数据',local?'仅使用测试素材，不发送给 OpenAI。':
 '仅限成年本人。「今日拍照」和「只保存」仅存本机。身材照只在当前页预览。\n\n点「OpenAI 评分」或「保存并评分 · OpenAI」，仅对这张照片评六项。点「OpenAI 生成理想照」才会生成一张理想照，并对原照和理想照评分。\n\n提交前先测试两条线路，不带照片。照片在手机缩小、加密后，只通过选中的一条线路发至 AYDEW 的 Cloudflare 服务，解密后交给 OpenAI 处理，不经过 Mac。备用线路由 Supabase 转发，不解密照片，也不另存副本。运营者可接触照片，OpenAI 可能按安全政策保留数据。\n\n生成中的点云来自本次预览，不存入相册。耗时仅在本页显示。影像结果在云端加密保留 24 小时。起点、理想照和评分会加密保存在当前浏览器的「我的资料」里，可分别删除。清除网站数据或设备回收存储会丢失本机记录。');
 if(!local)$('sheetBody').querySelector('p').textContent+='\n\n成长计划中，点「生成我的定制计划」后，将你选择的偏好、目标及已有的上轮反馈和近期打卡摘要加密发至 AYDEW 的 Cloudflare 服务，解密后交给 OpenAI 生成计划，不附照片。只有选择参考时才会附上已有的照片观察文字或另一项计划目标。每轮三天，需点按才会生成。偏好和打卡明细在本机加密保留七天，保留目标、轮次、近期完成天数和节奏摘要用于回顾。备用线路同样由 Supabase 转发加密内容。「本机安排」在手机上完成，不向生成服务提交。';
 if(!local)$('sheetBody').querySelector('p').textContent+='\n\n选片后单独评分不会替换理想照或写入相册。重选或退出选片后，评分不再保留。分享图只含这张照片、品牌和分数，确认后才交给系统分享。';
 if(!validLink||!vault.weekTicket)return;
 const at=revision;
 vault.weekTicket().then(t=>{
  if(!t?.until||!sheet.open||revision!==at)return;
  weekToDelete=t.job;
  $('sheetBody').querySelector('p').textContent+='\n\n影像到期后，文字计划资格可从原任务开始保留至第七天，实际以服务端为准。';
  $('sheetBody').lastElementChild.insertAdjacentHTML('beforebegin',b('deleteWeek','删除文字计划资格'));
 }).catch(()=>{});
}
// Device-local restart. Never revoke the batch or touch another device.
const freshAlbum='aydew.beta.fresh-album';
function resetButton(){
 return enabled()&&stage!=='waiting'?b('restartLocal','重新开始','dim'):'';
}
async function restartLocal(){
 if(!enabled()||busy||stage==='waiting')return;
 busy=true;
 const prior=ticket;
 try{
  const current=await vault.ticket();
  if(current?.job!==prior?.job||current&&(!current.confirmed||current.unseen||current.batchPending)){
   return notice('请先查看最新影像');
  }
  const album=await routine.book();
  if(!enabled()||document.hidden||!window.AydewWeekBook)throw Error('unavailable');
  await vault.batchAccess(until,pass);
  if((await vault.ticket())?.job!==prior?.job)throw Error('stale');
  clearTimeout(alarm);++serial;
  if(prior){
   await vault.drop(prior,true);
   if(await vault.ticket())throw Error('stale');
  }
  ticket=pending=retake=null;
  discard();clearDraft();releaseBody();
  await window.AydewWeekBook.erase();
  const rev=await album.clear();
  localStorage.setItem(freshAlbum,rev);
  for(const key of [routine.diaryKey,routine.dayKey,routine.dayKey+'.photo',
    'aydew:goal:v1','aydew.beta.opening.v1',editionKey])localStorage.removeItem(key);
  for(const key of Object.keys(localStorage)){
   if(/^aydew-week-key-1:[0-9a-f]{32}$/.test(key))localStorage.removeItem(key);
  }
  sessionStorage.removeItem(editionKey);
  sessionStorage.removeItem(entry+'-seen');
  document.cookie='aydew_intro=; Path='+new URL('./',location.href).pathname+'; Max-Age=0; SameSite=Lax; Secure';
  localStorage.setItem('aydew.beta.restarted',crypto.randomUUID());
  location.reload();
 }catch{
  dialog('未能完成清除','请重新打开后再试。');
 }finally{busy=false}
}
function menu(){
 if(busy)return;
 if(report&&Date.now()>=expires)discard();
 const pair=!!report;
 const choices=[
  stage==='today'&&b('useFile','从相册选择'),
  (isActivity()||stage==='capture'&&firstVisit)&&ticket&&b('portraitHome',outstanding(ticket)?'查看生成进度':'查看我的影像'),
  (isActivity()||stage==='pair'||stage==='issue')&&(!ticket||signedTask())&&b('initial',ticket?'重新拍摄理想照':'生成理想照'),
  stage==='plan'&&enabled()&&routine.eligible()&&routine.wasPhoto()&&(!ticket||signedTask())&&b('useToday','用今日照生成'),
  stage==='pair'&&albumCopy?.pair&&b('archive','存入我的资料'),
  pair&&stage==='pair'&&b('save','保存理想照'),
  pair&&stage==='pair'&&clock?.job===ticket?.job&&clock?.result!=null&&b('timing','本次生成耗时'),
  stage!=='plan'&&b('plan','成长计划'),
  stage==='plan'&&routine.eligible()&&b('visitToday',routine.wasPhoto()?'今日照片':'今日拍照'),
  b('info','隐私与数据'),resetButton(),
  ticket&&!retake&&!isActivity()&&b('delete','删除本次任务')
 ];
 const expiry=pair&&expires!==Infinity?'尚未存入本机，可取回至 '+new Date(expires).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'。':'';
 dialog('AYDEW',expiry,choices.filter(Boolean).join(''));
}
function free(url){if(url)URL.revokeObjectURL(url)}
function discard(){
 clearPreview();
 free(front);free(ideal);front=ideal=report=albumCopy=null;expires=0;
}
function releaseBody(){free(bodyPreview);bodyPreview=null}
function render(){
 if(stage!=='waiting')clearPreview();
 if(stage!=='waiting'){stopMeter();restorePreview=false}
 for(const dispose of photoCleanup.splice(0))dispose();
 shell.dataset.mode=mode;shell.dataset.stage=stage==='rating'?'pair':stage;
 const arrival=stage==='arrival';
 $('arrival').hidden=!arrival&&!$('arrival').classList.contains('ay-crossing');
 const cover=stage==='intro'||arrival;
 theme.content=cover?'#f9fafc':stage==='plan'?'#d6e7f3':'#f5fafc';
 if(stage!=='plan')routine.hide();
 $('back').disabled=stage==='today';
 $('back').setAttribute('aria-label',stage==='today'?'AYDEW':'返回');
 shell.classList.toggle('installed',routine.installed);
 $('header').hidden=ui.hidden=cover;
 $('tabs').hidden=stage!=='capture';
 for(const k of ['face','body'])$(k).setAttribute('aria-pressed',String(mode===k));
 if(stage==='intro'){ui.replaceChildren();intro();return}
 if(!$('film').classList.contains('out')){$('film').hidden=true;movie.pause()}
 if(arrival){
  endCrossing();ui.replaceChildren();
  warmArtwork();
  return;
 }
 if(stage==='capture'){capture();warmArtwork();return}
 if(stage==='rating')return drawRating();
 if(stage==='today')return dayCamera();
 if(stage==='pair'){drawPair();warmArtwork();return}
 if(stage==='plan')return drawPlan();
 if(stage==='issue'){
  ui.innerHTML='<div class="surface issue"><h1></h1><p class="note"></p><div class="nexts"></div></div>';
  ui.querySelector('h1').textContent=problem.title;
  ui.querySelector('p').textContent=problem.copy;
  ui.querySelector('.nexts').innerHTML=problem.btn?b('resolve',problem.btn,'pill'):'';
 }
}
function to(next){
 if(!['intro','arrival','capture','rating'].includes(next))firstVisit=false;
 if(next!=='capture'&&next!=='rating'){clearDraft();retake=null}
 releaseBody();
 resetOverlay();stage=next;render();
}
function issue(title,copy,btn,action){
 clearTimeout(alarm);problem={title,copy,btn,action};to('issue');
}
function openCapture(){
 if(ticket&&ticket!==retake)return resume();
 if(!validLink||Date.now()>=until)return issue('暂时无法生成','已生成的影像可在原浏览器中查看。','成长计划',openPlan);
 if(!proof(pass))return issue('请打开原链接','完整链接或原二维码都可以。','成长计划',openPlan);
 try{sessionStorage.setItem(entry+'-seen','1')}catch{}
 to('capture');
}
function change(k){
 if(busy||ticket&&ticket!==retake)return;
 clearDraft();releaseBody();mode=k;openCapture();
 ui.querySelector('.capture')?.classList.add('ay-shift');
}
function visitToday(){
 if(!routine.eligible())return;
 if(routine.handled()&&routine.wasPhoto()){
  const doc=$('planner')?.contentDocument,button=doc?.querySelector('.nav [data-action=profile]');
  if(button&&!button.hidden){button.click();return}
 }
 launchDay=routine.day();
 revisit=true;
 to('today');
}
function back(){
 if(sheet.open)return sheet.close();
 if(stage==='rating'&&!busy)return to('capture');
 if(stage==='plan'){
  if(['waiting','pair'].includes(previous)&&ticket)return openPortrait();
  if(previous==='capture'&&enabled())return openCapture();
  if(!routine.eligible())return menu();
  return visitToday();
 }
 if(stage==='today')return skipDay();
 if(busy||stage==='waiting')return menu();
 if(stage==='capture'&&bodyPreview)return openCapture();
 if(stage==='capture'&&draft){
  if(draft.day)return directPlan();
  clearDraft();return openCapture();
 }
 if(stage==='capture'&&firstVisit)return to('arrival');
 if(stage==='capture'&&retake)return directPlan();
 if(stage==='pair'){
  if(view==='current'){view='ideal';return drawPair()}
  return menu();
 }
 if(ticket)return menu();
 if(stage==='issue')return location.reload();
 openPlan();
}
$('back').onclick=back;
$('more').onclick=menu;
for(const k of ['face','body'])$(k).onclick=()=>{if(stage==='capture'&&mode!==k)change(k)};
let sculpture=null,previewURL=null,previewAsset=null;
// A short-lived stopwatch for this tab only. Server durations are not
// added to the handset's elapsed times because those intervals overlap.
let clock=null,shownJob=null,pointView=null;
function mark(t,key){
 if(clock&&clock.job===t.job&&clock[key]==null)clock[key]=performance.now()-clock.start;
}
function showTimes(){
 if(!clock||clock.job!==ticket?.job||stage!=='pair'||clock.result==null)return;
 const rows=[],seconds=v=>v<50?'不足 0.1 秒':(v/1000).toFixed(1)+' 秒';
 const row=(k,v)=>{if(Number.isFinite(v)&&v>=0)rows.push(k+'　'+seconds(v))};
 row('准备与加密',clock.ready);
 if(clock.line)row('连接 · '+clock.line,clock.sent-clock.ready);
 row('提交至确认',clock.accepted-clock.sent);
 row('从点击到成片点云',clock.first);
 row('从点击到看到成片',clock.photo);
 row('从点击到完整结果',clock.result);
 if(clock.server){
  rows.push('');
  row('服务端准备',clock.server.prepare);
  row('模型生成与接收',clock.server.image);
  row('初稿生成',clock.server.draft);
  row('对照原照审图',clock.server.review);
  if(clock.server.firstPassed)rows.push('初稿通过审图，直接入选');
  row('局部精修',clock.server.refine);
  row('两版盲选',clock.server.judge);
  row('模型评分',clock.server.score);
 }
 row('成片点云播放',clock.reveal);
 if(clock.shownAt!=null)row('手机解密与打开成片',clock.decoded-clock.shownAt);
 rows.push('',clock.background?'包含切到后台的时间。':'各阶段会重叠，耗时无需相加。');
 dialog('本次生成耗时',rows.join('\n'));
 $('sheetBody').querySelector('p').classList.add('timing');
}
// Scoring, local persistence and decoding may finish at any point. Only this
// foreground presentation owns the handoff from the winner to its score.
function clearPoints(){
 pointView?.end(false);
}
function revealWinner(t,image){
 if(shownJob===t.job||!t.unseen||!image.isConnected||document.hidden||
    ticket?.job!==t.job||!image.naturalWidth||!window.AydewPoints)return null;
 clearPoints();
 let art;
 try{art=window.AydewPoints.build(image)}catch{return null}
 const {canvas}=art;
 let settle;
 const done=new Promise(resolve=>{settle=resolve});
 const view=pointView={end,done};
 let raf=0,watchdog=0,start=null,last=null,elapsed=0;
 const foreground=()=>image.isConnected&&!document.hidden&&stage==='waiting'&&ticket?.job===t.job;
 const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 function end(complete){
  if(pointView!==view)return;
  pointView=null;clearTimeout(watchdog);cancelAnimationFrame(raf);
  image.style.removeProperty('opacity');
  canvas.remove();
  if(complete&&foreground()){
   shownJob=t.job;mark(t,'photo');
   if(clock?.job===t.job&&start!=null)clock.reveal=performance.now()-start;
  }
  settle();
  art.release();
 }
 function tick(time){
  if(!foreground())return end(false);
  try{
   if(start==null){start=time;last=time}
   // A slow paint should not consume the whole reveal in a single frame.
   elapsed+=Math.min(100,Math.max(0,time-last));last=time;
   const quiet=reduced.matches;
   const photo=quiet?Number(elapsed>=1500):smooth((elapsed-1500)/800);
   art.paint(quiet?1:.115+.885*smooth(elapsed/1270));
   canvas.style.opacity=quiet?1-photo:(.18+.82*smooth(elapsed/500))*(1-photo*photo*photo);
   image.style.opacity=photo;
   mark(t,'first');
   if(elapsed>=2500)return end(true);
   raf=requestAnimationFrame(tick);
  }catch{end(false)}
 }
 try{
  image.style.opacity=0;image.after(canvas);
  // Always release a failed compositor. Never mark an interrupted study seen.
  watchdog=setTimeout(()=>end(false),5500);
  raf=requestAnimationFrame(tick);
 }catch{end(false)}
 return done;
}
function clearPreview(){
 clearPoints();
 if(!previewURL)return;
 ui.querySelector('.winner-stage')?.remove();
 ui.querySelector('.waiting')?.classList.remove('with-ideal');
 free(previewURL);previewURL=null;previewAsset=null;
}
function presentWinner(t,img,url,sealed,blob){
 const frame=ui.querySelector('.waiting'),box=document.createElement('div');
 box.className='winner-stage';
 img.alt='AI 生成的理想照';img.className='early-ideal';box.append(img);
 clearTimeout(artTimer);artTimer=null;
 sculpture?.stop();sculpture=null;
 frame.prepend(box);frame.classList.add('with-ideal');
 previewURL=url;
 const asset=previewAsset={job:t.job,sealed,blob,image:img};
 mark(t,'decoded');
 asset.done=revealWinner(t,img);
 if(!asset.done)mark(t,'photo');
 return asset;
}
async function showPreview(t,state,s){
 if(previewURL||typeof state.preview!=='string')return;
 mark(t,'shownAt');
 const current=()=>s===serial&&ticket===t&&stage==='waiting'&&!document.hidden;
 let url;
 try{
  receivingPreview=true;
  const blob=await vault.photo(t,0,state.preview);
  const img=new Image();
  url=await loadPhoto(blob,img);
  if(!current()||(await vault.ticket())?.job!==t.job||!current())return;
  presentWinner(t,img,url,state.preview,blob);url=null;
 }catch{/* A lost preview can still be recovered from the final receipt. */}
 finally{receivingPreview=false;free(url)}
}
// These sketches illustrate a single portrait brief. Only received events
// advance the line or change the status announced to assistive technology.
const studies={
 portrait:'M28 7h-9v8m0 14v8h9m24 0h9v-8m0-14V7h-9 M25 35q3-3 9-4l1-5m10 0 1 5q6 1 9 4 M31 17c0-14 18-14 18 0 0 7-5 12-9 12s-9-6-9-12Zm0 0q5 0 10-6 2 4 8 5',
 eye:'M18 24C32 10 47 11 61 23 50 32 35 35 20 24 M19 24l-4-3m7 0-4-4m8 1-2-4 M21 12q17-9 32-2 M33 16a8.6 8.6 0 1 0 14 0 M35 35q7 2 15-1 M38 22a3 3 0 1 0 5-2',
 light:'M20 33h40 M25 32V18a12 12 0 0 1 24 0v14 M37 6v26 M25 20h24 M32 33l13 6m-1-6 13 4 M40 24l5-5 3 3 M26 25l5-4 5 4',
 hair:'M21 31C15 15 34 1 46 9c5-1 11 4 11 10 M44 9C39 21 25 19 23 34 M47 12C45 25 29 24 30 37 M20 24C25 14 30 15 35 11 M50 14q1 7 7 10m-9-4q1 6 12 10 M37 35q0-4 8-8',
 texture:'M21 27c8 0 15-6 19-17 6 12 6 23-4 25-7 2-12-1-15-8Z M28 30q8-2 11-10 M40 34q9-13 20-15c-1 13-9 19-20 15 M44 34l10-8 M30 19q-6-3-4-10 6 2 4 10',
 collar:'M32 5l-1 5-11 5-5 18m33-28 1 5 11 5 5 18 M30 11l-3 7 7 6-4 3 10 12 10-12-4-3 7-6-3-7 M31 10l9 22 9-22 M34 17q6 4 12 0 M52 30l6-1',
 profile:'M32 36c3-5 1-8-3-13-6-8 1-17 11-17 8 0 12 5 12 11l3 5-3 2-1 6c-1 3-7 1-10 0l1 7 M49 17l-4-1 M49 19l-3 1 M46 8C42 15 29 14 29 23 M34 21q-4-1-2 3 M49 27h3',
 pair:'M24 30H14V8h21v4m-11 4h22v22H24z M46 25h10V8H39 M26 35q2-4 6-4m6 0q5 1 6 4 M30 26a5 6 0 1 0 10 0 5 6 0 1 0-10 0 M51 29h10m-10 5h7'
};
const sculptureHTML='<div class="sculpture" aria-hidden="true"><canvas class="mist"></canvas><div class="soft-gem"></div><canvas class="jade"></canvas><canvas class="shine"></canvas></div>';
function study(slot,motif,line){
  slot.innerHTML='<span class="ink-study"><svg viewBox="0 0 80 44" focusable="false">'+
   '<path class="ink" d="'+studies[motif]+'"/><path class="glint" d="M62 3Q62 10 69 10Q62 10 62 17Q62 10 55 10Q62 10 62 3Z"/>'+
   '<circle class="glint" cx="69" cy="5" r="1"/></svg><span></span></span>';
  slot.querySelector('span span').textContent=line;
}
const portraitNotes=[
 ['portrait','正在为你生成理想照'],
 ['eye','保留你熟悉的眉眼'],
 ['light','让柔光勾勒出面部轮廓'],
 ['hair','为你搭配自然的发型'],
 ['texture','保留肌肤的细微纹理'],
 ['collar','为你挑选合适的领型'],
 ['profile','让镜头里的你更自然']
];
const scoreNotes=[['pair','正在对照原照和理想照'],['eye','对照两张照片的眉眼神采'],['profile','对照光影下的面部轮廓'],['hair','看看发型与你的适配度']];
let captionTimer,artTimer,restorePreview=false;
function stopMeter(){
 clearTimeout(captionTimer);clearTimeout(artTimer);artTimer=null;
 if(sculpture){sculpture.stop();sculpture=null}
}
function illustrate(node,title,notes){
 const note=node.querySelector('.note'),slot=node.querySelector('.folio-line');
 if(note.textContent===title)return;
 clearTimeout(captionTimer);
 note.textContent=title;
 const cards=notes||[['portrait',title]];
 let index=0;
 function next(){
  if(!node.isConnected||document.hidden||stage!=='waiting')return;
  const [motif,line]=cards[index++%cards.length];
  study(slot,motif,line);
  if(cards.length>1)captionTimer=setTimeout(next,5200);
 }
 next();
}
function meter(n,title){
 if(stage!=='waiting'){
  to('waiting');
  ui.innerHTML='<div class="surface waiting">'+sculptureHTML+'<div class="meter"><div class="folio-line" aria-hidden="true"></div><div id="progressBar" role="progressbar" aria-label="照片进度" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="note" role="status" aria-atomic="true"></p></div></div>';
 }
 const node=ui.querySelector('.waiting');
 // Do not compile shaders or warm unrelated diary assets before submission.
 if(!sculpture&&!artTimer&&n>2&&n<90&&!previewURL&&!pointView){
  artTimer=setTimeout(()=>{
   artTimer=null;
   if(!node.isConnected||document.hidden||previewURL||stage!=='waiting')return;
   try{sculpture=window.AydewJade.mount(node,reduced.matches);sculpture.update(+node.dataset.mark)}
   catch{node.classList.add('no-gl')}
  },90);
 }
 node.dataset.mark=n;
 if(n===35||n===55)warmArtwork();
 $('progressBar').setAttribute('aria-valuenow',n);
 $('progressBar').firstElementChild.style.transform='scaleX('+n/100+')';
 illustrate(node,title,n===35?portraitNotes:n===55?scoreNotes:null);
 try{sculpture?.update(n)}catch{sculpture?.stop();sculpture=null;node.classList.add('no-gl')}
}
function choosePhoto(){
 if(busy||draft||ticket&&ticket!==retake||stage!=='capture'||!validLink)return;
 if(Date.now()>=until)return openCapture();
 const input=$('library');
 pick={mode,revision};input.value='';input.click();
}
// Independent of the portrait slot, the saved daily photograph and the goal.
// Only this in-memory selection may read the score or export its card.
function updateRatingButton(){
 const button=ui.querySelector('[data-do=rate]');
 if(!button||!draft)return;
 const {checking,rating,ratingTask}=draft;
 button.disabled=!!checking;
 button.setAttribute('aria-busy',String(!!checking));
 button.querySelector('.rating-label').textContent=checking?'正在评分':rating?'查看评分':ratingTask?'取回评分':'OpenAI 评分';
 button.setAttribute('aria-description',rating?'查看本次评分':ratingTask?'只取回本次评分':'仅限成年本人。只将所选照片交给 OpenAI 评分，不生成理想照。');
 ui.querySelector('[data-do=generate]').disabled=!!checking;
}
function releaseRating(photo){
 const task=photo.ratingTask;
 photo.ratingTask=null;
 if(task)vault.daily.forget(task).catch(()=>{});
}
async function checkDaySource(photo){
 if(!photo.day)return true;
 const snap=await (await routine.book()).list();
 return photo.day===routine.day()&&photo.rev===snap.rev&&routine.eligible();
}
// A diary photograph can be removed in another tab while this screen is open.
async function revisitSource(photo){
 const valid=await checkDaySource(photo).catch(()=>false);
 if(photo!==draft)return;
 if(!valid){directPlan();notice('照片已更新，请重新选择。')}
 else if(!document.hidden&&stage==='rating')ui.hidden=false;
}
async function ratePhoto(recover=false){
 const photo=draft;
 const current=()=>photo===draft&&stage==='capture'&&mode==='face';
 const visible=()=>current()&&!document.hidden&&!sheet.open;
 if(!photo||busy||photo.checking||!canRate()||!visible())return;
 if(photo.rating)return to('rating');
 if(recover&&!photo.ratingTask)return;
 if(!photo.ratingTask&&!enabled())return notice('请用有效的内测链接重新打开');
 if(navigator.onLine===false)return notice('请联网后再试');
 const api=vault.daily;
 photo.checking=true;dismissNotice();updateRatingButton();
 try{
  if(!photo.ratingTask){
   // The decoder has already stripped metadata and encoded this exact JPEG.
   const req=await api.create(photo.blob,pass);
   if(!visible())return;
   const last=await vault.ticket();
   if(!visible())return;
   if(last?.job!==retake?.job||ticket?.job!==retake?.job||!await checkDaySource(photo)){
    if(visible()){directPlan();notice('照片已更新，请重新选择。')}
    return;
   }
   if(!visible())return;
   if(!enabled())return notice('请重新打开内测链接');
   photo.ratingTask=req.task;
   try{await api.submit(req)}
   catch(e){
    if(['busy','quota','invalid','expired','denied','missing','locked','unreachable','stale','incomplete'].includes(e.message)){
     photo.ratingTask=null;
     if(visible())notice(({
      unreachable:'连接失败，照片未提交',quota:'本次内测的评分额度已用完',
      invalid:'请换一张清晰的正脸照',denied:'请用有效的内测链接重新打开',
      expired:'请用有效的内测链接重新打开'
     })[e.message]||'暂时无法评分，请稍后再试');
     return;
    }
    // The upload may have reached the service. Never replay a POST.
   }
  }
  const task=photo.ratingTask;
  for(let n=0;n<32&&current()&&!document.hidden;n++){
   if(n)await new Promise(ok=>setTimeout(ok,1900));
   if(!current()||document.hidden)return;
   let state;
   try{state=await api.status(task)}
   catch(e){
    if(e.message==='missing'&&Date.now()-task.began<100000){
     if(n<2)continue;
     break;
    }
    throw e;
   }
   if(!current())return;
   if(state.status==='queued'||state.status==='running')continue;
   if(state.status!=='done')throw Error('invalid');
   const value=await api.read(task);
   if(!current())return;
   if(!await checkDaySource(photo)){
    if(current()){directPlan();notice('照片已更新，请重新选择。')}
    return;
   }
   if(!current())return;
   photo.rating=value;
   releaseRating(photo);
   if(visible())to('rating');
   return;
  }
  if(visible())notice('稍后可取回评分');
 }catch(e){
  if(!current())return;
  if(['expired','invalid','missing','denied'].includes(e.message)){
   releaseRating(photo);
   notice('未能评分，请重试或换一张正脸照');
  }else notice(photo.ratingTask?'连接中断，可取回评分':'暂时无法评分，请重试');
 }finally{
  photo.checking=false;
  if(current())updateRatingButton();
 }
}
// A successful replacement retires the old portrait and its text-only
// handle. Keep recoverable weekly requests on that original receipt.
async function waitingPlans(){
 const book=await window.AydewWeekBook.open();
 try{
  const data=await within(book.read(),4000);
  if(data===false)throw Error('storage');
  if(![1,2].includes(data?.v)||!data.pending)return [];
  const names={food:'饮食',skin:'护肤',hair:'发型',move:'运动'};
  const today=Date.parse(routine.day());
  return Object.keys(names).filter(m=>{
   const item=data.pending[m],r=item?.request;
   if(r?.module!==m||!/^[a-f0-9]{32}$/.test(r.requestId))return false;
   const age=today-Date.parse(item.date);
   if(!(age>=0&&age<7*86400000))return false;
   // The journal lasts seven days, but week-link can only resume a
   // request while its shorter-lived local credential is still present.
   const key=localStorage.getItem('aydew-week-key-1:'+r.requestId);
   return /^\d{13}\..+/.test(key)&&Number(key.slice(0,13))>Date.now();
  }).map(m=>names[m]);
 }finally{book.close()}
}
async function generate(){
 if(busy||!draft||draft.checking||mode!=='face'||stage!=='capture'||sheet.open||document.hidden)return;
 const photo=draft,prior=retake,started=performance.now();
 if(!enabled()){clearDraft();return openCapture()}
 busy=true;
 try{
  // One receipt lookup also covers a retired portrait with week-only access.
  const access=entryEdition&&vault.weekTicket?await vault.weekTicket():await vault.ticket();
  const last=access?.until?null:access;
  if(photo!==draft||document.hidden||stage!=='capture')return;
  if(outstanding(last)){
   ticket=retake=last;
   return dialog('上次的理想照还没取回','这张照片尚未提交。',b('portraitHome','查看生成进度')+b('dismiss','取消','dim'));
  }
  if(last?.job!==prior?.job||ticket?.job!==prior?.job){
   if(firstVisit){ticket=retake=last;return notice('影像已更新，请确认后重试。')}
   clearDraft();ticket=last;retake=null;showDay();return notice('影像已更新');
  }
  if(photo.day&&!await checkDaySource(photo)){
   directPlan();return notice('照片已更新，请重新选择。');
  }
  if(entryEdition&&access?.confirmed){
   const plans=await waitingPlans().catch(()=>null);
   if(photo!==draft||document.hidden||stage!=='capture'||!enabled())return;
   if(!plans)return notice('暂时无法读取本机计划，照片未提交，请重试。');
   if(plans.length)return dialog('先取回上次的计划？',
    '换照后将无法取回原进度。请先打开「'+plans.join('」「')+'」，查看原进度后再换照。',
    b('recoverPlans','打开四项计划')+b('dismiss','取消','dim'));
  }
  if(photo!==draft||document.hidden||!enabled())return;
  await enqueuePortrait(photo.blob,prior,started);
 }catch{
  if(stage!=='waiting')return notice('请重试');
  const existing=await vault.ticket().catch(()=>null);
  if(existing){ticket=existing;return schedule(10)}
  return issue('未能保存照片','没有上传照片。请检查浏览器可用空间。','返回拍照',openCapture);
 }finally{busy=false}
 if(pending)await send();
}
async function enqueuePortrait(blob,prior,started){
 retake=null;discard();
 meter(2,'正在加密照片');
 const job=await vault.prepare([blob],pass.invite,prior,{ticket:pass.permit,consent:'aydew-openai-portrait-1'});
 ticket=job.task;pending=job.data;clock={start:started,job:ticket.job};
}
// A separate, explicit retake from the diary uses the same in-place review.
async function useToday(){
 const t=ticket,day=routine.day(),at=revision;
 const current=()=>stage==='plan'&&routine.eligible()&&routine.wasPhoto()&&enabled()&&
   day===routine.day()&&t===ticket&&(!t||signedTask())&&!document.hidden&&at===revision;
 if(busy||!current())return;
 busy=true;
 let image;
 try{
  const db=await routine.book(),snap=await db.list();
  if(!current())return;
  if(!snap.ids.includes(day))return notice('今天还没有照片');
  image=await preparedDay((await db.read(day)).blob);
  if(!current()||(await db.list()).rev!==snap.rev)return;
  clearTimeout(alarm);++serial;mode='face';retake=t;
  draft={...image,day,rev:snap.rev};image=null;openCapture();
 }catch{notice('暂时无法读取本机相册')}
 finally{free(image?.url);busy=false}
}
{
 const input=$('library');
 input.oncancel=()=>{pick=null};
 input.onchange=async()=>{
  const stamp=pick,file=input.files?.[0];input.value='';pick=null;
  const current=()=>stamp?.mode===mode&&stamp.revision===revision&&stage==='capture'&&(!ticket||ticket===retake);
  if(!file||busy||!current())return;
  busy=true;
  let image;
  try{
   image=await prepare(file);
   if(!current()){free(image.url);return}
   if(mode==='body'){
    // Keep the old image and the picker in place until a replacement is ready.
    const photo=new Image();
    photo.alt='本次身材照';photo.draggable=false;photo.src=image.url;
    try{await photo.decode()}catch{
     free(image.url);if(!current())return;
     throw Error('这张照片暂时无法打开，请重新选择。');
    }
    if(!current()){free(image.url);return}
    const track=$('track');
    track.onkeydown=track.onscroll=null;
    track.removeAttribute('tabindex');track.removeAttribute('aria-label');
    track.replaceChildren(photo);track.scrollLeft=0;
    ui.querySelector('.label')?.remove();
    ui.querySelector('.dots')?.remove();
    ui.querySelector('[data-do=library]').setAttribute('aria-label','更换身材照');
    releaseBody();bodyPreview=image.url;resetOverlay();return;
   }
   if(!enabled()){free(image.url);return openCapture()}
   draft=image;resetOverlay();render();
  }catch(e){notice(e.message||'这张照片暂时无法打开，请重新选择。')}
  finally{busy=false}
 };
}
function schedule(ms){
 clearTimeout(alarm);
 if(!document.hidden)alarm=setTimeout(resume,report&&expires>Date.now()?Math.min(ms,expires-Date.now()):ms);
}
async function confirm(t){
 if(!t.confirmed)await vault.confirmReceipt(t);
 if(t?.job!==ticket?.job)return;
 ticket=t;pending=null;
}
async function send(){
 if(!pending||!ticket||busy)return;
 const t=ticket;busy=true;clearTimeout(alarm);++serial;meter(5,'正在连接生成服务');
 let error;
 const running=()=>{
  if(ticket===t&&stage==='waiting'&&!document.hidden)meter(35,'正在生成理想照');
 };
 if(clock?.job===t.job)clock.ready=performance.now()-clock.start;
 const connected=line=>{
  if(clock?.job===t.job){clock.line=line;clock.sent=performance.now()-clock.start}
  if(ticket===t&&stage==='waiting')meter(5,'正在发送照片 · '+line);
 };
 try{await vault.submit(pending,t,running,connected);mark(t,'accepted')}catch(e){error=e.message}
 try{
  if(t!==ticket)return;
  if(error==='unreachable')return issue('两条线路暂时都没连上','本次未发送照片。请切换 Wi-Fi 或手机流量后再试。','重新连接',send);
  if(['denied','invalid','quota','busy'].includes(error)){
   await vault.drop(t);ticket=await vault.ticket();pending=null;
   if(ticket)return issue('未能提交照片','原有影像已保留。','成长计划',directPlan);
   if(error==='busy')issue('暂时无法生成','照片未提交，请稍后重试。','返回拍照',openCapture);
   else issue(error==='quota'?'暂时无法生成':'未能提交照片','照片未提交，请打开最新链接。','成长计划',openPlan);
   return;
  }
  if(!error){await confirm(t);running()}
 }catch{/* Reconcile this exact job with the relay. */}
 finally{busy=false}
 // On a reload WebKit may reject the old upload before it reports pagehide.
 // Let hidePrivate cancel the old tab's receipt check. A live tab still
 // recovers the existing job, without posting a second photograph.
 if(error==='network')return schedule(140);
 await resume();
}
const fmt=v=>v.toFixed(1);
async function loadPhoto(blob,img=new Image()){
 if(!blob)return null;
 const url=URL.createObjectURL(blob);img.src=url;
 try{await img.decode();if(!img.naturalWidth)throw Error();return url}
 catch{free(url);throw Error('invalid')}
}
async function receive(t,state,s){
 const valid=()=>s===serial&&ticket===t&&!document.hidden&&Date.parse(state.expires)>Date.now();
 if(state.items!==2||!t.confirmed)throw Error('invalid');
 if(report){expires=Date.parse(state.expires);if(!Number.isFinite(expires)||expires<=Date.now())throw Error('expired');ui.hidden=false;schedule(60000);return}
 meter(90,'正在接收你的理想照');
 // The live preview, bundled final receipt and recovered receipt all use the
 // same authenticated selection. An album visit never starts a new reveal.
 const sealed=state.images?.[0];
 let asset=previewAsset?.job===t.job&&typeof sealed==='string'&&previewAsset.sealed===sealed?previewAsset:null;
 if(!asset&&previewURL)clearPreview();
 if(!asset)mark(t,'shownAt');
 const owns=async()=>valid()&&(await vault.ticket())?.job===t.job&&valid();
 let a=null,z=null;
 try{
  // Start the winner immediately. A large original, its score or a slow
  // archive must not keep the winning pixels waiting in a queue.
  const selected=new Image();
  const result=await Promise.allSettled([
   vault.front(t).then(async raw=>{a=await loadPhoto(raw);return raw}),
   asset?asset.blob:vault.photo(t,0,sealed??undefined).then(async photo=>{
    z=await loadPhoto(photo,selected);
    if(t.unseen&&stage==='waiting'&&await owns()){
     asset=presentWinner(t,selected,z,sealed,photo);z=null;
    }
    return photo;
   }),
   vault.report(t,1)
  ]);
  if(!valid())return;
  const failed=result.find(r=>r.status==='rejected');
  if(failed)throw failed.reason;
  const [raw,photo,score]=result.map(r=>r.value);
  if(score.rubric!=='portrait36'||!Number.isFinite(score.current)||!Number.isFinite(score.ideal))throw Error('invalid');
  meter(96,pointView?'理想的你，正在显现':'正在打开你的影像');
  if(!await owns())return;
  if(t.batchPending){await vault.delivered(t);if(!await owns())return}
  const pair={raw,photo,score};
  // A new submission may fill the exact empty revision created by this reset.
  // Any later edit or individual deletion leaves the usual overwrite guard intact.
  let saved=await library.save(t,pair,valid).catch(()=>({state:'error'}));
  if(saved.state==='held'&&saved.rev&&t.unseen&&valid()){
   try{
    if(localStorage.getItem(freshAlbum)===saved.rev)
     saved=await library.save(t,pair,valid,saved.rev);
   }catch{}
  }
  if(saved.state==='saved')try{localStorage.removeItem(freshAlbum)}catch{}
  if(!await owns())return;
  if(asset){
   // A foreground job gets one complete showing even with a zero gap before
   // its score. A hidden tab drops its canvas and retries only an unseen job.
   if(asset.done)await asset.done;
   if(!await owns()||previewAsset!==asset||!previewURL)return;
   z=previewURL;previewAsset=previewURL=null;
  }
  meter(100,'理想照已送达');
  expires=Date.parse(state.expires);front=a;ideal=z;report=score;a=z=null;view='ideal';
  if(saved.state==='saved')expires=Infinity;
  else if(raw)albumCopy={pair};
  if(routine.day(new Date(t.began))===routine.day())routine.mark();
  // Carry the same decoded element into the result. Do not flash white
  // or briefly load a second copy of the winner while the score enters.
  const before=asset?.image.getBoundingClientRect();
  to('pair');
  if(before)settlePortrait(asset.image,before);
  mark(t,'photo');
  mark(t,'result');
  // A successfully delivered new portrait unlocks a fresh week once per
  // test edition. Reopening an old pair, cancelling or failing does not.
  if(t.unseen&&entryEdition&&enabled()&&enteredEdition())routine.week.startEdition(entryEdition);
  if(expires!==Infinity)schedule(60000);
  if(saved.state==='held'&&t.unseen)offerArchive();
  if(saved.state==='error')notice('本机未存入，可在「更多」重试。');
  if(saved.state==='incomplete')notice('原照已不可用，未改动本机影像。');
  vault.viewed(t).catch(()=>{});
 }finally{free(a);free(z)}
}
async function offerArchive(){
 const copy=albumCopy,t=ticket;
 if(!copy||busy||stage!=='pair')return;
 const current=await library.inspect(t).catch(()=>null);
 if(copy!==albumCopy||t!==ticket||stage!=='pair'||document.hidden)return;
 if(!current)return notice('暂时无法读取本机相册，请稍后再试。');
 if(current.state==='saved'){albumCopy=null;expires=Infinity;clearTimeout(alarm);return}
 copy.rev=current.rev;
 dialog('替换起点和理想照？','同步更新计划目标，保留每日照片和打卡。',
  b('replacePair','确认替换')+b('dismiss','保留原图'));
}
async function replaceArchive(){
 const copy=albumCopy,t=ticket;
 if(!copy?.rev||!t||busy||stage!=='pair')return;
 const valid=()=>ticket===t&&copy===albumCopy&&stage==='pair'&&!document.hidden;
 busy=true;
 try{
  const result=await library.save(t,copy.pair,valid,copy.rev);
  if(valid()&&result.state==='saved'){
   clearTimeout(alarm);albumCopy=null;expires=Infinity;
   if(!sameGoal()&&!window.AydewGoal?.set(report.current,report.ideal,'portrait36',t.began))
    return notice('照片已保存，计划目标未更新。');
   routine.observe(report,t.began);
   notice('起点和理想已保存',{photoSaved:true});
  }
 }catch{if(valid())notice('这次没有替换，请重新确认。')}
 finally{busy=false}
}
async function fromAlbum(t,s){
 const current=()=>s===serial&&ticket?.job===t.job&&!document.hidden;
 const saved=await library.inspect(t);
 if(!current()||saved.state!=='saved')return false;
 let a,z;
 try{
  a=await loadPhoto(saved.start);z=await loadPhoto(saved.ideal);
  if(!current()||(await vault.ticket())?.job!==t.job||
    (await (await routine.book()).list()).rev!==saved.rev||!current())return false;
  discard();front=a;ideal=z;a=z=null;report=saved.report;expires=Infinity;
  ticket=t;view='ideal';to('pair');
  if(t.unseen)vault.viewed(t).catch(()=>{});
  return true;
 }finally{free(a);free(z)}
}
async function resume(){
 if(document.hidden||busy||!validLink)return;
 clearTimeout(alarm);
 const s=++serial;
 let t;
 try{
  t=await vault.ticket();
  if(s!==serial)return;
  if(t?.job!==ticket?.job){
   discard();clearDraft();releaseBody();pending=null;ticket=t;
   if(!t){mode='face';return openCapture()}
  }
  if(!t||retake===ticket&&ticket?.job===t.job)return;
  mode='face';
  if(isActivity()){ui.hidden=false;return}
  if(report&&expires===Infinity){ui.hidden=false;return}
  if(report&&expires<=Date.now()){discard();meter(7,'正在确认进度')}
  if(!report&&stage!=='waiting')meter(7,'正在确认进度');
  if(!report&&t.confirmed&&!t.unseen&&await fromAlbum(t,s).catch(()=>false))return;
  if(s!==serial||document.hidden)return;
  const result=await vault.status(t,restorePreview);
  if(s===serial)restorePreview=false;
  if(s!==serial||document.hidden)return;
  await confirm(t);
  if(s!==serial)return;
  if(result.status==='done'){
   if(clock?.job===t.job&&result.times){
    const server=clock.server={firstPassed:result.times.firstPassed===true};
    for(const key of ['prepare','image','draft','review','refine','judge','score']){
     const v=result.times[key];
     if(Number.isInteger(v)&&v>=0&&v<=460000)server[key]=v;
    }
   }
   await receive(t,result,s);return;
  }
  if(result.status==='failed'){
   if(t.batchPending){
    await vault.drop(t,false,true);
    if(s!==serial)return;
    ticket=await vault.ticket();pending=null;discard();
    issue('本次未完成','没有收到完整的理想照和评分。不会自动重试。','成长计划',directPlan);return;
   }
   await vault.clearFront(t).catch(()=>{});
   if(s===serial)issue('本次未完成','没有收到完整的理想照和评分。不会自动重试。','重新拍照',
    ()=>dialog('重新拍照？','移除这次未完成的任务，回到拍摄页。',b('erase','返回拍摄页')));
   return;
  }
  if(result.status==='queued'){meter(10,'已收到照片，等待处理');schedule(3000);return}
  if(result.status!=='running'||!Number.isInteger(result.count)||result.count<0||result.count>6)throw Error('invalid');
  const n=result.count;
  // Disregard either candidate if a legacy stream is still in flight.
  if(n>=6)meter(75,'正在传回结果');
  else if(n>=4)meter(55,'正在对照两张照片');
  else if(n>=2)meter(35,'正在生成理想照');
  else meter(15,'正在读取正脸照');
  if(typeof result.preview==='string'){
   await showPreview(t,result,s);
   if(s!==serial||document.hidden)return;
  }
  // No sleep between events on the live reader. Reconnects still back off.
  schedule(vault.connected?.(t)?0:result.preview?50:2600);
 }catch(err){
  if(s!==serial||document.hidden)return;
  if(t&&err.message==='missing'&&!t.confirmed){
   if(pending)return issue('还没收到照片','照片仍在本机。重试会沿用同一份回执。','重新提交',send);
   if(Date.now()-t.began<120000){
    meter(7,'正在确认提交');schedule(4000);return;
   }
  }
  if(t&&['missing','expired'].includes(err.message)){
   const actual=await vault.ticket().catch(()=>undefined);
   if(s!==serial)return;
   if(actual===undefined)return schedule(4000);
   if(actual?.job!==t.job||actual.confirmed!==t.confirmed)return schedule(100);
   await vault.drop(t,t.confirmed===true,!!t.batchPending);
   if(s!==serial)return;
   discard();ticket=await vault.ticket();pending=null;
   if(ticket)return issue('任务已结束','原有影像已保留。','成长计划',directPlan);
   if(t.confirmed)return issue('任务已结束','影像已过期、已删除或未能提交。','成长计划',directPlan);
   return issue('任务已结束','影像已过期、已删除或未能提交。',enabled()?'返回拍照':'成长计划',enabled()?openCapture:directPlan);
  }
  if(report&&Date.now()<expires){ui.hidden=false;schedule(15000);return}
  discard();
  issue(err.message==='unreachable'?'两条线路暂时都没连上':'连接暂时中断','已保留任务编号，恢复连接后只查询进度。','重新检查',resume);
  schedule(9500);
 }
}
function settlePortrait(image,before){
 const target=ui.querySelector('.result .portrait img');
 if(!target||image.src!==target.src)return;
 ui.querySelector('.result').classList.add('from-winner');
 image.className='';image.draggable=false;
 target.replaceWith(image);
 if(reduced.matches||!image.animate||!before.height)return;
 const after=image.getBoundingClientRect();
 if(!after.height)return;
 const x=before.x-after.x+(before.width-after.width)/2;
 const y=before.y-after.y+(before.height-after.height)/2;
 const from='translate('+x+'px,'+y+'px) scale('+before.height/after.height+')';
 image.animate([{transform:from},{transform:'none'}],{duration:430,easing:'cubic-bezier(.22,.78,.19,1)'});
}
function drawPair(changed=false){
 clearPoints();
 if(!report)return;
 if(expires<=Date.now())return resume();
 if(!front)view='ideal';
 const goal=view==='ideal',tag=goal?'理想的你':'现在的你';
 const compareMark='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M8 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M16 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3"/></svg>';
 const actions=(front?b('compare',compareMark+(goal?'对照原照':'查看理想照'),'minor'):b('save','保存理想照','minor'))+
  b('plan','解锁更好的自己'+svg('arrow'),'pill');
 showReport({tag,goal,changed,actions,url:goal?ideal:front,total:report[view],first:report.first?.[view],
  rows:report.rows.map(row=>({name:row.name,value:row[view]}))});
 ui.querySelector('[data-do="plan"]').setAttribute('aria-label','解锁更好的自己');
}
function drawRating(){
 const {total,first,rows}=draft.rating;
 const icon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15V2m-4 4 4-4 4 4M7 9H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2"/></svg>';
 const actions=b('shareRating',icon+'分享','minor')+b('generate','OpenAI 生成理想照','pill');
 showReport({tag:'现在的你',goal:false,actions,url:draft.url,total,first,
  rows:rows.map((value,i)=>({name:vault.daily.names[i],value}))});
 const share=ui.querySelector('[data-do=shareRating]');
 share.setAttribute('aria-label','分享或保存评分图');
 share.setAttribute('aria-haspopup','dialog');
 ui.querySelector('[data-do=generate]').setAttribute('aria-description','将这张照片交给 OpenAI 生成理想照，并对两张照片评分。');
}
function showReport({tag,goal,changed,actions,url,total,first,rows}){
 ui.innerHTML='<div class="scroll result'+(changed?' comparing':'')+(stage==='rating'?' rating':'')+'" data-view="'+(goal?'ideal':'current')+'">'+
 b('enlarge','<img alt="'+tag+'" draggable="false">','portrait')+
 '<div class="summary"><h1>'+tag+'</h1>'+
 b('score',fmt(total)+'<small> / 10</small>','total')+'</div>'+
 '<div class="lines" role="group" aria-label="六项评分"></div>'+
 '<div class="nexts">'+actions+'</div></div>';
 const image=ui.querySelector('.portrait img');
 image.alt=goal?'AI 生成的理想照':'本人原照';
 image.src=url;
 ui.querySelector('.portrait').setAttribute('aria-label','放大'+image.alt);
 ui.querySelector('.total').setAttribute('aria-label','查看评分依据，'+fmt(total)+' 分');
 const lines=ui.querySelector('.lines');
 if(first){
  const note=document.createElement('div');
  note.className='first-look';
  for(const [label,text] of [['亮点',first.highlight],['试试',first.change]]){
   const row=document.createElement('p'),key=document.createElement('span');
   key.textContent=label;
   row.append(key,document.createTextNode(text));note.append(row);
  }
  lines.before(note);
  note.closest('.result').classList.add('with-look');
 }
 for(const [i,row] of rows.entries()){
  const line=document.createElement('button');line.className='line';line.dataset.do='row'+i;
  const name=document.createElement('span'),value=document.createElement('em');
  name.textContent=row.name;value.textContent=fmt(row.value);
  line.setAttribute('aria-label',row.name+' '+value.textContent+' 分');
  line.setAttribute('aria-haspopup','dialog');
  line.append(name,value);lines.append(line);
 }
}
function ratingAction(action){
 const photo=draft,s=photo?.rating;
 if(!s)return;
 if(action==='shareRating'){
  if(!window.AydewScoreCard)return notice('请联网重新打开后再试');
  return window.AydewScoreCard.open(photo.url,s,vault.daily.names);
 }
 if(action==='enlarge'){
  dialog('现在的你','','<img class="largePhoto" alt="本人原照">');
  sheet.querySelector('.largePhoto').src=photo.url;return;
 }
 if(action==='score')return dialog('评分依据',(s.first?'第一印象 '+fmt(s.first.mark/10)+' 分，占 70%。六项各占 5%。':
  '前五项各占 14%，个人辨识度与气质占 30%。')+'\n\n只评价这张照片的呈现效果。');
 if(/^row[0-5]$/.test(action)){
  const i=Number(action.slice(-1));
  dialog(vault.daily.names[i]+'  '+fmt(s.rows[i]),s.tips[i]);
 }
}
function sameGoal(){
 const old=window.AydewGoal?.range?.();
 return report&&old?.rubric==='portrait36'&&((!old.anchor&&!report.grooming)||(old.source||old.anchor)===ticket?.began)&&old.start===report.current&&old.target===report.ideal;
}
function openPlan(confirmed=false){
 if(busy||stage==='plan')return;
 if(stage==='today')return skipDay();
 if(stage==='capture')routine.mark();
 if(stage==='pair'&&report&&expires===Infinity&&!sameGoal()&&window.AydewGoal){
  if(!confirmed&&AydewGoal.read())return dialog('更新计划目标？','改用这组照片的评分，保留打卡和造型进度。',b('switchGoal','更新目标')+b('keepGoal','保留原目标'));
  if(!AydewGoal.set(report.current,report.ideal,'portrait36',ticket?.began))return notice('无法保存目标，请检查本机存储。');
 }
 planScreen();
}
let revealFour=false;
function planScreen(){
 revealFour=stage==='pair';
 if(revealFour&&expires===Infinity&&sameGoal())routine.observe(report,ticket?.began);
 previous=stage;++serial;clearTimeout(alarm);to('plan');
}
function drawPlan(){
 ui.replaceChildren();ui.hidden=true;const unlock=revealFour;revealFour=false;routine.show(unlock);
}
async function erase(){
 const t=ticket;if(!t||busy)return;
 busy=true;clearTimeout(alarm);++serial;
 try{
  await vault.forget(t);clearAccess();
  if(sameGoal())window.AydewGoal.clear();
  discard();ticket=pending=null;mode='face';openCapture();notice('本次任务已删除');
 }catch{notice('未确认删除，请联网重试。');schedule(7000)}
 finally{busy=false}
}
function act(action){
 if(!action||skipClick)return;
 if(action==='rate')return ratePhoto();
 if(action==='generate'){
  if(stage==='rating'&&draft?.rating&&!busy&&!sheet.open&&!document.hidden)to('capture');
  return generate();
 }
 if(action==='timing')return showTimes();
 if(sheet.open)sheet.close();
 if(action==='library')return choosePhoto();
 if(action==='again')return change(mode);
 if(action==='shoot')return todayChooser('todayCamera');
 if(action==='useFile')return todayChooser('todayFile');
 if(action==='skip')return skipDay();
 if(action==='visitToday')return visitToday();
 if(action==='initial')return startOver();
 if(action==='useToday')return useToday();
 if(action==='portraitHome')return openPortrait();
 if(action==='recoverPlans'&&stage==='capture'&&draft&&!busy){revealFour=true;return directPlan()}
 if(action==='weekLocal'&&stage==='plan')return routine.week.local();
 if(action==='weekHome'&&stage==='plan')return routine.week.home();
 if(action==='info')return privacy();
 if(action==='restartLocal'&&enabled()&&!busy)return dialog('重新开始？','清空本机的照片、评分、资料、计划和打卡。保留入口，无法撤销。',b('confirmLocal','清空并重新开始')+b('dismiss','取消','dim'));
 if(action==='confirmLocal')return restartLocal();
 if(action==='deleteWeek'&&weekToDelete)return dialog('删除文字计划资格？','删除后无法再用本次资格生成 AI 计划。已保存的计划、相册和打卡记录保留。',b('eraseWeek','确认删除'));
 if(action==='eraseWeek')return deleteWeek();
 if(action==='resolve')return problem?.action();
 if(action==='plan')return openPlan();
 if(action==='switchGoal')return openPlan(true);
 if(action==='keepGoal')return planScreen();
 if(action==='archive')return offerArchive();
 if(action==='replacePair')return replaceArchive();
 if(action==='delete'&&ticket)return dialog('删除本次任务？','将清除中转记录、本次生成资格和计划目标。保留资料里的照片、评分与打卡。',b('erase','确认删除'));
 if(action==='erase')return erase();
 if(stage==='rating')return ratingAction(action);
 if(!report)return;
 if(action==='compare'&&front) {view=view==='ideal'?'current':'ideal';return drawPair(true)}
 if(action==='enlarge'){
  dialog(view==='ideal'?'理想的你':'现在的你','','<img class="largePhoto" alt="放大影像">'+(view==='ideal'?b('save','保存理想照'):''));
  sheet.querySelector('.largePhoto').src=view==='ideal'?ideal:front;return;
 }
 if(action==='save'){
  const a=document.createElement('a');a.href=ideal;a.download='AYDEW.jpg';document.body.appendChild(a);a.click();a.remove();return;
 }
 if(action==='score')return dialog('评分依据','理想照由 AI 生成。\n'+(report.first?'这张照片的第一印象为 '+fmt(report.first[view].mark/10)+' 分。\n':'')+report.method+'\n\n实拍 '+fmt(report.current)+'　→　理想 '+fmt(report.ideal));
 if(/^row[0-5]$/.test(action)){
  const row=report.rows[+action.slice(-1)];
  dialog(row.name,'实拍 '+fmt(row.current)+'　→　理想 '+fmt(row.ideal)+'\n\n'+row.tip);
 }
}
for(const node of [sheet,ui])node.addEventListener('click',e=>act(e.target.closest('[data-do]')?.dataset.do));
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});
let touch=null;
ui.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
ui.addEventListener('touchend',e=>{
 if(!touch||!front||stage!=='pair')return;
 const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(dy)){
  const next=dx>0?'current':'ideal';
  if(view!==next){view=next;drawPair(true)}
 }
 touch=null;
},{passive:true});
function hidePrivate(){
 if(stage==='waiting'){
  restorePreview=true;
  if(clock&&clock.result==null)clock.background=true;
  // Jade already pauses on visibilitychange. Keep its GPU resources.
  clearTimeout(captionTimer);clearTimeout(artTimer);artTimer=null;
  ui.querySelector('.waiting .note').textContent='';
 }
 clearPreview();++serial;clearTimeout(alarm);
 if(stage==='rating'){ui.hidden=true;resetOverlay()}
 if(report&&stage==='pair'){ui.hidden=true;resetOverlay()}
}
function wake(foreground=false){
 if(document.hidden||busy||stage==='boot'||stage==='intro'||stage==='arrival')return;
 if(stage==='rating'){
  if(draft?.day)return revisitSource(draft);
  ui.hidden=false;return;
 }
 if(stage==='capture'&&draft?.ratingTask){ratePhoto(true);return}
 if(stage!=='waiting'&&(pick||dayPick||draft||bodyPreview||firstVisit)&&launchDay===routine.day())return;
 if(foreground&&!ticket?.unseen&&stage!=='waiting'){
  if(launchDay!==routine.day()||stage==='today'&&!revisit&&routine.handled()){
   dayPick=null;return showDay();
  }
  if(stage==='capture')return showDay();
  if(stage==='pair'&&routine.handled())return directPlan();
 }
 if(isActivity()){
  if(report&&Date.now()>=expires)discard();
  if(stage==='plan')routine.show();
  return;
 }
 if(stage==='waiting'&&!ui.querySelector('.waiting .note').textContent){
  if(+ui.querySelector('.waiting').dataset.mark===55)meter(55,'正在对照两张照片');
  else if(ticket?.confirmed&&ticket?.unseen)meter(35,'正在生成理想照');
  else meter(7,'正在确认进度');
 }
 if(validLink&&(stage==='waiting'||stage==='pair'||ticket||stage==='capture'))resume();
}
document.addEventListener('visibilitychange',()=>document.hidden?hidePrivate():wake(true));
window.addEventListener('pagehide',()=>{
 hidePrivate();pick=dayPick=null;revision++;
 if(draft||bodyPreview){clearDraft();releaseBody();if(stage==='rating')to('capture');else if(stage==='capture')render()}
});
window.addEventListener('pageshow',e=>{if(e.persisted)wake(true)});
window.addEventListener('online',()=>{wake();recoverAlbum()});
window.addEventListener('storage',e=>{
 if(e.key==='aydew.beta.restarted'&&e.newValue){
  sessionStorage.removeItem(editionKey);return location.reload();
 }
 if(e.key===routine.dayKey||e.key==='aydew-album-change'||e.key===routine.diaryKey){
  if(e.key==='aydew-album-change'&&draft?.day)revisitSource(draft);
  if(e.key==='aydew-album-change'&&isActivity()&&report)discard();
  if(e.key==='aydew-album-change'&&stage==='pair'&&ticket&&expires===Infinity){
   const t=ticket;
   library.inspect(t).then(state=>{
    if(t===ticket&&stage==='pair'&&state.state!=='saved'){discard();directPlan()}
   }).catch(()=>{});
  }
  if(!document.hidden&&stage==='today'&&!busy&&!dayPick){
   if(routine.handled()||!routine.eligible())directPlan();
   else if(e.key==='aydew-album-change')showDay();
  }
  return;
 }
 if(validLink&&(!e.key||e.key==='aydew-receipt-change'||e.key==='aydew-pilot-v1-'+id+':direct')){
  if(stage==='intro'||stage==='arrival'||stage==='boot')return;
  // Another tab's progress must not navigate away from the new visit.
  if(firstVisit&&(stage==='capture'||stage==='rating')){
   const at=revision;
   vault.ticket().then(t=>{
    if(firstVisit&&at===revision&&!busy&&!draft)ticket=retake=t||null;
   }).catch(()=>{});
   return;
  }
  clearPreview();
  if(isActivity()){
   if(report){discard();resetOverlay()}
   vault.ticket().then(t=>{if(isActivity()&&!busy)ticket=t}).catch(()=>{});
   return;
  }
  if(report&&stage==='pair'){ui.hidden=true;resetOverlay()}
  if(!document.hidden&&!busy)resume();
 }
});
(async()=>{
 const warm=routine.seen();
 let earlier=false;
 try{earlier=sessionStorage.getItem(entry+'-seen')==='1'}catch{}
 if(!validLink){
  if(routine.installed||warm){routine.remember();return showDay()}
  return issue('请打开完整链接','从朋友发来的链接或二维码打开。','成长计划',openPlan);
 }
 try{ticket=await vault.open()}catch{
  if(warm||routine.installed)return showDay();
  return issue('需要本机存储','请用Safari 打开原链接。','重试',()=>location.reload());
 }
 try{
  if(enabled())await vault.batchAccess(until,pass);
  else if(!hash.toString()||Date.now()>=until)pass=await vault.batchAccess(until);
 }catch{}
 // A new navigation (even the same QR and release) always starts at the
 // opening. Reloading an in-flight job in its own tab still recovers it.
 const navigation=performance.getEntriesByType?.('navigation')?.[0]?.type;
 const resumeReload=navigation==='reload'&&outstanding(ticket)&&!fromInvite;
 if(enabled()&&!resumeReload&&(fromInvite||!routine.installed||!enteredEdition())){
  firstVisit=true;
  return to('intro');
 }
 if(ticket){
  routine.remember();
  // Only resume work the user hasn't seen. A previous result remains
  // accessible from More, without forcing another round trip at launch.
  if(!signedTask()||ticket.batchPending)return resume();
  if(routine.day(new Date(ticket.began))===launchDay)routine.mark(launchDay);
  showDay();recoverAlbum();return;
 }
 // Safari may copy the intro cookie into a brand new Home Screen app
 // without its encrypted album. An installation link must still reach capture.
 if(routine.installed&& param.get('home')==='1'&&hash.get('join')&&enabled()&&warm&&!routine.seenHere()){
  routine.remember();return openCapture();
 }
 if(warm||earlier||routine.installed&&!proof(pass)){
  routine.remember();return showDay();
 }
 if(!enabled())return openCapture();
 routine.remember();
 to('intro');
})();
})();
