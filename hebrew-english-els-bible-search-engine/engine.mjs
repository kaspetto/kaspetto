export function normalize(text, options={}) {
  const letters=[], offsets=[];
  let pos=0;
  const finals={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
  for(const ch of String(text)) {
    for(let c of ch.normalize('NFKD').toUpperCase().replace(/\p{M}/gu,'')) {
      if (/\p{L}/u.test(c) || (options.digits && /\p{N}/u.test(c))) {
        letters.push(options.finals===false?c:finals[c]||c); offsets.push(pos);
      }
    }
    pos+=ch.length;
  }
  return {letters,offsets};
}
export function plan(n, terms, min, max, direction='both'){
  if(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min||max>100000) throw Error('Use integer skips from 1 to 100,000, with maximum ≥ minimum.');
  if(!['both','forward','reverse'].includes(direction)) throw Error('Invalid direction.');
  let cost=0;
  for(const term of terms) {
    if(term.length<2) throw Error('Each search term needs at least two letters.');
    const end=Math.min(max, Math.floor((n-1)/(term.length-1)));
    for(let k=min;k<=end;k++) cost+=Math.max(0,n-(term.length-1)*k)*(direction==='both'?2:1);
  }
  return cost;
}
// Enumerate exact hits without allocating per-match arrays.
export function visitMatches(letters, terms, min, max, direction, visit) {
  const starts=new Map(Array.from(new Set(terms.map(t=>t[0])),c=>[c,[]]));
  for(let i=0;i<letters.length;i++){const a=starts.get(letters[i]);if(a)a.push(i);}
  const bound=(a,v)=>{let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(a[m]<v)l=m+1;else r=m;}return l;};
  for(let t=0;t<terms.length;t++){
    const term=terms[t],span=term.length-1,last=Math.min(max,Math.floor((letters.length-1)/span));
    for(let k=min;k<=last;k++)for(const sign of direction==='both'?[1,-1]:direction==='reverse'?[-1]:[1]){
      const d=k*sign,low=d<0?span*k:0,high=d>0?letters.length-span*k:letters.length,candidates=starts.get(term[0]),end=bound(candidates,high);
      for(let ix=bound(candidates,low);ix<end;ix++){const start=candidates[ix];let j=1;while(j<term.length&&letters[start+j*d]===term[j])j++;if(j===term.length&&visit(t,start,d)===false)return false;}
    }
  }
 return true;
}
export function search(letters,terms,min,max,direction='both',limit=500){
 let count=0;const matches=[],byTerm=terms.map(()=>0);
 visitMatches(letters,terms,min,max,direction,(t,start,d)=>{count++;byTerm[t]++;if(matches.length<limit){const term=terms[t];matches.push({term:term.join(''),termIndex:t,start,skip:d,positions:Array.from({length:term.length},(_,i)=>start+i*d)});}});
 return {count,matches,byTerm};
}
export function verify(letters,m){
  return m.positions.map((p,i)=>({position:p+1,letter:letters[p],expected:Array.from(m.term)[i],valid:p===m.start+i*m.skip&&letters[p]===Array.from(m.term)[i]}));
}
export function random(seed){let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};}
export function shuffled(a,r){const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
export function compare(letters,terms,min,max,direction,trials,seed,onProgress=()=>{}){
  const observed=search(letters,terms,min,max,direction,0).count, r=random(seed), counts=[];
  for(let i=0;i<trials;i++){counts.push(search(shuffled(letters,r),terms,min,max,direction,0).count);onProgress(i+1);}
  const exceed=counts.filter(x=>x>=observed).length;
  return {observed,counts,mean:counts.reduce((s,x)=>s+x,0)/trials,p:(exceed+1)/(trials+1),exceed,trials,seed};
}

// Logical acrostics retain original UTF-16 source offsets.
export function initialStream(text, mode, options={}) {
  const patterns={word:/\p{L}[\p{L}\p{M}]*/gu,sentence:/[^.!?\n]+/gu,paragraph:/[^\n]+(?:\n(?!\s*\n)[^\n]+)*/gu};
  if(!patterns[mode]) throw Error('Unsupported logical initial stream');
  const letters=[], offsets=[];
  for(const m of text.matchAll(patterns[mode])) {
    const n=normalize(m[0],options);
    if(n.letters.length){letters.push(n.letters[0]);offsets.push(m.index+n.offsets[0]);}
  }
  return {letters,offsets};
}
