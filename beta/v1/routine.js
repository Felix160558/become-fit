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
     ['pain','rest'].includes(today.energy)||today.stop)limited.push('move');
  return {stamp,prefill,limited};
 }
 function weekInsets(){
  const root=weekly?.contentDocument?.documentElement;
  if(!root)return;
  const padding=getComputedStyle(byId('safeInsets'));
  root.style.setProperty('--week-top',padding.paddingTop);
  root.style.setProperty('--week-floor',padding.paddingBottom);
 }
 function closeWeek(dispose=false){
  ++attempt;
  if(!weekly)return;
  weekly.hidden=true;
  frame?.removeAttribute('inert');byId('header').removeAttribute('inert');
  if(dispose){weekly.remove();weekly=null}
  if(active())frame?.contentDocument?.querySelector('[data-week-open]')?.focus({preventScroll:true});
 }
 function openWeek(button){
  if(!active()||button.disabled)return;
  const seq=++attempt;
  const fail=()=>{
   if(seq!==attempt)return;
   closeWeek(true);
   button.disabled=false;button.textContent='加载未完成，点此重试';
  };
  const show=()=>{
   if(seq!==attempt||!active()||!weekly)return;
   if(!weekly.contentWindow?.AydewWeekView)return fail();
   frame.setAttribute('inert','');byId('header').setAttribute('inert','');
   weekly.hidden=false;weekInsets();
   weekly.contentWindow.AydewWeekView.show();
   weekly.focus({preventScroll:true});
  };
  if(weekly?.contentWindow?.AydewWeekView)return show();
  if(weekly)weekly.remove();
  const w=weekly=document.createElement('iframe');
  w.id='weekPlanner';w.title='定制七日计划';w.referrerPolicy='no-referrer';w.hidden=true;
  w.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:none;z-index:8;background:#f7f7f4';
  const old=button.textContent;
  button.disabled=true;button.textContent='正在打开…';
  const timer=setTimeout(fail,12000);
  w.onload=()=>{
   clearTimeout(timer);button.disabled=false;button.textContent=old;
   if(seq===attempt)show();
  };
  w.onerror=()=>{clearTimeout(timer);fail()};
  w.src='../daily/choose/index.html?v=week1';
  byId('shell').append(w);
 }
 function attachWeek(doc){
  const home=doc.querySelector('#home');
  if(!home||home.querySelector('[data-week-open]'))return;
  const top=home.querySelector('.overview:not(.welcome)');
  if(!top)return;
  const b=doc.createElement('button');
  b.type='button';b.dataset.weekOpen='';b.className='week-launch';
  b.textContent='定制七日计划';b.onclick=()=>openWeek(b);
  top.after(b);
 }
 function clearWeek(){
  closeWeek(true);
  if(!bookLoading)bookLoading=new Promise((resolve,reject)=>{
   const s=document.createElement('script');
   s.onload=resolve;s.onerror=reject;s.src='../daily/choose/book.js';
   document.head.append(s);
  });
  bookLoading.then(()=>window.AydewWeekBook.erase()).catch(()=>{
   bookLoading=null;
   const b=frame?.contentDocument?.querySelector('[data-week-open]');
   if(b){b.textContent='定制记录未清除，重试清除';b.onclick=()=>{b.onclick=()=>openWeek(b);b.textContent='定制七日计划';clearWeek()}}
  });
 }
 // The host gets a storage event for the original diary iframe's successful
 // erase. An ordinary starter check is an empty diary WITH a basics map.
 addEventListener('storage',event=>{
  if(event.key!==diaryKey&&event.key!==null)return;
  if(event.key===null||event.newValue===null)return clearWeek();
  let r;try{r=JSON.parse(event.newValue)}catch{return}
  if(r.empty===true&&r.rev&&!r.basics&&!Object.keys(r.d||{}).length)return clearWeek();
  if(weekly&&!weekly.hidden)weekly.contentWindow?.AydewWeekView?.sync();
 });
 const week=Object.freeze({context:weekContext,leave:()=>closeWeek()});
 function syncHeader(){
  const doc=frame?.contentDocument,header=byId('header');
  if(!active()||!doc)return;
  attachWeek(doc);
  const profileButton=doc.querySelector('.nav [data-action=profile]');
  const shown=!!doc.querySelector('dialog[open]');
  header.hidden=shown;
  if(shown&&doc.querySelector('dialog[open] #pane.profile'))actions.profileOpened?.();
  byId('profileQuick').hidden=!profileButton||profileButton.hidden;
  // Do not read the classic invitation slot to display a new beta result.
  const pull=doc.querySelector('#sheet[open] [data-action="pull"]');
  if(pull&&(actions.hasTicket()||actions.canStart())){
   pull.removeAttribute('data-action');
   pull.textContent=actions.hasTicket()?'查看本次影像':'生成理想照';
   pull.onclick=()=>actions.portrait();
  }else if(pull&&!pull.hidden&&(!read('aydew-beta-v1')||!profile()))pull.hidden=true;
 }
 const fontURL=new URL('v1/song.woff2?v=34',location.href).href;
 function placeStyle(doc){
  // The diary CSP allows inline styles, but rejects injected stylesheet links.
  const style=doc.createElement('style');
  style.textContent=`@font-face{font-family:AydewText;src:url("${fontURL}") format('woff2');font-weight:400 650;font-display:swap}
  :root{--text-song:AydewText,"Songti SC",STSong,"Noto Serif CJK SC",SimSun,serif;--song:var(--text-song);--sans:var(--text-song);--figures:var(--text-song)}
  html,body,body *,body *::before,body *::after,input::placeholder,textarea::placeholder{font-family:var(--text-song)!important}
  #app .nav,.links{display:none!important}
  #app{max-width:none;width:100%}
  #home .week-launch{
   display:flex;justify-content:center;align-items:center;gap:10px;min-height:45px;
   margin:6px auto 14px;padding:0 27px;border:0;border-radius:28px;letter-spacing:.09em;
   color:#183c50;font-size:16px;background:var(--dew-sky,linear-gradient(#fff9,#b9d8e793));
   box-shadow:var(--dew-shadow,inset 0 1px 1px white,0 3px 15px #294d5c18);
  }
  #home .week-launch:after{content:'→';font-size:17px}
  .starter .days{display:grid;grid-template-columns:repeat(7,1fr);gap:1px;padding:14px 0;border-bottom:1px solid #5670771f}
  .starter .days button{display:grid;place-items:center;align-content:center;gap:3px;min-width:0;min-height:57px;font-size:16px;letter-spacing:0;border-radius:24px;color:#415c6b}
  .starter .days small{font-size:12px;font-weight:400}
  .starter .days button[aria-pressed=true]{background:linear-gradient(155deg,#27516a,#376077);color:#fff}
  .starter .taskbody{width:100%;gap:11px;display:flex;align-items:center}
  .starter .item{flex:1 1 auto}.starter .when{flex:0 0 36px;color:#69818d;font-size:14px}
  .starter .ink{font-size:clamp(14px,4vw,17px);font-weight:520;line-height:1.7}
  .starter .taskbody .seal{margin-left:auto}
  .starter .task:last-child{border-bottom:none}
  @media(max-height:700px){.starter .days{padding:8px 0}.starter .days button{min-height:48px}.compact .starter .task{min-height:61px}}
  .hero .sky{background:linear-gradient(#d1e2f5e6,#f4f2ef20 39%,#fff3dd33 55%,#fdfbf8ee 91%,var(--paper)),var(--ridge) 53% 28%/cover}
  body.daily .hero{min-height:calc(155px + var(--safe))}
  .land.profile .viewart:after{background:linear-gradient(#dcecf8ed,#eff7ffc9 42%,#fff6f158 68%,var(--paper))}
  .land .cap{-webkit-backdrop-filter:none;backdrop-filter:none}
  .hero .nav .brand{display:none}`;
  doc.head.appendChild(style);
  const hasDew=!!doc.querySelector('script[src*="assets/dew.js"]');
  for(const id of hasDew?['galleryStyle']:['diaryGlass','galleryStyle']){
   const source=byId(id);
   const adopt=()=>{
    if(!source.sheet||doc!==frame?.contentDocument)return;
    const skin=doc.createElement('style');
    skin.textContent=Array.from(source.sheet.cssRules,rule=>rule.cssText).join('\n');
    doc.head.appendChild(skin);
   };
   if(source.sheet)adopt();else source.addEventListener('load',adopt,{once:true});
  }
  if(hasDew||!doc.querySelector('meta[name="aydew-daily-release"]'))return;
  const script=doc.createElement('script');script.src=new URL('v1/glass.js?v=32',location.href);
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
  frame.id='planner';frame.title='七日计划';frame.referrerPolicy='no-referrer';frame.hidden=!active();
  frame.style.visibility='hidden';
  ready=new Promise(resolve=>{
   frame.onload=()=>{
    album?.close();album=null;
    observer?.disconnect();
    const doc=frame.contentDocument,win=frame.contentWindow;
    if(!doc?.getElementById('app')||!win.aydewDiary){resolve(null);return}
    placeStyle(doc);safeInsets();
    observer=new MutationObserver(syncHeader);
    observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
    syncHeader();frame.style.visibility='visible';resolve(win);
   };
  });
  frame.src='../daily/?v=38&view=beta';
  byId('shell').append(frame);
  return ready;
 }
 function show(){
  const pending=mount();
  frame.hidden=false;syncHeader();
  pending.then(win=>{if(pending===ready&&active()&&!win)actions.offline()});
 }
 function hide(){
  closeWeek();
  if(frame)frame.hidden=true;
  byId('profileQuick').hidden=true;
 }
 function retry(){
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
 return Object.freeze({week,installed,day,mark,handled,wasPhoto,seen,remember,connect,show,hide,retry,put,saved,eligible,dayKey,diaryKey,book});
})();
