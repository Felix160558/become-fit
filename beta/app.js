(() => {
'use strict';
const $=id=>document.getElementById(id);
const {vault,relay}=window;
const args=new URLSearchParams(location.hash.slice(1));
let invite=args.get('join')||'';
if(location.hash)history.replaceState(null,'',location.pathname);
if(!/^[a-f0-9]{64}$/.test(invite))invite='';
try{
 if(invite)sessionStorage.setItem('aydew-entry',invite);
 else invite=sessionStorage.getItem('aydew-entry')||'';
}catch{}
const shots=['正脸近照','正面全身','侧身全身'],tips=['自然光下，露出完整头发','从头顶拍到鞋底','侧身站好，这张可以跳过'];
const views=['左转近照','右转近照','左转全身','右转全身','后侧全身','正背全身'];
const photos=[null,null,null],results=Array(6).fill(null),sheet=$('sheet');
let task=null,pending=null,deadline=0,mode='',busy=false,index=0,target=0,timer,toast,seq=0;
const text=(id,v)=>{$(id).textContent=v};
const button=(id,title,action)=>{
 const b=$(id);b.hidden=!title;b.textContent=title;b.onclick=action||null;b.disabled=!action;
};
function say(s){
 text('notice',s);$('notice').hidden=false;clearTimeout(toast);
 toast=setTimeout(()=>$('notice').hidden=true,4700);
}
function ask(title,copy,label,go,back='取消'){
 text('sheetTitle',title);text('sheetInfo',copy);
 button('confirm',label,()=>{sheet.close();go?.()});
 button('cancel',back,()=>sheet.close());
 if(!sheet.open)sheet.showModal();
}
function setMode(next){
 mode=next;
 const studio=['review','results'].includes(next);
 $('login').hidden=studio;$('studio').hidden=!studio;
 document.body.dataset.view=studio?'studio':'login';
 $('notice').hidden=true;
}
function home(title,sub,cta,go,total=''){
 setMode('home');
 text('headline',title);text('hint',sub);button('mainAction',cta,go);
 $('progress').hidden=!total;text('progress',total);
 button('info',task?'管理照片':'照片说明',privacy);
}
const publicHome=()=>location.replace('../?try=20#start');
function start(){
 if(!invite)return home('六个角度的你','第一次参加，请打开内测邀请链接。\n已提交照片，请用原来的浏览器或 App 查看。','体验四项日常',()=>location.assign('../daily/?v=20'));
 home('六个角度的你','先选正脸近照，再选一张正面全身照','选择照片',()=>$('shots').click());
}
function clear(list){
 list.forEach((p,i)=>{if(p?.url)URL.revokeObjectURL(p.url);list[i]=null});
 $('subject').replaceChildren();$('navigator').replaceChildren();
}
function relTime(iso){
 const d=new Date(iso),pad=n=>String(n).padStart(2,'0');
 return (d.getMonth()+1)+' 月 '+d.getDate()+' 日 '+pad(d.getHours())+':'+pad(d.getMinutes());
}
const localTest=relay.endpoint.startsWith('http://127.0.0.1:');
const privacyText=()=> (localTest?
 '照片只在这台 Mac 的浏览器和本地模型之间传递。请用同一浏览器查看，保持终端窗口开启。\n\n本次体验从启动起最多 2 小时。请在结束前保存结果，关闭服务后无法取回。':
 '只提交你本人的成年照片。照片先在手机上加密，经 Supabase（'+relay.region+'）中转。AYDEW 运营者的 Mac 会解密并用本地 AI 处理，运营者能接触处理中的照片。\n\n从哪里提交，就回到哪里查看。浏览器和主屏幕 App 的取图凭证可能不互通，清除网站数据会丢失凭证。\n\n提交后 24 小时内未处理完将到期。处理完清除输入，结果保留 24 小时，可提前删除。')+'\n\nAI 推测的角度和背面可能有偏差。';
function privacy(){
 if(busy)return;
 if(!task)ask('照片如何处理',privacyText(),'知道了',null,'');
 else ask('这组照片',privacyText(),'返回',null,'删除本次任务');
 if(task)$('cancel').onclick=()=>ask('删除本次任务？','未完成的处理将停止，这台设备将无法再取回本次结果。已保存的副本不受影响。','确认删除',erase);
}
$('options').onclick=privacy;
async function erase(){
 if(!task||busy)return;
 clearTimeout(timer);++seq;busy=true;
 home('正在删除','请稍候。');
 try{
  await vault.forget(task);task=pending=null;clear(results);clear(photos);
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
 if(task||busy||!invite||!files.length)return;
 const fresh=e.target===$('shots');
 if(files.length>(fresh?3:1))return say('请选择两张照片，最多可加一张侧身照。');
 const prepared=[];
 busy=true;
 if(fresh)home('正在读取照片','还没有上传。');
 else button('action','正在读取照片');
 try{
  for(const file of files)prepared.push(await prepare(file));
  const all=[...prepared,...(fresh?[]:photos.filter((photo,i)=>i!==target&&photo))];
  if(new Set(all.map(p=>p.hash)).size!==all.length)throw Error('有两张照片相同，请换一个角度。');
  if(fresh){clear(photos);prepared.forEach((p,i)=>photos[i]=p);index=0}
  else{if(photos[target])URL.revokeObjectURL(photos[target].url);photos[target]=prepared[0];index=target}
  prepared.length=0;
 }catch(error){
  for(const item of prepared)URL.revokeObjectURL(item.url);
  if(fresh)start();
  say(error.message);
 }finally{
  busy=false;
  if(photos[0])render(false);
 }
}
$('shots').onchange=$('one').onchange=select;
function choose(i){if(!busy&&!task){target=i;$('one').click()}}
function picture(p,alt){
 const img=new Image();img.src=p.url;img.alt=alt;img.draggable=false;return img;
}
function render(done){
 const list=done?results:photos,names=done?views:shots;
 if(!['results','review'].includes(mode))setMode(done?'results':'review');
 const p=list[index],area=$('subject'),nav=$('navigator');
 text('count','0'+(index+1)+'   /   0'+list.length);
 text('photoTitle',names[index]);
 text('photoHint',done?'AI 生成 · 细节仅供参考':tips[index]);
 $('left').disabled=index===0;$('right').disabled=index===list.length-1;
 area.replaceChildren();area.className='';
 area.onclick=done?null:()=>choose(index);
 if(p){area.appendChild(picture(p,names[index]));text('label','')}
 else{
  area.className='guide '+['front','','side-view'][index];
  text('label','拍摄示例');
 }
 button('replace',!done&&p?'更换':'',()=>choose(index));
 nav.replaceChildren();nav.className=done?'views':'';
 names.forEach((name,n)=>{
  const b=document.createElement('button');
  b.setAttribute('aria-current',String(n===index));b.setAttribute('aria-label',name);
  if(done){
   const img=picture(list[n],'');img.className='thumb';b.append(img);
  }else b.textContent=['正脸','全身','侧身'][n]+(list[n]?' ✓':'');
  b.onclick=()=>move(n);nav.appendChild(b);
 });
 $('daily').hidden=!done;
 if(done){
  button('action','保存这一张',()=>{
   const link=document.createElement('a');link.href=p.url;link.download='AYDEW-'+(index+1)+'.jpg';
   document.body.appendChild(link);link.click();link.remove();
  });
  button('other',localTest?'关闭服务前保存':relTime(deadline)+' 前保存',privacy);
 }else{
  if(!photos[1])button('action','选择正面全身照',()=>choose(1));
  else button('action','生成 6 个角度',()=>ask('确认提交',privacyText(),'我已成年，同意并提交',upload,'暂不提交'));
  if(photos[2])button('other','移除侧身照',()=>{
   if(busy)return;URL.revokeObjectURL(photos[2].url);photos[2]=null;index=1;render(false);
  });
  else if(photos[1])button('other','补一张侧身照',()=>choose(2));
  else button('other','照片还在本机',privacy);
 }
}
function move(n){
 if(busy||n<0||n>=(mode==='results'?6:3))return;
 index=n;render(mode==='results');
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
 if(task)return publicHome();
 clear(photos);start();
};

async function upload(){
 if(busy||task||!invite||!photos[0]||!photos[1])return;
 busy=true;
 home('正在加密','取图凭证仅保存在这台设备上。');
 let error='';
 try{
  const row=await vault.prepare(photos.filter(Boolean).map(p=>p.blob),invite);
  task=row.task;pending=row.data;
 }catch{
  try{task=await vault.ticket()}catch{}
  error='当前浏览器无法保存取图凭证，没有上传照片。请用普通浏览窗口打开原邀请链接。';
 }finally{busy=false}
 if(error){
  if(task){clear(photos);return update()}
  render(false);say(error);return;
 }
 await transmit();
}
async function transmit(){
 if(!pending||busy||!task)return;
 busy=true;home('正在提交','确认收到后，就可以关闭页面。');
 let outcome='';
 try{await vault.submit(pending)}
 catch(error){outcome=error.message}
 finally{busy=false}
 if(['denied','quota','invalid'].includes(outcome)){
  await vault.drop(task).catch(()=>{});task=pending=null;
  clear(photos);
  return home(outcome==='quota'?'本轮名额已满':outcome==='denied'?'邀请已失效':'未能提交照片','照片没有进入队列。','返回首页',publicHome);
 }
 if(!outcome)accepted();
 update();
}
function accepted(){
 pending=null;clear(photos);
 if(task&&!task.confirmed)vault.confirmReceipt(task).catch(()=>{});
 try{sessionStorage.removeItem('aydew-entry')}catch{}
 invite='';
}
function poll(delay){
 clearTimeout(timer);
 if(!document.hidden)timer=setTimeout(update,delay);
}
async function update(){
 if(!task||busy)return;
 clearTimeout(timer);
 const t=task,ticket=++seq;
 try{
  const status=await vault.status(t);
  if(ticket!==seq)return;
  if(pending||invite||!task.confirmed)accepted();
  deadline=status.expires;
  if(status.status==='done'){
   if(mode==='results'&&results.every(Boolean)){poll(60000);return}
   home('正在取回影像','在这台设备上解密。');
   // Limit simultaneous image reads on mobile networks.
   for(let i=0;i<6;i+=2){
    const pair=await Promise.all([vault.photo(t,i),vault.photo(t,i+1)]);
    if(ticket!==seq)return;
    pair.forEach((blob,k)=>{
     if(results[i+k])URL.revokeObjectURL(results[i+k].url);
     results[i+k]={url:URL.createObjectURL(blob)};
    });
   }
   if(ticket!==seq)return;
   index=0;render(true);poll(60000);return;
  }
  if(status.status==='failed')return home('生成未完成','这次处理已结束，输入照片已从队列清除。','清除本次任务',erase);
  const running=status.status==='running';
  home(running?'正在生成':'已进入队列',localTest?'可以关掉网页，请保留终端窗口。\n稍后用同一浏览器打开查看。':'可以关掉页面了。\n稍后用同一浏览器或 App 打开查看。','查看进度',update,running?status.count+'  /  6':'');
  poll(running?6000:15000);
 }catch(e){
  if(ticket!==seq)return;
  if(e.message==='expired'||e.message==='missing'){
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
   clear(results);clear(photos);
   await vault.drop(t).catch(()=>{});task=pending=null;
   return home('任务已结束','任务已到期、已删除或未完成提交。',invite?'重新选择照片':'返回首页',invite?start:publicHome);
  }
  if(mode==='results'&&results.every(Boolean)&&Date.parse(deadline)>Date.now()){poll(15000);return}
  clear(results);
  home('暂时无法取回','已保留本机凭证，请稍后再试。','重试',update);
  poll(20000);
 }
}
function resume(){
 if(!document.hidden&&task&&!busy)update();
}
window.addEventListener('online',resume);
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearTimeout(timer);++seq}
 else resume();
});
window.addEventListener('pagehide',()=>{
 ++seq;clearTimeout(timer);
 if(mode==='results'){clear(results);home('正在打开','正在确认这组照片。')}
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
  task=await vault.open();
  if(task)await update();else start();
 }catch{home('需要本机存储','请用普通浏览窗口打开原邀请链接，允许保存取图凭证。','重试',()=>location.reload())}
})();
})();
