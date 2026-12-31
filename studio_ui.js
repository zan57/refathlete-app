/* Local exercise and nutrition workspaces. No network calls from the UI. */
const ExerciseStudio=(()=>{
 const entries=globalThis.ExerciseCatalog||[],norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const index=new Map(),legacy={'Squat':'barbell-squat','Squat bulgaro':'bulgarian-split-squat','Stacco rumeno':'barbell-romanian-deadlift','Nordic curl':'nordic-hamstring-curl','Polpacci':'standing-calf-raise-machine','Panca':'barbell-bench-press','Rematore':'barbell-bent-over-row','Lat machine':'lat-pulldown','Lento avanti':'barbell-overhead-press','Curl bicipiti':'dumbbell-curl','Pushdown':'cable-bar-pushdown','Plank':'front-plank-on-elbows','Copenhagen plank':'copenhagen-plank','Hip thrust':'barbell-hip-thrust','Affondi':'forward-lunge'};
 const byId=new Map(entries.map(x=>[x.id,x]));
 for(const e of entries)for(const n of [e.id,e.name,e.label])index.set(norm(n),e);
 function lookup(n){return byId.get(legacy[n])||index.get(norm(n))||null}
 const mm={'Quadricipiti':'Quadricipiti','Glutei':'Glutei','Adduttori':'Adduttori','Femorali':'Femorali','Lombari':'Lombari','Schiena alta':'Dorsali','Dorsali':'Dorsali','Petto':'Petto','Tricipiti':'Tricipiti','Bicipiti':'Bicipiti','Deltoidi anteriori':'Spalle','Deltoidi laterali':'Spalle','Deltoidi posteriori':'Spalle','Spalle':'Spalle','Core':'Addome','Addome':'Addome','Obliqui':'Addome','Polpacci':'Polpacci','Avambracci':'Avambracci','Trapezi':'Trapezi'};
 function muscleMap(e){return [...new Set(e.muscles.map(m=>mm[m.name]).filter(Boolean))]}
 function group(e){const lower=['Quadricipiti','Glutei','Adduttori','Femorali','Polpacci','Flessori anca','Abduttori'];
  return lower.includes(e.muscles[0]?.name)?'gambe':'alta'}
 let query='',muscle='',equipment='',page=0,chosen=null,sex='male',mistake='',token=0;
 const per=24;
 function render(){
  const root=$('libraryBoard');if(!root)return;
  const muscles=[...new Set(entries.flatMap(e=>e.muscles.map(m=>m.name)))].sort((a,b)=>a.localeCompare(b,'it'));
  root.innerHTML=`<div class="studio-hero"><div class="studio-kicker">Archivio offline</div><h1>Libreria esercizi</h1><p>Movimenti in 3D, muscoli coinvolti e attrezzatura.</p><b>${entries.length} esercizi disponibili</b></div>
   <div class="studio-filters"><label>Cerca <input id="libSearch" type="search" placeholder="Squat, panca, nome inglese…" value="${esc(query)}"></label>
   <label>Muscolo <select id="libMuscle"><option value="">Tutti</option>${muscles.map(m=>`<option value="${esc(m)}" ${m===muscle?'selected':''}>${esc(m)}</option>`).join('')}</select></label>
   <label>Attrezzatura <select id="libEquip"><option value="">Tutte</option>${['Bilanciere','Manubri','Kettlebell','Cavi','Macchine','Elastici','Sospensione','Corpo libero','Altro'].map(m=>`<option ${m===equipment?'selected':''}>${m}</option>`).join('')}</select></label></div>
   <div id="libResults"></div>
   <dialog id="libDialog" class="studio-dialog"><div id="libDetail"></div></dialog>`;
  $('libSearch').oninput=e=>{query=e.target.value;page=0;results()};
  $('libMuscle').onchange=e=>{muscle=e.target.value;page=0;results()};
  $('libEquip').onchange=e=>{equipment=e.target.value;page=0;results()};
  $('libResults').onclick=e=>{const b=e.target.closest('button');if(!b)return;
   if(b.dataset.libPage!=null){page=+b.dataset.libPage;results();return}
   if(b.dataset.libId)open(b.dataset.libId)};
  $('libDialog').onclick=detailClick;results()
 }
 function results(){
  const words=norm(query).split(' ').filter(Boolean);
  const hits=entries.filter(e=>(!muscle||e.muscles.some(m=>m.name===muscle))&&(!equipment||e.equipment===equipment)&&
   words.every(w=>norm(e.label+' '+e.name+' '+e.muscles.map(m=>m.name).join(' ')+' '+e.equipment).includes(w)));
  const pages=Math.max(1,Math.ceil(hits.length/per));page=Math.min(page,pages-1);
  $('libResults').innerHTML=`<p class="studio-muted">${hits.length} risultati · pagina ${page+1} di ${pages}</p>
   <div class="studio-grid">${hits.slice(page*per,(page+1)*per).map(e=>`<button class="studio-card" data-lib-id="${e.id}">${GymMotion.svg(e.id)}<span class="studio-tag">${esc(e.equipment)}</span><b>${esc(e.label)}</b><small>${esc(e.muscles.slice(0,3).map(m=>m.name).join(' · '))}</small><span class="studio-card-link">Apri animazione →</span></button>`).join('')||'<p>Nessun risultato. Prova un altro filtro.</p>'}</div>
   <div class="studio-actions"><button class="soft" data-lib-page="${page-1}" ${page===0?'disabled':''}>Precedente</button><button class="soft" data-lib-page="${page+1}" ${page>=pages-1?'disabled':''}>Successiva</button></div>`
 }
 function open(id){
  chosen=byId.get(id);if(!chosen)return;sex='male';mistake='';detail();$('libDialog').showModal();animate()
 }
 function detail(){
  const e=chosen;
  $('libDetail').innerHTML=`<div class="studio-dialog-head"><div><div class="studio-kicker">${esc(e.equipment)}</div><h2>${esc(e.label)}</h2><small>${esc(e.name)}</small></div><button class="soft" data-lib-close>Chiudi</button></div>
   <div class="studio-filters"><label>Modello <select id="libSex"><option value="male" ${sex==='male'?'selected':''}>Maschile</option><option value="female" ${sex==='female'?'selected':''}>Femminile</option></select></label>
   <label>Tecnica <select id="libMistake"><option value="">Corretta</option>${e.mistakes.map(m=>`<option value="${esc(m.id)}" ${mistake===m.id?'selected':''}>${esc(m.label)}</option>`).join('')}</select></label></div>
   <div class="studio-animation" id="libAnimation">Caricamento…</div>
   <h3>Muscoli coinvolti</h3><small>Coinvolgimento relativo indicato dal catalogo.</small><div class="studio-muscles">${e.muscles.map(m=>`<span>${esc(m.name)} <b>${Math.round(m.share*100)}/100</b></span>`).join('')}</div>
   <details><summary>Registra serie effettivamente svolte</summary>
   <div class="studio-filters"><label>Data <input id="libDate" type="date" value="${today}" max="${today}"></label>
   <label>Serie <input id="libSets" type="number" min="1" max="20" value="3"></label>
   <label>Ripetizioni <input id="libReps" type="number" min="1" max="100" value="8"></label>
   <label>Kg <input id="libKg" type="number" min="0" max="500" step=".5" value="0"></label>
   <label>Minuti seduta <input id="libMinutes" type="number" min="1" max="240" value="30"></label></div>
   <p class="studio-muted">Registra solo sedute non già importate da Hevy.</p><button data-lib-save>Salva serie</button></details>
   <button class="soft" data-lib-fixed>Usa in un impegno fisso</button>`;
  $('libSex').onchange=e=>{sex=e.target.value;animate()};$('libMistake').onchange=e=>{mistake=e.target.value;animate()}
 }
 async function animate(){
  const job=++token,box=$('libAnimation');if(!box)return;box.textContent='Caricamento…';
  try{const r=await call('anim',chosen.id,sex,mistake||null);if(job!==token||!box.isConnected)return;
   const frame=document.createElement('iframe');frame.title='Animazione '+chosen.label;frame.srcdoc=r.html;box.replaceChildren(frame)
  }catch(e){if(job===token)box.textContent='Animazione non disponibile. Riprova.'}
 }
 function detailClick(e){
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-lib-close')){token++;$('libDialog').close();$('libAnimation').innerHTML='';return}
  if(b.hasAttribute('data-lib-save')){
   const fields=['libDate','libSets','libReps','libKg','libMinutes'].map($);
   if(fields.some(x=>!x.reportValidity()))return;
   const [date,sets,reps,kg,min]=fields.map(x=>x.value),start=new Date(date+'T12:00:00'),end=new Date(+start+Number(min)*60000);
   const stamp=d=>iso(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':00';
   const records=Array.from({length:+sets},()=>({title:'Palestra',start_time:stamp(start),end_time:stamp(end),exercise_title:chosen.label,weight_kg:String(+kg),reps:String(+reps),set_type:'normal'}));
   token++;$('libDialog').close();save('mysets',[...list(D.mysets),...records]);return
  }
  if(b.hasAttribute('data-lib-fixed')){
   const item=chosen;token++;$('libDialog').close();show('Piano');
   const settings=$('atlasSettings');settings.querySelector('details').open=true;
   resetFixed();$('fd').value=plusDate(today,1);$('ft').value=group(item);eventFields();
   if(![...$('ftx').options].some(o=>o.value===item.label))$('ftx').add(new Option(item.label,item.label));
   $('ftx').value=item.label;$('ftx').onchange();settings.scrollIntoView({block:'start',behavior:'smooth'});return
  }
 }
 return {render,lookup,muscleMap,group};
})();

const FuelStudio=(()=>{
 let foods=null,loading=false,error=false,day=null,selected=null,query='',meal='Pranzo',grams=100;
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const num=x=>Math.round((+x||0)*10)/10;
 const empty=()=>({k:0,p:0,c:0,f:0,fiber:0});
 function records(d){
  return [...list(D.foodEntries).filter(x=>x.date===d).map(x=>({...x,modern:true})),
   ...list(D.meals).filter(x=>x.d===d).map(x=>({...x,name:x.n,meal:x.n,modern:false}))];
 }
 function totals(rows){const t=empty();for(const x of rows)for(const k in t)t[k]+=+x[k]||0;return t}
 function portion(f,g){const t=empty();for(const k in t)t[k]=num((+f[k]||0)*g/100);return t}
 function fetchFoods(){
  if(loading||foods||error)return;loading=true;
  call('food_catalog').then(r=>{foods=Array.isArray(r)?r:[]}).catch(()=>{error=true}).finally(()=>{
   loading=false;if(CURRENT==='Fuel')render(sessions())
  })
 }
 function estimate(S,d){
  const q=D.profile||{},sex=Number(q.sex);
  if(!(+q.kg>0&&+q.cm>0&&+q.age>0&&[5,-161].includes(sex)))return null;
  const base=(10*+q.kg+6.25*+q.cm-5*+q.age+sex)*1.3;
  const actual=S.filter(x=>x.date===d&&x.date<=today);
  const planned=d>=today?planner(S,status(S).level).filter(x=>x.date===d&&!x.done):[];
  // A day's recorded sessions take precedence to avoid counting the same activity twice.
  const work=actual.length?actual:planned;
  const mets={partita:8,facile:6,soglia:9,intervalli:9,sprint:9,attivazione:5,recupero:3,gambe:5,alta:4};
  const exercise=work.reduce((a,x)=>a+Math.max(0,(mets[x.type]||4)-1)*q.kg*Math.min(180,+x.min||+x.minutes||0)/60,0);
  return {k:Math.round((base+exercise)/50)*50,exercise:Math.round(exercise),kg:+q.kg};
 }
 function render(S){
  const root=$('fuelBoard');if(!root)return;
  day=day||today;fetchFoods();
  const rows=records(day),t=totals(rows),e=estimate(S,day),water=+(D.water||{})[day]||0;
  const max=Math.max(1,...Array.from({length:7},(_,i)=>totals(records(plusDate(day,i-6))).k));
  root.innerHTML=`<div class="studio-hero fuel-hero"><div class="studio-kicker">Diario alimentare</div>
   <h1>Fuel</h1><p>Alimentazione, energia e idratazione in relazione alle sedute.</p>
   <div class="studio-actions"><button class="soft" data-fday="-1">←</button><input id="fuelDate" type="date" value="${day}"><button class="soft" data-fday="1">→</button><button class="soft" data-ftoday>Oggi</button></div></div>
   <div class="fuel-grid"><article class="fuel-panel"><div class="studio-kicker">Energia registrata</div>
    <div class="fuel-number">${Math.round(t.k)} <small>kcal</small></div>
    ${e?`<div class="fuel-track"><i style="width:${Math.min(100,t.k/e.k*100)}%"></i></div><p>Riferimento stimato ≈ ${e.k} kcal</p>`:'<p>Completa il profilo sotto per una stima indicativa.</p>'}
    <div class="fuel-macros">${[['Proteine','p'],['Carboidrati','c'],['Grassi','f']].map(([n,k])=>`<div><b>${num(t[k])} g</b><small>${n}</small></div>`).join('')}</div>
    <small>Fibra registrata ${num(t.fiber)} g</small></article>
    <article class="fuel-panel"><div class="studio-kicker">Idratazione</div><div class="fuel-number">${(water/1000).toFixed(2)} <small>L</small></div>
    <p>Liquidi annotati nel giorno selezionato.</p><div class="studio-actions"><button class="soft" data-water="250">+ 250 ml</button><button class="soft" data-water="500">+ 500 ml</button><button class="soft" data-water="-250">− 250 ml</button></div>
    <small>Adatta l’assunzione a caldo, sudorazione e sete.</small></article></div>
   <article class="fuel-panel"><div class="studio-kicker">Aggiungi alimento</div><h2>Trova nel catalogo</h2>
   <div class="studio-filters"><label>Alimento <input id="foodSearch" type="search" placeholder="Es. banana, riso, chicken…" value="${esc(query)}"></label>
   <label>Pasto <select id="foodMeal">${['Colazione','Pranzo','Cena','Spuntino','Prima gara','Dopo gara'].map(n=>`<option ${n===meal?'selected':''}>${n}</option>`).join('')}</select></label></div>
   <div id="foodResults"></div><div id="foodPortion"></div>
   <details><summary>Alimento personalizzato</summary><form id="customFood" class="studio-filters">
    <label>Nome <input name="name" required maxlength="80"></label>
    ${[['Grammi','g'],['kcal / 100 g','k'],['Proteine / 100 g','p'],['Carboidrati / 100 g','c'],['Grassi / 100 g','f']].map(([n,k])=>`<label>${n}<input name="${k}" type="number" min="${k==='g'?1:0}" max="${k==='g'?5000:1000}" step="any" value="${k==='g'?100:0}" required></label>`).join('')}
    <button>Aggiungi al diario</button></form></details>
   <small>Catalogo USDA SR Legacy · valori medi per 100 g. Cerca anche con il nome inglese.</small></article>
   <div class="fuel-grid"><article class="fuel-panel"><h2>Diario del giorno</h2>
    ${rows.length?rows.map(x=>`<div class="fuel-row"><div><b>${esc(x.name)}</b><small>${esc(x.meal||'Pasto')} · ${x.g?num(x.g)+' g · ':''}${Math.round(+x.k||0)} kcal</small></div>${x.modern?`<button class="soft" data-remove-food="${esc(x.uid)}">Rimuovi</button>`:'<small>Archivio</small>'}</div>`).join(''):'<p>Nessun alimento registrato.</p>'}
    </article><article class="fuel-panel"><h2>Ultimi 7 giorni</h2><div class="fuel-bars">
    ${Array.from({length:7},(_,i)=>{const d=plusDate(day,i-6),r=records(d),k=totals(r).k;return `<button data-select-day="${d}" title="${d}: ${r.length?Math.round(k)+' kcal':'nessun dato'}"><i style="height:${r.length?Math.max(3,k/max*100):0}%"></i><small>${d.slice(8)}</small></button>`}).join('')}</div>
    <small>Solo i pasti registrati contribuiscono alle barre.</small></article></div>
   <article class="fuel-panel"><h2>Come leggere le stime</h2><p>Il riferimento energetico combina metabolismo basale Mifflin–St Jeor, attività quotidiana e costo indicativo delle sedute. Intensità reale e durata possono cambiare molto il risultato.</p>
   ${e?`<p>Proteine orientative ${Math.round(e.kg*1.4)}–${Math.round(e.kg*1.8)} g/giorno. Distribuisci i carboidrati secondo durata e intensità.</p>`:''}
   <small>Indicazioni generali per adulti sani. Per esigenze cliniche o piani personalizzati rivolgiti a un professionista.</small></article>`;
  $('fuelDate').onchange=e=>{if(e.target.value){day=e.target.value;selected=null;render(S)}};
  $('foodSearch').oninput=e=>{query=e.target.value;selected=null;results();portionView()};
  $('foodMeal').onchange=e=>{meal=e.target.value};
  root.onclick=ev=>{
   const b=ev.target.closest('button');if(!b)return;
   if(b.dataset.fday){day=plusDate(day,+b.dataset.fday);selected=null;render(S)}
   else if(b.hasAttribute('data-ftoday')){day=today;selected=null;render(S)}
   else if(b.dataset.selectDay){day=b.dataset.selectDay;selected=null;render(S)}
   else if(b.dataset.water){save('water',{...D.water,[day]:Math.max(0,water+Number(b.dataset.water))})}
   else if(b.dataset.foodId){selected=foods.find(f=>String(f.id)===b.dataset.foodId);portionView()}
   else if(b.hasAttribute('data-add-food')&&selected){add(selected,grams)}
   else if(b.dataset.removeFood){save('foodEntries',list(D.foodEntries).filter(x=>x.uid!==b.dataset.removeFood))}
   else if(b.hasAttribute('data-retry-food')){error=false;fetchFoods()}
  };
  $('customFood').onsubmit=ev=>{
   ev.preventDefault();const f=new FormData(ev.target);
   add({name:String(f.get('name')).trim(),k:+f.get('k'),p:+f.get('p'),c:+f.get('c'),f:+f.get('f')},+f.get('g'))
  };
  results();portionView()
 }
 function results(){
  const el=$('foodResults');if(!el)return;
  if(error){el.innerHTML='<p>Catalogo non disponibile. <button class="soft" data-retry-food>Riprova</button></p>';return}
  if(!foods){el.textContent='Caricamento catalogo…';return}
  const words=norm(query).trim().split(/\s+/).filter(Boolean);
  if(!words.length){el.innerHTML='<small>Cerca un alimento per scegliere la porzione.</small>';return}
  const hits=foods.filter(f=>words.every(w=>norm((f.it||'')+' '+f.name).includes(w))).slice(0,20);
  el.innerHTML=hits.map(f=>`<button class="food-result" data-food-id="${f.id}"><span>${esc(f.it||f.name)}</span><small>${Math.round(f.k)} kcal / 100 g</small></button>`).join('')||'<p>Nessun risultato. Usa il nome inglese o aggiungi un alimento personalizzato.</p>'
 }
 function portionView(){
  const el=$('foodPortion');if(!el)return;
  if(!selected){el.innerHTML='';return}
  const v=portion(selected,grams);
  el.innerHTML=`<div class="food-portion"><b>${esc(selected.it||selected.name)}</b><label>Porzione (g) <input id="portionGrams" type="number" min="1" max="5000" value="${grams}"></label>
   <span id="portionPreview">${v.k} kcal · P ${v.p} · C ${v.c} · G ${v.f} g</span><button data-add-food>Aggiungi</button></div>`;
  $('portionGrams').oninput=e=>{grams=+e.target.value;const x=portion(selected,grams);$('portionPreview').textContent=x.k+' kcal · P '+x.p+' · C '+x.c+' · G '+x.f+' g';el.querySelector('button').disabled=!e.target.checkValidity()}
 }
 function add(f,g){
  if(!f.name||!Number.isFinite(g)||g<1||g>5000)return;
  const entry={uid:Date.now().toString(36)+Math.random().toString(36).slice(2,8),date:day,meal,name:f.it||f.name,g,fdc:f.id||null,...portion(f,g)};
  selected=null;query='';grams=100;save('foodEntries',[...list(D.foodEntries),entry])
 }
 return {render,totals,portion,estimate};
})();
