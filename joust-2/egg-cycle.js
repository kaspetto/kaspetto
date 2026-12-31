// Landing, ground locomotion, egg bombs and nest progression.
const EGG_BLAST_RADIUS=10;
let carriedEgg=null,bombs=[],splats=[],bursts=[],upgradeRoute=null,upgradeLevel=0,shield=0,armor=0,eggSelected=false;
function resetEggCycle(){
 carriedEgg=null;bombs=[];splats=[];bursts=[];upgradeRoute=null;upgradeLevel=shield=armor=0;eggSelected=false;
}
function beginLanding(){
 if(s.land||flightStatus!=='flying')return;
 if(!s.landingPose)toast('Landing mode');
 s.landingPose=true;s.brake=true;s.tuck=s.dive=false;
}
function heldLanding(){
 return keys.has('shift')||['L','R'].every(k=>{
  const f=fingers[k];return f&&f.stroke==='brake'&&f.position<=.25&&f.topAt!=null&&now-f.topAt>=.30;
 });
}
function groundStep(dt){
 if(stepNest(dt))return;
 const previous={x:s.x,z:s.z};
 s.vy=0;s.tuck=s.dive=s.brake=false;s.roll*=Math.exp(-dt*7);s.pitch*=Math.exp(-dt*8);
 const turn=clamp(desired.roll/35+desired.yaw/60,-1,1);
 s.head=wrap(s.head+turn*92*dt);
 const forward=clamp(desired.pitch/30,0,1),back=clamp(-desired.pitch/30,0,1);
 const runSpeed=14*(1+upgradeLevel*.15);
 // Keep the exact incoming horizontal speed at touchdown; tilt forward adds
 // running acceleration and tilt back brakes gradually.
 if(back>0)s.v=Math.max(0,s.v-18*back*dt);
 else if(forward>0&&s.v<runSpeed)s.v=Math.min(runSpeed,s.v+12*forward*dt);
 s.x+=Math.sin(s.head*rad)*s.v*dt;s.z+=Math.cos(s.head*rad)*s.v*dt;
 const {list,nests}=obstaclesAt(s.x,s.z),floor=s.y-tuning.feet;
 const currentNest=s.landedNest;
 if(currentNest&&Math.hypot(s.x-currentNest.x,s.z-currentNest.z)>currentNest.r*.63-tuning.bodyRadius){
  s.x=previous.x;s.z=previous.z;s.v=0;return;
 }
 for(const o of list)if(o.top>floor+.12&&o.bottom<s.y+1&&horizontalHit(o,s.x,s.z,tuning.bodyRadius)){
  s.x=previous.x;s.z=previous.z;s.v=0;return;
 }
 if(floor>0&&!currentNest&&!list.some(o=>Math.abs(o.top-floor)<.12&&horizontalHit(o,s.x,s.z))){
  s.land=s.onPad=false;s.landingPose=s.brake=true;s.v=Math.max(0,s.v);s.vy=-1;
 }
}
function homeNestKey(n){return n.x+','+n.z;}
function landNest(n){
 s.landedNest=n||null;
 if(!n)return;
 const key=homeNestKey(n);
 if(upgradeRoute?.nest===key&&upgradeRoute.used&&upgradeRoute.hit&&upgradeRoute.left){
  upgradeLevel++;shield++;armor++;upgradeRoute=null;
  toast('UPGRADE! Shield +1 · armor +1 · flight speed +20%');
 }
 // An egg grabbed before or during touchdown qualifies this nest for the return.
 if(carriedEgg){upgradeRoute={nest:key,used:false,hit:false,left:false};}
}
function leaveSurface(){
 leaveSpireNest();
 if(s.landedNest&&upgradeRoute?.nest===homeNestKey(s.landedNest))upgradeRoute.left=true;
 s.landedNest=null;
}
function playerDamage(reason){
 if(flightStatus!=='flying')return;
 if(shield>0){shield--;toast('Shield absorbed the hit');return;}
 if(armor>0){armor--;toast('Armor absorbed the hit');return;}
 crash(reason);
}
function nestEgg(home){return {x:home.x,y:home.nestY+.77+1.65,z:home.z,vx:0,vz:0,landed:true,home};}
function pickEgg(egg){
 if(carriedEgg||flightStatus!=='flying')return false;
 carriedEgg=egg;egg.explosive=!!(egg.explosive||fireUnlocked);eggSelected=true;
 if(egg.home){egg.home.egg=null;}
 if(s.landedNest&&!upgradeRoute?.hit)upgradeRoute={nest:homeNestKey(s.landedNest),used:false,hit:false,left:false};
 toast(egg.explosive?'Explosive egg collected · wider blast':'Egg bomb collected · tap a target to throw');
 return true;
}
function toggleEgg(){if(carriedEgg){eggSelected=!eggSelected;updateEggHUD();}}
function canThrowEgg(){return !!carriedEgg&&eggSelected&&!paused&&landscape()&&flightStatus==='flying'&&!fingers.L&&!fingers.R;}
function throwEgg(x,y){
 if(!canThrowEgg())return false;
 const dir=aimDirection(x,y),heading=s.head*rad;
 const route=upgradeRoute;if(route)route.used=true;
 const speed=46,origin=[s.x,s.y-.15,s.z];
 bombs.push({p:origin.map((v,i)=>v+dir[i]*3),v:dir.map((d,i)=>d*speed+[Math.sin(heading)*Math.max(0,s.v),s.vy,Math.cos(heading)*Math.max(0,s.v)][i]),age:0,route,explosive:!!carriedEgg.explosive});
 raidThrow(carriedEgg);toast(carriedEgg.explosive?'Explosive egg launched!':'Egg bomb thrown!');carriedEgg=null;eggSelected=false;return true;
}
function addSplat(x,y,z,normal=[0,1,0],r=2.8){
 splats.push({x,y,z,normal,r,seed:Math.random()*8});
 if(splats.length>180)splats.shift();
}
function guardPositions(home){return spireGuards(home);}
function blast(b,n=[0,1,0]){
 const [x,y,z]=b.p,at=[x,y,z],radius=b.explosive?18:EGG_BLAST_RADIUS;let killed=0;
 flightFX(b.explosive?'explosion':'splash');bursts.push({x,y,z,at:now,radius,explosive:b.explosive});if(b.explosive)fireBursts.push({p:b.p.slice(),at:now});
 addSplat(x+n[0]*.04,y+n[1]*.04,z+n[2]*.04,n,3.5);
 const dist=(p)=>Math.hypot(p.x-x,p.y-y,p.z-z);
 for(const e of enemies)if(dist(e)<=radius&&defeatEnemy(e,'Egg blast')){e.yolk=true;killed++;}
 for(const home of enemyHomes.values())for(const g of guardPositions(home)){
  if(!home.guards[g.i]||dist(g)>radius)continue;
  home.guards[g.i]=false;killed++;addSplat(g.x,g.floor+.06,g.z,[0,1,0],2.2);
 }
 if(Math.hypot(s.x-x,s.y-y,s.z-z)<=radius&&flightStatus==='flying'){s.yolk=true;crash('egg blast');}
 // Every nearby physical deck, nest bottom, tower wall and ground receives a persistent splatter.
 if(y<=radius)addSplat(x,.05,z,[0,1,0],3.7);
 const {list,nests}=obstaclesAt(x,z);
 for(const o of list){
  const cx=o.kind==='round'?o.x:clamp(x,o.x,o.x+o.dx),cz=o.kind==='round'?o.z:clamp(z,o.z,o.z+o.dz);
  if(o.kind==='round'){
   let d=Math.hypot(x-cx,z-cz),ux=d?(x-cx)/d:1,uz=d?(z-cz)/d:0,wx=cx+ux*o.r,wz=cz+uz*o.r,wy=clamp(y,o.bottom,o.top);
   if(Math.hypot(x-wx,y-wy,z-wz)<=radius)addSplat(wx+ux*.07,wy,wz+uz*.07,[ux,0,uz],2.5);
  }else{
   const surfaces=[[o.x,clamp(y,o.bottom,o.top),cz,[-1,0,0]],[o.x+o.dx,clamp(y,o.bottom,o.top),cz,[1,0,0]],[cx,clamp(y,o.bottom,o.top),o.z,[0,0,-1]],[cx,clamp(y,o.bottom,o.top),o.z+o.dz,[0,0,1]]];
   for(const [xx,yy,zz,nn] of surfaces)if(Math.hypot(x-xx,y-yy,z-zz)<=radius)addSplat(xx+nn[0]*.05,yy,zz+nn[2]*.05,nn,2.5);
  }
  if(horizontalHit(o,x,z,radius)&&Math.abs(y-o.top)<radius)addSplat(o.kind==='round'?o.x:cx,o.top+.06,o.kind==='round'?o.z:cz,[0,1,0],2.8);
 }
 for(const nest of nests)if(Math.hypot(x-nest.x,y-nest.floor,z-nest.z)<radius+nest.r)addSplat(nest.x,nest.floor+.06,nest.z,[0,1,0],3);
 if(b.route&&killed>0)b.route.hit=true;
 toast(killed?'Egg explosion · '+killed+' enemies eliminated':'Egg explosion');
}
function bombContact(old,p){
 if(p[1]<=0)return {p:[p[0],.05,p[2]],n:[0,1,0]};
 for(const e of enemies)if(e.state!=='down'&&e.state!=='waiting'&&segmentHit(old,p,{x:e.x,y:e.y,z:e.z,r:3.7}))return {p,n:[0,1,0]};
 for(const home of enemyHomes.values())for(const g of guardPositions(home))if(home.guards[g.i]&&segmentHit(old,p,{...g,r:1.8}))return {p,n:[0,1,0]};
 const {list,nests}=obstaclesAt(p[0],p[2]);
 for(const nest of nests)if(Math.hypot(p[0]-nest.x,p[2]-nest.z)<nest.r&&old[1]>=nest.floor&&p[1]<=nest.floor)return {p:[p[0],nest.floor+.05,p[2]],n:[0,1,0]};
 for(const o of list)if(horizontalHit(o,p[0],p[2])&&p[1]>=o.bottom&&p[1]<=o.top){
  if(old[1]>=o.top)return {p:[p[0],o.top+.06,p[2]],n:[0,1,0]};
  if(o.kind==='round'){let a=Math.atan2(p[2]-o.z,p[0]-o.x);return {p:[o.x+Math.cos(a)*(o.r+.06),p[1],o.z+Math.sin(a)*(o.r+.06)],n:[Math.cos(a),0,Math.sin(a)]};}
  let ds=[[Math.abs(p[0]-o.x),[-1,0,0]],[Math.abs(p[0]-o.x-o.dx),[1,0,0]],[Math.abs(p[2]-o.z),[0,0,-1]],[Math.abs(p[2]-o.z-o.dz),[0,0,1]]].sort((a,b)=>a[0]-b[0]);return {p:old,n:ds[0][1]};
 }
 return null;
}
function touchesEgg(e){
 if(Math.hypot(s.x-e.x,s.y-e.y,s.z-e.z)<3.7)return true;
 if(s.land||s.tuck)return false;
 const a=s.head*rad,rx=Math.cos(a),rz=-Math.sin(a);
 return [-1,1].some(q=>Math.hypot(s.x+rx*q*3.4-e.x,s.y-e.y,s.z+rz*q*3.4-e.z)<2.5);
}
function stepEggCycle(dt){
 if(flightStatus==='flying'&&!carriedEgg){
  // Summit eggs are collected only on entry, never during incubation.
  if(!carriedEgg)for(const e of eggs)if(touchesEgg(e)&&pickEgg(e)){eggs=eggs.filter(a=>a!==e);break;}
 }
 for(const b of bombs){
  b.age+=dt;const old=b.p.slice();b.v[1]-=19*dt;b.p=b.p.map((v,i)=>v+b.v[i]*dt);
  const contact=bombContact(old,b.p);
  if(contact||b.age>8){if(contact)b.p=contact.p;blast(b,contact?.n);b.dead=true;}
 }
 bombs=bombs.filter(b=>!b.dead);bursts=bursts.filter(b=>now-b.at<.7);
}
function splatFaces(mark){
 const {x,y,z,normal:n,r,seed}=mark;
 const u=Math.abs(n[1])>.5?[1,0,0]:[-n[2],0,n[0]],v=Math.abs(n[1])>.5?[0,0,1]:[0,1,0];
 const point=(a,rr,offset=0)=>[x+u[0]*Math.cos(a)*rr+v[0]*Math.sin(a)*rr+n[0]*offset,y+u[1]*Math.cos(a)*rr+v[1]*Math.sin(a)*rr+n[1]*offset,z+u[2]*Math.cos(a)*rr+v[2]*Math.sin(a)*rr+n[2]*offset];
 const ring=(rr,offset)=>Array.from({length:16},(_,i)=>point(i*Math.PI/8,rr,offset));
 const edge=Array.from({length:24},(_,i)=>point(i*Math.PI/12,r*(.76+.18*Math.sin(i*2.6+seed)+.09*Math.cos(i*3+seed)),.035));
 skinFace(edge,'#fff3d8');skinFace(ring(r*.47,.07),'#eca717');skinFace(ring(r*.32,.09),'#ffd34b');skinFace([point(.7,r*.19,.11),point(1.2,r*.26,.11),point(1.8,r*.19,.11)],'#fff2a3');
 for(let i=0;i<5;i++){let a=i*1.61+seed,rr=r*(.8+(i%2)*.52);skinFace([point(a-.15,rr,.09),point(a+.12,rr*.9,.09),point(a+.23,rr*1.12,.45),point(a-.06,rr*1.15,.22)],'#fffaf0','#d2bfa0');}
}
function queueEggCycleFaces(){
 for(const home of enemyHomes.values())if(home.egg&&Math.hypot(home.x-s.x,home.z-s.z)<400)eggFaces(home.egg);
 for(const b of bombs)eggFaces({x:b.p[0],y:b.p[1],z:b.p[2],landed:true,explosive:b.explosive});
 if(carriedEgg&&viewMode!==0)eggFaces({x:s.x,y:s.y-2.1,z:s.z,landed:true,explosive:carriedEgg.explosive});
 for(const m of splats)if(Math.hypot(m.x-s.x,m.z-s.z)<220)splatFaces(m);
 for(const b of bursts){let a=(now-b.at)/.7,r=1+a*b.radius;for(let i=0;i<16;i++){
  const t=i*Math.PI/8,x=b.x+Math.cos(t)*r,z=b.z+Math.sin(t)*r,y=b.y+Math.sin(i*3+a*4)*r*.35+2*a;
  const size=(1-a)*1.25+.12;skinFace([[x-size,y,z],[x,y+size,z],[x+size,y,z+size],[x,y-size,z]],b.explosive?(i%3?'#ff4d1a':'#fff49c'):(i%3?'#ffd348':'#fff4d9'));
 }}
}
function drawNestTimers(){
 for(const home of enemyHomes.values()){
  if(!home.egg||!home.hatchAt)continue;const c=camera([home.x,home.nestY+5,home.z]);if(c[2]<2||c[2]>160)continue;
  const p=project(c),seconds=Math.max(0,Math.ceil(home.hatchAt-now));
  if(p[0]<10||p[0]>w-10||p[1]<10||p[1]>h-10)continue;
  ctx.save();ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.strokeStyle='#362513';ctx.lineWidth=3;ctx.strokeText('EGG · '+seconds+'s',p[0],p[1]);ctx.fillStyle='#ffeac5';ctx.fillText('EGG · '+seconds+'s',p[0],p[1]);ctx.restore();
 }
}
function updateEggHUD(){
 updateSpireHud();
 const button=$('eggWeapon');button.hidden=!carriedEgg;button.textContent=carriedEgg?.explosive?'X-EGG':'EGG';button.setAttribute('aria-pressed',String(eggSelected));

 if(flightStatus==='flying'){
  if(s.land){$('controlHint').textContent=s.landedNest?'In nest · tap flap to take off':'Running · tilt forward to run, left/right to steer · tap flap to fly';}
  else if(s.landingPose)$('controlHint').textContent='Landing · legs extended · flap to cancel';
  if(carriedEgg&&eggSelected)$('controlHint').textContent=carriedEgg.explosive?'Explosive egg ready · stay clear of blast':'Egg bomb ready · tap a target to throw';
  else if(upgradeRoute?.hit&&upgradeRoute.left)$('controlHint').textContent='Return to the same nest for your upgrade';
 }
}
