'use strict';
(() => {
const $ = (s, r=document) => r.querySelector(s);
const home = $('#home');
const gallery = $('#gallery');
const panel = $('#panel');
const body = $('#panelBody');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = () => matchMedia('(max-width:899px), (orientation:portrait) and (max-width:980px)').matches;
let toastTimer;

function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, 2200);
}
function show(name){
  const galleryOn = name === 'gallery' || ['game','notes','talks','contact'].includes(name) && !mobile();
  home.hidden = galleryOn;
  gallery.hidden = !galleryOn;
  home.classList.remove('enter','lift');
}
function go(name, push=true){
  if(push){
    const hash = name === 'home' ? '#home' : '#' + name;
    if(location.hash !== hash) history.pushState({name}, '', hash);
  }
  if(name === 'home' || name === 'gallery'){
    if(panel.open) panel.close();
    show(name);
    return;
  }
  if(name === 'contact' || name === 'game' || name === 'notes' || name === 'talks'){
    show(mobile() && name !== 'contact' ? 'home' : (mobile() ? 'home' : 'gallery'));
    if(mobile() && name !== 'contact') show('home');
    openPanel(name);
  }
}
function openPanel(name){
  if(name === 'game'){
    body.innerHTML = `<h2>游戏开发</h2><p>《巧克力融融乐》</p><img class="panel-cover" src="assets/game-cover.jpg" alt="巧克力融融乐封面"><div class="panel-actions"><a href="chocolate/index.html">试玩</a></div>`;
  } else if(name === 'notes'){
    body.innerHTML = `<h2>KOC 实测</h2><p>钱充进去了，为什么还订不上？</p><p>72 小时是当次 Apple 客服的答复。每个人遇到的情况可能不一样。</p><p>Wise 注册和招行万事达是两件事。</p><div class="panel-actions"><a href="https://x.com/Skyeisrich/status/2137536313884610843" target="_blank" rel="noopener noreferrer">读当时的完整记录</a></div>`;
  } else if(name === 'talks'){
    body.innerHTML = `<h2>人物访谈</h2><p>和 Bobo 聊过从拳击到游戏开发。看起来跨度很大，但他以前也要做大量策划。换了行业，以前反复练过的本事还在。</p><p>目前只展示这段摘要，没有放未核实的录音或全文。</p>`;
  } else if(name === 'contact'){
    body.innerHTML = `<h2>联系我</h2><p><a id="email" href="mailto:skyeisrich@muse.ai">skyeisrich@muse.ai</a></p><div class="panel-actions"><button type="button" id="copyMail">复制邮箱</button><a href="mailto:skyeisrich@muse.ai">撰写邮件</a><a class="ghost" href="https://x.com/Skyeisrich" target="_blank" rel="noopener noreferrer">X 主页</a></div>`;
    $('#copyMail').onclick = async () => {
      try{ await navigator.clipboard.writeText('skyeisrich@muse.ai'); toast('邮箱已复制'); }
      catch{ toast('请手动复制邮箱'); }
    };
  }
  if(!panel.open) panel.showModal();
}
function enterGallery(){
  if(reduce.matches || mobile()){ go('gallery'); return; }
  home.classList.add('enter');
  setTimeout(() => go('gallery'), 700);
}

$('#curtainBtn').addEventListener('pointerenter', () => home.classList.add('lift'));
$('#curtainBtn').addEventListener('pointerleave', () => home.classList.remove('lift'));
$('#curtainBtn').addEventListener('focus', () => home.classList.add('lift'));
$('#curtainBtn').addEventListener('blur', () => home.classList.remove('lift'));
$('#curtainBtn').addEventListener('click', enterGallery);
$('#curtainBtn').addEventListener('keydown', e => {
  if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); enterGallery(); }
});
document.querySelectorAll('[data-egg]').forEach(b => b.onclick = () => toast('Still working on it. 🌚'));
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => go(b.dataset.open));
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
document.querySelectorAll('a[href="#contact"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go('contact'); }));
$('#closePanel').onclick = () => {
  panel.close();
  const back = mobile() ? 'home' : 'gallery';
  history.replaceState({name:back}, '', '#' + back);
  show(back);
};
panel.addEventListener('close', () => {});
window.addEventListener('popstate', () => {
  const name = location.hash.slice(1) || 'home';
  go(name === 'home' ? 'home' : name, false);
});
const start = location.hash.slice(1) || 'home';
go(start === 'home' ? 'home' : start, false);
})();
