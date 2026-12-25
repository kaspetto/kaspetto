import {normalize,initialStream,plan,search,verify} from './engine.mjs';
export const BOOKS=["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
export const EDITIONS={kjv:{label:'English — Authorized King James Version (1769)',books:BOOKS},koren:{label:'Hebrew — Koren Tanakh (Fourmilab)',books:BOOKS.slice(0,39)},wlc:{label:'Hebrew — Westminster Leningrad Codex (ketiv)',books:BOOKS.slice(0,39)},all:{label:'Hebrew — All available editions (Koren + WLC)',books:BOOKS.slice(0,39)}};
export function selections(edition,scope){
 const ids=edition==='all'?['koren','wlc']:[edition];
 const books=EDT(edition).books;
 const selected=scope==='all'?books:scope==='torah'?books.slice(0,5):scope==='ot'?books.slice(0,39):[scope];
 if(!selected.length||selected.some(b=>!books.includes(b)))throw Error('Choose an available book.');
 return ids.flatMap(id=>(scope==='all'?EDITIONS[id].books:selected).map(book=>({id,book,label:EDITIONS[id].label})));
}
function EDT(id){if(!EDITIONS[id])throw Error('Invalid edition');return EDITIONS[id]}
export function mappedCorpus(book,data,options={},stream='els'){
 const rows=Object.entries(data);let text='',count=0;const verses=[],letters=[],offsets=[];
 if(!rows.length)throw Error('Empty book');
 for(const [ref,val] of rows){
  if(!/^\d+:\d+$/.test(ref)||typeof val!=='string'||!val.trim())throw Error('Invalid verse '+ref);
  const n=stream==='els'?normalize(val,options):initialStream(val,stream,options);
  verses.push({ref:book+' '+ref,start:count,end:count+n.letters.length});
  letters.push(...n.letters);offsets.push(...n.offsets.map(p=>p+text.length));count+=n.letters.length;text+=val+'\n';
 }
 return {text,letters,offsets,verses,count};
}
// Concatenate the edition in its declared book order, retaining every verse reference.
export function mergeMappedBooks(parts){
 const letters=[],offsets=[],verses=[],texts=[];let pos=0,sourceOffset=0;
 for(const n of parts){for(let i=0;i<n.letters.length;i++){letters.push(n.letters[i]);offsets.push(n.offsets[i]+sourceOffset);}
 for(const v of n.verses)verses.push({ref:v.ref,start:v.start+pos,end:v.end+pos});
 pos+=n.letters.length;sourceOffset+=n.text.length;texts.push(n.text);}
 return {text:texts.join(''),letters,offsets,verses,count:pos};
}
export function locate(verses,p){let lo=0,hi=verses.length;while(lo<hi){const m=(lo+hi)>>1;if(verses[m].end<=p)lo=m+1;else hi=m}const v=verses[lo];return v&&p>=v.start?{ref:v.ref,offset:p-v.start+1}:null}
export function signature(verses,m){return JSON.stringify([m.term,m.skip,m.positions.map(p=>locate(verses,p))])}
export function compareMatches(records,all){const groups=new Map();for(const r of records){const key=JSON.stringify([r.stream||'els',signature(r.verses,r.match)]);r.key=key;if(!groups.has(key))groups.set(key,new Set());groups.get(key).add(r.id)}
 return records.map(r=>({...r,shared:all&&groups.get(r.key).size>1}));
}
export function crossingCounts(records){const groups=new Map();for(const r of records){for(const p of r.match.positions){const key=r.id+'|'+r.book+'|'+(r.n?.offsets[p]??p);const bucket=groups.get(key)||new Set();bucket.add(r.match.term);groups.set(key,bucket)}}return records.map(r=>({...r,crossing:r.match.positions.some(p=>(groups.get(r.id+'|'+r.book+'|'+(r.n?.offsets[p]??p))?.size||0)>1)}))}
export function lexicalLookup(entries,q,limit=40){
 q=String(q).trim().toLowerCase();if(!q)return [];
 const clean=s=>String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
 const query=clean(q);const phrase=s=>(' '+clean(s)+' ').includes(' '+query+' ');
 const strong=q.match(/^h?\d+$/)?q.replace(/^h/,''):null;
 return entries.map(e=>{const g=clean(e.gloss),d=clean(e.definition),u=clean(e.usage);let rank=0;
 if(strong&&(e.id.toLowerCase()==='h'+strong||String(e.strong||'').split(/\s*,\s*/).includes(strong)))rank=100;
 else if(query&&u===query)rank=96;else if(query&&g===query)rank=90;else if(query&&phrase(u))rank=85;else if(query&&phrase(g))rank=75;else if(query&&phrase(d))rank=50;else if(query&&[g,u,d].some(v=>v.includes(query)))rank=20;
 if(!strong&&rank>0&&/the name of|name of two|name of three/i.test(e.definition||''))rank=Math.max(1,rank-30);return {e,rank};}).filter(x=>x.rank>0).sort((a,b)=>b.rank-a.rank).slice(0,limit).map(x=>x.e);
}
export function appendTerm(current,word){const term=String(word).replace(/[^\u05d0-\u05ea]/g,'');if(!term)return current;const lines=String(current).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!lines.includes(term))lines.push(term);return lines.join('\n')}
