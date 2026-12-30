/* Deterministic planning constraints. Thresholds are adjustable heuristics. */
(function(root){
 const hard=t=>['intervalli','sprint','gambe','partita'].includes(t);
 const demanding=e=>hard(e.type)||e.gym==='gambe';
 const active=e=>!['riposo','recupero','partita'].includes(e.type)||!!e.gym;
 const dayIndex=d=>new Date(d+'T12:00:00').getDay();
 function reject({type,gym,min},ctx){
   const e={type,gym}, {opts,week,prev,nextMatch,level,pain,index}=ctx;
   if(type!=='riposo'&&!opts.days.includes(dayIndex(ctx.date)))return 'giorno non disponibile';
   if(min>opts.max && type!=='partita')return 'durata massima';
   if(active(e)&&week.filter(active).length >= (opts.freq||4))return 'frequenza settimanale';
   if(demanding(e)&&week.filter(demanding).length >= (opts.hard||3))return 'limite sedute intense';
   if(gym==='gambe'&&hard(type))return 'due stimoli intensi nella stessa giornata';
   if(ctx.limited&&demanding(e))return 'storico insufficiente';
   if(demanding(e)&&(demanding(prev||{})||nextMatch===1||ctx.nextHard))return 'recupero tra sedute intense';
   if(index===0&&level>=2&&active(e))return 'recupero prioritario';
   if(index===0&&level!==0&&demanding(e))return 'stato da rivalutare';
   if(pain&&(demanding(e)||gym==='gambe'))return 'fastidio segnalato';
   return '';
 }
 function ewma(c,a,load){c+=(load-c)/42;a+=(load-a)/7;return {c,a,form:c-a}}
 function project(rows,c,a,adherence){return rows.map(r=>{const load=Math.max(0,r.load*adherence);const p=ewma(c,a,load);c=p.c;a=p.a;return {...r,load,...p}})}
 function predict(tests,d,date){
   const cutoff=new Date(date+'T12:00:00').getTime()-120*86400000;
   const valid=tests.filter(t=>t.type==='run'&&t.d>=1000&&t.d<=42195&&t.t>60&&t.date<=date&&new Date(t.date+'T12:00:00').getTime()>=cutoff&&t.d/t.t<7);
   if(!valid.length||d<1000||d>42195)return null;
   const slopes=[];
   for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++){
     let a=valid[i],b=valid[j];if(a.d>b.d)[a,b]=[b,a];
     if(b.d/a.d<1.5||Math.abs(new Date(a.date)-new Date(b.date))>45*86400000)continue;
     const v=Math.log(b.t/a.t)/Math.log(b.d/a.d);if(v>=1.04&&v<=1.15)slopes.push(v);
   }
   slopes.sort((a,b)=>a-b);
   const exponent=slopes.length?slopes[Math.floor(slopes.length/2)]:1.06;
   const ref=[...valid].sort((a,b)=>Math.abs(Math.log(a.d/d))-Math.abs(Math.log(b.d/d))||b.date.localeCompare(a.date))[0];
   return {seconds:ref.t*Math.pow(d/ref.d,exponent),exponent,reference:ref.date,extrapolated:d<Math.min(...valid.map(t=>t.d))||d>Math.max(...valid.map(t=>t.d))};
 }
 // Scenario assumptions are user inputs, expressed as percent change at 90 days.
 function adaptation(days, adherence, gain90, loss90){
   const f=(1-Math.exp(-Math.max(0,days)/90))/(1-Math.exp(-1));
   const a=Math.max(0,Math.min(1,adherence));
   return Math.max(.5,1+f*(a*gain90+(1-a)*loss90)/100);
 }
 function forecast(rows,c,a,adherence,days,ramp=0.05){
   if(!rows.length)return [];
   let prior=0,week=0;
   return Array.from({length:days},(_,i)=>{
     const cycle=Math.floor(i/14),r=rows[i%rows.length];
     const scale=Math.min(1.25,Math.pow(1+Math.max(0,Math.min(.1,ramp)),cycle*2));
     const load=Math.max(0,r.load*scale*adherence);
     const p=ewma(c,a,load);c=p.c;a=p.a;
     return {d:r.d,load,...p};
   });
 }
 function weeklyLimit(week,load,baseline,ramp){
   return baseline>0 && week.reduce((s,x)=>s+x.load,0)+load>baseline*(1+Math.max(0,ramp)/100);
 }
 function backtest(tests){
   const ordered=tests.filter(t=>t.type==='run'&&t.t>60).sort((a,b)=>a.date.localeCompare(b.date));
   const errors=[];
   for(const t of ordered){
     const prior=ordered.filter(p=>p.date<t.date);
     const p=predict(prior,t.d,t.date);
     if(p)errors.push({date:t.date,d:t.d,predicted:p.seconds,actual:t.t,percent:100*(p.seconds/t.t-1)});
   }
   const abs=errors.map(e=>Math.abs(e.percent)).sort((a,b)=>a-b);
   return {errors,medianAbsolutePercent:abs.length?abs[Math.floor(abs.length/2)]:null};
 }
 function matchEstimate(samples,reference,minutes){
   const v=samples.filter(x=>x>4&&x<20).sort((a,b)=>a-b),n=v.length;
   const med=n?(v[Math.floor((n-1)/2)]+v[Math.floor(n/2)])/2:reference;
   const weight=n/(n+3),per90=reference*(1-weight)+med*weight;
   return {km:per90*minutes/90,per90,weight,n};
 }
 const api={backtest,matchEstimate,adaptation,forecast,weeklyLimit,predict,hard,demanding,active,reject,ewma,project};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TrainingEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
