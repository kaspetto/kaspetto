import {normalize} from './engine.mjs';
export function verseCorpus(data,options={}){
 const entries=Object.entries(data); if(entries.length!==31102||entries[0][0]!=='Genesis 1:1'||entries.at(-1)[0]!=='Revelation 22:21')throw Error('Expected canonical 31,102-verse KJV JSON.');
 let text='', count=0; const verses=[];
 for(const [ref,value] of entries){if(typeof value!=='string'||!/^.+ \d+:\d+$/.test(ref))throw Error('Invalid verse: '+ref); const clean=value.replace(/[#\[\]]/g,'').trim(); const n=normalize(clean,options).letters.length; verses.push({ref,start:count,end:count+n});count+=n;text+=clean+'\n';}
 return {text,verses,count};
}
export function verseAt(verses,p){let l=0,r=verses.length;while(l<r){const m=(l+r)>>1;if(verses[m].end<=p)l=m+1;else r=m;}return verses[l]?.start<=p?verses[l].ref:null;}
