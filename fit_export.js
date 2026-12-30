/* FIT workout export, matching the desktop's generic workout format. */
function atlasFitWorkout(name,kind,steps){
 const out=[],enc=new TextEncoder(),u=(v,n)=>{let x=Math.max(0,Math.floor(+v||0));for(let i=0;i<n;i++){out.push(x&255);x=Math.floor(x/256)}};
 const def=(local,num,fields)=>{out.push(64|local,0,0,num&255,num>>8,fields.length);for(const f of fields)out.push(...f)};
 const data=(local,fields,values)=>{out.push(local);fields.forEach(([_,size,type],i)=>{
  if(type===7){const b=enc.encode(String(values[i]));const v=b.slice(0,size-1);out.push(...v,...Array(size-v.length).fill(0))}
  else u(values[i],size)
 })};
 const fid=[[0,1,0],[1,2,132],[2,2,132],[3,4,140],[4,4,134]];
 def(0,0,fid);data(0,fid,[5,255,0,1,Math.floor(Date.now()/1000)-631065600]);
 const wk=[[8,32,7],[4,1,0],[11,1,0],[6,2,132]];
 def(1,26,wk);data(1,wk,[name,kind==='run'?1:10,kind==='run'?0:20,steps.length]);
 const st=[[254,2,132],[0,32,7],[1,1,0],[2,4,134],[3,1,0],[4,4,134],[7,1,0]];
 def(2,27,st);steps.forEach((s,i)=>{const typ={time:0,distance:1,reps:29},mul={time:1000,distance:100,reps:1};
  data(2,st,'rep' in s?[i,'',6,s.rep,2,s.count,0]:[i,s.n,typ[s.t],Math.floor(s.v*mul[s.t]),2,0,s.i])});
 const crc=b=>{const t=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];let c=0;
  for(const x of b)for(const n of [x&15,x>>4])c=((c>>4)&4095)^t[c&15]^t[n];return c};
 const head=[14,16,0x5c,0x08,out.length&255,(out.length>>8)&255,(out.length>>16)&255,(out.length>>24)&255,46,70,73,84];
 const hc=crc(head);head.push(hc&255,hc>>8);const body=[...head,...out],c=crc(body);return new Uint8Array([...body,c&255,c>>8])
}
