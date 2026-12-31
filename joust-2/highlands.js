// All scenery is cosmetic and anchored to the world. Contact volumes are in spire.js.
function material(face,col,m){
 skinFace(face,col);arenaFaces[arenaFaces.length-1].material=m;
}
function shadeHex(a,b,k){
 let color=0;
 for(let i=0;i<3;i++){
  const x=a>>(i*8)&255,y=b>>(i*8)&255;
  color|=Math.round(x+(y-x)*clamp(k,0,1))<<(i*8);
 }
 return '#'+color.toString(16).padStart(6,'0');
}
function highlands(full){
 let seed=29879;const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 const face=material;
 function pine(x,y,z,height){
  const n=full?6:4;
  for(let k=0;k<(full?3:2);k++){
   const H=height*(.67+.165*k),r=height*(.255-.05*k);
   const base=skinRing(x,y+height*(.08+.23*k),z,r,n,k);
   for(let j=0;j<n;j++)face([base[j],base[(j+1)%n],[x+.08,y+H,z]],shadeHex(0x103337,0x80a859,.22+Math.sin(j*6.28/n+.9)*.25+k*.105+rand()*.1),0);
  }
 }
 function rock(A,B,C,light){
  const u=B[0]-A[0],v=B[1]-A[1],w=B[2]-A[2],x=C[0]-A[0],y=C[1]-A[1],z=C[2]-A[2];
  const nx=w*y-v*z,ny=u*z-w*x,nz=v*x-u*y;
  const k=(.75*nx+.62*ny-.18*nz)/Math.max(.001,Math.hypot(nx,ny,nz));
  let p=.36+k*.51+light;
  const col=p<.48?shadeHex(0x142937,0x667b84,p/.48):shadeHex(0x667b84,0xffcea0,(p-.48)/.52);
  face([A,B,C],col,1);
  arenaFaces.at(-1).plane=[nx,ny,nz,nx*A[0]+ny*A[1]+nz*A[2]];
 }
 for(let j=0;j<5;j++){
  const t=SPIRE_TIERS[j],n=full?48:24,step=Math.PI*2/n;
  const loop=(f,wobble,offset=0)=>Array.from({length:n},(_,i)=>{
   const a=i*step,r=t.r+offset-wobble*rand();
   return [r*Math.cos(a),t.bottom+(t.top-t.bottom)*f+(wobble?(rand()-.5)*3:0),70+r*Math.sin(a)];
  });
  const bands=[loop(0,0),...(full?[loop(.18,1),loop(.66,Math.min(t.r*.12,2.6))]:[loop(.55,1.1)]),loop(1,0,0)];
  const rim=skinRing(0,t.top,70,t.r,n),edge=skinRing(0,t.top-.8,70,t.r+.06,n);
  for(let i=0;i<n;i++){
   const k=(i+1)%n,grain=(rand()-.5)*.19;
   for(let b=1;b<bands.length;b++){
    const a=bands[b-1],c=bands[b],v=grain+(b-2)*.092;
    rock(a[i],a[k],c[k],v-.03);rock(a[i],c[k],c[i],v+.04);
   }
   const sun=Math.cos(step*i)*.24+.53;
   face([edge[i],edge[k],rim[k],rim[i]],shadeHex(0x314937,0xcfab58,sun+grain),2);
   const inner=j===4?4.95:SPIRE_TIERS[j+1].r-.1;
   const low=[inner*Math.cos(step*i),t.top,70+inner*Math.sin(step*i)];
   const next=[inner*Math.cos(step*k),t.top,70+inner*Math.sin(step*k)];
   face([low,next,rim[k],rim[i]],j===4?'#804725':shadeHex(0x376656,0xe5bc59,sun*.75+grain*.4),2);
   if(full&&j<4){
    for(let m=0;m<3;m++){
     const a=step*(i+rand()),r=t.r-.24-rand()*1.4,x=Math.cos(a)*r,z=70+Math.sin(a)*r;
     if(z<70&&Math.abs(x)<3.2)continue;
     const height=.25+rand()*.56;
     face([[x-.26,t.top,z],[x+.19,t.top,z+.12],[x+.17,t.top+height,z]],m===0?'#e2b858':'#89a452',0);
    }
   }
  }
  if(j>=4){face(skinRing(0,t.top,70,5.05,n),'#6f3925',3);continue;}
  for(let i=0;i<(full?19:6);i++){
   const a=i*2.4+j*1.52,r=t.r-1.55-rand()*.8,x=Math.cos(a)*r,z=70+Math.sin(a)*r;
   if(Math.abs(x)<3.8&&z<70)continue;
   if(spireGuards().some(g=>Math.hypot(x-g.x,z-g.z)<2))continue;
   pine(x,t.top,z,(2.7+rand()*4.8)*(1-.09*j));
  }
 }
 // Golden straw, interleaved bent branches and sunlit wicker around the open bowl.
 const y=SPIRE.top,r=SPIRE.r,n=full?36:20;
 const ring=(h,k)=>skinRing(0,y+h,70,r*k,n),rings=[ring(.02,.69),ring(.83,.94),ring(2.65,1),ring(2.52,.8),ring(.77,.63)];
 const colors=[[0x392231,0x986140],[0x5c3229,0xd98e48],[0xa56534,0xffd87d],[0x442327,0xa55525]];
 for(let j=0;j<4;j++)for(let i=0;i<n;i++){
  const k=(i+1)%n,v=rings[j],u=rings[j+1];
  face([v[i],v[k],u[k],u[i]],shadeHex(...colors[j],.36+.3*Math.cos(i*6.28/n)+rand()*.33),3);
 }
 face(rings[4],'#854527',3);
 if(!full){
  // Split the floor to keep the near half behind the rim in the painter pass.
  arenaFaces.pop();
  for(let i=0;i<n;i++)face([[0,y+.77,70],rings[4][i],rings[4][(i+1)%n]],i%3?'#90502f':'#8a482c',3);
 }
 for(let i=0;i<(full?162:35);i++){
  const a=i*2.4,b=a+.21+rand()*.38,layer=rand(),h=2.67+rand()*.23;
  const p=(t,k,dy)=>[Math.cos(t)*r*k,y+dy,70+Math.sin(t)*r*k];
  const color=shadeHex(0x853919,0xffda80,rand()*.74+.18);
  if(i%3===0){
   const t=.952+layer*.07,l=.82+layer*1.4;
   face([p(a,t,l),p(b,t+.018,l+.3),p(b,t+.017,l+.5),p(a,t,l+.17)],color,3);
  }else{
   const t=.82+layer*.21;
   face([p(a,t,h-.15),p(b,t-.09,h),p(b,t-.07,h+.085),p(a,t+.046,h-.1)],color,3);
  }
 }
 if(!full)return;
 // A broken ring of fir groves and the wet rocks on the riverbank.
 for(let i=0;i<118;i++){
  const a=i*2.4,r=74+rand()*162,x=Math.cos(a)*r,z=70+Math.sin(a)*r;
  if(Math.abs(x-38*Math.sin((z-26)*.023)-12*Math.sin((z-26)*.051))<18)continue;
  for(let k=0;k<4;k++)pine(x+rand()*8,0,z+rand()*8,3+rand()*10);
 }
}
function sprayAndSilk(t){
 for(let tier=0;tier<4;tier++){
  const m=SPIRE_TIERS[tier],z=70-m.r-.3,y=m.top,y2=m.bottom+.13;
  for(let i=0;i<5;i++){
   const x=(i-2.5)*.92;
   material([[x,y,z],[x+.94,y,z],[x*1.17+1.1,y2,z-1.5],[x*1.17,y2,z-1.5]],['#5095ac','#92d2d4','#6bc9dc','#b4ede6','#5caac6'][i],4);
   if(tier)skinFace([[x*1.17,y2,z-1.5],[x*1.17+1.1,y2,z-1.5],[x+.94,y2,70-SPIRE_TIERS[tier-1].r-.3],[x,y2,70-SPIRE_TIERS[tier-1].r-.3]],i%2?'#83dae1':'#54a9c3');
   const drop=(t*12+i*5.7)%(y-y2),d=z-drop*1.5/(y-y2)-.18;
   skinFace([[x,y-drop,d],[x+.24,y-drop,d],[x+.18,y-Math.min(drop+3,y-y2),d-.27]],'#eeffff');
   const lift=.38+.6*Math.sin(t*4+i*7)**2;
   skinFace([[x*1.14-.7,y2,z-1.65],[x*1.14+1.5,y2,z-1.65],[x*1.14+.64,y2+lift,z-1.95]],'#cbf6ee');
  }
  // Pairs of swallowtail pennants. Their roots remain fixed in the ledge.
  for(const side of [-1,1]){
   const x=side*(m.r-1.7),Z=70+(tier%2?-3:2),h=tier===3?8.3:6;
   skinBox(x-.1,y,Z-.1,.2,h,.2,['#6e4226','#cd9947','#ffdb71']);
   const f=(k,b)=>[x+k*.94,y+h-.39-b*(2.6-k*.22)+.29*Math.sin(t*4.3-k)-.18*k,Z+.44*Math.sin(t*4.3-k+side)*k*.55];
   for(let i=0;i<4;i++){
    skinFace([f(i,0),f(i+1,0),f(i+1,i===3?.25:1),f(i,1)],i%2?'#af2f29':'#dc4327');
    if(i===3)skinFace([f(i,.36),f(i+1,1),f(i,1)],'#d34b30');
    skinFace([f(i,.03),f(i+1,.03),f(i+1,.13),f(i,.13)].map(v=>[v[0],v[1],v[2]-.03]),'#ffd47b');
   }
  }
 }
}
const mountainCache=new Map();
// Software-only guard impostors keep distant archers readable without
// sending every shield rim, helmet and seam through the CPU depth sort.
function canvasGuardPatrol(){
 const home=summitHome(),{c,n}=cameraCache;
 for(const g of spireGuards()){
  if(!home.guards[g.i])continue;
  const p=camera([g.x,g.y,g.z]);
  if(p[2]<.4||Math.abs(p[0])*lens()>w*.52*p[2]+lens()||
     Math.abs(p[1])*lens()>h*.53*p[2]+lens()*2)continue;
  const point=(x,y,d=0)=>[g.x+c*x-n*d,g.floor+y,g.z-n*x-c*d];
  const band=(w,v,y,z,col,d)=>skinFace([point(-w,y,d),point(w,y,d),point(v,z,d),point(-v,z,d)],col);
  band(.58,.65,0,1.1,'#262533',0);
  band(.87,.75,.7,2.63,'#b03127',0);
  band(.48,.45,2.63,3.33,'#141e2e',.02);
  band(.63,.32,3.13,3.63,'#ffce7b',.08);
  skinFace([point(0,3.45),point(-.38,4.15),point(.43,4.28)],'#d33225');
  skinFace([point(-.65,2.4,.32),point(.65,2.4,.32),point(.53,1.57,.32),point(0,1.08,.32),point(-.53,1.57,.32)],'#ffc55a');
  skinFace([point(-.47,2.25,.37),point(.47,2.25,.37),point(0,1.41,.37)],'#7e292b');
 }
}
function drawRange(){
 if(menuOpen){
  const p=.132;
  cameraCache={origin:[-7,111,1],c:1,n:0,cp:Math.cos(p),sp:Math.sin(p),cr:1,sr:0};
 }else refreshCamera();
 const t=menuOpen?menuTime:now;
 const full=airlight.active;
 let terrain=null;
 if(camera([0,46,70])[2]>-75&&Math.hypot(cameraCache.origin[0],cameraCache.origin[2]-70)<512){
  if(!mountainCache.has(full)){
   arenaFaces=[];highlands(full);mountainCache.set(full,arenaFaces);
  }
  terrain=mountainCache.get(full);
 }
 arenaFaces=[];
 if(terrain){
  sprayAndSilk(t);
  if(!full)canvasGuardPatrol();else queueStatic('defenders:'+summitHome().guards.map(Number).join(''),[0,46,70],80,()=>spireGuardFaces(summitHome()));
 }
 if(menuOpen){
  if(summitHome().egg)eggFaces(summitHome().egg);
  const depth=Math.max(10.9,16*h/w+1.3),hero={x:-7+depth*.217*w/h,y:111-depth*.344+Math.sin(t*1.65)*.24,z:1+depth,head:-55+Math.sin(t*.48)*4,
   v:22,vy:0,roll:-17+Math.sin(t*1.13)*4,pitch:-6,tuck:false,land:false};
  const last=t-(t%4.5)+.45;
  worldBirdComponent(hero,{L:last,R:last+.04},'flying',false,true,t);
 }else{
  routeFaces();queueEnemyFaces();queueEggCycleFaces();queueFlameFaces();if(viewMode!==0)worldBirdComponent();
 }
 if(full)ctx.clearRect(0,0,w,h);
 if(full)airlight.render(t,terrain,arenaFaces);
 else{
  paintedBackdrop();if(terrain)arenaFaces.push(...terrain);renderSkinFaces();
 }
 if(!menuOpen&&viewMode===0)riderView();
}
function riderView(){
 const r=bankLean*.185+s.roll*rad*.18,bob=Math.sin(now*3.7)*1.15;
 const T=Math.min(w,h)/270;
 ctx.save();ctx.translate(w*.5,h*1.024);ctx.scale(T,T);ctx.rotate(r);
 const fill=(points,col)=>{ctx.beginPath();for(let j=0;j<points.length;j++)ctx[j?'lineTo':'moveTo'](...points[j]);ctx.closePath();ctx.fillStyle=col;ctx.fill()};
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  const age=now-flapTime[side<0?'L':'R'],fold=s.land?.47:s.tuck?.52:s.landingPose?1.05:1-.52*Math.max(0,side*bankLean);
  const tip=i=>{
   const u=clamp((age-i*.008)/.54,0,1);
   return Math.sin(u*6.283)*Math.sin(u*Math.PI)*39+Math.sin(now*2.65+i*.18)*1.2;
  };
  for(let i=13;i>=0;i--){
   let a=i/13,x=12+(25+a*92)*fold,y=-22-Math.sin(a*2.86)*24-tip(i)*a;
   const dx=9+53*a*fold,dy=-6-a*5;
   fill([[dx-5,dy+15],[x-12,y+1],[x,y],[x+3,y+4],[dx+16,dy+8]],['#123647','#163e50','#245369'][i%3]);
   fill([[dx,dy],[x-11,y+1],[x,y],[x-2,y+2]],'#459799');
   fill([[x-14,y+4],[x-12,y+1],[x,y],[x+3,y+4],[x-3,y+7]],i%3?'#f5d391':'#fff4d4');
   fill([[dx-6,dy+9],[(x+dx)*.5-4,(y+dy)*.51],[(x+dx)*.5+3,(y+dy)*.47],[dx+9,dy+6]],i%2?'#29676e':'#438e8c');
  }
  ctx.restore();
 }
 const lean=s.roll*.085,ny=-72+bob+speedMix*8+Math.min(5,s.vy*.15);
 let grad=ctx.createLinearGradient(-12,0,12,0);
 for(const [p,c] of [[0,'#674847'],[.19,'#ae7757'],[.61,'#efcea1'],[1,'#fffad8']])grad.addColorStop(p,c);
 fill([[-17,4],[lean-6,ny],[lean+6,ny],[17,4]],grad);
 for(let i=0;i<5;i++){
  const k=i/5,r=7+7*k,y=ny+12+i*10,x=lean*(1-k);
  fill([[x-r,y-4],[x,y+3],[x+r,y-4],[x,y+7]],'#a8683f47');
 }
 ctx.save();ctx.translate(lean,ny);ctx.rotate(-r*.88);
 fill([[-6,-12],[1,-21],[7,-11],[0,-7]],'#f9bd46');
 fill([[-10,-7],[-6,-13],[5,-14],[10,-8],[8,4],[0,7],[-8,4]],grad);
 for(let side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  fill([[7,-4],[8,-10],[11,-7],[10,-4]],'#1b2833');fill([[8,-8],[10,-8],[9,-7]],'#fff8ce');
  fill([[0,-11],[side*2,-16],[4,-11],[6,-5]],'#fff5d8');
  ctx.restore();
 }
 fill([[-8,1],[0,4],[8,1],[7,7],[0,10],[-7,7]],'#87452c');
 fill([[-8,6],[0,8],[8,6],[8,8],[0,10],[-8,8]],'#ffce6a');
 fill([[0,4],[3,7],[0,11],[-3,7]],'#238b89');
 ctx.restore();
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1);
  ctx.beginPath();ctx.moveTo(lean*side+7,ny+4);ctx.quadraticCurveTo(11,ny*.47,38,-10);
  ctx.strokeStyle='#48282a';ctx.lineWidth=2.2;ctx.stroke();ctx.lineWidth=.64;ctx.strokeStyle='#f5bb62';ctx.stroke();
  fill([[28,-12],[35,-20],[45,-16],[59,5],[39,8]],'#192934');
  fill([[34,-16],[39,-18],[46,-14],[42,-10]],'#aa7950');
  fill([[36,-3],[47,-16],[50,-12],[39,0]],'#f8c773');
  ctx.restore();
 }
 ctx.restore();
}
