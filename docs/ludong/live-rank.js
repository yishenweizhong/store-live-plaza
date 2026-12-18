window.PlazaLiveRank=(()=>{
 let feed=null,fetchState='idle',limit=100,cache='',lastInput;const historyNodes=new Map;
 const el=(tag,txt,cl)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cl)e.className=cl;return e};
 const host=document.getElementById('live-ranking'),C=PlazaControls;
 async function load(){
  if(fetchState==='busy'||fetchState==='ok')return;fetchState='busy';
  try{const d=await C.loadFeed('history','/store-live-plaza/ludong/live-history.json');if(!Array.isArray(d.items)||!d.days)throw Error();feed=d;fetchState='ok'}catch{fetchState='error'}
  cache='';if(lastInput)renderRank(lastInput)
 }
 function renderRank(input){
  lastInput=input;const {range,rows,read}=input,hist=range.mode!=='now',active=hist||!!range.sort;host.hidden=!active;
  document.body.classList.toggle('show-live-rank',active);if(!active){cache='';return false}
  const info=new Map(rows.map(v=>[v.s.key,v])),list=[],rids=new Set();
  if(hist&&feed){
   for(const r of feed.items){if(!range.contains(r.day))continue;const v=info.get(r.key),a=v?.acc.find(a=>a.id===r.handle);if(v&&a)list.push({...r,store:v.s.name,area:v.s.area,author:a.nick,kind:a.type})}
  }else if(!hist){
   for(const v of rows)for(const a of v.live){const s=read(a);if(!s||rids.has(s.rid))continue;rids.add(s.rid);
    list.push({id:s.rid,store:v.s.name,area:v.s.area,author:a.nick,kind:a.type,likes:s.likes,payFen:s.payFen,started:'正在直播',url:s.url})}
  }
  const order=C.sorted(list,range.sort),sig=JSON.stringify([hist,fetchState,range.start,range.end,range.sort,!hist&&input.sourceNote,order.map(r=>[r.id,r.likes,r.payFen]),limit]);
  if(sig===cache)return true;cache=sig;host.replaceChildren();
  host.append(el('h3',hist?'已结束场次 · 按开播日期':'当前在播 · 场次排行'));
  if(hist&&!feed){host.append(el('p',fetchState==='error'?'历史来源暂时无法读取。':'正在读取已结束场次…','rank-note'));if(fetchState==='error'){const retry=el('button','重新读取');retry.onclick=load;host.append(retry)}else void load();return true}
  const cov=hist?range.coverage(feed.days):null;
  host.append(el('p',hist?`${range.start} 至 ${range.end} · ${cov.text} · ${cov.n?`${order.length} 场已匹配 · ${C.summary(order)}`:'尚无同步记录'}`:`${order.length} 场已确认在播 · ${C.summary(order)}`,'rank-note'));
  if(hist){const newest=Object.keys(feed.days).sort().at(-1);
   host.append(el('p',`${newest?'最近已同步 '+newest+'。':''}${cov.missing}按在册账号匹配 CRM 已结束场次；历史明细未提供点赞。`,'rank-note'))}
  if(!order.length){host.append(el('p',!hist&&input.sourceNote?input.sourceNote:hist&&!cov.n?'该区间未导入历史场次，不能判断是否开播。':'当前筛选范围没有匹配到场次。','rank-note'));return true}
  const table=el('div',null,'rank-list'),head=el('div',null,'rank-row');for(const t of ['序','门店 / 主播','点赞','支付额'])head.append(el('b',t));table.append(head);
  const keep=new Set();
  for(const [i,r] of order.slice(0,limit).entries()){
   const unknown=range.sort&&!C.present(r[range.sort.split(':')[0]]),num=unknown?'—':String(i+1);
   const existing=hist?historyNodes.get(r.id):null;keep.add(r.id);
   if(existing){if(existing.firstChild.textContent!==num)existing.firstChild.textContent=num;table.append(existing);continue}
   const line=el('div',null,'rank-row');line.dataset.room=r.id;
   const main=el('span');main.append(el('b',r.store),el('small',`${r.area} · ${r.kind} · @${r.author}`),el('small',r.started));
   if(r.url){const a=el('a','进入直播间 ↗','rank-link');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';main.append(a)}
   line.append(el('span',num,'rank-no'),main,el('span',C.present(r.likes)?r.likes.toLocaleString('zh-CN'):'—'),el('span',C.amount(r.payFen),'paid'));table.append(line);if(hist)historyNodes.set(r.id,line)
  }
  if(historyNodes.size>Math.max(320,limit))for(const id of historyNodes.keys())if(!keep.has(id))historyNodes.delete(id);
  host.append(table);if(order.length>limit){const more=el('button',`查看更多场次（共 ${order.length} 场）`,'more-area');more.onclick=()=>{limit+=100;cache='';renderRank(input)};host.append(more)}
  return true
 }
 return {render:renderRank,reset(){limit=100;cache=''}}
})();
