/* Lightweight SVG motion previews projected from the bundled exercise clips. */
(function(root){
 const cache=new Map();
 function paths(p){
  const pt=i=>p[i].join(','),line=(...ids)=>'M'+ids.map(pt).join('L');
  const [x,y]=p[2],head='M'+(x-3.5)+','+y+'a3.5,3.5 0 1,0 7,0a3.5,3.5 0 1,0 -7,0';
  return [line(0,9,10,11)+line(1,12,13,14),line(0,3,4,5)+line(1,6,7,8),
          line(0,1,2)+line(1,6)+line(1,12),head];
 }
 function svg(id){
  const frames=root.GymMotionFrames?.[id];if(!frames?.length)return '<span class="motion-empty" aria-label="Anteprima assente">◇</span>';
  let result=cache.get(id);if(result)return result;
  const all=frames.map(paths),colors=['#87a798','#16725c','#235f50','#235f50'],widths=[3,3.7,5,2];
  const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shapes=colors.map((c,i)=>{
   const values=[...all.map(a=>a[i]),all[0][i]].join(';');
   return '<path d="'+all[0][i]+'" fill="'+(i===3?c:'none')+'" stroke="'+c+'" stroke-width="'+widths[i]+'" stroke-linecap="round" stroke-linejoin="round">'+
    (reduced?'':'<animate attributeName="d" dur="2.8s" repeatCount="indefinite" values="'+values+'"/>')+'</path>'
  }).join('');
  result='<svg data-motion="1" viewBox="0 0 96 76" aria-hidden="true" class="motion-preview"><rect x="1" y="1" width="94" height="74" rx="10" fill="#eaf3ed"/><path d="M12 69H84" stroke="#a9c1b3" stroke-width="1.5" stroke-linecap="round"/>'+shapes+'</svg>';
  cache.set(id,result);return result
 }
 function start(){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduce.matches){document.querySelectorAll('svg[data-motion]').forEach(x=>x.pauseAnimations?.());return}
  if(!('IntersectionObserver' in root))return;
  const io=new IntersectionObserver(entries=>{for(const e of entries){
   if(!e.target.isConnected){io.unobserve(e.target);continue}
   if(e.isIntersecting&&!document.hidden)e.target.unpauseAnimations?.();else e.target.pauseAnimations?.()
  }},{rootMargin:'30px'});
  const watch=n=>{if(n.nodeType!==1)return;const nodes=[...(n.matches('svg[data-motion]')?[n]:[]),...n.querySelectorAll('svg[data-motion]')];
   for(const x of nodes){x.pauseAnimations?.();io.observe(x)}};
  watch(document.body);
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)watch(n)}).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>{document.querySelectorAll('svg[data-motion]').forEach(x=>document.hidden?x.pauseAnimations?.():x.unpauseAnimations?.())})
 }
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',start,{once:true});
 root.GymMotion={svg};
})(globalThis);
