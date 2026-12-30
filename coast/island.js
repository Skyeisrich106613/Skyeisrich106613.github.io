'use strict';
(() => {
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const views=$$('main > section'), nameList=views.map(v=>v.id), entries=['work','writing','talks'];
const $menu=$('#menu'), toggle=$('.menu-toggle'), cover=$('.veil'), header=$('.topline'), bar=$('.returnbar');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), wide=matchMedia('(orientation:landscape)');
const pins=$$('.pin'), marks=$$('.hint .marks i'), hint=$('#hint'), gift=$('#postcard'), cocoa=$('#chocolate');
const canvas=$('#route'), c=canvas.getContext('2d'), runner=new Image(), seenKey='skye-coast-visited-1';
let scene='top', origin='top', visited=0, mapFrame=0, dest=-1, firstTime=true, noticeTimer;
let progress=0, returnCtx=null, pendingLeave=null;
const returnScenes=['top','map','work','writing','talks'];
const backLabels={top:'回首页',map:'回到海岸',writing:'回到手记',work:'回到作品屋',talks:'回到对谈',claim:'回到速查表'};
const notice=(text)=>{clearTimeout(noticeTimer);const n=$('#notice');n.textContent=text;n.hidden=false;noticeTimer=setTimeout(()=>n.hidden=true,2550)};
try{visited=(parseInt(localStorage.getItem(seenKey),10)||0)&7}catch{}
for(const a of $$('a[href^="https:"]')){a.target='_blank';a.rel='noopener noreferrer'}
function setMenu(on){
 $menu.hidden=cover.hidden=!on;toggle.setAttribute('aria-expanded',String(on));toggle.setAttribute('aria-label',on?'关闭菜单':'打开菜单');
 $('main').inert=on;
}
toggle.onclick=()=>{setMenu($menu.hidden);if(!$menu.hidden)$('a',$menu).focus({preventScroll:true})};
cover.onclick=()=>setMenu(false);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$menu.hidden){setMenu(false);toggle.focus()}
 else if(e.key==='Escape'&&dest!==-1){stopRun();draw()}
 else if(e.key==='Tab'&&!$menu.hidden){
  const links=$$('a',$menu);
  if((document.activeElement===links.at(-1)&&!e.shiftKey)||(document.activeElement===links[0]&&e.shiftKey)){e.preventDefault();(e.shiftKey?links.at(-1):links[0]).focus()}
 }
});
function refreshMarks(){
 const n=marks.filter((m,i)=>{let ok=!!(visited&(1<<i));m.classList.toggle('lit',ok);pins[i].classList.toggle('seen',ok);return ok}).length;
 $('.progress span').textContent=n+' / 3';$('.progress').setAttribute('aria-label',n===3?'领取海岸明信片':'已探索 '+n+' 个地点，共三个');
 $('#reward').hidden=n!==3;
 hint.textContent=n===3?'三处都去过了，点星星收明信片':'点一个地方，跟我去逛逛';
}
function openGift(){if(visited===7){gift.showModal()}else notice('再逛 '+(3-$('.progress span').textContent[0])+' 个地方，收下海岸明信片')}
$('.progress').onclick=$('#reward').onclick=openGift;
for(const dialog of $$('dialog')){
 $('.close',dialog).onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}})
}
function stopRun(){
 cancelAnimationFrame(mapFrame);dest=-1;progress=0;pins.forEach(p=>p.classList.remove('active'));
 $('#light').style.transform='scaleX(0)';refreshMarks()
}
function focusStart(item){if(item){item.tabIndex=-1;item.focus({preventScroll:true})}}
function articleIndex(id){
 if(id!=='writing'&&id!=='talks')return 0;
 const articles=$$('article',$('#'+id));
 const i=articles.findIndex(a=>!a.hidden);
 return i<0?0:i;
}
function captureHere(){return {scene,article:articleIndex(scene),scroll:window.scrollY||0}}
function readClaimReturn(){
 try{
  const data=JSON.parse(sessionStorage.getItem('skye-contact-return')||'null');
  if(data&&data.page==='claim')return {page:'claim',scroll:Math.max(0,Number(data.scroll)||0)};
 }catch{}
 return null;
}
function cameFromClaim(){
 if(location.hash.slice(1)!=='links'&&location.hash.slice(1)!=='subscribe')return false;
 const saved=readClaimReturn();
 if(!saved)return false;
 try{
  const ref=new URL(document.referrer);
  return ref.origin===location.origin&&/\/claim\.html$/.test(ref.pathname);
 }catch{}
 return true;
}
function rememberLeave(){
 const ctx=pendingLeave||captureHere();
 pendingLeave=null;
 history.replaceState({restore:true,scene:ctx.scene,article:ctx.article,scroll:ctx.scroll},'',location.href);
 return ctx;
}
function holdLeave(e){
 const a=e.target.closest('a[href^="#"]');
 if(!a||scene==='links')return;
 const id=a.hash.slice(1)==='subscribe'?'links':a.hash.slice(1);
 if(id==='links')pendingLeave=captureHere();
}
function restoreState(target){
 const st=history.state;
 if(st&&st.restore&&st.scene===target)return {scene:target,article:Math.max(0,st.article|0),scroll:Math.max(0,Number(st.scroll)||0)};
 if(returnCtx&&returnCtx.scene===target)return returnCtx;
 return null;
}
function showView(){
 let target=location.hash.slice(1);if(target==='subscribe'){history.replaceState(null,'','#links');target='links'}if(!nameList.includes(target))target='top';
 const restore=target!=='links'?restoreState(target):null;
 if(target==='links'&&scene!=='links'){
  if(cameFromClaim()&&(firstTime||scene==='top')){origin='claim';returnCtx=readClaimReturn()}
  else{origin=returnScenes.includes(scene)?scene:'top';returnCtx=captureHere()}
 }
 scene=target;document.body.dataset.scene=target;
 setMenu(false);stopRun();for(const d of $$('dialog[open]'))d.close();
 for(const v of views)v.hidden=v.id!==target;
 header.hidden=!['top','map'].includes(target);bar.hidden=!header.hidden;
 $('.progress').hidden=target==='links';
 if(entries.includes(target)){
   const which=entries.indexOf(target);visited|=1<<which;try{localStorage.setItem(seenKey,String(visited))}catch{}
   refreshMarks();if(which>0)flip($('#'+target),restore?restore.article:0,false);
 }
 if(target==='links'){
   if(!history.state||!history.state.contact)history.replaceState({contact:true,ret:returnCtx||(origin==='claim'?readClaimReturn():null)},'','#links');
   else if(history.state.ret){returnCtx=history.state.ret;origin=history.state.ret.page==='claim'?'claim':(returnScenes.includes(history.state.ret.scene)?history.state.ret.scene:origin)}
   $('.back').href=origin==='claim'?'claim.html':'#'+(returnScenes.includes(origin)?origin:'top');
   $('.back span').textContent=backLabels[origin]||'返回'
 }
 else{$('.back').href='#map';$('.back span').textContent='回到海岸'}
 if(target==='map'){warm();sizeMap();draw()}
 if(restore)window.scrollTo({top:restore.scroll,behavior:'instant'});
 else window.scrollTo({top:0,behavior:'instant'});
 if(!firstTime&&!restore)focusStart($('#'+target+' h1, #'+target+' h2'));
 firstTime=false;
 document.title=({top:'玩得开心工作室',map:'海岸地图',work:'作品屋',writing:'花田手记',talks:'灯塔对谈',links:'联系我'})[target]+' · skyeisrich';
}
function returnFromLinks(){
 const ret=(history.state&&history.state.ret)||returnCtx;
 if(ret&&ret.page==='claim'){
  try{sessionStorage.setItem('skye-contact-return',JSON.stringify({page:'claim',scroll:ret.scroll||0,restore:true}))}catch{}
  if(history.state&&history.state.contact&&history.length>1)history.back();
  else location.replace('claim.html');
  return;
 }
 if(!(ret&&returnScenes.includes(ret.scene))){
  history.replaceState(null,'','#top');showView();
  return;
 }
 const dest=ret.scene;
 returnCtx=ret;
 if(history.state&&history.state.contact){
  history.back();
  return;
 }
 history.replaceState({restore:true,scene:dest,article:returnCtx.article,scroll:returnCtx.scroll},'','#'+dest);showView();
}
function navigate(id){if(location.hash==='#'+id)showView();else location.hash=id}
document.addEventListener('pointerdown',holdLeave,true);
document.addEventListener('click',e=>{
 const back=e.target.closest('a.back');
 if(back&&scene==='links'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();returnFromLinks();return}
 const a=e.target.closest('a[href^="#"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
 const id=a.hash.slice(1)==='subscribe'?'links':a.hash.slice(1);if(!nameList.includes(id))return;e.preventDefault();setMenu(false);
 if(id==='links'&&scene!=='links')rememberLeave();
 if(a.classList.contains('pin'))runTo(Number(a.dataset.loc));else navigate(id)
});
window.addEventListener('hashchange',showView);
window.addEventListener('pageshow',e=>{if(e.persisted)showView()});
if('scrollRestoration' in history)history.scrollRestoration='manual';
$('#all-projects').onclick=()=>{const e=$('#portfolio');e.scrollIntoView({behavior:reduce.matches?'instant':'smooth'});focusStart($('#portfolio-title'))}
$('#copy').onclick=async()=>{
 const e=$('#email');
 try{await navigator.clipboard.writeText(e.textContent.trim());notice('邮箱已复制')}
 catch{const range=document.createRange(),s=getSelection();range.selectNodeContents(e);s.removeAllRanges();s.addRange(range);notice('已选中邮箱，可长按复制')}
};
function flip(area,k,reset=true){
 const articles=$$('article',area);articles.forEach((a,i)=>a.hidden=i!==k);
 $('.count',area).textContent=(k+1)+' / '+articles.length;
 const next=$('.next',area);next.textContent=k?'上一篇':'下一篇';next.onclick=()=>flip(area,1-k);
 if(reset){window.scrollTo({top:0,behavior:'instant'});focusStart($('h2',articles[k]))}
}
let warming=false;
function warm(){
 if(warming)return;warming=true;runner.onload=()=>{if(scene==='map')draw()};
 runner.src='coast/walk.webp';$('.map-photo').loading='eager'
}
window.addEventListener('load',()=>{if(!navigator.connection?.saveData)setTimeout(warm,450)},{once:true});
const clamp=x=>Math.max(0,Math.min(x,1)),lerp=(a,b,t)=>a+(b-a)*t;
const landscapes=[
 [[709,922],[625,888],[544,853],[502,816],[539,797],[664,756],[662,733],[591,708],[374,674],[344,652],[344,610]],
 [[709,922],[625,888],[544,853],[502,816],[539,797],[664,756],[764,747],[930,725],[1112,743],[1300,704]],
 [[709,922],[625,888],[544,853],[502,816],[539,797],[664,756],[694,683],[795,615],[824,558],[784,525],[865,482],[944,450],[1013,423]]
];
const routes=[
[[475,1475],[486,1426],[423,1369],[285,1290],[266,1241],[310,1208],[441,1158],[465,1131],[422,1100],[299,1062],[274,1018]],
[[475,1475],[486,1426],[423,1369],[285,1290],[266,1241],[310,1208],[441,1158],[465,1131],[590,1110],[698,1077],[782,1049]],
[[475,1475],[486,1426],[423,1369],[285,1290],[266,1241],[310,1208],[441,1158],[465,1131],[443,1036],[515,982],[538,950],[461,911],[415,844],[345,796],[248,751],[230,710],[264,677],[401,603]]
];
function fitCurve(a){
let pts=[],len=0,last;
for(let n=0;n<a.length-1;n++)for(let i=0;i<22;i++){
let u=i/22,q=[0,1].map(d=>{let [p,t,b,f]=[Math.max(0,n-1),n,n+1,Math.min(a.length-1,n+2)].map(j=>a[j][d]);return .5*(2*t+(-p+b)*u+(2*p-5*t+4*b-f)*u*u+(-p+3*t-3*b+f)*u*u*u)});
if(last)len+=Math.hypot(last[0]-q[0],last[1]-q[1]);pts.push([q[0],q[1],len]);last=q}
return u=>pts.find(p=>p[2]>=clamp(u)*len)||pts[pts.length-1]}
const trails=routes.map(fitCurve);
const frames=[[216,460,370],[581,458,374],[956,456,365],[1330,455,372],[197,964,382],[580,933,362],[954,967,395],[1330,966,388]];
function actor(x,y,h,f=0,flip=false){let [cx,by,ht]=frames[f],sw=f===0?322:225,px=h/ht;
c.save();c.translate(x,y);c.beginPath();c.ellipse(-.085*h,1,.18*h,.034*h,-.1,0,Math.PI*2);c.fillStyle='#35202451';shadow(9,'#2b170376',1);c.fill();shadow();if(flip)c.scale(-1,1);c.drawImage(runner,cx-sw/2,by-ht-8,sw,ht+10,-sw*px/2,-(ht+8)*px,sw*px,(ht+10)*px);c.restore()}
const largeTrails=landscapes.map(fitCurve);
function shadow(b=0,col='transparent',v=0){c.shadowColor=col;c.shadowBlur=b;c.shadowOffsetY=v}
function sizeMap(){
 if(scene!=='map')return;
 const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);draw()
}
function draw(){
 const isWide=wide.matches,W=isWide?1672:941,H=isWide?941:1672;
 const loc=Math.max(0,dest),curve=(isWide?largeTrails:trails)[loc],u=progress;
 c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.clearRect(0,0,W,H);
 if(dest!==-1){
  c.save();shadow(6,'#2b19478c');const count=loc===2?41:30;
  for(let j=0;j<=count;j++){let a=j/count;if(a<u-.05)continue;let [x,y]=curve(a);c.beginPath();c.arc(x,y,(isWide?3.4:4.9)-a*1.9,0,Math.PI*2);c.fillStyle='#fffae9';c.fill()}
  c.restore();
 }
 let [x,y]=curve(u),height;
 if(isWide){height=lerp(164,134,clamp((922-y)/312));if(loc!==0)height=lerp(164,loc===1?86:39,clamp((922-y)/(loc===1?218:498)))}
 else{height=lerp(207,92,clamp((1475-y)/457));if(y<1018)height=lerp(92,32,(1018-y)/423)}
 const moving=u>0&&u<1,cycle=[3,4,5,6,2,2,6,5,7,4],f=moving?cycle[Math.floor(u*(loc===2?38:26))%cycle.length]:u===1?1:0;
 let jump=moving?height*.026*(1-Math.cos(u*Math.PI*(loc===2?32:22))):0;
 if(moving)for(let i=1;i<5;i++){
   const p=u-i*.018;if(p<=0)break;
   const [a,b]=curve(p);c.save();c.translate(a+(i%2?1:-1)*i*5,b-i*4);let scale=(6-i)*(isWide?1.25:1.75);c.scale(scale,scale);c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.12,-.12,1,0);c.quadraticCurveTo(.12,.12,0,1);c.quadraticCurveTo(-.12,.12,-1,0);c.quadraticCurveTo(-.12,-.12,0,-1);c.fillStyle='#fff5c3';c.fill();c.restore()
 }
 if(runner.naturalWidth){
   const ratio=(canvas.height/H)/(canvas.width/W);c.save();c.translate(x,0);c.scale(ratio,1);actor(0,y-jump,height,f,moving&&curve(u+.02)[0]>x+1);c.restore()
 }
 if(loc===0)$('#light').style.transform='scaleX('+clamp((u-.83)/.15)+')'
}
function runTo(idx){
 if(dest===idx||reduce.matches){navigate(entries[idx]);return}
 stopRun();dest=idx;pins[idx].classList.add('active');
 hint.textContent=['去作品屋看看','去花田书桌看看','去对谈灯塔看看'][idx];
 if(!idx){const pic=new Image();pic.src='coast/cabin.webp'}
 const dur=idx===2?2040:1660;let start=performance.now();
 function frame(now){
  const t=clamp((now-start)/dur);progress=t*.8+.2*t*t*(3-2*t);draw();
  if(now-start<dur+150)mapFrame=requestAnimationFrame(frame);else navigate(entries[idx])
 }
 mapFrame=requestAnimationFrame(frame)
}
new ResizeObserver(sizeMap).observe($('#terrain'));wide.addEventListener('change',sizeMap);
const layout=['00100','10002','21021','10001','22010'],grid=$('#board'),status=$('#info');
let solved=false,finishTimer;
function newBoard(){
 clearTimeout(finishTimer);grid.replaceChildren();solved=false;
 $('#replay').hidden=true;status.textContent='点一下星星，填满这一行。';
 layout.forEach((row,r)=>Array.from(row).forEach((v,k)=>{
  const b=document.createElement('button');b.type='button';
  if(v!=='0')b.dataset.cocoa=v;
  if(r===2&&k===2){b.className='target';b.innerHTML='<svg aria-hidden="true"><use href="#spark"/></svg>';b.setAttribute('aria-label','放入最后一块巧克力');b.onclick=solve}
  else{b.tabIndex=-1;b.setAttribute('aria-label',v==='0'?'空位':'巧克力');b.onclick=()=>{
   if(solved)return;b.classList.remove('miss');void b.offsetTop;b.classList.add('miss');status.textContent='试试中间那颗星星。'
  }}
  grid.append(b)
 }))
}
function solve(){
 if(solved)return;solved=true;
 const target=$('.target',grid);target.className='';target.innerHTML='';target.dataset.cocoa='2';target.setAttribute('aria-label','巧克力');
 const line=Array.from(grid.children).slice(10,15);
 line.forEach((el,k)=>{el.className='clearing';el.style.animationDelay=(.16+k*.05)+'s'});
 clearTimeout(finishTimer);finishTimer=setTimeout(()=>{
  line.forEach(el=>{delete el.dataset.cocoa;el.className='';el.setAttribute('aria-label','空位')});
  status.textContent='消掉一行，刚刚好！';$('#replay').hidden=false;$('#replay').focus({preventScroll:true});
 },reduce.matches?0:815)
}
$('#try').onclick=()=>{newBoard();cocoa.showModal();$('.target',grid).focus({preventScroll:true})};
$('#replay').onclick=()=>{newBoard();$('.target',grid).focus({preventScroll:true})};
cocoa.onclose=()=>clearTimeout(finishTimer);
$('.exit',cocoa).onclick=()=>cocoa.close();
showView();
})();
