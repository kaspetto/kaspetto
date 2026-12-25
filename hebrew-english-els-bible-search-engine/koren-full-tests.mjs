import {benchmarks} from './hebrew-benchmarks.mjs';
import {visitMatches} from './engine.mjs';
const additional=[
{book:'Isaiah',term:'ישועשמי',skip:-20,ref:'53:10'},
{book:'Isaiah',term:'יצלב',skip:15,ref:'53:8'},
{book:'Daniel',term:'ישוע',skip:-26,ref:'9:26'},
{book:'Psalms',term:'ישוע',skip:2,ref:'41:8'},
{book:'Zechariah',term:'משיח',skip:-38,ref:'12:10'}];
export function runFullKorenBenchmarks(corpus){
 const bookStarts=new Map(),verseMap=new Map();for(const v of corpus.verses){const book=v.ref.replace(/ \d+:\d+$/,'');if(!bookStarts.has(book))bookStarts.set(book,v.start);verseMap.set(v.ref,v);}
 return [...benchmarks,...additional].map(b=>{const off=bookStarts.get(b.book);const verse=b.ref&&verseMap.get(b.book+' '+b.ref);if(off===undefined||(b.ref&&!verse))return {...b,positions:b.positions||[],pass:false};const term=Array.from(b.term),expected=b.positions?.map(p=>off+p-1),k=Math.abs(b.skip);let found;
 visitMatches(corpus.letters,[term],k,k,b.skip<0?'reverse':'forward',(_,start,skip)=>{if(found)return;if(expected?start===expected[0]:start>=verse.start&&start<verse.end)found=term.map((_,i)=>start+i*skip);});
 const pass=!!found&&(!expected||found.every((v,i)=>v===expected[i]));return {...b,positions:found?found.map(p=>p-off+1):b.positions||[],pass};});
}
