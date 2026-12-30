/* Approximate association of mobile sets with a Garmin strength activity. */
const GymMetrics=(()=>{
 function time(s){const n=Date.parse(s||'');return Number.isFinite(n)?n:null}
 function match(w,state){
  const start=time(w.startLocal),end=time(w.endLocal);if(start==null||end==null||end<=start)return null;
  const hits=[];
  for(const [id,a] of Object.entries(state.garmin?.activities||{})){
   if(!/strength|weight.?training/i.test(a.activityType?.typeKey||''))continue;
   const lo=time(a.startTimeLocal),hi=lo==null?null:lo+(+a.duration||0)*1000;
   if(lo==null||hi<=lo)continue;
   const overlap=Math.max(0,Math.min(end,hi)-Math.max(start,lo));
   if(overlap>=Math.min(120000,(end-start)*.25)&&overlap/(end-start)>=.25)hits.push({id,a,lo,hi,overlap});
  }
  hits.sort((a,b)=>b.overlap-a.overlap);
  if(!hits.length||hits[1]&&hits[1].overlap>=hits[0].overlap*.85)return null;
  return hits[0]
 }
 function summary(w,state){
  const m=match(w,state);if(!m)return null;
  const series=state.fit?.[m.id]?.ser||[];
  const sets={};
  for(const e of w.exercises||[])for(const s of e.sets||[]){
   if(!s.done)continue;const a=time(s.estimatedStart),b=time(s.finishedAt);if(a==null||b==null||b<a)continue;
   const hr=series.filter(p=>m.lo+p[0]*1000>=a&&m.lo+p[0]*1000<=b&&p[2]>=40&&p[2]<=230).map(p=>p[2]);
   if(hr.length)sets[s.id]=Math.round(hr.reduce((a,b)=>a+b,0)/hr.length)
  }
  return {id:m.id,average:+m.a.averageHR||null,sets}
 }
 function render(state){
  const root=document.getElementById('mobileHr');if(!root)return;
  const rows=Object.values(state.mobileWorkouts||{}).filter(w=>!w.deleted).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
  root.innerHTML='<h2>Palestra e frequenza cardiaca</h2><small>Associazione indicativa per sovrapposizione degli orari. I campioni per serie possono mancare.</small>'+
   (rows.map(w=>{const m=summary(w,state);return '<p><b>'+esc(w.date)+' · '+esc(w.title||'Palestra')+'</b><br>'+(m?(m.average?'FC media '+m.average+' bpm':'Attività trovata')+' · '+Object.keys(m.sets).length+' serie con campioni':'Nessuna attività Garmin associata con sufficiente certezza')+'</p>'}).join('')||'<p>Nessuna seduta mobile.</p>')
 }
 return {match,summary,render}
})();
