// A single, physically tiered mountain, with a summit nest and independent patrols.
const SPIRE={x:0,z:70,top:92,r:8.5};
const SPIRE_TIERS=[
 {bottom:0,top:23,r:44,name:'Lower mountain'},
 {bottom:23,top:46,r:33,name:'Lower guard ledge'},
 {bottom:46,top:67,r:23,name:'Middle guard ledge'},
 {bottom:67,top:85,r:13.5,name:'Upper guard ledge'},
 {bottom:85,top:92,r:9,name:'Summit'}
];
let nestVisit=null,fireUnlocked=false,fireBursts=[],flamePointer=null,flames=[],burnMarks=[],nextFlame=0;
const NEST_MAX_SPEED=18,NEST_MAX_DESCENT=20;
function mountainObstacles(){return {list:SPIRE_TIERS.map(t=>({...t,kind:'round',x:SPIRE.x,z:SPIRE.z})),nests:[{x:SPIRE.x,z:SPIRE.z,bottom:SPIRE.top,top:SPIRE.top+2.65,floor:SPIRE.top+.77,r:SPIRE.r}],gates:[]};}
function summitHome(){return enemyHomes.get('summit');}
function spireGuards(home){
 const arr=[];for(let tier=0;tier<4;tier++){
  const t=SPIRE_TIERS[tier],r=(t.r+SPIRE_TIERS[tier+1].r)*.5;
  for(let k=0;k<4;k++){const a=k*Math.PI/2+tier*.72;arr.push({x:SPIRE.x+Math.cos(a)*r,y:t.top+1.8,z:SPIRE.z+Math.sin(a)*r,i:arr.length,tier,floor:t.top});}
 }return arr;
}
function spireGuardFaces(home){
 for(const g of spireGuards(home)){
  if(!home.guards[g.i])continue;
  const {x,z,floor:y}=g;
  const low=skinRing(x,y,z,.66,6),robe=skinRing(x,y+.67,z,.87,6);
  ringSides(low,robe,['#332736','#192738']);
  const waist=skinRing(x,y+1.72,z,.58,6),chest=skinRing(x,y+2.7,z,.84,6);
  ringSides(robe,waist,['#862226','#b32d24','#571e28']);
  ringSides(waist,chest,['#f05a31','#9f3233','#d53c20']);
  ringSides(waist,skinRing(x,y+1.88,z,.66,6),['#df9a3c','#ffdc7a']);
  const neck=skinRing(x,y+2.75,z,.48,6),helm=skinRing(x,y+3.15,z,.54,6);
  skinFace(chest,'#bd8d42');ringSides(neck,helm,['#17202a']);
  ringSides(helm,skinRing(x,y+3.6,z,.23,6),['#838a91','#ffc362','#ffe7a0']);
  skinFace([[x-.12,y+3.55,z],[x+.46,y+4.16,z],[x-.38,y+4.39,z]],'#df2521');
  const dx=(x)/Math.hypot(x,z-70),dz=(z-70)/Math.hypot(x,z-70);
  const shield=(r,offset)=>Array.from({length:8},(_,i)=>[x+dx*offset+dz*Math.sin(i*.7854)*r,y+1.98+Math.cos(i*.7854)*r,z+dz*offset-dx*Math.sin(i*.7854)*r]);
  skinFace(shield(.81,.8),'#ffa747');skinFace(shield(.63,.84),'#6c1921');skinFace(shield(.28,.89),'#ffdd87');

 }
}
function createSpirePatrol(){
 if(enemyHomes.has('summit'))return;
 const home={key:'summit',index:0,x:SPIRE.x,z:SPIRE.z,top:SPIRE.top,nestY:SPIRE.top,dx:88,dz:88,guards:Array(16).fill(true),nextGuardShot:now+6,hatchAt:0};home.egg=nestEgg(home);enemyHomes.set(home.key,home);
 enemies.push(spireEnemy(home,0,now));
}
function spireEnemy(home,i,time){
 const p=i*2*Math.PI/3+time*.15;
 return {...makeEnemy(home,i),state:'patrol',phase:p,phaseOffset:p-time*(.23+i*.018),x:home.x+Math.cos(p)*(24+i*9),z:home.z+Math.sin(p)*(24+i*9),y:home.nestY+12+i*6,v:15,nextShot:time+4+i*2};
}
function stepSpireEnemies(dt){
 if(!summitHome())createSpirePatrol();
 const home=summitHome();
 for(const e of enemies){
  if(e.state==='down'||e.state==='waiting'){
   if(e.state==='down'){e.vy-=24*dt;e.y+=e.vy*dt;e.roll=wrap(e.roll+dt*130);e.x+=Math.sin(e.head*rad)*e.v*dt;e.z+=Math.cos(e.head*rad)*e.v*dt;if(e.y<=1){e.y=1;e.state='waiting';}}
   if(now>=e.reappear){Object.assign(e,spireEnemy(home,e.slot,now));}
   continue;
  }
  const p=now*(.23+e.slot*.018)+e.phaseOffset,r=24+e.slot*9;
  e.x=home.x+Math.cos(p)*r;e.z=home.z+Math.sin(p)*r;e.y=home.nestY+12+e.slot*6+Math.sin(p*2)*3;e.head=Math.atan2(-Math.sin(p),Math.cos(p))/rad;e.roll=-18;e.pitch=Math.sin(p*2)*5;e.v=r*(.23+e.slot*.018);e.vy=Math.cos(p*2)*1.5;
  if(now-e.animation.L>.8){e.animation.L=e.animation.R=now;}e.tuck=false;
  if(flightStatus==='flying'&&!s.land&&s.y>e.y&&s.y-e.y<4.4&&Math.hypot(s.x-e.x,s.z-e.z)<5.7){defeatEnemy(e,'Aerial strike');continue;}
  if(now>=e.nextShot&&flightStatus==='flying'){fireEnemy(e);e.nextShot=now+4+Math.random()*4;}
 }
 if(now>=home.nextGuardShot&&flightStatus==='flying'){
  const available=spireGuards(home).filter(g=>home.guards[g.i]&&Math.hypot(s.x-g.x,s.y-g.y,s.z-g.z)<85);
  if(available.length){const g=available[Math.floor(Math.random()*available.length)];fireEnemy({...g,head:0,v:0,vy:0});}
  home.nextGuardShot=now+2.8+Math.random()*2.8;
 }
 for(const a of enemyArrows){a.age+=dt;const old=a.p.slice();a.v[1]-=ARROW_G*dt;a.p=a.p.map((v,i)=>v+a.v[i]*dt);a.trail.push(a.p.slice());if(a.trail.length>12)a.trail.shift();
  if(flightStatus==='flying'&&segmentHit(old,a.p,{x:s.x,y:s.y,z:s.z,r:1.5})){a.age=99;playerDamage('enemy arrow');}
  if(rockContact(a.p))a.age=99;
 }
 enemyArrows=enemyArrows.filter(a=>a.age<5&&a.p[1]>0);
 stepDrops(dt);
}
function rockContact(p){return SPIRE_TIERS.some(t=>p[1]>t.bottom&&p[1]<t.top&&Math.hypot(p[0]-SPIRE.x,p[2]-SPIRE.z)<t.r);}
const LAY_SECONDS=5;
function trySummitEntry(prev,n){
 const d=Math.hypot(s.x-n.x,s.z-n.z);
 // Touch the open nest from above at a safe speed. A landing gesture is optional.
 const oldFeet=prev.y-tuning.feet,feet=s.y-tuning.feet;
 const oldD=Math.hypot(prev.x-n.x,prev.z-n.z),reach=n.r+tuning.bodyRadius+.65;
 // Either descend across the top, or glide laterally into its upper lip.
 const top=oldFeet>=n.top-.35&&feet<=n.top+.12;
 const lip=oldD>=n.r-tuning.bodyRadius&&d<=reach&&feet>=n.top-1.05&&feet<=n.top+.3;
 if(s.v>NEST_MAX_SPEED||s.vy<-NEST_MAX_DESCENT||s.vy>2||d>reach||!(top||lip))return false;
 for(const f of Object.values(fingers))if(f)f.used=f.landed=true;
 s.turn=0;s.land=true;landNest(n);s.v=s.vy=0;s.pitch=s.roll=0;s.landingPose=s.brake=s.tuck=s.dive=false;
 nestVisit={state:'crawl',start:now,x:s.x,z:s.z,y:s.y,remaining:LAY_SECONDS,empty:!summitHome().egg};
 flightFX('land');toast('Nest reached · crawling inside');return true;
}
function resetSpire(){nestVisit=null;fireUnlocked=false;fireBursts=[];flames=[];burnMarks=[];flamePointer=null;nextFlame=0;impacts=[];$('gun').textContent='GUN';$('flame').hidden=true;selectWeapon('bow');$('nestProgress').hidden=true;}
function stepNest(dt){
 if(!nestVisit||!s.land||!s.landedNest)return false;
 const n=s.landedNest,home=summitHome(),v=nestVisit;
 s.v=s.vy=0;s.pitch=s.roll=0;
 if(v.state==='crawl'){
  let f=clamp((now-v.start)/1.3,0,1),a=f*f*(3-2*f);
  s.x=v.x+(n.x-v.x)*a;s.z=v.z+(n.z-v.z)*a;s.y=v.y+(n.floor+1.15-v.y)*a;
  if(f>=1){
   if(home.egg&&!carriedEgg){pickEgg(home.egg);v.state='collected';toast('Egg collected · take off and throw it');}
   else if(home.egg){v.state='collected';toast('Already carrying an egg · take off and use it');}
   else {v.state='laying';v.layStart=now;}
  }
 }
 if(v.state==='laying'){
  v.remaining=Math.max(0,LAY_SECONDS-(now-v.layStart));
  if(v.remaining<=.00001){
   v.state='complete';home.egg=nestEgg(home);home.egg.explosive=true;
   if(!fireUnlocked){
    fireUnlocked=true;$('flame').hidden=false;selectWeapon('flame');
    toast('Second egg laid · flamethrower + explosive eggs unlocked');
   }else toast('Egg laid');
  }
 }
 return true;
}
function leaveSpireNest(){
 if(nestVisit?.state==='laying')toast('Left the nest · timer reset');
 nestVisit=null;$('nestProgress').hidden=true;
}
function updateSpireHud(){
 const p=$('nestProgress');p.hidden=!nestVisit||flightStatus!=='flying';
 if(!p.hidden){
  const v=nestVisit,waiting=v.state==='laying'||(v.state==='crawl'&&v.empty);
  const elapsed=Math.min(LAY_SECONDS,now-(v.layStart??v.start));
  $('nestText').textContent=v.state==='laying'?'LAYING EGG · '+Math.ceil(LAY_SECONDS-elapsed)+' s':v.state==='crawl'?'ENTERING NEST':v.state==='collected'?'EGG READY · TAP FLAP TO LEAVE':'EGG LAID · TAP FLAP TO LEAVE';
  $('nestBar').style.width=v.state==='laying'?elapsed/LAY_SECONDS*100+'%':v.state==='crawl'?Math.min(100,elapsed/1.3*100)+'%':'100%';
 }
 $('upgradeStatus').textContent=(fireUnlocked?'FLAME + EXPLOSIVE EGGS':'SUMMIT NEST')+' · '+enemies.filter(e=>e.state==='patrol').length+' AIRBORNE';
}
function fireImpact(p){
 fireBursts.push({p:p.slice(),at:now});let count=0;
 for(const e of enemies)if(Math.hypot(e.x-p[0],e.y-p[1],e.z-p[2])<10&&defeatEnemy(e,'Fire blast'))count++;
 const home=summitHome();if(home)for(const g of spireGuards(home)){if(home.guards[g.i]&&Math.hypot(g.x-p[0],g.y-p[1],g.z-p[2])<10){home.guards[g.i]=false;count++;}}
 toast(count?'Fire blast · '+count+' defeated':'Fire impact');
}
function drawFireBursts(){
 fireBursts=fireBursts.filter(f=>now-f.at<.65);
 for(const f of fireBursts){const q=camera(f.p);if(q[2]<1)continue;const [x,y]=project(q),a=(now-f.at)/.65,r=Math.min(180,Math.max(5,(3+12*a)*Math.min(w,h)*.97/q[2]));ctx.save();ctx.globalAlpha=1-a;const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'#fff8a2');grad.addColorStop(.4,'#ff9f15');grad.addColorStop(1,'#ed391100');ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore();}
}
function nestTrialApproach(){
 // A repeatable approach for testing the automatic nest entry.
 if(flightStatus!=='flying')return;
 if(s.landedNest)leaveSurface();s.x=SPIRE.x;s.z=SPIRE.z-5;s.y=SPIRE.top+12;s.head=0;s.v=4;s.vy=-3;s.land=false;s.onPad=false;s.landingPose=s.brake=true;s.tuck=s.dive=false;toast('Slow summit approach');
}

// Short, manually aimed flame stream. World-space particles are depth-tested,
// so flames cannot paint over the mountain. All lists have strict mobile caps.
function launchFlame(dir,x,y){
 if(now<nextFlame)return false;
 nextFlame=now+.105;
 flightFX('flame');shots++;shotMark={x,y,at:now};
 const origin=[s.x,s.y+.15,s.z],right=unit([dir[2],0,-dir[0]]);
 for(let i=0;i<5;i++){
  const spread=(i-2)*.052,offset=(Math.random()-.5)*.12;
  const d=unit(dir.map((v,j)=>v+right[j]*spread+(j===1?offset:0)));
  flames.push({p:origin.map((v,j)=>v+d[j]*3.7),v:d.map(v=>v*47),age:0,life:.68,seed:Math.random()*6.28});
 }
 if(flames.length>95)flames.splice(0,flames.length-95);
 return true;
}
function scorch(p,n){
 if(burnMarks.some(m=>now-m.at<4&&len(sub(m.p,p))<1.8))return;
 burnMarks.push({p:p.map((v,i)=>v+n[i]*.08),n,at:now,seed:Math.random()*6.28});
 if(burnMarks.length>64)burnMarks.shift();
}
function stepFlames(dt){
 if(flamePointer&&weapon==='flame'&&!eggSelected&&canArchery()&&now>=nextFlame){
  launchFlame(screenRay(flamePointer.x,flamePointer.y),flamePointer.x,flamePointer.y);
 }
 for(const f of flames){
  f.age+=dt;
  if(f.age>=f.life)continue;
  const old=f.p.slice();
  f.v[1]+=3*dt;f.p=f.p.map((v,i)=>v+f.v[i]*dt);
  const r=.65+f.age*3.8;
  // Occlusion uses the same active arena volumes as thrown eggs.
  const contact=bombContact(old,f.p);
  if(contact){
   f.p=contact.p;scorch(f.p,contact.n);f.age=f.life;
   const burn=(p)=>len(sub([p.x,p.y,p.z],f.p))<r+2;
   for(const e of enemies)if(burn(e)&&defeatEnemy(e,'Flamethrower'))hits++;
   const home=summitHome();
   for(const g of spireGuards(home))if(home.guards[g.i]&&burn(g)){
    home.guards[g.i]=false;hits++;scorch([g.x,g.floor,g.z],[0,1,0]);toast('Guard burned');
   }
   continue;
  }
  for(const e of enemies)if(e.state==='patrol'&&segmentHit(old,f.p,{x:e.x,y:e.y,z:e.z,r:r+3})){
   if(defeatEnemy(e,'Flamethrower'))hits++;
  }
  const home=summitHome();
  for(const g of spireGuards(home))if(home.guards[g.i]&&segmentHit(old,f.p,{...g,r:r+1.4})){
   home.guards[g.i]=false;hits++;scorch([g.x,g.floor,g.z],[0,1,0]);toast('Guard burned');
  }
 }
 flames=flames.filter(f=>f.age<f.life);
}
function queueFlameFaces(){
 const {c,n}=cameraCache;
 for(const f of flames){
  const [x,y,z]=f.p,k=f.age/f.life,r=.4+k*2.25;
  const p=(a,b)=>[x+c*a*r,y+b*r,z-n*a*r];
  skinFace([p(-.8,-.4),p(0,-.8),p(.85,-.2),p(.3,1.05),p(-.35,.73)],k<.32?'#fff4a5':k<.75?'#ff8927':'#d64d21');
  skinFace([p(-.35,-.22),p(.35,-.19),p(.08,.63)],k<.6?'#fff6ce':'#ffb33d');
 }
 for(const m of burnMarks){
  const [x,y,z]=m.p,age=now-m.at;
  if(Math.hypot(x-s.x,z-s.z)>180)continue;
  const u=Math.abs(m.n[1])>.5?[1,0,0]:[-m.n[2],0,m.n[0]],v=Math.abs(m.n[1])>.5?[0,0,1]:[0,1,0];
  const r=1.5;
  skinFace(Array.from({length:8},(_,i)=>m.p.map((p,j)=>p+(u[j]*Math.cos(i*Math.PI/4)+v[j]*Math.sin(i*Math.PI/4))*r*(.8+.13*Math.sin(i*4+m.seed)))),'#292526');
  if(age<4.5){
   const fade=1-age/4.5;
   for(let j=0;j<3;j++){
    const a=j*2.1+m.seed,x1=x+Math.cos(a)*.85,z1=z+Math.sin(a)*.85,h1=(.8+1.4*Math.abs(Math.sin(now*8+a)))*fade;
    skinFace([[x1-c*.38,y,z1+n*.38],[x1+c*.38,y,z1-n*.38],[x1+c*.11,y+h1,z1-n*.11]],j===1?'#ffda61':'#ff7228');
   }
  }
 }
}
