import {selections,mappedCorpus,mergeMappedBooks,locate,lexicalLookup,appendTerm} from './bible-editions.mjs';
import {unpackMatch,RANK_BASE,crossingOccurrences,crossingTermGroups} from './cross-search.mjs?rev=partial-results-1';
import {transliterate} from './phonetic.mjs?rev=fallback-1';
import {kjvReferences} from './verse-map.mjs';
import {verseAt} from './kjv.mjs';
import {normalize,plan,verify} from './engine.mjs';
const $=id=>document.getElementById(id);
let baseResults=null,bibleResults=null,searching=false,lastHebrew=null;
const streams=[['els','streamEls'],['word','streamWord'],['sentence','streamSentence'],['paragraph','streamParagraph']];
const selectedStreams=()=>streams.filter(([_,id])=>$(id).checked&&!$(id).disabled).map(([v])=>v);
const activeEdition=()=>$('language').value==='hebrew'?$('bibleEdition').value:'kjv';
const streamLabel=(mode,edition=activeEdition())=>({els:'ELS',word:'Word initials',sentence:'Sentence initials',paragraph:'Verse initials'})[mode];
const streamAbbr=mode=>({els:'ELS',word:'WI',sentence:'SI',paragraph:'VI'})[mode]||mode;
const resultMethods=[['els','resultEls'],['word','resultWord'],['sentence','resultSentence'],['paragraph','resultVerse']];
const termRows=[];
const HebrewLetterNames={'א':'Aleph','ב':'Bet','ג':'Gimel','ד':'Dalet','ה':'He','ו':'Vav','ז':'Zayin','ח':'Het','ט':'Tet','י':'Yod','כ':'Kaf','ך':'Kaf','ל':'Lamed','מ':'Mem','ם':'Mem','נ':'Nun','ן':'Nun','ס':'Samekh','ע':'Ayin','פ':'Pe','ף':'Pe','צ':'Tsadi','ץ':'Tsadi','ק':'Qof','ר':'Resh','ש':'Shin','ת':'Tav'};
const englishLetter=letter=>HebrewLetterNames[letter]||'';
const normalizedKey=value=>normalize(value,{finals:true,digits:false}).letters.join('');
const uniqueMeta=items=>[...new Map(items.filter(Boolean).map(m=>[JSON.stringify(m),m])).values()];
function labelText(items,full=false){
 return uniqueMeta(items).map(m=>{
  if(m.kind==='phonetic')return m.english;
  const meaning=full?(m.definition||m.gloss):(m.gloss||m.definition);
  return [m.translit,meaning,m.strong].filter(Boolean).join(' — ');
 }).filter(Boolean).join(' / ');
}
function termEnglish(result,term,full=false){
 if(!/[\u05d0-\u05ea]/.test(term))return '';
 const labels=result?.termLabels?.[term]||[];
 return labelText(labels,full)||Array.from(term).map(c=>englishLetter(c)||c).join(' · ');
}
const bilingualLabel=(result,term,full=false)=>{const label=termEnglish(result,term,full);return label?term+' — '+label:term;};
function termCaption(result,term,full=false){const caption=termEnglish(result,term,full);return caption?el('small',caption,'english-term-label'):null;}
function captureLabels(rows){const out=Object.create(null);for(const row of rows){const key=normalizedKey(row.input.value);if(key&&row.metadata.length)out[key]=uniqueMeta([...(out[key]||[]),...row.metadata]);}return out;}
const termValues=()=>termRows.map(r=>r.input.value.trim()).filter(Boolean);
function updateTermHint(){$('noTerms').hidden=termRows.length>0;}
function addTerm(value='',reuse=false,strong='',metadata=null){
 const hebrew=activeEdition()!=='kjv';
 const existing=reuse?termRows.find(r=>normalizedKey(r.input.value)===normalizedKey(value)):null;
 if(existing){existing.metadata=uniqueMeta([...existing.metadata,metadata]);if(existing.label)existing.label.textContent=labelText(existing.metadata)||strong;return false;}
 const row=el('div',undefined,'term-row'),input=el('input'),remove=el('button','Remove');
 input.type='text';input.dir=hebrew?'rtl':'auto';input.placeholder=hebrew?'Approved Hebrew term':'Enter an English word or phrase';input.setAttribute('aria-label',hebrew?'Approved Hebrew search term':'English search term');input.value=value;input.readOnly=hebrew;input.addEventListener('input',invalidate);
 remove.type='button';remove.setAttribute('aria-label','Remove search term');
 const r={row,input,remove,metadata:metadata?[metadata]:[],label:null};termRows.push(r);row.append(input,remove);if(strong||metadata){r.label=el('small',labelText(r.metadata)||strong,'term-strong');row.append(r.label);}$('terms').append(row);
 remove.onclick=()=>{termRows.splice(termRows.indexOf(r),1);$('terms').replaceChildren(...termRows.map(t=>t.row));if(!termRows.length&&activeEdition()==='kjv')addTerm();updateTermHint();invalidate();};
 updateTermHint();return true;
}
function resetTerms(values=activeEdition()==='kjv'?['']:[]){termRows.splice(0);$('terms').replaceChildren();values.forEach(v=>addTerm(v));updateTermHint();}
function allSelected(){return streams.filter(([_,id])=>!$(id).disabled).every(([_,id])=>$(id).checked)}
function updateAll(){$('streamAll').textContent=allSelected()?'Deselect all':'Select all';$('streamCount').textContent=selectedStreams().length+' selected';}
let snapshot=null,selectedResult=null,expandedGrid=false,cellSize=20;
const status=(id,msg,error=false)=>{$(id).textContent=msg;$(id).classList.toggle('error',error)};
function invalidate(){
 baseResults=null;bibleResults=null;$('resultFilters').hidden=true;closeVerse();snapshot=null;selectedResult=null;$('export').disabled=true;
 for(const id of ['total','scanned','tested'])$(id).textContent='—';
 $('matches').className='empty';$('matches').textContent='Search the Bible to view matches.';
 $('detail').className='empty';$('detail').textContent='Select a match to inspect letter positions and skip distance.';
 status('searchStatus','');
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type}));const a=Object.assign(document.createElement('a'),{href:u,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function crossingCard(source,x,r){
 const item=el('button',undefined,'crossing-item'),left=el('span'),heading=el('span',undefined,'crossing-heading');
 item.type='button';
 heading.append(el('strong',x.match.term));const caption=termCaption(r,x.match.term);if(caption){caption.classList.add('inline-term-label');heading.append(caption);}for(const method of x.methods)heading.append(el('span',streamAbbr(method),'method-chip'));left.append(heading);
 const shared=x.shared.map(s=>s.letter+(englishLetter(s.letter)?' ('+englishLetter(s.letter)+')':'')+' · #'+(s.offset+1)).join('; ');
 left.append(el('small','Shared '+(x.shared.length===1?'letter: ':'letters: ')+shared,'shared-letters'));
 left.append(el('small',streamAbbr(x.group.stream)+' skip '+(x.match.skip>0?'+':'')+x.match.skip+' · '+(locate(x.group.n.verses,x.match.start)?.ref||'')+' · '+x.match.crossingCount+' crossings','crossing-meta'));
 item.append(left);item.onclick=()=>selectMatch(source,x.group,x.index,true);return item;
}
function crossingSummary(source,group,index,m,r){
 const box=el('div',undefined,'crossing-summary'),expression=el('span',undefined,'crossing-expression');
 box.append(el('span','Crosses / shares letters with:','crossing-summary-label'),expression);
 const words=crossingTermGroups(source,group,index,r.terms).slice().sort((a,b)=>Number(b.term===m.term)-Number(a.term===m.term)||b.count-a.count||a.term.localeCompare(b.term));
 for(const [i,x] of words.entries()){
  if(i)expression.append(el('span',' + ','crossing-plus'));
  const part=el('span',undefined,'crossing-summary-term'),name=el('strong',x.term,'crossing-word');name.dir='auto';
  part.append(name);
  if(x.count>1){const count=el('strong','×'+x.count.toLocaleString(),'crossing-multiplier');count.title=x.count+' distinct intersecting occurrences';part.append(count);}
  const meaning=termEnglish(r,x.term);if(meaning)part.append(el('span',' ('+meaning+')','crossing-summary-meaning'));
  part.append(el('span',' ['+x.methods.map(streamAbbr).join('/')+']','crossing-summary-method'));expression.append(part);
 }
 return box;
}
function crossingList(source,group,index,m,r,{initial=4,onItem=()=>{},onMore=()=>{}}={}){
 const box=el('div',undefined,'crossing-list'),total=m.crossingCount;if(!total)return box;
 const list=el('div',undefined,'crossing-items'),heading=el('div',total.toLocaleString()+' intersecting occurrence'+(total===1?'':'s'),'crossing-list-heading'),more=el('button','Show more','secondary crossing-more'),iter=crossingOccurrences(source,group,index,r.terms);
 more.type='button';let shown=0;
 function appendNext(count){const frag=document.createDocumentFragment();for(let n=0;n<count;n++){const next=iter.next();if(next.done)break;const x=next.value;onItem(x);frag.append(crossingCard(source,x,r));shown++;}list.append(frag);more.hidden=shown>=total;more.textContent='Show next '+Math.min(20,total-shown)+' ('+shown.toLocaleString()+' / '+total.toLocaleString()+')';}
 more.onclick=()=>{appendNext(20);onMore();};box.append(heading,list,more);appendNext(initial);return box;
}
function selectMatch(source,group,index,jump=true){
 closeVerse();
 const m=unpackMatch(group,index,bibleResults.terms);
 selectedResult={source,group,index,m};
 snapshot={...group.n,source:group.n.text};
 showDetail(m,source,group,index);
 if(jump)$('gridPanel').scrollIntoView?.({behavior:'smooth',block:'start'});
}
function showDetail(m,source,group,index){
 const d=$('detail');d.className='';d.replaceChildren();const proof=verify(snapshot.letters,m);
 const a=m.positions,lo=Math.min(...a),hi=Math.max(...a),relatedOffsets=new Set();
 const labelsByOffset=new Map();const mark=(term,offsets)=>{for(const offset of offsets){if(!labelsByOffset.has(offset))labelsByOffset.set(offset,new Set());labelsByOffset.get(offset).add(term);}};mark(m.term,a.map(p=>snapshot.offsets[p]));selectedResult.labelsByOffset=labelsByOffset;
 const relatedPanel=m.crossingCount?crossingList(source,group,index,m,bibleResults,{initial:12,onItem:x=>{mark(x.match.term,x.coords);for(const p of x.coords)relatedOffsets.add(p);},onMore:()=>renderGrid(m.start)}):null;
 const selectedOffsets=new Set(a.map(p=>snapshot.offsets[p]));
 d.append(el('p',source.label+' • '+streamAbbr(group.stream)+' — '+streamLabel(group.stream)+' • '+m.crossingCount+' distinct crossings','hint'),el('h3',m.term+' · skip '+(m.skip>0?'+':'')+m.skip));const selectedCaption=termCaption(bibleResults,m.term,true);if(selectedCaption)d.append(selectedCaption);d.append(el('div','Position = '+(m.start+1)+' + i × ('+m.skip+'). '+(proof.every(x=>x.valid)?'All match letters verified.':'Verification failed.'),'formula'));
 const legend=el('div',undefined,'grid-legend');legend.append(el('span','Selected term','legend-selected'),el('span','Crossing term','legend-related'),el('span','Shared letter','legend-crossed'));d.append(legend);
 const actions=el('div',undefined,'grid-actions'),prev=el('button','Previous letters','secondary'),next=el('button','Next letters','secondary'),small=el('button','− Zoom','secondary'),large=el('button','+ Zoom','secondary'),columns=el('input'),colsLabel=el('label','Columns');
 columns.type='number';columns.min=8;columns.max=1000;columns.value=Math.min(1000,Math.max(20,Math.abs(m.skip)));colsLabel.append(columns);
 const where=el('p','','hint'),wrap=el('div',undefined,'gridwrap'),grid=el('div',undefined,'lettergrid');
 const pageCells=2400;let inspected=null,cells=new Map();let start=Math.max(0,lo-120);if(m.start>=start+pageCells)start=Math.max(0,m.start-120);
 function renderGrid(focus=null){
  const width=Math.max(8,Math.min(1000,Number(columns.value)||20));columns.value=width;
  start=Math.max(0,Math.min(Math.max(0,snapshot.letters.length-1),start));
  const end=Math.min(snapshot.letters.length,start+pageCells);grid.replaceChildren();cells=new Map();
  grid.style.gridTemplateColumns='repeat('+width+','+cellSize+'px)';grid.style.setProperty?.('--cell',cellSize+'px');
  grid.style.fontSize=Math.max(10,cellSize-5)+'px';
  let focusNode=null;
  for(let p=start;p<end;p++){const offset=snapshot.offsets[p],own=selectedOffsets.has(offset),cross=own&&source.mask[offset]===2,other=relatedOffsets.has(offset);
   const c=el('button',snapshot.letters[p],'cell'+(cross?' crosshit':own?' hit':other?' relatedhit':'')+(p===inspected?' inspected':''));c.type='button';
   const letterName=englishLetter(snapshot.letters[p]),labels=[...(labelsByOffset.get(offset)||[])].map(t=>bilingualLabel(bibleResults,t));c.title=(letterName?letterName+' · ':'')+'Position '+(p+1)+' • '+(locate(snapshot.verses,p)?.ref||'')+(labels.length?' • '+labels.join(' / '):'');c.setAttribute('aria-label',snapshot.letters[p]+' • '+c.title);c.onclick=()=>inspectVerse(p,source,group,focusLetter);cells.set(p,c);grid.append(c);
   if(p===focus)focusNode=c;
  }
  where.textContent='Showing positions '+(start+1).toLocaleString()+'–'+end.toLocaleString()+' of the complete stream. Match spans '+(lo+1).toLocaleString()+'–'+(hi+1).toLocaleString()+'. Tap any letter for its KJV verse, or a verification position to jump there.';
  prev.disabled=start===0;next.disabled=end>=snapshot.letters.length;
  small.disabled=cellSize<=12;large.disabled=cellSize>=36;
  if(focusNode){const x=focusNode.offsetLeft??0,y=focusNode.offsetTop??0;wrap.scrollLeft=Math.max(0,x-(wrap.clientWidth||0)/2);wrap.scrollTop=Math.max(0,y-(wrap.clientHeight||0)/2);}else{wrap.scrollLeft=0;wrap.scrollTop=0;}
 }
 function focusLetter(p){
  cells.get(inspected)?.classList.remove('inspected');inspected=p;
  if(!cells.has(p)){start=Math.max(0,p-80);renderGrid(p);}
  const c=cells.get(p);if(c){c.classList.add('inspected');const x=c.offsetLeft??0,y=c.offsetTop??0;wrap.scrollLeft=Math.max(0,x-(wrap.clientWidth||0)/2);wrap.scrollTop=Math.max(0,y-(wrap.clientHeight||0)/2);}
 }
 const jumpTo=p=>{start=Math.max(0,p-80);renderGrid(p)};
 prev.onclick=()=>{start=Math.max(0,start-pageCells+120);renderGrid()};next.onclick=()=>{start+=pageCells-120;renderGrid()};
 small.onclick=()=>{cellSize=Math.max(12,cellSize-2);renderGrid(m.start)};large.onclick=()=>{cellSize=Math.min(36,cellSize+2);renderGrid(m.start)};columns.onchange=()=>renderGrid(m.start);
 actions.append(prev,next,small,large,colsLabel);wrap.append(grid);d.append(actions,where,wrap);renderGrid(m.start);
 if(relatedPanel){const box=el('div',undefined,'related-list');box.append(el('h4','Crossing matches'),relatedPanel);d.append(box);}
 const box=el('div',undefined,'proof'),table=el('table'),head=el('tr');['Letter','Stream position','Reference','Source offset','Verified'].forEach(x=>head.append(el('th',x)));table.append(head);
 proof.forEach(p=>{const row=el('tr'),jump=el('button',String(p.position),'subtle');jump.onclick=()=>jumpTo(p.position-1);const cell=el('td');cell.append(jump);const letterCell=el('td',p.letter);if(englishLetter(p.letter))letterCell.append(el('small',englishLetter(p.letter),'english-term-label'));row.append(letterCell,cell,el('td',verseAt(snapshot.verses,p.position-1)||'—'),el('td',String(snapshot.offsets[p.position-1]+1)),el('td',p.valid?'Yes':'No'));if(source.mask[snapshot.offsets[p.position-1]]===2)row.className='crossed';table.append(row);});
 box.append(table);d.append(el('h4','Exact letter verification'),box);
}
$('expandGrid').onclick=()=>{expandedGrid=!expandedGrid;$('gridPanel').classList.toggle('grid-expanded',expandedGrid);$('expandGrid').textContent=expandedGrid?'Exit full screen':'Expand grid';if(!expandedGrid)$('gridPanel').scrollIntoView?.({block:'start'});};
$('search').onclick=()=>runBibleSearch();
$('export').onclick=()=>exportBible();
for(const id of ['min','max','direction'])$(id).addEventListener('input',invalidate);

// Version 2: independent Bible editions, dictionary lookup, and combined searches.
const corpusCache=new Map(),lexCache=new Map();
let bibleWorker=null,bibleReject=null,bibleCancelled=false;
const bibleSettings=['hideOneSkip','hideOneSkipSettings','language','bibleEdition','streamAll','min','max','direction','clearTerms','addTerm','lookupLex','lexQuery','phoneticGo','phoneticQuery'];
async function getJSON(path,cache){if(cache.has(path))return cache.get(path);const r=await fetch(path);if(!r.ok)throw Error('Unable to read '+path+' ('+r.status+'). Serve the dist folder over HTTP.');const v=await r.json();cache.set(path,v);return v;}
let verseState=null,verseEpoch=0;
function closeVerse(){verseEpoch++;verseState=null;$('verseWindow').hidden=true;}
$('closeVerse').onclick=closeVerse;
document.addEventListener?.('keydown',e=>{if(e.key==='Escape'&&!$('verseWindow').hidden)closeVerse();});
$('previousVerseLetter').onclick=()=>{if(verseState&&verseState.p>0)return inspectVerse(verseState.p-1,verseState.source,verseState.group,verseState.focus);};
$('nextVerseLetter').onclick=()=>{if(verseState&&verseState.p+1<verseState.group.n.letters.length)return inspectVerse(verseState.p+1,verseState.source,verseState.group,verseState.focus);};
async function inspectVerse(p,source,group,focus){
 const epoch=++verseEpoch,loc=locate(group.n.verses,p);if(!loc)return;
 verseState={p,source,group,focus};focus(p);$('verseWindow').hidden=false;
 $('versePosition').textContent=group.n.letters[p]+(englishLetter(group.n.letters[p])?' — '+englishLetter(group.n.letters[p]):'')+' • Position '+(p+1).toLocaleString()+' • '+loc.ref;const labels=selectedResult?.source===source?[...(selectedResult.labelsByOffset?.get(group.n.offsets[p])||[])]:[];for(const term of labels)$('versePosition').append(el('small',bilingualLabel(bibleResults,term),'english-term-label'));
 $('previousVerseLetter').disabled=p===0;$('nextVerseLetter').disabled=p>=group.n.letters.length-1;
 const target=$('verseContent');target.replaceChildren(el('p','Loading KJV verse…','hint'));
 try{
  const map=source.id==='kjv'?{}:await getJSON('./hebrew-verse-map.json',corpusCache);
  const result=kjvReferences(loc.ref,source.id,map),items=[];
  if(result.note)items.push(el('p',result.note,'hint'));
  for(const ref of result.refs){const m=ref.match(/^(.*) (\d+:\d+)$/);if(!m)continue;
   const data=await getJSON('./corpora/kjv/'+encodeURIComponent(m[1])+'.json',corpusCache);
   items.push(el('strong',ref));items.push(el('p',data[m[2]]||'No numbered KJV verse is available for this reference.'));
  }
  if(epoch===verseEpoch)target.replaceChildren(...items);
 }catch(e){if(epoch===verseEpoch)target.replaceChildren(el('p',e.message,'error'));}
}
function editionChanged(){
 const id=activeEdition(),hebrew=id!=='kjv',previousAll=allSelected();
 $('hebrewEditionRow').hidden=!hebrew;$('hebrewLookup').hidden=!hebrew;$('addTerm').hidden=hebrew;
 if(lastHebrew!==hebrew){lastHebrew=hebrew;resetTerms();$('lexQuery').value='';$('phoneticQuery').value='';$('phoneticResult').replaceChildren();}
 $('lexResults').replaceChildren();
 $('bibleCoverage').textContent=id==='all'?'Complete 39-book Koren and Westminster Leningrad Old Testaments. Corresponding references can be compared.':id==='koren'?'Complete 39-book Koren Old Testament (Steve Gross transcription via Fourmilab).':id==='wlc'?'Complete 39-book Old Testament (written consonants).':'Complete 66-book Authorized KJV (1769).';
 $('streamSentence').disabled=hebrew;if(hebrew)$('streamSentence').checked=false;else if(previousAll)$('streamSentence').checked=true;
 $('sentenceChoice').hidden=hebrew;
 $('streamNote').textContent=hebrew?'Verse initials are available; Hebrew sentence and paragraph boundaries are not recorded.':'Verse initials replace paragraph initials because paragraph boundaries are not stored. Sentence initials use punctuation within each verse.';
 updateAll();invalidate();
}
$('language').onchange=editionChanged;$('bibleEdition').onchange=editionChanged;
$('clearTerms').onclick=()=>{resetTerms();invalidate()};
$('addTerm').onclick=()=>{if(activeEdition()==='kjv'){addTerm();invalidate()}};
$('streamAll').onclick=()=>{const select=!allSelected();for(const [_,id] of streams)if(!$(id).disabled)$(id).checked=select;updateAll();invalidate()};
for(const [_,id] of streams)$(id).onchange=()=>{updateAll();invalidate()};
resetTerms();
$('strongForm').onsubmit=e=>{e.preventDefault();return lookupStrong()};
$('lookupLex').onclick=e=>{e?.preventDefault?.();return lookupStrong()};
let lookupEpoch=0;
async function lookupStrong(){
 const target=$('lexResults'),query=$('lexQuery').value.trim(),epoch=++lookupEpoch;target.replaceChildren();
 if(!query){target.append(el('p','Enter an English word or a Strong’s number.','hint'));return;}
 $('lookupLex').disabled=true;
 try{
 target.append(el('p','Looking up Strong’s Concordance…','hint'));
 const data=await getJSON('./lexicons/strong.json',lexCache);
 if(epoch!==lookupEpoch||activeEdition()==='kjv')return;
 const hits=lexicalLookup(data,query,40);target.replaceChildren();
 if(!hits.length){target.append(el('p','No entries found. Try a different English word or Strong’s number.','hint'));return;}
 for(const entry of hits){
 const card=el('div',undefined,'lexCard'),top=el('div',undefined,'section-head'),word=el('strong',entry.word+' '+(entry.translit||''));
 word.dir='auto';top.append(word,el('strong',entry.id,'strong-id'));
 card.append(top,el('p',entry.definition||entry.gloss||'Definition unavailable'));
 if(entry.usage&&entry.usage!==entry.definition)card.append(el('p','KJV renderings: '+entry.usage,'hint'));
 const term=appendTerm('',entry.word),add=el('button','Add to Search Terms','secondary');add.type='button';
 add.onclick=()=>{if(searching||activeEdition()==='kjv'||!term)return;const added=addTerm(term,true,entry.id,{kind:'strong',strong:entry.id,translit:entry.translit||'',gloss:entry.gloss||'',definition:entry.definition||''});invalidate();add.textContent=added?'Added to Search Terms':'Already added';};
 card.append(add);target.append(card);
 }
 }catch(e){target.replaceChildren(el('p',e.message,'error'))}finally{$('lookupLex').disabled=searching;}
}
function workerRequest(data,label){
 return new Promise((resolve,reject)=>{const w=new Worker('./search-worker.mjs?rev=partial-results-1',{type:'module'});bibleWorker=w;bibleReject=reject;const done=()=>{w.terminate();if(bibleWorker===w){bibleWorker=null;bibleReject=null;}};
 w.onmessage=e=>{if(e.data.progress){const p=e.data.progress;status('searchStatus',(p.phase==='scan'?'Searching ':p.phase==='rank'?'Ranking distinct crossings in ':'Checking crossings in ')+label+(p.stream==='all'?'':' • '+streamLabel(p.stream)));return;}done();e.data.error?reject(Error(e.data.error)):resolve(e.data.result)};
 w.onerror=e=>{done();reject(Error(e.message||'Bible search worker failed'))};
 w.postMessage(data);
 });
}
function bibleWorkerSearch(mapped,terms,min,max,direction,label){return workerRequest({streams:mapped.map(n=>({stream:n.stream,letters:n.letters,offsets:n.offsets})),terms,min,max,direction,mode:'edition'},label);}
function selectedResultModes(){return resultMethods.filter(([mode,id])=>baseResults?.modes.includes(mode)&&$(id).checked).map(([mode])=>mode);}
function syncResultFilters(visible=baseResults?.modes||[]){$('resultFilters').hidden=!baseResults;for(const [mode,id] of resultMethods){$(id).checked=visible.includes(mode);$(id).disabled=searching||!baseResults?.modes.includes(mode);$(id).closest('label').hidden=!!baseResults&&!baseResults.modes.includes(mode);}}
async function filteredResults(base,visible=base.modes,hideOne=$('hideOneSkip').checked){
 if(!hideOne&&visible.length===base.modes.length)return base;
 const sources=[];
 for(const source of base.sources){
  const chosen=source.groups.filter(g=>visible.includes(g.stream));
  const groups=chosen.map(g=>({stream:g.stream,chunks:g.chunks,count:g.count,rawCount:g.rawCount,hiddenOne:g.hiddenOne,offsets:g.n.offsets}));
  const result=await workerRequest({mode:'filter',groups,terms:base.terms,hideOne},source.label);
  if(bibleCancelled)throw Error('Filtering cancelled.');
  sources.push({...source,summaryCache:new Map(),mask:result.mask,ranked:result.ranked,crossIndex:result.crossIndex,groups:result.groups.map((g,i)=>({...g,n:chosen[i].n}))});
 }
 return {...base,sources,visibleModes:visible,hideOne};
}
async function applyResultFilters(){
 if(!baseResults||searching)return;
 const previous=bibleResults||baseResults,visible=selectedResultModes(),hideOne=$('hideOneSkip').checked;
 closeVerse();setBibleBusy(true);bibleCancelled=false;$('export').disabled=true;
 try{bibleResults=await filteredResults(baseResults,visible,hideOne);displayBibleResults(bibleResults);status('searchStatus','Results filtered and crossings recalculated without searching the Bible again.');}
 catch(e){bibleResults=previous;$('hideOneSkip').checked=!!previous.hideOne;$('hideOneSkipSettings').checked=!!previous.hideOne;syncResultFilters(previous.visibleModes||baseResults.modes);status('searchStatus',e.message,true);}
 finally{setBibleBusy(false);$('export').disabled=!bibleResults;}
}
$('hideOneSkipSettings').onchange=()=>{ $('hideOneSkip').checked=$('hideOneSkipSettings').checked; return applyResultFilters(); };
$('hideOneSkip').onchange=()=>{$('hideOneSkipSettings').checked=$('hideOneSkip').checked;return applyResultFilters();};
for(const [_,id] of resultMethods)$(id).onchange=applyResultFilters;
$('cancelBible').onclick=()=>{bibleCancelled=true;if(bibleWorker){bibleWorker.terminate();bibleWorker=null;}if(bibleReject){bibleReject(Error('Search cancelled.'));bibleReject=null;}};
function setBibleBusy(on){
 searching=on;$('search').disabled=on;$('cancelBible').hidden=!on;
 bibleSettings.forEach(id=>$(id).disabled=on);
 streams.forEach(([_,id])=>$(id).disabled=on);
 resultMethods.forEach(([mode,id])=>$(id).disabled=on||!baseResults?.modes.includes(mode));
 termRows.forEach(r=>{r.input.disabled=on;r.remove.disabled=on});
 if(!on){$('streamSentence').disabled=activeEdition()!=='kjv';updateAll();}
}
async function runBibleSearch(){
 const edition=activeEdition(),scope='all',hebrew=edition!=='kjv',modes=selectedStreams();
 const options={finals:true,digits:false};const terms=[...new Map(termValues().map(t=>normalize(t,options).letters).filter(t=>t.length).map(t=>[t.join(''),t])).values()];
 const termLabels=captureLabels(termRows);const min=Number($('min').value),max=Number($('max').value),direction=$('direction').value;
 try{if(!terms.length)throw Error(hebrew?'Use Strong’s or phonetic transliteration and add at least one Hebrew entry to Search Terms.':'Enter at least one English search term.');if(!modes.length)throw Error('Select at least one letter stream.');
 if(hebrew&&terms.some(t=>t.some(c=>!/^[\u05d0-\u05ea]$/.test(c))))throw Error('Use Hebrew terms from Strong’s or phonetic transliteration.');
 if(!hebrew&&terms.some(t=>t.some(c=>!/[A-Z]/.test(c))))throw Error('Use English search terms for the KJV.');
 const tasks=selections(edition,scope);plan(100,terms,min,max,direction);
 invalidate();setBibleBusy(true);bibleCancelled=false;const sources=[];let scanned=0;
 const ids=[...new Set(tasks.map(t=>t.id))];
 for(const id of ids){
  const group=tasks.filter(t=>t.id===id),label=group[0].label,mapped=[];
  for(const stream of modes){const parts=[];
   for(let i=0;i<group.length;i++){if(bibleCancelled)throw Error('Search cancelled.');const t=group[i];
    status('searchStatus','Preparing '+t.book+' • '+label+' • '+streamLabel(stream)+' ('+(i+1)+' / '+group.length+')');
    const data=await getJSON('./corpora/'+t.id+'/'+encodeURIComponent(t.book)+'.json',corpusCache);if(bibleCancelled)throw Error('Search cancelled.');
    parts.push(mappedCorpus(t.book,data,options,stream));}
   const n=mergeMappedBooks(parts);parts.length=0;n.stream=stream;mapped.push(n);scanned+=n.letters.length;
  }
  const r=await bibleWorkerSearch(mapped,terms,min,max,direction,label);if(bibleCancelled)throw Error('Search cancelled.');
  sources.push({id,label,books:group.length,mask:r.mask,ranked:r.ranked,crossIndex:r.crossIndex,partial:r.partial,retainedCandidates:r.retainedCandidates,groups:r.groups.map((g,i)=>({...g,n:mapped[i]}))});
  if(r.partial)break;
 }
 baseResults={sources,terms,termLabels,scanned,edition,modes,visibleModes:modes,hideOne:false,partial:sources.some(s=>s.partial),unsearchedEditions:ids.slice(sources.length)};syncResultFilters(modes);bibleResults=$('hideOneSkip').checked?await filteredResults(baseResults,modes,true):baseResults;displayBibleResults(bibleResults);status('searchStatus',baseResults.partial?'Partial results: safety limit reached. Refine your search with a smaller skip range or longer terms.':'Search finished. Every qualifying match is ranked by distinct crossings across search methods. '+($('hideOneSkip').checked?'All one-skip hits hidden.':'One-skip matches appear only when they cross another distinct match.')+'');$('export').disabled=false;
 }catch(e){status('searchStatus',e.message,true);}finally{setBibleBusy(false);}
}
function sharedAcross(source,group,m,r){
 if(r.sources.length!==2)return false;
 const other=r.sources.find(x=>x!==source),g=other?.groups.find(x=>x.stream===group.stream);if(!g)return false;
 if(!g.refMap)g.refMap=new Map(g.n.verses.map(v=>[v.ref,v]));
 const target=m.positions.map(p=>{const x=locate(group.n.verses,p),v=x&&g.refMap.get(x.ref);return v&&v.start+x.offset-1<v.end?v.start+x.offset-1:null;});
 if(target.some(p=>p===null))return false;
 if(!target.every((p,i)=>p===target[0]+i*m.skip&&g.n.letters[p]===Array.from(m.term)[i]))return false;
 return Math.abs(m.skip)!==1||target.some(p=>other.mask[g.n.offsets[p]]===2);
}

function rankedEntry(source,rankIndex){const code=source.ranked[rankIndex],group=source.groups[Math.floor(code/RANK_BASE)],index=code%RANK_BASE;return {source,group,index,score:group.scores[index]};}
function displayBibleResults(r){
 const all=r.sources.flatMap(s=>s.groups),sum=key=>all.reduce((n,g)=>n+(g[key]??0),0),total=sum('count');
 $('total').textContent=total.toLocaleString();$('scanned').textContent=r.scanned.toLocaleString();$('tested').textContent=r.terms.length;
 const target=$('matches');target.className='ranked-results';target.replaceChildren();
 if(r.partial){const warning=el('div',undefined,'partial-warning');warning.append(el('strong','Partial results — safety limit reached'));for(const s of r.sources.filter(s=>s.partial)){const p=s.partial;warning.append(el('p',s.label+': '+p.retainedCandidates.toLocaleString()+' candidate hits retained; stopped at '+streamLabel(p.stream)+' · '+bilingualLabel(r,p.term)+' · skip '+p.skip+' ('+p.reason+').'));}if(r.unsearchedEditions?.length)warning.append(el('p','Additional Bible edition(s) were not searched.'));warning.append(el('p','Counts and crossings apply only to the retained portion. Refine your search using a smaller skip range or longer terms.'));target.append(warning);}
 target.append(el('p',sum('crossings').toLocaleString()+' crossing hits · '+sum('hiddenOne').toLocaleString()+' isolated one-skip hits hidden'+($('hideOneSkip').checked?' · '+sum('removedOne').toLocaleString()+' additional one-skip hits hidden':''),'hint'),el('p','Ranked by number of distinct overlapping occurrences in the same Bible edition. ELS = all letters · WI = word initials · SI = sentence initials · VI = verse initials.','rank-legend'));
 if(!total){target.append(el('p',r.partial?'No qualifying matches in the retained portion. Refine your search to check further.':'No qualifying matches.','empty'));closeVerse();snapshot=null;selectedResult=null;$('detail').className='empty';$('detail').textContent='No qualifying matches to verify.';return;}
 // Merge already-ranked edition arrays in linear time, without re-sorting on the main thread.
 const SOURCE_BASE=2**30,merged=r.sources.length>1?new Uint32Array(total):null;
 if(merged){const at=r.sources.map(()=>0);for(let n=0;n<total;n++){let best=-1,bestScore=-1;for(let i=0;i<r.sources.length;i++){const s=r.sources[i];if(at[i]>=s.ranked.length)continue;const {score}=rankedEntry(s,at[i]);if(score>bestScore){bestScore=score;best=i;}}merged[n]=best*SOURCE_BASE+at[best]++;}}
 const get=n=>{if(!merged)return rankedEntry(r.sources[0],n);const code=merged[n];return rankedEntry(r.sources[Math.floor(code/SOURCE_BASE)],code%SOURCE_BASE);};
 const list=el('div',undefined,'match-list'),nav=el('div',undefined,'page-nav'),before=el('button','Previous','secondary'),after=el('button','Next','secondary'),page=el('input'),pageLabel=el('label','Page'),maxPage=Math.max(1,Math.ceil(total/30)),state={page:1};
 page.type='number';page.min=1;page.max=maxPage;pageLabel.append(page);nav.append(before,pageLabel,after,el('small','of '+maxPage));target.append(list,nav);
 function render(){page.value=state.page;before.disabled=state.page<=1;after.disabled=state.page>=maxPage;list.replaceChildren();
  for(let n=(state.page-1)*30;n<Math.min(total,state.page*30);n++){
   const {source,group,index,score}=get(n),m=unpackMatch(group,index,r.terms),loc=locate(group.n.verses,m.start),b=el('button',undefined,'match'+(score?' crossed':''));
   const left=el('span'),headline=el('span',undefined,'ranked-hit-heading');headline.append(el('strong',m.term));const caption=termCaption(r,m.term);if(caption){caption.classList.add('inline-term-label');headline.append(caption);}headline.append(el('span',streamAbbr(group.stream),'method-chip'),el('small','skip '+(m.skip>0?'+':'')+m.skip));left.append(headline);left.append(el('small',score.toLocaleString()+' distinct crossing'+(score===1?'':'s')+(sharedAcross(source,group,m,r)?' · shared in both editions':''),'cross-count'));
   b.append(left,el('small',source.label+' · '+(loc?.ref||'')+' · position '+(m.start+1).toLocaleString()));b.onclick=()=>{target.querySelectorAll('.match').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');selectMatch(source,group,index,true);};const card=el('div',undefined,'result-hit-card');card.append(b);if(score){card.append(crossingSummary(source,group,index,m,r));const details=el('details',undefined,'crossing-detail-toggle');details.append(el('summary','Shared letters & references ('+score.toLocaleString()+')'));details.addEventListener('toggle',()=>{if(details.open&&details.children.length===1)details.append(crossingList(source,group,index,m,r));});card.append(details);}list.append(card);
  }}
 before.onclick=()=>{if(state.page>1){state.page--;render()}};after.onclick=()=>{if(state.page<maxPage){state.page++;render()}};page.onchange=()=>{state.page=Math.max(1,Math.min(maxPage,Math.floor(Number(page.value)||1)));render()};render();const first=get(0);selectMatch(first.source,first.group,first.index,false);
}
function exportBible(){
 const r=bibleResults;if(!r)return;const q=x=>'"'+String(x).replace(/"/g,'""')+'"',parts=[['edition','starting_reference','letter_stream','search_type','term','english_meaning_or_transliteration','signed_skip','positions_1_based','verse_refs_and_offsets','shared_reference_positions','crossing','distinct_crossing_count','partial_search'].map(q).join(',')+'\n'];let batch=[];
 const cursor=r.sources.map(()=>0);while(true){let best=-1,score=-1;for(let s=0;s<r.sources.length;s++){const source=r.sources[s];if(cursor[s]>=source.ranked.length)continue;const v=rankedEntry(source,cursor[s]);if(v.score>score){best=s;score=v.score;}}if(best<0)break;const {source:s,group:g,index:i}=rankedEntry(r.sources[best],cursor[best]++);
  const m=unpackMatch(g,i,r.terms);batch.push([s.id,locate(g.n.verses,m.start)?.ref||'',streamLabel(g.stream),streamAbbr(g.stream),m.term,termEnglish(r,m.term,true),m.skip,m.positions.map(p=>p+1).join(' '),m.positions.map(p=>{const v=locate(g.n.verses,p);return v?v.ref+' #'+v.offset:''}).join('; '),sharedAcross(s,g,m,r),m.crossing,m.crossingCount,r.partial?'yes':'no'].map(q).join(','));
  if(batch.length>=1000){parts.push(batch.join('\n')+'\n');batch=[];}
 }
 if(batch.length)parts.push(batch.join('\n')+'\n');
 const u=URL.createObjectURL(new Blob(parts,{type:'text/csv;charset=utf-8'})),a=Object.assign(document.createElement('a'),{href:u,download:'Bible-ELS-results.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
editionChanged();
$('phoneticForm').onsubmit=async e=>{e.preventDefault();const target=$('phoneticResult'),input=$('phoneticQuery').value.trim();target.replaceChildren();if(searching||activeEdition()==='kjv')return;$('phoneticGo').disabled=true;
 try{target.append(el('p','Looking up English pronunciation…','hint'));const r=await transliterate(input);if(activeEdition()==='kjv'||$('phoneticQuery').value.trim()!==input)return;target.replaceChildren();
 if(r.missing.length)target.append(el('p','No pronunciation found for: '+r.missing.join(', ')+'.','hint'));
 if(r.approximate?.length)target.append(el('p','Approximate spelling: '+r.approximate.join(', '),'hint'));
 const field=el('input');field.type='text';field.dir='rtl';field.value=r.text;field.setAttribute('aria-label','Editable Hebrew phonetic spelling');
 const add=el('button','Add phonetic spelling to search terms','secondary');add.type='button';add.onclick=()=>{if(searching||activeEdition()==='kjv')return;const term=appendTerm('',field.value);if(!term){add.textContent='Enter a Hebrew spelling';return;}add.textContent=addTerm(term,true,'PHON',{kind:'phonetic',english:input})?'Added to Search Terms':'Already added';invalidate();};
 target.append(field,add);
 for(const word of r.words.filter(w=>w.spellings.length>1))target.append(el('p',word.word+': '+word.spellings.join(' / '),'hint'));
 }catch(err){target.replaceChildren(el('p',err.message,'error'));}finally{$('phoneticGo').disabled=searching;}};

