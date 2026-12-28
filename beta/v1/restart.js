'use strict';
// A separate, offline-only confirmation page. A scan alone never drops a receipt.
(()=>{
 const url=new URL(location.href), q=url.searchParams, h=new URLSearchParams(url.hash.slice(1));
 const id=q.get('pilot'), expiry=q.get('until'), until=Number(expiry)*1000;
 const invite=h.get('join'), permit=h.get('ticket'), vault=window.vault;
 const button=document.getElementById('start');
 const stop=(title,copy)=>{
  document.getElementById('title').textContent=title;
  document.getElementById('copy').textContent=copy;
  document.getElementById('note').hidden=button.hidden=true;
 };
 history.replaceState(null,'',location.pathname);
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 if(top!==self||!vault?.batch||!id||!/^[a-f0-9]{16}$/.test(id)||vault.pilotId!==id||
    !/^[0-9]{10}$/.test(expiry)||!hex(invite)||!hex(permit)||Date.now()>=until){
  return stop('请重新扫码','请用原浏览器打开完整且有效的体验码。');
 }
 const entry=new URL('v1.html',url);
 entry.search=new URLSearchParams({v:'55',pilot:id,batch:'1',until:expiry});
 entry.hash=new URLSearchParams({join:invite,ticket:permit});
 button.hidden=false;
 button.addEventListener('click',async event=>{
  if(!event.isTrusted||button.disabled||document.hidden)return;
  if(Date.now()>=until)return stop('体验码已到期','本机记录已保留。');
  button.disabled=true;
  button.textContent='正在准备…';
  try{
   // Check storage before releasing the old local task. Never call forget()
   // or submit a photo. A pending retake can fall back to its last good result.
   const task=await vault.open();
   const prior=await vault.batchAccess(until);
   if(prior&&(prior.invite!==invite||prior.permit!==permit))
    return stop('体验码不匹配','请使用原来的体验码。本机记录已保留。');
   const edition='aydew.beta.entry.edition', session='aydew-pilot-entry-'+id;
   if(document.hidden||Date.now()>=until)throw Error('interrupted');
   localStorage.removeItem(edition);
   sessionStorage.removeItem(edition);
   sessionStorage.removeItem(session+'-seen');
   if(task&&(task.batchPending||task.unseen||!task.confirmed)){
    await vault.drop(task,false,true);
   }
   const left=await vault.ticket();
   if((left?.job!==task?.job&&left?.job!==task?.previous?.job&&left)||
      left?.batchPending||left?.unseen||(left&&!left.confirmed))
    return stop('进度已变化','请关闭其他 AYDEW 页面后重新扫码。');
   // A completed receipt stays accessible. The normal first visit opens
   // capture before any resume, and asks for photo consent as usual.
   location.replace(entry.href);
  }catch{
   stop('请重新扫码','请关闭其他 AYDEW 页面，用允许本机存储的浏览器再试。');
  }
 });
 addEventListener('pageshow',e=>{
  if(e.persisted)stop('请重新扫码','此页面已关闭，请使用原二维码重新打开。');
 });
})();
