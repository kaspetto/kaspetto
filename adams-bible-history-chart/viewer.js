'use strict';
const $=id=>document.getElementById(id), stage=$('stage'), canvas=$('canvas'), ctx=canvas.getContext('2d'), W=80890,H=8618, base='https://www.davidrumsey.com/luna/servlet/iiif/RUMSEY~8~1~226099~5505934';
let sw=0,sh=0,scale=0,ox=0,oy=0,dpr=1,show=true,selected=-1,frame=0,failures=0;
let cache=new Map(), pointers=new Map(), drag=null, overview=new Image();
const mini=$('mini'), fullButton=$('max'), fullMain=document.querySelector('main');
let miniDrag=null,fullMode=false,nativeFullscreen=false,previousFocus=null;
const local=Array.from({length:7},(_,i)=>({x:i*12288,w:Math.min(12288,W-i*12288),img:new Image()}));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
let done=new Set(read('adams-studied-v1',[]));
const date=e=>e.year<0?Math.abs(e.year)+' BC':e.year+' AD';
overview.onload=schedule;overview.onerror=()=>{$('status').textContent='Overview unavailable'};overview.src='chart-overview.jpg';
local.forEach((t,i)=>{t.img.onload=schedule;t.img.src='tiles/'+i+'.jpg'});
function schedule(){if(!frame)frame=requestAnimationFrame(render)}
function minScale(){return Math.min(sw/W,sh/H)}
function constrain(){let dw=W*scale,dh=H*scale;ox=dw<sw?(sw-dw)/2:Math.max(sw-dw,Math.min(0,ox));oy=dh<sh?(sh-dh)/2:Math.max(sh-dh,Math.min(0,oy))}
function fit(){scale=minScale();ox=(sw-W*scale)/2;oy=(sh-H*scale)/2;schedule()}
function startView(){scale=Math.max(minScale(),sh/H);ox=0;oy=0;constrain();schedule()}
function resize(){const wasStart=scale&&sh&&Math.abs(scale-sh/H)<(sh/H)*.001&&Math.abs(ox)<.5&&Math.abs(oy)<.5;const wasFit=scale&&Math.abs(scale-minScale())<minScale()*.02;let cx=(sw/2-ox)/scale,cy=(sh/2-oy)/scale;sw=stage.clientWidth;sh=stage.clientHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(sw*dpr);canvas.height=Math.round(sh*dpr);if(!sw||!sh)return;if(!scale||!isFinite(cx)||wasStart)startView();else if(wasFit)fit();else{scale=Math.max(minScale(),scale);ox=sw/2-cx*scale;oy=sh/2-cy*scale;constrain();schedule()}}
new ResizeObserver(resize).observe(stage);
function zoom(f,x=sw/2,y=sh/2){const next=Math.min(1.8,Math.max(minScale(),scale*f));ox=x-(x-ox)*next/scale;oy=y-(y-oy)*next/scale;scale=next;constrain();schedule()}
function tile(key,url){let record=cache.get(key);if(record)return record;record={img:new Image(),ready:false,error:false};cache.set(key,record);record.img.onload=()=>{record.ready=true;schedule()};record.img.onerror=()=>{record.error=true;failures++;schedule()};record.img.src=url;if(cache.size>180){for(const [k,v] of cache){if(v.ready||v.error){cache.delete(k);if(cache.size<=150)break}}}return record}
function render(){frame=0;if(!sw||!scale)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,sw,sh);
 if(overview.complete&&overview.naturalWidth)ctx.drawImage(overview,ox,oy,W*scale,H*scale);
 if(scale*dpr>.055)for(const t of local){if(t.img.complete&&t.img.naturalWidth&&ox+(t.x+t.w)*scale>0&&ox+t.x*scale<sw)ctx.drawImage(t.img,ox+t.x*scale,oy,t.w*scale,H*scale)}
 let requested=0,loaded=0;
 if(scale*dpr>.12){let factor=1;while(factor<8&&scale*dpr*factor<.72)factor*=2;const step=1536*factor;
 const left=Math.max(0,Math.floor((-ox/scale)/step)),right=Math.min(Math.ceil(W/step)-1,Math.floor(((sw-ox)/scale)/step));
 const top=Math.max(0,Math.floor((-oy/scale)/step)),bottom=Math.min(Math.ceil(H/step)-1,Math.floor(((sh-oy)/scale)/step));
 for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){let x=i*step,y=j*step,w=Math.min(step,W-x),h=Math.min(step,H-y),key=[factor,i,j].join('/');let r=tile(key,base+'/'+[x,y,w,h].join(',')+'/'+Math.ceil(w/factor)+',/0/default.jpg');requested++;if(r.ready){loaded++;ctx.drawImage(r.img,ox+x*scale,oy+y*scale,w*scale+.5,h*scale+.5)}}
 }
 $('quality').textContent=requested?(loaded===requested?'High-resolution archive tiles':failures?'Some archive detail unavailable; overview retained':'Loading archival detail…'):'Archival image · 80,890 × 8,618 px';
 $('status').textContent=Math.round(scale/minScale()*100)+'% · '+(window.chartSearch?.active?window.chartSearch.status():done.size+'/'+entries.length+' studied');
 if(window.chartSearch?.active)window.chartSearch.draw(ctx);
 let left=Math.max(0,-ox/(W*scale)),right=Math.min(1,(sw-ox)/(W*scale));$('extent').style.left=(left*100)+'%';$('extent').style.width=((right-left)*100)+'%';let center=Math.round((left+right)*50);mini.setAttribute('aria-valuenow',center);mini.setAttribute('aria-valuetext',center+'% across chart');
 for(const [i,m] of markerEls.entries()){const e=entries[i],x=ox+e.x*W*scale;let y=oy+e.y*H*scale;const zoomed=scale/minScale()>2.6;const crowded=!zoomed&&i!==selected&&i%3!==0;const off=x<0||x>sw||y<0||y>sh;m.style.display=!show||window.chartSearch?.active||off||crowded?'none':'grid';m.style.left=x+'px';m.style.top=(y-(zoomed?(i%3)*22:0))+'px';m.classList.toggle('sel',i===selected);}
}
const markerEls=entries.map((e,i)=>{const b=document.createElement('button');b.className='marker';b.textContent=e.id;b.title=e.title;b.setAttribute('aria-label',e.title);b.addEventListener('pointerdown',ev=>ev.stopPropagation());b.addEventListener('click',ev=>{ev.stopPropagation();select(i)});$('markers').append(b);return b});
function focusAt(x,y=.31){scale=Math.min(1.1,Math.max(minScale()*4,sw/(W*.115)));ox=sw/2-x*W*scale;oy=sh*.46-y*H*scale;constrain();schedule()}
stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)},{passive:false});
function coord(e){let r=stage.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function geometry(){let a=[...pointers.values()];if(a.length>=2)return{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};return a[0]}
stage.addEventListener('pointerdown',e=>{if(e.button!==0)return;window.chartSearch?.pointerDown(e);pointers.set(e.pointerId,coord(e));stage.setPointerCapture(e.pointerId);drag=geometry()});
stage.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,coord(e));let g=geometry();if(drag&&g){if(g.d&&drag.d)zoom(g.d/drag.d,drag.x,drag.y);ox+=g.x-drag.x;oy+=g.y-drag.y;constrain();schedule()}drag=g});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{if(event==='pointerup')window.chartSearch?.pointerUp(e);pointers.delete(e.pointerId);drag=geometry()});
stage.addEventListener('dblclick',e=>{let p=coord(e);zoom(2,p.x,p.y)});
// Drag the highlighted viewport with its original grab offset. Tapping beyond it jumps there.
function miniPosition(e){let r=mini.getBoundingClientRect();return r.width?Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)):0}
function miniCenter(x){ox=sw/2-Math.max(0,Math.min(1,x))*W*scale;constrain();schedule()}
mini.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary||miniDrag||!scale)return;
 e.preventDefault();const x=miniPosition(e),left=Math.max(0,-ox/(W*scale)),right=Math.min(1,(sw-ox)/(W*scale)),center=(left+right)/2;
 let offset=0;
 if(scale<minScale()*2)focusAt(x);
 else if(x>=left&&x<=right)offset=x-center;
 else miniCenter(x);
 miniDrag={id:e.pointerId,offset};mini.setPointerCapture(e.pointerId);mini.classList.add('dragging');
});
mini.addEventListener('pointermove',e=>{if(miniDrag?.id===e.pointerId)miniCenter(miniPosition(e)-miniDrag.offset)});
for(const event of ['pointerup','pointercancel','lostpointercapture'])mini.addEventListener(event,e=>{
 if(miniDrag?.id!==e.pointerId)return;
 if(event==='pointerup')miniCenter(miniPosition(e)-miniDrag.offset);
 miniDrag=null;mini.classList.remove('dragging');
 if(mini.hasPointerCapture(e.pointerId))mini.releasePointerCapture(e.pointerId);
});
mini.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.key)||!scale)return;
 e.preventDefault();e.stopPropagation();
 let center=Math.max(0,Math.min(1,(sw/2-ox)/(W*scale)));
 let step=(e.key==='PageUp'||e.key==='PageDown')?sw/(W*scale):sw/(W*scale)*.25;
 let next=e.key==='Home'?0:e.key==='End'?1:center+(e.key==='ArrowLeft'||e.key==='PageUp'?-step:step);
 if(scale<minScale()*2)focusAt(next);else miniCenter(next);
});
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='+'||e.key==='='){zoom(1.5);e.preventDefault()}if(e.key==='-'){zoom(1/1.5);e.preventDefault()}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ox+=(e.key==='ArrowLeft'?1:-1)*sw*.17;constrain();schedule()}});
$('plus').onclick=()=>zoom(1.6);$('minus').onclick=()=>zoom(1/1.6);$('fit').onclick=fit;
$('points').onclick=()=>{if(window.chartSearch?.active){window.chartSearch.toggleMarkers();return}show=!show;$('points').textContent=show?'Hide Points':'Show Points';$('points').classList.toggle('active',show);schedule()};
function activeFullscreen(){return document.fullscreenElement||document.webkitFullscreenElement||null}
function fullscreenUI(on){
 fullMode=on;document.body.classList.toggle('chart-fullscreen',on);
 fullButton.textContent=on?'⛶ Exit Full Screen':'⛶ Full Screen';
 fullButton.setAttribute('aria-pressed',String(on));
 fullButton.setAttribute('aria-label',on?'Exit full screen':'Enter full screen');
 fullButton.title=on?'Return to normal chart view':'View chart full screen';
 requestAnimationFrame(resize);
}
async function enterFull(){
 previousFocus=document.activeElement;nativeFullscreen=false;
 // Browser fullscreen where supported. The fixed viewport mode works on phones without that API.
 fullscreenUI(true);
 const request=fullMain.requestFullscreen||fullMain.webkitRequestFullscreen;
 if(request){try{await request.call(fullMain);nativeFullscreen=activeFullscreen()===fullMain}catch{/* Fixed viewport fallback remains active. */}}
 fullButton.focus({preventScroll:true});
}
async function leaveFull(){
 const exit=document.exitFullscreen||document.webkitExitFullscreen;
 if(activeFullscreen()===fullMain&&exit){try{await exit.call(document)}catch{/* Restore normal layout regardless. */}}
 nativeFullscreen=false;fullscreenUI(false);previousFocus?.focus?.({preventScroll:true});
}
fullButton.onclick=()=>{if(fullMode)leaveFull();else enterFull()};
function onNativeFullscreen(){
 if(activeFullscreen()===fullMain){nativeFullscreen=true;fullscreenUI(true)}
 else if(nativeFullscreen){nativeFullscreen=false;fullscreenUI(false);previousFocus?.focus?.({preventScroll:true})}
}
document.addEventListener('fullscreenchange',onNativeFullscreen);
document.addEventListener('webkitfullscreenchange',onNativeFullscreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fullMode){e.preventDefault();leaveFull()}});
$('print').onclick=()=>{document.querySelectorAll('.verse').forEach(d=>d.open=true);window.print()};
function displayResults(){let q=$('query').value.trim().toLowerCase().replace(/\s+/g,' '),filter=$('filter').value;let matches=entries.filter(e=>(filter==='all'||filter===e.category)&&(!q||[e.title,e.summary,date(e),e.category,...e.verses.map(v=>v[0])].join(' ').toLowerCase().includes(q)));$('count').textContent=matches.length+' topics';$('results').replaceChildren(...matches.map(e=>{let b=document.createElement('button');b.className='result';let a=document.createElement('span');a.textContent=(done.has(e.id)?'✓ ':'')+e.title;let d=document.createElement('span');d.textContent=date(e);b.append(a,d);b.onclick=()=>select(e.id-1);return b}));if(!matches.length){let p=document.createElement('p');p.textContent='No matching topics. Try a name or period.';$('results').append(p)}}
$('query').oninput=displayResults;$('filter').onchange=displayResults;

function renderMissler(e){
 const host=$('missler-study'), video=window.misslerVideos[e.title];host.replaceChildren();
 const heading=document.createElement('h3');heading.textContent='Chuck Missler · Video study';host.append(heading);
 if(!video||!video.id){const p=document.createElement('p');p.className='missler-unavailable';p.textContent='No sufficiently relevant Chuck Missler video was verified for this historical topic.';host.append(p);return}
 const a=document.createElement('a');a.className='missler-video';a.href='https://www.youtube.com/watch?v='+video.id+(Number.isInteger(video.startSeconds)&&video.startSeconds>=0?'&t='+video.startSeconds+'s':'');a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Watch '+video.title+' on YouTube');
 const img=document.createElement('img');img.src='missler-thumbs/'+video.id+'.jpg';img.alt='Original YouTube thumbnail for '+video.title;img.width=480;img.height=360;
 const text=document.createElement('div'), title=document.createElement('strong');title.textContent=video.title;
 const meta=document.createElement('small');meta.textContent='Koinonia House'+(video.duration?' · '+video.duration:'');
 const scope=document.createElement('small');scope.className='scope';scope.textContent=video.scope==='direct'?'Topic study':'Related overview';
 const formatTime=t=>{const h=Math.floor(t/3600),m=Math.floor(t/60)%60,sec=String(t%60).padStart(2,'0');return (h?h+':'+String(m).padStart(2,'0'):m)+':'+sec};
 const timestamp=document.createElement('small');timestamp.className='missler-time';
 if(Number.isInteger(video.startSeconds)&&video.startSeconds>=0){const approx=/approximate/i.test(video.timeMethod||'');timestamp.textContent=(approx?'≈ ':'')+formatTime(video.startSeconds)+' · '+(video.chapterLabel||'Relevant section')+' · tap to jump'}
 else{timestamp.textContent=video.scope==='direct'?'Topic-specific lecture · exact segment time not verified':'Topic timestamp not verified · full lecture'}
 text.append(title,meta,scope,timestamp);a.append(img,text);host.append(a);
 if(video.additional?.length){const list=document.createElement('div');list.className='missler-chapters';for(const ch of video.additional){const link=document.createElement('a');link.className='missler-chapter';link.href='https://www.youtube.com/watch?v='+video.id+'&t='+ch.seconds+'s';link.target='_blank';link.rel='noopener noreferrer';link.textContent=formatTime(ch.seconds)+' · '+ch.label;list.append(link)}host.append(list)}
 const why=document.createElement('p');why.className='missler-topic-reason';why.textContent=video.why;host.append(why)
}

function select(i){if(window.chartSearch?.active)window.chartSearch.leave();selected=(i+entries.length)%entries.length;let e=entries[selected];$('find').classList.add('hide');$('study').classList.add('open');$('category').textContent=e.category;$('topic').textContent=e.title;$('date').textContent=date(e)+' · chronological region';$('summary').textContent=e.summary;$('question').textContent=e.question;$('progress').textContent=(selected+1)+' / '+entries.length;$('done').textContent=done.has(e.id)?'✓ Studied':'Mark studied';
 $('verses').replaceChildren(...e.verses.map(([ref,verse],idx)=>{let d=document.createElement('details');d.className='verse';d.open=idx===0;let s=document.createElement('summary');s.textContent=ref+' · KJV';let p=document.createElement('p');p.textContent=verse;d.append(s,p);return d}));renderMissler(e);focusAt(e.x,e.y)}

$('done').onclick=()=>{let id=entries[selected].id;if(done.has(id))done.delete(id);else done.add(id);save('adams-studied-v1',[...done]);$('done').textContent=done.has(id)?'✓ Studied':'Mark studied';schedule()};
$('back').onclick=()=>{$('find').classList.remove('hide');$('study').classList.remove('open');displayResults()};
$('begin').onclick=()=>select(Math.max(0,entries.findIndex(e=>!done.has(e.id))));$('prev').onclick=()=>window.chartSearch?.active?window.chartSearch.previous():select(selected<0?0:selected-1);$('next').onclick=()=>window.chartSearch?.active?window.chartSearch.next():select(selected+1);
const eras=[['Creation',-4004],['Flood & Babel',-2348],['Patriarchs',-1921],['Exodus',-1491],['Kings',-1055],['Exile',-586],['Persia & Greece',-539],['Christ',-4],['Early Church',33],['Middle Ages',800],['Reformation',1517],['Modern era',1776]];
for(const [label,year]of eras){let b=document.createElement('button');b.textContent=label;b.onclick=()=>select(entries.reduce((best,e,i)=>Math.abs(e.year-year)<Math.abs(entries[best].year-year)?i:best,0));$('eras').append(b)}
displayResults();resize();
