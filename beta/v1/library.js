'use strict';
// The local receipt identifies the only remote job we may read. Long-lived
// images and both scores live inside the diary's existing encrypted album.
// No invite, owner token, or image is put into localStorage.
window.AydewLibrary=(()=>{
 const source=t=>'beta-pair/'+t.job;
 const diary=()=>document.getElementById('planner')?.contentWindow;
 async function context(){
  const db=await AydewRoutine.book(),win=diary();
  if(!win?.aydewDiary?.canSave())throw Error('unavailable');
  return {db,win};
 }
 async function inspect(t){
  const {db,win}=await context(),snap=await db.list();
  const {ids,rev}=snap;
  if(!ids.includes('start')&&!ids.includes('ideal')){
   return {state:snap.blocked?'held':'empty',rev};
  }
  if(!ids.includes('start')||!ids.includes('ideal'))return {state:'held',rev};
  const [start,ideal]=await Promise.all([db.read('start'),db.read('ideal')]);
  if((await db.list()).rev!==rev||!win.aydewDiary.canSave())throw Error('stale');
  if(![start,ideal].every(x=>x?.meta?.source===source(t)))return {state:'held',rev};
  const report=ideal.meta.pairReport;
  if(report?.rubric!=='portrait36'||report.rows?.length!==6||
    !Number.isFinite(report.current)||!Number.isFinite(report.ideal)||
    report.current!==start.meta.total||report.ideal!==ideal.meta.total)throw Error('invalid');
  return {state:'saved',rev,start:start.blob,ideal:ideal.blob,report};
 }
 async function save(t,pair,guard,replaceRev=null){
  if(!t?.confirmed||!guard())throw Error('stale');
  if(!pair.raw||!pair.photo||!pair.score)return {state:'incomplete'};
  const {db,win}=await context(),snapshot=await inspect(t);
  if(snapshot.state==='saved')return {state:'saved'};
  if(replaceRev===null&&snapshot.state!=='empty')return snapshot;
  if(replaceRev!==null&&replaceRev!==snapshot.rev)throw Error('stale');
  // Use the same report validation and photo schema as My Profile. Both
  // writes are in a single revision-checked transaction, or neither commits.
  const jpeg=blob=>new win.Blob([blob],{type:'image/jpeg'});
  const entries=win.aydewDiary.entries({
   front:jpeg(pair.raw),ideal:jpeg(pair.photo),report:pair.score,source:source(t)
  });
  if(entries.length!==2)throw Error('invalid');
  entries[1].meta.pairReport=pair.score;
  const valid=()=>diary()===win&&win.aydewDiary.canSave()&&guard();
  if((await vault.ticket())?.job!==t.job||!valid())throw Error('stale');
  await db.put(entries,snapshot.rev,valid);
  if(valid())win.aydewDiary.refreshed();
  if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  return {state:'saved'};
 }
 // Migration is read-only at the relay. Never send a photo or submit a new task.
 async function recover(t,guard){
  if(!t?.confirmed||t.unseen||!guard())return;
  const snapshot=await inspect(t);
  if(snapshot.state!=='empty'||!guard())return;
  const raw=await vault.front(t);
  if(!raw||!guard())return;
  const status=await vault.status(t);
  if(!guard()||status.status!=='done'||status.items!==2||!(Date.parse(status.expires)>Date.now()))return;
  const [photo,score]=await Promise.all([vault.photo(t,0),vault.report(t,1)]);
  if(!guard()||score.rubric!=='portrait36'||!Number.isFinite(score.current)||!Number.isFinite(score.ideal))return;
  const urls=[raw,photo].map(blob=>URL.createObjectURL(blob));
  try{
   await Promise.all(urls.map(async url=>{const img=new Image();img.src=url;await img.decode()}));
   if(guard())return save(t,{raw,photo,score},guard,snapshot.rev);
  }finally{urls.forEach(url=>URL.revokeObjectURL(url))}
 }
 return Object.freeze({inspect,save,recover});
})();
