// Read-only overlay. Display units never enter the ranking calculation.
window.PlazaCover=(()=>{
 const ns='http://www.w3.org/2000/svg',digits=new Intl.NumberFormat('zh-CN');
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 function compact(n){
  if(!valid(n))return '—';
  if(n<10000)return String(n);
  const unit=n<100000000?10000:100000000;
  return String(Math.floor(n/(unit/10))/10)+(unit===10000?'万':'亿')
 }
 function full(n){return valid(n)?digits.format(n):'未返回'}
 function amount(n){return valid(n)?'¥'+digits.format((n-n%100)/100)+'.'+String(n%100).padStart(2,'0'):'—'}
 function payment(strip,n,label){
  const node=strip.querySelector('.cover-pay'),v=valid(n)?String(n):'missing';
  if(node.dataset.value===v)return;
  node.dataset.value=v;node.lastChild.textContent=amount(n);
  node.title=label+'：'+(valid(n)?amount(n):'未返回');
 }
 function strip(n,pay,likeLabel,payLabel){
  const row=document.createElement('span'),price=document.createElement('span'),name=document.createElement('small');
  row.className='cover-stats';price.className='cover-pay';name.textContent=payLabel;
  price.append(name,document.createElement('b'));row.append(likes(n,likeLabel),price);payment(row,pay,payLabel);return row
 }
 function update(node,n,label){
  const value=valid(n)?String(n):'missing';if(node.dataset.value===value)return;
  node.dataset.value=value;node.lastElementChild.textContent=compact(n);
  const text=label+'：'+full(n);node.title=text;node.setAttribute('aria-label',text);
 }
 function likes(n,label){
  const node=document.createElement('span'),svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  node.className='likes';node.setAttribute('role','img');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d','M12 21.1 10.55 19.8C5.38 15.17 2 12.09 2 8.27 2 5.13 4.43 3 7.38 3c1.83 0 3.53.86 4.62 2.22A5.95 5.95 0 0 1 16.62 3C19.57 3 22 5.13 22 8.27c0 3.82-3.38 6.9-8.55 11.53Z');svg.append(path);node.append(svg,document.createElement('span'));update(node,n,label);return node
 }
 return {likes,update,full,amount,strip,payment}
})();
