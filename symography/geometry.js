(function(root){
const G={};
G.distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
G.pegs=function(line,settings){
 const len=G.distance(line.a,line.b), n=settings.pegMode==='count'?Math.max(1,Number.isInteger(line.divisions)?line.divisions:settings.divisions):Math.floor((len+0.00001)/settings.spacing);
 const out=[];for(let i=0;i<=n;i++){let t=settings.pegMode==='count'?i/n:Math.min(1,i*settings.spacing/len);if(!Number.isFinite(t))t=0;out.push({x:line.a.x+(line.b.x-line.a.x)*t,y:line.a.y+(line.b.y-line.a.y)*t});}return out;
};
G.allPegs=function(lines,s){const points=[], byLine={};for(const l of lines){byLine[l.id]=G.pegs(l,s).map(p=>{let q=points.find(q=>G.distance(p,q)<0.05);if(!q){q={...p,id:points.length+1};points.push(q)}return q})}return {points,byLine}};
G.threads=function(pair,byLine){const a=byLine[pair.a]||[],b=byLine[pair.b]||[],n=Math.min(a.length,b.length);return Array.from({length:n},(_,i)=>{const t=n===1?0:i/(n-1);return [a[Math.round(t*(a.length-1))],b[Math.round((pair.reverse?1-t:t)*(b.length-1))]]}).filter(([a,b])=>a.id!==b.id)};
G.segDist=function(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t)};
G.bounds=function(lines,s){let {points}=G.allPegs(lines,s);const r=s.railWidth/2,pr=s.pegDiameter/2+(s.reinforce?.45:0);let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;function add(p,d){minX=Math.min(minX,p.x-d);minY=Math.min(minY,p.y-d);maxX=Math.max(maxX,p.x+d);maxY=Math.max(maxY,p.y+d)}for(const l of lines){add(l.a,r);add(l.b,r)}for(const p of points)add(p,pr);return {minX,minY,maxX,maxY}};
G.validate=function(lines,s){let errors=[],warnings=[];if(!lines.length){errors.push('Draw at least one support line.');return {errors,warnings}}const b=G.bounds(lines,s),{points}=G.allPegs(lines,s);if(b.minX<0||b.minY<0||b.maxX>s.width||b.maxY>s.depth)errors.push('Support or peg extends beyond the build plate.');if(s.baseThickness+s.pegHeight>s.maxZ)errors.push('Print exceeds printer height.');if(s.railWidth<s.pegDiameter+(s.reinforce?.9:0)+.8)errors.push('Increase rail width to support the pegs.');if(s.pegDiameter<1.6)warnings.push('Thin pegs may break during stringing.');if(points.some((p,i)=>points.slice(i+1).some(q=>G.distance(p,q)<s.pegDiameter+.5)))warnings.push('Some pegs are close together and may merge.');let groups=lines.map(l=>[l]);for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){if(groups[i].some(a=>groups[j].some(b=>G.intersect(a,b,s.railWidth)))){groups[i].push(...groups[j]);groups.splice(j--,1);i=-1;break}if(i===-1)break}if(groups.length>1&&s.baseStyle==='rails')warnings.push('Disconnected rails print as separate pieces; choose solid base to join them.');return {errors,warnings}};
G.intersect=function(a,b,r){function cross(p,q,t){return(q.x-p.x)*(t.y-p.y)-(q.y-p.y)*(t.x-p.x)}const within=(x,a,b)=>x>=Math.min(a,b)&&x<=Math.max(a,b);let c=cross(a.a,a.b,b.a),d=cross(a.a,a.b,b.b),e=cross(b.a,b.b,a.a),f=cross(b.a,b.b,a.b);if(c*d<0&&e*f<0)return true;return Math.min(G.segDist(a.a,b.a,b.b),G.segDist(a.b,b.a,b.b),G.segDist(b.a,a.a,a.b),G.segDist(b.b,a.a,a.b))<r};
// Corner gussets are triangular webs between the centre lines of adjoining rails.
// Find shared ends, T junctions and true intersections, even in Advanced mode.
G.gussets=function(lines,s){
 if(s.gussets===false||s.baseStyle==='solid'||lines.length<2)return [];
 const nodes=[],eps=.06,clamp=t=>Math.max(0,Math.min(1,t)),cross=(a,b)=>a.x*b.y-a.y*b.x,sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
 const add=p=>{if(!nodes.some(q=>G.distance(p,q)<eps))nodes.push(p)};
 for(const l of lines){add(l.a);add(l.b)}
 for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
  const a=lines[i],b=lines[j],r=sub(a.b,a.a),v=sub(b.b,b.a),d=cross(r,v),q=sub(b.a,a.a);
  if(Math.abs(d)<1e-8)continue;
  const t=cross(q,v)/d,u=cross(q,r)/d;
  if(t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8)add({x:a.a.x+r.x*clamp(t),y:a.a.y+r.y*clamp(t)});
 }
 const triangles=[];
 for(const p of nodes){
  const arms=[];
  for(const l of lines){if(G.segDist(p,l.a,l.b)>eps)continue;
   for(const end of [l.a,l.b]){
    const len=G.distance(p,end);if(len<.3)continue;
    const u={x:(end.x-p.x)/len,y:(end.y-p.y)/len},angle=Math.atan2(u.y,u.x);
    const reach=Math.min(len*.48,s.railWidth*2.5,22);
    const old=arms.find(a=>Math.abs(a.u.x-u.x)<.015&&Math.abs(a.u.y-u.y)<.015);
    if(old){old.reach=Math.max(old.reach,reach)}else arms.push({u,angle,reach});
   }
  }
  arms.sort((a,b)=>a.angle-b.angle);
  for(let i=0;i<arms.length;i++){
   const a=arms[i],b=arms[(i+1)%arms.length],gap=(b.angle-a.angle+Math.PI*2)%(Math.PI*2);
   if(gap<.15||gap>Math.PI-.17)continue;
   if(Math.min(a.reach,b.reach)<s.railWidth*.55)continue;
   triangles.push([p,{x:p.x+a.u.x*a.reach,y:p.y+a.u.y*a.reach},{x:p.x+b.u.x*b.reach,y:p.y+b.u.y*b.reach}]);
  }
 }
 return triangles;
};
G.insideTriangle=function(p,t){const [a,b,c]=t,side=(u,v)=>(v.x-u.x)*(p.y-u.y)-(v.y-u.y)*(p.x-u.x),x=side(a,b),y=side(b,c),z=side(c,a);return (x>=-1e-8&&y>=-1e-8&&z>=-1e-8)||(x<=1e-8&&y<=1e-8&&z<=1e-8)};
G.rootProfile=function(s){
 if(!s.reinforce||s.pegHeight<=1)return [];
 const rad=s.pegDiameter/2;
 if(s.gussets===false)return [{height:1,reach:rad+.45,collar:rad+.45,fin:0}];
 // Three descending cross-section steps approximate tapered vertical gussets.
 const h=Math.min(2.1,s.pegHeight*.38),reach=Math.max(rad+.45,Math.min(s.railWidth/2-.12,rad+1.45));
 return [0,1,2].map(i=>({height:h*(i+1)/3,reach:rad+(reach-rad)*(1-i/3),collar:rad+.38*(1-i/3),fin:Math.max(.45,Math.min(.75,rad*.65))}));
};
G.mesh=function(lines,s,step=.4){
 const validation=G.validate(lines,s);if(validation.errors.length)throw Error(validation.errors.join(' '));
 const b=G.bounds(lines,s),{points}=G.allPegs(lines,s),ox=Math.floor(b.minX/step)*step,oy=Math.floor(b.minY/step)*step,w=Math.ceil((b.maxX-ox)/step),h=Math.ceil((b.maxY-oy)/step),size=w*h;
 if(size>1800000)throw Error('Build area too large for this export resolution.');
 const rail=new Uint8Array(size),shaft=new Uint8Array(size),profile=G.rootProfile(s),roots=profile.map(()=>new Uint8Array(size));
 function paint(mask,minx,miny,maxx,maxy,test){for(let y=Math.max(0,Math.floor((miny-oy)/step));y<Math.min(h,Math.ceil((maxy-oy)/step));y++)for(let x=Math.max(0,Math.floor((minx-ox)/step));x<Math.min(w,Math.ceil((maxx-ox)/step));x++){let p={x:ox+(x+.5)*step,y:oy+(y+.5)*step};if(test(p))mask[y*w+x]=1}}
 const r=s.railWidth/2,rad=s.pegDiameter/2;
 if(s.baseStyle==='solid')rail.fill(1);else for(const l of lines)paint(rail,Math.min(l.a.x,l.b.x)-r,Math.min(l.a.y,l.b.y)-r,Math.max(l.a.x,l.b.x)+r,Math.max(l.a.y,l.b.y)+r,p=>G.segDist(p,l.a,l.b)<=r);
 for(const t of G.gussets(lines,s)){const xs=t.map(p=>p.x),ys=t.map(p=>p.y);paint(rail,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),p=>G.insideTriangle(p,t))}
 for(const p of points){
  paint(shaft,p.x-rad,p.y-rad,p.x+rad,p.y+rad,q=>G.distance(p,q)<=rad);
  profile.forEach((f,i)=>paint(roots[i],p.x-f.reach,p.y-f.reach,p.x+f.reach,p.y+f.reach,q=>{let dx=Math.abs(q.x-p.x),dy=Math.abs(q.y-p.y),d=Math.hypot(dx,dy);return d<=f.collar||d<=f.reach&&(dx<=f.fin||dy<=f.fin)}));
 }
 function fix(m){let changed;do{changed=false;for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){let i=y*w+x,a=m[i],b=m[i+1],c=m[i+w],d=m[i+w+1];if(a&&d&&!b&&!c){m[i+1]=1;changed=true}else if(b&&c&&!a&&!d){m[i]=1;changed=true}}}while(changed)}
 fix(shaft);
 // Every layer is a subset of its support beneath, preventing floating ribs.
 let above=shaft;for(let k=roots.length-1;k>=0;k--){const m=roots[k];for(let i=0;i<size;i++)if(above[i])m[i]=1;fix(m);above=m}
 for(let i=0;i<size;i++)if(above[i])rail[i]=1;fix(rail);
 const z=[0,s.baseThickness], masks=[rail];profile.forEach((f,i)=>{z.push(s.baseThickness+f.height);masks.push(roots[i])});z.push(s.baseThickness+s.pegHeight);masks.push(shaft);
 let triangles=[];const v=(x,y,k)=>[ox+x*step,oy+y*step,z[k]],quad=(a,b,c,d)=>triangles.push([a,b,c],[a,c,d]);
 for(let k=0;k<masks.length;k++){const m=masks[k],below=masks[k-1],above=masks[k+1];for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;if(!m[i])continue;let a=v(x,y,k),b=v(x+1,y,k),c=v(x+1,y+1,k),d=v(x,y+1,k),A=v(x,y,k+1),B=v(x+1,y,k+1),C=v(x+1,y+1,k+1),D=v(x,y+1,k+1);
 if(!below||!below[i])quad(a,d,c,b);if(!above||!above[i])quad(A,B,C,D);
 if(y===0||!m[i-w])quad(a,b,B,A);if(x===w-1||!m[i+1])quad(b,c,C,B);if(y===h-1||!m[i+w])quad(c,d,D,C);if(x===0||!m[i-1])quad(d,a,A,D);
 }}
 return triangles;
};
G.stl=function(tris){const buf=new ArrayBuffer(84+tris.length*50),dv=new DataView(buf);new Uint8Array(buf).set(new TextEncoder().encode('Symography Studio | printable support and pegs | mm'));dv.setUint32(80,tris.length,true);let off=84;for(const t of tris){const [a,b,c]=t,u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(const x of [...n.map(x=>x/l),...a,...b,...c]){dv.setFloat32(off,x,true);off+=4}dv.setUint16(off,0,true);off+=2}return buf};
if(typeof module!=='undefined')module.exports=G;else root.Geo=G;
})(globalThis);
