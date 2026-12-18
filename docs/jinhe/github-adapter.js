/* GitHub Pages supplies the interface; the separate status branch supplies observations. */
(()=>{
 const nativeFetch=window.fetch.bind(window);
 const region=document.querySelector('meta[name="github-region"]').content;
 const base=new URL('./',location.href);
 const raw='https://raw.githubusercontent.com/yishenweizhong/store-live-plaza/status/';
 window.fetch=async(input,options={})=>{
  const url=new URL(typeof input==='string'?input:input.url,location.href);
  if(url.origin===location.origin&&url.pathname==='/api/status'){
   const result=await nativeFetch(raw+'status.json?t='+Date.now(),{cache:'no-store',signal:options.signal});
   if(!result.ok)return result;
   const packet=await result.json(),j=packet.regions?.[region];
   if(!j||!Number.isSafeInteger(packet.publishedAt))throw Error('状态数据格式无效');
   // A cached producer timestamp must never reset the age of an observation.
   const clock=Date.now();
   return new Response(JSON.stringify({...j,now:clock}),{headers:{
    'Content-Type':'application/json','X-Plaza-Now':String(clock),
    'X-Plaza-Relay-At':String(packet.publishedAt),'Cache-Control':'no-store'
   }});
  }
  if(url.origin===location.origin&&url.pathname.startsWith('/api/')){
   const name={'/api/videos':'videos.json','/api/live-history':'live-history.json'}[url.pathname];
   if(name)return nativeFetch(new URL(name,base),options);
   // Pages cannot proxy a live stream. Keep the actual Douyin room link available.
   return new Response('',{status:404});
  }
  return nativeFetch(input,options);
 };
})();
