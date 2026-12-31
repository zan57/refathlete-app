/* Planning dashboard and session details. */
const AtlasUI=(()=>{
 let selected='',week=0,metric='form',comparison=true;
 const dateLabel=(d,opts)=>new Date(d+'T12:00:00').toLocaleDateString('it',opts);
 const short=d=>dateLabel(d,{weekday:'short',day:'numeric',month:'short'});
 const clock=m=>hms(Math.round(m*60));
 const name=e=>AtlasCore.goals[e.type]?.[0]||PL[e.type]?.[0]||e.type;
 const color=t=>({riposo:'#a0aaa6',recupero:'#75a994',attivazione:'#bd9a42',facile:'#24896d',soglia:'#b67833',intervalli:'#c45c49',sprint:'#a94b7a',gambe:'#657a46',alta:'#398b91',partita:'#314d68'}[t]||'#657a46');
 const rec=e=>!e.locked&&!e.done&&dayRecipe(e)||{focus:AtlasCore.goals[e.type]?.slice(2)||[0,0,0],goal:'Impegno registrato nel calendario'};
 const kind=e=>e.locked?'Impegno fisso':e.done?'Svolta':e.ai?'Coach Gemini':'Proposta';
 const fmt=v=>Math.round(v).toLocaleString('it');
 function series(E,S){
  const init=pmc(S.filter(x=>x.date<today)).at(-1)||{c:0,a:0};
  let c=init.c,a=init.a,cc=c,aa=a;
  return E.map(e=>{
   const l=e.load||0;c+=(l-c)/42;a+=(l-a)/7;
   const alt=e.date===selected?0:l;cc+=(alt-cc)/42;aa+=(alt-aa)/7;
   const val=(c,a)=>metric==='fitness'?c:metric==='fatigue'?a:c-a;
   return {date:e.date,v:val(c,a),alt:val(cc,aa)};
  })
 }
 function graph(E,S){
  if(!E.length)return '';
  const extended=[...E,...Array.from({length:7},(_,i)=>({date:plusDate(E.at(-1).date,i+1),load:0}))];
  const v=series(extended,S);
  const W=720,H=205,left=46,right=16,top=14,bottom=30,all=v.flatMap(x=>comparison?[x.v,x.alt]:[x.v]);
  let lo=Math.min(0,...all),hi=Math.max(1,...all),pad=(hi-lo)*.12;lo-=pad;hi+=pad;
  const x=i=>left+i*(W-left-right)/Math.max(1,v.length-1),y=z=>top+(hi-z)/(hi-lo)*(H-top-bottom);
  const pts=k=>v.map((p,i)=>x(i)+','+y(p[k])).join(' ');
  const ticks=Array.from({length:5},(_,i)=>lo+(hi-lo)*i/4);
  const idx=v.findIndex(p=>p.date===selected),label=metric==='fitness'?'Forma cronica':metric==='fatigue'?'Fatica acuta':'Freschezza';
  return `<div class="atlas-chart-head"><div><h3>Effetto sul corpo</h3><p>14 giorni pianificati + 7 giorni ipotetici senza carico</p></div>
   <div class="atlas-switch">${[['form','Freschezza'],['fitness','Forma'],['fatigue','Fatica']].map(([k,n])=>`<button data-atlas-action="metric" data-value="${k}" aria-pressed="${metric===k}">${n}</button>`).join('')}</div></div>
   <svg class="atlas-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}, confronto con la seduta selezionata">
   ${ticks.map(t=>`<line x1="${left}" x2="${W-right}" y1="${y(t)}" y2="${y(t)}" stroke="#dce6e1"/><text x="${left-7}" y="${y(t)+4}" text-anchor="end">${fmt(t)}</text>`).join('')}
   ${comparison?`<polyline points="${pts('alt')}" fill="none" stroke="#879b93" stroke-width="2" stroke-dasharray="6 5"/>`:''}
   <line x1="${x(E.length-1)}" x2="${x(E.length-1)}" y1="${top}" y2="${H-bottom}" stroke="#879b93" stroke-dasharray="3 4"/>
   <polyline points="${pts('v')}" fill="none" stroke="#08776b" stroke-width="3" stroke-linejoin="round"/>
   ${idx>=0?`<line x1="${x(idx)}" x2="${x(idx)}" y1="${top}" y2="${H-bottom}" stroke="#08776b" opacity=".4"/><circle cx="${x(idx)}" cy="${y(v[idx].v)}" r="5" fill="#08776b" stroke="white" stroke-width="2"/>`:''}
   ${v.map((p,i)=>i%4===0||i===E.length-1||i===v.length-1?`<text x="${x(i)}" y="${H-7}" text-anchor="middle">${dateLabel(p.date,{day:'numeric',month:'short'})}</text>`:'').join('')}</svg>
   <div class="atlas-legend"><span><i></i>Piano completo</span><button data-atlas-action="compare" aria-pressed="${comparison}"><i></i> Senza la seduta selezionata</button></div>
   <small>Unità del modello di carico. Il confronto mantiene invariati gli altri giorni e non misura direttamente la risposta fisiologica.</small>`;
 }
 function focus(e){
  const r=rec(e),imp=AtlasCore.impact(e,r);
  const rows=[['Base aerobica',imp.aerobic],['Potenza aerobica',imp.intensity],['Velocità',imp.speed],[' Arti inferiori',imp.legs],['Forza',imp.strength]];
  const desc=['Minimo','Basso','Medio','Alto'];
  return `<div class="atlas-focus">${rows.map(([n,v])=>`<div><span>${n}</span><div class="atlas-meter" aria-label="${desc[v]}">${[1,2,3].map(i=>`<i class="${i<=v?'filled':''}"></i>`).join('')}</div><small>${desc[v]}</small></div>`).join('')}</div>`;
 }
 function restReasons(e,E,S){
  const i=E.indexOf(e),o=popts(),out=[],dow=new Date(e.date+'T12:00:00').getDay(),base=(CACHE?.need||0)/2;
  if(!o.days.includes(dow))out.push('Giorno fuori dalle disponibilità.');
  if(D.diary?.[today]?.pain?.length)out.push('Fastidio registrato, priorità alla rivalutazione.');
  if(i===0&&status(S).level>=2)out.push('Oggi il recupero è prioritario o i dati di prontezza sono insufficienti.');
  const prior=E[i-1],next=E[i+1];
  if(prior&&['partita','soglia','intervalli','sprint','gambe'].includes(prior.type))out.push('Giornata impegnativa precedente.');
  if(next&&next.locked&&['partita','soglia','intervalli','sprint','gambe'].includes(next.type))out.push('Impegno intenso già fissato il giorno successivo.');
  if(E.slice(i+1,i+3).some(x=>x.type==='partita'&&(eventsFor(x.date).find(v=>v.type==='partita')?.importance??1)>=2))out.push('Gara importante vicina.');
  if(base>0){
   const start=Math.floor(i/7)*7,week=E.slice(start,start+7),load=week.reduce((a,x)=>a+x.load,0);
   if(load>=base*(i<7?1.08:1.134))out.push('Il carico pianificato della settimana raggiunge il riferimento di crescita.');
  }
  return out.length?out:['Il motore ha distribuito gli stimoli sugli altri giorni entro i vincoli del piano.'];
 }
 function context(e,E){
  const next=E.find(x=>x.type==='partita'&&x.date>=e.date),ph=phase(e.date).n;
  const dist=next?gap(e.date,next.date):null,importance=next?eventsFor(next.date).find(x=>x.type==='partita')?.importance??1:0;
  const why=[ph];
  if(next)why.push(dist===0?'Gara in calendario':`Gara tra ${dist} giorni · importanza ${['bassa','normale','alta','massima'][importance]||'normale'}`);
  if(e.locked)why.push('Impegno fissato nel calendario');
  else if(e.done)why.push('Seduta già registrata');
  else if(e.type==='riposo')why.push('Recupero tra gli stimoli programmati');
  else why.push('Distribuzione vincolata a disponibilità e carico recente');
  return why.join(' · ')
 }
 function target(e){
  const f=fitness(),hr=f.hm>f.rest&&f.rest>0,vd=f.tv||f.perf;
  const ranges={facile:[.6,.72,.65,.74],recupero:[.5,.6,0,0],attivazione:[.55,.7,0,0],
   soglia:[.78,.87,.88,.92],intervalli:[.85,.95,.95,1]};
  const r=ranges[e.type],out=[];
  if(r&&hr)out.push(`FC indicativa ${Math.round(f.rest+(f.hm-f.rest)*r[0])}–${Math.round(f.rest+(f.hm-f.rest)*r[1])} bpm`);
  if(r&&vd>0&&r[2])out.push('Ritmo indicativo '+paceAt(vd*r[2])+' – '+paceAt(vd*r[3]));
  const guide={facile:'Parla in frasi complete. Riduci il ritmo se il respiro diventa impegnativo.',
   recupero:'Movimento molto facile, senza accumulare fatica.',attivazione:'Progressioni fluide, senza cercare la velocità massima.',
   soglia:'Mantieni uno sforzo regolare, con margine alla fine di ogni ripetuta.',
   intervalli:'Ripetizioni uniformi. La FC arriva in ritardo: usa anche lo sforzo percepito.',
   sprint:'Accelera con tecnica pulita. Allunga il recupero se perdi velocità o controllo.',
   gambe:'Scegli un carico che lasci 2–3 ripetizioni in riserva. Interrompi in caso di dolore.',
   alta:'Mantieni 2–3 ripetizioni in riserva e tecnica stabile.',partita:'Segui le esigenze della gara.',riposo:'Nessun lavoro intenso programmato.'};
  return `<div class="atlas-target"><b>Indicazioni di esecuzione</b><p>${esc(guide[e.type]||'Segui il contenuto concordato.')}</p>
   ${out.map(x=>`<span>${esc(x)}</span>`).join('')}
   ${out.length?'<small>Riferimenti stimati da FC o prestazioni recenti. Conferma con le sensazioni.</small>':''}</div>`
 }
 function timeline(B){
  const st=AtlasCore.steps(B),s=st.map(x=>({...x,d:x.t==='time'?x.v:x.t==='distance'?x.v/5.5:x.v*4}));
  if(!s.length)return '';
  const sum=s.reduce((a,x)=>a+x.d,0)||1;
  return `<div class="atlas-timeline"><b>Sequenza della seduta</b><div class="atlas-track" role="img" aria-label="Distribuzione temporale indicativa delle fasi">
   ${s.map(x=>`<i style="flex:${Math.max(.01,x.d/sum*100)};background:${x.i===1?'#cad8d0':x.i===2?'#8eb9a6':x.i===3?'#a6cbbc':'#187762'}" title="${esc(x.n)}"></i>`).join('')}</div>
   <div class="atlas-legend"><span>● Lavoro</span><span>◯ Recupero</span><span>Preparazione e defaticamento in verde chiaro</span></div>
   <small>Durata indicativa, soprattutto per distanze e serie a ripetizioni.</small></div>`
 }
 function effect(e){
  const d=AtlasCore.counterfactual(0,0,e.load,3),now=d[0],later=d[2];
  return `Fatica +${now.a.toFixed(1)} UA a fine giornata, +${later.a.toFixed(1)} dopo 48 ore. Freschezza ${now.form.toFixed(1)} UA a fine giornata rispetto all’assenza della seduta.`
 }
 function summary(e,E,S){
  const r=rec(e),next=E.find(x=>x.type==='partita'&&x.date>=e.date),v=series(E,S),i=E.indexOf(e);
  const a=v[i],delta=a?a.v-a.alt:0;
  return `<div class="atlas-selected">
   <div class="atlas-eyebrow">Seduta selezionata · ${short(e.date)}${e.dose?` · Versione breve`:``}</div>
   <div class="atlas-selected-head"><div><h2>${esc(name(e))}${e.gym?' + '+esc(PL[e.gym]?.[0]):''}</h2><p>${esc(r.goal||'')}</p></div>
   <button class="atlas-primary" data-atlas-action="open">Apri seduta <span aria-hidden="true">→</span></button></div>
   <p class="atlas-context">${esc(context(e,E))}</p>
   <div class="atlas-stats"><div><small>Durata</small><b>${clock(e.min)}</b></div><div><small>Carico previsto</small><b>${fmt(e.load)} <em>UA</em></b></div>
   <div><small>Stato</small><b>${kind(e)}</b></div><div><small>Prossima gara</small><b>${next?short(next.date):'Non in calendario'}</b></div></div>
   <div class="atlas-effect"><b>Effetto sul modello</b><p>${effect(e)}</p></div>
   ${e.type==='riposo'||e.type==='recupero'?`<div class="atlas-reasons"><b>Perché recupero?</b>${restReasons(e,E,S).map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:''}
   <h3>Stimolo previsto</h3>${focus(e)}<small>Distribuzione qualitativa per tipo di seduta. La risposta individuale può variare.</small>
   </div>`;
 }
 function warnings(E,S){
  const out=[],o=popts(),pain=!!D.diary?.[today]?.pain?.length;
  const baseline=(CACHE?.need||0)/2;
  if(baseline>0){
   for(let w=0;w<2;w++){
    const week=E.slice(w*7,w*7+7),fixed=week.filter(x=>x.locked&&!x.done).reduce((a,x)=>a+x.load,0);
    const target=baseline*(w===0?1.08:1.134);
    if(fixed>target)out.push('Settimana '+(w+1)+': gli impegni fissi superano il riferimento di carico ('+fmt(fixed)+' / '+fmt(target)+' UA). Controlla il calendario.');
   }
  }
  if(pain)out.push('Fastidio registrato. Le proposte intense sono sospese. Rivaluta prima di riprendere.');
  if(E.filter(x=>x.min>0&&!x.locked&&!x.done).length<2)out.push('Poche sedute proponibili. Controlla le disponibilità e gli impegni.');
  for(let i=0;i<E.length;i++){
   const e=E[i];if(!e.locked||e.done)continue;
   const events=eventsFor(e.date);
   if(events.some(x=>x.overlap))out.push(short(e.date)+': gara presente anche negli impegni fissi. Le due registrazioni sono state considerate una sola gara, con durata maggiore.');
   if(events.length>1)out.push(short(e.date)+': '+events.length+' impegni nello stesso giorno ('+events.map(x=>PL[x.type]?.[0]||x.type).join(', ')+'). Verifica che siano tutti effettivi.');
   if(e.min>o.max||!o.days.includes(new Date(e.date+'T12:00:00').getDay()))out.push(short(e.date)+': impegno fisso fuori dalla disponibilità ordinaria.');
   if(i>0&&['partita','sprint','intervalli','soglia','gambe'].includes(e.type)&&
      ['partita','sprint','intervalli','soglia','gambe'].includes(E[i-1].type)&&E[i-1].locked)
    out.push(short(e.date)+': due impegni intensi consecutivi. Verifica il recupero.');
   if(pain&&['partita','sprint','intervalli','soglia','gambe'].includes(e.type))out.push(short(e.date)+': impegno intenso con fastidio segnalato. Valuta l’idoneità prima di partecipare.');
   if(e.type==='partita'&&(eventsFor(e.date).find(x=>x.type==='partita')?.importance??1)>=2&&i>0&&
      ['sprint','intervalli','soglia','gambe','partita'].includes(E[i-1].type))
    out.push(short(e.date)+': gara importante dopo una giornata impegnativa già fissata.');
  }
  return out.length?`<div class="atlas-warnings"><b>Da verificare</b>${[...new Set(out)].map(x=>`<p>${esc(x)}</p>`).join('')}<button class="soft" data-atlas-action="settings">Rivedi disponibilità e impegni</button></div>`:''
 }
 function explanation(E){
  const fixed=E.filter(x=>x.locked&&!x.done),optional=E.filter(x=>!x.locked&&!x.done&&x.min>0);
  const base=(CACHE?.need||0)/2,rows=[];
  for(let w=0;w<2;w++){
   const part=E.slice(w*7,w*7+7),locked=part.filter(x=>x.locked&&!x.done),free=part.filter(x=>!x.locked&&!x.done&&x.min>0);
   rows.push(`<p><b>Settimana ${w+1}</b> · ${locked.length} giorni con impegni fissi, ${free.length} proposte aggiuntive.
    Carico fisso ${fmt(locked.reduce((a,x)=>a+x.load,0))} UA, proposte ${fmt(free.reduce((a,x)=>a+x.load,0))} UA.</p>`)
  }
  return `<details class="atlas-reasons"><summary>Come viene distribuito il carico</summary>${rows.join('')}
   <p>${base>0?'Riferimento settimanale dallo storico: '+fmt(base)+' UA.':'Storico insufficiente per un riferimento settimanale stabile.'}</p>
   <p>Il motore cerca una distribuzione di fondo, qualità e forza. Il riferimento settimanale di crescita è indicativo e il costo delle proposte aumenta quando il carico previsto lo supera. Gli impegni fissi restano inclusi. Sono disponibili sedute brevi e combinazioni con la palestra.</p>
   <p>Le intensità delle sedute senza RPE registrato sono stime. Controlla gli impegni ricorrenti e i giorni con più eventi.</p></details>`
 }
 function render(E,S){
  if(!E.length){$('atlasCalendar').textContent='Piano in elaborazione';return}
  if(!E.some(e=>e.date===selected)){selected=E[0].date;week=0}
  const i=E.findIndex(e=>e.date===selected),e=E[i],groups=[E.slice(0,7),E.slice(7,14)],g=groups[week]||groups[0];
  const total=g.reduce((s,x)=>s+x.load,0),mins=g.reduce((s,x)=>s+x.min,0),matches=g.filter(x=>x.type==='partita').length;
  const high=g.filter(x=>['soglia','intervalli','sprint','gambe'].includes(x.type)).length;
  $('atlasCalendar').innerHTML=`<div class="atlas-hero"><div class="atlas-eyebrow">Programmazione · 14 giorni · ${esc(phase(today).n)}</div>
    <h1>Il tuo piano di allenamento</h1><p>Resistenza per la gara, velocità per gli scatti e forza per sostenere il carico.</p>
    <div class="atlas-hero-stats"><div><small>Tempo settimana</small><b>${clock(mins)}</b></div>
    <div><small>Carico settimana</small><b>${fmt(total)} UA</b></div><div><small>Sedute impegnative</small><b>${high}</b></div><div><small>Gare</small><b>${matches}</b></div></div>
   </div>
   <div class="atlas-calendar-head"><div><h2>Calendario</h2><p>${short(g[0].date)} – ${short(g.at(-1).date)}</p></div>
    <div class="atlas-switch">${[0,1].map(n=>`<button data-atlas-action="week" data-value="${n}" aria-pressed="${week===n}">Settimana ${n+1}</button>`).join('')}</div></div>
   <div class="atlas-days">${g.map(x=>`<button class="atlas-day ${x.date===selected?'selected':''}" data-atlas-action="select" data-value="${x.date}" aria-pressed="${x.date===selected}" style="--sport:${color(x.type)}">
    <span class="atlas-day-date">${dateLabel(x.date,{weekday:'short',day:'numeric'})}</span><b>${esc(name(x))}</b>
    <small>${x.gym?' + '+esc(PL[x.gym]?.[0]):'&nbsp;'}</small><span class="atlas-day-bottom">${clock(x.min)} · ${fmt(x.load)} UA</span>
    ${x.locked?'<span class="atlas-fixed">Fisso</span>':x.done?'<span class="atlas-fixed">Svolta</span>':''}</button>`).join('')}</div>
   <div class="atlas-layout">${summary(e,E,S)}<div class="atlas-impact">${graph(E,S)}</div></div>
   ${explanation(E)}
   ${warnings(E,S)}
   <p class="atlas-note">Il motore considera disponibilità, recupero e importanza delle gare. Modifica questi dati nelle sezioni qui sotto per ricalcolare il piano.</p>`;
 }
 function describe(n,v){
  if(v.Ripetizioni!=null)return `${v.Serie||1} serie × ${v.Ripetizioni} rip. · ${v.Kg?v.Kg+' kg':'carico da scegliere'} · recupero ${v['Recupero (s)']??90} s`;
  if(v.Secondi!=null)return `${v.Serie||1} serie × ${v.Secondi} s · recupero ${v['Recupero (s)']??45} s`;
  if(v.Minuti!=null)return `${v.Serie>1?v.Serie+' × ':''}${+(v.Minuti).toFixed(1)} min`;
  return `${v.Serie||1} serie × ${v.Ripetute||1} × ${v.Metri?v.Metri+' m':v['Forte (s)']+' s'} · recupero ${v['Piano (s)']??v['Recupero (s)']??30} s${v.Serie>1?' · pausa serie '+(v['Pausa serie (s)']??180)+' s':''}`;
 }
 function open(e){
  const B=dayBlocks(e),r=rec(e),isG=b=>/Palestra|Preparazione forza/.test(b.n);
  $('eh').innerHTML=`<div class="atlas-modal-head"><button class="soft" data-x="close">Chiudi</button><div class="atlas-eyebrow">${short(e.date)} · ${kind(e)}${e.dose?` · Versione breve`:``}</div>
   <h1>${esc(name(e))}${e.gym?' + '+esc(PL[e.gym]?.[0]):''}</h1><p>${esc(r.goal||'')}</p>
   <div class="atlas-stats"><div><small>Durata</small><b>${clock(e.min)}</b></div><div><small>Carico</small><b>${fmt(e.load)} UA</b></div></div></div>`;
   if(!B.some(b=>b.e.length)||e.type==='riposo')$('eb').innerHTML='<p class="atlas-note">Nessuna seduta da eseguire. Mantieni il recupero previsto.</p>';
   else $('eb').innerHTML=target(e)+timeline(B)+B.filter(b=>b.e.length).map((b,i)=>`<div class="atlas-phase"><div class="atlas-phase-index">${i+1}</div><div><div class="atlas-phase-title"><h2>${esc(b.n)}</h2><b>${clock(AtlasCore.total([b])/60)}</b></div>
     ${b.e.map(([n,v])=>`<div class="atlas-ex"><div><b>${esc(n)}</b><small>${esc(describe(n,v))}</small></div>
     ${animId(n)?`<button class="soft" data-anim="${esc(animId(n))}">Tecnica</button>`:''}</div>`).join('')}</div></div>`).join('');
   const hasGym=B.some(isG),hasRun=B.some(b=>!isG(b))&&e.type!=='partita';
   $('ct').innerHTML=`${!e.done?'<p><button class="soft" data-gym-edit>Modifica esercizi palestra</button></p>':''}<h2>Esportazione</h2><p>Salva il file FIT e trasferiscilo all'orologio. I carichi in palestra senza storico vanno scelti sul posto con tecnica stabile.</p>
    ${hasRun&&e.type!=='riposo'?'<button data-watch="0">Esporta corsa</button> ':''}${hasGym?'<button data-watch="1">Esporta palestra</button>':''}`;
   $('cq').innerHTML='';if(!$('ed').open)$('ed').showModal()
 }
 function action(d){
  if(d.atlasAction==='settings'){
   const settings=$('atlasSettings');settings.querySelector('details').open=true;settings.scrollIntoView({behavior:'smooth',block:'start'});return
  }
  if(d.atlasAction==='select')selected=d.value;
  if(d.atlasAction==='week'){week=+d.value;const E=planner(sessions(),status(sessions()).level);selected=E[week*7]?.date||selected}
  if(d.atlasAction==='metric')metric=d.value;
  if(d.atlasAction==='compare')comparison=!comparison;
  if(d.atlasAction==='open'){openDay(selected);return}
  render(planner(sessions(),status(sessions()).level),sessions());
 }
 function exportFit(gym){
  const e=entry();if(!e)return;const B=dayBlocks(e),g=b=>/Palestra|Preparazione forza/.test(b.n);
  const chosen=B.filter(b=>g(b)===gym),st=AtlasCore.steps(chosen,gym?'gym':'run');
  if(st.length)call('workout',`RefAthlete ${EDAY.slice(5)} ${gym?'palestra':'corsa'}`,gym?'gym':'run',st)
   .then(r=>{if(r.ok)alert('File salvato. Copialo in GARMIN/NewFiles con il cavo.')}).catch(fail)
 }
 return {render,open,action,export:exportFit};
})();
