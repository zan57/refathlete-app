/* Shared strength history, workload and conservative progression estimates. */
(function(root){
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const areas=['Gambe','Petto','Schiena','Spalle','Braccia','Core','Altro'];
 function area(m){
  if(/quadricipit|glute|femoral|polpacc|adduttor|abduttor|flessor.*anca|gambe/.test(m))return 'Gambe';
  if(/petto|pettoral/.test(m))return 'Petto';
  if(/dorsal|schiena|trapez|romboid|lombar/.test(m))return 'Schiena';
  if(/deltoid|spall|cuffia/.test(m))return 'Spalle';
  if(/bicip|tricip|avambracc|brachial/.test(m))return 'Braccia';
  if(/addom|core|obliqu/.test(m))return 'Core';return 'Altro'
 }
 function build(raw,lookup,parseDate){
  const exercises=new Map(),seen=new Set();let duplicates=0;
  for(const s of raw||[]){
   if(!s||/warm.?up|riscald/i.test(s.set_type||''))continue;
   if(s.mobileSetId){const k=s.mobileSessionId+'/'+s.mobileSetId;if(seen.has(k))continue;seen.add(k)}
   const name=s.exercise_title||s.name;if(!name)continue;
   const item=lookup(s.exercise_id||'')||lookup(name),id=item?.id||norm(name);
   const date=parseDate(s.start_time||s.date||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))continue;
   const kg=Math.max(0,+s.weight_kg||0),reps=Math.max(0,+s.reps||0),seconds=Math.max(0,+s.seconds||0);
   if(!reps&&!seconds)continue;
   const muscles=item?.muscles?.length?item.muscles.map(m=>[area(norm(m.name)),Math.max(0,+m.share||0)]):[['Altro',1]];
   const shares={};for(const [a,w] of muscles)shares[a]=(shares[a]||0)+w;
   const sum=Object.values(shares).reduce((a,b)=>a+b,0)||1;
   for(const a in shares)shares[a]/=sum;
   const primary=muscles[0]?.[0]||'Altro';
   if(!exercises.has(id))exercises.set(id,{id,name:item?.label||name,primary,shares,sessions:new Map()});
   const e=exercises.get(id),key=s.mobileSessionId?'mobile:'+s.mobileSessionId:s.manualSessionId?'manual:'+s.manualSessionId:String(s.start_time||date)+'|'+String(s.title||'');
   if(!e.sessions.has(key))e.sessions.set(key,{date,key,sets:[]});
   const rir=s.rir==null||s.rir===''?null:Math.max(0,Math.min(10,+s.rir||0));
   e.sessions.get(key).sets.push({kg,reps,seconds,rir,source:s.mobileSessionId?'Mobile':s.manualSessionId?'Manuale':'Importato'});
  }
  const list=[...exercises.values()].map(e=>{
   const sessions=[...e.sessions.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
   for(const s of sessions){
    s.volume=s.sets.reduce((a,x)=>a+x.kg*x.reps,0);s.reps=s.sets.reduce((a,x)=>a+x.reps,0);
    s.count=s.sets.length;s.maxKg=Math.max(0,...s.sets.map(x=>x.kg));
    s.e1rm=Math.max(0,...s.sets.filter(x=>x.kg>0&&x.reps>=1&&x.reps<=12).map(x=>x.reps===1?x.kg:x.kg*(1+x.reps/30)));
   }
   return {...e,sessions}
  }).sort((a,b)=>a.name.localeCompare(b.name,'it'));
  return {exercises:list,areas}
 }
 function suggest(history,id,excludeDate='',target=12){
  const e=history?.exercises.find(x=>x.id===id);
  const sessions=(e?.sessions||[]).filter(s=>!excludeDate||s.date<excludeDate),last=sessions.at(-1);
  if(!last)return null;
  const sets=last.sets.filter(x=>x.reps>0),weighted=sets.filter(x=>x.kg>0);
  if(!sets.length)return null;
  const kg=weighted.length?Math.min(...weighted.map(x=>x.kg)):0,rep=Math.min(...sets.map(x=>x.reps));
  const recent=sessions.slice(-2),ready=kg>0&&recent.length===2&&recent.every(s=>s.sets.length>=sets.length&&
   s.sets.every(x=>x.kg===kg&&x.reps>=target&&x.rir!=null&&x.rir>=2));
  const step=kg>=20?2.5:1;
  return {date:last.date,last:last.sets,sets:Math.min(5,sets.length),reps:Math.min(target,Math.max(1,ready?Math.min(10,target):rep)),
   kg:ready?Math.round((kg+step)*10)/10:kg,reason:ready?'Due sedute al limite alto con almeno 2 RIR. Incremento indicativo.':
    'Riparti dall’ultimo carico comparabile. Aumenta solo quando tecnica e ripetizioni lo consentono.'}
 }
 function summary(history,from=''){
  const byDay=new Map(),macro=Object.fromEntries(areas.map(a=>[a,{volume:0,sets:0,exercises:0,ratios:[]}]));
  const ratios=[];
  for(const e of history.exercises){
   const ss=e.sessions.filter(s=>s.date>=from);if(!ss.length)continue;
   const usable=ss.filter(s=>s.e1rm>0),base=usable[0]?.e1rm,last=usable.at(-1)?.e1rm;
   if(usable.length>=2&&base>0){const ratio=last/base;ratios.push(ratio);macro[e.primary].ratios.push(ratio)}
   macro[e.primary].exercises++;
   for(const s of ss){
    const d=byDay.get(s.date)||{date:s.date,volume:0,sets:0,reps:0};d.volume+=s.volume;d.sets+=s.count;d.reps+=s.reps;byDay.set(s.date,d);
    for(const [a,w] of Object.entries(e.shares)){macro[a].volume+=s.volume*w;macro[a].sets+=s.count*w}
   }
  }
  const index=v=>v.length?100*Math.exp(v.reduce((a,x)=>a+Math.log(x),0)/v.length):null;
  const days=[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date));
  return {days,macro,index:index(ratios),comparable:ratios.length,
   volume:days.reduce((a,x)=>a+x.volume,0),sets:days.reduce((a,x)=>a+x.sets,0),
   reps:days.reduce((a,x)=>a+x.reps,0)};
 }
 root.StrengthProgress={build,suggest,summary,areas,norm};
})(globalThis);
