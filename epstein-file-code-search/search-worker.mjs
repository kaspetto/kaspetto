import {accumulator} from './multi.mjs?v=ac9123d'
import {search,compare} from './engine.mjs?v=ac9123d';
self.onmessage=async({data:d})=>{try{
if(d.mode==="multi"){const a=accumulator(d);for(const page of d.pages)for(const row of JSON.parse(await page.text()))a.add(row);self.postMessage({result:a.finish()});return}
const args=[d.letters,d.terms,d.min,d.max,d.direction];
const result=d.mode==='stats'?compare(...args,d.trials,d.seed,n=>self.postMessage({progress:n})):search(...args);
self.postMessage({result});
}catch(e){self.postMessage({error:e.message});}};
