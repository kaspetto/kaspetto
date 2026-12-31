// Shared world mesh builder and software renderer.
let arenaFaces=[];
function skinFace(vertices,fill,edge=null){arenaFaces.push({vertices,fill,edge});}
function skinBox(x,y,z,dx,dy,dz,palette){
 const v=[[x,y,z],[x+dx,y,z],[x+dx,y,z+dz],[x,y,z+dz],[x,y+dy,z],[x+dx,y+dy,z],[x+dx,y+dy,z+dz],[x,y+dy,z+dz]];
 for(let i=0;i<4;i++)skinFace([v[i],v[(i+1)%4],v[(i+1)%4+4],v[i+4]],palette[i%2]);
 skinFace(v.slice(4),palette[2]);skinFace(v.slice(0,4).reverse(),palette[1]);
}
function skinRing(x,y,z,r,n=16,phase=0){return Array.from({length:n},(_,i)=>[x+Math.cos(i*2*Math.PI/n+phase)*r,y,z+Math.sin(i*2*Math.PI/n+phase)*r]);}
function ringSides(a,b,palette,edge=null){for(let i=0;i<a.length;i++){let j=(i+1)%a.length;skinFace([a[i],a[j],b[j],b[i]],palette[i%palette.length],edge);}}
function clipSkin(vertices,near=1.2){
 let out=[];for(let i=0;i<vertices.length;i++){let a=vertices[i],b=vertices[(i+1)%vertices.length],ai=a[2]>=near,bi=b[2]>=near;if(ai)out.push(a);if(ai!==bi){let t=(near-a[2])/(b[2]-a[2]);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}return out;
}
function renderSkinFaces(){
 const visible=[],[ox,oy,oz]=cameraCache.origin,focal=lens();
 for(const f of arenaFaces){
  const plane=f.plane;
  if(plane&&plane[0]*ox+plane[1]*oy+plane[2]*oz<plane[3])continue;
  const first=f.vertices[0],dz=(first[0]-ox)*cameraCache.n+(first[2]-oz)*cameraCache.c;
  const dy=first[1]-oy,z0=dz*cameraCache.cp-dy*cameraCache.sp;
  const bound=f.bound??(f.bound=f.vertices.reduce((max,v)=>Math.max(max,Math.abs(v[0]-first[0])+Math.abs(v[1]-first[1])+Math.abs(v[2]-first[2])),0));
  if(z0+bound<1.2||Math.abs(dy*cameraCache.cp+dz*cameraCache.sp)>bound+(z0+bound)*.55*h/focal+5||
    Math.abs((first[0]-ox)*cameraCache.c-(first[2]-oz)*cameraCache.n)>bound+(z0+bound)*.51*w/focal+5)continue;
  const raw=f.vertices.map(camera);
  let near=Infinity,far=-Infinity,depth=0;
  for(const q of raw){near=Math.min(near,q[2]);far=Math.max(far,q[2]);depth+=q[2]}
  if(far<1.2)continue;
  const v=near<1.2?clipSkin(raw):raw;
  if(v.length<3)continue;
  let mask=15;
  for(const q of v){
   q[0]=w*.5+q[0]*focal/q[2];q[1]=h*.48-q[1]*focal/q[2];
   mask&=(q[0]<-5?1:q[0]>w+5?2:0)|(q[1]<-5?4:q[1]>h+5?8:0);
  }
  if(!mask)visible.push({p:v,fill:f.fill,edge:f.edge,depth:depth/raw.length});
 }
 visible.sort((a,b)=>b.depth-a.depth);
 for(let f of visible){ctx.beginPath();ctx.moveTo(f.p[0][0],f.p[0][1]);for(let i=1;i<f.p.length;i++)ctx.lineTo(f.p[i][0],f.p[i][1]);ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();if(f.edge||quality===2){ctx.strokeStyle=f.edge||f.fill;ctx.lineWidth=.64;ctx.stroke();}}
}
const skinCache=new Map();
function queueStatic(key,center,radius,build){
 const c=camera(center);
 if(c[2]<-radius)return;
 if(c[2]>radius&&Math.abs(c[0])>c[2]*(w/Math.min(w,h))*.65+radius*2)return;
 let faces=skinCache.get(key);
 if(!faces){const hold=arenaFaces;arenaFaces=[];build();faces=arenaFaces;arenaFaces=hold;skinCache.set(key,faces);if(skinCache.size>4)skinCache.delete(skinCache.keys().next().value);}
 arenaFaces.push(...faces);
}
function texturedArenaWorld(){
 drawRange();if(menuOpen)return;
 // The landing ring is rendered with the scene, so it can't appear over the bird.
 let cx=SPIRE.x,cz=SPIRE.z;
 let label=camera([cx,SPIRE.top+4,SPIRE.z]);if(flightData&&viewMode===0&&label[2]>1.2){let pt=project(label);ctx.fillStyle='#fff2ba';ctx.strokeStyle='#66563b';ctx.lineWidth=3;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.strokeText('SUMMIT NEST',pt[0],pt[1]);ctx.fillText('SUMMIT NEST',pt[0],pt[1]);ctx.textAlign='start';}
 if(!flightData)return;
 // Do not paint a horizon line across solid terrain. The reticle remains.
 line([w/2-11,h*.48],[w/2-4,h*.48],'#fff');line([w/2+4,h*.48],[w/2+11,h*.48],'#fff');line([w/2,h*.48-8],[w/2,h*.48-3],'#fff');
}
