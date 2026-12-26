/* Both buttons share a fixed public URL. Never inspect the current URL or user data. */
(() => {
'use strict';
const button=document.getElementById('invite');
if(!button||button.hidden)return;
const url='https://felix160558.github.io/become-fit/?try=20';
let reset;
button.addEventListener('click',async()=>{
 if(window.aydewInviting)return;
 window.aydewInviting=true;
 try{
  if(typeof navigator.share==='function'){
   try{
    await navigator.share({url,title:'AYDEW · 遇见更好的自己'});
    return;
   }catch(e){if(e.name==='AbortError')return}
  }
  try{
   await navigator.clipboard.writeText(url);
   clearTimeout(reset);
   button.setAttribute('aria-live','polite');
   button.textContent='链接已复制';
   reset=setTimeout(()=>{button.textContent='邀请朋友'},2600);
  }catch{
   window.prompt('复制这条公开体验链接给朋友',url);
  }
 }finally{window.aydewInviting=false}
});
})();
