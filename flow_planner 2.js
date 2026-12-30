/* Weekly planning with fixed commitments, dose options and soft load targets. */
(function(root){
 const hard=t=>['soglia','intervalli','sprint','gambe','partita'].includes(t);
 const demanding=e=>hard(e?.type)||e?.gym==='gambe';
 const running=t=>['facile','soglia','intervalli','sprint','attivazione'].includes(t);
 const strength=e=>['gambe','alta'].includes(e?.type)||!!e?.gym;
 const add=(a,l)=>({c:a.c+(l-a.c)/42,a:a.a+(l-a.a)/7});
 function solve(input){
  const {dates,options:o,history,days,templates,initial}=input;
  let beam=[{seq:[],past:history.slice(-6),...initial,score:0}];
  for(let i=0;i<dates.length;i++){
   const day=days[i],start=Math.floor(i/7)*7,end=Math.min(days.length,start+7);
   const fixed=days.slice(start,end).map(d=>d.fixed).filter(Boolean);
   const fixedLoad=fixed.reduce((a,x)=>a+x.load,0);
   const target=input.baseline>0?input.baseline*(i<7?1.09:1.1445):0;
   const candidates=day.fixed?[day.fixed]:
    ['riposo','recupero','attivazione','facile','soglia','intervalli','sprint','alta','gambe'].flatMap(type=>
     (running(type)?['','alta','gambe']:['']).flatMap(gym=>
      (['facile','soglia','intervalli','sprint','alta','gambe'].includes(type)?[0,1]:[0]).map(dose=>({type,gym,dose}))));
   const next=[];
   for(const b of beam){
    const prev=b.past.at(-1),week=b.past.slice(-6),optional=b.seq.slice(start).filter(x=>!x.committed);
    const optionalLoad=optional.reduce((a,x)=>a+x.load,0),planned=[...fixed,...optional];
    const runs=planned.filter(x=>running(x.type)).length,easy=planned.filter(x=>x.type==='facile').length;
    const gyms=planned.filter(strength).length,speed=planned.filter(x=>x.type==='sprint').length;
    for(const candidate of candidates){
     const type=candidate.type,gym=candidate.gym||'',dose=candidate.dose||0;
     const key=type+'/'+gym+'@'+dates[i],tpl=templates[key+(dose?'~1':'')]||templates[key]||templates[type+'/'+gym]||{min:0,load:0,runMin:0,gymMin:0};
     const min=candidate.min??tpl.min,load=day.fixed?.load??tpl.load;
     const e={...candidate,date:dates[i],type,gym,dose,min,load,committed:!!day.fixed,locked:!!day.fixed,done:!!candidate.done};
     const lower=type==='gambe'||gym==='gambe',upper=type==='alta'||gym==='alta';
     let penalty=0;
     if(!day.fixed){
      if(type!=='riposo'&&tpl.min<=0)continue;
      if(type!=='riposo'&&!o.days.includes(day.dow))continue;
      if(running(type)&&!o.runDays.includes(day.dow))continue;
      if(strength(e)&&!o.gymDays.includes(day.dow))continue;
      if(min>o.max||running(type)&&tpl.runMin>o.runMax||strength(e)&&tpl.gymMin>o.gymMax)continue;
      if(gym==='gambe'&&hard(type))continue;
      if(input.pain&&(demanding(e)||strength(e)||i<2&&running(type)))continue;
      if(input.level===2&&i===0&&!['riposo','recupero'].includes(type))continue;
      if(demanding(e)&&(i===0&&input.level!==0||input.level===2&&i<2))continue;
      if(input.limited&&(i<7&&(demanding(e)||running(type)&&dose===0&&type==='facile')||i>=7&&['sprint','intervalli'].includes(type)))continue;
      if(prev&&(lower&&(prev.type==='gambe'||prev.gym==='gambe')||upper&&(prev.type==='alta'||prev.gym==='alta')))continue;
      if(demanding(e)&&demanding(prev))continue;
      if(demanding(e)&&(week.filter(demanding).length>=2||planned.filter(demanding).length>=2))continue;
      if(demanding(e)&&demanding(days[i+1]?.fixed))continue;
      if(demanding(e)&&days.slice(i+1,i+3).some(d=>d.fixed?.type==='partita'&&(d.fixed.importance??1)>=2))continue;
      if(running(type)&&(runs>=o.runFreq||week.filter(x=>running(x.type)).length>=o.runFreq)||strength(e)&&(gyms>=o.gymFreq||week.filter(strength).length>=o.gymFreq))continue;
      if(target>0&&load>0){
       if(fixedLoad+optionalLoad+load>Math.max(target*1.25,fixedLoad+input.baseline*.30))continue;
       const before=fixedLoad+optionalLoad,x=Math.max(0,(before-target)/target),y=Math.max(0,(before+load-target)/target);
       penalty+=55*(y*y-x*x);
      }
      penalty+=load*.015;if(dose===1)penalty+=2;
      if(type==='facile')penalty+=easy<2?-11:runs<Math.min(o.runFreq,4)?-6:3;
      if(['soglia','intervalli'].includes(type))penalty+=runs<Math.min(o.runFreq,4)&&!planned.some(x=>['soglia','intervalli'].includes(x.type))?-9:4;
      if(type==='sprint')penalty+=speed===0?-8:5;
      if(strength(e)&&gyms<Math.min(o.gymFreq,2))penalty-=7;
      if(type==='recupero'&&(demanding(prev)||demanding(days[i+1]?.fixed)))penalty-=3;
      if(type==='attivazione'&&days[i+1]?.fixed?.type==='partita')penalty-=4;
      if(type===prev?.type&&type!=='riposo')penalty+=3;
      if(demanding(prev)&&['sprint','soglia','intervalli'].includes(type))penalty+=10;
      if(week.slice(-2).some(x=>x.type==='gambe'||x.gym==='gambe')&&['sprint','soglia','intervalli'].includes(type))penalty+=10;
      for(let j=i+1;j<Math.min(days.length,i+4);j++){
       const m=days[j].fixed;if(m?.type!=='partita')continue;
       const priority=m.importance??1,dist=j-i;
       if(demanding(e))penalty+=priority*[0,12,5,1][dist];
       if(strength(e))penalty+=priority*[0,6,2,1][dist];
       if(dist===1&&priority>=2&&!['riposo','recupero','attivazione'].includes(type))penalty+=22;
      }
      if(day.phase==='base'&&type==='facile')penalty-=2;
      if(day.phase==='taper'&&demanding(e))penalty+=5;
     }
     const p=add(b,load);penalty+=Math.max(0,p.a-p.c-45)*.025;
     next.push({seq:[...b.seq,e],past:[...b.past,e].slice(-6),...p,score:b.score-penalty});
    }
   }
   if(!next.length)throw Error('Nessuna soluzione disponibile per '+dates[i]);
   const seen=new Set();beam=next.sort((a,b)=>b.score-a.score).filter(b=>{
    const k=b.past.map(x=>x.type+'/'+(x.gym||'')+'~'+(x.dose||0)).join('|');
    if(seen.has(k))return false;seen.add(k);return true
   }).slice(0,64);
  }
  let p=initial;return beam[0].seq.map(e=>{p=add(p,e.load);return {...e,...p}})
 }
 root.FlowPlanner={solve};
})(globalThis);
