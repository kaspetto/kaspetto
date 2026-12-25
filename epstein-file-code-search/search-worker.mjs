import {search,compare} from './engine.mjs';
self.onmessage=({data:d})=>{try{
const args=[d.letters,d.terms,d.min,d.max,d.direction];
const result=d.mode==='stats'?compare(...args,d.trials,d.seed,n=>self.postMessage({progress:n})):search(...args);
self.postMessage({result});
}catch(e){self.postMessage({error:e.message});}};
