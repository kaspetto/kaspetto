(function(root){
const G=typeof module!=='undefined'?require('./geometry.js'):root.Geo;
const C={};
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}), cross=(a,b)=>a.x*b.y-a.y*b.x;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const clamp=t=>Math.min(1,Math.max(0,t));
function project(p,l){const v=sub(l.b,l.a),w=sub(p,l.a);return clamp((v.x*w.x+v.y*w.y)/(v.x*v.x+v.y*v.y||1));}
C.project=(p,l)=>lerp(l.a,l.b,project(p,l));
C.network=function(raw,density){
 const cuts=raw.map(()=>[0,1]),eps=.00001;
 const add=(i,t)=>{if(t>=-eps&&t<=1+eps)cuts[i].push(clamp(t))};
 for(let i=0;i<raw.length;i++)for(let j=i+1;j<raw.length;j++){
  const a=raw[i],b=raw[j],r=sub(a.b,a.a),s=sub(b.b,b.a),q=sub(b.a,a.a),d=cross(r,s);
  if(Math.abs(d)>eps){const t=cross(q,s)/d,u=cross(q,r)/d;if(t>=-eps&&t<=1+eps&&u>=-eps&&u<=1+eps){add(i,t);add(j,u)}}
  else if(Math.abs(cross(q,r))<eps){for(const p of [b.a,b.b])if(G.segDist(p,a.a,a.b)<.001)add(i,project(p,a));for(const p of [a.a,a.b])if(G.segDist(p,b.a,b.b)<.001)add(j,project(p,b));}
 }
 const nodes=[], edges=[],seen=new Set();
 function get(p){let n=nodes.find(n=>G.distance(n.p,p)<.0001);if(!n){n={id:nodes.length,p,edges:[]};nodes.push(n)}return n}
 for(let i=0;i<raw.length;i++){const ts=cuts[i].sort((a,b)=>a-b).filter((t,j,a)=>j===0||t-a[j-1]>eps);for(let j=1;j<ts.length;j++){
  const a=get(lerp(raw[i].a,raw[i].b,ts[j-1])),b=get(lerp(raw[i].a,raw[i].b,ts[j]));if(a===b)continue;const key=[a.id,b.id].sort((x,y)=>x-y).join(':');if(seen.has(key))continue;seen.add(key);
  const e={id:edges.length+1,a:a.p,b:b.p,divisions:Math.max(1,Math.min(density-1,Math.floor(G.distance(a.p,b.p)/3.3))),start:a.id,end:b.id};edges.push(e);a.edges.push(e);b.edges.push(e);
 }}
 const pairs=[];for(const n of nodes)for(let i=0;i<n.edges.length;i++)for(let j=i+1;j<n.edges.length;j++){
  const a=n.edges[i],b=n.edges[j];pairs.push({id:pairs.length+1,a:a.id,b:b.id,reverse:(a.start===n.id)===(b.start===n.id),node:n.id});
 }
 return {lines:edges,pairs,nodes};
};
C.settings=(width,depth,density)=>({width,depth,maxZ:180,pegMode:'count',divisions:density,railWidth:5.4,baseThickness:2.4,pegDiameter:2.2,pegHeight:7,reinforce:true,gussets:true,baseStyle:'rails'});
C.design=function(raw,width,depth,density){const net=C.network(raw,density),settings=C.settings(width,depth,density),{points,byLine}=G.allPegs(net.lines,settings),threads=net.pairs.map(p=>({pair:p,threads:G.threads(p,byLine)}));
 // Disconnected pieces use one backing so the entire drawing stays together.
 if(net.lines.length&&G.validate(net.lines,settings).warnings.some(w=>w.includes('Disconnected rails')))settings.baseStyle='solid';
 return {...net,settings,points,threads};
};
if(typeof module!=='undefined')module.exports=C;else root.ChildGeo=C;
})(globalThis);
