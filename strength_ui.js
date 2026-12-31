/* Strength dashboard shared by Atlas and Mobile. */
(function(root){
 let area='',exercise='',range=90,metric='e1rm';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>n==null?'–':Number(n).toLocaleString('it-IT',{maximumFractionDigits:1});
 function chart(points,key,unit){
  const v=points.filter(p=>p[key]!=null&&p[key]>0);
  if(!v.length)return '<p>Nessun dato confrontabile.</p>';
  const max=Math.max(...v.map(p=>p[key]))||1,min=0,w=500,h=120;
  const xy=v.map((p,i)=>[12+i*(w-24)/Math.max(1,v.length-1),h-10-p[key]/max*(h-22)]);
  return '<svg viewBox="0 0 500 125" role="img" aria-label="Andamento nel tempo" style="width:100%;height:auto;max-height:180px">'+
   [30,65,100].map(y=>'<path d="M12 '+y+'H488" stroke="#d7e4dc" stroke-width="1"/>').join('')+
   '<polyline fill="none" stroke="#197658" stroke-width="3" stroke-linejoin="round" points="'+xy.map(p=>p.join(',')).join(' ')+'"/>'+
   xy.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#197658"><title>'+esc(v[i].date)+' · '+fmt(v[i][key])+' '+esc(unit)+'</title></circle>').join('')+
   '</svg><small>'+esc(v[0].date)+' · '+fmt(v[0][key])+' '+esc(unit)+' → '+esc(v.at(-1).date)+' · '+fmt(v.at(-1)[key])+' '+esc(unit)+'</small>'
 }
 function mount(id){
  const box=document.getElementById(id);if(!box)return;
  const H=strengthData(),from=range?ago(range):'',sum=StrengthProgress.summary(H,from);
  const items=H.exercises.filter(e=>!area||e.primary===area);
  if(!items.some(e=>e.id===exercise))exercise=items[0]?.id||'';
  const e=items.find(x=>x.id===exercise),ss=(e?.sessions||[]).filter(s=>s.date>=from);
  const areas=StrengthProgress.areas;
  const part=area?sum.macro[area]:null,index=part?StrengthProgressIndex(part.ratios):sum.index;
  const volume=part?part.volume:sum.volume,sets=part?part.sets:sum.sets;
  box.innerHTML='<div class="strength-board"><h2>Progressi palestra</h2><p>Serie effettivamente registrate, escluse quelle di riscaldamento.</p>'+
   '<div class="strength-controls"><label>Periodo <select data-sel="range">'+[[30,'30 giorni'],[90,'90 giorni'],[365,'1 anno'],[0,'Tutto']].map(([v,n])=>'<option value="'+v+'" '+(range===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
   '<label>Area <select data-sel="area"><option value="">Tutto il corpo</option>'+areas.map(a=>'<option '+(a===area?'selected':'')+'>'+a+'</option>').join('')+'</select></label></div>'+
   '<div class="strength-stats"><span>Volume <b>'+fmt(volume)+' kg</b></span><span>Serie '+(area?'attribuite':'')+' <b>'+fmt(sets)+'</b></span>'+
   '<span>Indice forza <b>'+(index==null?'–':fmt(index))+'</b></span></div>'+
   '<small>Indice 100 all’inizio per ogni esercizio confrontabile, basato sul massimale stimato. Il volume è kg × ripetizioni, ripartito per area secondo il catalogo. Non misura da solo la forza.</small>'+
   '<h3>Volume per giorno</h3>'+chart(area?areaDays(H,area,from):sum.days,'volume','kg')+
   '<h3>Andamento per esercizio</h3><div class="strength-controls"><label>Esercizio <select data-sel="exercise">'+items.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===exercise?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>'+
   '<label>Indicatore <select data-sel="metric">'+[['e1rm','Massimale stimato'],['maxKg','Peso massimo'],['volume','Volume'],['reps','Ripetizioni'],['count','Serie']].map(([k,n])=>'<option value="'+k+'" '+(k===metric?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'+
   (ss.length?chart(ss,metric,['e1rm','maxKg','volume'].includes(metric)?'kg':'')+
    '<div class="strength-history">'+[...ss].reverse().map(s=>'<p><b>'+esc(s.date)+'</b> · '+s.count+' serie · '+s.reps+' rip. · '+fmt(s.volume)+' kg<br><small>'+s.sets.map(x=>fmt(x.kg)+' kg × '+fmt(x.reps)+(x.rir==null?'':' · RIR '+x.rir)).join(' / ')+'</small></p>').join('')+'</div>':'<p>Nessuna seduta nel periodo selezionato.</p>')+
   '<small>Massimale stimato con Epley per serie da 2 a 12 ripetizioni. I carichi a corpo libero e gli esercizi a tempo non sono direttamente confrontabili.</small>'+
   (!root.ATLAS_WEB?manualForm(): '')+'</div>';
  box.onchange=ev=>{const k=ev.target.dataset.sel;if(!k)return;
   if(k==='area'){area=ev.target.value;exercise=''}if(k==='exercise')exercise=ev.target.value;
   if(k==='metric')metric=ev.target.value;if(k==='range')range=+ev.target.value;mount(id)};
  const form=box.querySelector('#strengthLog');if(form)form.onsubmit=async ev=>{
   ev.preventDefault();if(!form.reportValidity())return;
   const f=new FormData(form),item=GymPolicy.lookup(f.get('exercise'));if(!item)return;
   const date=String(f.get('date')),sid=Date.now().toString(36)+Math.random().toString(36).slice(2);
   const rows=Array.from({length:+f.get('sets')},()=>({title:'Palestra',start_time:date+'T12:00:00.000',
    end_time:date+'T13:00:00.000',exercise_title:item.label,exercise_id:item.id,
    weight_kg:String(+f.get('kg')),reps:String(+f.get('reps')),rir:f.get('rir')===''?null:+f.get('rir'),
    set_type:'normal',manualSessionId:sid}));
   if(await save('mysets',[...(D.mysets||[]),...rows])){exercise=item.id;area='';mount(id)}
  }
 }
 function StrengthProgressIndex(v){return v.length?100*Math.exp(v.reduce((a,x)=>a+Math.log(x),0)/v.length):null}
 function areaDays(H,a,from){
  const m=new Map();for(const e of H.exercises)for(const s of e.sessions)if(s.date>=from)
   m.set(s.date,(m.get(s.date)||0)+s.volume*(e.shares[a]||0));
  return [...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,volume])=>({date,volume}))
 }
 function manualForm(){
  return '<details><summary>Registra serie sul Mac</summary><form id="strengthLog" class="strength-controls">'+
   '<label>Data <input name="date" type="date" value="'+today+'" max="'+today+'" required></label>'+
   '<label>Esercizio <select name="exercise" required>'+ExerciseCatalog.filter(e=>GymPolicy.allowed(e)).map(e=>'<option value="'+esc(e.id)+'" '+(e.id===exercise?'selected':'')+'>'+esc(e.label)+'</option>').join('')+'</select></label>'+
   [['sets','Serie',3,1,20],['reps','Ripetizioni',10,1,200],['kg','Kg',0,0,500],['rir','RIR facoltativo','',0,10]].map(([k,n,v,min,max])=>
    '<label>'+n+' <input name="'+k+'" type="number" min="'+min+'" max="'+max+'" step="'+(k==='kg'?'0.5':'1')+'" value="'+v+'" '+(k==='rir'?'':'required')+'></label>').join('')+
   '<button>Salva serie svolte</button></form></details>'
 }
 root.StrengthUI={mount};
})(globalThis);
