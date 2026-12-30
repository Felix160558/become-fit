'use strict';
// Daily photos use the same on-device encrypted album as My Profile. This
// module deliberately has no reference to the relay, invitation or API.
window.AydewRoutine=(()=>{
 const diaryKey='aydew.daily.v27',seenKey='aydew.beta.opening.v1',dayKey='aydew.beta.day.v1';
 const byId=id=>document.getElementById(id);
 const installed=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches;
 let memoryDay='',frame=null,ready=null,observer=null,album=null,actions=null;
 const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
 const save=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
 const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const clock=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 function profile(){
  try{
   const diary=JSON.parse(read(diaryKey));
   if(!diary||diary.empty)return null;
   return diary.p;
  }catch{return null}
 }
 // Match AY.wakeDay in the existing planner, including night-shift routines.
 function day(now=new Date()){
  const p=profile(),time=/^([01]\d|2[0-3]):[0-5]\d$/;
  if(!time.test(p?.wake)||!time.test(p?.bed))return date(now);
  const wake=clock(p.wake),edge=(wake-Math.floor(((wake-clock(p.bed)+1440)%1440)/2)+1440)%1440;
  const n=now.getHours()*60+now.getMinutes(),d=new Date(now);
  if(edge<=wake&&n<edge)d.setDate(d.getDate()-1);
  if(edge>wake&&n>=edge)d.setDate(d.getDate()+1);
  return date(d);
 }
 function seen(){
  if(read(seenKey)==='1')return true;
  try{return document.cookie.split(/;\s*/).includes('aydew_intro=1')}catch{return false}
 }
 function remember(){
  save(seenKey,'1');
  // Installation can transfer this one non-sensitive UI preference. Never
  // put receipts, photos, invite tokens or profile information in cookies.
  if(location.protocol==='https:')try{
   document.cookie='aydew_intro=1; Path='+new URL('./',location.href).pathname+'; Max-Age=31536000; SameSite=Lax; Secure';
  }catch{}
 }
 const handled=()=>(read(dayKey)||memoryDay)===day();
 function mark(stamp=day(),photo=false){
  if(stamp!==day())return false;
  if(photo)save(dayKey+'.photo',stamp);
  memoryDay=stamp;save(dayKey,stamp);return true;
 }
 const wasPhoto=()=>read(dayKey+'.photo')===day();
 const eligible=()=>{const p=profile();return !p||p.adult==='yes'};
 const active=()=>byId('shell').dataset.stage==='plan';
// Keep the existing diary mounted. Only the count-free questionnaire and
 // today's eligible hints are shared with the weekly planner.
 let weekly=null,attempt=0,bookLoading=null;
 function weekContext(){
  const prefill={food:{},skin:{},hair:{},move:{}},limited=[],stamp=day();
  let record;
  try{record=JSON.parse(read(diaryKey))}catch{}
  if(!record||record.empty||record.version!==1||!record.p)return {stamp,prefill,limited};
  const p=record.p,today=record.d?.[stamp]||{};
  if(p.goal==='shape')prefill.food.aim=prefill.move.aim='mix';
  if(p.goal==='strong')prefill.move.aim='strength';
  if(p.cook==='home')prefill.food.source='cook';
  if(p.sourceMeal===false&&[2,3].includes(+p.mealCount))prefill.food.meals=+p.mealCount===2?'two':'three';
  if(p.sourceTrain===false){
   const cap={5:'five',10:'ten',20:'twenty',30:'thirty'}[+p.minutes];
   if(cap)prefill.move.time=cap;
   if(['none','bell'].includes(p.equipment))prefill.move.gear=p.equipment==='bell'?'bell':'body';
  }
  // A saved "yes" can be an old default. Never use it as consent or clearance.
  const blocked=p.safe==='no'||p.adult==='no';
  if(blocked||p.foodSafe==='no'||p.block?.trim?.())limited.push('food');
  if(blocked||p.moveSafe==='no'||p.injury?.trim?.()||record.trainingPaused||
     ['pain','rest'].includes(today.energy)||today.stop||today.rating==='pain')limited.push('move');
  // The planner receives only a display hint, never an entry, diagnosis,
  // sleep record or past exercise. Nothing here is a remote preference.
  const previous=new Date(stamp+'T12:00:00');
  previous.setDate(previous.getDate()-1);
  const last=record.d?.[date(previous)];
  const trained=last?.done?.push||last?.done?.exercise&&last.records?.exercise?.strength;
  const moveToday=today.done?.exercise||today.done?.push?'complete':
    today.energy==='tired'||today.sleepFeel==='poor'?'light':trained?'recover':today.short?'brief':'';
  return {stamp,prefill,limited,moveToday};
 }
 function weekInsets(){
  if(!weekView())return;
  const root=weekly.contentDocument.documentElement;
  if(!root)return;
  const padding=getComputedStyle(byId('safeInsets'));
  root.style.setProperty('--week-top',padding.paddingTop);
  root.style.setProperty('--week-floor',padding.paddingBottom);
 }
 // A single embedded journal owns the four plans. The diary reads only
 // the selected task titles, date and completion flags, never a second copy.
 let pendingWeek=null,cancelLoad=null,beganLoad=0,unblock=()=>{},fromChapter=null,returnTo=null,scheduled=0;
 function weekView(){
  try{return weekly?.contentDocument?.defaultView?.AydewWeekView||null}catch{return null}
 }
 function diary(){
  try{return frame?.contentDocument?.defaultView?.aydewDiary||null}catch{return null}
 }
 function updateHome(){
  if(!active()||scheduled)return;
  scheduled=requestAnimationFrame(()=>{
   scheduled=0;
   if(!active())return;
   diary()?.showWeek?.();
   if(weekView()?.loaded?.())frame?.contentDocument?.getElementById('home')?.removeAttribute('data-restoring');
   syncHeader();
  });
 }
 function closeWeek(dispose=false){
  ++attempt;unblock();fromChapter=null;
  frame?.removeAttribute('inert');byId('header').removeAttribute('inert');
  if(weekly)weekly.hidden=true;
  if(dispose){
   const prev=weekly;cancelLoad?.();weekly=null;pendingWeek=null;
   prev?.remove();
  }
  if(active()&&frame?.contentDocument){
   const back=returnTo?.isConnected?returnTo:frame.contentDocument.querySelector('[data-week-open]');
   if(matchMedia('(pointer:fine)').matches)back?.focus({preventScroll:true});
   updateHome();
  }
  returnTo=null;
 }
 // Treat failed or cross-origin browser error pages exactly like a failed
 // request. Drop the broken frame so the very next tap starts a fresh load.
 function ensureWeek(){
  if(pendingWeek)return pendingWeek;
  if(weekView())return Promise.resolve(weekView());
  weekly?.remove();
  const w=weekly=document.createElement('iframe');
  w.id='weekPlanner';w.title='成长计划';w.referrerPolicy='no-referrer';w.hidden=true;
  w.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:none;z-index:8;background:#f7f7f4';
  beganLoad=performance.now();
  const pending=new Promise(resolve=>{
   let settled=false;
   const done=ok=>{
    if(settled)return;
    settled=true;clearTimeout(timer);
    removeEventListener('offline',failed);
    removeEventListener('online',failed);
    if(cancelLoad===failed){cancelLoad=null;pendingWeek=null}
    w.onload=w.onerror=null;
    const target=ok&&weekly===w&&weekView();
    if(!target&&weekly===w){weekly=null;w.remove()}
    resolve(target||null);
   };
   const failed=()=>done(false);
   const timer=setTimeout(failed,9000);
   cancelLoad=failed;
   addEventListener('offline',failed,{once:true});
   addEventListener('online',failed,{once:true});
   w.onload=()=>done(true);
   w.onerror=failed;
   w.src='../daily/choose/index.html?v=growth88';
   byId('shell').append(w);
  });
  pendingWeek=pending;
  pending.then(()=>{if(pendingWeek===pending)pendingWeek=null});
  return pending;
 }
 async function openWeek(button,module=null,offset=0){
  if(!active()||button?.disabled||!button||weekly&&!weekly.hidden)return;
  const seq=++attempt;
  window.AydewWeekLink?.prepareProfile?.();
  // WebKit may never fire load/error for a dropped subframe navigation.
  if(pendingWeek&&performance.now()-beganLoad>850&&returnTo===button)cancelLoad?.();
  unblock();returnTo=button;
  const doc=button.ownerDocument;
  button.setAttribute('aria-busy','true');
  const release=()=>button.removeAttribute('aria-busy');
  unblock=release;
  const api=weekView()||await ensureWeek();
  release();
  if(seq!==attempt||!active()||frame?.contentDocument!==doc||doc.querySelector('dialog[open]'))return;
  if(!api||!weekly){retryWeek(frame);actions.weekError();return}
  fromChapter=module;
  frame.setAttribute('inert','');byId('header').setAttribute('inert','');
  weekly.hidden=false;weekInsets();
  api.show(module,offset);
  weekly.focus({preventScroll:true});
 }
 // The call to score belongs to a specific local photo, not just a date.
 // Repainting the task list must never replay this action.
 let offer=null;
 function offerScore(stamp,hash){
  if(!active()||stamp!==day()||!eligible()||!actions.scoreDay?.enabled())return false;
  offer={stamp,hash};syncHeader();return true;
 }
 function attachWeek(doc){
  const home=doc.querySelector('#home');
  if(!home)return;
  const top=home.querySelector('.overview:not(.welcome)');
  if(!top)return;
  let b=home.querySelector('[data-week-open]');
  const text=home.getAttribute('data-restoring')==='retry'?'重试':weekView()?.hasPlan?.()?'成长计划':'定制计划';
  if(!b){
   const row=doc.createElement('div');row.className='quick-actions';
   b=doc.createElement('button');
   b.type='button';b.dataset.weekOpen='';b.className='week-launch';
   b.onclick=()=>{
    if(home.getAttribute('data-restoring')!=='retry')return openWeek(b);
    if(weekView()&&!weekView().loaded?.())closeWeek(true);
    home.setAttribute('data-restoring','');primeWeek();
   };
   row.append(b);top.after(row);
  }
  if(b.textContent!==text&&!b.hasAttribute('data-retry-clear'))b.textContent=text;
  const old=home.querySelector('[data-score-now]');
  if(!offer||offer.stamp!==day()||!eligible()||!actions.scoreDay?.enabled()||
     home.querySelector('[data-action="offset:0"][aria-pressed="false"],[data-action="now"]:not(.on)')){
   old?.remove();return;
  }
  if(old)return;
  const score=doc.createElement('button');
  score.dataset.scoreNow='';score.type='button';score.className='week-launch';
  score.textContent='OpenAI 评分';score.setAttribute('aria-description','发送今天刚保存的照片，仅评分');
  score.onclick=()=>{
   if(!active()||!offer||offer.stamp!==day()||!eligible()||!actions.scoreDay?.enabled()||
      doc!==frame?.contentDocument||doc.querySelector('dialog[open]')||!score.isConnected||document.hidden)return;
   const selected=offer;offer=null;score.remove();
   diary()?.scoreSaved?.(selected.stamp,selected.hash);
  };
  b.after(score);
 }
 // On a failed load do not replace someone's real plan with example rows.
 function retryWeek(el){
  if(el!==frame||!active())return;
  const home=el?.contentDocument?.querySelector('#home[data-restoring]');
  if(!home)return;
  home.setAttribute('data-restoring','retry');syncHeader();
 }
 function primeWeek(){
  // Local journal only. A cached personalized plan can be opened directly
  // from the home screen. This never queries a model or sends an answer.
  const el=frame;
  ensureWeek().then(api=>{
   if(frame!==el||!active())return;
   if(!api)return retryWeek(el);
   api.sync();updateHome();
  });
 }

 addEventListener('online',()=>{
  if(active()&&frame?.contentDocument?.querySelector('#home[data-restoring="retry"]'))primeWeek();
 });
 function clearWeek(){
  latest=null;window.AydewWeekLink?.forgetProfile?.();closeWeek(true);
  if(!bookLoading)bookLoading=new Promise((resolve,reject)=>{
   const s=document.createElement('script');
   s.onload=resolve;s.onerror=reject;s.src='../daily/choose/book.js';
   document.head.append(s);
  });
  bookLoading.then(()=>window.AydewWeekBook.erase()).catch(()=>{
   bookLoading=null;
   const b=frame?.contentDocument?.querySelector('[data-week-open]');
   if(b){b.dataset.retryClear='';b.textContent='重新清除记录';b.onclick=()=>{delete b.dataset.retryClear;b.onclick=()=>openWeek(b);b.textContent='定制计划';clearWeek()}}
  });
 }
 // The host gets a storage event for the original diary iframe's successful
 // erase. An ordinary starter check is an empty diary WITH a basics map.
 addEventListener('storage',event=>{
  if(event.key!==diaryKey&&event.key!==null)return;
  if(event.key===null||event.newValue===null)return clearWeek();
  let r;try{r=JSON.parse(event.newValue)}catch{return}
  if(r.empty===true&&r.rev&&!r.basics&&!Object.keys(r.d||{}).length)return clearWeek();
  weekView()?.sync();
 });
 // Sole completion cue for selected plans. The journal sends this only
 // after its write succeeds. A background tab never presents a second one.
 let bloomTimer=0,cue=null;
 const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function cancelBloom(){
  clearTimeout(bloomTimer);
  cue?.();cue=null;
 }
 function earned(date,m,first,path){
  const opened=weekly&&!weekly.hidden;
  cancelBloom();
  const eligible=()=>active()&&!document.hidden&&date===day()&&
   !!(weekly&&!weekly.hidden)===opened&&
   (opened?weekly.contentDocument?.querySelector('#app')?.dataset.page==='home':
    !!frame?.contentDocument?.querySelector('#home [data-action="offset:0"][aria-pressed="true"]'))&&
   !frame?.contentDocument?.querySelector('dialog[open]')&&!document.querySelector('dialog[open]');
  if(!eligible())return;
  if(!still()){
   const doc=(opened?weekly:frame).contentDocument;
   const value=doc?.querySelector(opened?'.ascent b':'.target-line b');
   value?.animate?.([{transform:'translateY(5px)',opacity:.35},{transform:'translateY(-1px)',color:'#aa601f',offset:.68},{transform:'none'}],{duration:520,easing:'ease-out'});
  }
  if(!first)return;
  if(still())return;
  bloomTimer=setTimeout(()=>{
   const tasks=weekView()?.homeRows(date,0);
   if(!eligible()||!tasks?.length||!tasks.every(t=>t.done)||still())return;
   const finish=document.createElement('dialog');
   finish.id='summit';
   finish.setAttribute('aria-label','今日已完成');
   finish.innerHTML='<button id="summit-close" type="button" aria-label="收起完成动画"><canvas aria-hidden="true"></canvas>'+
    '<span class="summit-copy"><strong>日日生花</strong><span></span></span></button>';
   const subtitle=finish.querySelector('.summit-copy span');
   subtitle.textContent=path&&Number(path.today)>0?'今天 +'+path.today+'　·　累计 '+path.value:'今日已完成';
   document.body.appendChild(finish);
   let light,raf=0;
   const dispose=()=>{
    cancelAnimationFrame(raf);
    light?.destroy();light=null;
    if(finish.open)finish.close();
    finish.remove();
    if(cue===dispose)cue=null;
   };
   cue=dispose;
   finish.onclick=dispose;finish.oncancel=dispose;
   try{
    finish.showModal();
    light=frame.contentDocument.defaultView.SummitLight(finish.querySelector('canvas'),47,true);
   }catch{return dispose()}
   const start=performance.now();
   let last=-1;
   const animate=now=>{
    const u=(now-start)/3050;
    if(u>=1||!finish.open||document.hidden||!active()||still())return dispose();
    if(u-last>1/190){light.draw(Math.max(0,u));last=u}
    raf=requestAnimationFrame(animate);
   };
   raf=requestAnimationFrame(animate);
  },330);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelBloom()});
 addEventListener('pagehide',cancelBloom);

 // Never send photographs from this bridge. Only compact, bounded styling
 // observations enter the encrypted weekly journal after a valid delivery.
 let latest=null;
 function observe(report,at){
  if(!report?.grooming||!Number.isSafeInteger(at))return;
  const {current:live,ideal:aim}=report.grooming;
  if(![live,aim].every(n=>Number.isInteger(n)&&n>=0&&n<=100))return;
  if(latest&&latest.at>at)return;
  latest={live,aim,at};
  weekView()?.measure?.();
 }
 const weekEditionKey='aydew.beta.week.edition';
 let delivered=read(weekEditionKey)||'';
 const edition=()=>document.querySelector('meta[name="aydew-beta-release"]')?.content;
 // Give the service only the next boundary. Wake/bed preferences stay on device.
 function nextCycleAt(){
  const start=day(),d=new Date(start+'T12:00:00');
  d.setDate(d.getDate()+3);
  const end=date(d);
  let lo=Date.now(),hi=lo+4*86400000;
  while(hi-lo>1){
   const mid=Math.floor((lo+hi)/2);
   if(day(new Date(mid))<end)lo=mid;else hi=mid;
  }
  return hi;
 }
 const week=Object.freeze({
  nextCycleAt,
  earned,
  edition:()=>delivered&&delivered===edition()?Number(delivered):0,
  startEdition(v){
   if(v!==edition()||!/^\d{1,6}$/.test(v)||Number(delivered)>=Number(v))return;
   delivered=v;save(weekEditionKey,v);
   // Never dispose a mounted sheet with an active or recoverable job.
   if(weekly&&!weekView()?.hasPending?.())closeWeek(true);
  },
  profile:module=>active()?window.AydewWeekLink?.profile?.(module):null,
  measure:prev=>window.AydewAscent?.advance(prev,latest),
  project:(counts,done,s)=>window.AydewAscent?.map(window.AydewAscent.read(),counts,done,s),
  growth:()=>weekView()?.growth?.()||null,
  more(){
   if(active()&&weekly&&!weekly.hidden)actions.weekMenu?.(weekView()?.canLocal?.());
  },
  local(){if(active()&&weekly&&!weekly.hidden)weekView()?.local?.()},
  home(){if(active()&&weekly&&!weekly.hidden)weekView()?.show(null)},
  context:weekContext,leave:()=>closeWeek(),chapter:()=>fromChapter,
  changed:updateHome,failed:()=>actions.weekSaveError(),
  rows:(date,offset)=>weekView()?.homeRows?.(date,offset)??null,
  toggle:(m,date)=>weekView()?.tick?.(m,date)??false,
  open:(m,el,offset)=>openWeek(el,m,offset)
 });
 function syncHeader(){
  const doc=frame?.contentDocument,header=byId('header');
  if(!active()||!doc)return;
  if(doc.querySelector('dialog[open]'))offer=null;
  attachWeek(doc);
  const profileButton=doc.querySelector('.nav [data-action=profile]');
  const shown=!!doc.querySelector('dialog[open],#finale:not([hidden])');
  header.hidden=shown;
  if(shown&&doc.querySelector('dialog[open] #pane.profile'))actions.profileOpened?.();
  byId('profileQuick').hidden=!profileButton||profileButton.hidden;
  // Do not read the classic invitation slot to display a new beta result.
  const pull=doc.querySelector('#sheet[open] [data-action="pull"]');
  if(pull&&(actions.hasTicket()||actions.canStart())){
   pull.removeAttribute('data-action');
   pull.textContent=actions.hasTicket()?'查看本次影像':'生成理想照';
   pull.onclick=()=>actions.portrait();
  }else if(pull&&!pull.hidden)pull.hidden=true;
 }
 function placeStyle(doc){
  // The diary CSP allows inline styles, but rejects injected stylesheet links.
  const style=doc.createElement('style');
  style.textContent=`:root{--text-song:var(--song-stack,"AYDEW Song","Songti SC",STSong,"Noto Serif CJK SC",SimSun,serif);--song:var(--text-song);--sans:var(--text-song);--figures:var(--text-song)}
  html,body,body *,body *::before,body *::after,input::placeholder,textarea::placeholder{font-family:var(--text-song)!important}
  #app .nav,.links{display:none!important}
  #app{max-width:none;width:100%}
  .target-line{display:flex;align-items:baseline;justify-content:center;gap:9px;font-size:13px;letter-spacing:.06em;color:#486375;line-height:1.35;margin:8px auto}
  .target-line b{font-size:22px;letter-spacing:.01em;font-weight:500;color:#9b561b;font-variant-numeric:tabular-nums}
  .target-line i{align-self:center;margin-top:4px;width:21%;height:1px;background:#b0bfc6}
  .target-line u{display:block;position:relative;height:100%;background:#bd7f34}
  .target-line u:after{content:'';position:absolute;right:-3px;top:-2.5px;width:6px;height:6px;border-radius:50%;background:#bf8038;box-shadow:0 0 6px #d1a258}
  .target-line{flex-wrap:wrap;row-gap:2px}.target-line small{flex:0 0 100%;text-align:center;font-size:12px;color:#506774}
  .target-line span{font-size:17px;letter-spacing:.02em}
  .week-task em{font-style:normal;color:#955217;padding-left:6px;font-size:13px;white-space:nowrap}
  #home .overview:has(.target-line){height:auto;flex-wrap:wrap;flex-direction:column}
  #home .overview .target-line{width:100%}
  #home .week-launch{
   display:flex;justify-content:center;align-items:center;gap:10px;min-height:45px;
   margin:6px auto 14px;padding:0 27px;border:0;border-radius:28px;letter-spacing:.09em;
   color:#183c50;font-size:16px;background:var(--dew-sky,linear-gradient(#fff9,#b9d8e793));
   box-shadow:var(--dew-shadow,inset 0 1px 1px white,0 3px 15px #294d5c18);
  }
  #home .week-launch:after{content:'→';font-size:17px}
  #home .quick-actions{display:flex;align-items:center;justify-content:center;gap:10px}
  #home .quick-actions button{margin-inline:0}
  #home .quick-actions:has([data-score-now]) button{padding-inline:clamp(8px,3vw,16px);font-size:15px;gap:5px;letter-spacing:.04em}
  #home [data-score-now]:after{content:none}
  #home[data-restoring] :is(.plan,.chapters,.target-line){visibility:hidden}
  #home[data-restoring=""] button[data-week-open]:not([data-retry-clear]){visibility:hidden}
  .starter .days{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;padding:14px 0;border-bottom:1px solid #5670771f}
  .starter .days button{display:grid;place-items:center;align-content:center;gap:3px;min-width:0;min-height:57px;font-size:16px;letter-spacing:0;border-radius:24px;color:#415c6b}
  .starter .days small{font-size:12px;font-weight:400}
  .starter .days button[aria-pressed=true]{
    background:var(--dew-sky,linear-gradient(155deg,#ffffffcd,#d3edf488));color:#153348;
    box-shadow:var(--dew-shadow,inset 0 0 0 1px #b7d5de);font-weight:600
  }
  #home .overview .date{min-height:44px;border-radius:24px}
  @media(prefers-reduced-transparency:reduce),(prefers-contrast:more){
    .starter .days button[aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 1px currentColor}
  }
  .starter .taskbody{width:100%;gap:11px;display:flex;align-items:center}
  .starter .item{flex:1 1 auto}.starter .when{flex:0 0 36px;color:#69818d;font-size:14px}
  .starter .ink{font-size:clamp(14px,4vw,17px);font-weight:520;line-height:1.7}
  .starter .taskbody .seal{margin-left:auto}
  .starter .task:last-child{border-bottom:none}
  .starter .week-task .taskbody{gap:7px;line-height:1.45}
  .week-task .desc{display:block;margin-top:4px}
  .week-task .when{letter-spacing:.04em}
  .week-task.done .ink:after{display:none}
  .week-task.done .ink{text-decoration:line-through;text-decoration-color:#be863e;text-decoration-thickness:1px}
  .starter .rest-day{padding:28px 0;text-align:center}
  #home [aria-busy=true]{opacity:.55;transition:opacity .18s .15s}
  @media(min-height:740px){.starter:has(.week-task) .week-task{min-height:93px}}
  @media(max-height:700px){.starter .days{padding:8px 0}.starter .days button{min-height:48px}.compact .starter .task{min-height:61px}}
  .hero .sky{background:linear-gradient(#d1e2f5e6,#f4f2ef20 39%,#fff3dd33 55%,#fdfbf8ee 91%,var(--paper)),var(--ridge) 53% 28%/cover}
  body.daily .hero{min-height:calc(155px + var(--safe))}
  .land.profile .viewart:after{background:linear-gradient(#dcecf8ed,#eff7ffc9 42%,#fff6f158 68%,var(--paper))}
  .land .cap{-webkit-backdrop-filter:none;backdrop-filter:none}
  .hero .nav .brand{display:none}`;
  doc.head.appendChild(style);
  const hasDew=!!doc.querySelector('script[src*="assets/dew.js"]');
  for(const id of ['songStyle',...(hasDew?[]:['diaryGlass']),'galleryStyle']){
   const source=byId(id);
   if(!source)continue;
   const adopt=()=>{
    if(!source.sheet||doc!==frame?.contentDocument)return;
    const skin=doc.createElement('style');
    skin.textContent=Array.from(source.sheet.cssRules,rule=>rule.cssText).join('\n');
    doc.head.appendChild(skin);
   };
   if(source.sheet)adopt();else source.addEventListener('load',adopt,{once:true});
  }
  if(hasDew||!doc.querySelector('meta[name="aydew-daily-release"]'))return;
  const script=doc.createElement('script');script.src=new URL('v1/glass.js?v=42',location.href);
  doc.head.appendChild(script);
 }
 function safeInsets(){
  weekInsets();
  const root=frame?.contentDocument?.documentElement;
  if(!root)return;
  const padding=getComputedStyle(byId('safeInsets'));
  root.style.setProperty('--safe','max(10px,'+padding.paddingTop+')');
  root.style.setProperty('--floor','max(12px,'+padding.paddingBottom+')');
 }
 function mount(){
  if(frame)return ready;
  frame=document.createElement('iframe');
  frame.id='planner';frame.title='成长计划';frame.referrerPolicy='no-referrer';frame.hidden=!active();
  frame.style.visibility='hidden';
  ready=new Promise(resolve=>{
   frame.onload=()=>{
    album?.close();album=null;
    observer?.disconnect();
    const doc=frame.contentDocument,win=doc?.defaultView;
    if(!doc?.getElementById('app')||!win.aydewDiary){resolve(null);return}
    win.aydewDayScore=actions?.scoreDay;
    placeStyle(doc);safeInsets();
    observer=new MutationObserver(syncHeader);
    observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
    // The diary paints a generic starter list synchronously, before IndexedDB
    // returns the saved week. Keep the shell usable but never show both lists.
    if(!weekView()?.loaded?.()){
     doc.getElementById('home')?.setAttribute('data-restoring','');
     const el=frame;
     setTimeout(()=>{if(frame===el&&!weekView()?.loaded?.())retryWeek(el)},9000);
    }
    else win.aydewDiary.showWeek();
    syncHeader();frame.style.visibility='visible';resolve(win);
   };
  });
  frame.src='../daily/?v=growth88&view=beta';
  byId('shell').append(frame);
  return ready;
 }
 // Only the deliberate action on a portrait opens the four chapters.
 // The hidden diary stays mounted for the album and the user's day.
 let revealing=false;
 function show(unlock=false){
  if(revealing&&!unlock)return;
  const pending=mount();
  ensureWeek();
  if(unlock){
   revealing=true;
   byId('shell').classList.add('unlocking');
  }
  frame.hidden=false;syncHeader();
  pending.then(async win=>{
   if(pending!==ready||!active())return;
   try{
    if(!win)return actions.offline();
    if(!unlock)return primeWeek();
    const start=win.document.querySelector('[data-week-open]')||win.document.getElementById('home');
    if(start)await openWeek(start);
   }finally{
    if(unlock&&pending===ready){
     revealing=false;
     byId('shell').classList.remove('unlocking');
    }
   }
  });
 }
 function hide(){
  offer=null;revealing=false;cancelBloom();byId('shell').classList.remove('unlocking');
  closeWeek();
  if(frame)frame.hidden=true;
  byId('profileQuick').hidden=true;
 }
 function retry(){
  revealing=false;byId('shell').classList.remove('unlocking');
  closeWeek(true);
  observer?.disconnect();album?.close();album=null;frame?.remove();frame=null;ready=null;
  show();
 }
 async function book(){
  const win=await mount();
  if(!win?.openAydewAlbum)throw Error('unavailable');
  if(!album)album=await win.openAydewAlbum(diaryKey,()=>{album=null});
  return album;
 }
 async function saved(){
  ensureWeek();
  const current=day(),db=await book(),snap=await db.list();
  return current===day()&&snap.ids.includes(current);
 }
 async function put(blob,stamp,guard){
  const db=await book(),snap=await db.list();
  const allowed=()=>guard()&&day()===stamp&&eligible();
  if(!allowed())throw Error('stale');
  if(snap.ids.includes(stamp))return false;
  const win=frame.contentWindow;
  const local=new win.Blob([blob],{type:'image/jpeg'});
  const rev=await db.put([{id:stamp,blob:local,meta:{at:Date.now()}}],snap.rev,allowed);
  // Local capture quality only. Never present composition as a face score.
  inspect(win,db,blob,stamp,rev).catch(()=>{});
  return true;
 }
 async function inspect(win,db,blob,stamp,rev){
  if(!win.aydewPortrait36)return;
  const image=new Image(),url=URL.createObjectURL(blob),c=document.createElement('canvas');
  try{
   image.src=url;await image.decode();
   c.width=image.naturalWidth;c.height=image.naturalHeight;
   c.getContext('2d',{alpha:false}).drawImage(image,0,0);
   const data=await win.aydewPortrait36(c);
   if(data?.v===36&&data.state==='ready'&&db===album){
    const {light,tilt,distance,position}=data;
    await db.annotate36(stamp,{v:36,state:'ready',light,tilt,distance,position},rev,
     ()=>db===album&&day()===stamp&&eligible()&&!win.document.querySelector('dialog[open]'));
   }
  }finally{URL.revokeObjectURL(url);c.width=c.height=1}
 }
 function connect(callbacks){
  actions=callbacks;
  byId('profileQuick').onclick=()=>frame?.contentDocument?.querySelector('.nav [data-action=profile]')?.click();
  addEventListener('resize',safeInsets);
 }
 return Object.freeze({week,observe,offerScore,installed,day,mark,handled,wasPhoto,seen,seenHere:()=>read(seenKey)==='1',remember,connect,show,hide,retry,put,saved,eligible,dayKey,diaryKey,book});
})();
