// A single 128x128 packed, seamless material map. Local PRNG never consumes
// the simulation's random stream. R: stone, G: meadow, B: bark / water.
function surfaceMap(){
 let seed=718;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const n=128,tex=new Uint8Array(n*n*4),hash=Float32Array.from({length:n*n},rnd);
 function noise(x,y,across,high=across){
  x*=across;y*=high;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
  const u=i&(across-1),v=(i+1)&(across-1),w=(j&(high-1))*n,t=((j+1)&(high-1))*n;
  return (hash[w+u]*(1-a)+hash[w+v]*a)*(1-b)+(hash[t+u]*(1-a)+hash[t+v]*a)*b;
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i/n,y=j/n,k=4*(i+n*j);
  const a=noise(x,y,4),b=noise(x,y,8),c=noise(x,y,16),d=noise(x,y,32),g=rnd();
  let r=noise(x,y+.06*a,8,32),bands=Math.abs(.54*a+.26*b+.13*c+.07*d-.45);
  tex[k]=Math.min(255,Math.max(0,Math.round(4*(.42*a+.3*b+.15*c+.13*r))*43+40*g+35*r+(bands<.025?-62:bands<.05?23:0)));
  tex[k+1]=255*(.35*a+.23*b+.18*c+.10*d+.14*g);
  tex[k+2]=255*(.51*noise(x,y+.03*b,4,64)+.27*r+.22*g);tex[k+3]=255;
 }
 return tex;
}
const alpineSky=new Image();
alpineSky.src='sunrise.webp';
const airlight=(()=>{
 const screen=document.getElementById('world');
 let gl,renderer;
 function initialize(){
  try{
   gl=screen.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false,powerPreference:'default'});
   if(!gl)return;
   renderer=setup(gl);screen.hidden=false;
  }catch(error){console.warn('Using Canvas scenery',error);renderer=null;screen.hidden=true}
 }
 screen.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer=null;screen.hidden=true});
 screen.addEventListener('webglcontextrestored',initialize);
 function setup(g){
  function program(vert,frag){
   const p=g.createProgram();
   for(const [src,t] of [[vert,g.VERTEX_SHADER],[frag,g.FRAGMENT_SHADER]]){
    const sh=g.createShader(t);g.shaderSource(sh,src);g.compileShader(sh);
    if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
    g.attachShader(p,sh);g.deleteShader(sh);
   }
   for(const [i,key] of ['pos','tone','kind'].entries())g.bindAttribLocation(p,i,key);
   g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
   g.useProgram(p);const loc=key=>g.getUniformLocation(p,key);
   g.uniform1i(loc('sky'),0);g.uniform1i(loc('mat'),1);
   const eye=loc('eye'),dir=loc('dir'),zoom=loc('zoom'),time=loc('time'),shadow=loc('shadow');
   return t=>{
    let {origin,c,n,cp,sp}=cameraCache;
    g.useProgram(p);g.uniform3fv(eye,origin);g.uniform4f(dir,c,n,cp,sp);
    g.uniform2f(zoom,2*lens()/w,2*lens()/h);g.uniform1f(time,t%1024);
    g.uniform3f(shadow,s.x,s.y,s.z);
   };
  }
  const vs=`precision highp float;
  attribute vec3 pos; uniform vec3 eye; uniform vec4 dir; uniform vec2 zoom;`;
  const fs=`precision highp float;
  uniform sampler2D mat;uniform vec3 eye; uniform float time;
  const vec3 mist=vec3(.68,.85,.84);`;
  const skyPass=program(vs+`
  varying vec3 ray;
  void main(){
   vec2 p=(pos.xy-vec2(0.,.04))/zoom;
   float z=dir.z+p.y*dir.w;
   ray=vec3(p.x*dir.x+z*dir.y,p.y*dir.z-dir.w,z*dir.x-p.x*dir.y);
   gl_Position=vec4(pos.xy,1.,1.);
  }`,fs+`
  uniform sampler2D sky;
  varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   float az=atan(d.x,d.z+.000001);
   vec2 uv=vec2(1.-abs(fract(.25+az*.159155)*2.-1.),.484-asin(clamp(d.y,-1.,1.))*.96);
   vec3 col=texture2D(sky,clamp(uv,0.,1.)).rgb;
   col=mix(col,vec3(.035,.32,.56),smoothstep(-.05,.77,-uv.y));
   col=mix(col,mist,smoothstep(.81,1.13,uv.y));
   float t=eye.y/max(-d.y,.0001);
   if(t<660.){
    vec2 p=eye.xz+t*d.xz;
    vec3 tex=texture2D(mat,p*.0042).rgb;
    float fine=texture2D(mat,p*.08).g;
    float v=tex.g*.69+fine*.31;
    vec3 land=mix(vec3(.045,.24,.26),vec3(.56,.68,.32),smoothstep(.31,.73,v));
    float dist=length(p-vec2(0.,70.));
    float water=min(abs(p.x-38.*sin((p.y-26.)*.023)-12.*sin((p.y-26.)*.051)),abs(dist-54.)*1.15);
    water+=tex.r*6.-3.;
    vec3 river=mix(vec3(.05,.42,.5),vec3(.36,.80,.75),smoothstep(.0,9.,water))+.11*(fine-.5);
    land=mix(river,land,smoothstep(8.,10.,water));
    land*=.68+.32*smoothstep(35.,53.,length((p-vec2(-23.,49.))*vec2(.85,.87)));
    col=mix(land,col,smoothstep(60.,560.,t));
   }
   gl_FragColor=vec4(col,1.);
  }`);
  const scenePass=program(vs+`
  attribute vec3 tone;attribute float kind;
  varying vec3 color,world;varying float surface,fog;
  void main(){
   vec3 q=pos-eye;
   float a=q.x*dir.y+q.z*dir.x;
   float depth=a*dir.z-q.y*dir.w;
   vec2 screen=vec2(q.x*dir.x-q.z*dir.y,q.y*dir.z+a*dir.w)*zoom;
   gl_Position=vec4(screen.x,screen.y+.04*depth,1.001*depth-.96048,depth);
   color=tone;world=pos;surface=kind;fog=smoothstep(34.,440.,length(q))*(.33+.67*smoothstep(9.,35.,pos.y));
  }`,fs+`
  varying vec3 world,color;varying float surface,fog;
  uniform vec3 shadow;
  void main(){
   vec3 col=color;
   if(surface>.5){
    vec2 p=world.xz;
    if(surface<1.5){
     vec2 stone=vec2((p.x+p.y*.67)*.097,(world.y+.19*p.x)*.083);
     float detail=texture2D(mat,stone).r;
     col*=.71+.54*detail+.14*texture2D(mat,stone*3.).r;
    }else if(surface<2.5){
     float patch=texture2D(mat,p*.105).g;
     col*=.72+.39*patch+.18*texture2D(mat,p*.61).g;
     col+=vec3(.08,.04,-.03)*smoothstep(.52,.65,patch);
    }else if(surface<3.5){
     col*=.64+.72*texture2D(mat,vec2((p.x+p.y)*.24,world.y*.27+.034*p.x)).b;
    }else if(surface<4.5){
     float a=texture2D(mat,vec2((world.y+time*12.)*.045,world.x*.17)).b;
     col=mix(col,vec3(.9,1.,1.),smoothstep(.41,.81,a));
    }
    if(surface>1.5&&surface<3.5){
     float height=shadow.y-world.y;
     if(height>0.&&height<26.){
      float shape=length((p-shadow.xz+height*vec2(.21,.18))*vec2(.41,.67));
      col*=1.-.34*(1.-smoothstep(.3,1.4+height*.06,shape))*(1.-height/26.);
     }
    }
   }
   gl_FragColor=vec4(mix(col,mist,fog),1.);
  }`);
  // Static summit geometry stays resident. Moving meshes share a streaming buffer.
  const tri=g.createBuffer(),fixed=g.createBuffer(),moving=g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER,tri);
  g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
  function tex(slot){
   g.activeTexture(g.TEXTURE0+slot);
   const id=g.createTexture();g.bindTexture(g.TEXTURE_2D,id);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);return id;
  }
  tex(0);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
  for(const axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,axis,g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([124,194,219,255]));
  const upload=()=>{if(!g.isContextLost()&&alpineSky.naturalWidth){
   g.activeTexture(g.TEXTURE0);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,alpineSky)
  }};
  if(alpineSky.complete)upload();else alpineSky.addEventListener('load',upload,{once:true});
  tex(1);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,128,128,0,g.RGBA,g.UNSIGNED_BYTE,surfaceMap());
  g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  const colors=new Map();let batch=new Float32Array(65536),baked=0;
  function pack(list){
   let n=0;
   for(const face of list){
    const {fill,vertices:v}=face;
    let c=colors.get(fill);
    if(!c){
     const rgb=parseInt(fill.slice(1,7),16);
     c=[(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255];
     if(colors.size<1536)colors.set(fill,c);
    }
    if(n+21*v.length>batch.length){const bigger=new Float32Array(Math.max(2*batch.length,n+21*v.length));bigger.set(batch);batch=bigger}
    for(let i=1;i<v.length-1;i++)for(let k=0;k<3;k++){
     const a=v[k===0?0:i+k-1];
     batch[n++]=a[0];batch[n++]=a[1];batch[n++]=a[2];
     batch[n++]=c[0];batch[n++]=c[1];batch[n++]=c[2];batch[n++]=face.material||0;
    }
   }
   return batch.subarray(0,n);
  }
  function draw(count){
   if(!count)return;
   g.vertexAttribPointer(0,3,g.FLOAT,false,28,0);g.vertexAttribPointer(1,3,g.FLOAT,false,28,12);g.vertexAttribPointer(2,1,g.FLOAT,false,28,24);
   g.drawArrays(g.TRIANGLES,0,count);
  }
  g.enableVertexAttribArray(0);g.depthFunc(g.LEQUAL);
  return (t,terrain,actors)=>{
   g.viewport(0,0,screen.width,screen.height);g.clear(g.DEPTH_BUFFER_BIT);
   skyPass(t);g.disable(g.DEPTH_TEST);g.disableVertexAttribArray(1);g.disableVertexAttribArray(2);
   g.bindBuffer(g.ARRAY_BUFFER,tri);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.drawArrays(g.TRIANGLES,0,3);
   scenePass(t);g.enable(g.DEPTH_TEST);g.enableVertexAttribArray(1);g.enableVertexAttribArray(2);
   if(terrain){
    g.bindBuffer(g.ARRAY_BUFFER,fixed);
    if(!baked){let a=pack(terrain);baked=a.length/7;g.bufferData(g.ARRAY_BUFFER,a,g.STATIC_DRAW);batch=new Float32Array(65536)}
    draw(baked);
   }
   const a=pack(actors);
   if(a.length){g.bindBuffer(g.ARRAY_BUFFER,moving);g.bufferData(g.ARRAY_BUFFER,a,g.STREAM_DRAW);draw(a.length/7)}
  };
 }
 initialize();
 return {get active(){return !!renderer},render(t,terrain,actors){renderer(t,terrain,actors)},resize(){screen.width=canvas.width;screen.height=canvas.height}};
})();

// Cylindrical panorama, mirrored at the two world seams. Draw the
// reverse view in a flipped context so each strip keeps the correct handedness.
let cachedSky=null;
function paintedBackdrop(){
 if(!alpineSky.naturalWidth){skyline();return}
 const {c,n,cp,sp}=cameraCache,f=lens(),pitch=Math.atan2(sp,cp),yaw=Math.atan2(n,c);
 const width=alpineSky.naturalWidth,height=alpineSky.naturalHeight,step=quality?14:24;
 if(!cachedSky||cachedSky.width!==canvas.width||cachedSky.height!==canvas.height){
  cachedSky=document.createElement('canvas');cachedSky.width=canvas.width;cachedSky.height=canvas.height;
 }
 const key=[yaw,pitch,f,cameraCache.origin[1]].join(',');
 if(cachedSky.key!==key){
  const bg=cachedSky.getContext('2d',{alpha:false});bg.setTransform(dpr,0,0,dpr,0,0);
  bg.fillStyle='#0d83af';bg.fillRect(0,0,w,h);
  const left=h*.48-f*(.484/.96+pitch);
  const scale=f/.96;
  // Panorama sampling is anchored to compass bearings, even on low quality.
  for(let x=0;x<w;x+=step){
   const az0=Math.atan2((x-w*.5)/f,Math.max(.62,cp)),az1=Math.atan2((x+step-w*.5)/f,Math.max(.62,cp));
   const q=(.25+(yaw+(az0+az1)*.5)/(2*Math.PI)+2)%1;
   const u=1-Math.abs(q*2-1),sw=width*(az1-az0)/Math.PI;
   const sx=clamp(u*width-sw/2,0,width-sw);
   if(q>.5){bg.save();bg.translate(x+step+.5,0);bg.scale(-1,1)}
   bg.drawImage(alpineSky,sx,0,sw,height,q>.5?0:x,left,step+.5,scale+1);
   if(q>.5)bg.restore();
  }
  bg.fillStyle='#91dad2';bg.fillRect(0,left+scale,w,h*3);
  const horizon=h*.48-f*Math.tan(pitch),alt=cameraCache.origin[1];
  const ground=bg.createLinearGradient(0,horizon+f*alt/480,0,horizon+f*alt/100);
  ground.addColorStop(0,'#94cfc700');ground.addColorStop(.55,'#58a699b0');ground.addColorStop(1,'#538672');
  bg.fillStyle=ground;bg.fillRect(0,0,w,h);
  cachedSky.key=key;
 }
 ctx.drawImage(cachedSky,0,0,w,h);
}
