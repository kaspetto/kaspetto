// CMUdict ARPAbet pronunciation -> approximate Modern Hebrew foreign-word spelling.
// Guidance: Hebrew Academy, https://eng.hebrew-academy.org.il/our-work/language-decisions/transliteration/
// Dictionary: https://github.com/cmusphinx/cmudict (BSD-style license in cmudict/LICENSE).
const consonants={B:'ב',CH:'צ׳',D:'ד',DH:'ד',F:'פ',G:'ג',HH:'ה',JH:'ג׳',K:'ק',L:'ל',M:'מ',N:'נ',NG:'נג',P:'פ',R:'ר',S:'ס',SH:'ש',T:'ט',TH:'ת',V:'ו',W:'ו',Y:'י',Z:'ז',ZH:'ז׳'};
const finals={'כ':'ך','מ':'ם','נ':'ן','פ':'ף','צ':'ץ'};
const strip=p=>p.replace(/\d/g,'');
export function phonesToHebrew(phones,english=''){let word='',vowelIndex=0;const firstVowel=english.match(/[aeiou]/)?.[0];for(let i=0;i<phones.length;i++){const p=phones[i],a=strip(p),initial=i===0,last=i===phones.length-1;
 if(consonants[a]){word+=(a==='V'&&last?'ב':consonants[a]);continue;}
 let vowel=({AA:'א',AE:'א',AO:'ו',AW:'או',AY:'יי',EH:'',EY:'יי',IH:'י',IY:'י',OW:'ו',OY:'וי',UH:'ו',UW:'ו',ER:p.endsWith('0')?'ר':'אר',AH:p.endsWith('0')?'':'א'})[a]??'';
 if(a==='AA'&&vowelIndex===0&&firstVowel==='o')vowel='ו';vowelIndex++;
 if(last&&['AA','AE','AH','EH'].includes(a))vowel='ה';
 if(initial){if(!vowel||vowel[0]!=='א')vowel='א'+vowel;}
 word+=vowel;
 }return word.replace(/(.)$/,c=>c==='פ'&&strip(phones.at(-1))==='P'?c:finals[c]||c);}
export function parseDictionary(raw){const map=new Map();for(const line of raw.split(/\r?\n/)){const m=line.match(/^(\S+)\s+([A-Z0-9 ]+?)(?:\s+#.*)?$/);if(!m)continue;const word=m[1].replace(/\(\d+\)$/,'').toLowerCase(),phones=m[2].trim().split(/\s+/);if(!map.has(word))map.set(word,[]);map.get(word).push(phones);}return map;}
const chunks=new Map();
async function lookup(word){const initial=/^[a-z]/.test(word)?word[0]:'other';if(!chunks.has(initial)){const promise=fetch('./cmudict/'+initial+'.txt').then(r=>{if(!r.ok)throw Error('Pronunciation dictionary is temporarily unavailable.');return r.text()}).then(parseDictionary);chunks.set(initial,promise);promise.catch(()=>chunks.delete(initial));}return (await chunks.get(initial)).get(word)||[];}
// Secondary, local grapheme-to-Hebrew approximation for out-of-dictionary words.
// This is intentionally editable: English names do not have a unique pronunciation.
const letterMap={b:'ב',d:'ד',f:'פ',g:'ג',h:'ה',j:'ג׳',k:'ק',l:'ל',m:'מ',n:'נ',p:'פ',q:'ק',r:'ר',s:'ס',t:'ט',v:'ו',w:'ו',z:'ז'};
export function fallbackHebrew(input){
 const s=input.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^a-z]/g,'');
 if(!s)return '';
 let out='',i=0,lastSound='';
 const add=(value,sound,n)=>{out+=value;if(value)lastSound=sound;i+=n;};
 while(i<s.length){
  const rest=s.slice(i),ch=s[i],next=s[i+1]||'',initial=i===0,last=i===s.length-1;
  const digraphs=[['tch','צ׳','CH'],['sch','ש','SH'],['tion','שן','N'],['sion','ז׳ן','N'],['ph','פ','F'],['th','ת','TH'],['sh','ש','SH'],['ch','צ׳','CH'],['ck','ק','K'],['ng','נג','NG'],['qu','קו','W'],['wh','ו','W'],['zh','ז׳','ZH'],['ee','י','IY'],['ea','י','IY'],['oo','ו','UW'],['ow','או','AW'],['ou','או','AW'],['oi','וי','OY'],['oy','וי','OY'],['ai','יי','AY'],['ay','יי','EY'],['au','או','AO'],['aw','או','AO'],['oa','ו','OW'],['ie','י','IY']];
  const pair=digraphs.find(([pattern])=>rest.startsWith(pattern));if(pair){let value=pair[1];if(initial&&/^[aeiou]/.test(pair[0])&&!value.startsWith('א'))value='א'+value;add(value,pair[2],pair[0].length);continue;}
  if(initial&&/^(kn|gn|wr|ps)/.test(rest)){i++;continue;}
  if(ch===next&&/[bcdfghjklmnpqrstvwz]/.test(ch)){i++;continue;}
  if(ch==='c'){add(/[eiy]/.test(next)?'ס':'ק','C',1);continue;}
  if(ch==='g'&&/[eiy]/.test(next)){add('ג׳','JH',1);continue;}
  if(ch==='x'){add(initial?'ז':'קס','X',1);continue;}
  if(ch==='a'){add(initial?'א':last?'ה':'א','A',1);continue;}
  if(ch==='e'){add(initial?'א':last?'':'','E',1);continue;}
  if(ch==='i'||ch==='y'){add(initial&&ch==='i'?'אי':'י','I',1);continue;}
  if(ch==='o'||ch==='u'){add(initial?'או':'ו','O',1);continue;}
  if(letterMap[ch]){add(ch==='v'&&last?'ב':letterMap[ch],ch==='p'?'P':ch==='f'?'F':ch.toUpperCase(),1);continue;}
  i++;
 }
 return out.replace(/(.)$/,c=>c==='פ'&&lastSound==='P'?c:finals[c]||c);
}
export async function transliterate(input){
 const words=input.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').match(/[a-z]+(?:'[a-z]+)*/g)||[];
 if(!words.length)throw Error('Enter an English word or name.');
 if(words.length>20)throw Error('Enter up to 20 words at a time.');
 const result=await Promise.all(words.map(async word=>{
  let alternatives=[];try{alternatives=await lookup(word)}catch{/* local fallback also works when a dictionary partition cannot load */}
  const spellings=[...new Set(alternatives.map(phones=>phonesToHebrew(phones,word)).filter(Boolean))];
  if(spellings.length)return {word,spellings,method:'dictionary'};
  const approximate=fallbackHebrew(word);return {word,spellings:approximate?[approximate]:[],method:'fallback'};
 }));
 return {words:result,missing:result.filter(r=>!r.spellings.length).map(x=>x.word),approximate:result.filter(r=>r.method==='fallback'&&r.spellings.length).map(x=>x.word),text:result.map(r=>r.spellings[0]||'').join(' ').trim()};
}
