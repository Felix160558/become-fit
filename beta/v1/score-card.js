'use strict';
// Render a fresh, metadata-free file on the device. The source JPEG, text
// suggestions, account, page URL and invitation never enter the share payload.
window.AydewScoreCard=(()=>{
 const stack=()=>getComputedStyle(document.documentElement).getPropertyValue('--song-stack').trim()||'serif';
 const number=v=>v.toFixed(1);
 let current=null;
 function close(){
  const item=current;
  if(!item)return;
  current=null;
  item.dialog.close();item.dialog.remove();
  if(item.url)URL.revokeObjectURL(item.url);
 }
 async function draw(src,total,rows,names,active){
  const photo=new Image(),logo=document.querySelector('#back img');
  photo.src=src;
  const font=stack(),text='现在的你AI 评分0123456789. / '+names.join('');
  const fonts=document.fonts?.load('500 36px '+font,text);
  await Promise.all([photo.decode(),logo.decode(),fonts?.catch(()=>{})]);
  if(!active())return;
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1440;
  try{
   const ctx=canvas.getContext('2d',{alpha:false});
   const ink='#14374a',soft='#426375';
   function write(copy,x,y,size,align='center',color=ink,weight=500){
    ctx.font=weight+' '+size+'px '+font;
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
    ctx.fillText(copy,x,y);
   }
   function line(x,y,w,h){
    ctx.fillStyle='rgba(39,88,107,.16)';ctx.fillRect(x,y,w,h);
   }
   const bg=ctx.createLinearGradient(0,0,0,1440);
   bg.addColorStop(0,'#ffffff');bg.addColorStop(.6,'#f8fcfc');bg.addColorStop(1,'#e1f2f4');
   ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1440);
   const water=document.createElement('img');
   water.src='v1/C.webp';
   await water.decode().catch(()=>{});
   if(!active())return;
   if(water.naturalWidth){
    const h=1080*water.naturalHeight/water.naturalWidth;
    ctx.globalAlpha=.22;ctx.drawImage(water,0,1440-h,1080,h);ctx.globalAlpha=1;
    const veil=ctx.createLinearGradient(0,920,0,1440);
    veil.addColorStop(0,'#f8fcfc');veil.addColorStop(.65,'rgba(248,252,252,.55)');veil.addColorStop(1,'rgba(248,252,252,0)');
    ctx.fillStyle=veil;ctx.fillRect(0,0,1080,1440);
   }
   ctx.drawImage(logo,78,54,216,216*logo.naturalHeight/logo.naturalWidth);
   write('AI 评分',1002,77,35,'right',soft);
   // Fit the complete photo, including the hair. Keep the proportions of
   // landscape images and phone screenshots instead of clipping them to 3:4.
   const k=Math.min(924/photo.naturalWidth,764/photo.naturalHeight);
   const w=Math.round(photo.naturalWidth*k),h=Math.round(photo.naturalHeight*k);
   const x=(1080-w)/2,y=137+(764-h)/2;
   ctx.save();
   ctx.beginPath();
   if(ctx.roundRect)ctx.roundRect(x,y,w,h,45);else ctx.rect(x,y,w,h);
   ctx.shadowColor='#28465e24';ctx.shadowBlur=36;ctx.shadowOffsetY=15;
   ctx.fillStyle='white';ctx.fill();ctx.shadowColor='transparent';ctx.clip();
   ctx.drawImage(photo,x,y,w,h);
   ctx.restore();
   write('现在的你',78,996,65,'left',ink,580);
   write(number(total),895,990,98,'right');
   write('/ 10',1002,1009,37,'right',soft);
   line(78,1070,924,2);
   for(const [i,value] of rows.entries()){
    const col=i%3,cx=216+324*col,cy=1142+158*Math.floor(i/3);
    if(col)line(cx-162,cy-16,2,80);
    write(number(value),cx,cy,59);
    write(names[i],cx,cy+62,i===5?31:35,'center',soft);
   }
   const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
   if(!blob)throw Error('export');
   return new File([blob],'AYDEW-评分.png',{type:'image/png'});
  }finally{canvas.width=canvas.height=0}
 }
 async function open(src,{total,rows},names){
  if(current)return;
  const dialog=document.createElement('dialog');
  dialog.id='scoreCard';dialog.setAttribute('aria-label','分享评分图');dialog.autofocus=true;
  dialog.innerHTML='<button class="card-close" type="button" aria-label="关闭"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg></button>'+
   '<p role="status">正在制作评分图</p><img hidden alt="含本人原照、总分和六项评分的分享图">'+
   '<div class="card-actions" hidden><a download>保存图片</a><button type="button" hidden>分享</button></div>';
  const item=current={dialog};
  const active=()=>item===current&&dialog.open;
  const message=dialog.querySelector('p'),image=dialog.querySelector('img');
  const actions=dialog.querySelector('.card-actions'),save=actions.querySelector('a'),send=actions.querySelector('button');
  dialog.querySelector('.card-close').onclick=close;
  dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
  dialog.addEventListener('close',()=>{if(item===current)close()});
  document.body.append(dialog);dialog.showModal();
  try{
   const file=await draw(src,total,rows,names,active);
   if(!file||!active())return;
   item.url=URL.createObjectURL(file);
   image.src=save.href=item.url;save.download=file.name;
   await image.decode();
   if(!active())return;
   const data={files:[file]};
   try{send.hidden=!(navigator.share&&navigator.canShare?.(data))}catch{}
   send.onclick=async()=>{
    if(!active()||send.disabled)return;
    send.disabled=true;
    try{
     await navigator.share(data);
     if(active())close();
    }catch(e){
     if(active()&&e.name!=='AbortError'){
      message.textContent='请保存图片后分享';message.hidden=false;
     }
    }finally{send.disabled=false}
   };
   actions.hidden=image.hidden=false;
   if(send.hidden)message.textContent='保存图片后即可分享';
   else message.hidden=true;
  }catch{
   if(active())message.textContent='未能制作评分图，请关闭后重试';
  }
 }
 return Object.freeze({open,close});
})();
