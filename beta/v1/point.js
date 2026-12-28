// Two transient studies made exclusively from the live edit, never the input.
// Rasterize each depth plane once. CSS gathers the planes, then comes to rest.
(() => {
 'use strict';
 function plane(width,height){
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  return c;
 }
 function build(image,index){
  const fine=index===1,cols=fine?170:126,rows=cols*1.5;
  const sample=plane(cols,rows),src=sample.getContext('2d',{willReadFrequently:true});
  src.imageSmoothingQuality='high';
  src.drawImage(image,0,0,cols,rows);
  const rgb=src.getImageData(0,0,cols,rows).data;
  sample.width=1;
  const study=document.createElement('div');
  study.className='point-study';
  study.setAttribute('aria-hidden','true');
  study.dataset.index=index;
  const width=624,step=width/cols,planes=[];
  for(let k=0;k<4;k++){
   const c=plane(width,936);
   study.append(c);
   planes.push(c.getContext('2d'));
  }
  // A translucent wash sampled from this same frame keeps the gaze
  // continuous while the outer silhouette is still a field of points.
  const wash=planes[0];
  wash.save();
  wash.drawImage(image,0,0,width,936);
  wash.globalCompositeOperation='destination-in';
  wash.translate(width/2,404);wash.scale(1,1.54);
  const fade=wash.createRadialGradient(0,-36,54,0,0,316);
  fade.addColorStop(0,fine?'rgba(0,0,0,.90)':'rgba(0,0,0,.48)');
  fade.addColorStop(.62,fine?'rgba(0,0,0,.72)':'rgba(0,0,0,.28)');
  fade.addColorStop(1,'transparent');
  wash.fillStyle=fade;wash.fillRect(-312,-312,624,694);
  wash.restore();
  // A stable seed keeps anchors still at the same scale on redraw.
  let seed=87199;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pi=Math.PI*2;
  for(let y=0,p=0;y<rows;y++)for(let x=0;x<cols;x++,p+=4){
   const r=rgb[p],g=rgb[p+1],b=rgb[p+2];
   const weight=1-(.25*r+.64*g+.11*b)/255;
   const u=(x+.5)/cols,v=(y+.5)/rows;
   const edge=Math.min(1,Math.min(u,1-u,v,1-v)*14);
   if(rgb[p+3]<128||noise()>edge*(.045+weight*5))continue;
   const layer=noise(),dust=layer>.89;
   const ctx=planes[layer<.48?0:layer<.73?1:layer<.9?2:3];
   const scatter=(dust?(fine?3.4:5):.6)+(1-edge)*6;
   const ox=step*(x+.5+(noise()-.5)*scatter),oy=step*(y+.5+(noise()-.5)*scatter);
   const radius=step*(.29+.29*noise()+weight*.115)*(dust?.65:1);
   ctx.fillStyle='rgb('+r+','+g+','+b+')';
   ctx.globalAlpha=(fine?.96:.86)*edge*Math.min(1,.35+weight*5);
   ctx.beginPath();ctx.arc(ox,oy,radius,0,pi);ctx.fill();
  }
  rgb.fill(0);
  return study;
 }
 window.AydewPoints=Object.freeze({build});
})();
