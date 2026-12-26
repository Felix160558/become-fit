/* The camera and QR pixels never leave this device. Only navigate on explicit confirmation. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const scanner=$('scanner'),lens=$('lens'),hint=$('lensHint'),tip=$('scanTip'),input=$('qrInput');
const canvas=document.createElement('canvas');
const ctx=canvas.getContext('2d',{willReadFrequently:true});
const guide='在 Mac 上双击「手机配对.command」\n对准屏幕上的一次性配对码';
let stream=null,epoch=0,timer,readerReady,choosing=false,ask;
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
 ++epoch;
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
  if($('sheetButton').onclick===go)$('sheetButton').onclick=null;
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
function decode(source,side,crop){
 const width=source.videoWidth||source.naturalWidth,height=source.videoHeight||source.naturalHeight;
 const w=crop?Math.min(width,height):width,h=crop?w:height;
 const scale=Math.min(1,side/Math.max(w,h));
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 ctx.drawImage(source,(width-w)/2,(height-h)/2,w,h,0,0,canvas.width,canvas.height);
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
$('scanPhoto').onclick=()=>{
 stop();choosing=true;hint.textContent='从相册选码';hint.hidden=false;input.click();
};
input.addEventListener('cancel',()=>{
 choosing=false;
 if(scanner.open)problem('已取消选择','可以重新选码，或手动连接。');
});
input.addEventListener('change',async()=>{
 const file=input.files[0];input.value='';choosing=false;
 if(!file||!scanner.open)return;
 stop();
 const id=epoch;
 hint.hidden=false;hint.textContent='正在识别';
 const url=URL.createObjectURL(file);
 try{
  if(file.size>24e6||!file.type.startsWith('image/'))throw Error();
  const image=new Image();image.src=url;
  await Promise.all([reader(),image.decode()]);
  if(id!==epoch||!scanner.open)return;
  if(image.naturalWidth*image.naturalHeight>6e7)throw Error();
  const data=decode(image,1300,false)||decode(image,920,true);
  if(!data)throw Error();
  if(!found(data)){
   hint.textContent='请换一张配对码';
   canvas.width=canvas.height=1;
  }
 }catch(e){
  if(epoch!==id)return;
  if(e?.message==='reader')cameraError(e);
  else problem('没有识别到配对码','请选一张清晰完整的配对码照片，\n或手动连接。');
 }finally{URL.revokeObjectURL(url)}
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
 if(!scanner.open||choosing)return;
 problem('扫码已暂停','关闭后重新扫码，或从相册选码。');
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('pagehide',suspend);
window.aydewScan={open,busy:()=>choosing};
})();
