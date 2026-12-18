/* Shared Shanghai-calendar ranges, ranking and channel navigation. */
window.PlazaControls=(()=>{
 if(false){
  const register=()=>navigator.serviceWorker.register('/store-live-plaza/ludong/plaza-shell-worker.js',{scope:'/store-live-plaza/ludong/',updateViaCache:'none'}).catch(()=>{});
  if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true})
 }
 const DAY=86400000, iso=n=>new Date(n).toISOString().slice(0,10), shift=(d,n)=>iso(Date.parse(d+'T00:00:00Z')+DAY*n);
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
 const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&iso(Date.parse(s))===s;
 const present=v=>Number.isSafeInteger(v)&&v>=0;
 const amount=PlazaCover.amount;
 function sorted(rows,sort){
  if(!sort)return [...rows];const [key,dir]=sort.split(':');
  return [...rows].sort((a,b)=>{const x=a[key],y=b[key];return Number(present(y))-Number(present(x))||(present(x)&&present(y)?(dir==='asc'?x-y:y-x):0)||String(a.id).localeCompare(String(b.id),'en')})
 }
 function summary(rows){
  const total=(k,format)=>{const vs=rows.map(r=>r[k]).filter(present);return !vs.length?'—':format(vs.reduce((a,v)=>a+v,0))+(vs.length<rows.length?`（${vs.length}/${rows.length} 条有值）`:'')};
  return `点赞合计 ${total('likes',v=>v.toLocaleString('zh-CN'))}　支付额合计 ${total('payFen',amount)}`
 }
 function mount(host,live,notify){
  const p=new URLSearchParams(location.search),y=shift(today(),-1),max=live?today():y,orders=['likes:desc','likes:asc','payFen:desc','payFen:asc'];
  host.innerHTML=`<details class="rank-options"><summary><strong>日期与排序</strong><span class="picked-range"></span></summary><div class="rank-fields"><label>日期范围<select data-k="mode"></select></label><div class="custom-span"><label>开始日期<input type="date" data-k="from"></label><span>至</span><label>结束日期<input type="date" data-k="to"></label><button type="button" data-k="apply">应用</button></div><label>排列顺序<select data-k="sort"></select></label><small class="range-error" role="status"></small></div></details>`;
  const get=k=>host.querySelector(`[data-k="${k}"]`),mode=get('mode'),from=get('from'),to=get('to'),sort=get('sort'),error=host.querySelector('.range-error');
  for(const [k,label] of [...(live?[['now','实时在播']]:[['latest','最近已同步日']]),['yesterday','昨天'],['7','近 7 天'],['30','近 30 天'],['custom','自选日期']])mode.add(new Option(label,k));
  const base=live?'now':'latest';let preset=p.get('period')||(p.has('date')||p.has('from')?'custom':base);
  if(![...mode.options].some(o=>o.value===preset))preset=base;
  let start=p.get('from')||p.get('date')||y,end=p.get('to')||p.get('date')||start,latest=y;
  if(!valid(start)||!valid(end)||start>end||end>max){start=end=y;preset=base}
  const options=['默认顺序','点赞 · 从高到低','点赞 · 从低到高','支付额 · 从高到低','支付额 · 从低到高'];
  ['',...orders].forEach((v,i)=>sort.add(new Option(options[i],v)));sort.value=orders.includes(p.get('sort'))?p.get('sort'):'';
  mode.value=preset;from.max=to.max=max;
  host.querySelector('details').open=preset!==base||!!sort.value;
  function caption(){host.querySelector('.picked-range').textContent=(preset==='custom'?(start===end?start:`${start} 至 ${end}`):mode.selectedOptions[0].text)+(sort.value?' · '+sort.selectedOptions[0].text:'')}
  function draw(){if(preset==='now')start=end=today();else if(preset==='latest')start=end=latest;else if(preset==='yesterday')start=end=y;else if(preset!=='custom'){end=y;start=shift(y,1-Number(preset))}
   from.value=start;to.value=end;host.querySelector('.custom-span').hidden=preset!=='custom';error.textContent='';caption()
  }
  function write(u){for(const k of ['period','date','from','to','sort'])u.searchParams.delete(k);if(preset!==base)u.searchParams.set('period',preset);if(preset==='custom'){u.searchParams.set('from',start);u.searchParams.set('to',end)}if(sort.value)u.searchParams.set('sort',sort.value);return u}
  function change(){caption();const u=write(new URL(location.href));history.replaceState({},'',u);notify()}
  mode.onchange=()=>{preset=mode.value;draw();change()};sort.onchange=change;
  get('apply').onclick=()=>{if(!valid(from.value)||!valid(to.value)||from.value>to.value||to.value>max){error.textContent='请选择有效的起止日期，开始不能晚于结束。';return}start=from.value;end=to.value;draw();change()};
  draw();return {get mode(){return preset},get sort(){return sort.value},get start(){return start},get end(){return end},write,
   setLatest(d){if(valid(d)){latest=d;if(preset==='latest')draw()}},latest(){preset=mode.value=base;draw();change()},reset(){sort.value='';preset=mode.value=base;draw();change()},
   contains(d){return start<=d&&d<=end},coverage(days){const n=Object.keys(days||{}).filter(d=>start<=d&&d<=end).length,all=Math.round((Date.parse(end)-Date.parse(start))/DAY)+1;
    let missing='';if(n<all){const gaps=[];if(all<=31)for(let i=0;i<all;i++){const d=shift(start,i);if(!Object.hasOwn(days||{},d))gaps.push(d.slice(5))}
    missing=gaps.length&&gaps.length<=5?'未同步：'+gaps.join('、')+'。':`其中 ${all-n} 天未同步。`}
    return {n,all,missing,text:`有来源记录 ${n}/${all} 天`}}}
 }
 function channelURL(path,area,range){
  const u=range.write(new URL(path.endsWith('/videos')?'videos.html':'./',location.href));
  if(area)u.searchParams.set('area',area);
  return u.href
 }
 async function loadFeed(tag,fallback){
  const url=document.querySelector(`meta[name="plaza-${tag}"]`)?.content||fallback;
  const signal=AbortSignal.timeout(10000);
  for(let attempt=0;attempt<2;attempt++){
   let res;
   try{res=await fetch(url,{signal})}catch(err){if(signal.aborted||attempt)throw err}
   if(res?.ok)return res.json();
   if(res&&(![502,503,504].includes(res.status)||attempt))throw Error('目录请求失败 '+res.status);
   await new Promise(done=>setTimeout(done,220))
  }
 }
 return {mount,sorted,summary,amount,present,channelURL,loadFeed}
})();
