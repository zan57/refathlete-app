/* Full-screen editor for planned gym exercises. */
(function(){
 let edit=null,shown=48,query='',onlyMachines=true;
 const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function machine(e){return e.equipment==='Macchine'||['seated-leg-curl','lying-leg-curl'].includes(e.id)}
 function init(){
  const style=document.createElement('style');style.textContent=`
  .gym-full{position:fixed;inset:0;width:100vw!important;height:100dvh;max-width:none!important;max-height:none!important;margin:0!important;border:0!important;border-radius:0!important;padding:clamp(16px,3vw,42px)!important;background:#f4f8f5;color:#18392e;box-sizing:border-box}
  .gym-top,.gym-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.gym-top{justify-content:space-between;margin-bottom:18px}
  .gym-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
  .gym-card,.gym-row{background:white;border:1px solid #cfddd3;border-radius:14px;padding:12px}
  .gym-card{display:flex;align-items:center;text-align:left;gap:10px;color:#18392e;cursor:pointer}
  .gym-card svg,.gym-row svg{width:76px;min-width:60px;height:60px}.gym-row{margin:8px 0}
  .gym-row label{font-size:12px}.gym-row input{width:65px}.gym-name{flex:1;min-width:125px}
  .gym-note{background:#e2eee5;padding:12px;border-radius:10px;margin:12px 0}
  .gym-full input,.gym-full select{max-width:100%}.gym-full button:focus-visible{outline:3px solid #bb762e}
  `;document.head.append(style);
  for(const id of ['gymEditor','gymPicker']){const d=document.createElement('dialog');d.id=id;d.className='gym-full';document.body.append(d)}
  document.addEventListener('click',ev=>{
   const b=ev.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-gym-edit')){open();return}
   if(b.hasAttribute('data-ge-close')){$('gymEditor').close();return}
   if(b.hasAttribute('data-gp-close')){$('gymPicker').close();return}
   if(b.hasAttribute('data-ge-add')){query='';shown=48;onlyMachines=true;picker();$('gymPicker').showModal();return}
   if(b.dataset.gpId){const item=GymPolicy.lookup(b.dataset.gpId);if(!GymPolicy.allowed(item))return;
    if(!edit.rows.some(x=>x.id===item.id))edit.rows.push({id:item.id,values:{Serie:3,Ripetizioni:10,Kg:0,'Recupero (s)':120,'Cambio (s)':60}});
    $('gymPicker').close();editor();return}
   if(b.dataset.geRemove!=null){edit.rows.splice(+b.dataset.geRemove,1);editor();return}
   if(b.hasAttribute('data-ge-save')){commit();return}
   if(b.hasAttribute('data-ge-reset')){reset();return}
   if(b.hasAttribute('data-gp-more')){shown+=48;results()}
  });
 }
 function open(){
  const e=entry();if(!e||e.done)return;
  const fixedGym=eventsFor(e.date).some(x=>['gambe','alta'].includes(x.type));
  const saved=D.gymEdits?.[e.date],blocks=dayBlocks(e).filter(b=>b.n==='Palestra');
  const rows=saved?.exercises||blocks.flatMap(b=>b.e).map(([n,v])=>({id:ExerciseStudio.lookup(n)?.id,values:{...v}})).filter(x=>x.id);
  edit={date:e.date,original:{type:e.type,gym:e.gym||''},group:saved?.group||(['gambe','alta'].includes(e.type)?e.type:e.gym)||'alta',
   fixed:!!eventsFor(e.date).length,fixedGym,rows:JSON.parse(JSON.stringify(rows))};
  editor();$('gymEditor').showModal()
 }
 function duration(){return Math.round(AtlasCore.total(GymPolicy.blocks(edit.group,{gymExercises:edit.rows.map((x,i)=>({...x,values:{...x.values,'Cambio (s)':i===edit.rows.length-1?0:60}}))}))/60)}
 function editor(){
  const d=$('gymEditor');d.innerHTML=`<div class="gym-top"><div><small>Piano · ${html(edit.date)}</small><h1>Esercizi palestra</h1></div>
   <button class="soft" data-ge-close>Chiudi</button></div>
   ${edit.fixedGym?'<p class="gym-note">Impegno fisso: puoi cambiare gli esercizi. Data e impegno restano nel calendario.</p>':''}
   <label>Gruppo <select id="geGroup"><option value="alta" ${edit.group==='alta'?'selected':''}>Parte alta</option><option value="gambe" ${edit.group==='gambe'?'selected':''}>Gambe</option></select></label>
   <div id="geRows"></div><p class="gym-note" id="geDuration"></p>
   <div class="gym-top"><button data-ge-add >Aggiungi esercizio</button>
    <button class="soft" data-ge-reset>Ripristina proposta</button><button data-ge-save >Salva nel piano</button></div>`;
  $('geGroup').onchange=e=>{edit.group=e.target.value};
  rows()
 }
 function rows(){
  $('geRows').innerHTML=edit.rows.map((x,i)=>{const e=GymPolicy.lookup(x.id);if(!e)return '';
   const fields=[['Serie','Serie',1,10,1],['Ripetizioni','Ripetizioni',1,50,1],['Kg','Kg',0,500,.5],['Recupero (s)','Pausa (s)',30,300,1]];
   return `<div class="gym-row">${GymPolicy.sketch(e)}<div class="gym-name"><b>${html(e.label)}</b><small>${html(e.equipment)}</small></div>
    ${fields.map(([k,label,min,max,step])=>`<label>${label}<br><input type="number" data-row="${i}" data-field="${html(k)}" min="${min}" max="${max}" step="${step}" value="${html(x.values[k]??(k==='Kg'?0:k==='Recupero (s)'?120:k==='Serie'?3:10))}"></label>`).join('')}
    <button class="soft" data-ge-remove="${i}" >Rimuovi</button></div>`}).join('')||'<p>Nessun esercizio selezionato.</p>';
  $('geRows').oninput=e=>{const t=e.target;if(t.dataset.field==null||!t.reportValidity())return;
   edit.rows[+t.dataset.row].values[t.dataset.field]=+t.value;durationLabel()};
  durationLabel()
 }
 function durationLabel(){const n=duration();$('geDuration').textContent='Durata stimata '+n+' min, inclusi 5 min di preparazione, pause e cambi macchina.'+
  (edit.rows.length&&n<40?' La seduta è sotto i 40 minuti.':n>60?' La seduta supera 60 minuti.':'')}
 function picker(){
  const d=$('gymPicker');d.innerHTML=`<div class="gym-top"><div><small>Catalogo esercizi</small><h1>Scegli esercizi</h1></div><button class="soft" data-gp-close>Chiudi</button></div>
   <div class="gym-top"><input id="gpSearch" type="search" placeholder="Cerca esercizio o muscolo">
   <label><input id="gpMachines" type="checkbox" checked> Solo macchinari</label></div><div id="gpResults"></div>`;
  $('gpSearch').oninput=e=>{query=e.target.value.toLowerCase();shown=48;results()};
  $('gpMachines').onchange=e=>{onlyMachines=e.target.checked;shown=48;results()};results()
 }
 function results(){
  const hits=(globalThis.ExerciseCatalog||[]).filter(e=>GymPolicy.allowed(e)&&(!onlyMachines||machine(e))&&
   (e.label+' '+e.name+' '+e.muscles.map(m=>m.name).join(' ')).toLowerCase().includes(query));
  $('gpResults').innerHTML=`<p>${hits.length} esercizi</p><div class="gym-grid">${hits.slice(0,shown).map(e=>
   `<button class="gym-card" data-gp-id="${html(e.id)}">${GymPolicy.sketch(e)}<span><b>${html(e.label)}</b><br><small>${html(e.muscles[0]?.name)} · ${html(e.equipment)}</small></span></button>`).join('')}</div>
   ${hits.length>shown?'<p><button class="soft" data-gp-more>Mostra altri</button></p>':''}`
 }
 async function commit(){
  if(!edit)return;
  if(edit.fixedGym&&!edit.rows.length){$('geDuration').textContent='Per rimuovere un impegno fisso modifica il calendario.';return}
  if([...$('geRows').querySelectorAll('input')].some(x=>!x.reportValidity()))return;
  const e=entry();if(!e||e.date!==edit.date)return;
  const rows=edit.rows.map((x,i)=>({...x,values:{...x.values,'Cambio (s)':i===edit.rows.length-1?0:60}}));
  let type=edit.original.type,gym=edit.original.gym;
  if(['gambe','alta'].includes(type)){type=rows.length?edit.group:'riposo';gym=''}
  else if(type==='riposo'&&rows.length){type=edit.group;gym=''}
  else gym=rows.length?edit.group:'';
  const next={...(D.gymEdits||{}),[edit.date]:{type,gym,group:edit.group,exercises:rows}};
  if(!await save('gymEdits',next))return;
  $('gymEditor').close();if($('ed').open&&entry())AtlasUI.open(entry())
 }
 async function reset(){
  if(!edit)return;const next={...(D.gymEdits||{})};delete next[edit.date];
  if(!await save('gymEdits',next))return;
  $('gymEditor').close();if($('ed').open&&entry())AtlasUI.open(entry())
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
