// Modular V6: camera modes, paired flight strokes, collision and landing mechanics.
let viewMode=0, flightData=false, flightStatus='flying', impactName='', impactDrift=0, cameraCache=null;
const tuning={maxSpeed:40,feet:1.8,bodyRadius:1.12};
const cameraNames=['First person','Third person','Far chase'];
function cameraPose(){
 const heading=s.head*rad,forward=[Math.sin(heading),0,Math.cos(heading)];
 if(viewMode===0)return {origin:[s.x,s.y,s.z],head:heading,pitch:s.pitch*rad,roll:0};
 // The bird banks independently of the level flight camera.
 const d=viewMode===1?17:43,e=viewMode===1?4.6:10;
 const pitch=clamp(s.pitch*.22+8,-17,26)*rad;
 return {origin:[s.x-forward[0]*d,Math.max(2,s.y+e),s.z-forward[2]*d],head:heading,pitch,roll:0};
}
function refreshCamera(){
 const pose=cameraPose();cameraCache={origin:pose.origin,c:Math.cos(pose.head),n:Math.sin(pose.head),cp:Math.cos(pose.pitch),sp:Math.sin(pose.pitch),cr:Math.cos(pose.roll),sr:Math.sin(pose.roll)};
}
function worldCamera(p){
 if(!cameraCache)refreshCamera();
 const {origin:[ox,oy,oz],c,n,cp,sp,cr,sr}=cameraCache;
 let dx=p[0]-ox,dy=p[1]-oy,dz=p[2]-oz;
 let x=dx*c-dz*n,z=dx*n+dz*c,yy=dy*cp+z*sp,zz=z*cp-dy*sp;
 return [x*cr-yy*sr,x*sr+yy*cr,zz];
}
function aimDirection(x,y,range=70){
 refreshCamera();const f=lens(),c=[(x-w*.5)/f,(h*.48-y)/f,1],o=cameraPose().origin;
 const a=worldCamera([o[0]+1,o[1],o[2]]),b=worldCamera([o[0],o[1]+1,o[2]]),d=worldCamera([o[0],o[1],o[2]+1]);
 const dir=unit([dot(a,c),dot(b,c),dot(d,c)]);
 if(!viewMode)return dir;
 const converge=o.map((v,i)=>v+dir[i]*range);
 return unit(sub(converge,[s.x,s.y,s.z]));
}
function setCamera(v){viewMode=v;cameraCache=null;$('cameraMode').textContent=cameraNames[v];$('cameraMode').setAttribute('aria-label','Camera: '+cameraNames[v]+'. Tap to change');$('view').setAttribute('aria-label',cameraNames[v]+' textured arena');}
function showFlightData(on){flightData=on;document.body.classList.toggle('hide-flight-data',!on);$('dataToggle').textContent=on?'Data on':'Data off';$('dataToggle').setAttribute('aria-pressed',String(on));}
function resetFlightExtension(){
 flightStatus='flying';impactName='';impactDrift=0;cameraCache=null;
 for(const side of ['L','R']){fingers[side]=null;$(side==='L'?'left':'right').classList.remove('pressed','stroke-boost','stroke-brake');}
 $('deathPanel').hidden=true;document.body.classList.remove('crashing');
}
function strokeActive(){return !!(fingers.L?.gesture||fingers.R?.gesture);}
function maxSpeed(){return tuning.maxSpeed*(1+upgradeLevel*.20)}
function speedStroke(direction,strength=1){
 if(paused||!landscape()||flightStatus!=='flying')return;
 const boost=direction==='boost';
 if(boost){
  if(s.land){leaveSurface();s.land=false;s.onPad=false;s.y+=.12;s.vy=12;}
  s.landingPose=s.brake=false;
 }
 s.v=clamp(s.v+(boost?1:-1)*strength*maxSpeed(),0,maxSpeed());
}

function tightTurn(){
 if(s.land||s.landingPose||flightStatus!=='flying'||keys.has(' '))return 0;
 const l=fingers.L||keyPress.get('a'),r=fingers.R||keyPress.get('d');
 if(!!l===!!r)return 0;
 const f=l||r;
 if(f.gesture||f.paired||now-f.start<.17)return 0;
 f.used=true;
 // A held wing is a modifier, never a steering command by itself.
 const side=r?1:-1, tilt=desired.roll;
 if(side*tilt<=2)return 0;
 f.turning=true;
 return side*Math.pow(clamp((side*tilt-2)/33,0,1),1.35);
}
function initFlightExtension(){
 $('cameraMode').onclick=()=>setCamera((viewMode+1)%3);
 $('dataToggle').onclick=()=>showFlightData(!flightData);
 $('regenerate').onclick=()=>{reset();paused=false;$('intro').hidden=true;};
 // Desktop testing: a keypress is equivalent to a completed two-thumb stroke.
 addEventListener('keydown',e=>{if(e.repeat)return;if(e.key.toLowerCase()==='w'){e.preventDefault();speedStroke('boost');}if(e.key.toLowerCase()==='s'){e.preventDefault();speedStroke('brake');}});
 setCamera(viewMode);showFlightData(flightData);
}
function crash(name){
 if(flightStatus!=='flying')return;
 flightStatus='falling';impactName=name;impactDrift=s.v*.35;s.v=impactDrift;s.vy=Math.min(-5,s.vy);s.land=false;s.onPad=false;s.brake=false;s.tuck=false;s.dive=false;s.landingPose=false;
 document.body.classList.add('crashing');toast('Collision · '+name+' — falling');
}
function crashStep(dt){
 if(flightStatus==='dead')return;
 s.vy=Math.max(-55,s.vy-24*dt);s.v*=Math.exp(-dt*1.8);s.y+=s.vy*dt;s.x+=Math.sin(s.head*rad)*s.v*dt;s.z+=Math.cos(s.head*rad)*s.v*dt;s.pitch=Math.min(70,s.pitch+dt*100);s.roll=wrap(s.roll+dt*130);
 if(s.y<=tuning.feet){s.y=tuning.feet;s.v=s.vy=0;flightStatus='dead';$('deathReason').textContent='Collision with '+impactName+'.';$('deathPanel').hidden=false;}
}
function controlledLanding(){return s.landingPose&&s.vy<=0;}
function settleLanding(top,name){
 s.y=top+tuning.feet;s.vy=0;s.roll=s.pitch=0;s.land=true;s.onPad=name==='Landing platform';s.landingPose=false;s.tuck=s.dive=s.brake=false;
 landNest(name==='Nest'?obstaclesAt(s.x,s.z).nests.find(n=>Math.hypot(s.x-n.x,s.z-n.z)<n.r):null);if(name!=='Nest')toast('Landed · '+name+' · tilt to run');
}
function obstaclesAt(x,z){return mountainObstacles();}
function horizontalHit(obj,x,z,pad=0){
 return obj.kind==='round'?Math.hypot(x-obj.x,z-obj.z)<=obj.r+pad:x>=obj.x-pad&&x<=obj.x+obj.dx+pad&&z>=obj.z-pad&&z<=obj.z+obj.dz+pad;
}
function handleContacts(prev){
 // Vertical obstacles cannot support running. In landing mode block the
 // side contact and descend without crashing, keeping forward speed.
 const sideContact=name=>{if(s.landingPose){s.x=prev.x;s.z=prev.z;if(s.vy>0)s.vy=0;return;}crash(name);};
 const {list,nests,gates}=obstaclesAt(s.x,s.z),feet=tuning.feet,body=tuning.bodyRadius;
 const priorFeet=prev.y-feet,currentFeet=s.y-feet,head=s.y+1.2;
 // Catch vertical crossings before side overlaps. A nest is an open bowl;
 // the entire rim accepts safe approaches before side collisions.
 for(const n of nests){
  if(trySummitEntry(prev,n))return;
  let d=Math.hypot(s.x-n.x,s.z-n.z),inside=d<=n.r*.63-body;
  if(inside&&priorFeet>=n.floor&&currentFeet<=n.floor&&s.vy<=0){
   crash('nest floor');return;
  }
  if(d<n.r+body&&head>=n.bottom&&currentFeet<n.top&&(!inside||head<n.floor)){
   sideContact('nest rim or side');return;
  }
 }
 for(const o of list){
  if(!horizontalHit(o,s.x,s.z,body))continue;
  if(priorFeet>=o.top&&currentFeet<=o.top&&s.vy<=0){
   if(controlledLanding()){settleLanding(o.top,o.name);return;}
   crash(o.name);return;
  }
  if(currentFeet<o.top-.025&&head>o.bottom&&horizontalHit(o,s.x,s.z,body)){sideContact(o.name+' side');return;}
 }
 for(const g of gates){
  if(Math.abs(s.z-g.z)<=body+.5||((prev.z-g.z)*(s.z-g.z)<0)){
   if(Math.abs(Math.hypot(s.x-g.x,s.y-g.y)-g.r)<=body+.45){sideContact('flight gate');return;}
  }
 }
 for(const t of practiceTargets){if(Math.hypot(s.x-t.x,s.y-t.y,s.z-t.z)<=t.r+body){sideContact('practice target');return;}}
 if(currentFeet<=0){
  if(controlledLanding()){settleLanding(0,'Ground');return;}
  crash('ground');s.y=feet;crashStep(0);
 }
}
function extendedHud(){
 if(flightStatus==='falling'){$('mode').textContent='CRASHED · FALLING';$('controlHint').textContent='Collision · falling to the ground';}
 if(flightStatus==='dead'){$('mode').textContent='BIRD LOST';$('controlHint').textContent='Regenerate to fly again';}
 if(s.land&&flightStatus==='flying')$('mode').textContent=Math.abs(s.v)>1?'RUNNING':'LANDED';
 $('mode').classList.toggle('active-flight-mode',flightStatus==='flying'&&(s.land||s.landingPose||s.dive));
}
// Third-person model: all articulation is visual and relative to the flight frame.
const birdLiveries=[
 {mantle:['#6fc9b9','#398e91','#215c70','#153652','#101f35'],
  neck:['#fff9dc','#f3dfb8','#d4b88c','#ab835f','#745453'],
  primaries:['#11283f','#163750','#1c485d','#21586b','#276a76'],
  coverts:['#59bbaf','#45a5a1','#358e95','#297887','#226579'],
  tips:['#f8eaca','#dfb367','#b98545'],cape:['#7d1929','#ae2030','#d6342e','#f45136']},
 {mantle:['#e89263','#bf5444','#8e333b','#57203b','#2d182e'],
  neck:['#ffc48a','#ed9063','#bc5943','#8f3a3c','#552337'],
  primaries:['#2d1631','#491e3e','#61203b','#7c243d','#8c3043'],
  coverts:['#ef7852','#d34a42','#bc393e','#94283d','#7d233c'],
  tips:['#ffbb70','#e17543','#a04335'],cape:['#2c1731','#421c3a','#652343','#9c344b']}
];
const birdSteel=['#fffce5','#c3d6d7','#7f9ba9','#466278','#24354c'],
 birdGold=['#fff6bd','#ffd681','#d7a04c','#99632e','#5a3424'],
 birdLeather=['#c48c5a','#9d623b','#6c402c','#472938','#251e2a'];
const birdRings=[5,6,8,10,12].reduce((rings,n)=>{
 rings[n]=Array.from({length:n},(_,i)=>[Math.sin(2*Math.PI*i/n),Math.cos(2*Math.PI*i/n)]);
 return rings;
},{});
const birdPoses=new WeakMap();
function worldBirdComponent(s=globalPlayerState(),animation=flapTime,status=flightStatus,enemy=false,rider=true,time=now){
 const cam=worldCamera([s.x,s.y,s.z]),z=cam[2],f=lens();
 if(z< -9||Math.abs(cam[0])*f>w*.5*(z+9)+9*f||Math.abs(cam[1])*f>h*.52*(z+9)+9*f)return;
 const distant=enemy&&z>(quality?70:38),detail=!distant&&quality>0&&z<55;
 const hd=s.head*rad,pit=s.pitch*rad,rl=s.roll*rad;
 const ch=Math.cos(hd),sh=Math.sin(hd),cp=Math.cos(pit),sp=Math.sin(pit),cr=Math.cos(rl),sr=Math.sin(rl);
 function local([x,y,z]){
  const py=y*cp-z*sp,pz=y*sp+z*cp,rx=x*cr+py*sr;
  return [s.x+rx*ch+pz*sh,s.y-x*sr+py*cr,s.z+pz*ch-rx*sh];
 }
 const face=(v,c)=>skinFace(v.map(local),c);
 const [ox,oy,oz]=cameraCache.origin;
 const colors=birdLiveries[+enemy],gold=birdGold,steel=birdSteel,leather=birdLeather;
 // A stack of elliptical sections, from bottom to top. Each section may
 // lean or narrow independently. Test the outward normal before queueing.
 function shell(rows,n,palette){
  let prev;
  for(const [cx,cy,cz,rx,rz,shade] of rows){
   const ring=birdRings[n].map(([x,z])=>local([cx+rx*x,cy,cz+rz*z]));
   if(prev)for(let j=0;j<n;j++){
    const k=(j+1)%n,A=prev[j],B=prev[k],C=ring[k],D=ring[j];
    const u=B[0]-D[0],v=B[1]-D[1],w=B[2]-D[2],x=C[0]-A[0],y=C[1]-A[1],z=C[2]-A[2];
    const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x;
    if(nx*(ox-A[0])+ny*(oy-A[1])+nz*(oz-A[2])<=0)continue;
    const sun=(-.48*nx+.8*ny-.34*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz);
    skinFace([A,B,C,D],(shade||palette)[clamp(Math.floor(2.66-2.63*sun),0,4)]);
   }
   prev=ring;
  }
 }
 // Visual springs smooth changes in tuck and braking without changing the simulation.
 const falling=status==='falling',ground=!!s.land;
 const fold=falling?.54:ground?.74:s.tuck?.57:0,flare=+!!s.landingPose;
 const feet=+!!((ground||flare)&&(enemy||!nestVisit||!s.landedNest));
 let pose=birdPoses.get(s);
 if(!pose||time<pose.t||time-pose.t>.25){
  pose={t:time,fold,flare,feet,last:{...animation},previous:{L:-Infinity,R:-Infinity}};birdPoses.set(s,pose);
 }
 const damp=1-Math.exp(-14*(time-pose.t));
 pose.t=time;
 pose.fold+=(fold-pose.fold)*damp;pose.flare+=(flare-pose.flare)*damp;
 pose.feet+=(feet-pose.feet)*damp;
 const bank=enemy?0:bankLean,lean=.46*bank;
 const wind=clamp(Math.abs(s.v)*.027,0,1);
 const run=ground?Math.min(1,Math.abs(s.v)*.12):0;
 const bob=.06*Math.sin(time*3.7)+run*.1*Math.sin(stridePhase*2);
 const n=distant?5:detail?10:8;
 shell([[0,-1.07,-.46,0,0],[0,-.57,-.33,1.25,1.85],[0,.07,-.47,1.49,2.39],[0,.73,-.53,1.13,1.83],[0,1.12,-.5,0,0]],n,colors.mantle);
 const hx=lean*.66+.08*Math.sin(time*2),hy=2.26+bob-.42*pose.fold,hz=2.04+.27*pose.fold;
 shell([[0,-.27,.94,.83,.75],[0,.68,1.17,.83,.86],[hx*.6,hy-.66,hz-.42,.49,.55],
  [hx,hy-.4,hz-.23,.52,.59,gold],[hx,hy,hz,.69,.87],[hx,hy+.42,hz,.56,.67],[hx,hy+.65,hz-.08,0,0]],distant?5:8,colors.neck);
 const head=(x,y,z)=>[hx+x,hy+y,hz+z];
 const bill=head(0,-.18,1.83),ridge=head(0,.23,.7),chin=head(0,-.38,.59);
 for(const side of [-1,1]){
  const cheek=head(side*.52,-.04,.5);
  face([cheek,ridge,bill],gold[side<0?1:2]);face([cheek,bill,chin],gold[3]);
  if(!distant){
   const eye=(x,y,z)=>head(x*side,y,z);
   face([eye(.69,.13,.12),eye(.65,.25,.27),eye(.51,.17,.57),eye(.65,.01,.34)],'#182334');
   face([eye(.65,.25,.27),eye(.7,.17,.07),eye(.61,.33,-.16),eye(.47,.29,.56)],gold[1]);
   face([eye(.42,.4,-.28),eye(.24,.48,-.48),eye(.48,.12,-1.05)],colors.neck[2]);
  }
 }
 // A single stroke lifts from the shoulder, sweeps through the elbow,
 // then unloads progressively at the wrist and the free ends of the shafts.
 function stroke(t){
  if(t<=0||t>=.46)return 0;
  const a=Math.PI*t/.46;
  return Math.sin(2*a)*Math.sin(a)*1.28;
 }
 for(const side of [-1,1]){
  const key=side<0?'L':'R',age=time-animation[key];
  if(pose.last[key]!==animation[key]){
   pose.previous[key]=pose.last[key];pose.last[key]=animation[key];
  }
  const previous=time-pose.previous[key],blend=clamp(1-age/.115,0,1);
  const wave=lag=>stroke(age-lag)+(blend?blend*stroke(previous-lag):0);
  const turn=ground||falling?0:Math.max(0,side*bank),tuck=Math.min(.8,pose.fold+.66*turn);
  const power=(1-.8*tuck)*(1-Math.abs(bank));
  const shoulder=wave(0)*power,elbow=wave(.034)*power,wrist=wave(.079)*power;
  const count=distant?6:detail?12:9;
  // Spanwise sections map the swept leading edge to a scalloped fan.
  // Cross-chord camber keeps the rows legible in a low chase view.
  function W(u,v,lift=0){
   const outer=Math.max(0,(u-.56)/.44),bow=Math.sin(u*Math.PI);
   const span=u*(5.13+.83*v)+(.11+.39*v)*outer*outer+bow*(.28-1.03*v);
   const twist=wave(.081+u*.025+v*.039)*power;
   const flex=1.38*shoulder*Math.min(1,u*2.9)+1.44*elbow*clamp((u-.25)*2.65,0,1)
      +outer*(wrist*1.48+twist*.73)+(twist-wrist)*v*.77*u;
   const ripple=.15*u*Math.sin(time*3.6-u*3.3-v*.76)+.045*u*v*Math.sin(time*8-10*u);
   const x=.88+span*(1-tuck+.12*pose.flare)*(1-.19*elbow*elbow);
   const y=.42+.62*bow-.19*u+.31*outer*outer+.16*Math.sin(v*Math.PI)-v*(1.07-.33*outer)
     +flex+ripple+pose.flare*(.72*u-.34*v)-tuck*(.59+u)+lift;
   const z=1.15+.47*bow-.48*u-.55*outer*outer-v*(3.15+.92*bow-2.38*outer*outer)
     -span*tuck*(.91-.4*v)+.14*flex;
   return [side*x,y,z];
  }
  let a=W(0,0),b=W(0,.3,.06),c=W(0,.5),d=W(0,.87);
  for(let i=0;i<count;i++){
   const u=(i+.5)/count,v=(i+1)/count;
   const A=W(v,0),B=W(v,.3,.06),C=W(v,.5),D=W(v,.87);
   const tone=Math.min(4,Math.floor(u*4.95));
   const tip=W(u+.046*u*u,1.01+.036*Math.sin(i*2.7)+.09*u*u,-.04);
   if(distant){
    face([a,A,C,c],colors.coverts[tone]);face([c,C,D,tip,d],colors.primaries[4-tone]);
   }else{
    // Each primary is a shallow keel with a separately coloured vane and tip.
    const keel=W(u,.84,.055),root=W(u,.495,.04);
    face([c,root,keel,d],colors.primaries[4-tone]);
    face([root,C,D,keel],colors.primaries[Math.max(0,3-tone)]);
    const corner=W(v-.16/count+.028*u*u,.932);
    face([d,keel,D,corner,tip],colors.tips[u<.38?2:u<.69?1:0]);
    const scallop=W(u,.66,.085);
    const covert=colors.coverts[Math.min(4,tone+1-(i%2))];
    if(detail){
     const m=W(i/count,.39,.09),M=W(v,.39,.09);
     face([b,B,M,W(u,.48,.118),m],u<.48?gold[1]:colors.neck[0]);
     face([m,M,C,scallop,c],covert);
    }else face([b,B,C,scallop,c],covert);
    face([a,A,B,b],colors.coverts[Math.max(0,tone-1)]);
    if(detail){
     face([W(u,.62,.101),W(u+.05/count,.74,.078),W(u,.89,.036)],colors.tips[1]);
     face([a,A,W(v,.07,.045),W(i/count,.07,.045)],u<.58?gold[2]:colors.neck[1]);
    }
   }
   a=A;b=B;c=C;d=D;
  }
  const stride=run*Math.sin(stridePhase+(side>0?Math.PI:0)),lift=run*Math.max(0,Math.cos(stridePhase+(side>0?Math.PI:0)));
  const footY=-.89-.87*pose.feet+.36*lift,footZ=-2.24+2.45*pose.feet+.86*stride;
  const ankle=[side*.7,footY,footZ],knee=[side*.81,-.77-.48*pose.feet,-1.51+.97*pose.feet+.4*stride];
  const leg=(p,r)=>[...p,r,r];
  shell([leg(ankle,.095),leg(knee,.145),[side*.69,-.43,-.56,.28,.41]],5,gold);
  for(const j of distant?[0]:[-1,0,1]){
   const toe=[ankle[0]+j*.21,footY-.033,footZ+(.67-.13*Math.abs(j))*(pose.feet*2-1)];
   face([[ankle[0]-.12,footY,footZ],[ankle[0]+.12,footY,footZ],toe],gold[2]);
   face([ankle,[ankle[0],footY+.127,footZ],toe],gold[3]);
  }
 }
 // Rudder feathers splay during approach and twist against a banking turn.
 const fan=.87+pose.flare*.73-.44*pose.fold;
 for(let i=-3;i<=3;i++){
  const u=i/3,l=Math.abs(u);
  const tail=(x,t,rise=0)=>[u*(.54+t*fan)+x*(.18+.16*t)+lean*t,.42+rise-.59*t-.17*l+t*(.14*Math.sin(time*4-l)-.22*u*bank+.64*pose.flare),-1.82-t*(2.79-.73*l)];
  const a=tail(-1,.87),b=tail(1,.87);
  face([tail(-1,0),tail(1,0),b,a],colors.primaries[4-Math.abs(i)]);
  if(detail)face([tail(-.09,.35,.027),tail(.14,.64,.027),tail(0,.86,.027)],colors.coverts[1]);
  face([a,b,tail(.62,.97),tail(0,1.035),tail(-.75,.96)],colors.tips[Math.abs(i)%2]);
 }
 if(s.yolk||(!enemy&&upgradeLevel)){
  const yolk=!!s.yolk;
  shell([[0,.44,-.5,1.31,1.27],[0,.88,-.5,1.38,1.3],[0,1.12,-.5,.86,.9]],8,yolk?gold:steel);
 }
 if(!rider)return;
 // The rider moves at the hips, absorbing the mount's gait.
 const seat=.48*bob,forward=.37*pose.fold+.14*wind;
 const chest=lean*.61,y=2.18+seat-.25*pose.fold,cz=-.61+forward;
 const armor=enemy?colors.mantle:steel;
 shell([[0,.77,-.56,.95,1.04],[0,1.14,-.56,.86,.97],[0,1.22,-.56,.74,.9,gold],
   [0,1.29,-.58,.53,.53,leather],[chest*.6,1.59+seat,-.64,.48,.39],
   [chest,y,cz,.68,.48,armor],[chest,y+.21,cz,.34,.28,gold]],distant?5:8,leather);
 for(const side of [-1,1]){
  const ax=chest+side*.64;
  shell([[side*.65,1.51+seat,.56,.14,.21],[ax,1.7+seat,cz+.17,.17,.22],
    [ax,y-.13,cz,.32,.41,armor],[ax,y-.04,cz,.35,.42,gold],
    [ax,y+.16,cz,.26,.34,armor],[ax,y+.23,cz,0,0,armor]],distant?5:6,leather);
  if(!distant){
   shell([[side*1.37,.12,-.39,.16,.32],[side*1.34,.32,-.61,.17,.16,gold],
    [side*1.19,.75,-.21,.26,.32,armor],[side*.66,1.28,-.6,.26,.34]],6,leather);
   face([[side*.61,1.56+seat,.47],[side*.63,1.56+seat,.54],head(side*.44,-.43,-.17),head(side*.51,-.46,-.22)],leather[2]);
  }
 }
 const H=(x,v,z)=>[lean+x,y+v,cz+.07+z];
 shell([[...H(0,.09,0),.33,.33],[...H(0,.27,0),.47,.49],
   [...H(0,.34,0),.465,.49,gold],[...H(0,.66,0),.49,.5],
   [...H(0,.76,0),.52,.55,gold],[...H(0,1.01,0),.36,.41],
   [...H(0,1.16,0),.09,.12,gold]],n,steel);
 const stream=.15*Math.sin(time*6.1)+.18*bank;
 for(const side of [-1,1]){
  face([H(0,.39,.57),H(side*.42,.52,.31),H(side*.46,.66,.25),H(0,.65,.62)],'#122133');
  face([H(0,.28,.59),H(side*.08,.66,.61),H(0,.73,.62)],gold[1]);
  const plume=enemy?colors.tips:colors.cape;
  face([H(side*.095,1.08,-.15),H(side*.14,1.54,.22),H(side*.23,1.64,-.38),
    H(stream+.52,1.14+.08*Math.sin(time*7),-1.14),H(side*.14,1.23,-.55)],plume[side<0?2:1]);
  face([H(side*.12,1.2,.17),H(side*.23,1.64,-.38),H(side*.12,1.46,.27)],plume[enemy?0:3]);
 }
 // Four cloth pleats across the back, with a narrow contrasting hem.
 const sections=distant?2:5;
 function cloth(x,t){
  const flutter=Math.sin(time*(5+wind*3)-6*t+x*1.7);
  const width=.54+.41*t;
  return [chest+width*x-t*bank*.64+t*t*.13*Math.sin(time*5-2*t),
   y+.1-(1.46-.53*wind)*t+.13*t*flutter-.16*x*x+.069*Math.cos(x*Math.PI*2),
   cz-.45-(1.51+wind*.84)*t-.15*t*Math.abs(x)-.08*Math.cos(x*Math.PI*2)];
 }
 const folds=distant?2:6;
 for(let i=0;i<folds;i++){
  const x=i*2/folds-1,X=(i+1)*2/folds-1;
  let a=cloth(x,0),b=cloth(X,0);
  for(let j=1;j<=sections;j++){
   const t=j/sections,A=cloth(x,t),B=cloth(X,t);
   const shade=[1,3,2,1,2,0][i];
   face([a,b,B,A],colors.cape[Math.max(0,shade-(j===sections?1:0))]);
   a=A;b=B;
  }
  if(!distant)face([a,b,cloth(X,1.053),cloth(x,1.053)],gold[i%2+1]);
 }
}

function globalPlayerState(){return s;}
