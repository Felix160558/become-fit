(() => {
'use strict';
const $=id=>document.getElementById(id);
const {vault,relay}=window;
const args=new URLSearchParams(location.hash.slice(1));
const {pilot,pilotId}=vault;
const wantsNew=!pilot&&args.has('replace');
const entryKey=pilot?'aydew-pilot-entry-'+pilotId:'aydew-entry';
let permit=args.get('ticket')||'';
const expiresAt=new URLSearchParams(location.search).get('until')||'';
const pilotPath=pilot&&/^[a-f0-9]{16}$/.test(pilotId)?'&pilot='+pilotId+
 (vault.batch?'&batch=1':'')+(/^[0-9]{10}$/.test(expiresAt)?'&until='+expiresAt:''):'';
const pilotClosed=()=>pilot&&!!expiresAt&&(!/^[0-9]{10}$/.test(expiresAt)||Date.now()>=Number(expiresAt)*1000);
const fromLink=/^[a-f0-9]{64}$/.test(args.get('join')||'');
let remembered=false,ideal=null,evaluation=null;
let invite=args.get('join')||'';
if(location.hash)history.replaceState(null,'',location.pathname+(pilot?'?v=31':'?v=28')+pilotPath);
if(!/^[a-f0-9]{64}$/.test(invite))invite='';
try{
 if(pilot){
  if(args.has('ticket')){
   if(invite&&pilotPath&&/^[a-f0-9]{64}$/.test(permit))
    sessionStorage.setItem(entryKey,JSON.stringify({invite,permit}));
  }else{
   const cached=JSON.parse(sessionStorage.getItem(entryKey)||'{}');
   invite=cached.invite||'';permit=cached.permit||'';
  }
 }else if(invite){sessionStorage.setItem(entryKey,invite);remembered=sessionStorage.getItem(entryKey)===invite}
 else invite=sessionStorage.getItem(entryKey)||'';
}catch{}
const shots=['正脸近照','正面全身','侧身全身'],tips=['单人正对镜头，露出五官和头发','从头顶拍到鞋底','侧身站直，双臂自然下垂'];
if(pilot){shots.length=tips.length=1;$('shots').multiple=false}
const photos=shots.map(()=>null),results=[null,null];
const sheet=$('sheet');
let sizing;
let task=null,replacing=null,pending=null,deadline=0,mode='',busy=false,index=0,target=0,timer,toast,seq=0;
const text=(id,v)=>{$(id).textContent=v};
const button=(id,title,action)=>{
 const b=$(id);b.hidden=!title;b.textContent=title;b.onclick=action||null;b.disabled=!action;
};
function say(s){
 text('notice',s);$('notice').hidden=false;clearTimeout(toast);
 toast=setTimeout(()=>$('notice').hidden=true,4700);
}
function ask(title,copy,label,go,back='取消'){
 $('pairTools').hidden=true;
 $('inviteInput').hidden=true;$('inviteInput').value='';
 text('sheetTitle',title);text('sheetInfo',copy);
 button('confirm',label,()=>{sheet.close();go?.()});
 button('cancel',back,()=>sheet.close());
 if(!sheet.open)sheet.showModal();
}
function setMode(next){
 mode=next;
 const studio=next==='review';
 const reveal=next==='pair',waiting=next==='processing';
 $('processing').hidden=!waiting;
 document.querySelector('.nav .mark').setAttribute('aria-label',waiting?'AYDEW，查看任务选项':'返回 AYDEW 首页');
 $('login').hidden=next!=='home';$('studio').hidden=!studio;
 $('wish').hidden=!reveal;$('wish').replaceChildren();
 document.body.dataset.view=studio?'studio':(reveal||waiting)?next:'login';
 window.scrollTo(0,0);
 $('notice').hidden=true;
}
// These are milestones. No timer or elapsed time estimates completion.
function meter(value,label){
 if(mode!=='processing')setMode('processing');
 const bar=$('progressBar');
 text('progressValue',String(value));
 bar.style.setProperty('--progress',String(value/100));
 bar.setAttribute('aria-valuenow',String(value));
 if($('progressLabel').textContent!==label)text('progressLabel',label);
}
function checking(){
 // No old percentage, photo or receipt may bleed into the next task.
 if(mode==='pair')clear(results);
 if(mode==='processing'||mode==='pair')home('正在打开','正在确认这组照片。');
}
function home(title,sub,cta,go,total=''){
 setMode('home');
 $('planLink').hidden=!window.AydewGoal?.read();
 text('headline',title);text('hint',sub);button('mainAction',cta,go);
 $('progress').hidden=!total;text('progress',total);
 button('info',task?.previous?'':task?'管理照片':'照片说明',privacy);
}
const publicHome=()=>location.replace('../?v=28#start');
function start(){
 if(pilotClosed())return home('本轮体验已结束','已生成的影像可从原浏览器查看。','返回首页',publicHome);
 if(pilot&&(!pilotPath||!/^[a-f0-9]{64}$/.test(permit)||
            !/^[a-f0-9]{64}$/.test(invite)))
  return home('本次体验已结束','请使用有效的单次内测邀请。','返回首页',publicHome);
 index=0;render();
}
function retake(){
 if(pilot||busy||!task?.confirmed||task.previous)return;
 clearTimeout(timer);++seq;
 replacing=task;task=pending=null;
 clear(results);clear(photos);
 start();
}
function invitation(){
 const input=$('inviteInput');
 ask('内测邀请','已选照片还在手机上。请粘贴朋友发来的邀请链接。','使用邀请',null);
 input.hidden=false;input.focus();
 $('confirm').onclick=()=>{
  const code=input.value.trim().match(/^(?:https:\/\/felix160558\.github\.io\/become-fit\/beta\/(?:\?v=(?:21|22|23|25|26|27|28))?#join=)?([a-f0-9]{64})$/i);
  if(!code){text('sheetInfo','请粘贴完整的内测链接，再试一次。');return}
  invite=code[1].toLowerCase();input.value='';sheet.close();
  try{sessionStorage.setItem('aydew-entry',invite)}catch{}
  render();
 };
}
sheet.addEventListener('close',()=>{$('inviteInput').value=''});
function clear(list){
 if(list===results){
  sizing?.disconnect();sizing=null;
  if(sheet.open)sheet.close();
  $('confirm').onclick=$('cancel').onclick=null;
  ideal=evaluation=null;$('wish').replaceChildren();
  for(const id of ['action','other','replace'])$(id).onclick=null;
 }
 list.forEach((p,i)=>{if(p?.url)URL.revokeObjectURL(p.url);list[i]=null});
 $('subject').replaceChildren();$('navigator').replaceChildren();
}
function relTime(iso){
 const d=new Date(iso),pad=n=>String(n).padStart(2,'0');
 return (d.getMonth()+1)+' 月 '+d.getDate()+' 日 '+pad(d.getHours())+':'+pad(d.getMinutes());
}
const localTest=relay.endpoint.startsWith('http://127.0.0.1:');
const privacyText=()=> pilot?
 (localTest?'本机离线接口测试。只使用测试素材，不发送给 OpenAI。':
 '请只选成年后的本人正脸照。照片经 Supabase 加密中转，AYDEW 在 Mac 上解密后交给 OpenAI 生成一张理想照，并给两张图评分。运营者可接触照片。OpenAI 可能按安全政策保留数据。')+
 '\n\n拍照确认或选好后即提交。手机加密暂存原照，中转结果保留 24 小时。请用同一浏览器查看。评分仅供参考。':
 (localTest?
 '照片只在本机浏览器和本地模型之间传递。请保留终端窗口，在同一浏览器查看，关闭服务前保存结果。':
 '只提交本人的成年照片。手机加密后经 Supabase（'+relay.region+'）中转，AYDEW 运营者的 Mac 会解密并处理，运营者可以接触照片。\n\n请在同一个浏览器或主屏幕 App 查看，清除网站数据会丢失取图凭证。任务超过 24 小时未完成会到期，完成后清除输入和草稿，结果保留 24 小时。')+'\n\n为方便对照，本机加密暂存第一张正脸照。删除任务时清除，过期后再次打开时清除。点影像左上角的 AYDEW 可保存或删除。AI 生成造型，并对两张正面照作六项参考评价。开启计划后分数和进度保存在本机。';
function privacy(){
 if(busy)return;
 if(task?.previous)return say('正在确认替换结果，请联网后重试。');
 if(!task)ask('照片如何处理',privacyText(),'知道了',null,'');
 else ask('这组照片',privacyText(),'返回',null,'删除本次任务');
 if(task)$('cancel').onclick=()=>ask('删除本次任务？','未完成的处理将停止，这台设备将无法再取回本次结果。同步移除这组照片对应的计划分数。已保存的照片和打卡记录会保留。','确认删除',erase);
}
$('options').onclick=privacy;
document.querySelector('.nav .mark').addEventListener('click',e=>{
 if(mode!=='processing')return;
 e.preventDefault();
 if(busy||!task?.confirmed||task.previous)return say('正在提交，请稍候。');
 ask('我的影像','可以稍后从同一个入口查看。','返回首页',publicHome,'管理照片');
 $('cancel').onclick=privacy;
 $('pairTools').hidden=false;
 $('retake').hidden=$('returnHome').hidden=true;
 $('closeTools').onclick=()=>sheet.close();
});
async function erase(){
 if(!task||busy)return;
 clearTimeout(timer);++seq;busy=true;
 home('正在删除','请稍候。');
 try{
  await vault.forget(task);
  if(sameGoal())window.AydewGoal.clear();
  task=pending=null;clear(results);clear(photos);
  if(pilot){permit=invite='';try{sessionStorage.removeItem(entryKey)}catch{}}
  start();say('已删除本次任务。');
 }catch{home('暂未确认删除','请联网后重试。','重新删除',erase)}
 finally{busy=false}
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
async function select(e){
 const files=[...e.target.files];e.target.value='';
 if(task||busy||!files.length)return;
 const open=photos.map((p,i)=>p?null:i).filter(n=>n!==null);
 const slots=e.target===$('shots')?open:[target];
 if(files.length>slots.length)return say(pilot?'只需一张正脸照。':'最多再选 '+slots.length+' 张，请按正脸、全身、侧身的顺序选择。');
 const prepared=[];
 busy=true;
 button('action','正在读取照片');
 let error='';
 try{
  for(const file of files)prepared.push(await prepare(file));
  const filled=slots.slice(0,files.length);
  const all=prepared.concat(photos.filter((p,i)=>p&&!filled.includes(i)));
  if(new Set(all.map(p=>p.hash)).size!==all.length)throw Error('有两张照片相同，请换一个角度。');
  prepared.forEach((p,i)=>{
   const n=slots[i];
   if(photos[n])URL.revokeObjectURL(photos[n].url);
   index=n;photos[n]=p;
  });
  const next=photos.findIndex(p=>!p);
  if(next>=0)index=next;
  else if(prepared.length>1)index=0;
 }catch(e){
  for(const p of prepared)URL.revokeObjectURL(p.url);
  error=e.message;
 }finally{busy=false}
 if(pilot&&!error&&photos[0]){render();return upload()}
 render();if(error)say(error);if(replacing)resume();
}
$('camera').onchange=$('shots').onchange=$('one').onchange=select;
function choose(i,camera=false){
 if(busy||task)return;
 target=i;
 $('camera').setAttribute('capture',i===0?'user':'environment');
 $(camera?'camera':'one').click();
}
function save(p,n){
 const link=document.createElement('a');link.href=p.url;link.download='AYDEW-'+n+'.jpg';
 document.body.appendChild(link);link.click();link.remove();
}
function picture(p,alt){
 const img=new Image();img.src=p.url;img.alt=alt;img.draggable=false;return img;
}
function render(){
 const list=photos,names=shots;
 if(mode!=='review')setMode('review');
 const p=list[index],area=$('subject'),nav=$('navigator');
 if(pilot){
  for(const key of ['count','left','right','navigator','photoTitle'])$(key).hidden=true;
  $('options').textContent='•••';
  $('options').setAttribute('aria-label','照片说明');
 }else text('count','0'+(index+1)+'   /   0'+list.length);
 text('photoTitle',names[index]);
 text('photoHint',pilot?(localTest?'仅限测试图 · 选好即模拟生成，不外传。':
  '仅限成年本人。拍照或选图即同意由 AYDEW 解密并交给 OpenAI 评分、生成理想照。'):tips[index]);
 if(pilot){
  $('action').setAttribute('aria-describedby','photoHint');
  $('other').setAttribute('aria-describedby','photoHint');
 }
 $('left').disabled=index===0;$('right').disabled=index===list.length-1;
 area.replaceChildren();area.className='';
 area.onclick=()=>choose(index,!p);
 if(p){area.appendChild(picture(p,names[index]));text('label','')}
 else{
  area.className='guide '+['front','','side-view'][index];
  text('label','拍摄示例');
 }
 button('replace',p?'更换':'',()=>choose(index));
 nav.replaceChildren();
 if(!pilot)names.forEach((name,n)=>{
  const b=document.createElement('button');
  b.setAttribute('aria-current',String(n===index));b.setAttribute('aria-label',name);
  b.textContent=['正脸','全身','侧身'][n]+(list[n]?' ✓':'');
  b.onclick=()=>move(n);nav.appendChild(b);
 });
  const missing=photos.findIndex(p=>!p);
  if(missing!==-1){
   const next=p?missing:index;
   button('action',pilot?'拍照':'拍摄'+shots[next],()=>choose(next,true));
   button('other',pilot?'相册':'从相册选择',()=>{
    if(busy)return;
    if(index===missing||p)$('shots').click();else choose(index);
   });
  }else{
   if(pilot){
    // Only shown after a pre-submission error. Never replay on network recovery.
    button('action','重新提交',upload);
   }else if(replacing){
    button('action','重新上传照片',()=>ask('替换原来的影像？',
     '提交成功后只保留新影像，原影像将删除，旧任务会停止。打卡记录保留，本次占用一个内测名额。\n\n'+
     (localTest?privacyText():'只提交本人的成年照片。照片加密后经 Supabase（'+relay.region+'）中转，运营者可在 Mac 上解密处理，生成造型和六项参考报告。\n\n请用同一入口取回。未完成的任务和生成后的结果各保留 24 小时。本机加密暂存正脸照，删除任务或过期后再次打开时清除。'),
     '我已成年，同意并替换',upload,'暂不替换'));
   }else button('action',invite?'生成我的造型':'使用内测邀请',invite?()=>ask('生成我的造型',privacyText(),'我已成年，同意并提交',upload,'暂不提交'):invitation);
   button('other','重新拍摄',()=>choose(index,true));
  }
  if(!replacing&&!invite&&missing!==-1)text('photoHint',tips[index]+' · 生成需邀请');
}
const motifs=[
 '<path d="M4 17c-1-5 1-12 9-13 4-.6 6 1 7 2-4 0-6 1-8 4-2 3-3 5-8 7Zm0 0c1-4 4-8 9-10M8 20c5-1 7-5 8-8 1-2 2-3 4-4"/>',
 '<path d="M8 4 4 6l-2 5 4 1 1-2v10h10V10l1 2 4-1-2-5-4-2a4 4 0 0 1-8 0ZM9 4h6"/>',
 '<circle cx="12" cy="8" r="5.6"/><circle cx="8.4" cy="14.5" r="5.6"/><circle cx="15.6" cy="14.5" r="5.6"/>',
 '<circle cx="12" cy="5.7" r="3.1"/><path d="M10 10c-.1 1-.6 2-1.8 2.6L4 14.4c-1.3.5-1.8 1.3-2 2.5L1.7 19M14 10c.1 1 .6 2 1.8 2.6l4.2 1.8c1.3.5 1.8 1.3 2 2.5l.3 2.1M12 14v7"/>',
 '<path d="M10 4c0 5-2 8-8 9 6 .5 8 4 8 9 .5-5 2.5-8.5 8-9-5.5-1-7.5-4-8-9ZM18 1.5c-.2 2.4-1.5 4-3.5 4.2 2 .4 3.3 1.8 3.5 4.3.3-2.5 1.6-3.9 4-4.3-2.4-.2-3.7-1.8-4-4.2Z"/>'
];

const portraitSigns=[
 '<circle cx="12" cy="12" r="9"/><path d="M8 10h1m6 0h1m-7 5q3 2 6 0"/>',
 '<path d="M4 5v5c0 6 6 11 8 11s8-5 8-11V5M8 4q4-2 8 0"/>',
 '<path d="M2 12Q12 0 22 12 12 24 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 '<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM8 14q0 3 3 4"/>',
 '<path d="M4 20C0 10 5 3 12 3s12 7 8 17M4 13q7-2 9-8 1 5 7 7M6 16q4-1 6-5"/>',
 motifs[4]
];
const scored=()=>Number.isFinite(evaluation?.current)&&Number.isFinite(evaluation?.ideal);
function sameGoal(){
 const g=window.AydewGoal?.read();
 return !!g&&scored()&&g.start===evaluation.current&&g.target===evaluation.ideal&&g.rubric===evaluation.rubric;
}
function plan(){
 const apply=()=>{
  if(scored()&&!sameGoal()&&!window.AydewGoal?.set(evaluation.current,evaluation.ideal,...(evaluation.rubric==='portrait36'?['portrait36']:[]))){
   say('未能保存目标，请检查本机存储设置。');return;
  }
  location.assign('../daily/?v=28');
 };
 if(scored()&&window.AydewGoal?.read()&&!sameGoal())
  ask('更新计划目标？','按本次实拍和方案重新计算七日进度，以前的打卡记录会保留。','更新目标',apply);
 else apply();
}
function pairMenu(){
 $('retake').hidden=pilot;$('returnHome').hidden=false;
 ask('我的影像',localTest?'关闭服务前请保存理想照。':'请在 '+relTime(deadline)+' 前保存理想照。\n删除任务会同时移除本机暂存的正脸照。','保存理想照',()=>save(ideal,'portrait'),'管理照片');
 $('cancel').onclick=privacy;
 $('pairTools').hidden=false;
 $('closeTools').onclick=()=>sheet.close();
 $('retake').onclick=retake;
 $('returnHome').onclick=publicHome;
}
const fmt=v=>Number.isFinite(v)?v.toFixed(1):'—';
function explain(title,copy){
 ask(title,copy,'知道了',null,'');
}
function showPair(){
 setMode('pair');
 const page=document.importNode($('frame').content.firstElementChild,true);
 const el=s=>page.querySelector(s),hero=el('.portrait'),report=evaluation;
 const portrait=report.rubric==='portrait36',label=portrait?'影像参考分':'造型参考分';
 if(portrait){
  page.classList.add('portrait36');
  el('.by').firstChild.textContent=label;
 }
 const current=results[0],align=[];
 let goal=false,touch=null,swiped=0;
 // Use the eye midpoint and separation to keep framing stable, without reshaping the image.
 function place(selector,data,frame){
  const box=el(selector);
  if(!data){box.hidden=true;return}
  const placeholder=box.querySelector('img'),img=data.img;
  img.alt=placeholder.alt;
  const layout=()=>{
   const W=box.clientWidth,H=box.clientHeight;
   if(!W||!H||!img.naturalWidth||!frame?.w)return;
   const width=Math.max(W*.56,Math.min(W*3,Math.min(H*.13,W*.148)/frame.w));
   const height=width*img.naturalHeight/img.naturalWidth;
   img.style.width=width+'px';
   img.style.left=W*.5-frame.x*width+'px';
   img.style.top=H*.39-frame.y*height+'px';
   img.classList.add('framed');
  };
  align.push(layout);
  const paintPhoto=()=>{
   // Extend only the background colours, so a loose crop can't repeat the face behind itself.
   try{
    const sample=document.createElement('canvas');
    sample.width=12;sample.height=10;
    const ctx=sample.getContext('2d');
    ctx.drawImage(img,0,0,12,10);
    const rgb=ctx.getImageData(0,0,12,10).data;
    if(rgb[3]===0)throw Error('Empty sample');
    const edge=(x,y)=>'rgb('+[0,1,2].map(k=>Math.round([y,y+1].reduce((v,j)=>v+rgb[4*(j*12+x)+k],0)/2)).join(',')+')';
    box.style.backgroundImage='radial-gradient(ellipse at 5% 66%,'+edge(0,4)+',transparent 65%),radial-gradient(ellipse at 95% 66%,'+edge(11,4)+',transparent 65%),linear-gradient(100deg,'+edge(0,0)+','+edge(11,0)+')';
    sample.width=0;
   }catch{}
   layout();
  };
  // Keep the decoded image in the live document throughout. Moving a decoded
  // image into inert template content can reset its bitmap in WebKit.
  paintPhoto();
  placeholder.replaceWith(img);
 }
 place('.today',current,report.frames?.current);
 place('.next',ideal,report.frames?.ideal);
 const available=report.rows.filter(r=>Number.isFinite(r.current));
 const best=available.slice().sort((a,b)=>b.current-a.current)[0];
 const change=available.filter(r=>Number.isFinite(r.ideal)&&r.ideal>r.current)
  .sort((a,b)=>(b.ideal-b.current)-(a.ideal-a.current))[0];
 const bars=report.rows.map((r,i)=>{
  const b=document.createElement('button');b.className='metric';
  b.innerHTML='<svg class="sign" viewBox="0 0 24 24" aria-hidden="true">'+(portrait?portraitSigns[i]:motifs[i]||motifs[4])+'</svg><span class="name"></span><span class="rule" aria-hidden="true"><i class="fill"></i><i class="was"></i></span><span class="number"></span>';
  b.querySelector('.name').textContent=r.name;
  const was=b.querySelector('.was');
  if(Number.isFinite(r.current)&&Number.isFinite(r.ideal)&&r.ideal>=r.current)
   was.style.width=10*r.current+'%';
  else was.hidden=true;
  b.onclick=()=>explain(r.name,'现在 '+fmt(r.current)+'　→　理想 '+fmt(r.ideal)+'\n\n'+r.tip);
  el('.lines').append(b);return b;
 });
 if(!bars.length)el('.lines').textContent='本次照片不足以评估造型，仍可查看四项日常。';
 el('.total').onclick=()=>explain(label,'实拍 '+fmt(report.current)+'　→　AI 预览 '+fmt(report.ideal)+'\n\n'+report.method+'\n\n打卡只记录进度。重新提交内测照片后，才会生成新报告。');
 el('#pairMenu').onclick=pairMenu;
 function paint(next){
  goal=next;
  const title=goal?'理想中的你':'现在的你',score=fmt(goal?report.ideal:report.current);
  page.classList.toggle('goal',goal);
  el('h1').textContent=title;
  page.setAttribute('aria-label',title);
  el('.caption').textContent=portrait?
   (goal?'AI 预览':'实拍')+' · '+(score==='—'?'本张暂无评分':'点各项看说明'):
   goal?'AI 预览 · '+(change?change.name+'提升最多':'正面造型方案'):
   '实拍 · '+(best?best.name+'最突出':'当前造型');
  el('.big b').textContent=score;
  el('.total').setAttribute('aria-label',label+' '+score+'，查看依据');
  el('.index').setAttribute('aria-label',goal?'切换到现在的你':'切换到理想中的你');
  el('.primary span').textContent=goal?(sameGoal()?'回到今日计划':scored()?'开启七日计划':'查看四项日常'):'遇见更好的自己';
  el('.today').setAttribute('aria-hidden',String(goal));el('.next').setAttribute('aria-hidden',String(!goal));
  page.querySelectorAll('.index span').forEach((n,k)=>n.classList.toggle('selected',k===Number(goal)));
  bars.forEach((n,k)=>{
   const r=report.rows[k],v=goal?r.ideal:r.current,fill=n.querySelector('.fill');
   fill.hidden=!Number.isFinite(v);
   fill.style.width=(Number.isFinite(v)?v*10:0)+'%';
   n.querySelector('.number').textContent=fmt(v);
   n.setAttribute('aria-label',r.name+' '+fmt(v)+(portrait?'，查看说明':'，查看建议'));
  });
 }
 el('.primary').onclick=()=>goal?plan():paint(true);
 el('.index').hidden=!current;
 if(current){
  el('.index').onclick=()=>paint(!goal);
  hero.onclick=e=>{if(!e.target.closest('button')&&performance.now()>swiped)paint(!goal)};
  page.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
  page.addEventListener('touchend',e=>{
   const t=e.changedTouches[0];if(!touch||!t)return;
   const dx=t.clientX-touch.clientX,dy=t.clientY-touch.clientY;touch=null;
   if(Math.abs(dx)>45&&Math.abs(dx)>1.4*Math.abs(dy)){swiped=performance.now()+400;paint(dx<0)}
  },{passive:true});
  page.addEventListener('keydown',e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();paint(e.key==='ArrowRight')}
  });
 }
 paint(!current);
 $('wish').append(page);
 sizing=new ResizeObserver(()=>align.forEach(layout=>layout()));
 sizing.observe(hero);
 if(!current)say('本机没有留存正脸照，仅显示理想造型。');
}

function move(n){
 if(busy||n<0||n>=photos.length)return;
 index=n;render();
}
$('left').onclick=()=>move(index-1);$('right').onclick=()=>move(index+1);
let from;
$('mat').addEventListener('touchstart',e=>{from=e.touches.length===1?e.touches[0].clientX:null},{passive:true});
$('mat').addEventListener('touchend',e=>{
 if(from===null||!e.changedTouches.length)return;
 const d=e.changedTouches[0].clientX-from;
 if(Math.abs(d)>48)move(index-Math.sign(d));from=null;
},{passive:true});
$('back').onclick=()=>{
 if(busy)return;
 if(!photos.some(Boolean))return publicHome();
 if(pilot){clear(photos);start();return}
 ask('返回首页？','将清除这次还没有上传的照片。','返回首页',()=>{clear(photos);publicHome()},'继续拍摄');
};

async function upload(){
 if(busy||task||(!invite&&!replacing)||!photos.every(Boolean))return;
 if(pilotClosed()){clear(photos);return start()}
 if(navigator.onLine===false)return say('当前没有网络。照片仍在本机，请联网后再提交。');
 ++seq;clearTimeout(timer);
 busy=true;
 meter(2,'正在加密照片');
 let error='';
 try{
  const approval=pilot?{ticket:permit,consent:'aydew-openai-portrait-1'}:null;
  const row=await vault.prepare(photos.map(p=>p.blob),invite,replacing,approval);
  task=row.task;pending=row.data;replacing=null;
 }catch{
  try{
   const active=await vault.ticket();
   if(active&&active.job!==replacing?.job){task=active;replacing=null}
  }catch{}
  error=replacing?'未能保存新照片，请检查可用空间。原影像仍可查看。':'当前浏览器无法保存取图凭证，没有上传照片。请用普通浏览窗口打开原邀请链接。';
 }finally{busy=false}
 if(error){
  if(task){clear(photos);return update()}
  render();say(error);return;
 }
 await transmit();
}
async function transmit(){
 if(!pending||busy||!task)return;
 clearTimeout(timer);++seq;
 const t=task;
 busy=true;meter(5,'正在发送照片');
 let outcome='';
 try{await vault.submit(pending,t)}
 catch(error){outcome=error.message}
 finally{busy=false}
 if(task!==t)return;
 if(outcome==='stale')return reloadReceipt();
 if(vault.batch&&outcome==='busy'){
  await vault.drop(t).catch(()=>{});task=pending=null;
  render();say('当前暂不能接单。照片未进入队列，请稍后再试。');return;
 }
 if(t.previous&&['expired','missing'].includes(outcome)){
  // The server refused admission. Distinguish an expired predecessor
  // from a collision or a replacement that has already succeeded.
  return reconcile(t,++seq);
 }
 if(t.previous&&['denied','quota','invalid'].includes(outcome)){
  return keepPrevious(t,outcome==='quota'?'本轮名额已满。':'暂时无法替换。');
 }
 if(['denied','quota','invalid'].includes(outcome)){
  await vault.drop(task).catch(()=>{});task=pending=null;
  clear(photos);
  return home(outcome==='quota'?(pilot?'本轮体验已结束':'本轮名额已满'):outcome==='denied'?'邀请已失效':'未能提交照片','照片没有进入队列。','返回首页',publicHome);
 }
 if(!outcome){
  try{await accepted(task)}catch{return reloadReceipt()}
 }
 update();
}
async function keepPrevious(t,reason){
 try{replacing=await vault.restore(t)}catch{return reloadReceipt()}
 task=pending=null;
 render();say(reason+'原影像已保留。');
}
const ended=e=>e.message==='expired'||e.message==='missing';
// Only resolve after an explicit refusal or after the upload grace period.
// A server commit can race the two reads, so check the new receipt last.
async function reconcile(t,generation){
 try{
  let prior=true;
  try{await vault.status(t.previous)}catch(e){if(!ended(e))throw e;prior=false}
  if(generation!==seq||task!==t)return;
  try{
   await vault.status(t);
   if(generation===seq&&task===t)return update();
   return;
  }catch(e){if(!ended(e))throw e}
  if(generation!==seq||task!==t)return;
  if(prior){
   if(pending)return keepPrevious(t,'新照片未提交。');
   await vault.restore(t);
   return reloadReceipt();
  }
  // Both tickets have expired or been removed. Never resurrect either.
  await vault.drop(t);
  if(generation!==seq||task!==t)return;
  if(await vault.ticket())return reloadReceipt();
  if(generation!==seq||task!==t)return;
  task=replacing=pending=null;
  clear(results);
  if(photos.some(Boolean)){
   render();say('原影像已到期，已选照片还在。可使用原内测邀请提交。');return;
  }
  home('任务已结束','原影像已到期或已删除。可使用原内测邀请重新提交。',invite?'重新选择照片':'返回首页',invite?start:publicHome);
 }catch{
  if(generation!==seq||task!==t)return;
  home('正在确认替换','还没确认新照片是否收到，请联网后重试。','重新检查',reloadReceipt);
  poll(15000);
 }
}
async function accepted(t){
 if(!t.confirmed)await vault.confirmReceipt(t);
 if(task!==t)return;
 pending=null;clear(photos);
 try{sessionStorage.removeItem(entryKey)}catch{}
 permit='';
 invite='';
}
async function reloadReceipt(){
 checking();
 clearTimeout(timer);const ticket=++seq;
 const current=await vault.ticket().catch(()=>undefined);
 if(ticket!==seq)return;
 if(current===undefined)return home('无法读取本机记录','请稍后重试。','重试',reloadReceipt);
 clear(results);clear(photos);task=current;pending=replacing=null;
 if(task)return update();
 home('任务已结束','这组影像已经移除。','返回首页',publicHome);
}
function poll(delay){
 clearTimeout(timer);
 if(!document.hidden)timer=setTimeout(update,delay);
}
async function receive(t,ticket,status){
 const live=()=>ticket===seq&&task===t;
 const fresh=t.unseen===true||mode==='processing';
 const slot=status.items===2?0:6;
 let today=null,next=null;
 if(fresh)meter(90,'正在接收你的理想照');
 else home('正在打开','正在取回你的影像。');
 try{
  // Both outputs must authenticate against this receipt, including the report.
  const [front,goal,report]=await Promise.all([
   vault.front(t),vault.photo(t,slot),vault.report(t,slot+1)
  ]);
  if(!live())return;
  if(fresh)meter(96,'正在打开你的理想照');
  const prepare=blob=>{
   if(!blob)return null;
   const img=new Image(),url=URL.createObjectURL(blob);
   img.src=url;
   return {img,url};
  };
  today=prepare(front);next=prepare(goal);
  const ready=async data=>{
   await data.img.decode();
   if(!data.img.naturalWidth||!data.img.naturalHeight)throw Error('invalid');
  };
  await Promise.all([next,today].filter(Boolean).map(ready));
  const owns=async()=>{
   if(!live())return false;
   const current=await vault.ticket();
   if(!live())return false;
   if(!current?.confirmed||current.job!==t.job){
    await reloadReceipt();return false;
   }
   if(document.hidden||Date.parse(status.expires)<=Date.now()){
    checking();poll(1200);return false;
   }
   return true;
  };
  if(!await owns()||!live())return;
  if(fresh){
   meter(100,'理想照已送达');
   await new Promise(resolve=>setTimeout(resolve,680));
   if(!await owns()||!live())return;
  }
  if(sheet.open)sheet.close();
  results[0]=today;ideal=results[1]=next;evaluation=report;
  today=next=null;
  showPair();poll(60000);
  vault.viewed(t).catch(()=>{});
 }finally{
  // Superseded, interrupted or undecodable images never enter the result view.
  for(const image of [today,next])if(image)URL.revokeObjectURL(image.url);
 }
}
async function update(){
 if(!task||busy)return;
 clearTimeout(timer);
 const t=task,ticket=++seq;
 try{
  const status=await vault.status(t);
  if(ticket!==seq)return;
  if(pending||invite||!task.confirmed)await accepted(t);
  if(ticket!==seq||task!==t)return;
  deadline=status.expires;
  if(status.status==='done'){
   if(mode==='pair'&&ideal){$('wish').hidden=false;poll(60000);return}
   if(status.items===6)return home('旧版任务已完成','这次没有生成理想正面照。可以重新拍摄或从相册选择。','重新上传照片',retake);
   if(status.items!==2&&status.items!==8)throw Error('invalid');
   await receive(t,ticket,status);return;
  }
  if(status.status==='failed'){
   await vault.clearFront(t).catch(()=>{});
   if(ticket!==seq)return;
   if(pilot)return home('本次未完成','没有收到完整的理想照与评分。为避免重复消耗，不会自动重试。','返回首页',publicHome);
   return home('生成未完成','请确认第一张是清晰的单人正脸。\n本次原片已清除。','重新上传照片',retake);
  }
  if(status.status==='queued'){
   meter(10,'已收到照片，等待处理');poll(9000);return;
  }
  if(status.status!=='running'||!Number.isInteger(status.count)||status.count<0||status.count>6)throw Error('invalid');
  const count=status.count;
  if(pilot)meter(15+10*count,count===6?'正在传回结果':count>=4?'正在对照两张照片':count>=2?'正在生成理想照':'正在读取正脸照');
  else meter(15+10*count,count===6?'正在生成理想照':count<2?'正在整理你的照片':'正在设计你的造型');
  poll(5000);
 }catch(e){
  if(ticket!==seq)return;
  if(e.message==='expired'||e.message==='missing'){
   if(t.previous){
    const current=await vault.ticket().catch(()=>undefined);
    if(ticket!==seq||task!==t)return;
    if(current!==undefined&&(current?.job!==t.job||current.confirmed||current.lastAttempt!==t.lastAttempt))return reloadReceipt();
    const elapsed=Date.now()-(t.lastAttempt||t.began);
    if(e.message==='expired'||elapsed>=120000||elapsed<0)return reconcile(t,ticket);
    if(pending){
     home('暂未确认收到','照片还在本机。可直接重试，不会重复占用名额。','重新提交',transmit);
     button('info','重新检查',update);
    }else home('正在确认替换','正在核对新照片是否收到。请保留此入口。','重新检查',update);
    poll(pending?12000:4000);return;
   }
   if(pending&&e.message==='missing')return home('暂未确认收到','照片还在本机。请检查网络，再试一次。','重新提交',transmit);
   // A second tab may reopen between committing the receipt and the upload.
   // Do not throw away the sole decryption key on a transient missing row.
   if(e.message==='missing'&&!t.confirmed){
    const current=await vault.ticket().catch(()=>t);
    if(ticket!==seq)return;
    if(current?.job===t.job&&!current.confirmed){
     const waiting=Date.now()-t.began<120000;
     home(waiting?'正在确认提交':'暂未确认收到',waiting?'如果另一个页面正在提交，请等它完成。':'请检查原来的提交页面。\n若已中断，可在「管理照片」中清除此任务。','重新检查',update);
     if(waiting)poll(4000);
     return;
    }
   }
   if(ticket!==seq)return;
   clear(results);clear(photos);
   await vault.drop(t).catch(()=>{});
   if(ticket!==seq)return;
   if(await vault.ticket().catch(()=>null))return reloadReceipt();
   task=pending=null;
   return home('任务已结束','任务已到期、已删除或未完成提交。',invite?'重新选择照片':'返回首页',invite?start:publicHome);
  }
  if(mode==='pair'&&ideal){
   if(Date.parse(deadline)>Date.now()){poll(15000);return}
   await vault.clearFront(t).catch(()=>{});
   if(ticket!==seq)return;
  }
  clear(results);
  home('暂时无法取回','已保留本机凭证，请稍后再试。','重试',update);
  poll(20000);
 }
}
async function resume(){
 if(document.hidden||busy||!(task||replacing))return;
 const t=task||replacing;
 const stored=await vault.ticket().catch(()=>undefined);
 if(busy||document.hidden||t!==(task||replacing))return;
 if(stored!==undefined&&(stored?.job!==t.job||stored.lastAttempt!==t.lastAttempt||stored.confirmed!==t.confirmed))return reloadReceipt();
 if(mode==='pair'){
  if(stored===undefined)return reloadReceipt();
  $('wish').hidden=false;
 }
 if(task)update();
}
window.addEventListener('storage',e=>{
 if(e.key==='aydew-receipt-change'||e.key==='aydew-beta-v1'||!e.key){
  if(mode==='pair')$('wish').hidden=true;
  if(mode==='processing'&&$('progressValue').textContent==='100')checking();
  resume();
 }
});
window.addEventListener('online',resume);
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  clearTimeout(timer);++seq;
  if(mode==='pair')$('wish').hidden=true;
  if(mode==='processing'&&!$('processing').hidden&&$('progressValue').textContent==='100')checking();
 }
 else resume();
});
window.addEventListener('pagehide',()=>{
 ++seq;clearTimeout(timer);
 if(mode==='pair'){clear(results);home('正在打开','正在确认这组照片。')}
 if(mode==='review'&&!busy){clear(photos);start()}
});
(async()=>{
 // Refresh an existing public shell so its first return can see the receipt.
 // Do not install a new worker here or send it any photo data.
 if(!localTest&&'serviceWorker' in navigator){
  const root=new URL('../',location.href).href;
  navigator.serviceWorker.getRegistration(root).then(reg=>{
   if(reg?.scope===root&&reg.active?.scriptURL===root+'sw.js')return reg.update();
  }).catch(()=>{});
 }
 try{
  if(pilot&&!pilotPath)return start();
  task=await vault.open();
  if(task?.confirmed&&wantsNew)retake();
  else if(task)await update();
  else if(!pilot&&fromLink&&remembered)location.replace('../?v=28#first');
  else start();
 }catch{home('需要本机存储','请用普通浏览窗口打开原邀请链接，允许保存取图凭证。','重试',()=>location.reload())}
})();
})();
