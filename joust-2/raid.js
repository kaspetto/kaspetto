// Summit Drill listens to successful game events. The same flight integrator,
// hit tests, enemy timing, nest and weapons run in both modes.
let raid=null, raidMode=false, menuOpen=true, menuTime=0, hudAt=0, lastPaint=-1;
const newRecordKey='mountain-spire.raid.1';
function getRecord(){
 try{return JSON.parse(localStorage.getItem(newRecordKey))||{best:0,time:0}}catch{return {best:0,time:0}}
}
const clock=t=>{const tenths=Math.floor(t*10+1e-5);return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10};
function chooseRaid(on){
 raidMode=on;
 $('raid').setAttribute('aria-pressed',on);$('free').setAttribute('aria-pressed',!on);
 $('choice').textContent=on?'Brake over the rim, throw the egg and return. Defeat the rider.':'Practice flight, combat and landings. Use Nest Test to repeat an approach.';
 const rec=getRecord();
 $('record').textContent=on&&rec.best?'Best '+rec.best+' pts   ·   Fastest '+clock(rec.time):'';
}
function beginRun(){
 $('win').hidden=true;$('nestTest').hidden=raidMode;
 $('raidBar').hidden=!raidMode;$('upgradeStatus').hidden=raidMode;
 $('deathScore').hidden=!raidMode;$('regenerate').textContent=raidMode?'Retry drill':'Regenerate';
 if(raidMode){
  // Start above the safe speed. A well-timed brake is required.
  s.z=43;s.y=114;s.v=16;
  raid={start:now,points:0,egg:false,claim:false,duel:false,done:false,guards:16,
    rings:0,count:0,streak:0,last:-99,bonus:'',until:0,finish:0};
 }else raid=null;
}
function launch(){
 enableFX();
 menuOpen=false;document.body.classList.remove('splash');
 setCamera(raidMode?1:0);reset();$('toast').style.display='none';hudAt=0;
}
function menu(){
 paused=true;menuOpen=true;keys.clear();keyPress.clear();heldAt=null;
 document.body.classList.add('splash');$('intro').hidden=false;$('intro').classList.remove('paused');
 $('rules').open=false;$('win').hidden=true;$('deathPanel').hidden=true;
 $('calibration').hidden=true;chooseRaid(raidMode);reset();$('toast').style.display='none';
}
function raidPoints(points,label,chain=false){
 if(!raid||raid.done||flightStatus!=='flying')return;
 if(chain){
  raid.streak=now-raid.last<6?Math.min(4,raid.streak+1):1;
  raid.last=now;points*=raid.streak;
  if(raid.streak>1)label+=' ×'+raid.streak;
 }
 raid.points+=points;raid.bonus=label+'  +'+points;raid.until=now+1.5;
}
function raidDuel(how){
 if(!raid||raid.done)return;
 raid.duel=true;
 const aerial=how==='Aerial strike',bomb=how==='Egg blast';
 raidPoints(aerial?900:bomb?650:350,aerial?'Aerial strike':bomb?'Egg ambush':'Rider down',true);
}
function raidThrow(egg){
 if(!raid||raid.done||!egg.home||raid.egg)return;
 raid.egg=true;raidPoints(200,'Summit egg launched');
}
function objective(){
 if(!raid.egg){
  if(carriedEgg&&carriedEgg.home){
   if(s.land)return 'Tap a wing to take off';
   return eggSelected?'Tap to throw the summit egg':'Select Egg to throw';
  }
  if(carriedEgg)return 'Throw the spare egg';
  if(nestVisit?.state==='crawl')return 'Collecting the summit egg';
  if(now-raid.start<2.6&&s.v>12)return s.z<58?'Approach the nest':'Brake now';
  return 'Land on the summit';
 }
 if(!raid.claim)return nestVisit?'Hold the nest for 5s':'Land again and stay 5s';
 if(s.land)return 'Flap to leave the nest';
 return 'Defeat the rider';
}
function put(id,content){const el=$(id);if(el.textContent!==content)el.textContent=content}
function stepRaid(){
 if(!raid||raid.done||menuOpen||paused)return;
 const left=summitHome().guards.filter(Boolean).length;
 if(left<raid.guards){for(let k=left;k<raid.guards;k++)raidPoints(100,'Guard down',true);raid.guards=left}
 if(fireUnlocked&&!raid.claim){raid.claim=true;raidPoints(400,'Nest claimed')}
 const elapsed=now-raid.start;
 if(flightStatus!=='flying'){
  put('deathScore',raid.points+' pts  ·  '+clock(elapsed)+'  ·  '+(+raid.egg+raid.claim+raid.duel)+'/3 goals');
  return;
 }
 if(raid.egg&&raid.claim&&raid.duel){
  raid.done=true;raid.finish=elapsed;paused=true;flightFX('win');
  put('winRings',raid.count+'/3 sun rings  ·  '+(16-left)+' guards down');
  const bonus=Math.max(0,1200-Math.floor(elapsed*10));
  raid.points+=bonus;
  const rec=getRecord(),isBest=raid.points>rec.best;
  rec.best=Math.max(raid.points,rec.best||0);
  rec.time=rec.time?Math.min(elapsed,rec.time):elapsed;
  try{localStorage.setItem(newRecordKey,JSON.stringify(rec))}catch{}
  put('winScore',raid.points+' pts');put('rank',isBest?'New personal best':'Summit Drill');
  put('winTime',clock(elapsed)+'  ·  +'+bonus+' time bonus');
  put('winRecord','Best '+rec.best+' pts  ·  Fastest '+clock(rec.time));$('win').hidden=false;
  return;
 }
 put('goal',objective());put('raidPoints',raid.points+' pts');put('clock',clock(elapsed));
 for(const key of ['egg','claim','duel'])$('seal-'+key).classList.toggle('won',raid[key]);
 put('bonus',now<raid.until?raid.bonus:'');
}
// Screen-space bearings only. They never redirect aim or influence flight.
function wayfinder(){
 if(paused||flightStatus!=='flying'||s.land)return;
 if(raid?(raid.done||raid.claim||(!raid.egg&&carriedEgg)):(!flightData||viewMode===0))return;
 const d=Math.hypot(s.x,s.z-70);
 if(d<10)return;
 const p=camera([0,96,70]),a=wrap(Math.atan2(-s.x,70-s.z)/rad-s.head)*rad;
 const pt=p[2]>1?project(p):[w*(a<0?0:1),h*.46];
 const x=clamp(pt[0],w*.19,w*.81),y=clamp(pt[1]-20,Math.min(118,h*.37),h*.80);
 const angle=p[2]<=1?a:Math.atan2(pt[0]-x,y-pt[1]);
 ctx.save();ctx.translate(x,y);ctx.fillStyle='#0b2230cc';ctx.beginPath();ctx.roundRect(-30,-11,60,22,8);ctx.fill();
 ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffedbf';ctx.fillText(Math.round(d)+' m',0,4);
 ctx.rotate(angle);ctx.fillStyle='#ffdb75';ctx.strokeStyle='#674222';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(-6,-13);ctx.lineTo(6,-13);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
}
function initRaid(){
 $('detail').onclick=()=>{
  override=(override+1)%4;
  quality=override===0?2:override-1;
  $('detail').textContent='Graphics: '+['Auto','Light','Medium','High'][override];
  sampleTime=quick=samples=0;resize();
 };
 $('rules').ontoggle=()=>{$('ruleSummary').setAttribute('aria-label',$('rules').open?'Close flight guide':'How to play')};

 $('sound').onclick=()=>{
  sound=!sound;$('sound').textContent=sound?'Sound on':'Sound off';
  $('sound').setAttribute('aria-pressed',String(sound));if(sound){enableFX();flightFX('wing')}
 };
 $('raid').onclick=()=>chooseRaid(true);$('free').onclick=()=>chooseRaid(false);
 $('retry').onclick=()=>{reset();paused=false};
 $('keep').onclick=()=>{raid=null;raidMode=false;$('win').hidden=true;$('raidBar').hidden=true;
  $('upgradeStatus').hidden=false;$('nestTest').hidden=false;$('deathScore').hidden=true;
  $('regenerate').textContent='Regenerate';paused=false};
 for(const el of document.querySelectorAll('.homeBtn'))el.onclick=menu;
 $('resume').onclick=()=>{paused=false;$('intro').hidden=true};
 $('help').onclick=()=>{
  if(flightStatus!=='flying'||!$('win').hidden)return;
  paused=true;keys.clear();keyPress.clear();fingers.L=fingers.R=null;heldAt=null;touchStick=null;
  $('intro').classList.add('paused');$('intro').hidden=false;$('rules').open=false;
  for(const button of [$('left'),$('right')])button.classList.remove('pressed','stroke-boost','stroke-brake');
 };
 $('startTouch').onclick=()=>{enableAttempt++;sensorEnabled=false;calStep=-1;launch();$('intro').hidden=true;paused=false};
 $('startTilt').onclick=()=>{launch();enableTilt()};
 addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if($('rules').open){$('rules').open=false;return}
  if(menuOpen||!$('calibration').hidden||!$('win').hidden)return;
  if(paused)$('resume').click();else $('help').click();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&flightStatus==='flying')$('help').click()});
 chooseRaid(false);
}

// Optional route. Segment/plane crossing avoids missing a fast pass. Both
// directions count and the hoops have no collision response.
const goldRoute=[
 {x:0,y:99,z:111,nx:0,nz:1},
 {x:43,y:86,z:78,nx:.7071,nz:-.7071},
 {x:-36,y:106,z:55,nx:.866,nz:.5}
];
function raidCrossing(x,y,z){
 if(!raid||raid.done||!raid.egg||s.land||flightStatus!=='flying')return;
 for(let i=0;i<goldRoute.length;i++){
  if(raid.rings&(1<<i))continue;
  const r=goldRoute[i],a=(x-r.x)*r.nx+(z-r.z)*r.nz,b=(s.x-r.x)*r.nx+(s.z-r.z)*r.nz;
  if(a*b>0||a===b)continue;
  const u=a/(a-b);
  if(Math.hypot(x+(s.x-x)*u-r.x,y+(s.y-y)*u-r.y,z+(s.z-z)*u-r.z)>7)continue;
  raid.rings|=1<<i;raid.count++;
  raidPoints(raid.count===3?900:300,'Sun ring '+raid.count+'/3');
  impacts.push({point:[r.x,r.y,r.z],time:now});
  flightFX('ring');
 }
}
function routeFaces(){
 if(!raid||!raid.egg||raid.done)return;
 for(let i=0;i<goldRoute.length;i++){
  if(raid.rings&(1<<i))continue;
  const r=goldRoute[i],p=camera([r.x,r.y,r.z]);
  if(p[2]<-8||p[2]>190||Math.abs(p[0])>Math.max(0,p[2])*1.8+10)continue;
  const n=quality?32:20;
  const point=(j,radius=7)=>[r.x+Math.cos(j*Math.PI*2/n)*radius*r.nz,r.y+Math.sin(j*Math.PI*2/n)*radius,r.z-Math.cos(j*Math.PI*2/n)*radius*r.nx];
  for(let j=0;j<n;j++){
   const end=j+.98;
   skinFace([point(j),point(end),point(end,7.48),point(j,7.48)],j%4===0?'#fff4b6':'#ffb034');
   if(j%(n/4)===0){
    const a=point(j,7.3),b=point(j+.31,7.38),c=point(j,8.22),d=point(j-.31,7.38);
    skinFace([a,b,c,d],'#fff8c6');
   }
  }
 }
}
function riderBearing(){
 if(paused||flightStatus!=='flying'||(raid?(raid.done||raid.duel||!raid.claim):!flightData))return;
 const e=enemies.find(e=>e.state==='patrol');
 if(!e)return;
 const p=camera([e.x,e.y+3,e.z]),q=p[2]>1?project(p):null;
 if(q&&q[0]>.13*w&&q[0]<.87*w&&q[1]>65&&q[1]<h-12)return;
 const side=wrap(Math.atan2(e.x-s.x,e.z-s.z)/rad-s.head)<0?-1:1;
 const a=q?Math.atan2(q[0]-w/2,h*.48-q[1]):side*Math.PI/2;
 const reach=Math.min(.325*w/Math.max(.01,Math.abs(Math.sin(a))),.285*h/Math.max(.01,Math.abs(Math.cos(a))));
 ctx.save();ctx.translate(w/2+Math.sin(a)*reach,h*.5-Math.cos(a)*reach);
 ctx.fillStyle='#711b1adc';ctx.beginPath();ctx.roundRect(-29,-10,58,20,6);ctx.fill();
 ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2dc';ctx.fillText('RIDER',0,4);
 ctx.rotate(a);ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(-6,-12);ctx.lineTo(6,-12);ctx.closePath();ctx.fillStyle='#ee4830';ctx.fill();ctx.strokeStyle='#fff0ce';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
}

// Short procedural foley. Reuse one noise buffer; no audio downloads or
// background loops. Permission is requested only by the Play button gesture.
let foley=null,noiseBuffer=null,sound=true;
function enableFX(){
 if(!sound||typeof AudioContext==='undefined')return;
 try{
  if(!foley){
   foley=new AudioContext();
   noiseBuffer=foley.createBuffer(1,Math.ceil(foley.sampleRate*.65),foley.sampleRate);
   const data=noiseBuffer.getChannelData(0);
   let seed=131;
   for(let i=0;i<data.length;i++){seed=Math.imul(seed,48271)>>>0;data[i]=seed/2147483648-1}
  }
  if(foley.state==='suspended')foley.resume().catch(()=>{});
 }catch{foley=null}
}
const fxLast=new Map();
function flightFX(name){
 if(!foley||!sound||foley.state!=='running')return;
 const at=foley.currentTime;
 if(at-(fxLast.get(name)??-1)<.08)return;
 fxLast.set(name,at);
 const shape={
  wing:[.37,1280,220,.28,.09],shot:[.36,3800,85,.9,.003],flame:[.26,680,240,.32,.025],explosion:[.58,1600,65,.9,.008],
  splash:[.45,1150,90,.6,.014],ring:[.32,980,3200,.23,.06],land:[.23,810,135,.5,.014],
  win:[.61,330,3400,.26,.19],bow:[.11,3500,870,.24,.012]
 }[name];
 if(!shape)return;
 const [duration,high,low,volume,rise]=shape;
 const src=foley.createBufferSource(),filter=foley.createBiquadFilter(),env=foley.createGain();
 src.buffer=noiseBuffer;filter.type='bandpass';filter.Q.value=name==='ring'?5:.85;
 filter.frequency.setValueAtTime(high,at);filter.frequency.exponentialRampToValueAtTime(low,at+duration);
 env.gain.setValueAtTime(.0001,at);env.gain.linearRampToValueAtTime(volume,at+rise);
 env.gain.exponentialRampToValueAtTime(.0001,at+duration);
 src.connect(filter);filter.connect(env);env.connect(foley.destination);src.start(at);src.stop(at+duration);
 if(name==='shot'||name==='explosion'){
  const bass=foley.createOscillator(),gain=foley.createGain();
  bass.type='sine';bass.frequency.setValueAtTime(name==='shot'?145:100,at);
  bass.frequency.exponentialRampToValueAtTime(38,at+.24);
  gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(.42,at+.006);
  gain.gain.exponentialRampToValueAtTime(.001,at+.28);
  bass.connect(gain);gain.connect(foley.destination);bass.start(at);bass.stop(at+.29);
 }
}
