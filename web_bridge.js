/* Browser adapter for the Atlas desktop interface. */
globalThis.ATLAS_WEB=true;
const AtlasBridge=(()=>{
 const dbp=new Promise((resolve,reject)=>{
  const r=indexedDB.open('refathlete-atlas',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('kv');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 });
 async function get(k){const db=await dbp;return new Promise((ok,no)=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
 async function set(k,v){const db=await dbp;return new Promise((ok,no)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})}
 const clone=x=>JSON.parse(JSON.stringify(x));
 let cfg={},snap={state:{},plan:[],receipts:{},conflicts:{}},pending=[],conflicts={},shadow={},busy=null,saveChain=Promise.resolve(),uploadTimer=null,msg='Non configurato';
 const id=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
 const persist=()=>{const v=clone({cfg,snap,pending,conflicts});saveChain=saveChain.then(()=>set('state',v));return saveChain};
 function rows(workouts){
  const out=[];for(const [sid,w] of Object.entries(workouts||{})){if(w.deleted)continue;
   for(const e of w.exercises||[]){
    for(const s of e.sets||[]){if(!s.done)continue;out.push({title:w.title||'Palestra',start_time:w.startLocal,end_time:w.endLocal||w.startLocal,
     exercise_title:e.name,exercise_id:e.id,weight_kg:String(s.kg||0),reps:String(s.reps||0),seconds:s.seconds||0,rir:s.rir??null,
     set_type:s.warmup?'warmup':'normal',finishedAt:s.finishedAt,estimatedStart:s.estimatedStart,mobileSessionId:sid,mobileSetId:s.id})}
   }
  }return out
 }
 function rebuild(){
  shadow=clone(snap.state||{});
  for(const p of pending)if(p.key!=='__command')shadow[p.key]=clone(p.value);
  if(shadow.mobileWorkouts)shadow.mysets=[...(shadow.mysets||[]).filter(s=>!s.mobileSessionId),...rows(shadow.mobileWorkouts)];
 }
 const ready=(async()=>{const x=await get('state');if(x){cfg=x.cfg||{};snap=x.snap||snap;pending=x.pending||[];conflicts=x.conflicts||{}}rebuild()})();
 const utf8=new TextEncoder(),b64=b=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s)};
 const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 async function api(path,method='GET',body=null,raw=false){
  if(!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cfg.repo||'')||!cfg.token)throw Error('Configura lo scambio in Dati → Mobile.');
  const r=await fetch('https://api.github.com/repos/'+cfg.repo+path,{method,headers:{Authorization:'Bearer '+cfg.token,
   Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined,cache:'no-store'});
  if(!r.ok){const e=Error('GitHub HTTP '+r.status);e.code=r.status;throw e}
  return raw?new Uint8Array(await r.arrayBuffer()):r.json()
 }
 async function file(n,raw=false){try{const p='/contents/refathlete/'+n;const m=await api(p);return {sha:m.sha,data:raw?await api(p,'GET',null,true):JSON.parse(new TextDecoder().decode(await api(p,'GET',null,true)))}}
  catch(e){if(e.code===404)return {sha:null,data:null};throw e}}
 async function put(n,data,sha){await api('/contents/refathlete/'+n,'PUT',{message:'RefAthlete Mobile',content:b64(utf8.encode(JSON.stringify(data))),...(sha?{sha}:{})})}
 async function sync(){
  await ready;if(busy)return busy;
  busy=(async()=>{try{
   if(!(await api('')).private)throw Error('Il repository dati deve essere privato.');
   const remote=await file('desktop.json.gz',true);
   if(remote.data){const stream=new Blob([remote.data]).stream().pipeThrough(new DecompressionStream('gzip'));
    snap=JSON.parse(await new Response(stream).text());if(snap.version!==1)throw Error('Formato dati non supportato.')}
   const receipts=snap.receipts||{};
   for(const p of pending)if(receipts[p.id]==='conflict')conflicts[p.id]=p;
   pending=pending.filter(p=>!receipts[p.id]);
   // Save the received snapshot before attempting an upload.
   rebuild();await persist();
   if(pending.length){
    const f=await file('mobile.json');const events=Array.isArray(f.data)?f.data:[];
    const seen=new Set(events.map(e=>e.id));const extra=pending.filter(p=>!seen.has(p.id));
    if(extra.length)await put('mobile.json',[...events,...extra],f.sha);
    for(const p of pending)p.uploaded=true;
   }
   msg=!snap.version?'In attesa del primo invio dal Mac':pending.length?'In attesa del Mac':Object.keys(conflicts).length?'Conflitti da risolvere':'Sincronizzato';
   await persist();return {message:msg}
  }catch(e){msg=e.message||'Scambio non riuscito';await persist();throw e}finally{busy=null}})();
  return busy
 }
 async function remote(method,args=[]){
  await ready;
  const eid=id();pending.push({id:eid,key:'__command',value:{method,args}});await persist();await sync();
  const end=Date.now()+12*60*1000;
  while(Date.now()<end){
   if(Object.prototype.hasOwnProperty.call(snap.commands||{},eid))return snap.commands[eid];
   await new Promise(r=>setTimeout(r,15000));await sync()
  }
  throw Error('Il Mac non ha ancora risposto. Apri RefAthlete sul Mac e riprova più tardi.')
 }
 async function save(part){
  await ready;
  for(const [key,value] of Object.entries(part)){
   const last=pending.at(-1);
   if(last&&last.key===key&&!last.uploaded){last.value=clone(value)}
   else pending.push({id:id(),key,base:shadow[key]===undefined?null:clone(shadow[key]),value:clone(value)});
   shadow[key]=clone(value)
  }
  rebuild();msg='Modifiche sul telefono';await persist();
  if(cfg.token&&cfg.repo){clearTimeout(uploadTimer);uploadTimer=setTimeout(()=>sync().catch(()=>{}),2500)}
  return {}
 }
 async function resolve(eid,keep){
  const p=conflicts[eid];if(!p)return;
  delete conflicts[eid];
  if(keep){const base=snap.state[p.key]??null;pending.push({id:id(),key:p.key,base:clone(base),value:clone(p.value)})}
  rebuild();await persist()
 }
 async function configure(update){
  await ready;
  if(update){if(update.clear){cfg={};snap={state:{},plan:[],receipts:{},conflicts:{}};pending=[];conflicts={};rebuild()}
   else {if(cfg.repo&&cfg.repo!==update.repo&&(pending.length||Object.keys(conflicts).length))throw Error('Risolvi prima le modifiche in attesa.');
    if(cfg.repo&&cfg.repo!==update.repo){snap={state:{},plan:[],receipts:{},conflicts:{}};rebuild()}
    cfg={repo:update.repo.trim(),token:update.token.trim()||cfg.token||''}}
   await persist()
  }
  return {repo:cfg.repo||'',configured:!!cfg.token&&!!cfg.repo,message:msg,pending:pending.length,conflicts:Object.keys(conflicts).length}
 }
 async function anim(id,sex='male',mistake=null){
  const path='anim/',getFile=async(p)=>{const r=await fetch(path+p);if(!r.ok)throw Error('Risorsa non disponibile');return new Uint8Array(await r.arrayBuffer())};
  const item=ExerciseCatalog.find(e=>e.id===id);if(!item||!['male','female'].includes(sex))throw Error('Esercizio non valido');
  const clip='clips/'+id+'-'+sex+'.bin',raw=await getFile(clip),n=new DataView(raw.buffer).getUint32(4,true);
  const h=JSON.parse(new TextDecoder().decode(raw.slice(8,n))),names=[h.prop,h.stationary,...(h.pieces||[]).map(p=>p[0]),...(h.rigid||[])].filter(Boolean);
  const files=[clip,'skins/'+sex+'.jpg','rigs/'+h.rig+'.json','rigs/'+h.rig+'.bin',...names.flatMap(x=>['equipment/'+x+'.json','equipment/'+x+'.bin'])];
  const data={};await Promise.all([...new Set(files)].map(async p=>{data[p]=b64(await getFile(p))}));
  const js=await (await fetch(path+'player.js')).text(),m=item.mistakes.find(x=>x.id===mistake);
  const init='window.F='+JSON.stringify(data)+';window.ID='+JSON.stringify(id)+';window.SEX='+JSON.stringify(sex)+';window.MISTAKE='+JSON.stringify(m||null)+';';
  const close='</'+'script>';
  return {html:'<meta charset=utf-8><style>html,body{margin:0;height:100%;background:#eef4ef}canvas{width:100%;height:100%;display:block;touch-action:none}</style><canvas></canvas><script>'+init+close+'<script>'+js.split('</'+'script').join('<\\/script')+close}
 }
 function download(name,content,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
 async function exportFile(s){download(s.startsWith('BEGIN:VCALENDAR')?'refathlete-piano.ics':'refathlete-dati.json',s,'text/plain');return {}}
 const apiMethods={
  data:async()=>{await ready;return {...clone(shadow),hasKey:false}},
  save:async part=>save(part),flow_plan:async input=>({result:FlowPlanner.solve(input)}),
  publish_plan:async()=>({}),anim,food_catalog:async()=>{const r=await fetch('food_catalog.json');return r.json()},
  export:exportFile,workout:async(name,kind,steps)=>{const bytes=atlasFitWorkout(name,kind,steps);
   download(name.replace(/ /g,'_')+'.fit',bytes,'application/octet-stream');return {ok:1}},
  gemini_settings:async()=>({configured:!!snap.features?.gemini,model:'Gemini sul Mac'}),gemini_models:async()=>({error:'Configura Gemini sul Mac.'}),
  gemini:async(...args)=>{const r=await remote('gemini',args);if(!r?.error){const a=await get('coachArchive')||[];
   await set('coachArchive',[{date:new Date().toISOString(),response:r,source:'Gemini'},...a].slice(0,50))}return r},
  gemini_reset:async()=>remote('gemini_reset'),
  gemini_archive:async()=>({entries:await get('coachArchive')||[]}),
  gemini_import:async text=>{let r=JSON.parse(text);if(r.steps)r=JSON.parse(r.steps.filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(c=>c.type==='text').map(c=>c.text).join(''));
   if(typeof r.message!=='string')throw Error('Risposta non valida.');
   for(const k of ['plan','meals','recipes','insights']){if(r[k]==null)r[k]=[];if(!Array.isArray(r[k]))throw Error('Formato non valido.')}
   const e={date:new Date().toISOString(),response:r,source:'Importazione locale'},a=await get('coachArchive')||[];
   await set('coachArchive',[e,...a].slice(0,50));return e},
  sync:async()=>{try{return await remote('sync')}catch(e){return {errors:[e.message]}}},
  analysis:async()=>{try{return await remote('analysis')}catch(e){return {errors:[e.message],count:0}}},stop:async()=>({}),status:async()=>({step:'',done:0,total:0}),
  key:async()=>({error:'Configura Garmin sul Mac.'}),notify:async()=>({}),
 };
 globalThis.pywebview={api:apiMethods};
 return {ready,sync,configure,resolve,save,anim,download,plan:()=>clone(snap.plan||[]),
  status:()=>({message:msg,pending:pending.length,conflicts:clone(conflicts),configured:!!cfg.token&&!!cfg.repo,hasSnapshot:!!snap.version})}
})();
AtlasBridge.ready.then(()=>{const fire=()=>window.dispatchEvent(new Event('pywebviewready'));
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fire,{once:true});else setTimeout(fire,0)
}).catch(e=>{document.body.textContent='Archivio locale non disponibile: '+e.message});

/* Informativa per l'uso personale di RefAthlete Mobile. */
document.addEventListener('DOMContentLoaded',()=>{
 const style=document.createElement('style');
 style.textContent=`
 .atlas-privacy-footer{margin:18px auto 100px;text-align:center;padding:8px;font:13px -apple-system,BlinkMacSystemFont,sans-serif}
 .atlas-privacy-footer button,.atlas-privacy-dialog button{cursor:pointer;border:1px solid #cbd9d1;border-radius:10px;padding:8px 13px;background:#edf3ef;color:#19483a;font:inherit}
 .atlas-privacy-dialog{box-sizing:border-box;width:min(600px,94vw);max-height:86vh;overflow:auto;border:1px solid #cbd9d1;border-radius:18px;background:#fbfdf9;color:#203b30;padding:20px;font:15px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}
 .atlas-privacy-dialog::backdrop{background:#152c2480}
 .atlas-privacy-dialog h2{font-size:24px;margin:0 0 8px}
 .atlas-privacy-dialog h3{font-size:16px;margin:18px 0 5px}
 .atlas-privacy-dialog p{margin:5px 0 10px}
 .atlas-privacy-dialog a{color:#17664f;text-decoration:underline}
 .atlas-privacy-heading{display:flex;align-items:start;justify-content:space-between;gap:12px}
 `;
 document.head.append(style);
 const footer=document.createElement('footer');footer.className='atlas-privacy-footer';
 const open=document.createElement('button');open.type='button';open.textContent='Privacy e dati';
 footer.append(open);document.body.append(footer);
 const dialog=document.createElement('dialog');dialog.className='atlas-privacy-dialog';
 dialog.setAttribute('aria-labelledby','atlasPrivacyTitle');
 dialog.innerHTML=`
 <div class="atlas-privacy-heading"><h2 id="atlasPrivacyTitle">Privacy e dati</h2><button type="button" id="atlasPrivacyClose">Chiudi</button></div>
 <p>RefAthlete Mobile è configurata per l’uso personale. La pagina del sito è pubblica. Lo scambio dei dati richiede la configurazione del repository privato.</p>
 <h3>Dati sul dispositivo</h3>
 <p>Il browser conserva sul dispositivo la configurazione dello scambio, una copia dei dati dell’app e le modifiche in attesa di sincronizzazione. Per il funzionamento offline può conservare anche file del sito e risorse già utilizzate.</p>
 <h3>Sincronizzazione</h3>
 <p>Quando usi lo scambio, l’app comunica con GitHub per leggere e aggiornare i dati nel repository configurato. La copia può includere piano, serie, peso, frequenza cardiaca, sonno, HRV e altri dati di allenamento e recupero presenti nell’app Mac.</p>
 <p>Il repository privato conserva i dati sui sistemi GitHub. Anche la cronologia dei file può conservarne versioni precedenti. Il sito pubblico e il repository dei dati sono separati.</p>
 <h3>Servizi esterni</h3>
 <p>GitHub ospita il sito e gestisce le richieste di sincronizzazione. Le richieste al Coach Gemini, quando avviate e configurate, vengono inoltrate al Mac per l’elaborazione tramite il servizio Google. Alla prima richiesta vengono inviate le ultime 30 sedute; in seguito gli aggiornamenti. Google conserva la conversazione per consentire la memoria del Coach. Il contesto aggiuntivo dipende dalla richiesta.</p>
 <p><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">Informativa GitHub</a> · <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Informativa Google</a></p>
 <h3>Cookie e memoria locale</h3>
 <p>Il componente di scambio usa la memoria locale del browser per conservare i dati e il servizio offline. Questi due file non aggiungono cookie pubblicitari o strumenti di analisi del pubblico. Eventuali servizi aggiunti al resto del sito vanno valutati separatamente.</p>
 <h3>Conservazione e rimozione</h3>
 <p>I dati locali restano finché il browser o l’utente li rimuove. Per eliminarli puoi usare le impostazioni del browser relative ai dati del sito. Prima sincronizza o esporta le modifiche in attesa, altrimenti potresti perderle.</p>
 <p>La rimozione dal browser non elimina la copia su GitHub o sul Mac. Per quelle copie gestisci separatamente i dati nei rispettivi servizi e considera la cronologia del repository.</p>
 <h3>Ambito</h3>
 <p>Questa informativa descrive l’uso personale previsto. Se l’app viene distribuita ad altre persone o usata per attività professionali, occorre rivalutare le informazioni e gli obblighi applicabili.</p>`;
 document.body.append(dialog);
 open.addEventListener('click',()=>dialog.showModal());
 dialog.querySelector('#atlasPrivacyClose').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>open.focus());
});
