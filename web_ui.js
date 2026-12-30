/* Mobile companion controls. */
document.addEventListener('DOMContentLoaded',()=>{
 const bar=document.createElement('div');bar.className='web-bar';
 bar.innerHTML='<span>RefAthlete · Mobile <small id="webIndicator"></small></span><button class="soft" id="webSettings">Scambio dati</button>';
 document.body.prepend(bar);
 const dialog=document.createElement('dialog');dialog.id='webConfig';dialog.className='studio-dialog';
 dialog.innerHTML=`<div class="studio-dialog-head"><div><div class="studio-kicker">RefAthlete Mobile</div><h2>Scambio dati</h2></div><button class="soft" id="webClose">Chiudi</button></div>
 <p>Collega il repository dati privato. Il Mac deve avere RefAthlete aperto per aggiornare il piano e ricevere le serie.</p>
 <form id="webConfigForm" class="studio-filters"><label>Repository dati <input id="webRepo" required placeholder="utente/refathlete-dati"></label>
 <label>Token <input id="webToken" type="password" autocomplete="off" placeholder="Token del repository dati"></label><button>Salva e sincronizza</button></form>
 <div class="studio-actions"><button class="soft" id="webSync">Sincronizza ora</button><button class="soft" id="webBackup">Esporta copia locale</button></div>
 <p id="webStatus" aria-live="polite"></p><div id="webConflicts"></div>`;
 document.body.append(dialog);
 const el=id=>document.getElementById(id);
 function status(){
  const s=AtlasBridge.status();el('webIndicator').textContent=s.hasSnapshot?' · dati locali':' · da collegare';el('webStatus').textContent=s.message+' · '+s.pending+' modifiche in attesa';
  el('webConflicts').innerHTML=Object.entries(s.conflicts).map(([id,c])=>`<article class="fuel-panel"><b>Conflitto · ${esc(c.key)}</b><p>Il Mac ha una versione diversa.</p>
   <button class="soft" data-conflict="${id}" data-keep="0">Usa versione Mac</button> <button data-conflict="${id}" data-keep="1">Conserva modifica mobile</button></article>`).join('')
 }
 async function sync(){el('webStatus').textContent='Scambio in corso…';try{await AtlasBridge.sync();await refresh()}catch(e){el('webStatus').textContent=e.message;return}status()}
 el('webSettings').onclick=async()=>{const c=await AtlasBridge.configure();el('webRepo').value=c.repo;status();dialog.showModal()};
 el('webClose').onclick=()=>dialog.close();
 el('webConfigForm').onsubmit=async e=>{e.preventDefault();try{await AtlasBridge.configure({repo:el('webRepo').value,token:el('webToken').value});el('webToken').value='';await sync()}catch(x){el('webStatus').textContent=x.message}};
 el('webSync').onclick=sync;
 el('webBackup').onclick=async()=>{const data=await pywebview.api.data();AtlasBridge.download('refathlete-copia.json',JSON.stringify(data,null,2))};
 el('webConflicts').onclick=async e=>{const b=e.target.closest('[data-conflict]');if(!b)return;await AtlasBridge.resolve(b.dataset.conflict,b.dataset.keep==='1');status()};
 // La configurazione delle integrazioni rimane sul Mac.
 const hideDesktop=()=>{for(const id of ['gsettings','key']){const x=el(id);if(x)(id==='key'?x.closest('p'):x).hidden=true}};
 hideDesktop();
 AtlasBridge.ready.then(async()=>{status();const c=await AtlasBridge.configure();if(c.configured){try{await AtlasBridge.sync();await refresh();status()}catch{}}});
 setInterval(async()=>{if(document.visibilityState!=='visible'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')||document.querySelector('dialog[open]'))return;const c=await AtlasBridge.configure();if(c.configured){try{await AtlasBridge.sync();await refresh();status()}catch{}}},180000);
 window.addEventListener('online',async()=>{const c=await AtlasBridge.configure();if(c.configured){try{await AtlasBridge.sync();status()}catch{}}});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
});
