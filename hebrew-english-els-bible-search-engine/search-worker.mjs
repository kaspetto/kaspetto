import {search,compare} from './engine.mjs';
import {searchEdition,filterEdition} from './cross-search.mjs?rev=partial-results-1';
self.onmessage=({data:d})=>{try{
if(d.mode==='edition'||d.mode==='filter'){
 const progress=p=>self.postMessage({progress:p});
 const result=d.mode==='filter'?filterEdition(d.groups,d.terms,progress,d.hideOne!==false):searchEdition(d.streams,d.terms,d.min,d.max,d.direction,progress);
 const transfers=[result.mask.buffer,result.ranked.buffer,...Object.values(result.crossIndex).map(a=>a.buffer),...result.groups.flatMap(g=>[g.scores.buffer,g.occurrenceIds.buffer,...g.chunks.map(c=>c.buffer)])];self.postMessage({result},transfers);return;
}
const args=[d.letters,d.terms,d.min,d.max,d.direction];
const result=d.mode==='stats'?compare(...args,d.trials,d.seed,n=>self.postMessage({progress:n})):search(...args,d.limit??500);
self.postMessage({result});
}catch(e){self.postMessage({error:e.message});}};
