'use strict';
(()=>{
const $=id=>document.getElementById(id),ui=$('scene'),shell=$('shell'),movie=$('movie'),sheet=$('sheet');
const svg=icon=>`<svg aria-hidden="true"><use href="#${icon}"></use></svg>`;
const b=(id,name,cl='')=>`<button type="button" data-do="${id}" class="${cl}">${name}</button>`;
let filmId=0,startY=0,ended=false,watchdog,skipClick=false;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
function finishFilm(){
 if(stage!=='intro'||ended)return;
 ended=true;clearTimeout(watchdog);filmId++;
 movie.pause();$('film').inert=true;$('film').classList.add('out');
 stage='arrival';resetOverlay();render();
 const id=filmId;setTimeout(()=>{if(id===filmId&&stage!=='intro')$('film').hidden=true},reduced.matches?5:910)
}
function intro(){
 const id=++filmId;ended=false;$('film').inert=false;$('film').hidden=false;$('film').classList.remove('out');$('header').hidden=true;ui.hidden=true;
 const arm=()=>{clearTimeout(watchdog);watchdog=setTimeout(()=>{if(stage==='intro'&&id===filmId)finishFilm()},7800)};
 const play=async()=>{
  if(stage!=='intro'||id!==filmId)return;
  try{await movie.play()}catch{
   if(stage!=='intro'||id!==filmId)return;
   movie.muted=true;try{await movie.play()}catch{}
  }
 };
 // Decode the final landscape before the film gives way to it.
 still.src='../assets/alpine.webp?v=4';
 const lite=navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'');
 movie.onerror=()=>{if(id!==filmId)return;if(movie.src.includes('phone')){movie.src='../assets/bloom-compact.mp4?v=7';play()}else finishFilm()};
 movie.onended=()=>{if(id===filmId)finishFilm()};
 movie.ontimeupdate=()=>{if(stage==='intro'&&id===filmId&&movie.currentTime>0)arm()};
 movie.muted=false;movie.src=lite?'../assets/bloom-compact.mp4?v=7':'../assets/bloom-phone.mp4?v=6';arm();play();
}
$('film').addEventListener('touchstart',e=>{startY=e.changedTouches[0].clientY},{passive:true});
$('film').addEventListener('touchend',e=>{if(startY-e.changedTouches[0].clientY>32){skipClick=true;finishFilm();setTimeout(()=>skipClick=false,450)}},{passive:true});
$('film').onclick=()=>{if(skipClick||stage!=='intro')return;movie.muted=false;movie.play().catch(()=>{})};
$('film').onkeydown=e=>{if(['ArrowUp','Escape','Enter'].includes(e.key))finishFilm()};
document.addEventListener('visibilitychange',()=>{if(stage==='intro'){if(document.hidden)clearTimeout(watchdog);else if(movie.paused)movie.play().catch(finishFilm)}});
const still = new Image();
const water = new Image(),photoCleanup=[];
let crossing;
function endCrossing(){
 clearTimeout(crossing);
 $('arrival').classList.remove('ay-crossing');
 $('arrival').inert=false;
 $('arrival').hidden=stage!=='arrival';
}
bindEntry($('enter'),still,()=>{
 if(stage!=='arrival')return;
 const fade=!reduced.matches;
 if(fade){
   $('arrival').classList.add('ay-crossing');
   $('arrival').inert=true;
   crossing=setTimeout(endCrossing,340);
 }
 mode='face';openCapture();
 if(fade && ui.animate){
   for(const layer of [$('header'),ui])layer.animate([{opacity:0},{opacity:1}],
     {duration:235,delay:190,easing:'ease-out',fill:'backwards'});
 }
});
function capture(){
 const c=guide[mode],face=mode==='face';
 const picks=`<button type="button" class="pill" data-do="camera" aria-label="拍照">${svg('take')}</button>
 <button type="button" class="pill" data-do="library" aria-label="相册">${svg('album')}</button>`;
 const alt=face?'正脸，目视镜头':'正面站立，从头到脚完整入镜';
 const photos=(face?['M','F']:['full0','full1']).map((k,i)=>`<img src="v1/${k}.webp" alt="${alt}，示例${i+1}" draggable="false">`).join('');
 const sample=`<div class="frame"><div id="track" tabindex="0" aria-label="左右滑动切换示例" class="track">${photos}</div><span class="label">示例</span></div>
 <div class="dots"><button aria-label="示例一" data-i="0"></button><button aria-label="示例二" data-i="1"></button></div>`;
 ui.innerHTML=`<div class="surface capture">${sample}

 <div class="bar photo-actions">${picks}</div><div id="useHint" class="use-hint"></div></div>`;
 if(!water.src)water.src='v1/C.webp';
 $('useHint').textContent=face?(local?'仅限测试素材 · 选好即模拟生成':'仅限成年本人 · 选好即授权发送给 OpenAI 评分和出图'):'仅在本机预览 · 不上传或评分';
 ui.querySelectorAll('.photo-actions button').forEach(el=>{
   el.setAttribute('aria-describedby','useHint');
   bindPhotoGlass(el);
 });
 $('camera').setAttribute('capture',face?'user':'environment');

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
  const duration = still === water ? 1000 : 1500;
  glass.style.setProperty('--settle',duration+'ms');
  const dispose=prepareLens(button,glass,still,motion);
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
  button.addEventListener('click',event=>{
    if (event.defaultPrevented || event.button>0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (timer !== undefined || button.hidden || button.closest('[hidden],[inert]')) return;
    if (motion.matches) return proceed();
    release(event);
    timer=setTimeout(finish,duration);
  });
  for (const name of ['pagehide','popstate']) window.addEventListener(name,cancel);
  motion.addEventListener?.('change',()=>{ if (motion.matches) finish(); });
}
function asJpeg(canvas,q){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/jpeg',q));
}
// WebKit may attach its own EXIF header even to a new canvas. Only parse the
// encoder's JPEG, never the source file. Preserve color profiles and scan data.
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
  if(![0xe1,0xed,0xfe].includes(marker))parts.push(b.subarray(start,i));
 }
 throw Error();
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
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return {blob,url:URL.createObjectURL(blob),hash:String(new Uint8Array(hash))};
   }
  }
  throw Error();
 }catch{throw Error('读不到这张照片，请换一张清晰的 JPG。')}
 finally{clearTimeout(period);URL.revokeObjectURL(url);im.removeAttribute('src');canvas.width=canvas.height=1}
}

// The public build reuses beta's encrypted inbox. No private profiles, keys or Mac-only routes.
const {vault,relay}=window;
const local=relay?.endpoint?.startsWith('http://127.0.0.1:');
const guide={face:{example:0},body:{example:0}};
let mode='face',stage='boot',pick=null,revision=0,busy=false;
let ticket=null,pending=null,front=null,ideal=null,report=null,expires=0,bodyPreview=null;
let alarm,toast,previous='capture',serial=0,queuedUntil=0,view='ideal',problem=null;
const param=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
const id=param.get('pilot'),until=Number(param.get('until'))*1000;
const validLink=vault?.batch&&/^[a-f0-9]{16}$/.test(id)&&Number.isSafeInteger(until)&&until>0;
const entry='aydew-pilot-entry-'+id;
const clean=location.pathname+'?v=32&pilot='+id+'&batch=1&until='+until/1000;
const proof=o=>/^[a-f0-9]{64}$/.test(o?.invite)&&/^[a-f0-9]{64}$/.test(o?.permit);
let pass={invite:hash.get('join'),permit:hash.get('ticket')};
if(location.hash)history.replaceState(null,'',validLink?clean:location.pathname);
if(validLink)try{
 if(proof(pass))sessionStorage.setItem(entry,JSON.stringify(pass));
 else if(!hash.toString())pass=JSON.parse(sessionStorage.getItem(entry)||'{}');
}catch{}
function notice(text){
 clearTimeout(toast);$('notice').textContent=text;$('notice').hidden=false;
 toast=setTimeout(()=>$('notice').hidden=true,4100);
}
function resetOverlay(){
 revision++;pick=null;$('notice').hidden=true;if(sheet.open)sheet.close();
 $('sheetBody').replaceChildren();
}
function dialog(title,message,actions=''){
 resetOverlay();
 $('sheetBody').innerHTML='<h2 id="sheetTitle" tabindex="-1" autofocus></h2><p class="sheetText"></p>'+actions+b('dismiss','关闭','dim');
 $('sheetTitle').textContent=title;
 const copy=$('sheetBody').querySelector('p');copy.textContent=message;copy.hidden=!message;
 sheet.showModal();$('sheetTitle').focus({preventScroll:true});
}
function privacy(){
 dialog('照片与隐私',local?'仅使用测试素材，不发送给 OpenAI。':
 '只选成年后的本人正脸。拍照确认或选好即授权提交。正脸经 Supabase 加密中转，由 AYDEW 在 Mac 解密后发给 OpenAI 生成一张理想照，并对两张照片评分。运营者可接触照片，OpenAI 可能按安全政策保留数据。\n\n本机加密暂存原照。处理完成后清除中转输入，结果保留 24 小时。请在原浏览器查看，可从「更多」删除本次任务。身材照只在当前页预览。');
}
function menu(){
 const pair=!!report;
 const links=(pair?b('save','保存理想照'):'')+(ticket&&!busy?b('delete','删除本次任务'):'')+
  (stage!=='plan'?b('plan','七日计划'):'')+b('info','照片与隐私')+(!ticket&&!busy?b('replay','重播开场'):'');
 dialog('AYDEW · 内测 1.0',pair?'请在 '+new Date(expires).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+' 前保存理想照。':'',links);
}
function free(url){if(url)URL.revokeObjectURL(url)}
function discard(){
 free(front);free(ideal);front=ideal=report=null;expires=0;
}
function releaseBody(){free(bodyPreview);bodyPreview=null}
function render(){
 for(const dispose of photoCleanup.splice(0))dispose();
 shell.dataset.mode=mode;shell.dataset.stage=stage;
 $('arrival').hidden=stage!=='arrival'&&!$('arrival').classList.contains('ay-crossing');
 const cover=stage==='intro'||stage==='arrival';
 $('header').hidden=ui.hidden=cover;
 $('tabs').hidden=stage!=='capture';
 for(const k of ['face','body'])$(k).setAttribute('aria-pressed',String(mode===k));
 if(stage==='intro'){ui.replaceChildren();intro();return}
 if(!$('film').classList.contains('out')){$('film').hidden=true;movie.pause()}
 if(stage==='arrival'){endCrossing();ui.replaceChildren();return}
 if(stage==='capture')return capture();
 if(stage==='body'){
  ui.innerHTML='<div class="surface review"><div class="frame"><img alt="本次身材预览"></div><p class="note">仅本机查看 · 本轮只分析正脸</p><div class="bar choose">'+b('again','重选','pill')+b('face','返回颜值','pill')+'</div></div>';
  ui.querySelector('img').src=bodyPreview;return;
 }
 if(stage==='pair')return drawPair();
 if(stage==='plan')return drawPlan();
 if(stage==='issue'){
  ui.innerHTML='<div class="surface issue"><h1></h1><p class="note"></p><div class="nexts"></div></div>';
  ui.querySelector('h1').textContent=problem.title;
  ui.querySelector('p').textContent=problem.copy;
  ui.querySelector('.nexts').innerHTML=problem.btn?b('resolve',problem.btn,'pill'):'';
 }
}
function to(next){
 resetOverlay();stage=next;render();
}
function issue(title,copy,btn,action){
 clearTimeout(alarm);problem={title,copy,btn,action};to('issue');
}
function openCapture(){
 if(ticket)return resume();
 if(!validLink||Date.now()>=until)return issue('本轮体验已结束','已生成的影像可在原浏览器中查看。','七日计划',openPlan);
 if(!proof(pass))return issue('请打开原内测链接','完整链接或原二维码都可以。','七日计划',openPlan);
 try{sessionStorage.setItem(entry+'-seen','1')}catch{}
 to('capture');
}
function change(k){
 if(busy||ticket)return;
 releaseBody();mode=k;openCapture();
 ui.querySelector('.capture')?.classList.add('ay-shift');
}
function back(){
 if(sheet.open)return sheet.close();
 if(stage==='plan'){
  if(ticket&&(!report||Date.now()>=expires)){meter(7,'正在确认进度');return resume()}
  if(previous==='capture')return openCapture();
  return to(previous);
 }
 if(busy||stage==='waiting')return menu();
 if(stage==='body'){releaseBody();return openCapture()}
 if(stage==='pair'){
  if(view==='current'){view='ideal';return drawPair()}
  return menu();
 }
 if(ticket)return menu();
 if(stage==='issue')return location.reload();
 to('arrival');
}
$('back').onclick=back;
$('more').onclick=menu;
for(const k of ['face','body'])$(k).onclick=()=>{if(stage==='capture'&&mode!==k)change(k)};
function meter(n,title){
 if(stage!=='waiting'){
  resetOverlay();stage='waiting';render();
  ui.innerHTML='<div class="surface waiting"><div class="meter"><div class="figure"><span id="progressValue"></span><small>%</small></div><div id="progressBar" role="progressbar" aria-label="照片进度" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="note" role="status"></p></div></div>';
 }
 $('progressValue').textContent=n;
 $('progressBar').setAttribute('aria-valuenow',n);
 $('progressBar').firstElementChild.style.transform='scaleX('+n/100+')';
 ui.querySelector('.note').textContent=title;
}
function choose(which){
 if(busy||ticket||stage!=='capture'||!validLink)return;
 if(Date.now()>=until)return openCapture();
 const input=$(which);
 pick={input,mode,revision};input.value='';input.click();
}
for(const input of [$('camera'),$('library')]){
 input.oncancel=()=>{if(pick?.input===input)pick=null};
 input.onchange=async()=>{
  const stamp=pick,file=input.files?.[0];input.value='';pick=null;
  const current=()=>stamp?.input===input&&stamp.mode===mode&&stamp.revision===revision&&stage==='capture'&&!ticket;
  if(!file||busy||!current())return;
  busy=true;
  let image;
  try{
   image=await prepare(file);
   if(!current()){free(image.url);return}
   if(mode==='body'){
    releaseBody();bodyPreview=image.url;to('body');return;
   }
   free(image.url);
   if(!proof(pass)||Date.now()>=until)return openCapture();
   meter(2,'正在加密照片');
   const job=await vault.prepare([image.blob],pass.invite,null,{ticket:pass.permit,consent:'aydew-openai-portrait-1'});
   ticket=job.task;pending=job.data;
  }catch(e){
   if(!image){notice(e.message||'这张照片暂时无法打开，请重新选择。');return}
   const existing=await vault.ticket().catch(()=>null);
   if(existing){ticket=existing;return schedule(10)}
   issue('未能保存回执','没有上传照片。请检查浏览器可用空间。','返回拍照',openCapture);return;
  }finally{busy=false}
  if(pending)await send();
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
 const t=ticket;busy=true;clearTimeout(alarm);++serial;meter(5,'正在发送照片');
 let error;
 try{await vault.submit(pending,t)}catch(e){error=e.message}
 try{
  if(t!==ticket)return;
  if(['denied','invalid','quota','busy'].includes(error)){
   await vault.drop(t);ticket=pending=null;
   if(error==='busy')issue('暂时无法接单','照片没有进入队列，请稍后再试。','返回拍照',openCapture);
   else issue(error==='quota'?'本轮体验已结束':'未能提交照片','照片没有进入队列。请使用最新的完整链接。','七日计划',openPlan);
   return;
  }
  if(!error)await confirm(t);
 }catch{/* Reconcile this exact job with the relay. */}
 finally{busy=false}
 await resume();
}
const fmt=v=>v.toFixed(1);
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
async function loadPhoto(blob){
 if(!blob)return null;
 const url=URL.createObjectURL(blob),img=new Image();img.src=url;
 try{await img.decode();if(!img.naturalWidth)throw Error();return url}
 catch{free(url);throw Error('invalid')}
}
async function receive(t,state,s){
 const valid=()=>s===serial&&ticket===t&&!document.hidden&&Date.parse(state.expires)>Date.now();
 if(state.items!==2||!t.confirmed)throw Error('invalid');
 if(report){expires=Date.parse(state.expires);if(!Number.isFinite(expires)||expires<=Date.now())throw Error('expired');ui.hidden=false;schedule(60000);return}
 meter(90,'正在接收你的理想照');
 const [raw,photo,score]=await Promise.all([vault.front(t),vault.photo(t,0),vault.report(t,1)]);
 if(!valid())return;
 if(score.rubric!=='portrait36'||!Number.isFinite(score.current)||!Number.isFinite(score.ideal))throw Error('invalid');
 let a=null,z=null;
 try{
  meter(96,'正在打开你的影像');
  a=await loadPhoto(raw);z=await loadPhoto(photo);
  const owns=async()=>valid()&&(await vault.ticket())?.job===t.job&&valid();
  if(!await owns())return;
  meter(100,'理想照已送达');await delay(reduced.matches?50:540);
  if(!await owns())return;
  expires=Date.parse(state.expires);front=a;ideal=z;report=score;a=z=null;view='ideal';
  to('pair');schedule(60000);
  vault.viewed(t).catch(()=>{});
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
   discard();releaseBody();pending=null;ticket=t;
   if(!t){mode='face';return openCapture()}
  }
  if(!t)return;
  mode='face';
  if(stage==='plan'){ui.hidden=false;return}
  if(report&&expires<=Date.now()){discard();meter(7,'正在确认进度')}
  if(!report&&stage!=='waiting')meter(7,'正在确认进度');
  const result=await vault.status(t);
  if(s!==serial||document.hidden)return;
  await confirm(t);
  if(s!==serial)return;
  if(result.status==='done'){await receive(t,result,s);return}
  if(result.status==='failed'){
   await vault.clearFront(t).catch(()=>{});
   if(s===serial)issue('本次未完成','没有收到完整的理想照和评分。不会自动重试。','重新拍照',
    ()=>dialog('重新拍照？','移除这次未完成的任务，回到拍摄页。',b('erase','返回拍摄页')));
   return;
  }
  if(result.status==='queued'){meter(10,'已收到照片，等待处理');schedule(3000);return}
  if(result.status!=='running'||!Number.isInteger(result.count)||result.count<0||result.count>6)throw Error('invalid');
  const n=result.count;
  meter(15+10*n,n>=6?'正在传回结果':n>=4?'正在对照两张照片':n>=2?'正在生成理想照':'正在读取正脸照');
  schedule(2600);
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
   await vault.drop(t);discard();ticket=pending=null;
   return issue('任务已结束','影像已过期、已删除或未能提交。','返回拍照',openCapture);
  }
  if(report&&Date.now()<expires){ui.hidden=false;schedule(15000);return}
  discard();
  issue('连接暂时中断','已保留本机回执，联网后可以继续查看。','重新检查',resume);
  schedule(9500);
 }
}
function drawPair(){
 if(!report)return;
 if(expires<=Date.now())return resume();
 if(!front)view='ideal';
 const goal=view==='ideal',tag=goal?'理想的你':'现在的你';
 const copy=goal?'AI 造型预览':'本人实拍';
 ui.innerHTML='<div class="scroll result"><div class="hero">'+
 b('enlarge','<img alt="'+tag+'">','portrait')+
 '<div><div class="tag">'+copy+'</div><h1>'+tag+'</h1>'+
 b('score',fmt(report[view])+'<small> / 10</small>','total')+'</div></div>'+
 '<div class="lines"></div><p class="note">AI 影像参考分 · 轻点分项查看建议</p>'+
 '<div class="nexts">'+b('plan','开启七日计划'+svg('arrow'),'pill')+
 (front?b('compare',goal?'对照原照':'查看理想照','minor'):b('save','保存理想照','minor'))+'</div></div>';
 ui.querySelector('.portrait img').src=goal?ideal:front;
 ui.querySelector('.portrait').setAttribute('aria-label','放大'+tag);
 ui.querySelector('.total').setAttribute('aria-label','查看评分依据，'+fmt(report[view])+' 分');
 const lines=ui.querySelector('.lines');
 for(const [i,row] of report.rows.entries()){
  const line=document.createElement('button');line.className='line';line.dataset.do='row'+i;
  const name=document.createElement('span'),value=document.createElement('em');
  name.textContent=row.name;value.textContent=fmt(row[view]);
  line.append(name,value);lines.append(line);
 }
}
function sameGoal(){
 const old=window.AydewGoal?.read();
 return report&&old?.rubric==='portrait36'&&old.start===report.current&&old.target===report.ideal;
}
function openPlan(confirmed=false){
 if(busy||stage==='plan')return;
 if(report&&!sameGoal()&&window.AydewGoal){
  if(!confirmed&&AydewGoal.read())return dialog('更新计划目标？','使用本次两张照片的参考分，原有打卡记录保留。',b('switchGoal','更新目标')+b('keepGoal','保留原目标'));
  if(!AydewGoal.set(report.current,report.ideal,'portrait36'))return notice('无法保存目标，请检查本机存储。');
 }
 planScreen();
}
function planScreen(){
 previous=stage;++serial;clearTimeout(alarm);to('plan');
}
function drawPlan(){
 const frame=document.createElement('iframe');frame.id='planner';frame.title='七日计划';frame.referrerPolicy='no-referrer';
 frame.onload=()=>{
  const doc=frame.contentDocument;
  if(!doc||!doc.querySelector('meta[name="aydew-daily-release"]'))return;
  const style=doc.createElement('style');style.textContent='.ay-seat{position:relative}.nav .brand,.links{display:none!important}';
  doc.head.append(style);
  if(doc.querySelector('script[src*="assets/dew.js"]'))return;
  const skin=doc.createElement('link');skin.rel='stylesheet';skin.href=new URL('v1/day.css?v=32',location.href);
  const script=doc.createElement('script');script.src=new URL('v1/glass.js?v=32',location.href);
  doc.head.append(skin,script);
 };
 frame.src='../daily/?v=28';ui.replaceChildren(frame);
}
async function erase(){
 const t=ticket;if(!t||busy)return;
 busy=true;clearTimeout(alarm);++serial;
 try{
  await vault.forget(t);
  if(sameGoal())window.AydewGoal.clear();
  discard();ticket=pending=null;mode='face';openCapture();notice('本次影像已删除');
 }catch{notice('未确认删除，请联网重试。');schedule(7000)}
 finally{busy=false}
}
function act(action){
 if(!action||skipClick)return;
 if(sheet.open)sheet.close();
 if(action==='camera'||action==='library')return choose(action);
 if(action==='again'||action==='face')return change(action==='face'?'face':mode);
 if(action==='replay'&&!ticket){releaseBody();mode='face';return to('intro')}
 if(action==='info')return privacy();
 if(action==='resolve')return problem?.action();
 if(action==='plan')return openPlan();
 if(action==='switchGoal')return openPlan(true);
 if(action==='keepGoal')return planScreen();
 if(action==='delete'&&ticket)return dialog('删除本次任务？','清除中转记录和本机暂存照片，同时移除本次计划目标。已保存到相册的图片和打卡记录保留。',b('erase','确认删除'));
 if(action==='erase')return erase();
 if(!report)return;
 if(action==='compare') {view=view==='ideal'?'current':'ideal';return drawPair()}
 if(action==='enlarge'){
  dialog(view==='ideal'?'理想的你':'现在的你','','<img class="largePhoto" alt="放大影像">'+(view==='ideal'?b('save','保存理想照'):''));
  sheet.querySelector('.largePhoto').src=view==='ideal'?ideal:front;return;
 }
 if(action==='save'){
  const a=document.createElement('a');a.href=ideal;a.download='AYDEW.jpg';document.body.appendChild(a);a.click();a.remove();return;
 }
 if(action==='score')return dialog('评分依据',report.method+'\n\n实拍 '+fmt(report.current)+'　→　理想 '+fmt(report.ideal));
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
  view=dx>0?'current':'ideal';drawPair();
 }
 touch=null;
},{passive:true});
function hidePrivate(){
 ++serial;clearTimeout(alarm);
 if(report){ui.hidden=true;resetOverlay()}
}
function wake(){
 if(!validLink||document.hidden||busy)return;
 if(stage==='plan')ui.hidden=false;
 if(stage==='waiting'||stage==='pair'||ticket||stage==='capture')resume();
}
document.addEventListener('visibilitychange',()=>document.hidden?hidePrivate():wake());
window.addEventListener('pagehide',()=>{
 hidePrivate();pick=null;revision++;
 if(bodyPreview){releaseBody();if(stage==='body')change('body')}
});
window.addEventListener('pageshow',e=>{if(e.persisted)wake()});
window.addEventListener('online',wake);
window.addEventListener('storage',e=>{
 if(!e.key||e.key==='aydew-receipt-change'||e.key==='aydew-pilot-v1-'+id){
  if(report){ui.hidden=true;resetOverlay()}
  if(!document.hidden&&!busy)resume();
 }
});
(async()=>{
 if(!validLink)return issue('请使用完整内测链接','从朋友发来的链接或二维码打开。','七日计划',openPlan);
 try{
  ticket=await vault.open();
  if(ticket)return resume();
  if(!proof(pass)||Date.now()>=until)return openCapture();
  let warm=false;
  try{warm=sessionStorage.getItem(entry+'-seen')==='1'}catch{}
  if(warm||reduced.matches){still.src='../assets/alpine.webp?v=4';return openCapture()}
  to('intro');
 }catch{issue('需要本机存储','请用普通浏览窗口打开原内测链接。','重试',()=>location.reload())}
})();

})();
