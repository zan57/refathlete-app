/* Mobile strength log, based on the desktop prescription. */
const MobileGym=(()=>{
 let date='',sid='',picker=null,dialogToken=0;
 const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
 const stamp=(day=date)=>{const d=new Date();return (day||iso(d))+'T'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':')};
 const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
 const catalog=id=>ExerciseCatalog.find(e=>e.id===id)||null;
 function prescribed(d){
  const e=AtlasBridge.plan().find(x=>x.date===d);
  if(!e)return [];
  return (e.blocks||[]).filter(b=>b.n==='Palestra').flatMap(b=>
   (b.e||[]).map(([name,v])=>{
    const item=ExerciseStudio.lookup(name);
    return {id:item?.id||'',name:item?.label||name,planned:true,skipped:false,
     sets:Array.from({length:Math.min(20,Math.max(1,+v.Serie||1))},()=>({id:uid(),reps:+v.Ripetizioni||0,kg:+v.Kg||0,
      seconds:+v.Secondi||0,rest:+v['Recupero (s)']||90,rir:null,done:false,warmup:/Preparazione/.test(b.n)}))}
   }))
 }
 function hint(id,target=12,index=null){
  if(!id)return '';
  const h=strengthData(),e=h.exercises.find(x=>x.id===id),s=StrengthProgress.suggest(h,id,date,target);
  if(!s)return '<small>Nessun carico precedente registrato.</small>';
  const last=(e?.sessions||[]).filter(x=>x.date<date).slice(-3).reverse();
  const lines=last.map(x=>'<p><b>'+esc(x.date)+'</b> · '+x.count+' serie<br><small>'+
   x.sets.map(y=>esc(y.kg)+' kg × '+esc(y.reps)+(y.rir==null?'':' · RIR '+esc(y.rir))).join(' / ')+'</small></p>').join('');
  return '<details class="strength-hint"><summary>Ultime sedute e suggerimento</summary>'+lines+
   '<p><b>Proposta '+esc(s.sets)+' × '+esc(s.reps)+' a '+esc(s.kg)+' kg</b><br><small>'+esc(s.reason)+'</small></p>'+
   (index==null?'':'<button class="soft" data-gact="suggest" data-i="'+index+'">Usa proposta sulle serie non svolte</button>')+'</details>'
 }
 function all(){return D.mobileWorkouts||{}}
 function current(){return all()[sid]||null}
 function draft(d){
  const existing=Object.entries(all()).find(([_,w])=>w.date===d&&!w.deleted);
  if(existing){sid=existing[0];return}
  sid='';
 }
 function start(){
  const exercises=prescribed(date);
  sid=uid();const now=stamp();
  persist({date,title:'Palestra',startLocal:now,endLocal:now,finished:false,exercises})
 }
 function persist(w){
  w.endLocal=stamp(w.date);const workouts={...all(),[sid]:w};
  const rows=[];for(const [id,x] of Object.entries(workouts)){if(x.deleted)continue;
   for(const e of x.exercises||[]){for(const s of e.sets||[])if(s.done)rows.push({
    title:x.title||'Palestra',start_time:x.startLocal,end_time:x.endLocal,exercise_title:e.name,exercise_id:e.id,
    weight_kg:String(s.kg||0),reps:String(s.reps||0),seconds:s.seconds||0,rir:s.rir??null,
    set_type:s.warmup?'warmup':'normal',mobileSessionId:id,mobileSetId:s.id})}}
  D.mysets=[...(D.mysets||[]).filter(s=>!s.mobileSessionId),...rows];
  save('mobileWorkouts',workouts);render()
 }
 function change(fn){const w=current();if(!w)return;const copy=JSON.parse(JSON.stringify(w));fn(copy);persist(copy)}
 function render(){
  const root=$('mobileGym');if(!root)return;
  date=date||today;if(!sid||!current())draft(date);
  const w=current(),hr=w?GymMetrics.summary(w,D):null,p=prescribed(date),history=Object.entries(all()).filter(([_,x])=>!x.deleted).sort((a,b)=>b[1].date.localeCompare(a[1].date));
  const finished=(w?.exercises||[]).reduce((a,e)=>a+(e.skipped?0:e.sets.filter(s=>s.done).length),0);
  root.innerHTML=`<div class="studio-hero"><div class="studio-kicker">Diario forza</div><h1>Palestra</h1>
   <p>Scheda del piano, serie effettive e storico.</p><div class="studio-actions">
   <input type="date" id="gymDate" value="${date}"><button class="soft" data-gact="today">Oggi</button></div></div>
   <div class="gym-summary"><div><div class="studio-kicker">${w?(w.finished?'Seduta completata':'Seduta in corso'):'Scheda prevista'}</div>
   <h2>${w?'Palestra · '+finished+' serie registrate':p.length?p.length+' esercizi previsti':'Nessuna seduta di forza prevista'}</h2>${hr?.average?`<small>Garmin · FC media ${hr.average} bpm</small>`:''}</div>
   ${!w?`<button data-gact="start">${p.length?'Avvia scheda':'Nuova seduta libera'}</button>`:`<button data-gact="finish">${w.finished?'Riapri':'Completa'}</button>`}</div>
   ${!w?p.map(e=>`<div class="gym-preview">${GymMotion.svg(e.id)}<b>${esc(e.name)}</b><small>${e.sets.length} serie · ${e.sets[0]?.reps||e.sets[0]?.seconds} ${e.sets[0]?.reps?'rip.':'s'}</small>${hint(e.id,e.sets[0]?.reps||12)}</div>`).join(''):
    w.exercises.map((e,i)=>`<article class="gym-exercise ${e.skipped?'gym-skipped':''}">
    <div class="gym-ex-head"><div><div class="studio-kicker">${e.planned?'Da scheda':'Aggiunto'} · ${i+1}</div><h2>${esc(e.name)}</h2></div>
    ${e.id?`<button class="soft" data-gact="anim" data-i="${i}">3D</button>`:''}</div>
    ${hint(e.id,e.sets[0]?.reps||12,i)}
    <div class="gym-table"><div class="gym-line gym-label"><span>Serie</span><span>Kg</span><span>Rep</span><span>Sec</span><span>RIR</span><span>Fatta</span></div>
    ${e.sets.map((s,j)=>`<div class="gym-line ${s.done?'gym-done':''}"><button class="soft" data-gact="warm" data-i="${i}" data-j="${j}" title="Riscaldamento">${s.warmup?'R':j+1}</button>
    ${[['kg',0,500,.5],['reps',0,200,1],['seconds',0,3600,1],['rir',0,10,1]].map(([k,min,max,step])=>
    `<input aria-label="${k}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${s[k]??''}" data-field="${k}" data-i="${i}" data-j="${j}">`).join('')}
    <button class="${s.done?'gym-check':'soft'}" data-gact="done" data-i="${i}" data-j="${j}" aria-label="Conferma serie">${s.done?'✓':'○'}</button></div>${hr?.sets[s.id]?`<small>FC indicativa ${hr.sets[s.id]} bpm</small>`:''}`).join('')}</div>
    <label class="gym-rest">Recupero (s) <input type="number" min="10" max="600" step="5" value="${e.sets[0]?.rest||90}" data-rest="${i}"></label>
    <div class="studio-actions"><button class="soft" data-gact="set" data-i="${i}">+ Serie</button>
    <button class="soft" data-gact="delset" data-i="${i}">− Serie</button>
    <button class="soft" data-gact="skip" data-i="${i}">${e.skipped?'Ripristina':'Salta'}</button>
    <button class="soft" data-gact="replace" data-i="${i}">Sostituisci</button>
    <button class="soft" data-gact="up" data-i="${i}">↑</button>
    <button class="soft" data-gact="remove" data-i="${i}">Rimuovi</button></div></article>`).join('')+'<button data-gact="add">+ Esercizio</button>'}
   <div id="gymTimer" class="gym-timer" hidden></div>
   <details class="fuel-panel"><summary>Storico palestra</summary>
   ${history.map(([id,x])=>`<button class="food-result" data-gact="history" data-sid="${id}"><span>${x.date} · ${esc(x.title)}</span><small>${x.finished?'Completata':'Aperta'}</small></button>`).join('')||'<p>Nessuna seduta mobile.</p>'}</details>
   <div id="mobileStrengthBoard"></div><dialog id="gymPicker" class="gym-full"><div id="gymPickContent"></div></dialog>
   <dialog id="gymAnim" class="studio-dialog"><div id="gymAnimContent"></div></dialog>`;
  $('gymDate').onchange=e=>{date=e.target.value||today;sid='';render()};
  root.onclick=click;root.onchange=e=>{const t=e.target,d=t.dataset;if(!d.field&&d.rest==null)return;
   if(!t.reportValidity())return;if(d.rest!=null){change(w=>{for(const s of w.exercises[+d.rest].sets)s.rest=+t.value});return}
   change(w=>{const s=w.exercises[+d.i].sets[+d.j];s[d.field]=t.value===''?null:+t.value})};
  StrengthUI.mount('mobileStrengthBoard');timer()
 }
 function click(ev){
  const b=ev.target.closest('button[data-gact]');if(!b)return;
  const a=b.dataset.gact,i=+b.dataset.i,j=+b.dataset.j;
  if(a==='today'){date=today;sid='';render();return}
  if(a==='start'){start();return}
  if(a==='history'){sid=b.dataset.sid;date=current().date;render();return}
  if(a==='add'||a==='replace'){picker={index:a==='replace'?i:null};pick('');return}
  if(a==='anim'){animate(i);return}
  if(a==='suggest'){
   const e=current()?.exercises[i];if(!e||!e.id)return;
   const proposal=StrengthProgress.suggest(strengthData(),e.id,date,e.sets[0]?.reps||12);if(!proposal)return;
   change(w=>{const x=w.exercises[i],done=x.sets.filter(s=>s.done||s.warmup);
    const remaining=Math.max(0,proposal.sets-done.filter(s=>!s.warmup).length);
    x.sets=[...done,...Array.from({length:remaining},()=>({id:uid(),kg:proposal.kg,reps:proposal.reps,
     seconds:0,rest:x.sets[0]?.rest||90,rir:null,done:false,warmup:false}))]});return
  }
  if(a==='remove'&&!confirm('Rimuovere questo esercizio e le sue serie dalla seduta?'))return;
  if(a==='delset'&&!confirm('Rimuovere l’ultima serie?'))return;
  let rest=0;
  change(w=>{
   const e=w.exercises[i],s=e?.sets[j];
   if(a==='finish')w.finished=!w.finished;
   if(!e)return;
   if(a==='set'){const last=e.sets.at(-1)||{};e.sets.push({...last,id:uid(),done:false,warmup:false})}
   if(a==='delset')e.sets.pop();
   if(a==='skip')e.skipped=!e.skipped;
   if(a==='remove')w.exercises.splice(i,1);
   if(a==='up'&&i>0)[w.exercises[i-1],w.exercises[i]]=[e,w.exercises[i-1]];
   if(a==='warm'&&s)s.warmup=!s.warmup;
   if(a==='done'&&s){s.done=!s.done;if(s.done){
    s.finishedAt=stamp(w.date);const end=Date.parse(s.finishedAt),duration=(s.seconds||Math.max(1,s.reps||1)*4)*1000;
    s.estimatedStart=new Date(Math.max(Date.parse(w.startLocal)||end-duration,end-duration)).toISOString();
    rest=s.rest||90
   }}
  });
  if(rest){sessionStorage.setItem('atlas-rest-until',String(Date.now()+rest*1000));timer()}
 }
 function timer(){
  const el=$('gymTimer'),until=+sessionStorage.getItem('atlas-rest-until')||0;if(!el)return;
  const n=Math.max(0,Math.ceil((until-Date.now())/1000));el.hidden=!n;
  el.textContent='Recupero '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 }
 setInterval(timer,1000);
 function pick(q){
  const d=$('gymPicker'),box=$('gymPickContent');
  if(!d.open){box.innerHTML='<div class="studio-dialog-head"><h2>Seleziona esercizio</h2><button class="soft" id="pickClose">Chiudi</button></div><input id="gymSearch" type="search" placeholder="Cerca esercizio"><div id="gymHits" class="gym-grid"></div>';
   $('pickClose').onclick=()=>d.close();$('gymSearch').oninput=e=>pick(e.target.value);d.showModal()}
  const words=q.toLowerCase().trim(),hits=ExerciseCatalog.filter(e=>(e.label+' '+e.name+' '+e.muscles.map(m=>m.name).join(' ')).toLowerCase().includes(words)).slice(0,35);
  $('gymHits').innerHTML=hits.map(e=>`<button class="gym-card" data-pick="${e.id}">${GymMotion.svg(e.id)}<span><b>${esc(e.label)}</b><br><small>${esc(e.equipment)}</small></span></button>`).join('')||'<p>Nessun risultato.</p>';
  $('gymHits').onclick=ev=>{const b=ev.target.closest('[data-pick]');if(!b)return;const x=catalog(b.dataset.pick);
   change(w=>{const replacement={id:x.id,name:x.label,planned:false,skipped:false,sets:[{id:uid(),kg:0,reps:8,seconds:0,rest:90,rir:null,done:false,warmup:false}]};
    if(picker.index==null)w.exercises.push(replacement);else {const old=w.exercises[picker.index];if(old.sets.some(s=>s.done)){old.skipped=true;w.exercises.splice(picker.index+1,0,replacement)}else w.exercises.splice(picker.index,1,replacement)}});
   d.close();picker=null}
 }
 async function animate(i){
  const e=current()?.exercises[i],d=$('gymAnim'),box=$('gymAnimContent');if(!e?.id)return;
  const token=++dialogToken;box.innerHTML='<div class="studio-dialog-head"><h2>'+esc(e.name)+'</h2><button class="soft" id="gymAnimClose">Chiudi</button></div><div class="studio-animation" id="gymAnimFrame">Caricamento…</div>';
  $('gymAnimClose').onclick=()=>{dialogToken++;d.close();box.innerHTML=''};d.showModal();
  try{const r=await call('anim',e.id);if(token!==dialogToken)return;const f=document.createElement('iframe');f.title=e.name;f.srcdoc=r.html;$('gymAnimFrame').replaceChildren(f)}
  catch(e){if(token===dialogToken)$('gymAnimFrame').textContent='Animazione non disponibile.'}
 }
 return {render};
})();
