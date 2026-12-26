// Summit light. Absolute time, no timers, listeners or external resources.
window.SummitLight = function (canvas, seed = 1, all = false) {
  const c = canvas.getContext('2d');
  let state = seed >>> 0;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const {sin, cos, PI, min, max, pow} = Math;
  function smooth(a, b, x) {
    const u = min(1, max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  function sprite(stops) {
    const s = document.createElement('canvas');
    s.width = s.height = 128;
    const g = s.getContext('2d'), glow = g.createRadialGradient(64,64,0,64,64,64);
    for (const [p, a] of stops) glow.addColorStop(p, 'rgba('+a+')');
    g.fillStyle = glow;
    g.fillRect(0, 0, 128, 128);
    return s;
  }
  const light = sprite([[0,'255,255,248,1'],[.14,'255,253,224,1'],[.24,'255,223,154,.88'],[.41,'255,186,99,.29'],[1,'255,160,56,0']]);
  const mist = sprite([[0,'255,246,210,1'],[.19,'255,214,138,.60'],[.44,'255,177,87,.23'],[1,'255,151,54,0']]);
  function shine(img,x,y,w,h,a) {
    if(a < .005) return;
    c.globalAlpha = min(1,a);
    c.drawImage(img,x-w,y-h,w*2,h*2);
  }

  // Petal coordinates are shared by the translucent folds and the dust.
  const petals = [0,-1,1,-2,2,-3,3,-.5,.5,-1.5,1.5].map((k,i)=>({
    angle:k*(i<7?.47:.58), length:i<7?124-5*Math.abs(k):84,
    width:i<7?28:23, delay:Math.abs(k)*.012+(i<7?0:.038)
  }));
  const dust = Array.from({length:428}, (_, i) => {
    const lane = i%4, depth = rand();
    return {
      lane, birth:rand()*.16-.065, phase:rand()*PI*2,
      width:(rand()+rand()-1)*(i%5?19:88), height:(rand()-.5)*54,
      petal:petals[i%petals.length], u:rand(), side:(rand()<.5?-1:1)*(i%4?1:rand()),
      size:depth>.963?11+rand()*16:1.8+rand()**2*5.2, soft:depth>.963,
      power:depth>.963?.15+rand()*.24:.44+rand()*.56,
      drift:rand()-.5, rise:rand(), release:rand()*.16, life:rand()*.13
    };
  });
  // The last check across both lists adds a high, cool trail above the blossom.
  const frost=all?sprite([[0,'255,255,255,1'],[.2,'196,244,255,.84'],[.47,'121,198,255,.28'],[1,'92,180,233,0']]):null;
  const stars=Array.from({length:all?222:0},(_,i)=>({
    phase:rand()*2*PI,u:rand(),blur:rand()**3,off:(rand()+rand()-1)*(i%4?9:39),
    depth:rand(),bias:rand()-.5,side:i%2?1:-1
  }));
  function stream(t,edge){
    if(!all||t<.39||t>.97)return;
    const head=smooth(.39,.75,t),tail=smooth(.57,.96,t);
    for(const s of stars){
      const a=smooth(s.u-.07,s.u+.03,head)*smooth(s.u+.22,s.u,tail)*smooth(.96,.76,t);
      if(a<.012)continue;
      const q=s.u,f=smooth(.60,.93,t),v=1/(1-.2*(s.depth-.5));
      const x=s.side*(q*(edge+30)+s.off*(.34+f)+f*s.bias*87)*v;
      const y=(-31-142*Math.sin(q*2.21)+s.off+15*s.side*q-57*f*s.depth)*v;
      const r=(1.4+3.6*s.blur)*v;
      const strength=a*(.35+.45*s.depth)*(.8+.2*Math.cos(t*14+s.phase));
      shine(s.depth>.36?frost:light,x,y,r,r,strength);
      if(s.blur>.82&&s.depth>.4){
        shine(frost,x,y,1.65,10,strength*.66);
        shine(frost,x,y,7,1.35,strength*.68);
      }
    }
  }
  let width, height, scale, dead = false;
  function draw(t) {
    if(dead) return;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!w || !h) return;
    const d=min(window.devicePixelRatio||1,2,Math.sqrt(1600000/(w*h)));
    if(w!==width || h!==height || d!==scale) {
      width=w; height=h; scale=d;
      canvas.width=Math.round(w*d); canvas.height=Math.round(h*d);
    }
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,canvas.width,canvas.height);
    if(!(t>0 && t<1)) return;
    const unit=min(w/390,h/730), edge=w/(2*unit), ground=h*.655/unit;
    c.setTransform(d*unit,0,0,d*unit,w*d*.5,h*d*.345);
    c.globalCompositeOperation='lighter';
    stream(t,edge);
    const flash=smooth(.248,.353,t)*smooth(.48,.353,t);
    const ember=smooth(.04,.32,t)*smooth(.94,.52,t);
    shine(mist,0,0,134+flash*95,110+flash*77,.48*ember+.29*flash);
    shine(mist,0,0,201,6+flash*7,.33*ember+.47*flash);
    shine(light,0,0,38+flash*39,36+flash*36,ember);
    for(const p of petals) {
      const age=t-p.delay;
      const open=1-pow(1-smooth(.307,.576,age),1.4);
      p.a=p.angle*(.32+.68*open+.11*smooth(.49,.74,age));
      p.s=sin(p.a); p.c=cos(p.a);
      p.l=p.length*(open+.16*smooth(.50,.78,age));
      p.b=p.width*open;
      const alpha=smooth(.315,.44,age)*smooth(.698,.507,age);
      if(alpha<.005) continue;
      c.save();
      c.rotate(p.a);
      const fill=c.createLinearGradient(-p.b,0,p.b,0);
      fill.addColorStop(0,'rgba(255,199,119,.54)');
      fill.addColorStop(.35,'rgba(255,197,110,.11)');
      fill.addColorStop(.65,'rgba(255,201,124,.025)');
      fill.addColorStop(1,'rgba(255,227,163,.46)');
      c.fillStyle=fill;
      c.globalAlpha=alpha;
      c.beginPath(); c.moveTo(0,0);
      c.bezierCurveTo(-p.b,-.38*p.l,-p.b,-.65*p.l,0,-p.l);
      c.bezierCurveTo(p.b,-.65*p.l,p.b,-.38*p.l,0,0);
      c.fill();
      c.strokeStyle='rgba(255,236,183,.65)'; c.lineWidth=.65;
      c.stroke();
      shine(mist,0,-p.l,p.b*.8,p.b*.8,.40*alpha);
      shine(light,0,-p.l,5,5,.97*alpha);
      c.restore();
    }
    for(const m of dust) {
      const q=smooth(m.birth,.312+.38*m.birth,t);
      let a=m.power*smooth(0,.065,t)*smooth(m.birth,m.birth+.051,t)*smooth(.991-m.life,.702,t);
      if(a<.005) continue;
      let x,y;
      if(q<1) {
        const r=1-q, sign=m.lane%2?-1:1;
        const twist=4.95*q+(m.lane>1?1.29:-.46);
        x=(sign*edge*(.768+.138*sin(twist))+m.width)*Math.sqrt(r);
        y=(ground*(m.lane>1?.54:1.08)+m.height)*r - 79*sin(PI*q);
        x+=sign*25*sin(2*PI*q)*sin(PI*q);
        a*=.74+.26*cos(twist);
      } else {
        const p=m.petal, u=m.u;
        const unfold=smooth(.302,.39,t);
        const fade=smooth(.509+m.release,.891+m.release*.53,t);
        const spread=1+fade*1.54;
        const v=p.l*u*spread;
        const b=p.b*m.side*3*u*(1-u)+m.width*(.075+.032*cos(m.phase));
        x=(v*p.s+b*p.c)*unfold+fade*(m.drift*389+79*sin(m.phase+fade*2));
        y=(-v*p.c+b*p.s)*unfold+fade*(175-346*m.rise+38*cos(m.phase+fade*2));
        a*=.68+.21*cos(m.phase+7*t)+.27*smooth(.59,.82,t);
      }
      a*=1-.98*smooth(.25,.304,t)*smooth(.437,.35,t);
      if(y>0) a*=1-smooth(ground*.16,ground*.23,y)*smooth(edge*.83,edge*.56,Math.abs(x));
      const size=m.size*(1+.12*sin(m.phase+t*7));
      shine(m.soft?mist:light,x,y,size,size,a);
    }
    c.globalAlpha=1;
    c.globalCompositeOperation='source-over';
  }
  function destroy(){
    dead=true;
    canvas.width=canvas.height=0;
    light.width=mist.width=0;
    if(frost)frost.width=0;
    stars.length=0;
    dust.length=0;
  }
  return {draw,destroy};
};
