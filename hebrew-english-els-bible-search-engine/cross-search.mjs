import {visitMatches,plan} from './engine.mjs';
export const CHUNK=16384;
const STRIDE=3,OWNER_BASE=2**27;
// Each record stores term index, start and signed skip, in 12 bytes. No fixed display-row cap.
class Packed{
 constructor(){this.chunks=[];this.count=0;}
 push(t,s,d){const i=this.count++;if(i%CHUNK===0)this.chunks.push(new Int32Array(CHUNK*STRIDE));this.set(i,t,s,d);return i;}
 get(i){const a=this.chunks[Math.floor(i/CHUNK)],p=(i%CHUNK)*STRIDE;return [a[p],a[p+1],a[p+2]];}
 set(i,t,s,d){const a=this.chunks[Math.floor(i/CHUNK)],p=(i%CHUNK)*STRIDE;a[p]=t;a[p+1]=s;a[p+2]=d;}
 swap(a,b){if(a===b)return;const x=this.get(a),y=this.get(b);this.set(a,...y);this.set(b,...x);}
 trim(n){this.count=n;this.chunks.length=Math.ceil(n/CHUNK);}
}
export function unpackMatch(group,index,terms){
 const a=group.chunks[Math.floor(index/CHUNK)],p=(index%CHUNK)*STRIDE,code=a[p],termIndex=code%terms.length,start=a[p+1],skip=a[p+2],t=terms[termIndex];
 return {term:t.join(''),termIndex,start,skip,positions:Array.from({length:t.length},(_,i)=>start+i*skip),crossing:code>=terms.length};
}
// All streams of a single edition share source offsets. Duplicate reports of the same
// physical occurrence (e.g. ELS and initials) cannot create a crossing by themselves.
export function searchEdition(streams,terms,min,max,direction='both',onProgress=()=>{},maxCandidates=6000000){
 for(const s of streams)plan(s.letters.length,terms,min,max,direction);
 const srcLen=streams.reduce((m,s)=>Math.max(m,(s.offsets.at(-1)??0)+1),0);
 const owners=new Int32Array(srcLen),groups=streams.map(s=>({stream:s.stream,packed:new Packed(),rawCount:0}));
 let rawTotal=0;
 function sameOccurrence(t,start,d,si,owner){
   const oi=Math.floor(owner/OWNER_BASE)-1,ri=owner%OWNER_BASE-1;
   const [ot,os,od]=groups[oi].packed.get(ri);
   if(t!==ot)return false;const length=terms[t].length,a=streams[si].offsets,b=streams[oi].offsets;
   let equal=true,reverse=true;
   for(let j=0;j<length;j++){const x=a[start+j*d];if(x!==b[os+j*od])equal=false;if(x!==b[os+(length-1-j)*od])reverse=false;if(!equal&&!reverse)return false;}
   return equal||reverse;
 }
 for(let si=0;si<streams.length;si++){
   const s=streams[si],g=groups[si];onProgress({phase:'scan',stream:s.stream,index:si+1,total:streams.length});
   visitMatches(s.letters,terms,min,max,direction,(t,start,d)=>{
     if(++rawTotal>maxCandidates)throw Error('This search exceeds the mobile safety limit of 6 million candidate hits in one edition. Use a longer search term or reduce the maximum skip.');
     const idx=g.packed.push(t,start,d),ownerCode=(si+1)*OWNER_BASE+idx+1;g.rawCount++;
     for(let j=0;j<terms[t].length;j++){const p=s.offsets[start+j*d],owner=owners[p];if(!owner)owners[p]=ownerCode;else if(owner>0&&!sameOccurrence(t,start,d,si,owner))owners[p]=-1;}
   });
 }
 // Crossing flags and one-skip filtering come from the complete set, never from a displayed subset.
 const mask=new Uint8Array(srcLen);for(let p=0;p<srcLen;p++)mask[p]=owners[p]===-1?2:owners[p]>0?1:0;
 const out=[];
 for(let si=0;si<streams.length;si++){
   const s=streams[si],g=groups[si],p=g.packed,byTerm=terms.map(()=>0);let n=0,hiddenOne=0,crossings=0;
   onProgress({phase:'filter',stream:s.stream,index:si+1,total:streams.length});
   for(let i=0;i<p.count;i++){
     const [t,start,d]=p.get(i);let crossed=false;
     for(let j=0;j<terms[t].length;j++)if(mask[s.offsets[start+j*d]]===2){crossed=true;break;}
     if(Math.abs(d)===1&&!crossed){hiddenOne++;continue;}
     p.set(n++,t+(crossed?terms.length:0),start,d);byTerm[t]++;if(crossed)crossings++;
   }
   p.trim(n);
   // Crossings first, with all other qualifying hits still accessible through pagination.
   let left=0,right=n-1;while(left<right){while(left<right&&p.get(left)[0]>=terms.length)left++;while(left<right&&p.get(right)[0]<terms.length)right--;if(left<right){p.swap(left,right);left++;right--;}}
   out.push({stream:s.stream,chunks:p.chunks,count:n,rawCount:g.rawCount,byTerm,hiddenOne,crossings});
 }
 return {groups:out,mask};
}

// Rebuild crossing flags from existing retained non-one-skip records, without scanning text.
export function filterEdition(groups,terms,onProgress=()=>{}){
 const streams=groups.map(g=>({stream:g.stream,offsets:g.offsets}));
 const owners=new Int32Array(streams.reduce((m,s)=>Math.max(m,(s.offsets.at(-1)??0)+1),0));
 const packed=groups.map(()=>new Packed()),removed=groups.map(()=>0);
 function same(t,s,d,si,owner){
  const oi=Math.floor(owner/OWNER_BASE)-1,ri=owner%OWNER_BASE-1,[ot,os,od]=packed[oi].get(ri);
  if(t!==ot)return false;
  const a=streams[si].offsets,b=streams[oi].offsets,len=terms[t].length;
  let equal=true,reverse=true;
  for(let j=0;j<len;j++){const x=a[s+j*d];if(x!==b[os+j*od])equal=false;if(x!==b[os+(len-1-j)*od])reverse=false;if(!equal&&!reverse)return false;}
  return equal||reverse;
 }
 for(let si=0;si<groups.length;si++){
  const g=groups[si],p=packed[si],offsets=streams[si].offsets;onProgress({phase:'filter',stream:g.stream,index:si+1,total:groups.length});
  for(let i=0;i<g.count;i++){
   const a=g.chunks[Math.floor(i/CHUNK)],j=(i%CHUNK)*STRIDE,t=a[j]%terms.length,s=a[j+1],d=a[j+2];
   if(Math.abs(d)===1){removed[si]++;continue;}
   const idx=p.push(t,s,d),code=(si+1)*OWNER_BASE+idx+1;
   for(let k=0;k<terms[t].length;k++){const pos=offsets[s+k*d],o=owners[pos];if(!o)owners[pos]=code;else if(o>0&&!same(t,s,d,si,o))owners[pos]=-1;}
  }
 }
 const mask=new Uint8Array(owners.length);for(let i=0;i<owners.length;i++)mask[i]=owners[i]<0?2:owners[i]>0?1:0;
 return {mask,groups:groups.map((g,si)=>{
  const p=packed[si],byTerm=terms.map(()=>0),offsets=streams[si].offsets;let crossings=0;
  for(let i=0;i<p.count;i++){const [t,s,d]=p.get(i);let cross=false;for(let j=0;j<terms[t].length;j++)if(mask[offsets[s+j*d]]===2){cross=true;break;}p.set(i,t+(cross?terms.length:0),s,d);byTerm[t]++;if(cross)crossings++;}
  let l=0,r=p.count-1;while(l<r){while(l<r&&p.get(l)[0]>=terms.length)l++;while(l<r&&p.get(r)[0]<terms.length)r--;if(l<r){p.swap(l,r);l++;r--;}}
  return {stream:g.stream,chunks:p.chunks,count:p.count,rawCount:g.rawCount,byTerm,hiddenOne:g.hiddenOne,crossings,removedOne:removed[si]};
 })};
}
