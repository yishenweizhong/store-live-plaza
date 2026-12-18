(()=>{
 'use strict';
 const $=id=>document.getElementById(id), el=(tag,cl,txt)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(txt!=null)e.textContent=txt;return e};
 const query=new URLSearchParams(location.search),q=$('q'),dialog=$('viewer'),categories=[['','全部作品'],['商家视频','商家蓝 V'],['职人视频','门店职人'],['达人视频','达人探店']];
 const businessDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now()-86400000);
 const yesterday=businessDay();
 const range=PlazaControls.mount($('rank-tools'),false,()=>{seen.clear();render()});
 let area=query.get('area')||'',type=categories.some(([v])=>v===query.get('type'))?query.get('type'):'',feed,shown=[],pos=-1,opener,composing=false;
 q.value=(query.get('q')||'').slice(0,100);const seen=new Map();
 const cachedCards=new Map(),positions=new Map(),searchText=new Map(),areaBtns=new Map(),typeBtns=new Map();
 const duration=n=>Number.isSafeInteger(n)?`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`:'';
 function url(){const u=range.write(new URL(location.href));for(const [k,v] of Object.entries({area,type,q:q.value.trim()})){if(v)u.searchParams.set(k,v);else u.searchParams.delete(k)}history.replaceState(null,'',u)}
 function empty(title,note,retry=false){$('empty').hidden=false;$('empty').querySelector('h2').textContent=title;$('empty').querySelector('p').textContent=note;$('retry').hidden=!retry;$('clear').hidden=retry||!(area||type||q.value)}
 function controls(dayItems,known){
  const term=q.value.trim().toLocaleLowerCase(),matches=r=>!term||searchText.get(r.id)?.includes(term);
  const searched=dayItems.filter(matches),byType=searched.filter(r=>!type||r.source===type),byArea=searched.filter(r=>!area||r.area===area);
  const dist=$('districts'),counts=new Map(),kinds=new Map();for(const r of byType)counts.set(r.area,1+(counts.get(r.area)||0));for(const r of byArea)kinds.set(r.source,1+(kinds.get(r.source)||0));
  for(const a of ['',...feed.areas]){
   let button=areaBtns.get(a);if(!button){button=el('button');const line=el('span','district-name'),name=el('strong','',a||'全部片区');
   button.dataset.area=a;line.append(name,el('span','tot'));
   const sub=a?'片区总：'+((feed.leads?.[a]||['—']).join(' / ')):'锦江酒店 · 鲁东省区';name.append(el('small','lead',sub));button.append(line);
   button.onclick=()=>{if(area===a)return;area=a;seen.clear();url();render();window.scrollTo(0,0)};dist.append(button);areaBtns.set(a,button)}
   button.setAttribute('aria-pressed',String(area===a));button.querySelector('.tot').textContent=known?`${a?counts.get(a)||0:byType.length} 条`:'—'
  }
  const tabs=$('halls');
  for(const [id,label] of categories){let b=typeBtns.get(id);if(!b){b=el('button');b.dataset.kind=id;b.append(el('strong','',label),el('small'));b.onclick=()=>{if(type===id)return;type=id;seen.clear();url();render()};tabs.append(b);typeBtns.set(id,b)}b.setAttribute('aria-pressed',String(type===id));b.lastChild.textContent=known?String(id?kinds.get(id)||0:byArea.length):'—'}
  return byType.filter(r=>!area||r.area===area)
 }
 function card(r){
  let node=cachedCards.get(r.id);if(!node){node=buildCard(r);cachedCards.set(r.id,node)}
  const place=node.querySelector('.work-place'),meta=node.querySelector('.rank-meta');place.hidden=meta.hidden=!range.sort;
  if(range.sort)place.textContent=PlazaControls.present(r[range.sort.split(':')[0]])?'#'+(positions.get(r.id)+1):'待同步';
  return node
 }
 function buildCard(r){
  const b=el('button','work');b.dataset.vid=r.id;b.setAttribute('aria-label',`播放：${r.title||r.store}，${r.nick||r.source||''}，作品点赞 ${PlazaCover.full(r.likes)}，作品支付额 ${PlazaCover.amount(r.payFen)}`);
  const cover=el('span','cover media-cover');
  if(r.cover){const im=el('img');im.alt='';im.loading='lazy';im.decoding='async';im.onload=()=>cover.classList.toggle('wide-source',im.naturalWidth>im.naturalHeight);im.onerror=()=>{im.remove();cover.classList.add('noimage')};im.src=r.cover;cover.append(im)}else cover.classList.add('noimage');
  cover.append(PlazaCover.strip(r.likes,r.payFen,'作品点赞','作品支付额'));
  if(duration(r.seconds))cover.append(el('span','duration',duration(r.seconds)));
  const info=el('span','card-info');info.append(el('strong','work-title',r.title||r.store),el('span','by-author','@'+(r.nick||'作者待核')),el('span','store-line',r.store));
  cover.append(el('span','work-place'));info.append(el('span','store-line rank-meta',r.area+' · '+r.day));
  b.append(cover,info);b.onclick=()=>{opener=b;pos=positions.get(r.id);dialog.showModal();play()};return b
 }
 function render(){
  if(!feed)return;
  const cov=range.coverage(feed.days),known=cov.n>0,newest=Object.keys(feed.days).filter(d=>d<=yesterday).sort().at(-1);
  $('empty').hidden=true;$('latest').hidden=!newest||range.mode==='latest';const wall=$('videos');wall.replaceChildren();
  const items=PlazaControls.sorted(controls(feed.items.filter(r=>range.contains(r.day)),known),range.sort);shown=[];positions.clear();document.querySelector('[data-channel=live]').href=PlazaControls.channelURL('/store-live-plaza/ludong/',area,range);
  $('count').textContent=`${range.start}${range.end!==range.start?' 至 '+range.end:''} · ${area||'鲁东全省'} · `+(known?`${items.length} 条已匹配`:'尚无同步记录')+(cov.n<cov.all?' · '+cov.text:'')+(newest&&range.mode==='latest'&&newest<yesterday?' · 昨日未同步':'');
  $('video-totals').parentNode.hidden=false;$('video-totals').textContent=`CRM 次日出数。${newest?'最新作品日期 '+newest+'。':''}${newest&&feed.days[newest]?.imported?'本日数据核对时间 '+new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(feed.days[newest].imported))+'。':''}${cov.text}。${cov.missing}${known?PlazaControls.summary(items)+'。':''}按发布日期统计。只展示归属已核实的作品；达人标题提及门店，不代表已挂该店商品。`;
  if(!known){empty('所选日期尚未同步','没有该范围的 CRM 记录，不能判断发布数量。');return}
  if(!items.length){empty('当前条件下没有已匹配作品','可切换片区、发布类型或清除搜索。');return}
  const groups=new Map();for(const r of items){const key=range.sort?'排行':r.area;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
  const fragment=document.createDocumentFragment();
  for(const a of (range.sort?['排行']:feed.areas)){
   const rows=groups.get(a);if(!rows?.length)continue;for(const r of rows){positions.set(r.id,shown.length);shown.push(r)}
   const group=el('section','group'),heading=el('h2','',range.sort?(area||'鲁东全省')+' · 作品排行':a);heading.append(el('small','',`${rows.length} 条`));group.append(heading);
   const grid=el('div','grid'),step=area?36:12;let limit=seen.get(a)||step;
   grid.append(...rows.slice(0,limit).map(card));group.append(grid);
   if(limit<rows.length){const more=el('button','more-area',`展开更多 · 还有 ${rows.length-limit} 条`);more.onclick=()=>{const old=limit;limit+=step;seen.set(a,limit);const extra=rows.slice(old,limit).map(card);grid.append(...extra);extra[0]?.focus({preventScroll:true});if(limit>=rows.length)more.remove();else more.textContent=`展开更多 · 还有 ${rows.length-limit} 条`};group.append(more)}
   fragment.append(group)
  }
  wall.append(fragment);if(cachedCards.size>400)for(const [id,node] of cachedCards)if(!node.isConnected)cachedCards.delete(id)
 }
 function play(){
  const r=shown[pos];if(!r)return;const screen=$('screen');screen.replaceChildren();
  const frame=el('iframe');frame.title='抖音播放器：'+(r.title||r.store);frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.src='https://open.douyin.com/player/video?vid='+encodeURIComponent(r.id)+'&autoplay=1';screen.append(frame);
  $('viewer-title').textContent=r.title||r.store;$('description').textContent=[r.source,r.nick?'@'+r.nick:'',r.area,`${r.binding||'门店'}：${r.store}`].filter(Boolean).join(' · ');
  $('metrics').textContent=`点赞 ${PlazaControls.present(r.likes)?PlazaCover.full(r.likes):'—'}　作品支付额 ${PlazaCover.amount(r.payFen)}`;$('position').textContent=`${pos+1} / ${shown.length}`;
  $('previous').disabled=pos<=0;$('next').disabled=pos>=shown.length-1;
 }
 function move(n){if(pos+n>=0&&pos+n<shown.length){pos+=n;play()}}
 $('previous').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('reload-player').onclick=play;$('close').onclick=()=>dialog.close();
 dialog.onclose=()=>{$('screen').replaceChildren();pos=-1;opener?.focus({preventScroll:true})};dialog.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}});
 dialog.addEventListener('click',e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()});
 // A dedicated strip keeps swipes out of the cross-origin player's controls.
 const swipe=$('swipe-pad');let swipeStart=null;
 swipe.addEventListener('touchstart',e=>{const t=e.touches[0];swipeStart=e.touches.length===1?{x:t.clientX,y:t.clientY,at:performance.now()}:null},{passive:true});
 swipe.addEventListener('touchend',e=>{
  const start=swipeStart;swipeStart=null;if(!start||!dialog.open||!e.changedTouches.length)return;
  const t=e.changedTouches[0],dy=t.clientY-start.y,dx=t.clientX-start.x,dt=performance.now()-start.at;
  if(Math.abs(dy)>Math.abs(dx)*1.5&&(Math.abs(dy)>44||Math.abs(dy)>18&&Math.abs(dy)/Math.max(1,dt)>.5))move(dy<0?1:-1)
 },{passive:true});
 swipe.addEventListener('touchcancel',()=>{swipeStart=null},{passive:true});
 const changed=()=>{seen.clear();url();render()};q.oncompositionstart=()=>{composing=true};q.oncompositionend=()=>{composing=false;changed()};q.oninput=()=>{if(!composing)changed()};$('searchform').onsubmit=e=>{e.preventDefault();if(composing)return;changed();q.blur()};
 $('latest').onclick=()=>range.latest();$('clear').onclick=()=>{area='';type='';q.value='';changed()};
 async function load(){try{const f=await PlazaControls.loadFeed('videos','/store-live-plaza/ludong/videos.json');if(!Array.isArray(f.items)||!f.days||!Array.isArray(f.areas))throw Error();feed=f;for(const r of feed.items)searchText.set(r.id,[r.store,r.nick,r.area,r.title].join('\n').toLocaleLowerCase());
  range.setLatest(Object.keys(f.days).filter(d=>d<=yesterday).sort().at(-1));if(!f.areas.includes(area))area='';render()
  }catch{$('count').textContent='暂时无法读取目录';$('video-totals').parentNode.hidden=true;empty('作品目录读取失败','请重试，此状态不代表当天没有作品。',true)}}
 // The initial versioned feed is fast to reopen. Check the unversioned HEAD
 // when a tab returns so yesterday's cached page cannot pin an old directory.
 let lastCheck=Date.now(),checking=false;
 async function checkVersion(){
  if(document.hidden||dialog.open||checking||Date.now()-lastCheck<60000)return;
  if(businessDay()!==yesterday){location.reload();return}
  const hint=document.querySelector('meta[name="plaza-videos"]')?.content,pinned=hint&&new URL(hint,location.origin).searchParams.get('v');if(!pinned)return;
  lastCheck=Date.now();checking=true;try{const r=await fetch('/store-live-plaza/ludong/videos.json',{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(8000)}),tag=r.headers.get('ETag')?.match(/store-live-plaza/ludong/[0-9a-f]{32}/i)?.[0];if(r.ok&&tag&&!tag.startsWith(pinned)&&!dialog.open)location.reload()}catch{}finally{checking=false}
 }
 setInterval(checkVersion,300000);document.addEventListener('visibilitychange',checkVersion);
 $('retry').onclick=load;load()
})();
