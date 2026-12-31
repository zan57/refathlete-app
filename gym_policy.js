/* Machine-first gym prescriptions and exercise illustrations. */
(function(root){
 const groups={
  alta:['machine-chest-press','machine-neutral-row','lat-pulldown','selectorized-overhead-press-machine','machine-tricep-extension','machine-lateral-raise','machine-pec-fly'],
  gambe:['machine-leg-press','seated-leg-curl','machine-hip-thrust','machine-leg-extension','machine-seated-calf-raise','machine-hip-abduction','machine-hip-adduction']
 };
 const catalog=()=>root.ExerciseCatalog||[];
 let index;const lookup=id=>(index??=new Map(catalog().map(e=>[e.id,e]))).get(id);
 const banned=e=>/bench|panca/i.test((e?.id||'')+' '+(e?.label||''));
 const allowed=e=>!!e&&!banned(e);
 function blocks(group,ctx={}){
  const cap=Math.min(60,Number(ctx.gymMax??60),Number(ctx.max??90));
  if(Array.isArray(ctx.gymExercises)){
   const rows=ctx.gymExercises.filter(x=>allowed(lookup(x.id))).map(x=>{
    const e=lookup(x.id),v=x.values||{};
    return [e.label,{Serie:Math.max(1,Math.min(10,+v.Serie||3)),Ripetizioni:Math.max(1,Math.min(50,+v.Ripetizioni||10)),
     Kg:Math.max(0,+v.Kg||0),'Recupero (s)':Math.max(30,Math.min(300,+v['Recupero (s)']||90)),
     'Cambio (s)':Math.max(0,Math.min(180,+v['Cambio (s)']||0))}];
   });
   return rows.length?[{n:'Preparazione forza',e:[['Mobilità',{Serie:1,Minuti:5}]]},{n:'Palestra',e:rows}]:[];
  }
  if(cap<40)return [];
  const ids=(groups[group]||groups.alta).filter(id=>allowed(lookup(id)));
  let rows=ids.map((id,i)=>{const e=lookup(id);return [e.label,{Serie:3,Ripetizioni:i===0?10:12,Kg:Math.max(0,+ctx.suggestions?.[id]?.kg||0),
   'Recupero (s)':120,'Cambio (s)':i===ids.length-1?0:60}]});
  const total=()=>300+rows.reduce((s,[,v])=>s+v.Serie*v.Ripetizioni*4+(v.Serie-1)*v['Recupero (s)']+v['Cambio (s)'],0);
  if(rows.length)rows[rows.length-1][1]['Cambio (s)']=0;
  while(rows.length>4&&total()>cap*60){
   const excess=total()-cap*60,room=rows.slice(0,-1).reduce((a,[,v])=>a+Math.max(0,v['Cambio (s)']-30),0);
   if(excess<=room){let left=excess;for(const [,v] of rows.slice(0,-1)){const cut=Math.min(left,Math.max(0,v['Cambio (s)']-30));v['Cambio (s)']-=cut;left-=cut}break}
   rows.pop();rows[rows.length-1][1]['Cambio (s)']=0;
  }
  if(total()<2400&&rows.length){
   // Add a useful working set when the available time permits.
   for(const [,v] of rows){const extra=v.Ripetizioni*4+v['Recupero (s)'];
    if(total()>=2400)break;if(total()+extra<=cap*60)v.Serie++}
  }
  if(total()<2400||total()>cap*60)return [];
  return [{n:'Preparazione forza',e:[['Mobilità',{Serie:1,Minuti:5}]]},{n:'Palestra',e:rows}];
 }
 function sketch(e){return root.GymMotion?.svg(e.id)||''}
 root.GymPolicy={blocks,lookup,allowed,sketch};
})(globalThis);
