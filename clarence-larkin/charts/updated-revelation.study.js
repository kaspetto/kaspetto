
const D=[[1, 1, 9, 46, 305, "John on Patmos"], [1, 10, 20, 102, 325, "Seven golden candlesticks"], [2, 1, 7, 155, 281, "Ephesus · The tree of life"], [2, 8, 11, 178, 281, "Smyrna · A crown of life"], [2, 12, 17, 203, 281, "Pergamos · A white stone"], [2, 18, 29, 226, 281, "Thyatira · The morning star"], [3, 1, 6, 252, 281, "Sardis · White raiment"], [3, 7, 13, 274, 281, "Philadelphia · The key of David"], [3, 14, 22, 300, 281, "Laodicea · The door"], [4, 1, 11, 323, 309, "The throne in heaven"], [5, 1, 14, 348, 309, "The book with seven seals"], [6, 1, 2, 369, 364, "Seal 1 · The bow"], [6, 3, 4, 390, 364, "Seal 2 · The great sword"], [6, 5, 6, 410, 364, "Seal 3 · The balances"], [6, 7, 8, 430, 364, "Seal 4 · The pale horse"], [6, 9, 11, 450, 364, "Seal 5 · Under the altar"], [6, 12, 17, 471, 364, "Seal 6 · Sun and moon"], [7, 1, 8, 490, 324, "Four winds"], [7, 9, 17, 488, 159, "Palms and white robes"], [8, 1, 6, 505, 364, "Seal 7 · The golden censer"], [8, 7, 7, 526, 356, "Trumpet 1 · Hail and fire"], [8, 8, 9, 546, 356, "Trumpet 2 · The burning mountain"], [8, 10, 11, 566, 356, "Trumpet 3 · Wormwood"], [8, 12, 13, 586, 356, "Trumpet 4 · Diminished light"], [9, 1, 12, 606, 356, "Trumpet 5 · Smoke from the pit"], [9, 13, 21, 625, 356, "Trumpet 6 · Euphrates"], [10, 1, 11, 637.94, 346.89, "The little book"], [11, 1, 14, 658.27, 346.89, "The two witnesses"], [11, 15, 19, 659, 293, "Trumpet 7 · The kingdom"], [12, 1, 6, 709, 82, "The woman and twelve stars"], [12, 7, 17, 735, 149, "War in heaven"], [13, 1, 10, 679, 543, "The beast from the sea"], [13, 11, 18, 823, 543, "The beast from the earth"], [14, 1, 5, 825, 307, "Mount Sion · The harpers"], [14, 6, 13, 833.64, 316.37, "Three messages"], [14, 14, 20, 867, 171, "The harvest"], [15, 1, 8, 932.76, 301.11, "Seven golden vials"], [16, 1, 2, 891, 366, "Vial 1 · The earth"], [16, 3, 3, 912, 366, "Vial 2 · The sea"], [16, 4, 7, 932, 366, "Vial 3 · Rivers and fountains"], [16, 8, 9, 950, 366, "Vial 4 · The sun"], [16, 10, 11, 973, 366, "Vial 5 · Darkness"], [16, 12, 16, 992, 366, "Vial 6 · The way prepared"], [16, 17, 21, 1025, 366, "Vial 7 · The air"], [17, 1, 18, 991, 527, "Mystery Babylon · The golden cup"], [18, 1, 24, 1047.14, 316.37, "Babylon · The millstone"], [19, 1, 10, 1111, 65, "The marriage of the Lamb"], [19, 11, 21, 1075.09, 316.37, "The white horse"], [20, 1, 6, 1187, 482, "The thousand years"], [20, 7, 10, 1172, 596, "The final rebellion"], [20, 11, 15, 1276, 108, "The great white throne"], [21, 1, 8, 1362, 515, "All things new"], [21, 9, 27, 1365, 451, "New Jerusalem · Twelve gates"], [22, 1, 5, 1360, 352, "The river and the tree"], [22, 6, 21, 1398, 314, "The bright and morning star"]],refs=["1:1\u20139", "1:10\u201320", "2:1\u20137", "2:8\u201311", "2:12\u201317", "2:18\u201329", "3:1\u20136", "3:7\u201313", "3:14\u201322", "4:1\u201311", "5:1\u201314", "6:1\u20132", "6:3\u20134", "6:5\u20136", "6:7\u20138", "6:9\u201311", "6:12\u201317", "7:1\u20138", "7:9\u201317", "8:1\u20136", "8:7", "8:8\u20139", "8:10\u201311", "8:12\u201313", "9:1\u201312", "9:13\u201321", "10:1\u201311", "11:1\u201314", "11:15\u201319", "12:1\u20136", "12:7\u201317", "13:1\u201310", "13:11\u201318", "14:1\u20135", "14:6\u201313", "14:14\u201320", "15:1\u20138", "16:1\u20132", "16:3", "16:4\u20137", "16:8\u20139", "16:10\u201311", "16:12\u201316", "16:17\u201321", "17:1\u201318", "18:1\u201324", "19:1\u201310", "19:11\u201321", "20:1\u20136", "20:7\u201310", "20:11\u201315", "21:1\u20138", "21:9\u201327", "22:1\u20135", "22:6\u201321"], $=id=>document.getElementById(id),cards=[...document.querySelectorAll('article')],stage=$('stage')
const CX=718,CY=382.5;let active=-1,z=1,x=CX,y=CY,w,h,s,shown=true
const scanPins={"2": [231, 430], "3": [267, 430], "4": [305, 430], "5": [344, 430], "6": [382, 430], "7": [417, 430], "8": [455, 430], "11": [556, 556], "12": [587, 556], "13": [617, 556], "14": [647, 556], "15": [677, 556], "16": [709, 556], "19": [760, 556], "20": [791, 544], "21": [821, 544], "22": [851, 544], "23": [880, 544], "24": [910, 544], "25": [939, 544], "28": [989, 448], "37": [1337, 558], "38": [1368, 558], "39": [1397, 558], "40": [1425, 558], "41": [1459, 558], "42": [1488, 558], "43": [1537, 558], "9": [481, 478], "10": [528, 478], "18": [733, 241], "29": [1066, 134], "30": [1100, 216], "31": [1016, 836], "32": [1237, 829], "35": [1307, 271], "44": [1485, 809], "46": [1684, 103], "48": [1777, 740], "49": [1750, 898], "50": [1930, 169], "51": [2062, 779], "52": [2062, 693], "26": [962, 531], "27": [992, 531], "34": [1255, 478], "36": [1407, 476], "45": [1583, 485], "47": [1626, 485], "53": [2032, 518], "54": [2113, 488]};let detailed=false

const columnPins=[[[1031.89, 316.37], [1041.9242636746144, 319.19002579535686]], [[1047.14, 316.37], [1055.0518934081347, 319.19002579535686]], [[1059.84, 316.37], [1068.835904628331, 319.19002579535686]], [[1075.09, 316.37], [1083.2762973352033, 319.19002579535686]], [[1092.88, 316.37], [1100.9985974754559, 319.19002579535686]], [[1125.93, 316.37], [1135.1304347826087, 319.19002579535686]], [[1181.84, 316.37], [1197.4866760168302, 319.19002579535686]], [[1253.01, 316.37], [1263.124824684432, 319.19002579535686]], [[1275.88, 316.37], [1284.1290322580646, 319.19002579535686]]];let column=null,priorMap=null;
function focusPoint(j){if(column!==null){[x,y]=columnPins[column][Number(detailed)];return}
 let pin=detailed&&scanPins[j]
 if(pin){x=16+pin[0]*1404/2139;y=1+pin[1]*763/1163}
 else {x=D[j][3];y=D[j][4]}
}
function draw(){
w=stage.clientWidth;h=stage.clientHeight;s=Math.min(w/1436,h/763)*z
x=Math.max(0,Math.min(1436,x));y=Math.max(1,Math.min(764,y))
const dx=w/2-x*s,dy=h/2-y*s
function set(el,l,t,W,H){Object.assign(el.style,{width:W*s+'px',height:H*s+'px',transform:'translate('+(dx+l*s)+'px,'+(dy+t*s)+'px)'})}
set($('full'),0,1,1436,763);set($('pdf'),16,1,1404,763)
$('zoom').textContent=Math.round(z*100)+'%'
if(!shown){$('markers').replaceChildren();return}
const d=Math.min(30,Math.max(18,24*s)),m=d/2+1,pos=[]
let lines='',html=''
$('markers').style.setProperty('--d',d+'px');$('markers').style.setProperty('--sz',Math.max(10,d*.44)+'px')
D.forEach(([c,v,e,a,b,t],j)=>{
 if(detailed&&scanPins[j]){a=16+scanPins[j][0]*1404/2139;b=1+scanPins[j][1]*763/1163}
 if(column!==null&&active===j){[a,b]=columnPins[column][Number(detailed)];b-=66}const u=dx+a*s,l=dy+b*s
 if(u<0||l<0||u>w||l>h)return
 let A=u,B=l
 for(let k=0;k<600;k++){
 let r=k===0?(active===j?d:0):d*Math.sqrt(.49*k)
 A=u+r*Math.sin(k*2.4);B=l-r*Math.cos(k*2.4)
 if(A>=m&&B>=m&&A<=w-m&&B<=h-m&&!pos.some(([p,q])=>(A-p)**2+(B-q)**2<(d+2)**2))break
 }
 pos.push([A,B])
 if(Math.hypot(A-u,B-l)>m)lines+='<path d="M'+u+' '+l+'L'+A+' '+B+'"/>'
 html+='<button aria-current="'+(j===active)+'" aria-label="'+(j+1)+' · '+t+'" title="'+t+'" data-id="'+j+'" style="left:'+A+'px;top:'+B+'px">'+(j+1)+'</button>'
})
$('markers').innerHTML='<svg width="100%" height="100%" stroke="#00786a" opacity=".75">'+lines+'</svg>'+html
}
function go(j,n,col=null){if(col===null&&priorMap){[x,y,z]=priorMap;priorMap=null}if(col!==null&&!priorMap)priorMap=[x,y,z];column=col;if(col!==null)z=Math.max(5,Math.min(10,stage.clientWidth/100));
 if(j<0||j>=D.length)j=-1
 document.querySelectorAll('.passage mark').forEach(m=>{let p=m.parentElement;p.textContent=p.textContent})
 active=j;$('about').hidden=j!==-1
 cards.forEach((a,k)=>{a.classList.toggle('active',j===k);if(j===k){a.querySelectorAll('.primary-kjv').forEach(d=>d.open=true)}})
 document.querySelectorAll('.match').forEach(a=>a.classList.remove('match'))
 $('chapter').value=j<0?0:D[j][0];$('count').textContent=j<0?D.length+' points':'Point '+(j+1)+' of '+D.length
 $('prev').disabled=j<=0;$('next').disabled=j>=D.length-1
 if(z>1&&j>=0)focusPoint(j)
 draw();$('reader').scrollTop=0
 if(n){let p=$('v'+D[j][0]+'-'+n);if(!p)return;p.closest('details')?.setAttribute('open','');p.classList.add('match');p.scrollIntoView({block:'nearest'})}
}
function zoom(f,u=w/2,v=h/2,dx=0,dy=0){
 let old=z;z=Math.max(1,Math.min(32,z*f))
 x+=((u-w/2)*(1-old/z)-dx*old/z)/s;y+=((v-h/2)*(1-old/z)-dy*old/z)/s
 if(z===1){x=CX;y=CY}draw()
}
$('begin').onclick=e=>{e.preventDefault();go(0)}
$('printChart').onclick=()=>window.print()
$('prev').onclick=()=>{if(active>0)go(active-1)};$('next').onclick=()=>{if(active<D.length-1)go(active+1)}
$('more').onclick=()=>zoom(1.6);$('less').onclick=()=>zoom(1/1.6)
$('pins').onclick=()=>{shown=!shown;$('pins').textContent=shown?'Hide points':'Show points';$('pins').setAttribute('aria-pressed',shown);draw()}
$('chapter').add(new Option('All lessons',0));for(let i=1;i<=22;i++)$('chapter').add(new Option('Rev. '+i,i))
$('chapter').onchange=()=>go(D.findIndex(d=>d[0]===Number($('chapter').value)))
document.addEventListener('click',e=>{
 let link=e.target.closest('.symbol a')
 if(link){e.preventDefault();go(active,Number(link.dataset.line));let stone=link.dataset.stone;if(stone){let el=document.querySelector('.active .match span'),str=el.textContent,k=str.indexOf(stone);if(k>=0){let m=document.createElement('mark');m.textContent=stone;el.replaceChildren(str.slice(0,k),m,str.slice(k+stone.length));m.scrollIntoView({block:'center'})}}return}
 let a=e.target.closest('[data-id]');if(a){go(+a.dataset.id,+a.dataset.verse,a.dataset.column??null);if(a.hasAttribute('data-compare')){let dest=cards[active].querySelector('.compare figure');dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'})}if(a.dataset.horse){let item=cards[active].querySelector('.extra');if(item){item.open=true;item.scrollIntoView({block:'nearest'})}}}})
document.addEventListener('keydown',e=>{if($('art').open)return;if(['INPUT','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.metaKey)return
 if($('art').open)return; if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click();if(e.key==='Escape')go(-1)})
const pts=new Map()
function position(){let [a,b=a]=[...pts.values()],r=stage.getBoundingClientRect();return [(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top,Math.hypot(a[0]-b[0],a[1]-b[1])||1]}
stage.onwheel=e=>{e.preventDefault();let r=stage.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)}
stage.onpointerdown=e=>{if(e.target.closest('button'))return;stage.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY])}
stage.onpointermove=e=>{if(!pts.has(e.pointerId))return;let [a,b,d]=position();pts.set(e.pointerId,[e.clientX,e.clientY]);let [c,f,g]=position();zoom(g/d,a,b,c-a,f-b)}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>pts.delete(e.pointerId)
if($('art').showModal){
 cards.forEach((a,j)=>a.querySelectorAll('figure').forEach(f=>{f.tabIndex=0;f.setAttribute('role','button');f.setAttribute('aria-label','Enlarge illustration for '+(f.querySelector('svg')?.getAttribute('aria-label')||refs[j]));f.querySelector('figcaption').textContent=(f.querySelector('img')?'ChatGPT-generated editorial illustration':'Editorial illustration')+' · Tap to enlarge'
 f.onclick=()=>{$('caption').textContent='Editorial illustration · Revelation '+refs[j]+' · '+D[j][5];if(f.closest('.symbol'))$('caption').textContent='Editorial symbol · '+f.querySelector('svg').getAttribute('aria-label');$('large').replaceChildren(f.querySelector('img,svg').cloneNode(true));if($('large').firstElementChild?.tagName==='IMG')$('large').firstElementChild.loading='eager';$('art').showModal()}
 f.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f.click()}}}))
 $('close').onclick=()=>$('art').close()
}
document.documentElement.classList.add('js');go(-1);new ResizeObserver(draw).observe(stage)
