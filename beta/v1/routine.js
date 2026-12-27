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
 function syncHeader(){
  const doc=frame?.contentDocument,header=byId('header');
  if(!active()||!doc)return;
  const profileButton=doc.querySelector('.nav [data-action=profile]');
  const shown=!!doc.querySelector('dialog[open]');
  header.hidden=shown;
  byId('profileQuick').hidden=!profileButton||profileButton.hidden;
  const inside=doc.querySelector('#sheet[open] .profile .inside');
  // Do not read the classic invitation slot to display a new beta result.
  const pull=inside?.querySelector('[data-action="pull"]');
  if(pull&&actions.hasTicket()){
   pull.removeAttribute('data-action');
   pull.textContent='查看本次影像';
   pull.onclick=()=>actions.portrait();
  }else if(pull&&!pull.hidden&&!read('aydew-beta-v1'))pull.hidden=true;
  if(inside&&!inside.querySelector('.show-opening')){
   const button=doc.createElement('button');
   button.type='button';button.className='show-opening';button.textContent='重播开场';
   button.addEventListener('click',()=>actions.replay());
   inside.append(button);
  }
 }
 const fontURL=new URL('v1/song.woff2?v=33',location.href).href;
 function placeStyle(doc){
  // The diary CSP allows inline styles, but rejects injected stylesheet links.
  const style=doc.createElement('style');
  style.textContent=`@font-face{font-family:AydewText;src:url("${fontURL}") format('woff2');font-weight:400 650;font-display:swap}
  :root{--text-song:AydewText,"Songti SC",STSong,"Noto Serif CJK SC",SimSun,serif;--song:var(--text-song);--sans:var(--text-song);--figures:var(--text-song)}
  html,body,body *,body *::before,body *::after,input::placeholder,textarea::placeholder{font-family:var(--text-song)!important}
  #app .nav,.links{display:none!important}
  #app{max-width:none;width:100%}
  .show-opening{display:flex;margin:14px auto;font-size:15px;letter-spacing:.11em;color:#476577}
  .hero .sky{background:linear-gradient(#d1e2f5e6,#f4f2ef20 39%,#fff3dd33 55%,#fdfbf8ee 91%,var(--paper)),var(--ridge) 53% 28%/cover}
  body.daily .hero{min-height:calc(155px + var(--safe))}
  .land.profile .viewart:after{background:linear-gradient(#dcecf8de,#eff7ffb8 42%,#fff6f151 68%,var(--paper))}
  .hero .nav .brand{display:none}`;
  doc.head.appendChild(style);
  if(doc.querySelector('script[src*="assets/dew.js"]')||!doc.querySelector('meta[name="aydew-daily-release"]'))return;
  const source=byId('diaryGlass');
  const adopt=()=>{
   if(!source.sheet||doc!==frame?.contentDocument)return;
   const skin=doc.createElement('style');
   skin.textContent=Array.from(source.sheet.cssRules,rule=>rule.cssText).join('\n');
   doc.head.appendChild(skin);
  };
  if(source.sheet)adopt();else source.addEventListener('load',adopt,{once:true});
  const script=doc.createElement('script');script.src=new URL('v1/glass.js?v=32',location.href);
  doc.head.appendChild(script);
 }
 function safeInsets(){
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
  ready=new Promise(resolve=>{
   frame.onload=()=>{
    album?.close();album=null;
    observer?.disconnect();
    const doc=frame.contentDocument,win=frame.contentWindow;
    if(!doc||!doc.getElementById('app')){resolve(null);return}
    placeStyle(doc);safeInsets();
    observer=new MutationObserver(syncHeader);
    observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
    syncHeader();resolve(win);
   };
  });
  frame.src='../daily/?v=28';
  byId('shell').append(frame);
  return ready;
 }
 function show(){
  const pending=mount();
  frame.hidden=false;syncHeader();
  pending.then(win=>{if(pending===ready&&active()&&!win)actions.offline()});
 }
 function hide(){
  if(frame)frame.hidden=true;
  byId('profileQuick').hidden=true;
 }
 function retry(){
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
 return Object.freeze({installed,day,mark,handled,wasPhoto,seen,remember,connect,show,hide,retry,put,saved,eligible,dayKey,diaryKey});
})();
