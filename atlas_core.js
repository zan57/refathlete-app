/* Deterministic training prescriptions. Times are seconds, distances metres. */
(function(root){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const dayNumber=d=>Math.round(Date.parse(d+'T12:00:00Z')/864e5);
 const labels={riposo:'Riposo',recupero:'Recupero attivo',attivazione:'Attivazione',facile:'Fondo aerobico',soglia:'Soglia',intervalli:'Potenza aerobica',sprint:'Velocità',gambe:'Forza arti inferiori',alta:'Forza parte alta',partita:'Partita'};
 const goals={
  riposo:['Riposo','Recupero senza carico programmato',0,0,0],
  recupero:['Recupero attivo','Movimento facile, respirazione libera',1,0,0],
  attivazione:['Preparazione','Mobilità e progressioni controllate',1,1,1],
  facile:['Base aerobica','Ritmo conversazionale, RPE 3–4',3,0,0],
  soglia:['Sostenibilità aerobica','Ritmo controllato, RPE 6–7',3,1,0],
  intervalli:['Potenza aerobica','Forte ma ripetibile, RPE 8–9',3,2,0],
  sprint:['Velocità e agilità','Qualità dei gesti, recupero ampio',1,1,3],
  gambe:['Forza arti inferiori','Tecnica stabile, circa 2–3 ripetizioni in riserva',0,0,1],
  alta:['Forza parte alta','Tecnica stabile, circa 2–3 ripetizioni in riserva',0,0,0],
  partita:['Gara','Impegno obbligatorio',2,2,2]};
 const sessionRpe={riposo:0,recupero:3,attivazione:4,facile:4,soglia:6,intervalli:6,sprint:6,gambe:6,alta:5,partita:7,altro:4};
 const time=(n,s,kind='time')=>[n,{Minuti:s/60,Serie:1}];
 function seconds([n,v]){
  const s=v.Serie||1;
  if(v.Minuti!=null)return s*v.Minuti*60+Math.max(0,s-1)*120;
  if(v.Ripetizioni!=null)return s*v.Ripetizioni*4+Math.max(0,s-1)*(v['Recupero (s)']??90);
  if(v.Secondi!=null)return s*v.Secondi+Math.max(0,s-1)*(v['Recupero (s)']??45);
  const r=v.Ripetute||1,w=v['Forte (s)']??((v.Metri||0)/(/Sprint/.test(n)?7:/Navette/.test(n)?5:5.5)),p=v['Piano (s)']??v['Recupero (s)']??30;
  return s*(r*w+Math.max(0,r-1)*p)+Math.max(0,s-1)*(v['Pausa serie (s)']??180);
 }
 const total=B=>B.reduce((s,b)=>s+b.e.reduce((v,x)=>v+seconds(x),0),0);
 const score=([n,v])=>/Sprint|HIIT|Navette|Ripetute|Salite/.test(n)?8:/Soglia|Fartlek|Progressivo|Cambi/.test(n)?7:/Corsa continua/.test(n)?4:/Mobilità|Allungamento|Corsa lenta|Bici/.test(n)?3:6;
 const load=B=>Math.round(B.reduce((s,b)=>s+b.e.reduce((v,x)=>v+seconds(x)/60*score(x),0),0));
 const T=(n,sec)=>time(n,sec);
 const I=(n,sets,reps,work,rest,dist=false,between=180)=>[n,{Serie:sets,Ripetute:reps,...(dist?{Metri:work}:{'Forte (s)':work}),[dist?'Recupero (s)':'Piano (s)']:rest,'Pausa serie (s)':between}];
 const S=(n,sets,reps,kg=0)=>[n,{Serie:sets,Ripetizioni:reps,Kg:kg,'Recupero (s)':90}];
 const part=(n,e)=>({n,e});
 function make(type,gym,date,ctx={}){
  const g=goals[type]||goals.riposo,week=Math.floor(dayNumber(date)/7),variant=((week%3)+3)%3;
  const limited=!!ctx.limited||ctx.level===2,phase=ctx.phase||'none',cap=clamp(+ctx.max||90,5,240),runCap=Math.min(cap,ctx.runMax??60),gymCap=Math.min(cap,ctx.gymMax??60);
  const short=ctx.short===true;
  const progress=ctx.progress&&ctx.level===0&&!limited&&phase!=='taper';
  const weights=ctx.weights||{},kg=n=>Math.max(0,Math.round((+weights[n]||0)*.9*2)/2);
  const strength=n=>n==='gambe'||n==='alta';
  function lift(t){
   const names=t==='gambe'?['Squat','Stacco rumeno','Nordic curl','Polpacci']:['Panca','Rematore','Lat machine','Plank'];
   const warm=[T('Mobilità',240)];
   let main=names.map((n,i)=>n==='Plank'?['Plank',{Serie:2,Secondi:30,'Recupero (s)':45}]:S(n,limited||short||phase==='taper'?2:3,[6,8,5,12][i],n==='Nordic curl'?0:kg(n)));
   if(short)main=main.slice(0,3);
   const max=gymCap*60;
   while(total([part('',[...warm,...main])])>max&&main.length>1)main.pop();
   if(total([part('',[...warm,...main])])>max) return [];
   const first=main[0];
   if(first?.[1]?.Ripetizioni!=null)warm.push(S(first[0],1,8,Math.round((first[1].Kg||0)*.5*2)/2));
   if(total([part('',[...warm,...main])])>max)return [];
   return [part('Preparazione forza',warm),part('Palestra',main)];
  }
  let B=[];
  if(strength(type))B=lift(type);
  else if(type==='riposo'||type==='partita')B=[part('Parte principale',[])];
  else {
   const simple=['facile','recupero'].includes(type),warm=type==='recupero'?[]:[T('Corsa facile',type==='facile'?300:600),...(!simple?[T('Mobilità',180)]:[])];
   if(['soglia','intervalli','sprint'].includes(type))warm.push(I('Allunghi',1,3,40,45,true));
   const cool=type==='recupero'?[]:[T('Corsa lenta',300)];
   let main=[];
   if(type==='facile') main=[T('Corsa continua',Math.min(short?720:limited?1200:([2400,2700,2100][variant]*(phase==='taper'?.7:phase==='base'?1.1:1)*(progress?1.04:1)),Math.max(0,runCap*60-total([part('',[...warm,...cool])]))))];
   if(type==='recupero')main=[T('Bici o nuoto',Math.min(1200,runCap*60))];
   if(type==='attivazione')main=[I('Allunghi',1,4,50,45,true)];
   if(type==='soglia')main=[I('Soglia',1,limited||short||phase==='taper'?2:3,short?360:[360,480,600][variant]+(progress?10:0),120)];
   if(type==='intervalli')main=short?[I('HIIT 4x4',1,3,120,120)]:phase==='taper'?[I('HIIT 4x4',1,2,180,180)]:variant===1?[I('HIIT 4x4',1,4,240,180)]:[I('HIIT 15-15',2,limited?8:variant===0?12:16,15,15,false,180)];
   if(type==='sprint')main=[I(variant===1?'Navette':'Sprint ripetuti',limited||short||phase==='taper'?1:2,limited||short||phase==='taper'?3:5,variant===1?40:30,variant===2?90:40,true,180)];
   // Reduce repetitions before shortening preparation or recovery.
   const capSec=runCap*60;
   while(total([part('',[...warm,...main,...cool])])>capSec&&main.length){
    const v=main[0][1];
    if(v.Ripetute>2)v.Ripetute--;
    else if(v.Serie>1)v.Serie--;
    else if(v.Minuti>0){v.Minuti=Math.max(0,v.Minuti-1)}
    else {main=[];break}
    if(v.Minuti===0){main=[];break}
   }
   B=[...(warm.length?[part('Riscaldamento',warm)]:[]),...(main.length?[part('Parte principale',main)]:[]),...(cool.length?[part('Defaticamento',cool)]:[])];
   if(total(B)>capSec||!main.length)B=[];
  }
  if(gym&&!strength(type)){
   const G=lift(gym);
   if(!G.length)B=[];
   if(G.length)B.push(...G.map(b=>({...b,n:b.n==='Palestra'?'Palestra':b.n})));
  }
  // Keep the combined session within the daily time budget.
  if(gym&&!strength(type)&&total(B)>cap*60)B=[];
  return {type,gym,date,variant,short,blocks:B,seconds:total(B),load:load(B),title:g[0],goal:g[1],focus:g.slice(2),valid:type==='riposo'||type==='partita'||B.some(b=>['Parte principale','Palestra'].includes(b.n))};
 }
 function steps(B,compact=false){
  const out=[],add=(n,t,v,i)=>{if(v>0)out.push({n,t,v:Math.round(v),i})};
  for(const b of B)for(const [n,v] of b.e){
   const phase=/Riscaldamento|Preparazione/.test(b.n)?2:b.n==='Defaticamento'?3:0;
   const sets=v.Serie||1;
   if(v.Ripetizioni!=null||v.Secondi!=null||v.Minuti!=null){
    for(let s=0;s<sets;s++){
     if(v.Ripetizioni!=null)add(n+(v.Kg?' '+v.Kg+' kg':''),'reps',v.Ripetizioni,phase);
     else add(n,'time',v.Secondi??v.Minuti*60,phase);
     if(s<sets-1)add('Recupero','time',v['Recupero (s)']??(v.Minuti!=null?120:90),1);
    }
   }else{
    const reps=v.Ripetute||1;
    for(let s=0;s<sets;s++){
     if(compact&&reps>=3){
      const start=out.length,unit=v.Metri?'distance':'time',work=v.Metri||v['Forte (s)'];
      add(n,unit,work,phase);
      add('Recupero','time',v['Piano (s)']??v['Recupero (s)']??30,1);
      out.push({rep:start,count:reps-1});
      add(n,unit,work,phase);
     }else for(let r=0;r<reps;r++){
      add(n,v.Metri?'distance':'time',v.Metri||v['Forte (s)'],phase);
      if(r<reps-1)add('Recupero','time',v['Piano (s)']??v['Recupero (s)']??30,1);
     }
     if(s<sets-1)add('Pausa tra serie','time',v['Pausa serie (s)']??180,1);
    }
   }
  }
  return out;
 }
 function impact(e,recipe){
  const min=Math.max(0,(e?.load||0))/Math.max(1,(recipe?.seconds||0)/60);
  const f=recipe?.focus||[0,0,0],gym=!!e?.gym||['gambe','alta'].includes(e?.type);
  return {aerobic:f[0],intensity:f[1],speed:f[2],legs:e?.type==='gambe'||e?.gym==='gambe'?3: e?.type==='sprint'?3:['soglia','intervalli','partita'].includes(e?.type)?2:e?.type==='facile'?1:0,strength:gym?3:0};
 }
 function counterfactual(c,a,l,days=7){
  let base={c,a},plan={c,a},out=[];
  for(let i=0;i<days;i++){
   const load=i===0?l:0;
   base={c:base.c-base.c/42,a:base.a-base.a/7};
   plan={c:plan.c+(load-plan.c)/42,a:plan.a+(load-plan.a)/7};
   out.push({day:i,c:plan.c-base.c,a:plan.a-base.a,form:(plan.c-plan.a)-(base.c-base.a)});
  }
  return out;
 }
 root.AtlasCore={make,seconds,total,load,steps,impact,counterfactual,goals,dayNumber,sessionRpe};
})(globalThis);
