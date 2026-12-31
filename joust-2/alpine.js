// Presentation is stepped once per frame, independently of simulation substeps.
let override=0, speedMix=0, bankLean=0, stridePhase=0, quality=2, sampleTime=0, samples=0, quick=0;
let impacts=[];
function lens(){return Math.min(w,h)*(.97-.115*speedMix)}
function animateFlight(dt){
 const ease=1-Math.exp(-dt*7);
 speedMix+=(clamp(s.v/maxSpeed(),0,1)-speedMix)*ease;
 bankLean+=((s.turn||0)-bankLean)*(1-Math.exp(-dt*11));
 if(s.land)stridePhase+=dt*Math.min(23,s.v*1.7);
 if(paused||document.hidden||dt>.15)return;
 sampleTime+=dt;samples++;
 if(sampleTime>2){
  const fps=samples/sampleTime,old=quality;put("fps",Math.round(fps)+" FPS · "+(airlight.active?"GPU":"2D")+" · "+["L","M","H"][quality]);
  quick=fps>55?quick+1:0;
  if(override===0&&fps<41)quality=Math.max(0,quality-1);
  else if(override===0&&quick>=3){quality=Math.min(2,quality+1);quick=0}
  if(old!==quality)resize();
  samples=sampleTime=0;
 }
}
// Fixed world bearings. Ignore camera translation for the distant sky only.
const ridgeCount=512;
const ridges=[0,1,2].map(j=>Array.from({length:ridgeCount},(_,i)=>{
 const angle=i*2*Math.PI/ridgeCount,a=angle+j*2;
 const y=.17-.058*j+.055*Math.sin(7*a)+.032*Math.cos(19*a)+.014*Math.sin(57*a);
 return [Math.sin(angle),y,Math.cos(angle)];
}));
function skyPoint([x,y,z]){
 const {c,n,cp,sp}=cameraCache;
 const forward=x*n+z*c;
 const depth=forward*cp-y*sp;
 if(depth<.015)return null;
 return project([x*c-z*n,y*cp+forward*sp,depth]);
}
function skyline(){
 const {cp,sp,c,n}=cameraCache;
 const horizon=h*.48-lens()*sp/cp;
 const grad=ctx.createLinearGradient(0,horizon-h*.68,0,horizon+h*.25);
 grad.addColorStop(0,'#326999');grad.addColorStop(.73,'#b1cfda');grad.addColorStop(1,'#ffe0b9');
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 if(horizon<0)return;
 const sun=skyPoint([Math.sin(.42),.32,Math.cos(.42)]);
 if(sun){
  const [x,y]=sun,r=lens()*.45;
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'#fffde8');glow.addColorStop(.09,'#ffedbbbd');glow.addColorStop(1,'#ffd79200');
  ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 // Sample the same fixed peaks through a full revolution, including the seam.
 const mid=Math.round(Math.atan2(n,c)*ridgeCount/(2*Math.PI));
 for(let j=0;j<3;j++){
  ctx.fillStyle=['#b4c9cd','#91adb3','#728f96'][j];
  ctx.beginPath();ctx.moveTo(-w,2*h);
  for(let k=mid-ridgeCount/4;k<=mid+ridgeCount/4;k++){
   const pt=skyPoint(ridges[j][(k+ridgeCount)%ridgeCount]);
   if(pt)ctx.lineTo(pt[0],pt[1]);
  }
  ctx.lineTo(2*w,2*h);ctx.closePath();ctx.fill();
 }
 // Uniform horizon haze has no independent lateral drift.
 const haze=ctx.createLinearGradient(0,horizon-.19*h,0,horizon+.06*h);
 haze.addColorStop(0,'#ffeace00');haze.addColorStop(.72,'#ffeacb60');haze.addColorStop(1,'#ffeacb00');
 ctx.fillStyle=haze;ctx.fillRect(0,horizon-.19*h,w,.25*h);
}
function approachCue(){
 if((raid&&now-raid.start<2.6)||s.land||paused||flightStatus!=='flying')return;
 const height=s.y-tuning.feet-SPIRE.top-2.65,d=Math.hypot(s.x,s.z-70);
 if(height<-.2||height>30||d>26)return;
 const message=s.v>NEST_MAX_SPEED?'BRAKE':s.vy< -NEST_MAX_DESCENT?'FLAP TO SLOW DESCENT':d>SPIRE.r+tuning.bodyRadius+.65?'ALIGN WITH NEST':s.vy>0?'DESCEND':'CLEAR TO LAND';
 const good=message==='CLEAR TO LAND';
 ctx.save();ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.translate(w/2,h*.74);
 ctx.fillStyle='#102027db';ctx.fillRect(-95,-16,190,25);ctx.fillStyle=good?'#93ffd2':'#ffda91';ctx.fillText(message,0,1);ctx.restore()
}
function hitEffects(){
 impacts=impacts.filter(i=>now-i.time<.72);
 for(const i of impacts){
  let t=now-i.time,c=camera(i.point);if(c[2]<1.2)continue;
  let [x,y]=project(c),k=Math.min(30,lens()/c[2]);
  ctx.save();ctx.translate(x,y);ctx.globalAlpha=1-t/.72;
  if(t<.18){ctx.strokeStyle='#ffe8a2';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,k*(1+t*18),0,7);ctx.stroke()}
  for(let n=0;n<10;n++){ctx.save();ctx.translate(k*t*Math.sin(n*4)*8,k*t*(Math.cos(n*4)*6+7*t));ctx.rotate(n+t*8);ctx.fillStyle=n%2?'#ffce80':'#f9ebe1';ctx.beginPath();ctx.ellipse(0,0,k*.48,k*.12,0,0,7);ctx.fill();ctx.restore()}
  ctx.restore()
 }
}
