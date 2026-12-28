// One registered study sampled from the selected, decoded portrait.
// The face never moves. Only the spacing at the outer contour varies.
(() => {
 'use strict';
 function plane(width,height){
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  return c;
 }
 function build(image){
  const cols=170,rows=255,width=624,height=936,step=width/cols;
  const sample=plane(cols,rows),src=sample.getContext('2d',{willReadFrequently:true});
  src.imageSmoothingQuality='high';
  src.drawImage(image,0,0,cols,rows);
  const rgb=src.getImageData(0,0,cols,rows).data;
  sample.width=1;
  const study=plane(width,height);
  study.className='point-study';
  study.setAttribute('aria-hidden','true');
  const ctx=study.getContext('2d');
  // Preserve the quiet wash behind the eyes, in the same pixel space as the dots.
  ctx.save();
  ctx.drawImage(image,0,0,width,height);
  ctx.globalCompositeOperation='destination-in';
  ctx.translate(width/2,404);ctx.scale(1,1.54);
  const fade=ctx.createRadialGradient(0,-36,54,0,0,316);
  fade.addColorStop(0,'rgba(0,0,0,.88)');
  fade.addColorStop(.62,'rgba(0,0,0,.64)');
  fade.addColorStop(1,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(-312,-312,624,694);
  ctx.restore();
  let seed=87199;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pi=Math.PI*2;
  for(let y=0,p=0;y<rows;y++)for(let x=0;x<cols;x++,p+=4){
   const r=rgb[p],g=rgb[p+1],b=rgb[p+2];
   const weight=1-(.25*r+.64*g+.11*b)/255;
   const u=(x+.5)/cols,v=(y+.5)/rows;
   const edge=Math.min(1,Math.min(u,1-u,v,1-v)*14);
   if(rgb[p+3]<128||noise()>edge*(.045+weight*5))continue;
   const outside=Math.min(1,Math.max(0,Math.hypot((u-.5)*2,(v-.43)*1.9)*2.4-1.25));
   const dust=noise()>.89;
   const scatter=.38+outside*(dust?3:.22)+(1-edge)*5;
   const ox=step*(x+.5+(noise()-.5)*scatter),oy=step*(y+.5+(noise()-.5)*scatter);
   const radius=step*(.29+.29*noise()+weight*.115)*(dust?.65:1);
   ctx.fillStyle='rgb('+r+','+g+','+b+')';
   ctx.globalAlpha=.94*edge*Math.min(1,.35+weight*5);
   ctx.beginPath();ctx.arc(ox,oy,radius,0,pi);ctx.fill();
  }
  rgb.fill(0);
  return study;
 }
 window.AydewPoints=Object.freeze({build});
})();
