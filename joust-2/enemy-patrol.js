// Enemy patrol trial. Original flight model shared with the rider AI.
let enemies=[], enemyArrows=[], enemyHomes=new Map(), homeScan=0, eggs=[], fallenRiders=[];
const ENEMY_RANGE=105, ENEMY_LEASH=135, ENEMY_RESPAWN=20;
function resetEnemies(){enemies=[];enemyArrows=[];enemyHomes.clear();eggs=[];fallenRiders=[];homeScan=0;scanHomes();}
function makeEnemy(home,i=0){
 const ang=home.index===0?Math.PI*.43:home.index===1?-Math.PI*.43:i*Math.PI+home.index*1.1;
 return {home,x:home.x,y:home.nestY+2.5,z:home.z,head:ang/rad,roll:0,pitch:-18,v:0,vy:0,tuck:false,landingPose:false,animation:{L:-10,R:-10},state:'launch',yolk:false,launchAge:0,launchDelay:home.index===0?.25:home.index===1?1.15:.5+Math.random()*2,nextFlap:0,nextShot:now+3+Math.random()*2,reappear:0,phase:ang,slot:i};
}
function scanHomes(){createSpirePatrol();}
function fireEnemy(e){
 const origin=[e.x,e.y+2,e.z],target=[s.x,s.y,s.z],distance=len(sub(target,origin));
 if(distance>ENEMY_RANGE||distance<8)return;
 // Loose, visibly avoidable arrows; no predictive aim or perfect tracking.
 const aim=unit(sub(target,origin)), spread=.24;
 const dir=unit([aim[0]+(Math.random()-.5)*spread,aim[1]+(Math.random()-.5)*spread+.035,aim[2]+(Math.random()-.5)*spread]);
 const velocity=dir.map((d,i)=>d*ARROW_SPEED+[Math.sin(e.head*rad)*e.v,e.vy,Math.cos(e.head*rad)*e.v][i]);
 enemyArrows.push({p:origin.map((v,i)=>v+dir[i]*1.6),v:velocity,age:0,trail:[]});
}
function stepEnemies(dt){stepSpireEnemies(dt);}
function defeatEnemy(e,reason){
 if(e.state==='down'||e.state==='waiting')return false;
 flightFX('splash');raidDuel(reason);
 impacts.push({point:[e.x,e.y,e.z],time:now});
 e.state='down';e.reappear=now+ENEMY_RESPAWN;e.tuck=true;e.vy=Math.min(-5,e.vy);e.v*=.35;
 const vx=Math.sin(e.head*rad)*e.v,vz=Math.cos(e.head*rad)*e.v;
 eggs.push({x:e.x,y:Math.max(1.65,e.y-1.5),z:e.z,vx:vx*.25,vz:vz*.25,landed:false});
 fallenRiders.push({x:e.x,y:e.y+2,z:e.z,vx:vx+1.8,vz:vz,vy:1,spin:0,age:0});
 if(eggs.length>48)eggs.shift();
 toast(reason+' · enemy defeated · egg released!');
 return true;
}
function enemyProjectileHit(old,p){
 for(const e of enemies){
  if(e.state==='down'||e.state==='waiting')continue;
  const hd=e.head*rad,rx=Math.cos(hd),rz=-Math.sin(hd);
  const parts=[{x:e.x,y:e.y+.5,z:e.z,r:3.0},...[-1,1].map(q=>({x:e.x+rx*q*3.5,y:e.y,z:e.z+rz*q*3.5,r:e.tuck?1.3:2.25}))];
  if(parts.some(t=>segmentHit(old,p,t)))return defeatEnemy(e,'Shot');
 }
 for(const home of enemyHomes.values())for(const g of guardPositions(home))if(home.guards[g.i]&&segmentHit(old,p,{...g,r:1.5})){home.guards[g.i]=false;toast('Guard defeated');return true;}
 return false;
}
function stepDrops(dt){
 for(const egg of eggs){
  if(egg.landed)continue;
  egg.x+=egg.vx*dt;egg.z+=egg.vz*dt;egg.vx*=Math.exp(-dt*.7);egg.vz*=Math.exp(-dt*.7);
  let floor=0;
  // Eggs settle on solid platform decks or on terrain, instead of passing through.
  const obstacles=obstaclesAt(egg.x,egg.z);
  for(const ob of obstacles.list)if(egg.y-1.65>=ob.top-.01&&horizontalHit(ob,egg.x,egg.z))floor=Math.max(floor,ob.top);
  for(const n of obstacles.nests)if(Math.hypot(egg.x-n.x,egg.z-n.z)<n.r&&egg.y-1.65>=n.floor-.01)floor=Math.max(floor,n.floor);
  egg.y-=2.8*dt;
  if(egg.y<=floor+1.65){egg.y=floor+1.65;egg.landed=true;}
 }
 for(const r of fallenRiders){r.age+=dt;if(r.y>1){r.vy-=24*dt;r.y=Math.max(1,r.y+r.vy*dt);r.x+=r.vx*dt;r.z+=r.vz*dt;r.spin+=dt*3;}}
 fallenRiders=fallenRiders.filter(r=>r.age<12);
}
function eggFaces(e){
 const {x,y,z}=e,n=airlight.active?12:8,ring=(a)=>Array.from({length:n},(_,j)=>{let b=j*Math.PI*2/n;return[x+1.18*Math.sin(a)*Math.cos(b)*(1-.12*Math.cos(a)),y+1.65*Math.cos(a),z+1.18*Math.sin(a)*Math.sin(b)*(1-.12*Math.cos(a))]});
 const levels=airlight.active?9:5;
 for(let i=0;i<levels;i++){
  const a=ring(i*Math.PI/levels),b=ring((i+1)*Math.PI/levels);
  for(let j=0;j<n;j++){
   const k=(j+1)%n;
   const v=.45+.29*Math.cos((j+.5)*Math.PI*2/n)+.35*Math.cos((i+.5)*Math.PI/levels);
   const band=airlight.active&&(i===3||i===6||(i===5&&j%2===1));
   skinFace([a[j],a[k],b[k],b[j]],e.explosive?(band?shadeHex(0x7a240f,0xffde75,v):shadeHex(0x81302b,0xff6633,v)):(band?shadeHex(0x97501e,0xffdc61,v):shadeHex(0xab735c,0xfff9d6,v)));
  }
 }
 if(e.landed)return;
 const top=[x,y+6.2,z],rim=skinRing(x,y+4.4,z,2.7,16),mid=skinRing(x,y+5.8,z,1.75,16);
 for(let i=0;i<16;i++){const j=(i+1)%16,c=i%2?'#f8f3d4':'#e7aa42';skinFace([rim[i],rim[j],mid[j],mid[i]],c);skinFace([mid[i],mid[j],top],c);}
 for(let i=0;i<16;i+=4){const a=rim[i],b=[x+(a[0]-x)*.27,y+1.0,z+(a[2]-z)*.27];skinFace([a,[a[0]+.07,a[1],a[2]+.03],[b[0]+.05,b[1],b[2]+.03],b],'#4d392a');}
}
function fallenRiderFaces(r){
 const transform=v=>{const [x,y,z]=v,c=Math.cos(r.spin),sn=Math.sin(r.spin);return[r.x+x,r.y+y*c-z*sn,r.z+y*sn+z*c];};
 const b=(x,y,z,dx,dy,dz,col)=>{let a=[[x,y,z],[x+dx,y,z],[x+dx,y,z+dz],[x,y,z+dz],[x,y+dy,z],[x+dx,y+dy,z],[x+dx,y+dy,z+dz],[x,y+dy,z+dz]].map(transform);for(let i=0;i<4;i++)skinFace([a[i],a[(i+1)%4],a[(i+1)%4+4],a[i+4]],col);skinFace(a.slice(4),col);};
 b(-.5,-.45,-.25,1,1.2,.55,'#aa3026');b(-.32,.75,-.25,.64,.65,.55,'#ddd3b8');b(-.6,-1.45,-.25,.4,1,.5,'#4b3d3c');b(.2,-1.45,-.25,.4,1,.5,'#4b3d3c');b(-1.15,.1,-.2,.65,.3,.4,'#96382c');b(.5,.1,-.2,.65,.3,.4,'#96382c');
}
function guardFaces(home){spireGuardFaces(home);}
function queueEnemyFaces(){
 for(const e of enemies){if(e.state==='waiting')continue;let c=camera([e.x,e.y,e.z]);if(c[2]<-10||c[2]>380||Math.abs(c[0])>Math.max(0,c[2])*2+20)continue;worldBirdComponent(e,e.animation,e.state==='down'?'falling':'flying',true,e.state!=='down');}
 for(const egg of eggs)if(Math.hypot(egg.x-s.x,egg.z-s.z)<400)eggFaces(egg);
 for(const rider of fallenRiders)if(Math.hypot(rider.x-s.x,rider.z-s.z)<400)fallenRiderFaces(rider);
}
function drawEnemyMarkers(){
 for(const e of enemies){if(e.state==='waiting'||e.state==='down')continue;const c=camera([e.x,e.y+5,e.z]);if(c[2]<5||c[2]>170)continue;const [x,y]=project(c);if(x<70||x>w-70||y<70||y>h-24)continue;ctx.save();ctx.fillStyle='#8c211a';ctx.strokeStyle='#fff0d6';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-5,y-8);ctx.lineTo(x+5,y-8);ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
}
function drawEnemyArrows(){
 for(const a of enemyArrows){for(let i=1;i<a.trail.length;i++)seg(a.trail[i-1],a.trail[i],'#ef5847ad',1.65);const d=unit(a.v);seg(a.p.map((v,i)=>v-d[i]*1.8),a.p,'#ffddba',2.4);}
}
