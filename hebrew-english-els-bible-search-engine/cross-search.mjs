import {visitMatches,plan} from './engine.mjs?rev=partial-results-1';
export const CHUNK=16384;
const STRIDE=3,OWNER_BASE=2**27;
export const RANK_BASE=OWNER_BASE;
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
 return {term:t.join(''),termIndex,start,skip,positions:Array.from({length:t.length},(_,i)=>start+i*skip),crossing:code>=terms.length,crossingCount:group.scores?.[index]??0};
}
// All streams of a single edition share source offsets. Duplicate reports of the same
// physical occurrence (e.g. ELS and initials) cannot create a crossing by themselves.
export function searchEdition(streams,terms,min,max,direction='both',onProgress=()=>{},maxCandidates=6000000,limits={}){
 for(const s of streams)plan(s.letters.length,terms,min,max,direction);
 const srcLen=streams.reduce((m,s)=>Math.max(m,(s.offsets.at(-1)??0)+1),0);
 const owners=new Int32Array(srcLen),groups=streams.map(s=>({stream:s.stream,packed:new Packed(),rawCount:0}));
 let rawTotal=0,rawPostings=0,workUpper=0,partial=null;const degree=new Uint32Array(srcLen),maxPostings=limits.maxPostings??24000000,maxVisits=limits.maxVisits??250000000;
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
     const length=terms[t].length;let extraWork=0;for(let j=0;j<length;j++){const p=s.offsets[start+j*d];extraWork+=2*degree[p]+1;}
     const reason=rawTotal>=maxCandidates?'candidate hit limit':rawPostings+length>maxPostings?'crossing memory limit':workUpper+extraWork>maxVisits?'crossing processing limit':null;
     if(reason){partial={reason,retainedCandidates:rawTotal,stream:s.stream,term:terms[t].join(''),skip:d,position:start+1};return false;}
     rawTotal++;rawPostings+=length;workUpper+=extraWork;for(let j=0;j<length;j++)degree[s.offsets[start+j*d]]++;
     const idx=g.packed.push(t,start,d),ownerCode=(si+1)*OWNER_BASE+idx+1;g.rawCount++;
     for(let j=0;j<terms[t].length;j++){const p=s.offsets[start+j*d],owner=owners[p];if(!owner)owners[p]=ownerCode;else if(owner>0&&!sameOccurrence(t,start,d,si,owner))owners[p]=-1;}
   });
   if(partial)break;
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
 return {...rankEdition(out,streams,terms,mask,onProgress),partial,retainedCandidates:rawTotal};
}

// Rebuild crossing flags from existing retained non-one-skip records, without scanning text.
export function filterEdition(groups,terms,onProgress=()=>{},hideOne=true){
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
   if(hideOne&&Math.abs(d)===1){removed[si]++;continue;}
   const idx=p.push(t,s,d),code=(si+1)*OWNER_BASE+idx+1;
   for(let k=0;k<terms[t].length;k++){const pos=offsets[s+k*d],o=owners[pos];if(!o)owners[pos]=code;else if(o>0&&!same(t,s,d,si,o))owners[pos]=-1;}
  }
 }
 const mask=new Uint8Array(owners.length);for(let i=0;i<owners.length;i++)mask[i]=owners[i]<0?2:owners[i]>0?1:0;
 const out=groups.map((g,si)=>{
  const p=packed[si],byTerm=terms.map(()=>0),offsets=streams[si].offsets;let crossings=0,n=0,isolated=0;
  for(let i=0;i<p.count;i++){const [t,s,d]=p.get(i);let cross=false;for(let j=0;j<terms[t].length;j++)if(mask[offsets[s+j*d]]===2){cross=true;break;}if(Math.abs(d)===1&&!cross){isolated++;continue;}p.set(n++,t+(cross?terms.length:0),s,d);byTerm[t]++;if(cross)crossings++;}p.trim(n);
  let l=0,r=p.count-1;while(l<r){while(l<r&&p.get(l)[0]>=terms.length)l++;while(l<r&&p.get(r)[0]<terms.length)r--;if(l<r){p.swap(l,r);l++;r--;}}
  return {stream:g.stream,chunks:p.chunks,count:p.count,rawCount:g.rawCount,byTerm,hiddenOne:(g.hiddenOne||0)+isolated,crossings,removedOne:removed[si]};
 });
 return rankEdition(out,streams,terms,mask,onProgress);
}

/* Exact distinct physical neighbours, even when a pair shares multiple letters
   or is reported by multiple streams. Use typed arrays; never expand pair lists. */
export function rankEdition(groups,streams,terms,mask,onProgress=()=>{}){
 const total=groups.reduce((n,g)=>n+g.count,0);
 const refs=new Uint32Array(total),canonical=new Uint32Array(total),methodMasks=new Uint8Array(total);
 const ids=groups.map(g=>new Uint32Array(g.count));
 const size=2**Math.ceil(Math.log2(Math.max(2,total*1.8))),hashTable=new Uint32Array(size);
 const pointer=code=>{const si=Math.floor(code/OWNER_BASE),i=code%OWNER_BASE,g=groups[si],a=g.chunks[Math.floor(i/CHUNK)],p=(i%CHUNK)*STRIDE;return [si,a[p]%terms.length,a[p+1],a[p+2]]};
 function equal(a,b){const [ai,at,as,ad]=a,[bi,bt,bs,bd]=b;if(at!==bt)return false;const len=terms[at].length,ao=streams[ai].offsets,bo=streams[bi].offsets;
  for(let k=0;k<len;k++)if(ao[as+(ad>0?k:len-1-k)*ad]!==bo[bs+(bd>0?k:len-1-k)*bd])return false;return true;}
 let unique=0,n=0;
 const degree=new Uint32Array(mask.length);
 let postingsCount=0;
 onProgress({phase:'rank',stream:'all'});
 for(let si=0;si<groups.length;si++)for(let j=0;j<groups[si].count;j++){
  const code=si*OWNER_BASE+j,a=pointer(code),[,t,s,d]=a,len=terms[t].length,offsets=streams[si].offsets;
  let hash=Math.imul(t+1,16777619);
  for(let k=0;k<len;k++)hash=Math.imul(hash^offsets[s+(d>0?k:len-1-k)*d],16777619);
  let slot=(hash>>>0)&(size-1),id;
  while(hashTable[slot]&&!equal(a,pointer(canonical[hashTable[slot]-1])))slot=(slot+1)&(size-1);
  if(hashTable[slot])id=hashTable[slot]-1;else{
   id=unique++;canonical[id]=code;hashTable[slot]=id+1;
   for(let k=0;k<len;k++){const p=offsets[s+k*d];if(mask[p]===2){degree[p]++;postingsCount++;}}
   if(postingsCount>24000000)throw Error('Exact crossing ranking exceeds the mobile memory safety limit. Use longer terms or a smaller skip range.');
  }
  ids[si][j]=id;methodMasks[id]|=1<<si;refs[n++]=code;
 }
 const starts=new Uint32Array(degree.length+1);for(let p=0;p<degree.length;p++)starts[p+1]=starts[p]+degree[p];
 degree.fill(0);const postings=new Uint32Array(postingsCount);
 for(let id=0;id<unique;id++){const [si,t,s,d]=pointer(canonical[id]),offsets=streams[si].offsets;for(let k=0;k<terms[t].length;k++){const p=offsets[s+k*d];if(mask[p]===2)postings[starts[p]+degree[p]++]=id;}}
 const scores=new Uint32Array(unique),seen=new Uint32Array(unique);let visits=0;
 for(let id=0;id<unique;id++){const [si,t,s,d]=pointer(canonical[id]),offsets=streams[si].offsets,stamp=id+1;seen[id]=stamp;let score=0;
  for(let k=0;k<terms[t].length;k++){const p=offsets[s+k*d];if(mask[p]!==2)continue;visits+=starts[p+1]-starts[p];if(visits>250000000)throw Error('Exact crossing ranking exceeds the mobile processing safety limit. Use longer terms or a smaller skip range.');
   for(let at=starts[p];at<starts[p+1];at++){const other=postings[at];if(seen[other]!==stamp){seen[other]=stamp;score++;}}
  }scores[id]=score;
 }
 for(let si=0;si<groups.length;si++){groups[si].scores=Uint32Array.from(ids[si],id=>scores[id]);groups[si].occurrenceIds=ids[si];}
 const score=code=>groups[Math.floor(code/OWNER_BASE)].scores[code%OWNER_BASE];
 refs.sort((a,b)=>score(b)-score(a)||a-b);
 return {groups,mask,ranked:refs,crossIndex:{starts,postings,canonical:canonical.subarray(0,unique),methodMasks:methodMasks.subarray(0,unique)}};
}

/* Enumerate actual unique intersecting occurrences directly from the source-offset
   index. Lazy iteration allows even large lists to be paginated without rescanning. */
export function* crossingOccurrences(source,group,index,terms){
 const ix=source.crossIndex;if(!ix||!group.scores[index])return;
 const m=unpackMatch(group,index,terms),offsets=group.n?.offsets||group.offsets;
 const own=new Map(m.positions.map((p,i)=>[offsets[p],{letter:m.term[i],position:p+1}]));
 const seen=new Set([group.occurrenceIds[index]]);
 for(const offset of own.keys()){
  for(let at=ix.starts[offset];at<ix.starts[offset+1];at++){
   const id=ix.postings[at];if(seen.has(id))continue;seen.add(id);
   const code=ix.canonical[id],g=source.groups[Math.floor(code/RANK_BASE)],j=code%RANK_BASE;
   const match=unpackMatch(g,j,terms),otherOffsets=g.n?.offsets||g.offsets,coords=match.positions.map(p=>otherOffsets[p]),shared=[];
   for(let k=0;k<coords.length;k++){const v=own.get(coords[k]);if(v)shared.push({offset:coords[k],letter:v.letter,selectedPosition:v.position,otherPosition:match.positions[k]+1});}
   const methods=source.groups.filter((_,si)=>ix.methodMasks[id]&(1<<si)).map(g=>g.stream);
   yield {group:g,index:j,match,coords,shared,methods};
  }
 }
}

/* Compact exact term-level summary of unique intersecting physical occurrences.
   Keep one count per word, with all method types represented by a bitmask. */
export function crossingTermGroups(source,group,index,terms){
 const ix=source.crossIndex;if(!ix||!group.scores[index])return [];
 const self=group.occurrenceIds[index];if(!source.summaryCache)source.summaryCache=new Map();
 const cache=source.summaryCache;if(cache.has(self))return cache.get(self);
 const m=unpackMatch(group,index,terms),offsets=group.n?.offsets||group.offsets,found=new Set([self]),counts=new Map();
 for(const p of m.positions){const offset=offsets[p];for(let at=ix.starts[offset];at<ix.starts[offset+1];at++){
  const id=ix.postings[at];if(found.has(id))continue;found.add(id);
  const code=ix.canonical[id],g=source.groups[Math.floor(code/RANK_BASE)],j=code%RANK_BASE,a=g.chunks[Math.floor(j/CHUNK)],ti=a[(j%CHUNK)*STRIDE]%terms.length;
  const row=counts.get(ti)||{term:terms[ti].join(''),count:0,mask:0};row.count++;row.mask|=ix.methodMasks[id];counts.set(ti,row);
 }}
 const result=[...counts.values()].map(({term,count,mask})=>({term,count,methods:source.groups.filter((_,si)=>mask&(1<<si)).map(g=>g.stream)})).sort((a,b)=>b.count-a.count||a.term.localeCompare(b.term));
 if(cache.size>=120)cache.delete(cache.keys().next().value);cache.set(self,result);return result;
}
