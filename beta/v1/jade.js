'use strict';
// AYDEW · 琢玉. The optical motion has its own clock. The numeric progress
// label and final reveal remain under the control of the real receipt.
window.AydewJade=(()=>{
 const tau=2*Math.PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const ease=v=>(v=clamp(v),v*v*(3-2*v));
 function seeded(s){
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
 }
// Brilliant cut. Intersect 48 supporting planes to make a closed solid.
 // Every face shares its rim with its neighbours, even during polishing.
 function stone(){
  const planes=[],data=[];
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const scale=(a,s)=>a.map(v=>v*s),add=(a,b)=>a.map((x,i)=>x+b[i]);
  const norm=a=>scale(a,1/Math.hypot(...a));
  const mix=(a,b,t=.5)=>a.map((x,i)=>x+t*(b[i]-x));
  const facet=n=>{
   if(!planes.some(p=>dot(p,n)>.999999))planes.push(n);
  };
  for(const [l,m,s] of [[.873,.409,.254]]){
   for(const axes of [[l,m,s],[l,s,m],[m,l,s],[m,s,l],[s,m,l],[s,l,m]]){
    for(let i=0;i<8;i++)facet(norm(axes.map((x,j)=>i&(1<<j)?x:-x)));
   }
  }
  const radius=.929;
  for(const n of planes){
   const axis=norm(cross(n,Math.abs(n[1])>.92?[0,0,1]:[0,1,0]));
   const up=cross(n,axis),center=scale(n,radius);
   let edges=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(center,add(scale(axis,a),scale(up,b))));
   for(const divider of planes){
    if(divider===n)continue;
    const clipped=[];
    edges.forEach((x,i)=>{
     const y=edges[(i+1)%edges.length];
     const a=dot(x,divider)-radius,b=dot(y,divider)-radius;
     if(a<=0)clipped.push(x);
     if((a>0)!==(b>0))clipped.push(mix(x,y,a/(a-b)));
    });
    edges=clipped;
   }
   function patch(x,y,z,depth){
    if(!depth){
     for(const v of [x,y,z])data.push(...v,...n);
     return;
    }
    const a=mix(x,y),b=mix(y,z),c=mix(z,x);
    patch(x,a,c,depth-1);patch(a,y,b,depth-1);patch(c,b,z,depth-1);patch(a,b,c,depth-1);
   }
   edges.forEach((a,i)=>{
    const b=edges[(i+1)%edges.length];
    if(Math.hypot(...add(a,scale(b,-1)))>.00001)patch([...center,1],[...a,0],[...b,0],2);
   });
  }
  return new Float32Array(data);
 }
 const vertex=`
 attribute vec4 raw;
 attribute vec3 facet;
 uniform float polish,angle,nod;
 varying vec3 loc,plane;
 varying mat3 rot;
 varying float lip;
 void main(){
  float c=cos(angle),s=sin(angle),k=cos(nod),m=sin(nod);
  mat3 ry=mat3(c,0.,s, 0.,1.,0., -s,0.,c);
  mat3 rx=mat3(1.,0.,0., 0.,k,m, 0.,-m,k);
  float tilt=.26+.1*sin(angle*.76);
  mat3 rz=mat3(cos(tilt),sin(tilt),0.,-sin(tilt),cos(tilt),0.,0.,0.,1.);
  rot=rz*rx*ry;
  loc=mix(raw.xyz,normalize(raw.xyz),polish);plane=facet;lip=raw.w;
  vec3 spot=rot*loc;
  gl_Position=vec4(spot.xy*.844,-spot.z*.61,1.);
 }`;

const fragment=`
 precision highp float;
 varying vec3 loc,plane;
 varying mat3 rot;
 varying float lip;
 uniform float polish,t,glory;
 uniform sampler2D grain;
 float noise3(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;
  vec2 g=texture2D(grain,(uv+.5)/256.).rg;
  return mix(g.x,g.y,f.z);
 }
 float silk(vec3 p){
  return noise3(p)*.49+noise3(p.zyx*2.13+.61)*.3+noise3(p.yzx*4.37+4.73)*.15+noise3(p*9.1)*.06;
 }
 float soft(float d,float r){float x=d/r;return 1./(1.+x*x);}
 float strip(float d,float r){return 1.-smoothstep(r*.88,r*1.04,abs(d));}
 // Directions in object space share the same symmetry as the cut mesh.
 // The support point is evaluated analytically, independent of texture size.
 vec3 insideNormal(vec3 point){
  vec3 u=normalize(point),v=abs(u);
  vec3 hi=step(v.yzx,v)*step(v.zxy,v);
  vec3 low=step(v,v.yzx)*step(v,v.zxy);
  vec3 N=normalize(vec3(.409)+.464*hi-.155*low);
  return normalize(mix(N*sign(u),u,polish));
 }
 vec3 studio(vec3 d){
  vec3 sea=vec3(.035,.178,.225),sky=vec3(.72,.925,1.07);
  vec3 color=mix(sea,sky,smoothstep(-.72,.95,d.y));
  float k=d.y+.34*d.x+.12*d.z;
  float glint=sin(5.2*d.x+4.3*d.y+3.9*d.z+.11*t);
  float streak=soft(k-.011-.085*glint,.031)+.55*soft(k-.12+.052*glint,.073);
  color+=streak*vec3(.51,.74,.76);
  color+=vec3(1.05,1.,.884)*soft(d.x+.68-.13*d.z,.038)*soft(d.y-.09,.35);
  float sun=soft(k-.045,.085)*smoothstep(-.11,.03,-d.x);
  float sail=soft(k-.28,.054)*smoothstep(.0,.54,d.z);
  float slit=strip(k-.394,.012)*smoothstep(.10,.65,d.z);
  float silk=soft(d.x+.19*d.z-.53,.062)*smoothstep(-.82,.26,d.y);
  float bounce=soft(d.y-.14*d.x+.58,.126)*smoothstep(-.92,.73,d.x);
  float black=soft(d.x-.23*d.y+.36,.174)*smoothstep(-.79,.17,-d.z);
  color*=1.-.93*black;
  color+=vec3(1.,.74,.41)*sun*2.4;
  color+=vec3(1.,.98,.91)*(sail*1.94+slit*2.8);
  color+=vec3(.85,.973,1.)*(silk*1.66+bounce*.9);
  color+=vec3(1.,.978,.903)*pow(max(0.,dot(d,normalize(vec3(-.6,.62,.43)))),130.)*4.;
  return color;
 }
 void main(){
  vec3 sphere=normalize(loc);
  float bevel=1.-smoothstep(.0,.035,lip);
  vec3 cut=normalize(mix(plane,sphere,polish+bevel*(1.-polish)*.44));
  vec3 N=rot*cut,eye=vec3(0.,0.,1.),P=rot*loc;
  float F=clamp(N.z,.0,1.);
  vec3 D=refract(-eye,N,1./1.558)*rot;
  vec3 S=sphere;
  vec3 through=vec3(0.);
  float remain=1.,path=0.;
  vec3 ray=D;
  // Follow transmission and internal reflection between opposing facets.
  for(int i=0;i<3;i++){
   float distanceInside=clamp(-2.*dot(S,ray),.01,2.);
   S=normalize(S+ray*distanceInside);
   path+=distanceInside;
   vec3 face=insideNormal(S);
   float a=clamp(dot(ray,face),0.,1.);
   vec3 exitRay=refract(ray,-face,1.558);
   float escape=smoothstep(.755,.8,a);
   vec3 gaze=rot*normalize(mix(reflect(ray,face),exitRay,escape));
   vec3 glass=exp(-vec3(.824,.241,.256)*path);
   vec3 energy=studio(gaze);
   vec3 prism=normalize(gaze+.023*rot*face);
   energy.rb=mix(energy.rb,studio(prism).rb,vec2(.055,.43));
   float weight=remain*(.12+.81*escape);
   through+=energy*glass*weight;
   remain-=weight;
   ray=reflect(ray,face);
   if(remain<.036)break;
  }
  through+=remain*vec3(.016,.122,.176);
  float m=silk(loc*2.3+vec3(1.6,4.1,-1.));
  vec3 q=loc+D*(.69+.18*m);
  float thread=silk(q*vec3(3.,6.2,2.8)+1.8*m);
  float field=dot(q,vec3(-.41,.83,.34))+.64*(m-.52)+.32*(thread-.48);
  float mineral=soft(field-.13,.023)+.54*soft(field-.20,.008)+.11*soft(field+.42,.007);
  float wisps=smoothstep(.37,.76,thread)*(.55+.45*m);
  vec3 body=mix(vec3(.019,.235,.26),vec3(.336,.866,.706),smoothstep(.18,.82,m));
  body+=vec3(.61,.79,.65)*(mineral*.33+.26*wisps);
  float farlight=smoothstep(.05,.97,dot(P,vec3(.28,-.84,.27)));
  body+=vec3(.29,.46,.26)*farlight;
  float cloud=silk(q*3.46+vec3(2.17*m));
  vec3 color=mix(through,body,.284+.198*polish);
  vec3 axis=normalize(vec3(-.59,.72,.25));
  float lightwell=dot(P,axis)+.65*(cloud-.52);
  color+=vec3(.206,.322,.294)*smoothstep(-.27,.9,lightwell)*(.38+.40*thread);
  color+=vec3(.13,.29,.192)*soft(field-.27,.148)*smoothstep(.22,.68,cloud);
  color+=vec3(.211,.30,.208)*soft(field+.14,.048)*smoothstep(.11,.91,thread);
  color+=vec3(.024,.042,.048)*(.5+.5*sin(.67*t+noise3(3.*loc)*2.5));
  color+=vec3(.081,.151,.106)*farlight*(.37+cloud);
  color+=vec3(.71,.927,.83)*(.36+.64*cloud)*soft(lightwell+.52,.09)*(.055+.091*polish);
  vec3 reflectRay=reflect(-eye,N);
  vec3 env=studio(reflectRay);
  float narrow=soft(reflectRay.x+.37*reflectRay.y-.713,.026)*soft(reflectRay.y+.11,.52);
  float pale=soft(reflectRay.y-.17*reflectRay.x-.32,.074)*soft(reflectRay.x+.67,.52)*smoothstep(-.1,.6,reflectRay.z);
  float rim=pow(1.-F,3.4),fres=.094+.76*rim;
  color=mix(color,env,fres);
  color+=vec3(.51,.71,.75)*(narrow*.44+pale*.43);
  float gloss=soft(reflectRay.y-.49+.28*reflectRay.x,.016)*soft(reflectRay.x+.32,.312)*smoothstep(.0,.44,reflectRay.z);
  float glassEdge=soft(F-.18,.051)*(.5+.5*sin(3.35*P.x+3.47*P.y));
  color+=vec3(.66,.875,.88)*glassEdge*.48;
  color+=vec3(.953,1.,.991)*gloss*(.52+.48*polish);
  float key=pow(max(0.,dot(reflectRay,normalize(vec3(-.83,.58,.28+.17*sin(.75*t))))),168.);
  color+=vec3(1.,.89,.58)*key*1.85;
  float light=.48+.52*sin(dot(reflectRay,vec3(5.,-3.,.25))+.42*t);
  color+=vec3(.40,.685,.69)*bevel*(1.-polish)*(.083+.42*light);
  color+=vec3(.41,.70,.65)*rim;
  color+=vec3(.32,.73,.63)*soft(F-.32,.088)*farlight;
  float fine=noise3(loc*65.+vec3(thread));
  float sand=noise3(loc*156.2+vec3(m));
  float gold=dot(loc,vec3(-.6,.88,.21))+.71*(m-.46)+.17*(noise3(loc*6.1)-.44)+.014*(fine-.4);
  float leaf=soft(gold,.0043)*smoothstep(.24,.56,thread)+.42*soft(gold+.305,.0029)*smoothstep(.21,.73,m);
  float fleck=smoothstep(.67,.882,fine)*soft(gold,.047)*(.5+.65*sand);
  color=mix(color,vec3(1.13,.81,.41),clamp(leaf+fleck,0.,1.));
  color+=vec3(1.,.84,.37)*pow(fine,10.)*soft(gold,.03)*1.15;
  color+=vec3(1.,.68,.29)*pow(max(0.,dot(P,normalize(vec3(-1.,.52,.1)))),15.)*.74;
  color+=vec3(.62,.99,.90)*soft(P.y-.41*P.x-1.36*sin(.97*t-.68),.032)*(.04+.13*rim);
  color=pow(max(vec3(.0),color),vec3(.93));
  // Roll off high luminance gradually so the small polished edges stay visible.
  color=vec3(1.)-exp(-1.17*color);
  color=pow(max(color,vec3(0.)),vec3(1.34))*1.366;
  color+=vec3(.135,.261,.20)*rim+.126*bevel*light*(1.-polish);
  color+=vec3(.17,.196,.159)*soft(F-.24,.044)*(.5+.5*sin(P.x*4.4+P.y*4.7));
  color+=vec3(.27,.43,.31)*soft(field+.062,.016)*smoothstep(.48,.76,thread)*polish;
  color+=vec3(.34,.32,.22)*(key+gloss*.53+leaf*.72);
  color=mix(color,vec3(dot(color,vec3(.275,.598,.127))),.032);
  color+=vec3(1.,.98,.86)*glory*.91;
  gl_FragColor=vec4(color,1.);
 }`;

 function shaderPair(gl,vertex,fragment){
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(kind);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('jade shader: '+gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('jade link: '+gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
 }
 // A shallow, sunlit floor. Crossed travelling waves move the sunlight
 // into folds. The determinant describes local compression of those rays.
 const lightField=`
 precision highp float;
 varying vec2 screen;
 uniform float seconds;
 uniform float aspect;
 vec3 wave(vec2 p,vec2 k,float phase,float strength){
  vec2 d=normalize(k);
  return vec3(d.x*d.x,d.y*d.y,d.x*d.y)*cos(dot(p,k)+phase)*strength;
 }
 void main(){
  vec2 uv=screen;
  float t=seconds*.48;
  float y=uv.y;
  vec2 p=vec2(uv.x-.5,(y-.39)*aspect)*5.85;
  p/=1.+y*.7;
  p.y*=2.44;
  p.x+=.185*sin(p.y*1.45+.66*t)+.091*cos(2.01*p.x+.59*t);
  p.y+=.28*sin(1.67*p.x-.42*t)+.055*sin(p.x*4.5+p.y*3.+t);
  p+=.031*vec2(sin(7.*p.y-3.8*p.x-.8*t),sin(3.1*p.x+8.2*p.y+.64*t));
  vec3 j=vec3(1.,1.,0.);
  j+=wave(p,vec2(3.34,2.12),.85*t+.6,.65);
  j+=wave(p,vec2(2.56,-4.05),-.96*t-1.5,.57);
  j+=wave(p,vec2(-1.14,-4.7),1.42*t+.1,.48);
  j+=wave(p,vec2(5.97,1.23),1.14*t-.85,.55);
  j+=wave(p,vec2(-6.22,3.21),1.2*t+.71,.42);
  j+=wave(p,vec2(4.7,7.95),1.57*t-1.8,.33);
  j+=wave(p,vec2(5.2,-10.86),-1.55*t+.68,.19);
  j+=wave(p,vec2(10.98,-5.9),1.89*t+2.45,.13);
  float det=(j.x*j.y-j.z*j.z)/(1.+.45*abs(j.x+j.y));
  vec2 folds=p+vec2(.27*j.z+.09*j.x,.16*j.y+.08*j.z);
  vec2 sides=vec2(folds.x*.94-.45*folds.y,folds.y+.58*folds.x);
  float a=sin(2.23*sides.x+.76*t+.14*sin(p.y*4.8+.72*t));
  float b=sin(2.16*sides.y-.83*t+.22*cos(p.x*3.1-t));
  float rate=abs(a*b)+.035*(1.-abs(a+b));
  float core=.0019/(rate*rate+.0019);
  float soft=.033/(rate*rate+.033);
  float rim=.0021/((a+.088)*(a+.088)+.0021)+.0031/((b+.128)*(b+.128)+.0031);
  float caustic=(.77*core+.225*soft)*(.80+.20*sin(p.x*2.1+p.y*.6-.43*t));
  caustic+=.19*.0015/(.0015+det*det);
  float shade=.52+.19*cos(p.x-.6*t+p.y)+.14*sin(2.*p.y-.8*t)+.12*sin(dot(p,vec2(1.,3.))+.63*t);
  vec3 deep=mix(vec3(.675,.85,.87),vec3(.80,.937,.91),shade);
  vec3 sand=mix(deep,vec3(.981,.972,.925),.46+.31*cos(p.x*2.42+p.y*.32+.41*t));
  vec3 water=mix(sand,deep,.28+.22*shade);
  water+=caustic*vec3(.207,.114,.106)+rim*vec3(.063,.019,-.011);
  float center=1.-smoothstep(.06,.43,abs(uv.x-.5));
  float veil=center*smoothstep(.32,.56,y)*(1.-smoothstep(.74,.94,y));
  float alpha=smoothstep(.07,.64,y+.1*(uv.x-.5))*(.81-.62*veil);
  gl_FragColor=vec4(min(vec3(1.),water)*alpha,alpha);
 }`;
 function shallows(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,depth:false,stencil:false,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  const program=shaderPair(gl,`
   attribute vec2 pos;
   varying vec2 screen;
   void main(){
    screen=pos*vec2(.5,-.5)+.5;
    gl_Position=vec4(pos,0.,1.);
   }`,lightField);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const v=gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,2,gl.FLOAT,false,0,0);
  const aspect=gl.getUniformLocation(program,'aspect'),tick=gl.getUniformLocation(program,'seconds');
  return {
   paint(t){
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(aspect,canvas.height/canvas.width);gl.uniform1f(tick,t);
    gl.drawArrays(gl.TRIANGLES,0,3);
   },
   release(){gl.deleteProgram(program);gl.deleteBuffer(buffer)}
  };
 }
 function crystal(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,stencil:false,powerPreference:'low-power'});
  if(!gl)return null;
  const program=shaderPair(gl,vertex,fragment);
  const mesh=stone(),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  ['raw','facet'].forEach((name,i)=>{
   const k=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,i?3:4,gl.FLOAT,false,28,i*16);
  });
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  const rnd=seeded(888),noise=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++)noise[4*i]=rnd()*256;
  for(let i=0;i<65536;i++)noise[i*4+1]=noise[4*((((i>>8)+17)&255)*256+((i+37)&255))];
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  const locations=['polish','t','angle','nod','glory'].map(n=>gl.getUniformLocation(program,n));
  return {
   paint(p,t,a,k,g){
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(locations[0],p);gl.uniform1f(locations[1],t);gl.uniform1f(locations[2],a);
    gl.uniform1f(locations[3],k);gl.uniform1f(locations[4],g);
    gl.drawArrays(gl.TRIANGLES,0,mesh.length/7);
   },
   release(){gl.deleteTexture(tex);gl.deleteBuffer(buffer);gl.deleteProgram(program)}
  };
 }
function halo(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  const clear=color.startsWith('#')?color.slice(0,7)+'00':color.slice(0,color.lastIndexOf(','))+',0)';
  light.addColorStop(0,color);light.addColorStop(1,clear);
  c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
 }
 function star(c,x,y,power,r){
  if(power<.03)return;
  c.save();c.translate(x,y);c.globalAlpha=clamp(power);
  halo(c,0,0,r*1.91,'#ffc77486');halo(c,0,0,r*.63,'#fff9dfdf');
  c.fillStyle='#fffff4';
  c.beginPath();
  for(let i=0;i<4;i++){
   c.rotate(Math.PI/2);c.moveTo(0,-r);
   c.quadraticCurveTo(0,0,r*.51,0);c.lineTo(0,0);c.closePath();
  }
  c.fill();c.restore();
 }
 const rnd=seeded(7413);
 const mote=Array.from({length:78},()=>[rnd(),rnd(),rnd(),rnd()]);
 function scenery(c,t,p,cy,release){
  c.save();c.translate(200,cy);
  halo(c,0,0,153,'rgba(85,192,184,.48)');halo(c,-69,-47,102,'#ffdc99ae');
  for(const [a,b,f,w] of mote){
   const d=(t*(.048+f*.04)+a)%1;
   const phase=t*(.64+w*.3)+b*tau*3;
   const ring=(177-92*ease(d)+16*Math.cos(phase)*w)*(1+release*.7);
   const x=Math.sin(phase)*ring,y=ring*Math.cos(phase)*.83-d*22;
   const strength=Math.sin(d*Math.PI)*(.4+.6*Math.sin(f*11+t*2)**2);
   c.globalAlpha=strength*.89;
   c.fillStyle=w>.42?'#cd994c':'#fff';
   c.beginPath();c.arc(x,y,.4+.92*f,0,tau);c.fill();
   if(w<.09)star(c,x,y,strength,1+f*5);
  }
  c.restore();
 }
 function orbit(c,t,p,cy,front,release){
  c.save();c.translate(200,cy);c.rotate(-.28+.19*Math.sin(t*.65)+release*.4);
  const diameter=(133-5*p+6*Math.sin(t*.89))*(1+.86*release);
  const depth=.23+.11*Math.sin(t*.9);
  const path=(a,r,z)=>[Math.cos(a)*r,Math.sin(a)*r*depth+Math.sin(a*2+t)*z];
  const pos=(t*1.31+.8+Math.sin(t*.9)*.19+release*2.2)%tau;
  for(let j=0;j<3;j++){
   const radius=diameter+j*4*Math.cos(t*.84),amp=j*6.1;
   c.beginPath();
   for(let k=0;k<=70;k++){
    const a=(front?0:Math.PI)+Math.PI*k/70;
    const [x,y]=path(a,radius,amp);if(k)c.lineTo(x,y);else c.moveTo(x,y);
   }
   const g=c.createLinearGradient(-diameter,0,diameter,0);
   g.addColorStop(0,'#9c641f44');g.addColorStop(.18,'#e9ac55');g.addColorStop(.34,'#fffdec');
   g.addColorStop(.72,'#fffff7');g.addColorStop(.92,'#f9bb5a');g.addColorStop(1,'#b9865059');
   c.strokeStyle=g;c.globalAlpha=j?.31:.98;c.lineWidth=j?.545:1.02;c.stroke();
  }
  let previous=null;
  for(let k=0;k<70;k++){
   const u=k/70,a=(pos-1.89*u+tau)%tau;
   if((a<Math.PI)!==front){previous=null;continue;}
   const [x,y]=path(a,diameter,0);
   const b=1-u;
   c.globalAlpha=b*b;
   if(previous){
    c.strokeStyle='#fff8d7';c.lineWidth=.21+1.53*b;
    c.lineCap='round';c.beginPath();c.moveTo(...previous);c.lineTo(x,y);c.stroke();
   }
   previous=[x,y];
   if(k%4===1){
    c.fillStyle='#fdc469';c.beginPath();c.arc(x+Math.cos(k*u)*6,y+Math.cos(k+t)*9*u,.86,0,tau);c.fill();
   }
   if(!k)star(c,x,y,1,12+5*Math.sin(t*2.2));
  }
  c.restore();
 }
 function mount(node,quiet){
  const back=node.querySelector('.mist'),front=node.querySelector('.shine'),gem=node.querySelector('.jade');
  const sea=document.createElement('canvas');
  sea.className='shallows';sea.setAttribute('aria-hidden','true');
  node.prepend(sea);
  let water=null;
  function sizeSea(){
   const r=sea.getBoundingClientRect(),scale=Math.min(1.52,650/Math.max(1,r.width),devicePixelRatio||1);
   const w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
   if(sea.width!==w)sea.width=w;
   if(sea.height!==h)sea.height=h;
  }
  let renderer=null,handle=0,last=0,target=0,quality=0,then=0,time=0,ending=null,closed=false,origin=0;
  const ratio=Math.min(2.95,window.devicePixelRatio||1);
  for(const layer of [back,front]){
   layer.width=layer.height=Math.round(400*ratio);
  }
  // Size the optics for the displayed surface, including its optical zoom.
  function sizeStone(){
   const width=(gem.offsetWidth||210)*1.125;
   const pixels=Math.max(378,Math.min(880,2*Math.ceil(width*(window.devicePixelRatio||1)*1.18/2)));
   if(gem.width!==pixels)gem.width=gem.height=pixels;
  }
  sizeStone();
  const a=back.getContext('2d'),b=front.getContext('2d');
  for(const c of [a,b])c.scale(back.width/400,back.height/400);
  if(!quiet){
   try{renderer=crystal(gem)}catch{renderer=null}
   if(renderer){
    try{sizeSea();water=shallows(sea)}catch{water=null}
    if(water)window.addEventListener('resize',sizeSea);
   }
  }
  if(!water)sea.hidden=true;
  const checkSize=window.ResizeObserver?new ResizeObserver(()=>{sizeStone();if(water)sizeSea()}):null;
  if(water)checkSize?.observe(sea);checkSize?.observe(gem);
  function calm(){water=null;sea.hidden=true}
  sea.addEventListener('webglcontextlost',calm);
  function fallback(){renderer=null;node.classList.add('no-gl')}
  if(!renderer)fallback();
  gem.addEventListener('webglcontextlost',fallback);
  function paint(t,q,release=0){
   water?.paint(t);
   const cycle=quiet?0:.5+.5*Math.sin(t*.74);
   const p=ease(q*.98)*.978;
   const glow=ease((release-.23)*1.36);
   const y=179-11*cycle+5*Math.cos(.97*t)-glow*9;
   const zoom=(1+glow*.41)*(1+cycle*.022)*1.085;
   gem.style.transform=`translate(-50%,-50%) translateY(${(y-200)/2.1}%) scale(${zoom})`;
   if(renderer)renderer.paint(p,t,t*.327+.134*Math.sin(t*.9)+p*1.17+glow*.49,.242*Math.sin(t*.74)+p*.427,glow);
   for(const c of [a,b])c.clearRect(0,0,400,400);
   scenery(a,t,p,y,glow);
   orbit(a,t,p,y,false,glow);orbit(b,t,p,y,true,glow);
   star(b,138+14*Math.sin(t*.74),y-64+7*Math.cos(t*.6),.57+.48*Math.sin(2.3*t),14);
   if(glow>.01){
    b.save();b.globalAlpha=glow;halo(b,200,y,177,'#fffce5');b.restore();
   }
   node.style.setProperty('--flare',glow.toFixed(3));
   node.style.setProperty('--drift',String((cycle-.5)*13));
  }
  function step(now){
   if(closed)return;
   if(!node.isConnected)return stop();
   if(document.hidden){last=0;handle=0;return}
   handle=requestAnimationFrame(step);
   if(now-then<(ending!==null?15:31))return;
   const dt=last?Math.min(.09,(now-last)*.001):0;
   then=last=now;
   quality+=(target-quality)*(1-Math.exp(-dt*2.85));
   time+=dt;
   const done=ending===null?0:clamp((now-ending)/655);
   paint(time,quality,done);
  }
  function visible(){
   if(document.hidden){cancelAnimationFrame(handle);handle=0;last=0}
   else if(!handle&&!quiet&&!closed)handle=requestAnimationFrame(step);
  }
  function stop(){
   if(closed)return;
   closed=true;cancelAnimationFrame(handle);
   document.removeEventListener('visibilitychange',visible);
   window.removeEventListener('resize',sizeSea);
   checkSize?.disconnect();
   sea.removeEventListener('webglcontextlost',calm);
   water?.release();sea.width=sea.height=1;sea.remove();
   gem.removeEventListener('webglcontextlost',fallback);
   renderer?.release();
   gem.width=gem.height=front.width=front.height=back.width=back.height=1;
  }
  document.addEventListener('visibilitychange',visible);
  return {update(n){
   target=clamp(n/100);
   if(n<100&&ending!==null){node.classList.remove('complete');ending=null}
   if(n===100&&ending===null){node.classList.add('complete');ending=performance.now()}
   if(!origin){origin=performance.now()||1;quality=target;paint(0,quality);visible()}
   else if(quiet)paint(0,target,0);
  },stop};
 }
 return Object.freeze({mount});
})();
