/* AYDEW. No remote scripts, credentials, tracking or photo storage. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const on = (id,event,fn,options) => $(id).addEventListener(event,fn,options);
const tap = (id,fn) => on(id,'click',fn);
const visible = (id,show) => { $(id).hidden = !show };
const write = (id,txt) => { $(id).textContent = txt };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const film = $('movie'), sheet = $('sheet'), retreat = $('retreat'), valley = $('valley');
const localIP = s => /^(?:127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2[0-9]|3[01])\.\d+\.\d+)$/.test(s);
const sameDevice = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
const privateSite = ((localIP(location.hostname) && location.protocol === 'https:') || sameDevice) && location.pathname==='/';
const params = new URLSearchParams(location.hash.substring(1));
let invitation = privateSite && /^[\w-]{43}$/.test(params.get('pair') || '') ? params.get('pair') : '';
const handTyped=privateSite&&location.hash==='#manual';
const afterScan=handTyped||Boolean(invitation&&(params.has('intro')||!sameDevice));
const ownerEntry=!privateSite&&location.hash==='#mac';
const guest=!privateSite&&!ownerEntry;

// Anonymous guests see photography first. Only a receipt flag crosses pages.
function hasPortrait(){
 try{return guest&&localStorage.getItem('aydew-beta-v1')==='active'}catch{return false}
}
if(hasPortrait()&&!location.hash&&navigator.onLine){
 location.replace('./beta/?v=28');return;
}
function refreshPortrait(){
 if(!guest)return;
 let goal=false;
 try{goal=!!localStorage.getItem('aydew:goal:v1')}catch{}
 const active=hasPortrait();
 write('shootCopy',active?'重新上传照片':'拍下现在的我');
 $('shoot').href=active?'beta/?v=28#replace':'beta/?v=28#capture';
 visible('loginHint',!active);
 visible('returnPortrait',active);
 write('sample','先看示例');
 visible('daily',quickEntry||goal||active);
 visible('portrait',quickEntry&&!active&&!goal);
 visible('invite',quickEntry);
 visible('sample',true);
}
window.addEventListener('pageshow',refreshPortrait);
window.addEventListener('storage',e=>{if(!e.key||e.key==='aydew-beta-v1'||e.key==='aydew:goal:v1')refreshPortrait()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPortrait()});
const quickEntry=guest&&new URLSearchParams(location.search).get('try')==='20';
const backToLogin=quickEntry||ownerEntry||(!privateSite&&['#login','#start'].includes(location.hash));
if(backToLogin||handTyped||location.hash==='#first')history.replaceState(null,'',location.pathname+location.search);
if(!guest){
 visible('portrait',false);visible('shoot',false);visible('daily',true);visible('invite',false);visible('loginButton',true);
 write('loginTitle','你的私人空间');
 $('entryRoutes').appendChild($('daily'));
 $('daily').className='text';$('daily').firstChild.data='四项日常 ';
 if(ownerEntry){
  const script=document.createElement('script');
  script.src='scan.js?v=20';document.head.appendChild(script);
 }
}else{
 refreshPortrait();
 $('pickBack').setAttribute('aria-label','返回首页');
}
if(privateSite){
 for(const id of ['daily','resultDaily']){
  const link=$(id);
  link.href='https://felix160558.github.io/become-fit/daily/?v=28';
  link.target='_blank';link.rel='noopener noreferrer';
 }
}
if (params.has('pair')) {history.replaceState(null,'',location.pathname);params.delete('pair')}
const views = ['左转近照','右转近照','左转全身','右转全身','后侧全身','正背全身'];
const takes = [
 ['正脸近照','平视镜头，自然光下露出完整的头发','正脸'],
 ['正面全身','放松站好，从头顶拍到鞋底','全身'],
 ['侧身全身','侧身自然站立，这张可以跳过','侧身'],
];
const pictures = [[0,0],[1,0],[0,1]];
const samples = [['study',0,0],['study',.5,0],['capture',1,1],['study',1,0],['study',.5,1],['study',1,1]];
const state = {mode:'screening',paired:false,sample:false,stage:'input',files:[null,null,null],batch:null,i:0,
  busy:false,offline:false,timer:0,instance:0};
if(!privateSite)window.addEventListener('hashchange',()=>{
 // Safari can reuse an existing tab for a link that only changes the fragment.
 if(state.busy||!['login','screening'].includes(state.mode))return;
 if(guest&&location.hash==='#mac')location.reload();
 else if(['#start','#login'].includes(location.hash)){
  if(ownerEntry)return location.reload();
  history.replaceState(null,'',location.pathname+location.search);enter();
 }
});
let nTimer,choosingPhotos=false;
const icon = (name,elem='loginIcon') => $(elem).querySelector('use').setAttribute('href','#'+name);
function say(text) {
 clearTimeout(nTimer);write('notice',text);visible('notice',true);
 nTimer=setTimeout(()=>visible('notice',false),4600);
}
function scene(id) {
 if(sheet.open)sheet.close();
 for(const s of ['screening','login','picker','studio']) visible(s,id===s);
 if(id!=='picker'){
  visible('valley',false);valley.classList.remove('show');
  document.body.classList.remove('still-arrival');
 }
 state.mode=id;
 document.body.dataset.view=id;
 visible('notice',false);
 if(id!=='screening')stopIntro();
 if(id==='login'){
  loginCopy();
  if(!quickEntry)prepareRetreat();
 }
 wash();
 window.scrollTo(0,0);
}
function ask(title,info,button,fn,secondary='',alt=null,field=null) {
 write('sheetTitle',title);write('sheetInfo',info);
 $('sheetFields').replaceChildren();
 if(field)$('sheetFields').appendChild(field);
 const b=$('sheetButton');
 b.disabled=false; b.textContent=button; b.onclick=fn;
 visible('sheetLink',!!secondary);
 $('sheetLink').textContent=secondary;
 $('sheetLink').onclick=alt||(()=>sheet.close());
 if(!sheet.open)sheet.showModal();
 if(field)field.focus({preventScroll:true});
}
tap('closeSheet',()=>sheet.close());
sheet.addEventListener('click',ev=>{
 if(ev.target!==sheet)return;
 const r=sheet.getBoundingClientRect();
 if(ev.clientX<r.left||ev.clientY<r.top||ev.clientX>r.right||ev.clientY>r.bottom)sheet.close();
});
// Extend the actual lens colors beyond the portrait canvas on broad screens.
const isWide=matchMedia('(min-aspect-ratio: 59/100)');
const bounce=$('bounce');
const light=bounce.getContext('2d',{alpha:false});
let lastGlow=-1,tracking=0;
function wash(){
 if(!isWide.matches||!light||document.hidden)return;
 const moving=state.mode==='pulling'&&!retreat.hidden&&retreat.readyState>=2;
 const atMovie=moving||state.mode==='screening'&&film.readyState>=2&&!film.hidden;
 const src=moving?retreat:atMovie?film:$(state.mode==='picker'?'far':state.mode==='screening'?'first':'last');
 if(!atMovie&&!src.naturalWidth)return;
 try{
  // Spread only the panorama at the outer edges. The center keeps its original focus.
  const w=atMovie?src.videoWidth:src.naturalWidth,h=atMovie?src.videoHeight:src.naturalHeight;
  const dst=bounce.width/2;
  light.drawImage(src,0,0,Math.max(1,w*.24),h,0,0,dst,bounce.height);
  light.drawImage(src,w*.76,0,w*.24,h,dst,0,dst,bounce.height);
  bounce.classList.add('lit');
 }catch{}
}
function followFrame(now){
 if(state.mode!=='screening'||document.hidden||film.paused||!isWide.matches||reduced){tracking=0;return}
 if(now-lastGlow>114){wash();lastGlow=now}
 tracking=requestAnimationFrame(followFrame);
}
function adapt(){
 wash();
 if(!tracking&&state.mode==='screening'&&!film.paused)tracking=requestAnimationFrame(followFrame)
}
isWide.addEventListener?.('change',adapt);
on('first','load',wash);
on('last','load',wash);
on('far','load',wash);

// Start in the film itself. play() lets us distinguish policy denial from a bad file.
const full='assets/bloom.mp4?v=4',phone='assets/bloom-phone.mp4?v=6',lite='assets/bloom-lite.mp4?v=4';
const compact='assets/bloom-compact.mp4?v=7';
const dataSaver=navigator.connection?.saveData||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const mobile=installed||matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 760px)').matches;
// No separate speed test. Use delivered bytes only, excluding DNS, TLS and TTFB.
function slowStart(){
 const doc=performance.getEntriesByType('navigation')[0];
 const script=performance.getEntriesByName(document.currentScript?.src||'')[0];
 if(!doc?.transferSize||!script?.transferSize||!doc.encodedBodySize||!script.encodedBodySize)return false;
 const ms=doc.responseEnd-doc.responseStart+script.responseEnd-script.responseStart;
 return ms>100&&(doc.encodedBodySize+script.encodedBodySize)*8<1800*ms;
}
const fallback=mobile?compact:lite;
const preferred=(dataSaver||(mobile&&slowStart()))?fallback:mobile?phone:full;
const publicSite=!privateSite&&location.pathname==='/become-fit/'&&
 (location.hostname==='felix160558.github.io'||sameDevice);
const filmCache='become-fit:/become-fit/:28';
const sizes=new Map([[phone,5502355],[compact,1614323]]);
let worker,storage,cacheReady,queuedExtras=false;
if(publicSite){
 try{worker=navigator.serviceWorker;storage=window.caches}catch{}
}
function enableCache(){
 if(cacheReady||!worker?.register)return;
 try{
  cacheReady=worker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .then(()=>worker.ready).catch(()=>null);
 }catch{worker=null}
}
function rememberOpening(clip=null,extras=false){
 if(!publicSite)return;
 enableCache();
 if(extras)queuedExtras=true;
 cacheReady?.then(reg=>reg?.active?.postMessage({
  film:!dataSaver&&mobile&&sizes.has(clip)?new URL(clip,location.href).href:null,
  extras:extras&&!dataSaver
 })).catch(()=>{});
}
let attempt=0,deadline,asleep=document.hidden,relaunch=false;
let lastTime=0,resumeAt=0,cut=preferred,retriedPause=false;
let savedCut='',warmURL='',warming=null,announced='';
const watching=()=>state.mode==='screening'&&!asleep;
// Warm a verified local copy for a future start without replacing live media.
function prepareCut(){
 if(!publicSite||!mobile||dataSaver||warming||savedCut===cut||!sizes.has(cut))return;
 const src=cut,ctl=new AbortController();
 warming=ctl;
 const timer=setTimeout(()=>ctl.abort(),24000);
 (async()=>{
  const address=new URL(src,location.href).href;
  const cache=await storage?.open(filmCache).catch(()=>null);
  const hit=await cache?.match(address).catch(()=>null);
  const response=hit||await fetch(address,{cache:'force-cache',credentials:'omit',redirect:'error',signal:ctl.signal});
  if(response.status!==200||response.redirected||response.headers.has('Content-Range'))return;
  const body=await response.blob();
  if(body.type.split(';')[0]!=='video/mp4'||body.size!==sizes.get(src))return;
  if(cut===src){
   if(warmURL)URL.revokeObjectURL(warmURL);
   warmURL=URL.createObjectURL(body);
   savedCut=src;
  }
  if(cache&&!hit){
   await cache.put(address,new Response(body,{headers:{'Content-Type':'video/mp4',
    'Content-Length':String(body.size),'Accept-Ranges':'bytes'}}));
  }
  if(!queuedExtras)rememberOpening(null,true);
 })().catch(()=>{}).finally(()=>{clearTimeout(timer);if(warming===ctl)warming=null});
}
function prepareLogin(){
 const last=$('last');
 if(last.src)return;
 last.src=last.dataset.src;
 document.fonts?.load('400 28px Song').catch(()=>{});
 document.fonts?.load('500 16px Song').catch(()=>{});
}
function stopIntro(){
 $('screening').classList.remove('bloom');
 prepareLogin();
 ++attempt;clearTimeout(deadline);
 film.pause();
 if($('last').naturalWidth||!film.ended)film.hidden=true;
}
on('last','load',()=>{if(state.mode!=='screening')film.hidden=true});
function enter(){
 if(state.mode!=='screening')return;
 scene('login');
 if(quickEntry&&!film.getAttribute('src'))return rememberOpening(null,true);
 if(!warming&&!queuedExtras)rememberOpening(savedCut===cut?null:cut,true);
}
function waitForProgress(){
 clearTimeout(deadline);
 lastTime=film.currentTime;
 const timeout=cut===phone?(lastTime>0?5000:3400):10000;
 deadline=setTimeout(recover,timeout);
}
function recover(){
 if(!watching())return;
 if(cut===fallback)return enter();
 resumeAt=film.currentTime;
 cut=fallback;
 film.src=cut;
 playIntro();
}
on('movie','loadedmetadata',()=>{
 if(state.mode==='screening'&&resumeAt>0&&resumeAt<film.duration)film.currentTime=resumeAt;
 resumeAt=0;
});
async function playIntro(muted=film.muted){
 if(!watching())return;
 const ticket=++attempt;
 film.hidden=false;
 film.muted=muted;
 waitForProgress();
 try{
  await film.play();
 }catch(error){
  if(ticket!==attempt||!watching())return;
  if(error.name==='NotAllowedError'){
   // Retry the same resource in place. Never leave a blocked poster waiting for a tap.
   if(muted)return enter();
   return playIntro(true);
  }
  // A pause or source change can abort play(). Keep the progress watchdog armed.
  if(error.name!=='AbortError')recover();
 }
}
function start(){
 if(state.busy||sheet.open||state.mode==='pulling')return;
 resumeAt=0;
 scene('screening');
 const src=savedCut===cut&&warmURL?warmURL:cut;
 if(film.getAttribute('src')!==src||film.error)film.src=src;
 else if(film.readyState)film.currentTime=0;
 retriedPause=false;
 playIntro(false);
}
function hear(){
 if(!watching()||film.ended||!film.getAttribute('src'))return;
 if(film.paused)playIntro(false);
 else if(film.muted)film.muted=false;
}
on('movie','volumechange',()=>{if(!film.muted)$('screening').classList.remove('bloom')});
tap('screening',hear);
on('screening','keydown',e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();hear()}
});
let originTouch;
on('screening','touchstart',e=>{
 const t=e.touches.length===1&&e.touches[0];
 originTouch=t?[t.clientX,t.clientY]:null;
},{passive:true});
on('screening','touchend',e=>{
 const t=e.changedTouches[0];
 if(originTouch&&t&&originTouch[1]-t.clientY>65&&Math.abs(originTouch[0]-t.clientX)<55)enter();
 else if(originTouch&&t&&Math.hypot(originTouch[0]-t.clientX,originTouch[1]-t.clientY)<12)hear();
 originTouch=null;
},{passive:true});
tap('home',start);
on('movie','playing',()=>{
 if(!watching()){film.pause();return}
 if(film.currentTime<.35&&film.muted&&!reduced)$('screening').classList.add('bloom');
 waitForProgress();adapt();
});
function buffered(){
 const ranges=film.buffered;
 return ranges.length&&ranges.end(ranges.length-1)>=film.duration-.1;
}
function saveBuffered(){
 if(!watching()||!buffered()||announced===cut||warming)return;
 announced=cut;
 rememberOpening(savedCut===cut?null:cut,true);
}
on('movie','progress',saveBuffered);
on('movie','timeupdate',()=>{
 if(!watching())return;
 if(cut!==compact||buffered()){
  if(film.currentTime>1.2)prepareLogin();
  if(!$('far').src&&film.currentTime>5&&buffered())prepareRetreat();
 }
 saveBuffered();
 if(!film.paused&&film.currentTime>lastTime){retriedPause=false;waitForProgress()}
});
on('movie','error',()=>{if(film.error)recover()});
on('movie','ended',()=>{if(film.ended)enter()});
on('movie','pause',()=>{
 if(watching()&&film.paused&&!film.ended&&!film.error&&!film.hidden){
  // Limit retries until the timeline advances, even if the OS repeatedly pauses.
  if(!retriedPause){retriedPause=true;playIntro()}
 }
});
window.addEventListener('appinstalled',()=>{
 enableCache();
 if(film.paused&&!film.ended)prepareCut();
 else rememberOpening(cut,true);
});
function suspend(){
 if(asleep)return;
 asleep=true;
 relaunch=installed&&guest&&!quickEntry&&state.mode==='login'&&!sheet.open&&!state.busy&&!choosingPhotos&&!window.aydewInviting;
 if(state.mode==='pulling'){
  clearTimeout(pullTimeout);retreat.pause();
 }
 if(state.mode==='screening'){
  ++attempt;clearTimeout(deadline);film.pause();
 }
}
function wake(){
 if(!asleep||document.hidden)return;
 asleep=false;
 if(state.mode==='pulling')playRetreat();
 if(relaunch&&state.mode==='login'&&!sheet.open&&!choosingPhotos&&!state.busy&&!window.aydewInviting)start();
 else if(watching()){
  if(film.ended)enter();
  else if(film.error)recover();
  else if(film.getAttribute('src'))playIntro();
  else start();
 }
 relaunch=false;
 if(state.paired&&pending())poll(20);
}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():wake());
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',wake);
function initCinema(){
 enableCache();
 if(afterScan||backToLogin)enter();
 else if(mobile&&worker?.controller&&storage){
  // Choose one complete local cut before starting. A single URL must denote
  // the same bytes for the entire playback, including every range request.
  const stamp=attempt;
  const begin=version=>{
   if(attempt!==stamp||state.mode!=='screening')return;
   if(version)cut=version;
   start();
  };
  const cuts=preferred===phone?[phone,compact]:[compact,phone];
  const limit=setTimeout(()=>begin(),90);
  Promise.all(cuts.map(src=>storage.match(src,{cacheName:filmCache}).then(r=>
   r?.status===200&&Number(r.headers.get('Content-Length'))===sizes.get(src)))).then(found=>{
    clearTimeout(limit);begin(cuts[found.indexOf(true)]);
   }).catch(()=>{clearTimeout(limit);begin()});
 }else start();
 $('design').media='all';
 for(let i=0;i<29;i++){
  const speck=document.createElement('i');
  speck.style.cssText='top:'+((i*31.15+14)%100)+'%;left:'+((i*77.33+4)%100)+'%;animation-delay:-'+(i*.71)+'s;animation-duration:'+(7+(i*47)%11)+'s';
  $('embers').append(speck);
 }
}
function loginCopy() {
 if(guest)return;
 if(!privateSite) {
  write('loginHint','扫描 Mac 上的配对码，连接私人空间');
  write('loginText','扫码登录');icon('scan');return;
 }
 const waiting=state.paired&&state.batch;
 write('loginHint',state.paired?'已连接你的 Mac · 影像最多保留 24 小时':invitation?'已识别配对码 · 照片交给你的 Mac 处理':'照片只在你的手机和 Mac 之间传输');
 write('loginText',waiting?'继续查看':state.paired?'选择照片':invitation?'登录私人空间':'输入配对码');
 icon(state.paired?'arr':'lock');
}
async function api(path,init={}) {
 if(!privateSite)throw Error('请用配对码登录私人空间。');
 const ctl=new AbortController();
 const timer=setTimeout(()=>ctl.abort(),init.body instanceof FormData?90000:10000);
 try {
  const res=await fetch('/api/'+path,{credentials:'same-origin',redirect:'error',cache:'no-store',signal:ctl.signal,...init,headers:{'X-Become':'1',...init.headers}});
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('请确认 Mac 上的私人空间已启动。');
  const json=await res.json();
  if(!res.ok)throw Object.assign(Error(json.error||'请稍后再试。'),{status:res.status});
  return json;
 } catch(err) {
  if(err.name==='AbortError'||err.name==='TypeError')throw Error('没有连上 Mac，请检查同一 Wi-Fi 下的私人空间。');
  throw err;
 } finally {clearTimeout(timer)}
}
async function resume(){
 if(!privateSite)return;
 try {
  const session=await api('session');
  if(state.busy)return;
  if(session.paired){state.paired=true;state.batch=session.batch;invitation=''}
  if(state.mode==='login'){
   loginCopy();
   if(handTyped&&!state.paired&&!sheet.open)pairManually();
  }
 }catch {if(handTyped&&state.mode==='login')pairManually()}
}
function pairingInfo(){
 if(window.aydewScan)return window.aydewScan.open(ask);
 ask('连接你的 Mac','扫码组件还在下载。也可以用 iPhone 相机扫描 Mac 上「手机配对」窗口中的一次性二维码。','重试',()=>{sheet.close();pairingInfo()},'先看示例',demo);
}
function pairManually(note='') {
 invitation='';
 const field=document.createElement('input');
 field.type='text';field.inputMode='numeric';field.maxLength=16;
 field.autocomplete='one-time-code';field.placeholder='0000 0000';
 field.addEventListener('paste',e=>{const v=e.clipboardData?.getData('text').replace(/[\s-]/g,'');if(/^\d{8}$/.test(v)){e.preventDefault();field.value=v}});
 field.setAttribute('aria-label','8 位配对码');
 field.oninput=()=>{field.value=field.value.replace(/\D/g,'').slice(0,8)};
 const submit=()=>{
  if(!/^\d{8}$/.test(field.value)){write('sheetInfo','请输入 8 位配对码。');field.focus();return}
  sheet.close();link(field.value);
 };
 field.addEventListener('keydown',e=>{if(e.key==='Enter')submit()});
 ask('登录私人空间',note||'输入 Mac 配对页显示的 8 位数字。请只在自己的设备上使用。','登录',submit,'取消',null,field);
 loginCopy();
}
async function link(code,replace=false) {
 if(state.busy)return;
 state.busy=true;$('loginButton').disabled=true;
 try {
  const s=await api('pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(replace?{code,replace:true}:{code})});
  if(!s.paired)throw Error('请重新配对。');
  state.paired=true;state.batch=s.batch;invitation='';
  if(state.mode==='login')enterPrivate();
 }catch(e){
  if(state.mode!=='login')return;
  if(e.status===409)ask('确认更换设备',e.message,'清除并重新配对',()=>{sheet.close();link(code,true)},'保留原设备');
  else pairManually(e.message)
 }
 finally{state.busy=false;$('loginButton').disabled=false}
}
tap('loginButton',()=>{
 if(guest||state.mode!=='login'||state.busy)return;
 if(!privateSite)return pairingInfo();
 if(state.paired)return enterPrivate();
 if(invitation)return link(invitation);
 pairManually();
});
tap('portrait',()=>{
 if(!guest||state.mode!=='login'||state.busy)return;
 state.sample=false;state.stage='input';state.i=0;
 choosingPhotos=true;
 $('firstPhotos').click();
});
on('firstPhotos','cancel',()=>{choosingPhotos=false});

function readImage(file) {
 return new Promise((ok,fail)=>{
  const src=URL.createObjectURL(file);
  const img=new Image();
  const cleanup=()=>{clearTimeout(timer);img.onload=img.onerror=null;URL.revokeObjectURL(src)};
  const timer=setTimeout(()=>{cleanup();img.removeAttribute('src');fail(Error('照片读取超时，请换一张较小的照片。'))},15000);
  img.onload=()=>{cleanup();ok(img)};
  img.onerror=()=>{cleanup();fail(new Error('无法读取照片，请换一张照片。'))};
  img.src=src;
 });
}

function releaseFiles(){
 clearPrint();
 for(const f of state.files)if(f?.src)URL.revokeObjectURL(f.src);
 state.files=[null,null,null];
}
function clearPersonal(){
 ++state.instance;clearTimeout(state.timer);
 state.batch=null;state.offline=false;releaseFiles();
 $('subject').replaceChildren();$('navigator').replaceChildren();
}
function pending(){return ['queued','running'].includes(state.batch?.status)}
// The public demonstration and the authenticated hand-off share one camera.
// A complete, same-origin clip avoids a second buffered pause during the move.
let pullReady, pullTimeout, frameID, pullID=0;
const tinyPull='assets/retreat-lite.mp4?v=11';
async function loadPull(src){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
 try{
  const response=await fetch(src,{signal:abort.signal,redirect:'error',credentials:'omit'});
  if(response.status!==200)throw Error();
  const clip=await response.blob();
  if(clip.type.split(';')[0]!=='video/mp4'||!clip.size)throw Error();
  return URL.createObjectURL(clip);
 }finally{clearTimeout(timer)}
}
function prepareRetreat(requested=false){
 if(!$('far').src)$('far').src='assets/horizon.webp?v=11';
 if(reduced||(dataSaver&&!requested))return;
 if(!pullReady){
  const light=dataSaver||cut===compact;
  const source=light?loadPull(tinyPull):loadPull('assets/retreat.mp4?v=11').catch(error=>{
   // Navigating away can cancel a preload. Do not start a second request on a hidden page.
   if(asleep||document.hidden)throw error;
   return loadPull(tinyPull);
  });
  pullReady=source.then(url=>{
   retreat.preload='auto';retreat.src=url;
   return true;
  }).catch(()=>{pullReady=null;return false});
 }
 return pullReady;
}
function pullBeat(){
 if(state.mode!=='pulling'||asleep)return;
 const t=retreat.currentTime;
 const ease=n=>{const u=Math.max(0,Math.min(n,1));return u*u*(3-2*u)};
 document.body.style.setProperty('--depart',1-ease((t-.083)/.55));
 if(t>=4.85){
  $('picker').style.setProperty('--arrive',ease((t-4.85)/.867));
  visible('picker',true);
 }
 if(isWide.matches&&performance.now()-lastGlow>114){wash();lastGlow=performance.now()}
 frameID=requestAnimationFrame(pullBeat);
}
function finishRetreat(){
 if(state.mode!=='pulling')return;
 ++pullID;clearTimeout(pullTimeout);cancelAnimationFrame(frameID);
 const complete=retreat.ended||retreat.currentTime>5.6;
 retreat.pause();
 document.body.classList.remove('pulling');
 document.body.classList.toggle('still-arrival',!complete);
 document.body.style.removeProperty('--depart');
 $('picker').style.removeProperty('--arrive');
 $('picker').inert=$('login').inert=$('home').inert=false;
 valley.classList.add('show');
 if(!complete)retreat.hidden=true;
 if($('far').naturalWidth)retreat.classList.add('settled');
 scene('picker');
}
on('far','load',()=>{if(state.mode==='picker')retreat.classList.add('settled')});
on('retreat','ended',()=>{if(retreat.ended)finishRetreat()});
on('retreat','error',()=>{if(retreat.error)finishRetreat()});
on('retreat','timeupdate',()=>{
 if(state.mode!=='pulling'||asleep||retreat.paused)return;
 clearTimeout(pullTimeout);pullTimeout=setTimeout(finishRetreat,1800);
});
async function playRetreat(){
 const ticket=++pullID;
 if(reduced||(retreat.ended&&!retreat.hidden))return finishRetreat();
 clearTimeout(pullTimeout);pullTimeout=setTimeout(finishRetreat,dataSaver?5500:2700);
 const ok=await prepareRetreat(true);
 if(ticket!==pullID||asleep)return;
 if(!ok||retreat.error)return finishRetreat();
 if(retreat.hidden){
  retreat.hidden=false;retreat.muted=true;
  if(retreat.currentTime)retreat.currentTime=0;
 }
 try{
  await retreat.play();
  if(ticket!==pullID||asleep)return;
  valley.classList.add('show');
  cancelAnimationFrame(frameID);pullBeat();
 }catch{if(ticket===pullID&&!asleep)finishRetreat()}
}
function beginRetreat(sample){
 if(state.mode!=='login'||(sample?state.busy:!state.paired))return;
 if(sheet.open)sheet.close();
 clearTimeout(state.timer);
 state.sample=sample;state.stage='input';state.i=0;
 state.mode='pulling';
 write('pickPhotos',sample?'查看示例照片':'选择照片');
 document.body.classList.add('pulling');
 $('picker').inert=$('login').inert=$('home').inert=true;
 visible('notice',false);visible('valley',true);
 retreat.hidden=true;retreat.classList.remove('settled');
 if(!asleep)playRetreat();
}
tap('pickBack',()=>{if(!state.busy)scene('login')});
tap('pickPhotos',()=>{
 if(state.mode!=='picker'||state.busy)return;
 if(state.sample){scene('studio');paint()}
 else if(state.paired)$('firstPhotos').click();
});
function demo(){
 if(!quickEntry)return beginRetreat(true);
 if(state.mode!=='login'||state.busy)return;
 state.sample=true;state.stage=guest?'input':'views';state.i=0;
 scene('studio');paint();
}
function enterPrivate(){
 if(state.batch)return openPrivate();
 beginRetreat(false);
}
function openPrivate(){
 state.sample=false;state.stage=state.batch?'views':'input';state.i=0;
 state.offline=false;state.busy=false;
 scene('studio');paint();if(state.batch)poll(10);
}
tap('sample',demo);
function sprite(el,type,x,y,mini=false){
 if(mini){
  el.style.backgroundImage='url("assets/'+type+'.webp")';
  el.style.backgroundSize=type==='study'?'302% 202%':'202% 202%';
 }else{el.classList.add(type,'fit-height')}
 el.style.backgroundPosition=x*100+'% '+y*100+'%';
}
function displayed() {
 return state.sample?[0,1,2,3,4,5]:(state.batch?.images||[]);
}
function renderNavigation(isOutput){
 const nav=$('navigator');
 nav.replaceChildren();
 nav.classList.toggle('views',isOutput);
 const list=isOutput?views:takes;
 const done=displayed();
 list.forEach((entry,n)=>{
  const btn=document.createElement('button');
  btn.setAttribute('aria-label',isOutput?entry:entry[0]);
  btn.setAttribute('aria-current',String(n===state.i));
  btn.onclick=()=>moveTo(n);
  if(isOutput){
   const thumb=document.createElement('span');thumb.className='thumb';
   if(state.sample)sprite(thumb,...samples[n],true);
   else if(done.includes(n))thumb.style.backgroundImage='url("/api/image/'+n+'")';
   else{btn.textContent='0'+(n+1);btn.disabled=true}
   if(!btn.disabled)btn.appendChild(thumb);
  }else{
   btn.textContent=entry[2];
   if(!state.sample&&state.files[n]){
    const tick=document.createElement('span');tick.className='tick';tick.textContent=' ✓';
    btn.append(tick);
   }
  }
  nav.append(btn);
 });
}
function moveTo(n) {
 if(state.busy||state.stage==='print'||n===state.i||n<0)return;
 if(state.stage==='input'&&n>2)return;
 if(state.stage==='views'&&!displayed().includes(n))return;
 state.i=n;paint();
}
const step=d=>moveTo(state.i+d);
tap('goLeft',()=>step(-1));tap('goRight',()=>step(1));
let swipe=null;
on('mat','touchstart',e=>{
 if(e.touches.length!==1){swipe=null;return}
 const t=e.touches[0];
 swipe=[t.clientX,t.clientY]
},{passive:true});
on('mat','touchend',e=>{
 if(!swipe||!e.changedTouches.length)return;
 const t=e.changedTouches[0],dx=t.clientX-swipe[0],dy=t.clientY-swipe[1];
 if(Math.abs(dx)>39&&Math.abs(dx)>Math.abs(dy)*1.3)step(dx>0?-1:1);
 swipe=null;
});
document.addEventListener('keydown',e=>{
 if(sheet.open)return;
 if(state.mode==='studio'){
  if(e.key==='ArrowLeft')step(-1);
  if(e.key==='ArrowRight')step(1);
 }
 if(e.key==='Escape'&&state.mode==='screening')enter();
});
function setAction(label,fn,graphic='arr',secondary='',alt=null){
 const a=$('action'),b=$('other');
 a.querySelector('span').textContent=label;
 icon(graphic,'action');a.classList.toggle('flip',graphic==='back');
 a.disabled=!fn||state.busy;a.onclick=fn;
 visible('other',!!secondary);b.textContent=secondary;b.disabled=!alt||state.busy;b.onclick=alt;
}
function showPhoto(url,caption) {
 const photo=new Image();
 photo.alt=caption;photo.decoding='async';photo.draggable=false;
 photo.onerror=()=>{
  if(!photo.isConnected)return;
  if(state.stage==='views')reconcile('照片暂时不可用，正在重新连接。');
  else write('label','预览不可用');
 };
 photo.src=url;
 $('subject').appendChild(photo);
}
// A dated print is made entirely from the selected originals. It never joins the AI batch.
let printURL='',printDay='';
function clearPrint(){
 if(printURL)URL.revokeObjectURL(printURL);
 printURL='';printDay='';
 $('studio').classList.remove('printing');
 for(const id of ['navigator','goLeft','goRight'])visible(id,true);
}
function editPrint(){
 clearPrint();state.stage='input';
 if(!state.files[state.i])state.i=0;
 paint();
}
async function makePrint(){
 if(!guest||state.sample||state.busy||state.mode!=='studio'||state.stage!=='input')return;
 const photos=state.files.filter(Boolean);
 if(!photos.length)return;
 const seq=state.instance,canvas=document.createElement('canvas');
 state.busy=true;
 for(const key of ['prevPage','options','action','other','replace'])$(key).disabled=true;
 $('action').querySelector('span').textContent='正在排版';
 try{
  const images=await Promise.all(photos.map(item=>readImage(item.file)));
  if(seq!==state.instance)return;
  const now=new Date();
  printDay=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(x=>String(x).padStart(2,'0')).join('.');
  const gap=18,edge=42,inner=1116;
  const ratios=images.map(i=>i.naturalWidth/i.naturalHeight);
  const stack=images.length>1&&ratios.reduce((a,b)=>a+b,0)/images.length>=1;
  const heights=stack?ratios.map(r=>inner/r):[(inner-(images.length-1)*gap)/ratios.reduce((a,b)=>a+b,0)];
  const total=heights.reduce((a,b)=>a+b,0)+gap*(heights.length-1);
  const scale=Math.min(1,1800/total);
  const w=Math.round(inner*scale),h=Math.round(total*scale);
  canvas.width=w+2*edge;canvas.height=h+edge+112;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingQuality='high';
  let x=edge,y=edge;
  images.forEach((image,i)=>{
   const ih=stack?heights[i]*scale:total*scale,iw=stack?w:ratios[i]*ih;
   ctx.drawImage(image,x,y,iw,ih);
   if(stack)y+=ih+gap;else x+=iw+gap;
  });
  const cy=canvas.height-56,logo=$('identity');
  const mark=Math.min(147,w*.30);
  if(logo.complete&&logo.naturalWidth){
   ctx.drawImage(logo,edge,cy-mark*.10,mark,mark*84/426);
  }else{
   ctx.font='600 24px Song,"Songti SC",STSong,SimSun,serif';ctx.fillStyle='#ffcd68';ctx.fillText('AYDEW',edge,cy+8,mark);
  }
  ctx.fillStyle='#e6c99d';ctx.font='31px Song,"Songti SC",STSong,SimSun,serif';ctx.textAlign='right';
  ctx.fillText(printDay,canvas.width-edge,cy+10,w*.5);
  const file=await new Promise((ok,fail)=>canvas.toBlob(blob=>blob?ok(blob):fail(Error()),'image/jpeg',.95));
  if(seq!==state.instance)return;
  printURL=URL.createObjectURL(file);state.stage='print';
 }catch{say('暂时无法制作影卡，照片仍在这里。请换张较小的照片再试。')}
 finally{
  canvas.width=canvas.height=1;
  for(const key of ['prevPage','options','action','other','replace'])$(key).disabled=false;
  state.busy=false;
  if(seq===state.instance)paint();
 }
}
function showPrint(){
 $('studio').classList.add('printing');
 for(const id of ['navigator','goLeft','goRight','focusLines','replace'])visible(id,false);
 $('photoWell').classList.remove('processing');
 $('photoWell').querySelector('.veil').hidden=true;
 const area=$('subject');
 area.replaceChildren();area.className='';area.setAttribute('aria-label','今日影卡');
 showPhoto(printURL,'今日影卡');
 write('label','');write('batchState','');write('count',printDay);
 write('photoTitle','今日留影');write('photoHint','原照仅在本机排版 · 也可长按保存');
 visible('resultDaily',true);
 setAction('保存影卡',()=>{
  const a=document.createElement('a');
  a.href=printURL;a.download='AYDEW-'+printDay+'.jpg';
  document.body.append(a);a.click();a.remove();
 },'download','调整照片',editPrint);
}
function paint(){
 if(state.mode!=='studio')return;
 if(state.stage==='print')return showPrint();
 const n=state.i,results=state.stage==='views',sample=state.sample;
 const done=displayed(),waiting=results&&!sample&&!done.length;
 const area=$('subject'),selected=state.files[n];
 const title=waiting?'正在生成':results?views[n]:takes[n][0];
 const spinner=state.busy||(waiting&&pending());
 area.className='';area.style.backgroundPosition='';area.replaceChildren();
 area.setAttribute('aria-label',title);
 $('photoWell').classList.toggle('processing',spinner);
 $('photoWell').querySelector('.veil').hidden=!spinner;
 $('prevPage').disabled=state.busy;
 $('options').disabled=state.busy;
 $('goLeft').disabled=n===0||state.busy;
 $('goRight').disabled=(results?!done.includes(n+1):n===2)||state.busy;
 write('count',waiting?'0  /  6':'0'+(n+1)+(results?'  /  06':'  /  03'));
 write('photoTitle',waiting&&state.batch?.status==='error'?'生成中断':title);
 write('batchState','');write('label','');
 visible('resultDaily',!state.busy&&((results&&(sample||!waiting))||(guest&&!sample)));
 visible('replace',!sample&&!results&&!!selected&&!state.busy);
 visible('focusLines',!results&&!state.busy);
 renderNavigation(results);
 if(!results){
  const prepared=state.files[0]&&state.files[1];
  write('photoHint',guest&&!sample&&selected?'仅在本机制作 · 照片不会上传':(sample?'示例 · ':'')+takes[n][1]);
  if(sample||!selected){
   sprite(area,'capture',...pictures[n]);
   if(!sample)area.classList.add('guide');
   write('label',sample?'':'拍摄示例');
  }else if(selected.src)showPhoto(selected.src,title);
  else write('label','已选 · HEIC 照片');
  if(sample){
   if(guest)setAction(hasPortrait()?'查看我的影像':'拍下现在的我',()=>location.assign($(hasPortrait()?'returnPortrait':'shoot').href),'arr','返回首页',()=>scene('login'));
   else setAction('查看 6 个角度',()=>{
    state.stage='views';state.i=0;paint()
   },'arr',guest?'返回首页':'返回登录',()=>scene('login'));
  }else if(state.busy)setAction(state.preparing?'正在读取照片':'正在传送到 Mac',null,'lock');
  else if(guest){
   const next=state.files.findIndex(item=>!item);
   if(selected){
    setAction('制作今日影卡',makePrint,'arr',next<0?'重新选照片':'加一张'+takes[next][2]+'照',()=>{
     if(next<0)return choose();
     state.i=next;paint();choose();
    });
   }else setAction('选择'+takes[n][0],choose,'plus','用已有照片制作',makePrint);
  }
  else if(prepared){
   const extra=state.files[2]?'移除侧身照':'补一张侧身照';
   setAction('生成 6 个角度',submit,'arr',extra,()=>{
    if(state.files[2]){
     if(state.files[2].src)URL.revokeObjectURL(state.files[2].src);
     state.files[2]=null;state.i=1;paint();
    }else{state.i=2;paint();choose()}
   });
  }else{
   const missing=state.files[0]?1:0;
   const which=!selected?n:missing;
   setAction('选择'+takes[which][0],()=>{if(which!==n){state.i=which;paint()}choose()},'plus',
     '照片只交给已配对的 Mac',privacy);
  }
 }else{
  write('photoHint',sample?'虚构人物示例 · 滑动切换角度':waiting?'首次加载模型需要一点时间':n>=4?'AI 推测的背面细节，仅供参考':'AI 生成的视角参考，细节可能有偏差');
  if(sample){
   sprite(area,...samples[n]);
   setAction('回看 3 张原图',()=>{state.stage='input';state.i=0;paint()},'back',guest?'返回首页':'返回登录',()=>scene('login'));
  }else{
   if(waiting){
    if(state.files[0]?.src)showPhoto(state.files[0].src,'正脸近照');
    else{area.classList.add('standby')}
    if(state.batch?.status==='error')write('photoHint','未生成图片。可以检查 Mac 后重新开始。');
   }else{showPhoto('/api/image/'+n,title)}
   if(state.batch?.status==='error'){
    write('batchState',state.batch.error||'生成中断，已完成的图片仍可保存。');
   }else if(pending()){
    write('batchState','已生成 '+done.length+' / 6 · 可先查看已完成的图片');
   }
   if(state.offline){
    write('batchState','与 Mac 的连接已中断');
    setAction('重新连接',()=>poll(1),'restart','查看连接说明',privacy);
   }else if(!waiting)setAction('保存这一张',saveCurrent,'download',pending()?'停止并清除':'删除本次照片',confirmDiscard);
   else if(state.batch?.status==='error')setAction('清除并重新选择',()=>discard(false),'restart','照片与隐私',privacy);
   else setAction('正在生成第 1 张',null,'lock','停止并清除',confirmDiscard);
  }
 }
 area.classList.remove('in');void area.offsetWidth;area.classList.add('in');
}
function privacy() {
 if(state.sample){
  ask('拍摄示例','示例使用虚构成年人物，不会读取你的照片。','知道了',()=>sheet.close());return;
 }
 if(guest){
  ask('今日留影','影卡使用你选的原照，只在本机排版，不会上传或推测未拍到的角度。返回首页会清除这里的照片，已下载的影卡由你保管。','知道了',()=>sheet.close(),'清除照片并返回首页',()=>{clearPersonal();scene('login')});
  return;
 }
 ask('照片与隐私','请选择你本人的成年近照。提交后，配对的 Mac 会在本地生成六张参考图。未拍到的部分由 AI 推测。\n\n处理结束会删除 Mac 上的输入照片，生成结果随会话到期清除，最长 24 小时。已保存到手机的副本由你管理。','知道了',()=>sheet.close(),'清除并退出登录',()=>confirmDiscard(true));
}
tap('options',privacy);
function choose(){
 if(state.busy||state.sample||state.stage!=='input'||(!guest&&!state.paired))return;
 $('photoInput').click();
}
tap('replace',choose);
tap('subject',()=>{
 if(state.stage==='input'&&!state.sample)choose()
});
async function preparePhoto(source,heic){
 // Work in the browser's upright orientation, strip metadata before sending.
 const image=await readImage(source).catch(e=>{if(!heic)throw e;return null});
 if(!image){
  if(guest||source.size>12*1024*1024)throw Error('这张 HEIC 无法在手机上预览，请先导出为 JPG。');
  return {file:source.type==='image/heic'||source.type==='image/heif'?source:source.slice(0,source.size,'image/heic'),preview:false};
 }
 const w=image.naturalWidth,h=image.naturalHeight;
 if(w*h>60000000||Math.min(w,h)<96||Math.max(w,h)>5*Math.min(w,h))throw Error('请选择常规画幅、6000 万像素以内的照片。');
 const canvas=document.createElement('canvas');
 try {
  const scale=Math.min(1,2048/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*scale));
  canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error();
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle='#e6e6e6';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const file=await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error()),'image/jpeg',.963));
  if(!file.size||file.size>12*1024*1024)throw Error();
  return {file,preview:true};
 }catch{
  throw Error('暂时读不了这张照片，请换一张较小的 JPG。');
 }finally{
  image.removeAttribute('src');
  canvas.width=canvas.height=1;
 }
}
async function makeReference(f,others){
 const sourceKey=JSON.stringify([f.name,f.size,f.lastModified]);
 const heic=/heic|heif/i.test(f.type)||/\.(heic|heif)$/i.test(f.name);
 if(!heic&&!/^image\/(png|jpe?g|webp)$/i.test(f.type)&&
  !((!f.type||f.type==='application/octet-stream')&&/\.(png|jpe?g|webp)$/i.test(f.name)))throw Error('请选择 JPG、PNG、WebP 或 HEIC 照片。');
 if(f.size>40*1024*1024||f.size===0)throw Error('请选择一张 40 MB 以内的照片。');
 if(others.some(item=>item?.sourceKey===sourceKey))throw Error('这张已经选过了，换一个角度吧。');
 const {file,preview}=await preparePhoto(f,heic);
 return {file,sourceKey,src:preview?URL.createObjectURL(file):''};
}
// Keep gallery selection local until the existing review screen's explicit submit.
on('firstPhotos','change',async ev=>{
 choosingPhotos=false;
 const files=Array.from(ev.target.files);ev.target.value='';
 const mode=guest?'login':'picker';
 if(!files.length||state.mode!==mode||state.sample||(!guest&&!state.paired)||state.busy)return;
 if(files.length>3)return say(guest?'一次最多选 3 张照片。':'先选正脸，再选全身。最多可加一张侧身照。');
 const seq=state.instance,prepared=[];
 state.busy=true;
 $(mode).setAttribute('aria-busy','true');
 if(guest)$('portrait').disabled=true;
 write(guest?'portrait':'pickPhotos','读取中…');
 try{
  for(const file of files)prepared.push(await makeReference(file,prepared));
  if(seq!==state.instance||state.mode!==mode||(!guest&&!state.paired))return;
  releaseFiles();
  prepared.forEach((item,i)=>{state.files[i]=item});
  prepared.length=0;
  state.i=!guest&&files.length===1?1:0;
  scene('studio');
 }catch(e){say(e.message)}
 finally{
  for(const item of prepared)if(item.src)URL.revokeObjectURL(item.src);
  $(mode).removeAttribute('aria-busy');
  if(guest)$('portrait').disabled=false;
  write(guest?'portrait':'pickPhotos',guest?'今日留影':'选择照片');
  state.busy=false;
  if(guest&&state.mode==='studio'&&seq===state.instance)makePrint();
  else paint();
 }
});
on('photoInput','change',async ev=>{
 const f=ev.target.files[0];ev.target.value='';
 if(!f||state.mode!=='studio'||state.sample||(!guest&&!state.paired)||state.busy||state.stage!=='input')return;
 const seq=state.instance,slot=state.i;
 state.busy=true;state.preparing=true;paint();
 try {
  const photo=await makeReference(f,state.files.filter((_,i)=>i!==slot));
  if(seq!==state.instance||state.sample||state.mode!=='studio'||(!guest&&!state.paired)||state.stage!=='input'){
   if(photo.src)URL.revokeObjectURL(photo.src);
   return;
  }
  if(state.files[slot]?.src)URL.revokeObjectURL(state.files[slot].src);
  state.files[slot]=photo;
  state.i=guest?slot:!state.files[0]?0:!state.files[1]?1:slot;
 }catch(e){say(e.message)}
 finally{
  state.preparing=false;state.busy=false;
  if(seq===state.instance&&state.mode==='studio')paint();
 }
});
async function submit(){
 if(!privateSite||state.busy||!state.paired||state.sample||!state.files[0]||!state.files[1])return;
 state.busy=true;paint();
 const data=new FormData();
 state.files.forEach((item,n)=>{
  if(item)data.append('photos',item.file,'reference'+n+'.'+(item.file.type.split('/')[1]||'jpg').replace(/[^\w]/g,''));
 });
 try {
  const {batch}=await api('batch',{method:'POST',body:data});
  state.batch=batch;state.stage='views';state.i=0;state.offline=false;poll(350);
 }catch(e){
  if(e.status===401)expire();
  else if(e.status===409||!e.status){
   try{
    const s=await api('batch');
    if(s.batch){state.batch=s.batch;state.stage='views';state.i=0;poll(200)}else say(e.message)
   }catch{say(e.message)}
  }else say(e.message);
 }finally{state.busy=false;paint()}
}
function poll(ms=1500){
 clearTimeout(state.timer);
 const seq=state.instance;
 state.timer=setTimeout(async()=>{
  if(!state.paired||state.sample||seq!==state.instance||state.mode!=='studio')return;
  try{
   const {batch}=await api('batch');
   if(seq!==state.instance||state.sample||state.mode!=='studio')return;
   if(!batch){clearPersonal();openPrivate();say('这组照片已清除。');return}
   const changed=state.offline||!state.batch||batch.status!==state.batch.status||batch.completed!==state.batch.completed;
   state.batch=batch;state.offline=false;
   if(!pending())releaseFiles();
   if(changed)paint();
   if(pending()&&!document.hidden)poll();
   else if(!pending())poll(30000);
  }catch(err){
   if(seq!==state.instance||state.sample||state.mode!=='studio')return;
   if(err.status===401){expire();return}
   if(!state.offline){state.offline=true;paint()}
   if(!document.hidden)poll(5500);
  }
 },ms);
}
function reconcile(message) {
 if(!state.paired||state.sample)return;
 say(message);poll(500);
}
function expire(){
 state.paired=false;clearPersonal();scene('login');say('登录已失效，请重新配对。');
}
function confirmDiscard(logout=false) {
 if(typeof logout!=='boolean')logout=false;
 const hasBatch=Boolean(state.batch);
 ask(logout?'清除并退出登录':'删除本次照片',
  hasBatch?'将停止这次生成，删除 Mac 上的照片和结果。保存到手机的副本会保留。':'将清除在这里选择的照片。手机相册里的原件会保留。',
  logout?'清除并退出':'确认删除',()=>discard(logout),'取消');
}
async function discard(logout){
 if(state.busy||state.sample)return;
 $('sheetButton').disabled=true;state.busy=true;
 clearTimeout(state.timer);++state.instance;
 try {
  if(logout||state.batch)await api(logout?'logout':'batch',{method:logout?'POST':'DELETE'});
  clearPersonal();state.busy=false;sheet.close();
  if(logout){state.paired=false;scene('login')}
  else openPrivate();
  say('已清除。');
 }catch(e){
  state.busy=false;
  if(e.status===401){expire();return}
  $('sheetButton').disabled=false;
  if(sheet.open)write('sheetInfo','尚未确认删除。'+e.message);else say(e.message);
  if(pending())poll();
 }
}
function saveCurrent(){
 if(state.sample||!state.paired||!displayed().includes(state.i))return;
 const a=document.createElement('a');a.href='/api/image/'+state.i+'?download=1';a.download='AYDEW-'+(state.i+1)+'.png';
 document.body.append(a);a.click();a.remove();
}
tap('prevPage',()=>{
 if(state.busy)return;
 if(state.sample&&state.stage==='views'&&!quickEntry){state.stage='input';state.i=0;paint();return}
 clearTimeout(state.timer);
 if(!state.sample){
  releaseFiles();$('subject').replaceChildren();$('navigator').replaceChildren();
 }
 scene('login');
});
// A page restored via the back/forward cache must not resurrect a private picture.
if(guest)window.addEventListener('pagehide',()=>{
 if(state.mode==='studio'&&!state.sample){
  clearPersonal();state.stage='input';scene('login');
 }else if(state.mode==='login'&&state.busy)++state.instance;
});
initCinema();resume();
})();
