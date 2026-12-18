const $=s=>document.getElementById(s),data=window.CATALOG;
const labels={all:'全部',live:'正在直播',open:'房间开放',offline:'已确认未播',unknown:'状态未确认',missing:'待补账号'};
const why={platform:'抖音这次未返回可用的房间状态',identity:'本次返回的主播身份与台账未能对上',clock:'平台返回的观测时间不够新',network:'本次查询超时或网络未响应',ambiguous:'房间编号不一致，无法判断',room_owner:'返回的房间不属于该主播',no_room:'没有返回明确的在播或结束信号',room_state:'平台返回了无法确认含义的房间状态'};
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const normalize=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/store-live-plaza/ludong/[\s()（）··-]/g,'').replace(/store-live-plaza/ludong/^@/,'');
const fields=['region','area','city','kind','q'],types=['蓝V','职人'];
const index=new Map(data.map(s=>[s.key,normalize(s.name)]));
const lookup=new Map(data.flatMap(s=>s.accounts.map(a=>[a.id,normalize(a.nick)+'\n'+normalize(a.id)])));
let filter='all',limit=72,signals=Object.create(null),delta=0,selected=null,healthy=false,loading=false,trying=true,lastRender='',lastDetail='';
let expiry,activeRequest,lastSync=0,version='',serverItems=Object.create(null),lastServerAt=0,relayAt=0,expiresAt=0;
const fmt=at=>new Date(at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Shanghai',hour12:false});
const districtNames=[...new Set(data.map(s=>s.area))].sort((a,b)=>(a==='未分片区')-(b==='未分片区')||a.localeCompare(b,'zh'));
let detailTrigger=null,composing=false,shareNotice;
function sessionText(r){const now=Date.now()+delta,valid=Number.isSafeInteger(r?.metricAt)&&now-r.metricAt>=-3000&&now-r.metricAt<300000,source=valid&&r.startedAt?r.startedAt:r?.firstSeenAt;
 const minutes=source?Math.max(0,Math.floor((now-source)/60000)):null,time=minutes===null?'时长待同步':`${valid&&r.startedAt?'已播':'已观测'} ${minutes<1?'不足1分':minutes>=60?`${Math.floor(minutes/60)}时${minutes%60}分`:`${minutes}分`}`;
 const pay=valid?r.payFen:null,money=PlazaCover.amount(pay);
 return {time,money,pay,note:money==='—'?({denied:'生财有数：此场无查看权限',stale:'成交数据已过期，等待更新',unavailable:'经营大屏本次没有返回有效场次金额'}[r?.metricReason]||'当前没有本场支付数据'):`生财有数 · ${fmt(r.metricAt)} 更新`}}
function fillMetrics(){for(const el of document.querySelectorAll('.session-line')){const r=fresh({id:el.dataset.id}),same=r?.state==='live'&&r.rid===el.dataset.rid,m=same?sessionText(r):{time:'本场状态已变化',money:'—',note:''};el.firstChild.textContent=m.time;el.lastChild.textContent='本场支付 '+m.money;el.title=m.note+'。已观测时长从广场首次确认同一房间起算。';
 const card=el.parentNode.querySelector('.card.live'),strip=card.querySelector('.cover-stats'),n=same?r.likes:null;
 PlazaCover.update(strip.querySelector('.likes'),n,'封面直播间本场点赞');PlazaCover.payment(strip,m.pay,'本场支付');
 card.setAttribute('aria-label',`${card.dataset.label}，封面直播间本场点赞：${PlazaCover.full(n)}，本场支付 ${m.money}`)}}
const fresh=a=>{let r=signals[a.id],age=Date.now()+delta-r?.at;return r&&age>=-3000&&age<240000?r:null};
const scoped=s=>$('kind').value?s.accounts.filter(a=>a.type===$('kind').value):s.accounts;
function stateOf(accounts){if(!accounts.length)return 'missing';let sig=accounts.map(fresh);if(sig.some(r=>r?.state==='live'))return 'live';if(sig.some(r=>r?.state==='open'))return 'open';return sig.every(r=>r?.state==='offline')?'offline':'unknown'}
function cardReason(accounts){
 const pending=accounts.map(fresh).filter(r=>!r||r.state==='unknown'),kinds=new Set(pending.map(r=>r?.reason||'unseen'));
 if(kinds.size>1)return `${pending.length} 个账号状态未确认 · 查看各自原因 ›`;
 if(kinds.has('unseen'))return '没有近期状态 · 可查看已关联账号 ›';
 return (why[[...kinds][0]]||'本次没有明确状态')+' ›'
}
function options(k,values,current,label){const sel=$(k),v=[...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b,'zh'));sel.replaceChildren(new Option(label,''),...v.map(i=>new Option(i,i)));sel.value=v.includes(current)?current:''}
function areas(r,a,c){options('region',data.map(s=>s.region),r,'所有省区');const x=data.filter(s=>!$('region').value||s.region===$('region').value);options('area',x.map(s=>s.area),a,'所有片区');options('city',x.filter(s=>!$('area').value||s.area===$('area').value).map(s=>s.city),c,'所有城市')}
function restore(){const p=new URLSearchParams(location.search);areas(p.get('region'),p.get('area'),p.get('city'));$('kind').value=types.includes(p.get('kind'))?p.get('kind'):'';$('q').value=(p.get('q')||'').slice(0,100);filter=Object.hasOwn(labels,p.get('status'))?p.get('status'):'all';limit=72}
function save(){const u=new URL(location.href);u.search='';for(const k of fields){if($(k).value)u.searchParams.set(k,$(k).value)}if(filter!=='all')u.searchParams.set('status',filter);rankRange?.write(u);if(location.protocol!=='file:')history.replaceState({},'',u)}
const btn=(text,action,cls)=>{const b=make('button',text,cls);b.type='button';b.onclick=action;return b};
function link(text,url,cls=''){let a=make('a',text,cls);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
function openDetail(s,trigger){PlazaPreview.stop();detailTrigger=trigger;selected=s;lastDetail='';detailBody();$('detail').showModal();$('close').focus()}
function detailBody(){
 if(!selected)return;const s=selected,acc=scoped(s).slice(),q=normalize($('q').value);
 const priority=a=>(fresh(a)?.state==='live'?4:0)+(q&&lookup.get(a.id).includes(q)?2:0);
 acc.sort((a,b)=>priority(b)-priority(a));
 const signature=JSON.stringify([s.key,$('kind').value,acc.map(a=>{const r=fresh(a);return [a.id,r?.state,r?.at,r?.reason,r?.likes,r?.state==='live'?sessionText(r):null]})]);if(lastDetail===signature)return;lastDetail=signature;
 $('where').textContent=[s.region+'省区',s.area,'片区总：'+(s.lead||'—'),s.city].join(' / ');$('store').textContent=s.name;
 $('desc').textContent=acc.length?`${acc.length} 个${$('kind').value||'关联'}账号 · 直播在抖音打开。`:`台账中没有这家店已匹配的${$('kind').value||'营业'}账号，暂时无法判断是否开播。`;
 const list=$('list'),focus=document.activeElement?.dataset.action;list.replaceChildren();
 for(const a of acc){
  const r=fresh(a),row=make('section',null,'account');row.append(make('strong',`${a.type} · ${a.nick}`),make('p',`抖音号 ${a.id}　${labels[r?.state||'unknown']}${r?' · '+fmt(r.at):''}`));
  if(!r||r.state==='unknown')row.append(make('p',r?(why[r.reason]||'本次未取得明确状态'):'当前没有 4 分钟内的有效观测。账号主页仍可打开。','reason'));
  if(r?.state==='live'){let m=sessionText(r);row.append(make('p',`${m.time} · 本场点赞 ${PlazaCover.full(r.likes)} · 本场支付 ${m.money} · ${m.note}`));const w=link('进入直播间 ↗',r.url,'link watch');w.dataset.action='watch:'+a.id;row.append(w)}
  if(r?.state==='open'){const w=link('去抖音查看房间 ↗',r.url,'link');w.dataset.action='watch:'+a.id;row.append(make('p','房间可以进入，暂未确认画面在持续播放。主播可能暂时离开。','reason'),w)}
  const l=link(a.home?'打开抖音主页 ↗':'在抖音查此账号 ↗',a.home||'https://www.douyin.com/search/'+encodeURIComponent(a.id)+'?type=user','link');l.dataset.action='home:'+a.id;row.append(l);
  const copy=btn('复制抖音号',async()=>{try{await navigator.clipboard.writeText(a.id);copy.textContent='已复制'}catch{copy.textContent='请长按上方抖音号复制'}});copy.dataset.action='copy:'+a.id;row.append(copy);list.append(row)
 }if(focus)(list.querySelector(`[data-action="${CSS.escape(focus)}"]`)||$('close')).focus({preventScroll:true})
}
function buildCard({s,acc,k,live}){
 const wrap=make('div',null,'tile'),direct=live.length===1,b=direct?link('',fresh(live[0]).url):btn('',e=>openDetail(s,e.currentTarget));
 b.className='card '+k;b.dataset.key=s.key;b.setAttribute('aria-label',`${s.name}，${labels[k]}，${direct?'进入直播间':'查看账号'}`);
 const caption=make('span',null,'caption'),title=make('span',s.name,'room-title'),line=make('span',null,'byline'),location=`${s.region} · ${s.area}`;
 title.title=s.name;
 b.title=s.name+' · '+location;wrap.append(b);
 if(live.length){
  const a=live[0],r=fresh(a),who=btn('@'+a.nick.replace(/store-live-plaza/ludong/^@/,''),e=>openDetail(s,e.currentTarget),'host-name');who.dataset.detail=s.key;who.title='查看各账号与本场数据';who.setAttribute('aria-label','查看'+s.name+'的主播账号');
  line.append(make('small',a.type==='蓝V'?'蓝 V':a.type,'cover-kind'),who);caption.className='live-caption';caption.append(title,line);wrap.append(caption);
  b.append(make('span',direct?'直播中':`${live.length} 路在播`,'on-air'));
  b.append(PlazaCover.strip(r.likes,sessionText(r).pay,'封面直播间本场点赞','本场支付'));b.dataset.label=b.getAttribute('aria-label');
  PlazaPreview.attach(wrap,b,a);const m=make('div',null,'session-line');m.dataset.id=a.id;m.dataset.rid=r.rid;m.append(make('span'),btn('',e=>openDetail(s,e.currentTarget)));wrap.append(m)
 }else{
  if(s.workCover){const thumb=make('span',null,'owned-thumb'),im=make('img');thumb.title=`${s.workCover.day} 门店绑定账号作品，不是直播画面`;im.alt='';im.loading='lazy';im.decoding='async';im.onerror=()=>{thumb.remove();b.classList.remove('has-thumb')};im.src=s.workCover.src;thumb.append(im,make('small','门店作品'));b.classList.add('has-thumb');b.append(thumb)}
  const kind=$('kind').value;b.append(make('span',k==='missing'&&kind?'待补'+kind+'号':labels[k],'room-state'));
  const reason=k==='unknown'?cardReason(acc).replace(/store-live-plaza/ludong/ ›$/,''):location;const sub=make('b',reason);sub.title=reason;line.append(sub);
  const meta=acc.length?`${kind||[...new Set(acc.map(a=>a.type))].join('/store-live-plaza/ludong/')} · ${acc.length} 号`:location;
  caption.append(title,line);b.append(caption,make('span',meta,'account-kind'))
 }
 return wrap
}
// Retain the connected video and its ancestors: re-inserting a playing node can
// reload native HLS even when the element itself is reused.
function alignChildren(parent,nodes,anchor){
 const keep=new Set(nodes);
 for(const el of [...parent.children])if(!keep.has(el))el.remove();
 const pin=nodes.findIndex(el=>el===anchor||anchor&&el.contains(anchor));
 if(pin>=0&&nodes[pin].parentNode===parent){
  let next=nodes[pin];for(let i=pin-1;i>=0;i--){const el=nodes[i];if(el.parentNode!==parent||el.nextSibling!==next)parent.insertBefore(el,next);next=el}
  let prev=nodes[pin];for(let i=pin+1;i<nodes.length;i++){const el=nodes[i];if(el.parentNode!==parent||prev.nextSibling!==el)parent.insertBefore(el,prev.nextSibling);prev=el}return
 }
 let prev=null;for(const el of nodes){const next=prev?prev.nextSibling:parent.firstChild;if(next!==el)parent.insertBefore(el,next);prev=el}
}
const groupsCache=new Map,tilesCache=new Map;
const rankRange=$('rank-tools')&&window.PlazaControls?PlazaControls.mount($('rank-tools'),true,()=>{PlazaPreview.stop();window.PlazaLiveRank.reset();if(isHistory()){clearTimeout(expiry);activeRequest?.abort()}render();if(!isHistory()){scheduleExpiry();if(Date.now()-lastSync>10000)void update()}}):null;
function isHistory(){return !!rankRange&&rankRange.mode!=='now'}
function render(){
 const q=normalize($('q').value),where=['region','area','city'],kind=$('kind').value,rows=[],region=$('region').value,area=$('area').value,city=$('city').value,hist=isHistory(),tally=new Map();
 for(const s of data){if(region&&s.region!==region)continue;
  const acc=kind?s.accounts.filter(a=>a.type===kind):s.accounts,k=hist?'unknown':stateOf(acc);
  for(const g of ['',s.area]){if(!tally.has(g))tally.set(g,{all:0,live:0,offline:0});const t=tally.get(g);t.all++;if(k==='live'||k==='offline')t[k]++}
  if(area&&s.area!==area||city&&s.city!==city)continue;
  if(q&&!(index.get(s.key).includes(q)||s.key===q||acc.some(a=>lookup.get(a.id).includes(q))))continue;
  rows.push({s,acc,k,live:k==='live'?acc.filter(a=>fresh(a)?.state==='live'):[]})}
 const counts={all:rows.length,live:0,open:0,offline:0,unknown:0,missing:0};let seen=0,total=0,scopeAt=0,observed=0,platform=0;
 for(const v of rows){counts[v.k]++;total+=v.acc.length;for(const a of v.acc){const r=fresh(a);if(r){observed++;if(r.reason==='platform')platform++;scopeAt=Math.max(scopeAt,r.at);if(r.state!=='unknown')seen++}}}
 const coverage=`${rows.length-counts.missing}/${rows.length} 家门店已关联${kind||''}账号`;
 $('health').textContent=total?coverage+` · 已确认 ${seen}/${total} 个账号状态 · `+(trying?'正在查询':!healthy?'网络暂未更新':!scopeAt?'暂无近期观测':'最近观测 '+fmt(scopeAt))+(relayAt?' · 观测上报 '+fmt(relayAt):''):rows.length?'当前范围没有已关联账号，不能据此判断是否开播':'当前筛选没有匹配门店';
 $('filter-toggle').querySelector('span').textContent=$('city').value||'更多筛选';
 for(const b of $('halls').children)b.setAttribute('aria-pressed',String(kind===b.dataset.kind));
 const channel=document.querySelector('[data-channel=video]');if(channel&&rankRange)channel.href=PlazaControls.channelURL('/store-live-plaza/ludong/videos',$('area').value,rankRange);
 $('refresh').hidden=hist;if(hist)$('health').textContent='历史场次按所选日期统计，不使用实时状态。';
 for(const b of $('districts').children){const g=b.dataset.area,t=tally.get(g);b.hidden=!t;if(!t)continue;b.setAttribute('aria-pressed',String(g===$('area').value));b.querySelector('.tot').textContent=t.all+' 家';const nums=[t.live,t.offline,t.all-t.live-t.offline];b.querySelectorAll('.district-count b').forEach((n,i)=>n.textContent=nums[i]);b.setAttribute('aria-label',`${g||'全省区'}，${kind||'全部账号'}：在播 ${nums[0]} 家，确认未播 ${nums[1]} 家，其他 ${nums[2]} 家`);b.title=`按${kind||'全部'}账号计算，门店去重。其他含缺少此类账号、未确认及房间开放。`}
 for(const b of $('tabs').children){const k=b.dataset.k;b.setAttribute('aria-pressed',String(filter===k));b.setAttribute('aria-label',`${labels[k]}，${counts[k]} 家`);b.querySelector('.n').textContent=counts[k];b.title=`${labels[k]} · ${counts[k]} 家`}
 const sourceNote=hist||trying?'':!healthy?'广场暂未连上状态服务。旧状态仅在有效期内显示。':!total||seen===total?'':!observed?'还没有近期观测，暂不能判断哪些账号在播。':!seen&&platform===observed?`最近查询 ${fmt(scopeAt)} · 抖音未返回可用状态，无法确认这 ${total} 个账号是否在播。`:`当前范围 ${total} 个账号，${seen} 个状态已确认，${total-seen} 个待确认。`;
 $('connection').hidden=!sourceNote;$('source-note').textContent=sourceNote;
 const recent=$('recent-rooms');recent.hidden=!rankRange||!sourceNote;
 if(!recent.hidden){const u=new URL(location.href);for(const k of ['date','from','to','sort','status'])u.searchParams.delete(k);u.searchParams.set('period','yesterday');recent.href=u}
 if(rankRange&&window.PlazaLiveRank.render({range:rankRange,rows,sourceNote,read:a=>{const r=fresh(a);if(!r)return null;const now=Date.now()+delta;return {...r,payFen:r.metricAt<=now+3000&&r.metricAt>now-300000?r.payFen:null}}})){
  if(rankRange.mode!=='now')for(const b of $('districts').children){b.querySelector('.district-count').hidden=true;b.removeAttribute('aria-label');b.title='当前名册；历史场次见右侧统计'}
  else for(const b of $('districts').children)b.querySelector('.district-count').hidden=false;
  return
 }
 for(const b of $('districts').children)b.querySelector('.district-count').hidden=false;
 const visible=rows.filter(v=>filter==='all'||v.k===filter).sort((a,b)=>(b.k==='live')-(a.k==='live')||Number(!!b.acc.length)-Number(!!a.acc.length));
 const portion=visible.slice(0,limit),groupName=v=>v.k==='live'?`${kind||''}正在直播`:`${v.s.region} · ${v.s.area}`,groupCounts=new Map(),groups=new Map();
 for(const v of visible){const g=groupName(v);groupCounts.set(g,(groupCounts.get(g)||0)+1)}
 for(const v of portion){const g=groupName(v);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(v)}
 const summary=[...where.map(f=>$(f).value),kind,filter==='all'?'':labels[filter],$('q').value?'“'+$('q').value+'”':''].filter(Boolean).join(' / ');
 $('title').textContent=summary||'全部门店';$('meta').textContent=`${summary||'全部门店'} · ${visible.length} 家${portion.length<visible.length?' · 已展示 '+portion.length+' 家':''}`;$('scope-clear').hidden=!summary;
 $('more').hidden=visible.length<=limit;$('more').textContent=`再看 ${Math.min(72,visible.length-portion.length)} 家 ↓`;
 const signature=v=>JSON.stringify([kind,v.k,v.k==='unknown'?cardReason(v.acc):'',v.live.map(a=>[a.id,fresh(a)?.rid,!!fresh(a)?.preview])]);
 let token=JSON.stringify([portion.map(v=>[v.s.key,signature(v)]),[...groupCounts],filter,q]);if(lastRender===token){PlazaPreview.sync();fillMetrics();return}lastRender=token;
 const wall=$('wall'),focus=document.activeElement,anchor=wall.querySelector('.room-video')||focus,sections=[],keepTiles=new Set;
 for(const [g,items] of groups){
  let group=groupsCache.get(g);
  if(!group){const sec=make('section',null,'group'),h=make('h3',g),count=make('span'),grid=make('div',null,items[0].k==='live'?'grid':'grid idle-grid');h.append(count);sec.append(h,grid);sec.dataset.group=g;group={sec,count,grid};groupsCache.set(g,group)}
  group.count.textContent=`${groupCounts.get(g)} 家`;const tiles=[];
  for(const v of items){const key=v.s.key,sig=signature(v);let item=tilesCache.get(key);
   if(item?.sig!==sig){item={sig,node:buildCard(v)};tilesCache.set(key,item)}keepTiles.add(key);tiles.push(item.node)}
  alignChildren(group.grid,tiles,anchor);sections.push(group.sec)
 }
 if(!visible.length){let e=make('section',null,'empty');e.append(make('b',filter==='live'?'当前范围没有已确认在播的门店':'没有符合条件的门店'),make('p',filter==='live'?'状态未确认的门店可能正在播，可查看本范围全部门店。':'可以清空关键词，或放宽省区、片区与账号类型。'),btn(filter!=='all'?'查看本范围全部门店':'清除筛选',()=>{if(filter!=='all'){filter='all';save();render()}else reset()}));sections.push(e)}
 alignChildren(wall,sections,anchor);for(const k of tilesCache.keys())if(!keepTiles.has(k))tilesCache.delete(k);for(const g of groupsCache.keys())if(!groups.has(g))groupsCache.delete(g);
 PlazaPreview.sync();fillMetrics();if(!focus.isConnected&&(focus.dataset.key||focus.dataset.detail)){const attr=focus.dataset.key?'key':'detail';wall.querySelector(`[data-${attr}="${CSS.escape(focus.dataset[attr])}"]`)?.focus({preventScroll:true})}
}
function reset(){areas('','','');$('q').value='';$('kind').value='';filter='all';limit=72;if(rankRange)rankRange.reset();save();render()}
restore();$('catalog-date').textContent=window.CATALOG_DATE||'日期待核实';
const mobileFilters=matchMedia('(max-width:760px)'),filters=$('filters'),filterHome=filters.parentNode,filterAnchor=filters.nextSibling;
const filterSheet=make('dialog');filterSheet.id='filter-sheet';filterSheet.setAttribute('aria-labelledby','filter-title');document.body.append(filterSheet);
const filterActions=make('div',null,'filter-actions'),filterTitle=make('strong','筛选门店');filterTitle.id='filter-title';
const filterClose=btn('×',()=>filterSheet.close());filterClose.setAttribute('aria-label','关闭筛选');
filterActions.append(filterTitle,filterClose);filters.prepend(filterActions);
const filterDone=btn('查看结果',()=>filterSheet.close());filterDone.id='filter-done';filterDone.className='filter-actions';filters.append(filterDone);
filterSheet.onclose=()=>{filterHome.insertBefore(filters,filterAnchor);filters.hidden=true;$('filter-toggle').setAttribute('aria-expanded','false');render();$('filter-toggle').focus({preventScroll:true})};
filterSheet.onclick=e=>{const r=filterSheet.getBoundingClientRect();if(e.target===filterSheet&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))filterSheet.close()};
mobileFilters.addEventListener('change',()=>{if(filterSheet.open)filterSheet.close()});
$('filter-toggle').onclick=()=>{
 const b=$('filter-toggle'),open=b.getAttribute('aria-expanded')!=='true';
 b.setAttribute('aria-expanded',String(open));filters.hidden=!open;
 if(mobileFilters.matches&&open){filterSheet.append(filters);filterSheet.showModal();filterClose.focus()}
 render()
};
for(const k of ['',...types]){const all=data.flatMap(s=>s.accounts.filter(a=>!k||a.type===k));const b=btn('',()=>{if($('kind').value===k)return;PlazaPreview.stop();$('kind').value=k;limit=72;save();render()});b.dataset.kind=k;b.append(make('strong',k?(k==='蓝V'?'蓝 V':'门店职人'):'全部账号'),make('small',new Set(all.map(a=>a.id)).size+' 个号'));$('halls').append(b)}
for(const value of ['',...districtNames]){
 const b=btn('',()=>{areas($('region').value,value,'');limit=72;save();render();window.scrollTo(0,0)});b.dataset.area=value;
 const line=make('span',null,'district-name'),name=make('strong',value||'全省区');line.append(name,make('small',null,'tot'));
 if(value){const leads=[...new Set(data.filter(s=>s.area===value).map(s=>s.lead||'—'))];name.append(make('small','片区总：'+leads.join(' / '),'lead'))}
 const count=make('span',null,'district-count');for(const [key,label]of [['live','在播'],['offline','未播'],['other','其他']]){const part=make('span',label+' ','stat-'+key);part.append(make('b','—'));count.append(part)}
 b.append(line,count);$('districts').append(b)
}
const navNames={all:'全部门店',live:'正在直播',open:'房间开放',offline:'确认未播',unknown:'状态未确认',missing:'待补账号'};
for(const k of Object.keys(labels)){let b=btn('',()=>{filter=k;limit=72;save();render();window.scrollTo(0,0)});b.dataset.k=k;
 b.append(make('span',navNames[k],'nav-name'),make('small',null,'n'));$('tabs').append(b)}
$('search-form').onsubmit=e=>{e.preventDefault();if(composing)return;limit=72;save();render();window.scrollTo(0,0)};
const queryChanged=()=>{limit=72;save();render()};
$('q').addEventListener('compositionstart',()=>{composing=true});
$('q').addEventListener('compositionend',()=>{composing=false;queryChanged()});
$('q').addEventListener('input',e=>{if(!composing&&!e.isComposing)queryChanged()});
for(const k of ['region','area','city'])$(k).addEventListener('change',()=>{if(k==='region')areas($('region').value,'','');if(k==='area')areas($('region').value,$('area').value,'');queryChanged()});
$('reset').onclick=reset;$('scope-clear').onclick=()=>{reset();$('q').focus()};$('more').onclick=()=>{const last=$('wall').querySelectorAll('.card').length;limit+=72;render();$('wall').querySelectorAll('.card')[last]?.focus({preventScroll:false})};$('close').onclick=()=>$('detail').close();
$('detail').onclose=()=>{const k=selected?.key,trigger=detailTrigger;selected=null;detailTrigger=null;
 if(k)(trigger?.isConnected?trigger:$('wall').querySelector(`[data-key="${CSS.escape(k)}"]`)||$('wall')).focus({preventScroll:true})};
$('detail').onclick=e=>{const b=$('detail').getBoundingClientRect();if(e.target===$('detail')&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))$('detail').close()};
$('share').onclick=async()=>{const url=location.href;try{await navigator.clipboard.writeText(url);$('share-url').hidden=true;$('feedback').textContent='当前范围的链接已复制'}catch{$('share-url').hidden=false;$('share-url').value=url;$('share-url').focus();$('share-url').select();$('feedback').textContent='可复制选中的链接'}clearTimeout(shareNotice);shareNotice=setTimeout(()=>{$('feedback').textContent=''},2000)};
window.onpopstate=()=>{restore();render()};
function scheduleExpiry(){clearTimeout(expiry);if(document.hidden||isHistory())return;const now=Date.now()+delta;let at=Infinity;for(const r of Object.values(signals))for(const t of [r.at+240000,r.metricAt+300000,r.frameAt?r.frameAt+120000:0])if(t>now&&t<at)at=t;expiresAt=at;if(at<Infinity)expiry=setTimeout(()=>{if(document.hidden||isHistory())return;render();detailBody();scheduleExpiry()},at-now+20)}
async function update(){
 if(loading||document.hidden||isHistory())return;loading=true;const ctl=activeRequest=new AbortController(),timer=setTimeout(()=>ctl.abort(),7000);$('refresh').disabled=true;$('refresh').textContent='正在刷新…';
 let light=false;
 try{const res=await fetch('/api/status',{cache:'no-store',headers:version?{'X-Plaza-Base':version}:{},signal:ctl.signal});if(!res.ok)throw Error();
 const rev=res.headers.get('X-Plaza-Version')||'',served=Number(res.headers.get('X-Plaza-Now'));
 const receipt=Number(res.headers.get('X-Plaza-Relay-At'));relayAt=Number.isSafeInteger(receipt)&&receipt>0&&receipt<=served?receipt:0;
 if(res.status===204){if(!version||version!==rev||!Number.isSafeInteger(served)||served<lastServerAt)throw Error();light=healthy&&served<expiresAt&&$('filters').hidden;delta=served-Date.now();lastServerAt=served;healthy=true;lastSync=Date.now();return}
 const j=await res.json();if(!Number.isSafeInteger(j.now))throw Error();const stamp=served>=j.now&&served-j.now<=1000?served:j.now;
 if(stamp<lastServerAt)throw Error();
 const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
 let raw;
 if(j.base!==undefined){
  if(!version||version!==j.base||!rev||!dict(j.changed)||!Array.isArray(j.removed))throw Error();
  raw=Object.assign(Object.create(null),serverItems,j.changed);for(const id of j.removed)delete raw[id]
 }else{if(!dict(j.items))throw Error();raw=j.items}
 const next=Object.create(null);
 for(const [id,r] of Object.entries(raw)){if(!lookup.has(id)||!Number.isSafeInteger(r?.at)||!['live','open','unknown','offline'].includes(r.state)||r.at>stamp+3000||r.at<=stamp-240000||r.state==='live'&&!/^\d{8,24}$/.test(r.rid||''))continue;
  if(['live','open'].includes(r.state)&&r.url!=='https://live.douyin.com/'+encodeURIComponent(id))continue;next[id]=r}
 // Match the server: prefer confirmed evidence while it is fresh, then compare timestamps.
 for(const [id,r] of Object.entries(signals)){
  const incoming=next[id];
  if(r.at<=stamp-240000||r.at>stamp+3000)continue;
  if(!incoming||(r.state==='unknown')===(incoming.state==='unknown')&&r.at>incoming.at||
    r.state!=='unknown'&&incoming.state==='unknown')next[id]=r;
 }
 serverItems=raw;version=rev;signals=next;delta=stamp-Date.now();lastServerAt=stamp;healthy=true;lastSync=Date.now()
 }catch{if(!isHistory()&&!document.hidden){healthy=false;version=''}}finally{clearTimeout(timer);activeRequest=null;loading=false;trying=false;$('refresh').disabled=false;$('refresh').textContent='刷新状态';if(!document.hidden&&!isHistory()){if(light)fillMetrics();else render();detailBody();scheduleExpiry()}}
}
$('refresh').onclick=()=>{void update()};render();update();setInterval(update,15000);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(expiry);activeRequest?.abort()}else{render();detailBody();scheduleExpiry();update()}});
