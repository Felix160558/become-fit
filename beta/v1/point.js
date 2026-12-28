// The only source here is the decoded winner. The photograph stays hidden until
// the study is complete. Build one pixel map, then draw each grain just once.
(() => {
 'use strict';
 function plane(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
 }
 function build(image){
  const cols=170,rows=255,width=624,height=936,step=width/cols;
  const sample=plane(cols,rows),src=sample.getContext('2d',{willReadFrequently:true});
  src.imageSmoothingQuality='high';
  src.drawImage(image,0,0,cols,rows);
  const rgb=src.getImageData(0,0,cols,rows).data;
  sample.width=sample.height=1;
  const canvas=plane(width,height),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('canvas');
  canvas.className='point-study';
  canvas.setAttribute('aria-hidden','true');
  // Time buckets avoid rebuilding a forty-thousand-point portrait every frame.
  // Fine dark anchors arrive first. The light and the fine edge dust follow.
  const count=cols*rows,steps=48;
  const head=new Int32Array(steps).fill(-1),next=new Int32Array(count);
  const fade=new Float32Array(count),spread=new Float32Array(count);
  let seed=87199,drawn=0;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let y=0,i=0;y<rows;y++)for(let x=0;x<cols;x++,i++){
   const p=4*i,u=(x+.5)/cols,v=(y+.5)/rows;
   const tone=(.25*rgb[p]+.64*rgb[p+1]+.11*rgb[p+2])/255;
   const edge=Math.min(1,Math.min(u,1-u,v,1-v)*14);
   if(rgb[p+3]<128||noise()>edge*(.045+(1-tone)*5))continue;
   const radius=Math.hypot((u-.5)*2,(v-.43)*1.88);
   const near=Math.min(1,radius);
   spread[i]=Math.min(1,Math.max(0,radius*2.4-1.25));
   fade[i]=edge*Math.min(1,.35+(1-tone)*5);
   const phase=noise()*.67+.17*near+.16*tone;
   const bin=Math.max(0,Math.min(steps-1,Math.floor((phase-.065)*steps)));
   next[i]=head[bin];head[bin]=i;
  }
  function paint(fraction){
   const stop=Math.min(steps,Math.ceil(fraction*steps));
   while(drawn<stop){
    for(let i=head[drawn];i>=0;i=next[i]){
     const p=i*4,r=rgb[p],g=rgb[p+1],b=rgb[p+2];
     const weight=1-(.25*r+.64*g+.11*b)/255;
     const dust=noise()>.88;
     const scatter=.64+spread[i]*(dust?3:.22)+(1-fade[i])*3;
     const ox=step*(i%cols+.5+(noise()-.5)*scatter);
     const oy=step*(Math.floor(i/cols)+.5+(noise()-.5)*scatter);
     const size=step*(.29+.285*noise()+weight*.122)*(dust?.64:1);
     ctx.fillStyle='rgb('+r+','+g+','+b+')';
     ctx.globalAlpha=.96*fade[i];
     ctx.beginPath();ctx.arc(ox,oy,size,0,Math.PI*2);ctx.fill();
    }
    drawn++;
   }
  }
  return {canvas,paint,release(){rgb.fill(0);canvas.width=canvas.height=1}};
 }
 window.AydewPoints=Object.freeze({build});
})();
