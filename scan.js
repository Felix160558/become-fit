/* The camera and QR pixels never leave this device. Only navigate on explicit confirmation. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const scanner=$('scanner'),lens=$('lens'),hint=$('lensHint'),tip=$('scanTip'),input=$('qrInput');
const canvas=document.createElement('canvas');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
const guide='在 Mac 上双击「手机配对.command」\n对准屏幕上的一次性配对码';
let stream=null,epoch=0,timer,readerReady,choosing=false,reading=false,ask;
function address(text){
 // Accept canonical private IPv4 only, not hostnames, shorthand, redirects or credentials.
 const m=/^(?:https:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::8743)?\/?$/.exec(text.trim());
 if(!m)return '';
 const ip=m[1].split('.').map(Number);
 if(ip.join('.')!==m[1]||ip.some(v=>v>255))return '';
 const [a,b]=ip;
 return a===10||a===192&&b===168||a===172&&b>=16&&b<=31?'https://'+m[1]+':8743/':'';
}
function stop(){
 ++epoch;choosing=reading=false;
 clearTimeout(timer);
 if(stream)stream.getTracks().forEach(track=>track.stop());
 stream=null;lens.pause();lens.srcObject=null;
 canvas.width=canvas.height=1;
}
function close(){
 stop();scanner.close();
}
function back(){
 $('sheet').close();
 if(document.body.dataset.view==='login')open(ask);
}
function confirm(origin,hash){
 close();
 const host=new URL(origin).host;
 const go=()=>{
  $('sheet').close();
  $('sheetButton').onclick=null;
  location.assign(origin+hash);
 };
 ask('连接这台 Mac','请核对 Mac 配对页上的地址\n'+host+'\n\n两台设备需在同一私人 Wi-Fi。若出现证书警告，请核对 Mac 显示的指纹，无法核对请停止。',hash==='#manual'?'前往输入配对码':'前往登录',go,'重新扫码',back);
 // The invitation is useful only for this one confirmation.
 $('sheet').addEventListener('close',()=>{
  if(!$('sheet').open&&$('sheetButton').onclick===go)$('sheetButton').onclick=null;
 },{once:true});
}
function manual(){
 close();
 const field=document.createElement('input');
 field.type='text';field.name='studio-host';field.inputMode='url';field.autocomplete='off';
 field.autocapitalize='none';field.spellcheck=false;field.maxLength=36;field.placeholder='例如 192.168.1.20';
 field.setAttribute('aria-label','Mac 的 Wi-Fi 地址');
 const submit=()=>{
  const base=address(field.value);
  if(base)return confirm(base,'#manual');
  $('sheetInfo').textContent='请填 Mac 配对页的局域网 IP，如 192.168.1.20。8 位配对码在下一页输入。';
  field.focus();
 };
 field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit()}});
 ask('手动连接','在 Mac 上双击「手机配对.command」。先填配对页显示的 IP 地址，连接后在 Mac 的私人页面输入 8 位码。','下一步',submit,'返回扫码',back,field);
}
function reader(){
 if(window.jsQR)return Promise.resolve();
 if(readerReady)return readerReady;
 readerReady=new Promise((ok,fail)=>{
  const s=document.createElement('script');
  s.src='assets/qr-reader.js';
  let t=setTimeout(()=>{s.remove();fail()},12000);
  s.onload=()=>{clearTimeout(t);if(window.jsQR)ok();else fail()};
  s.onerror=()=>{clearTimeout(t);s.remove();fail()};
  document.head.append(s);
 }).catch(()=>{readerReady=null;throw Error('reader')});
 return readerReady;
}
function decode(source,side,crop,corner){
 const width=source.videoWidth||source.naturalWidth,height=source.videoHeight||source.naturalHeight;
 const w=corner?width*.56:crop?Math.min(width,height):width,h=corner?height*.56:crop?w:height;
 const [x,y]=corner||[.5,.5];
 const scale=Math.min(1,side/Math.max(w,h));
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 ctx.drawImage(source,(width-w)*x,(height-h)*y,w,h,0,0,canvas.width,canvas.height);
 const p=ctx.getImageData(0,0,canvas.width,canvas.height);
 return window.jsQR(p.data,p.width,p.height,{inversionAttempts:'attemptBoth'})?.data;
}
function found(raw){
 const m=/^(https:\/\/(?:\d{1,3}\.){3}\d{1,3}:8743\/)#pair=([\w-]{43})(?:&intro=1)?$/.exec(raw);
 if(m&&address(m[1])===m[1]){
  confirm(m[1],'#pair='+m[2]+'&intro=1');return true;
 }
 if(/^https:\/\/felix160558\.github\.io\/become-fit\//i.test(raw)){
  tip.textContent='这是打开网页的码。\n请扫 Mac「手机配对」窗口里的码。';
 }else{
  tip.textContent='这张码无法登录 AYDEW。\n请对准 Mac 上的一次性配对码。';
 }
 return false;
}
function problem(title,note){
 stop();hint.hidden=false;hint.textContent=title;tip.textContent=note;
}
function cameraError(e){
 const reason=e?.name;
 if(reason==='NotAllowedError'||reason==='SecurityError'){
  problem('相机权限未开启','可用 iPhone 相机扫 Mac 上的码，\n也可以从相册选码或手动连接。');
 }else if(reason==='NotReadableError'){
  problem('相机暂时被占用','请关闭其他相机应用后重试，\n或从相册选码。');
 }else if(e?.message==='reader'){
  problem('扫码组件未能加载','请联网后重试，或用 iPhone 相机\n扫描 Mac 上的一次性配对码。');
 }else{
  problem('暂时无法打开相机','用 iPhone 相机扫 Mac 上的码，\n也可以从相册选码或手动连接。');
 }
}
function frame(id){
 if(id!==epoch||!scanner.open||document.hidden)return;
 if(lens.readyState>=2&&lens.videoWidth&&lens.videoHeight){
  hint.hidden=true;
  try{
   const data=decode(lens,600,true);
   if(data&&found(data))return;
  }catch(e){return cameraError(e)}
 }
 timer=setTimeout(()=>frame(id),210);
}
async function open(prompt){
 ask=prompt;
 stop();
 const id=epoch;
 tip.textContent=guide;hint.textContent='正在打开相机';hint.hidden=false;
 if(!scanner.open)scanner.showModal();
 if(!navigator.mediaDevices?.getUserMedia||!ctx)return cameraError();
 try{
  // Request the back camera only during this explicit scan, never a microphone.
  const ready=reader().then(()=>true,()=>false);
  const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
  if(id!==epoch||!scanner.open||document.hidden){
   camera.getTracks().forEach(track=>track.stop());return;
  }
  stream=camera;
  stream.getVideoTracks()[0]?.addEventListener('ended',()=>{if(epoch===id)cameraError()},{once:true});
  lens.muted=true;lens.srcObject=camera;
  await lens.play();
  if(id!==epoch)return;
  hint.hidden=true;
  if(!await ready)throw Error('reader');
  if(id===epoch)frame(id);
 }catch(e){if(id===epoch)cameraError(e)}
}
// Keep the native picker action on the input inside the modal.
input.addEventListener('click',()=>{
 stop();choosing=true;hint.textContent='从相册选码';hint.hidden=false;
 tip.textContent='只选 Mac 的配对码照片或截图，图片留在本机。';
});
function cancelled(){
 if(choosing&&scanner.open)problem('已取消选择','可以重新选码，或手动连接。');
}
input.addEventListener('cancel',cancelled);
// Some pickers return focus without a cancel event. A late change still wins.
function returned(){
 if(!choosing||document.hidden)return;
 clearTimeout(timer);
 timer=setTimeout(cancelled,900);
}
window.addEventListener('focus',returned);
window.addEventListener('pageshow',returned);
input.addEventListener('change',async()=>{
 const file=input.files[0];input.value='';
 if(!file||!scanner.open)return cancelled();
 stop();reading=true;
 const id=epoch;
 hint.hidden=false;hint.textContent='正在识别';
 tip.textContent='只在本机读取配对码，不上传图片。';
 const type=file.type.toLowerCase();
 const heic=/^image\/hei[cf]$/.test(type)||/\.hei[cf]$/i.test(file.name);
 if(!file.size||file.size>40*1024*1024)return problem('照片为空或过大','请截取配对码区域，再从相册选码。');
 if(!/^image\/(jpe?g|png|webp|hei[cf])$/.test(type)&&
    !((!type||type==='application/octet-stream')&&/\.(jpe?g|png|webp|hei[cf])$/i.test(file.name)))
  return problem('暂不支持这种格式','请选择 JPG、PNG、WebP 或 HEIC 配对码照片。');
 const image=new Image();
 let url,timeout;
 try{
  url=URL.createObjectURL(file);
  const loaded=new Promise((ok,fail)=>{
   image.onload=ok;image.onerror=()=>fail(Error('image'));
   timeout=setTimeout(()=>fail(Error('image')),15000);
   image.src=url;
  });
  await Promise.all([reader(),loaded]);
  if(id!==epoch||!scanner.open)return;
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w||!h)throw Error('image');
  if(w*h>6e7)return problem('照片像素过高','请截取配对码区域，再从相册选码。');
  // Photos of a whole display often have a small code near an edge.
  // Overlap crops, yield between passes and never show a stale result.
  const passes=[[1300,false],[920,true]];
  if(Math.max(w,h)>1300)for(const corner of [[0,0],[1,0],[0,1],[1,1]])passes.push([1250,false,corner]);
  for(const pass of passes){
   await new Promise(resolve=>setTimeout(resolve,0));
   if(id!==epoch||!scanner.open)return;
   const data=decode(image,...pass);
   if(!data)continue;
   if(!found(data))hint.textContent='请换一张配对码';
   return;
  }
  problem('没有识别到配对码','请裁掉屏幕四周，保留完整二维码和白边，或手动连接。');
 }catch(e){
  if(epoch!==id)return;
  if(e?.message==='reader')cameraError(e);
  else if(e?.message==='image'&&heic)problem('无法打开 HEIC 照片','请在相册中打开照片，截屏后再选码。');
  else problem('无法读取这张照片','请选一张较小的配对码截图，或手动连接。');
 }finally{
  clearTimeout(timeout);image.removeAttribute('src');
  if(url)URL.revokeObjectURL(url);
  if(id===epoch){reading=false;canvas.width=canvas.height=1}
 }
});
$('manual').onclick=manual;
$('closeScanner').onclick=close;
scanner.addEventListener('close',()=>{if(!scanner.open){stop();choosing=false}});
scanner.addEventListener('click',ev=>{
 if(ev.target!==scanner)return;
 const r=scanner.getBoundingClientRect();
 if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)close();
});
function suspend(){
 if(!scanner.open||choosing||reading)return;
 problem('扫码已暂停','关闭后重新扫码，或从相册选码。');
}
document.addEventListener('visibilitychange',()=>document.hidden?suspend():returned());
window.addEventListener('pagehide',suspend);
window.aydewScan={open,manual(prompt){ask=prompt;manual()},busy:()=>choosing||reading};
})();
