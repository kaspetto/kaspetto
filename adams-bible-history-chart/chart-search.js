'use strict';
(() => {
const state={active:false,hits:[],selected:-1,page:0,cache:null,loading:null,down:null,showHits:true};
const PAGE=60,$s=id=>document.getElementById(id);
const norm=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function setActive(on){
 state.active=on;$s('ocrPanel').hidden=!on;$s('find').hidden=on;$s('study').hidden=on;
 $s('ocrTab').classList.toggle('active',on);$s('studyTab').classList.toggle('active',!on);
 if(on){load().catch(()=>{});fit()}
 $s('prev').setAttribute('aria-label',on?'Previous chart text match':'Previous study point');
 $s('next').setAttribute('aria-label',on?'Next chart text match':'Next study point');
 $s('points').textContent=on?(state.showHits?'Hide Hits':'Show Hits'):(show?'Hide Points':'Show Points');
 $s('points').classList.toggle('active',on?state.showHits:show);
 schedule();drawMini();
}
async function load(){
 if(state.cache)return state.cache;if(state.loading)return state.loading;
 state.loading=fetch('chart-text-cache.json?v=2',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Cache not available');return r.json()}).then(d=>{
 if(d.schema!==1||!Array.isArray(d.lines))throw Error('Invalid cache');
 state.cache=d;$s('ocrCacheStatus').textContent=(d.regions-d.failed.length)+'/'+d.regions+' scan regions · '+d.wordDetections.toLocaleString()+' OCR word detections · server-hosted cache';
 return d;
 }).catch(e=>{$s('ocrCacheStatus').textContent='Chart text cache could not be loaded. Please retry.';state.loading=null;throw e});
 return state.loading;
}
function bbox(words){let x=Math.min(...words.map(w=>w[1])),y=Math.min(...words.map(w=>w[2])),r=Math.max(...words.map(w=>w[1]+w[3])),b=Math.max(...words.map(w=>w[2]+w[4]));return {x,y,w:r-x,h:b-y}}
function matchCache(cache,q,partial){
 const terms=norm(q).split(' ').filter(Boolean);if(!terms.length)return[];
 let found=[];
 for(const line of cache.lines){
  const tokens=[];
  line.forEach((word,i)=>norm(word[0]).split(' ').filter(Boolean).forEach(t=>tokens.push({t,i})));
  for(let k=0;k<=tokens.length-terms.length;k++){
   if(!terms.every((t,j)=>partial?tokens[k+j].t.includes(t):tokens[k+j].t===t))continue;
   const a=tokens[k].i,b=tokens[k+terms.length-1].i,words=line.slice(a,b+1),box=bbox(words);
   found.push({...box,term:words.map(w=>w[0]).join(' '),context:line.slice(Math.max(0,a-5),Math.min(line.length,b+6)).map(w=>w[0]).join(' '),confidence:Math.round(words.reduce((s,w)=>s+w[5],0)/words.length)});
  }
 }
 // Tiles overlap; consolidate repeat readings of the same printed location, retaining the best OCR confidence.
 found.sort((a,b)=>b.confidence-a.confidence);
 const cells=new Map(),clean=[],step=60,termKey=norm(q);
 for(const hit of found){
   let cx=hit.x+hit.w/2,cy=hit.y+hit.h/2,ix=Math.floor(cx/step),iy=Math.floor(cy/step),duplicate=false;
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const h of cells.get((ix+i)+','+(iy+j))||[]){
     const overlapW=Math.max(0,Math.min(hit.x+hit.w,h.x+h.w)-Math.max(hit.x,h.x)),overlapH=Math.max(0,Math.min(hit.y+hit.h,h.y+h.h)-Math.max(hit.y,h.y));
     const overlap=overlapW*overlapH/Math.max(1,Math.min(hit.w*hit.h,h.w*h.h));
     if(overlap>.55||(Math.abs(cx-h.cx)<Math.max(5,Math.min(hit.w,h.w)*.3)&&Math.abs(cy-h.cy)<Math.max(5,Math.min(hit.h,h.h)*.4)))duplicate=true;
   }
   if(duplicate)continue;
   hit.cx=cx;hit.cy=cy;clean.push(hit);
   let key=ix+','+iy;let bucket=cells.get(key)||[];bucket.push(hit);cells.set(key,bucket);
 }
 return clean.sort((a,b)=>a.cx-b.cx||a.cy-b.cy);
}
async function search(){
 const q=$s('ocrQuery').value.trim();if(!q||!norm(q))return;
 $s('ocrSubmit').disabled=true;$s('ocrCacheStatus').textContent='Searching cached OCR text…';
 try{
 const cache=await load();state.hits=matchCache(cache,q,$s('ocrContains').checked);state.selected=-1;state.page=0;state.showHits=true;$s('points').textContent='Hide Hits';$s('points').classList.add('active');
 $s('ocrOutcome').hidden=false;$s('ocrCacheStatus').textContent=(cache.regions-cache.failed.length)+'/'+cache.regions+' regions searched · '+cache.wordDetections.toLocaleString()+' OCR detections';
 fit();renderResults();drawMini();schedule();
 }catch(e){$s('ocrCacheStatus').textContent='Unable to read the server cache. Try again.'}
 finally{$s('ocrSubmit').disabled=false}
}
function renderResults(){
 const n=state.hits.length,highest=Math.max(0,Math.ceil(n/PAGE)-1);state.page=Math.min(highest,Math.max(0,state.page));
 $s('ocrHitCount').textContent=state.selected<0?n.toLocaleString()+' matches':(state.selected+1).toLocaleString()+' / '+n.toLocaleString()+' matches';
 $s('ocrPrevious').disabled=!n;$s('ocrNext').disabled=!n;$s('ocrAll').disabled=!n;$s('ocrPagePrev').disabled=!state.page;$s('ocrPageNext').disabled=state.page>=highest;
 $s('ocrPage').textContent=n?'Page '+(state.page+1)+' / '+(highest+1):'';
 let panel=$s('ocrSelected');panel.hidden=state.selected<0;panel.replaceChildren();
 if(state.selected>=0){let h=state.hits[state.selected];let title=document.createElement('strong');title.textContent=h.term;let text=document.createElement('div');text.textContent=h.context;let sub=document.createElement('small');sub.textContent='OCR confidence '+h.confidence+'% · original scan location';panel.append(title,text,sub)}
 let list=$s('ocrResults');list.replaceChildren();
 if(!n){let p=document.createElement('p');p.textContent='No OCR matches. Try a shorter term or enable partial word matching.';list.append(p);return;}
 for(let i=state.page*PAGE;i<Math.min(n,(state.page+1)*PAGE);i++){
   let h=state.hits[i],b=document.createElement('button');b.type='button';b.className='ocr-result'+(i===state.selected?' current':'');
   const a=document.createElement('strong');a.textContent=(i+1)+'. '+h.term;const c=document.createElement('span');c.textContent=h.context;const d=document.createElement('small');d.textContent='Chart position '+(h.cx/state.cache.width*100).toFixed(1)+'% · OCR '+h.confidence+'%';b.append(a,c,d);b.onclick=()=>choose(i);list.append(b);
 }
}
function choose(i){
 if(!state.hits.length)return;state.selected=(i+state.hits.length)%state.hits.length;state.page=Math.floor(state.selected/PAGE);
 let h=state.hits[state.selected],x=h.cx/state.cache.width,y=h.cy/state.cache.height,wordWidth=h.w/state.cache.width*W;
 scale=Math.min(1.8,Math.max(minScale()*6,Math.min(.85,sw/Math.max(1600,wordWidth*5))));
 ox=sw/2-x*W*scale;oy=sh/2-y*H*scale;constrain();renderResults();drawMini();schedule();
 let selectedButton=$s('ocrResults').querySelector('.current');if(selectedButton)selectedButton.scrollIntoView({block:'nearest',inline:'nearest'});if(window.innerWidth<=800)document.querySelector('.toolbar').scrollIntoView({block:'start'});
}
function draw(ctx){
 if(!state.active||!state.cache||!state.hits.length||!state.showHits)return;
 for(let i=0;i<state.hits.length;i++){
  let h=state.hits[i],x=ox+h.x/state.cache.width*W*scale,y=oy+h.y/state.cache.height*H*scale,w=h.w/state.cache.width*W*scale,hh=h.h/state.cache.height*H*scale;
  if(x+w<0||x>sw||y+hh<0||y>sh)continue;
  const chosen=i===state.selected;ctx.strokeStyle=chosen?'#fff6a5':'#56ddff';ctx.fillStyle=chosen?'#ffb62e':'#0bb8cf';ctx.lineWidth=chosen?3:1.5;
  if(w>=8&&hh>=5){ctx.globalAlpha=.27;ctx.fillRect(x-2,y-2,w+4,hh+4);ctx.globalAlpha=1;ctx.strokeRect(x-2,y-2,w+4,hh+4)}
  else{ctx.beginPath();ctx.arc(x+w/2,y+hh/2,chosen?6:3.3,0,Math.PI*2);ctx.fill();ctx.stroke()}
 }
}
function drawMini(){
 const c=$s('ocrMini'),rect=c.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const d=Math.min(devicePixelRatio||1,2);c.width=Math.round(rect.width*d);c.height=Math.round(rect.height*d);let g=c.getContext('2d');g.scale(d,d);g.clearRect(0,0,rect.width,rect.height);
 if(!state.active||!state.cache||!state.showHits)return;
 state.hits.forEach((h,i)=>{g.fillStyle=i===state.selected?'#ffbe39':'#36e6ff';g.beginPath();g.arc(h.cx/state.cache.width*rect.width,h.cy/state.cache.height*rect.height,i===state.selected?3.5:1.6,0,Math.PI*2);g.fill()});
}
function pointerDown(e){if(state.active)state.down={x:e.clientX,y:e.clientY,id:e.pointerId}}
function pointerUp(e){
 if(!state.active||!state.showHits||!state.down||e.pointerId!==state.down.id)return;let start=state.down;state.down=null;
 if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5||pointers.size>1||!state.cache)return;
 let p=coord(e),best=-1,dist=16;
 state.hits.forEach((h,i)=>{let x=ox+h.cx/state.cache.width*W*scale,y=oy+h.cy/state.cache.height*H*scale,dd=Math.hypot(p.x-x,p.y-y);if(dd<dist){best=i;dist=dd}});
 if(best>=0)choose(best);
}
$s('studyTab').onclick=()=>setActive(false);$s('ocrTab').onclick=()=>setActive(true);
$s('ocrForm').addEventListener('submit',e=>{e.preventDefault();search()});
$s('ocrContains').onchange=()=>{if($s('ocrQuery').value.trim())search()};
$s('ocrPrevious').onclick=()=>choose(state.selected<0?state.hits.length-1:state.selected-1);
$s('ocrNext').onclick=()=>choose(state.selected+1);
$s('ocrAll').onclick=()=>{state.selected=-1;fit();renderResults();drawMini();schedule()};
$s('ocrPagePrev').onclick=()=>{state.page--;renderResults()};$s('ocrPageNext').onclick=()=>{state.page++;renderResults()};
new ResizeObserver(drawMini).observe($s('mini'));
window.chartSearch={get active(){return state.active},draw,pointerDown,pointerUp,leave:()=>setActive(false),previous:()=>choose(state.selected<0?state.hits.length-1:state.selected-1),next:()=>choose(state.selected+1),status:()=>state.selected<0?state.hits.length+' text hits':(state.selected+1)+'/'+state.hits.length+' text hits',toggleMarkers:()=>{state.showHits=!state.showHits;$s('points').textContent=state.showHits?'Hide Hits':'Show Hits';$s('points').classList.toggle('active',state.showHits);drawMini();schedule()}};
})();
