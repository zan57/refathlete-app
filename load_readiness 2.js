(function(root){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?(b[(n-1)>>1]+b[n>>1])/2:null};
 function trimp(minutes,hr,rest,max){
  if(!(minutes>0&&hr>rest&&max>rest&&rest>0&&hr<=max))return null;
  const h=clamp((hr-rest)/(max-rest),0,1);
  return minutes*h*.64*Math.exp(1.92*h);
 }
 function activity(a,fit,rest,max){
  let load=0,covered=0,high=0;const series=fit?.ser||[];
  for(let i=1;i<series.length;i++){
   const [t,,hr]=series[i],[prev]=series[i-1],dt=t-prev;
   if(dt<=0||dt>45)continue;
   const v=trimp(dt/60,hr,rest,max);if(v!=null){load+=v;covered+=dt;if(hr>=rest+.8*(max-rest))high+=v}
  }
  const duration=+a.duration||0;
  if(duration>0&&covered/duration>=.65)return {value:load,source:'FC nel tempo',high,coverage:Math.min(1,covered/duration)};
  const avg=trimp(duration/60,+a.averageHR,rest,max);
  return avg==null?null:{value:avg,high:+a.averageHR>=rest+.8*(max-rest)?avg:0,source:'FC media',coverage:0};
 }
 function readiness(input){
  const {hrv=[],resting=[],sleep=[],stress=[],loads=[],pain=false,recoveryHours=null}=input,parts=[];
  const add=(name,score,weight,detail)=>parts.push({name,score:clamp(score,0,100),weight,detail});
  function relative(name,series,sign,weight,scale){
   const valid=series.filter(x=>x>0);if(valid.length<8)return;
   const base=median(valid.slice(1,29)),recent=valid[0];
   if(!base)return;
   const mad=median(valid.slice(1,29).map(x=>Math.abs(x-base)))||0;
   const z=sign*(recent-base)/Math.max(base*scale,1.4826*mad);
   add(name,75+15*z,weight,Math.round(recent*10)/10+' · riferimento '+(Math.round(base*10)/10));
  }
  relative('HRV',hrv,1,25,.07);relative('FC a riposo',resting,-1,10,.05);
  const sl=sleep.filter(x=>x>0).slice(0,3);
  if(sl.length)add('Sonno',75+(sl.reduce((a,b)=>a+b,0)/sl.length-7.5)*15,25,sl.length+' notti');
  const st=stress.filter(x=>x>=0).slice(0,3);
  if(st.length)add('Stress',100-st.reduce((a,b)=>a+b,0)/st.length,10,st.length+' giorni');
  // Loads are daily TRIMP, newest first. Missing days remain null.
  const acute=loads.slice(0,7).filter(x=>x!=null),base=loads.slice(7,35).filter(x=>x!=null);
  if(acute.length>=5&&base.length>=18){
   const a=acute.reduce((x,y)=>x+y,0)/acute.length,b=base.reduce((x,y)=>x+y,0)/base.length;
   if(b>0)add('Carico recente',85-Math.max(0,a/b-1)*35,20,'Media recente '+a.toFixed(1)+' · riferimento '+b.toFixed(1));
  }
  if(recoveryHours!=null)add('Tempo dall’ultima seduta intensa',Math.min(90,35+recoveryHours*1.1),10,'circa '+recoveryHours+' ore');
  const weight=parts.reduce((s,p)=>s+p.weight,0),raw=weight?parts.reduce((s,p)=>s+p.score*p.weight,0)/weight:null;
  return {score:raw==null?null:Math.round(pain?Math.min(raw,35):raw),coverage:weight,parts,pain};
 }
 root.LoadReadiness={trimp,activity,readiness};
})(globalThis);
