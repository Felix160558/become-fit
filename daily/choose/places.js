/* Location is a separate, optional action. No geolocation API, persistent address
   or automatic third-party requests. Do not put a landmark in a plan body. */
(function(){
'use strict';
const enabled=document.querySelector('meta[name="aydew-nearby"]')?.content==='amap';
const kind={hair:'理发店',move:'健身房'};
const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el};
function askAbout(module,a){
 if(module==='move')return a.window==='night'?'先确认晚间开放时间和单次体验费用。':
  a.focus?'先问力量区能否单次体验。':'先问能否单次体验和场地开放时间。';
 if(a.side==='glass')return '先看看戴眼镜、修过两侧的公开作品。';
 if(a.texture==='wave'||a.aim==='curl')return '先找保留自然卷、没有烫发的作品。';
 if(a.aim==='part')return '先看看和你露额程度相近的分缝作品。';
 if(a.aim==='lift')return '先看看不用烫发就能打理的蓬松发型。';
 return a.cut==='trim'?'先确认能否保留长度，只修两侧。':'先看看相似发质和长度的作品。';
}
function html(module,facts){
 const title='附近的'+kind[module];
 return '<details class="near" name="guide"><summary>'+title+'</summary><div data-site="'+module+'">'+
  '<p>'+askAbout(module,facts)+'</p>'+
  '<div class="regions"><input aria-label="城市" maxlength="24" autocomplete="off" placeholder="城市"><input aria-label="地标或商圈" maxlength="24" autocomplete="off" placeholder="地标或商圈"></div>'+
  '<p class="place-info">'+(enabled?'查询才向高德发送城市和地标，无需门牌。':'打开高德才发送城市和地标，无需门牌。')+'</p>'+
  (enabled?'<button class="glass query">查询附近</button>':'<a class="glass map-target" aria-disabled="true" rel="noopener noreferrer" target="_blank">在高德地图查找 ↗</a>')+
  '<div class="site-data" aria-live="polite"></div></div></details>';
}
function url(city,keyword){
 const u=new URL('https://uri.amap.com/search');
 u.search=new URLSearchParams({keyword,city,view:'list',src:'AYDEW',callnative:'0'});
 return u.href;
}
function get(d){
 const [city,area]=Array.from(d.querySelectorAll('input'),i=>i.value.trim());
 const module=d.dataset.site;
 if(![city,area].every(x=>/^[\p{Script=Han}a-zA-Z· ]{2,24}$/u.test(x)&&!/(?:门牌|单元|栋|幢|弄|号楼|室$)/.test(x))||area===city||!Object.hasOwn(kind,module))return null;
 return {city,area,module,purpose:'aydew-map-1'};
}
function link(city,q,label){
 const a=text('a',label);a.rel='noopener noreferrer';a.target='_blank';a.href=url(city,q);return a;
}
let current;
function cancel(){current?.abort();current=null}
document.addEventListener('input',e=>{
 const d=e.target.closest('[data-site]');if(!d)return;
 cancel();
 const query=d.querySelector('.query');if(query)query.disabled=false;
 d.querySelector('.site-data').replaceChildren();
 const a=d.querySelector('.map-target');if(!a)return;
 const v=get(d);
 a.setAttribute('aria-disabled',String(!v));
 if(v)a.href=url(v.city,v.area+' '+kind[v.module]);else a.removeAttribute('href');
});
document.addEventListener('click',async e=>{
 const d=e.target.closest('[data-site]');if(!d||!e.target.closest('.query,.map-target'))return;
 const data=get(d),out=d.querySelector('.site-data');
 if(!data){e.preventDefault();out.textContent='请填写城市和附近的公共地标。';return}
 if(!enabled)return;
 const button=d.querySelector('.query');if(button.disabled)return;
 cancel();
 const control=current=new AbortController();const timer=setTimeout(()=>control.abort(),10000);
 out.textContent='正在查附近的'+kind[data.module]+'…';button.disabled=true;
 try{
  const r=await fetch('/api/aydew/places',{method:'POST',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'strict-origin',
   headers:{'Content-Type':'application/json'},signal:control.signal,body:JSON.stringify(data)});
  if(!r.ok)throw Error('map');
  const a=await r.json();
  if(!d.isConnected||current!==control)return;
  if(a.state==='ambiguous'){out.textContent='这个地标还不够明确，请换一个附近的商场或地铁站。';return}
  if(a.state!=='ready'||!Array.isArray(a.places))throw Error('map');
  out.textContent=a.places.length?'距地标的直线距离 · 高德地图':'附近暂未查到合适的结果。';
  for(const x of a.places.slice(0,3)){
   if(!x||typeof x.name!=='string'||typeof x.address!=='string'||!Number.isInteger(x.distance)||x.distance<0||x.distance>3000)continue;
   const el=link(data.city,x.name+' '+x.address,'');
   const dist=x.distance<1000?Math.max(10,Math.round(x.distance/10)*10)+' 米':(x.distance/1000).toFixed(1)+' 公里';
   el.append(text('b',x.name),text('small','约 '+dist+(x.address?' · '+x.address:'')));out.append(el);
  }
 }catch{
  if(!d.isConnected||current!==control)return;
  out.textContent='暂时查不到门店。';out.append(link(data.city,data.area+' '+kind[data.module],'在高德地图查找 ↗'));
 }finally{clearTimeout(timer);if(current===control){button.disabled=false;current=null}}
});
window.AydewPlaces=Object.freeze({html,cancel});
})();
