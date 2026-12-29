const desktop=matchMedia('(min-width: 700px)');
const main=document.querySelector('main'),reader=$('reader'),aside=reader.parentElement;
const left=document.createElement('section');left.id='new-study-left';
const artPanel=document.createElement('section');artPanel.id='new-study-art';
const style=document.createElement('style');style.textContent=`
#new-study-left{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;background:#263643}
#new-study-left>#stage{display:block!important;position:relative!important;flex:0 0 38%!important;width:100%!important;height:38%!important;min-height:100px!important;overflow:hidden!important}
#new-study-art{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;overflow:auto;color:#dce6ee}
#new-study-art img{display:block;width:100%;height:auto;max-height:85%;min-height:0;object-fit:contain;cursor:zoom-in}
html body.new-study main{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,2fr)!important;grid-template-rows:minmax(0,1fr)!important;overflow:hidden!important}
html body.new-study main>aside{display:flex!important;width:100%!important;max-width:none!important;height:100%!important;min-height:0!important;overflow:hidden!important}
html body.new-study #reader{min-height:0!important;overflow:auto!important}
html body.new-study #reader .study-art{display:none!important}
html body.new-full main{display:flex!important;flex-direction:column!important}
html body.new-full main>#stage{display:block!important;flex:1!important;width:100%!important;height:auto!important;min-height:0!important}
html body.new-full main>aside{display:none!important}
.supporting-kjv details,.passage{background:#fffdf6!important;color:#000!important}.supporting-kjv details *,.passage *{color:#000!important}
`;document.head.append(style);
let expanded=false;
let artResizeObserver;
const expand=document.createElement('button');expand.id='new-expand';expand.style.cssText='position:absolute;top:8px;right:8px;z-index:1000';stage.append(expand);
const oldToggle=$('chartSizeToggle');const navToggle=document.createElement('button');document.querySelector('nav').append(navToggle);
function layout(){const active=desktop.matches&&selected>=0;document.body.classList.toggle('new-study',active&&!expanded);document.body.classList.toggle('new-full',active&&expanded);if(active){document.documentElement.classList.remove('larkin-reading-mode');oldToggle.style.setProperty('display','none','important');expand.style.display='block';navToggle.style.display='';setIcon(expand,false,'chart');navToggle.style.display='none';if(!expanded){if(left.parentNode!==main)main.prepend(left);if(stage.parentNode!==left&&!chartOpen)left.prepend(stage);if(artPanel.parentNode!==left)left.append(artPanel);const art=$('lesson-art');if(art){const img=art.cloneNode();img.removeAttribute('id');img.onclick=()=>openImage(art.src);const cap=document.createElement('div');cap.textContent=$('art-caption').textContent;const enlarge=document.createElement('button');setIcon(enlarge,false,'illustration');enlarge.style.cssText+=';position:absolute;right:8px;top:8px;z-index:2';enlarge.onclick=()=>openImage(art.src);const frame=document.createElement('div');frame.style.cssText='position:relative;width:100%;flex:1;min-height:0;overflow:hidden';img.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain';frame.append(img,enlarge);artPanel.replaceChildren(frame,cap);const align=()=>{if(!img.naturalWidth)return;const w=frame.clientWidth,h=frame.clientHeight,scale=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;enlarge.style.setProperty('top',((h-ih)/2+8)+'px','important');enlarge.style.setProperty('right',((w-iw)/2+8)+'px','important')};img.addEventListener('load',align);artResizeObserver?.disconnect();artResizeObserver=new ResizeObserver(align);artResizeObserver.observe(frame);requestAnimationFrame(align);}}else{main.prepend(stage);left.remove();}}else{main.prepend(stage);left.remove();oldToggle.style.removeProperty('display');expand.style.display='none';navToggle.style.display='none';}requestAnimationFrame(draw);}

function setIcon(b,small,name){b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+(small?'M4 20L10 14 M4 14H10V20 M20 4L14 10 M14 4V10H20':'M4 20L20 4 M4 12V20H12 M12 4H20V12')+'"/></svg>';b.removeAttribute('title');b.setAttribute('aria-label',(small?'Minimize ':'Expand ')+name);for(const [k,v] of Object.entries({'width':'30px','height':'30px','min-width':'30px','max-width':'30px','min-height':'30px','max-height':'30px','box-sizing':'border-box','padding':'0','margin':'0','display':'grid','place-items':'center','flex':'0 0 30px','border-radius':'3px','line-height':'1'}))b.style.setProperty(k,v,'important');b.firstElementChild.style.cssText='display:block;width:18px;height:18px;margin:0;padding:0';}
function floating(name){const p=document.createElement('section');p.className='dec29-floating';p.style.cssText='position:fixed;z-index:10000;left:5vw;top:7vh;width:75vw;height:75vh;min-width:240px;min-height:160px;max-width:98vw;max-height:95vh;resize:both;overflow:hidden;background:#263643;border:1px solid #7893a5;box-shadow:0 8px 28px #0009;display:none;flex-direction:column';const bar=document.createElement('div');bar.style.cssText='display:flex;align-items:center;justify-content:space-between;padding:5px 9px;background:#344451;color:#dce6ee;cursor:move;touch-action:none';bar.append(document.createTextNode(name));const close=document.createElement('button');setIcon(close,true,name);bar.append(close);const body=document.createElement('div');body.style.cssText='position:relative;flex:1;min-height:0;overflow:hidden';p.append(bar,body);document.body.append(p);let drag=null;bar.onpointerdown=e=>{if(e.target.closest('button'))return;drag=[e.clientX-p.offsetLeft,e.clientY-p.offsetTop];bar.setPointerCapture(e.pointerId)};bar.onpointermove=e=>{if(!drag)return;p.style.left=Math.max(0,Math.min(innerWidth-60,e.clientX-drag[0]))+'px';p.style.top=Math.max(0,Math.min(innerHeight-40,e.clientY-drag[1]))+'px'};bar.onpointerup=bar.onpointercancel=()=>drag=null;p.onpointerdown=()=>{p.style.zIndex=String(++topLayer)};return {p,body,close};}
let topLayer=10000;const chartWin=floating('Interactive chart'),imageWin=floating('Study illustration');let chartOpen=false;
function openChart(){if(chartOpen)return;chartOpen=true;chartWin.body.append(stage);stage.style.setProperty('height','100%','important');stage.style.setProperty('width','100%','important');stage.style.setProperty('position','absolute','important');stage.style.inset='0';expand.style.display='none';chartWin.p.style.display='flex';chartWin.p.style.zIndex=String(++topLayer);requestAnimationFrame(draw)}
function closeChart(){chartOpen=false;chartWin.p.style.display='none';stage.style.removeProperty('height');stage.style.removeProperty('width');stage.style.removeProperty('position');stage.style.removeProperty('inset');layout()}
chartWin.close.onclick=closeChart;expand.onclick=openChart;
function openImage(src){const img=document.createElement('img');img.alt=$('lesson-art')?.alt || 'Study illustration';img.src=src;img.style.cssText='width:100%;height:100%;object-fit:contain';imageWin.body.replaceChildren(img);imageWin.p.style.display='flex';imageWin.p.style.zIndex=String(++topLayer)}
imageWin.close.onclick=()=>imageWin.p.style.display='none';
desktop.addEventListener('change',()=>{if(chartOpen)closeChart();else layout()});new MutationObserver(()=>{if(chartOpen){const a=$('lesson-art');if(a&&imageWin.p.style.display==='flex')openImage(a.src);return}layout();const a=$('lesson-art');if(a&&imageWin.p.style.display==='flex')openImage(a.src)}).observe(reader,{childList:true});layout();

(function () {
  const nav = document.querySelector('nav');
  const reader = document.getElementById('reader');
  if (!nav || !reader) return;
  const root = new URL('./', location.href);
  const bar = document.createElement('header');
  bar.id = 'v2-study-header';
  const name = document.createElement('h1');
  name.textContent = document.title.split(' · ')[0];
  const icon = d => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
  const ret = document.createElement('button');
  ret.id = 'return-to-beginning';
  ret.type = 'button';
  ret.setAttribute('aria-label', 'Return to beginning');
  ret.title = 'Return to beginning';
  ret.innerHTML = icon('M4 11a8 8 0 1 1 2 7 M4 5v6h6');
  ret.hidden = true;
  ret.onclick = () => location.reload();
  const home = document.createElement('a');
  home.href = root.href;
  home.className = 'v2-home';
  home.setAttribute('aria-label', 'Chart gallery home');
  home.title = 'Chart gallery home';
  home.innerHTML = icon('M3 10.5 12 3l9 7.5 M5.5 9V21H10v-6h4v6h4.5V9');
  const picker = document.createElement('select');
  picker.id = 'switch-chart';
  picker.setAttribute('aria-label', 'Choose another chart');
  picker.append(new Option('Charts', ''));
  picker.addEventListener('change', () => {
    if (picker.value) location.assign(new URL(picker.value, root));
  });
  function addCharts(rows) {
    const seen = new Set();
    picker.length = 1;
    for (const [title, target] of rows) {
      const url = new URL(target, root);
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      picker.append(new Option(title, url.href));
    }
  }
  const fallback = (window.dec29Catalog || []).map(([title, href]) => [title, href]);
  addCharts(fallback);
  if (location.protocol !== 'file:') {
    fetch(new URL('index.html', root)).then(response => {
      if (!response.ok) throw new Error('Gallery unavailable');
      return response.text();
    }).then(html => {
      const catalog = new DOMParser().parseFromString(html, 'text/html');
      const current = [...catalog.querySelectorAll('.chart-grid article')].flatMap(card => {
        const a = card.querySelector('a[href]'), title = card.querySelector('h2');
        if (!a || !title) return [];
        const url = new URL(a.getAttribute('href'), root);
        if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return [];
        return [[title.textContent, url.href]];
      });
      if (current.length) addCharts(current);
    }).catch(() => {});
  } else {
    home.href = new URL('index.html', root).href;
  }
  bar.append(name, picker, ret, home);
  nav.before(bar);
  new MutationObserver(() => { ret.hidden = selected < 0; }).observe(reader, { childList: true });
  if (!document.getElementById('source')) {
    const detailButton = document.createElement('button');
    detailButton.id = 'source';
    detailButton.textContent = 'PDF detail';
    detailButton.setAttribute('aria-pressed', 'false');
    detailButton.onclick = () => {
      const active = detailButton.getAttribute('aria-pressed') !== 'true';
      detailButton.setAttribute('aria-pressed', String(active));
      detailButton.textContent = active ? 'Full scan' : 'PDF detail';
      zoom(active ? 3 : 1);
    };
    $('print').before(detailButton);
  }
  const css = document.createElement('style');
  css.textContent = `
    #v2-study-header{display:flex;flex-flow:row nowrap;align-items:center;justify-content:flex-start;gap:6px;background:#344654;color:#e1efff;flex-shrink:0;min-width:0;padding:4px 8px}
    #v2-study-header h1{flex:0 1 auto;min-width:0;margin:0;overflow-wrap:anywhere;font:700 clamp(15px,2vw,20px)/1.12 system-ui}
    #v2-study-header :is(#switch-chart,.v2-home,#return-to-beginning){box-sizing:border-box;flex:none;height:40px;min-height:40px;min-width:0;margin:0;border:1px solid #7893a5;background:#263643;color:#e1efff;font:600 13px system-ui}
    #v2-study-header #switch-chart{width:74px;padding:0 5px;border-radius:7px}
    #v2-study-header :is(.v2-home,#return-to-beginning){display:grid;place-items:center;width:40px;padding:0;text-decoration:none}
    #v2-study-header .v2-home{border-radius:7px}
    #v2-study-header #return-to-beginning{border-radius:50%}
    #v2-study-header #return-to-beginning[hidden]{display:none}
    #v2-study-header svg{width:18px;height:18px}
    #v2-study-header :focus-visible{outline:2px solid #ffd180;outline-offset:1px}
    @media print{#v2-study-header{display:none!important}}
  `;
  document.head.append(css);
})();
