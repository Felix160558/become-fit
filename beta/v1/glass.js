// AYDEW · shared press feedback in the studio, dialogs and daily document.
// No action is queued here. A picker, navigation or check happens on its own click.
(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const running=new Map();
  const duration=1000;
  function clear(button){
    const item=running.get(button);
    if(!item)return;
    running.delete(button);
    item.watch?.disconnect();
    clearTimeout(item.timeout);
    item.effect.cancel();
    item.layer.remove();
    if(item.positioned)button.classList.remove('ay-seat');
  }
  function reset(){for(const b of running.keys())clear(b)}
  function press(e){
    if(reduce.matches || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)return;
    const key=e.type==='keydown';
    if(key && (e.repeat || !['Enter',' '].includes(e.key)))return;
    if(e.type==='pointerdown' && (e.button!==0 || !e.isPrimary))return;
    const button=e.target.closest?.('button,a[href],summary,[role=button]');
    // The entrance and photo actions have their own image-refraction layers.
    if(!button || button.matches('.ay-enter,.photo-actions button,:disabled,[aria-disabled=true],#film,#finale,#summit-close') ||
       button.closest('[inert],[hidden]') || (key && e.key===' ' && button.matches('a')))return;
    if(e.type==='click' && running.has(button))return;
    clear(button);
    const rect=button.getBoundingClientRect();
    if(!rect.width || !rect.height)return;
    const center=key || e.type==='click';
    const unit=n=>Math.min(.98,Math.max(.02,n));
    const x=center ? .5 : unit((e.clientX-rect.left)/rect.width);
    const y=center ? .5 : unit((e.clientY-rect.top)/rect.height);
    shine(button,rect,x,y,e.pointerId,performance.now());
  }
  function shine(button,rect,x,y,pointer,started){
    const s=getComputedStyle(button),positioned=s.position==='static';
    if(positioned)button.classList.add('ay-seat');
    const layer=document.createElement('ay-glass');
    layer.setAttribute('aria-hidden','true');
    layer.className='ay-caustic';
    const radius=s.borderTopLeftRadius==='0px'? Math.min(22,rect.height/2)+'px':'inherit';
    Object.assign(layer.style,{display:'block',position:'absolute',inset:'0',overflow:'hidden',contain:'paint',
      zIndex:'3',borderRadius:radius,pointerEvents:'none',userSelect:'none'});
    // Small indicators have deliberately larger hit targets than their artwork.
    if(button.matches('.check'))Object.assign(layer.style,{inset:'0 0 0 auto',width:'29px',height:'29px',margin:'auto',borderRadius:'50%'});
    if(button.matches('.tick'))Object.assign(layer.style,{width:'24px',height:'24px',margin:'auto',borderRadius:'50%'});
    if(button.matches('.dots button')){
      Object.assign(layer.style,{width:'20px',height:'20px',margin:'auto',borderRadius:'50%',
        transform:'translateX('+(button.matches(':first-child')?1:-1)*Math.min(12,rect.width/2-10)+'px)'});
    }
    const glint=document.createElement('i');
    const ax=(100*x)+'%',ay=(100*y)+'%';
    // Reflection on the near rim, a weaker counter-reflection and a soft lens.
    glint.style.cssText='all:initial;display:block;pointer-events:none;position:absolute;inset:0;border-radius:inherit';
    const w=parseFloat(layer.style.width)||rect.width;
    const north=Math.min(98,w*.45),south=Math.min(96,w*.40);
    glint.style.background=`radial-gradient(ellipse 88px 54px at ${ax} ${ay},#ffffff30,transparent 84%),
      radial-gradient(ellipse ${north}px 15% at ${ax} 1%,#fff,#fff9 39%,transparent),
      radial-gradient(ellipse ${south}px 18% at ${100-x*100}% 100%,#fff,#fff5 44%,transparent)`;
    glint.style.boxShadow='inset 0 1px 1px #fffe,inset 0 -1px 1px #fffe,inset 0 -3px 5px #0002,inset 0 2px 5px #0001';
    layer.append(glint);
    button.append(layer);
    const dx=(x-.5)*Math.min(16,rect.width*.084),dy=(y-.5)*6;
    // The daily sheet also uses these in the two reflected edges.
    layer.style.setProperty('--ax',ax);
    layer.style.setProperty('--ay',ay);
    layer.style.setProperty('--glide',dx+'px');
    const elapsed=performance.now()-started;
    const options={duration,delay:-elapsed,easing:'linear'};
    const ease='ease-in-out';
    glint.animate([
      {transform:`translate(${dx}px,${dy}px) scale(1.074,1.13)`,easing:ease},
      {transform:`translate(${-.6*dx}px,1px) scale(1.052,1.055)`,offset:.22,easing:ease},
      {transform:`translate(${.22*dx}px,-.5px) scale(1.026,1.094)`,offset:.49,easing:ease},
      {transform:'none'}
    ],options);
    const effect=layer.animate([{opacity:.76},{opacity:1,offset:.13},{opacity:.89,offset:.42},
      {opacity:.67,offset:.68},{opacity:0}],{...options,fill:'forwards'});
    const timeout=setTimeout(()=>clear(button),duration+150-elapsed);
    // Only continue across redraws of a control with the same key.
    let scope,attr;
    if(button.dataset.action){
      scope=button.closest('dialog,#home');attr='data-action';
    }else if(button.dataset.do==='compare'){
      scope=button.closest('#scene');attr='data-do';
    }else if(/^(day|tick)\./.test(button.dataset.go||'')){
      scope=button.closest('#view');attr='data-go';
    }
    const item={layer,positioned,effect,pointer,timeout,scope,attr,x,y,started};
    running.set(button,item);
    // A saved task repaints #home or #view after its transaction, after click.
    // Watch that container's own children only for the rest of this press.
    if(scope && button.matches('[data-action^="markWeek:"],[data-go^="tick."]')){
      item.watch=new MutationObserver(()=>resume(button));
      item.watch.observe(scope,{childList:true});
    }
    effect.onfinish=effect.oncancel=()=>{if(running.get(button)?.layer===layer)clear(button)};
  }
  // A check, day change or photo comparison may redraw the view. Continue the
  // gesture only on the matching button in that same view, never on a new page.
  function resume(button){
    const item=running.get(button);
    if(!item?.scope || button.isConnected || reduce.matches)return;
    clear(button);
    const {scope,attr,x,y,pointer,started}=item;
    if(!scope.isConnected || scope.matches('dialog:not([open])') || performance.now()-started>=duration)return;
    const key=CSS.escape(button.getAttribute(attr));
    const next=scope.querySelector('button['+attr+'="'+key+'"]:enabled');
    if(!next || running.has(next) || next.closest('[inert],[hidden]'))return;
    const box=next.getBoundingClientRect();
    if(box.width && box.height)shine(next,box,x,y,pointer,started);
  }
  window.addEventListener('click',e=>{
    resume(e.target.closest?.('button[data-action],button[data-go],button[data-do]'));
  },{passive:true});
  const opts={capture:true,passive:true};
  for(const name of ['pointerdown','keydown','click'])document.addEventListener(name,press,opts);
  document.addEventListener('pointercancel',e=>{
    for(const [b,item] of running)if(item.pointer===e.pointerId)clear(b);
  },opts);
  window.addEventListener('pagehide',reset);
  window.addEventListener('blur',reset);
  reduce.addEventListener?.('change',()=>{if(reduce.matches)reset()});
})();
