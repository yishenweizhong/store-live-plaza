// A single muted player. Its playlist and images belong to the same observed room.
window.PlazaPreview=(()=>{
 let current=null,library=null,timer=0;
 const fine=()=>matchMedia('(hover:hover) and (pointer:fine)').matches&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
 const path=(kind,id,rid)=>`/store-live-plaza/ludong/api/${kind}/${encodeURIComponent(id)}/${rid}`;
 function load(){if(!library)library=new Promise((resolve,reject)=>{
  const s=document.createElement('script'),fail=()=>{clearTimeout(timeout);library=null;s.remove();reject(Error('播放器未加载'))};
  const timeout=setTimeout(fail,8000);
  s.src='/store-live-plaza/ludong/vendor/hls.min.js';s.onload=()=>{clearTimeout(timeout);if(window.Hls)resolve(window.Hls);else fail()};s.onerror=fail;document.head.append(s)
 });return library}
 function control(b,on,nick){b.setAttribute('aria-pressed',String(on));b.textContent=on?'Ⅱ':'▷';b.title=on?'停止预览':'静音预览';b.setAttribute('aria-label',b.title+' '+nick)}
 function stop(){clearTimeout(timer);if(!current)return;const x=current;current=null;clearTimeout(x.watch);clearInterval(x.tick);x.ctl.abort();x.observer?.disconnect();x.hls?.destroy();x.video.pause();x.video.removeAttribute('src');x.video.load();x.video.remove();x.hint.textContent='';x.wrap.classList.remove('playing');control(x.button,false,x.nick)}
 async function start(wrap,card,a,hint,button){
  stop();if(!wrap.isConnected||document.hidden)return;
  const r=fresh(a);if(r?.state!=='live'||!r.preview||!r.rid)return;
  const video=document.createElement('video');video.muted=true;video.defaultMuted=true;video.autoplay=true;video.playsInline=true;video.setAttribute('playsinline','');video.disablePictureInPicture=true;video.className='room-video';video.setAttribute('aria-hidden','true');
  const x=current={wrap,video,hint,ctl:new AbortController(),button,nick:a.nick,handle:a.id,rid:r.rid};card.prepend(video);hint.textContent='正在连接直播…';control(button,true,a.nick);
  const fail=()=>{if(current!==x)return;stop();hint.textContent='预览未连接 · 可重试或进房';button.title='重新预览';button.setAttribute('aria-label','重新预览 '+a.nick)};
  const playing=()=>{if(current!==x)return;clearTimeout(x.watch);wrap.classList.add('playing');hint.textContent=''};
  video.addEventListener('playing',playing);video.addEventListener('error',fail);x.watch=setTimeout(fail,13500);
  if(typeof IntersectionObserver==='function'){x.observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting&&current===x)stop()});x.observer.observe(wrap)}
  try{
   const resp=await fetch(path('preview',a.id,r.rid),{signal:x.ctl.signal,cache:'no-store'});if(!resp.ok)throw Error();
   const j=await resp.json();if(current!==x)return;if(j.rid!==r.rid||!j.hls)throw Error();
   if(video.canPlayType('application/vnd.apple.mpegurl'))video.src=j.hls;
   else {const H=await load();if(current!==x)return;if(!H?.isSupported())throw Error();x.hls=new H({enableWorker:true,liveSyncDurationCount:2,maxBufferLength:12,backBufferLength:0});x.hls.on(H.Events.ERROR,(_,e)=>{if(e.fatal)fail()});x.hls.loadSource(j.hls);x.hls.attachMedia(video)}
   video.play().catch(err=>{if(current===x&&(video.error||err.name==='NotAllowedError'))fail()});
   let last=-1,progress=performance.now();
   x.tick=setInterval(()=>{if(current!==x||!wrap.classList.contains('playing'))return;if(video.currentTime!==last){last=video.currentTime;progress=performance.now();hint.textContent=''}else if(performance.now()-progress>12000){fail()}else if(performance.now()-progress>3000){hint.textContent='画面缓冲中…'}},1000)
  }catch{fail()}
 }
 function attach(wrap,card,a){
  const r=fresh(a);if(!r?.rid)return;wrap.dataset.media=a.id;wrap.dataset.room=r.rid;
  let img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.className='room-poster';img.referrerPolicy='no-referrer';
  const hint=document.createElement('span');hint.className='preview-hint';
  const coverNote=document.createElement('span');coverNote.className='cover-note';coverNote.textContent='正在取直播封面';coverNote.setAttribute('aria-hidden','true');card.append(coverNote);
  img.onload=()=>{if(img.naturalWidth)wrap.dataset.coverReady='yes'};
  img.onerror=()=>{const live=fresh(a),origin=live?.rid===wrap.dataset.room?live.poster:'';
   if(wrap.dataset.cover==='frame'&&origin){wrap.dataset.cover='official';img.src=origin}else{img.hidden=true;wrap.dataset.cover='none';wrap.dataset.coverReady='no';coverNote.textContent='暂未取得封面'}};
  img.hidden=true;card.prepend(img);setCover(wrap,img,r);
  card.append(hint);
  if(!r.preview)return;
  const button=document.createElement('button');button.type='button';button.className='preview-toggle';control(button,false,a.nick);wrap.append(button);
  button.onclick=()=>{if(current?.wrap===wrap)stop();else start(wrap,card,a,hint,button)};
  wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||!fine())return;stop();timer=setTimeout(()=>start(wrap,card,a,hint,button),250)});
  wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='touch')return;clearTimeout(timer);if(current?.wrap===wrap)stop()})
 }
 function setCover(wrap,im,r){
  const stamp=r?.frameAt&&Date.now()+delta-r.frameAt<120000?r.frameAt:0;
  const url=stamp?path('frame',wrap.dataset.media,wrap.dataset.room)+'?t='+stamp:r?.poster||'';
  if(im.dataset.request===url)return;im.dataset.request=url;wrap.dataset.cover=stamp?'frame':url?'official':'none';im.hidden=!url;wrap.dataset.coverReady='no';
  const note=wrap.querySelector('.cover-note');if(note)note.textContent=url?'正在取直播封面':'暂未取得封面';
  if(url)im.src=url;else im.removeAttribute('src')
 }
 function sync(){if(current){const r=fresh({id:current.handle});if(!current.wrap.isConnected||r?.state!=='live'||r.rid!==current.rid||!r.preview)stop()}
  for(const wrap of document.querySelectorAll('.tile[data-media]')){const r=fresh({id:wrap.dataset.media}),im=wrap.querySelector('.room-poster');if(r?.state==='live'&&wrap.dataset.room===r.rid&&im)setCover(wrap,im,r)}}
 document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
 document.addEventListener('focusin',e=>{if(current&&e.target instanceof Element&&!current.wrap.contains(e.target))stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});window.addEventListener('pagehide',stop);
 return {attach,stop,sync}
})();
