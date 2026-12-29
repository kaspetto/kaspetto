/* Larkin Charts 2: Revelation retains all 55 lessons and the original chart-study cross-links. */
const $=id=>document.getElementById(id),stage=$('stage'),plate=$('plate'),scan=$('scan'),markers=$('markers');
const full=scan.src,detail=new URL($('print-scan').dataset.detailSrc,location.href).href;
let selected=-1,z=1,panX=0,panY=0,detailed=false,shown=true,column=null,savedView=null;
const svgNS='http://www.w3.org/2000/svg';
const leaders=document.createElementNS(svgNS,'svg');
leaders.setAttribute('class','pin-leaders');
leaders.setAttribute('aria-hidden','true');
markers.append(leaders);
const points=data.map((d,i)=>{
 const el=document.createElement('button');el.type='button';el.textContent=i+1;
 el.title=d[0];el.setAttribute('aria-label','Point '+(i+1)+': '+d[0]);el.addEventListener('click',()=>show(i));
 markers.append(el);return el;
});
const about=$('reader').innerHTML;
function dimensions(){return detailed?detailwh:fullwh}
function ratio(){const [a,b]=dimensions();return a/b}
function coordinate(i){
 if(i===selected&&column!==null){
  const [x,y]=revelationColumns[column][Number(detailed)];
  return detailed?[(x-16)/1404*100,(y-1)/763*100]:[x/1436*100,(y-1)/763*100];
 }
 return (detailed?detailCoords:coords)[i];
}
function draw(){
 const w=stage.clientWidth,h=stage.clientHeight;if(w<2||h<2)return;
 const r=ratio(),ww=Math.min(w,h*r)*z,hh=ww/r;
 panX=Math.max(-Math.max(0,(ww-w)/2),Math.min(Math.max(0,(ww-w)/2),panX));
 panY=Math.max(-Math.max(0,(hh-h)/2),Math.min(Math.max(0,(hh-h)/2),panY));
 const x0=(w-ww)/2+panX,y0=(h-hh)/2+panY;
 Object.assign(plate.style,{width:ww+'px',height:hh+'px',left:x0+'px',top:y0+'px'});
 $('zoom').textContent=Math.round(z*100)+'%';$('less').disabled=z<=1;$('more').disabled=z>=32;
 if(!shown)return;
 const d=Math.max(17,Math.min(25,ww/48)),pad=d/2+1,used=[],lines=[];
 markers.style.setProperty('--d',d+'px');markers.style.setProperty('--sz',Math.max(9,d*.44)+'px');
 for(const i of [...(selected<0?[]:[selected]),...points.keys()].filter((i,k,a)=>a.indexOf(i)===k)){
  const el=points[i],p=coordinate(i),ox=x0+ww*p[0]/100,oy=y0+hh*p[1]/100;
  el.hidden=z>1&&(ox<-pad||oy<-pad||ox>w+pad||oy>h+pad);
  if(el.hidden)continue;
  let x=Math.max(pad,Math.min(w-pad,ox)),y=Math.max(pad,Math.min(h-pad,oy));
  for(let k=0;k<550;k++){
   const a=k?d*Math.sqrt(.65*k):0,xx=x+a*Math.sin(k*2.4),yy=y-a*Math.cos(k*2.4);
   if(xx<pad||yy<pad||xx>w-pad||yy>h-pad)continue;
   if(used.some(([u,v])=>(xx-u)**2+(yy-v)**2<(d+2)**2))continue;
   x=xx;y=yy;break;
  }
  used.push([x,y]);el.style.left=x+'px';el.style.top=y+'px';
  if(Math.hypot(x-ox,y-oy)>d/2){
   const line=document.createElementNS(svgNS,'path');line.setAttribute('d','M '+ox+' '+oy+' L '+x+' '+y);lines.push(line);
  }
 }
 leaders.setAttribute('viewBox','0 0 '+w+' '+h);leaders.replaceChildren(...lines);
}
function focus(i){
 const b=plate.getBoundingClientRect(),p=coordinate(i);
 panX=(.5-p[0]/100)*b.width;panY=(.5-p[1]/100)*b.height;draw();
}
function show(i,opts={}){
 if(i<0||i>=data.length)return;
 if(!Number.isInteger(opts.column)&&savedView){({z,panX,panY}=savedView);savedView=null;}
 if(Number.isInteger(opts.column)&&!savedView)savedView={z,panX,panY};
 column=Number.isInteger(opts.column)?opts.column:null;
 if(column!==null)z=Math.max(5,Math.min(10,stage.clientWidth/100));
 selected=i;
 const [title,ref,,summary,question]=data[i];
 $('reader').innerHTML='<small>REVELATION · '+String(i+1).padStart(2,'0')+' OF '+data.length+'</small><h2></h2><figure class="study-art"><div class="art-frame"><img id="lesson-art" tabindex="0"></div><figcaption id="art-caption"></figcaption></figure><div class="passage-summary"><b>Summary</b><p></p></div><div class="passage-summary"><b>Study question</b><p></p></div>'+supportingScriptures[i]+'<div class="rev-supplement">'+supplements[i]+'</div>';
 $('reader').querySelector('h2').textContent=title;
 for(const f of $('reader').querySelectorAll('.symbol figure:has(svg)')){f.tabIndex=0;f.setAttribute('role','button');f.setAttribute('aria-label','Enlarge: '+(f.querySelector('svg').getAttribute('aria-label')||'Editorial symbol'));}
 const fields=$('reader').querySelectorAll('.passage-summary p');fields[0].textContent=summary;fields[1].textContent=question;
 const img=$('lesson-art');img.src=bundledArt[i];img.alt=title;
 $('art-caption').textContent=artCaptions[i+1];
 img.addEventListener('click',()=>{const a=$('enlarged-art');a.src=img.src;a.alt=img.alt;a.hidden=false;$('symbol-large').hidden=true;$('art-dialog').showModal();});
 img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}});
 $('reader').scrollTop=0;$('count').textContent='Point '+(i+1)+' / '+data.length;
 $('prev').disabled=i===0;$('next').disabled=i===data.length-1;
 points.forEach((p,j)=>p.setAttribute('aria-current',String(j===i)));
 if(z>1){draw();focus(i);}else draw();
 if(opts.verse)jumpVerse(i,opts.verse);
 if(opts.horse){const item=$('reader').querySelector('.extra');if(item){item.open=true;item.scrollIntoView({block:'nearest'});}}
 if(opts.compare){const item=$('reader').querySelector('.compare');if(item)item.scrollIntoView({block:'nearest'});}
}
function jumpVerse(i,n,stone){
 const target=$('v'+revelationChapters[i]+'-'+n);if(!target)return;
 for(const d of $('reader').querySelectorAll('.verse-target'))d.classList.remove('verse-target');
 target.closest('details')?.setAttribute('open','open');target.classList.add('verse-target');
 if(stone){const q=target.querySelector('span'),txt=q?.textContent||'',k=txt.indexOf(stone);
  if(k>=0){const m=document.createElement('mark');m.textContent=stone;q.replaceChildren(txt.slice(0,k),m,txt.slice(k+stone.length));}
 }
 target.scrollIntoView({block:'nearest'});
}
$('reader').addEventListener('click',e=>{
 const a=e.target.closest('[data-id]');
 if(a){e.preventDefault();show(+a.dataset.id,{verse:Number(a.dataset.verse)||null,column:a.dataset.column===undefined?null:Number(a.dataset.column),horse:a.dataset.horse,compare:a.hasAttribute('data-compare')});return;}
 const link=e.target.closest('.symbol a[data-line]');
 if(link&&selected>=0){e.preventDefault();jumpVerse(selected,Number(link.dataset.line),link.dataset.stone);return;}
 const figure=e.target.closest('.symbol figure');
 if(figure?.querySelector('svg')){
  const zoomed=$('symbol-large');zoomed.replaceChildren(figure.querySelector('svg').cloneNode(true));zoomed.hidden=false;
  $('enlarged-art').hidden=true;$('art-dialog').showModal();
 }
});
function zoom(v){z=Math.max(1,Math.min(32,v));if(z===1)panX=panY=0;draw();}
$('close-art').onclick=()=>$('art-dialog').close();
$('begin').onclick=()=>show(0);$('prev').onclick=()=>show(selected-1);$('next').onclick=()=>show(selected+1);
$('pins').onclick=()=>{shown=!shown;markers.hidden=!shown;$('pins').textContent=shown?'Hide points':'Show points';$('pins').setAttribute('aria-pressed',String(shown));draw();};
$('less').onclick=()=>zoom(z/1.25);$('more').onclick=()=>zoom(z*1.25);
$('source').onclick=()=>{detailed=!detailed;scan.src=detailed?detail:full;$('source').setAttribute('aria-pressed',String(detailed));$('source').textContent=detailed?'Full scan':'PDF detail';zoom(detailed?3:1);if(detailed&&selected>=0)focus(selected);};
$('print').onclick=()=>window.print();
document.addEventListener('keydown',e=>{if($('art-dialog').open||e.target.closest('button,select,input,textarea,a,summary')||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight')show(selected+1);if(e.key==='ArrowLeft')show(selected-1);if(e.key==='+'||e.key==='=')zoom(z*1.25);if(e.key==='-'||e.key==='−')zoom(z/1.25);});
const contacts=new Map();let oldDistance=0;
stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');if(contacts.size===2){let [a,b]=[...contacts.values()];oldDistance=Math.hypot(a.x-b.x,a.y-b.y);}});
stage.addEventListener('pointermove',e=>{if(!contacts.has(e.pointerId))return;let p=contacts.get(e.pointerId);contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(contacts.size===2){let [a,b]=[...contacts.values()],dist=Math.hypot(a.x-b.x,a.y-b.y);if(oldDistance)zoom(z*dist/oldDistance);oldDistance=dist;}else{panX+=e.clientX-p.x;panY+=e.clientY-p.y;draw();}});
function release(e){contacts.delete(e.pointerId);oldDistance=0;if(!contacts.size)stage.classList.remove('dragging');}
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('lostpointercapture',release);
stage.addEventListener('wheel',e=>{e.preventDefault();zoom(z*(e.deltaY<0?1.13:1/1.13));},{passive:false});
const symbolLarge=document.createElement('div');symbolLarge.id='symbol-large';symbolLarge.hidden=true;$('art-dialog').append(symbolLarge);
const chapterPicker=$('revelation-chapters');
if(chapterPicker){for(let n=1;n<=22;n++)chapterPicker.add(new Option('Revelation '+n,n));chapterPicker.onchange=()=>{if(chapterPicker.value)show(revelationChapters.indexOf(Number(chapterPicker.value)));};}
$('reader').addEventListener('keydown',e=>{const f=e.target.closest('.symbol figure[role=button]');if(f&&(e.key==='Enter'||e.key===' ')){e.preventDefault();f.click();}});
new ResizeObserver(draw).observe(stage);draw();
