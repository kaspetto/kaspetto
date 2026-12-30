import {stream,labels} from './multi.mjs?v=ac9123d'
let batch=null
import {normalize,plan,verify,initialStream} from './engine.mjs?v=ac9123d';
const $=id=>document.getElementById(id);
let imported=null, snapshot=null, result=null, worker=null, busy=false;
const status=(id,msg,error=false)=>{$(id).textContent=msg;$(id).classList.toggle('error',error)};
const opts=()=>({digits:$('digits').checked});
const norm=()=> ['all','els'].includes($('stream').value)?normalize($('source').value,opts()):initialStream($('source').value,$('stream').value,opts());
function invalidate(){
  $('cancelCode').hidden=true
  $('stats').title=batch||$('stream').value==='all'?'Select one document and one letter stream to compare shuffled text.':''

  if(worker){worker.terminate();worker=null;busy=false;$('search').disabled=false;}
  snapshot=null;result=null;$('stats').disabled=true;$('export').disabled=true;
  for(const id of ['total','scanned','tested'])$(id).textContent='—';
  $('matches').className='empty';$('matches').textContent='Search your document to view matches.';
  $('detail').className='empty';$('detail').textContent='Select a match to inspect letter positions and skip distance.';
  $('statResults').replaceChildren();status('statStatus','');status('searchStatus','');
  $('charCount').textContent=norm().letters.length.toLocaleString()+' searchable letters';
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type}));const a=Object.assign(document.createElement('a'),{href:u,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function inputs(){const n=batch?{letters:[]}:norm(), terms=$('terms').value.split(/\r?\n/).map(x=>normalize(x,opts()).letters).filter(x=>x.length);const unique=[...new Map(terms.map(t=>[t.join(''),t])).values()];if(!batch&&!n.letters.length)throw Error('Import or paste a document first.');if(!unique.length)throw Error('Enter at least one search term.');const min=Number($('min').value),max=Number($('max').value),direction=$('direction').value;const cost=plan(n.letters.length,unique,min,max,direction);if(cost>150000000)throw Error('This search is too large for a mobile browser. Narrow the maximum skip, term count or source text.');return {...n,terms:unique,min,max,direction,cost,source:$('source').value};}
function runWorker(data,progress){return new Promise((resolve,reject)=>{if(worker)worker.terminate();worker=data.batch?new Worker('./archive-worker.js?v=ac9123d'):new Worker('./search-worker.mjs?v=ac9123d',{type:'module'});const w=worker;w.onmessage=e=>{if(e.data.msg){status('searchStatus',e.data.scanned.toLocaleString()+' checked · '+e.data.msg);return}if(e.data.cacheFailed)return;if(e.data.progress){progress?.(e.data.progress,e.data.hits);return;}w.terminate();if(worker===w)worker=null;e.data.error?reject(Error(e.data.error)):resolve(e.data.result);};w.onerror=e=>{w.terminate();worker=null;reject(Error(e.message||'Search worker failed.'));};w.postMessage(data);});}
function displayResult(r){$('total').textContent=r.count.toLocaleString();$('scanned').textContent=(r.letters??snapshot.letters.length).toLocaleString();$('tested').textContent=snapshot.terms.length;
$('matches').className='';$('matches').replaceChildren();
const counts=el('p',snapshot.terms.map((t,i)=>t.join('')+': '+r.byTerm[i]).join(' · '),'hint');$('matches').append(counts);
if(r.counts)$('matches').append(el('p',Object.entries(r.counts).map(([k,v])=>labels[k]+' '+v.toLocaleString()).join(' · '),'formula'));
if(!r.matches.length){$('matches').append(el('div','No matches with these settings.','empty'));return;}
if(r.count>r.matches.length)$('matches').append(el('p','Showing '+r.matches.length+' matches; total is exact.','hint'));
const list=el('div',undefined,'match-list');r.matches.forEach((m,i)=>{const b=el('button',undefined,'match');const left=el('span',m.term);if(m.doc)left.append(el('small',labels[m.key]+' · '+String(m.doc.title).slice(0,70)+' · '+m.doc.id));left.append(el('small','  •  skip '+(m.skip>0?'+':'')+m.skip));b.append(left,el('small','Position '+(m.start+1)));b.onclick=()=>{list.querySelectorAll('.match').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');showDetail(m);};list.append(b);});$('matches').append(list);list.firstChild.click();}
function showDetail(m){const d=$('detail');d.className='';d.replaceChildren();let context=snapshot
if(m.doc){
 context={...stream(m.doc.source,m.key,snapshot.options),source:m.doc.source}
 d.append(el('strong',labels[m.key]+' · '+m.doc.title+' '+m.doc.id))
}
const proof=verify(context.letters,m);const a=m.positions;const lo=Math.min(...a),hi=Math.max(...a),w=Math.min(22,Math.max(8,Math.abs(m.skip)));d.append(el('h3',m.term+' · skip '+(m.skip>0?'+':'')+m.skip),el('div','Position = '+(m.start+1)+' + i × ('+m.skip+'), where i = 0 to '+(a.length-1)+'. '+(proof.every(x=>x.valid)?'All letters verified.':'Verification failed.'),'formula'));
const wrap=el('div',undefined,'gridwrap'),grid=el('div',undefined,'lettergrid');grid.style.gridTemplateColumns='repeat('+w+',25px)';
if(hi-lo<=1500){const start=Math.max(0,lo-w),end=Math.min(context.letters.length-1,hi+w),hits=new Set(a);for(let p=start;p<=end;p++){const c=el('span',context.letters[p],'cell'+(hits.has(p)?' hit':''));c.title='Position '+(p+1);grid.append(c);}wrap.append(grid);d.append(el('p','Grid starts at position '+(start+1)+'. Highlighted cells form the match.','hint'),wrap);}else{d.append(el('p','Wide match: sampled match letters and exact positions are shown below.','hint'));proof.forEach(p=>{const c=el('span',p.letter,'cell hit');c.title='Position '+p.position;grid.append(c);});wrap.append(grid);d.append(wrap);}
const box=el('div',undefined,'proof'),table=el('table'),head=el('tr');['Index','Stream position','Source offset (1-based)','Letter','Verified'].forEach(x=>head.append(el('th',x)));table.append(head);proof.forEach((p,i)=>{const row=el('tr');[i,p.position,context.offsets[p.position-1]+1,p.letter,p.valid?'Yes':'No'].forEach(x=>row.append(el('td',String(x))));table.append(row);});box.append(table);d.append(box);
const start=Math.max(0,context.offsets[lo]-35),end=Math.min(context.source.length,context.offsets[hi]+36);if(end-start<1500){const q=el('p',context.source.slice(start,end),'hint');q.dir='auto';d.append(el('strong','Source excerpt'),q);}}
function chooseBatch(value,message){
 batch=value
 $('batchInfo').hidden=!value
 $('batchText').textContent=message||''
 $('search').textContent=value?'Search all imported records':'Search document'
 invalidate()
}
function openBatch(value,message){
 chooseBatch(value,message)
 $('batchInfo').scrollIntoView({block:'start'})
 $('terms').focus({preventScroll:true})
}
$('single').onclick=()=>chooseBatch(null)
$('cancelCode').onclick=()=>{invalidate();status('searchStatus','Search stopped.')}
$('source').addEventListener('input',()=>{if(batch)chooseBatch(null)})
$('bulk').onclick=()=>{
 const count=pages.length*pageSize+tail.length
 if(!count)return
 const copy=pages.slice()
 if(tail.length)copy.push(new Blob([JSON.stringify(tail)]))
 openBatch({pages:copy},count.toLocaleString()+' records · '+query+' · '+scanField+(scan?' · Snapshot so far':''))
}
$('whole').onclick=()=>{
 const local=pick.value==='8',file=local?$('dump').files[0]:null
 if(local&&!file){status('log','Choose a local Jmail file first.',true);return}
 const field=$('field').value
 openBatch({whole:true,file,field},(local?file.name+' · Emails only':catalog[2].count.toLocaleString()+' emails · '+Math.ceil(catalog[2].size/1048576)+' MB per search')+' · '+$('field').selectedOptions[0].text+' · Read during search, one email at a time.')
}
$('search').onclick=async()=>{
 try{
  invalidate()
  const s=inputs(),multi=batch||$('stream').value==='all'
  busy=true;$('search').disabled=true;$('cancelCode').hidden=false
  status('searchStatus','Searching…')
  const settings={terms:s.terms,min:s.min,max:s.max,direction:s.direction,stream:$('stream').value,options:opts()}
  const data=batch?.whole?{batch:settings,indices:[2],file:batch.file,field:batch.field,q:'',cache:$('keep').checked,interval:0}:
   multi?{...settings,mode:'multi',pages:batch?.pages||[new Blob([JSON.stringify([{body:s.source,title:'Current document',id:''}])])]}:{...s,mode:'search'}
  const r=await runWorker(data,(n,h)=>status('searchStatus',n.toLocaleString()+' records checked · '+h.toLocaleString()+' matches'))
  snapshot={...s,options:settings.options};result=r;displayResult(r)
  status('searchStatus',multi?r.matched.toLocaleString()+' of '+r.records.toLocaleString()+' records matched · '+r.empty+' without text. Positions restart for each record and form.':'Completed. Positions are 1-based in the selected letter stream.')
  $('stats').disabled=!!multi;$('export').disabled=false
 }catch(e){status('searchStatus',e.message,true)}
 finally{busy=false;$('search').disabled=false;$('cancelCode').hidden=true}
}
$('stats').onclick=async()=>{if(!snapshot)return;try{const trials=Number($('trials').value),seed=Number($('seed').value);if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('Enter an integer seed from 0 to 4294967295.');if(snapshot.cost*trials>250000000)throw Error('Too many comparisons for this search range. Reduce trials or search size.');$('stats').disabled=true;$('search').disabled=true;status('statStatus','Comparing shuffled texts…');const r=await runWorker({...snapshot,mode:'stats',trials,seed},n=>status('statStatus','Completed '+n+' of '+trials+' trials'));const target=$('statResults');target.replaceChildren();target.append(el('div','Observed: '+r.observed+' • Mean shuffled: '+r.mean.toFixed(2)+' • Empirical p: '+r.p.toFixed(4),'formula'));target.append(el('p',r.exceed+' of '+r.trials+' random samples had at least as many matches. Seed: '+r.seed+'.','hint'));const f=new Map();r.counts.forEach(c=>f.set(c,(f.get(c)||0)+1));const max=Math.max(...f.values());for(const [c,n] of [...f].sort((a,b)=>a[0]-b[0]).slice(0,40)){const row=el('div',undefined,'hist-row'),bar=el('div',undefined,'bar');bar.style.width=(100*n/max)+'%';row.append(el('span',String(c)),bar,el('span',String(n)));target.append(row);}status('statStatus','Comparison completed.');}catch(e){status('statStatus',e.message,true);}finally{$('stats').disabled=!snapshot;$('search').disabled=false;}};
$('export').onclick=()=>{if(!result)return;const quote=x=>'"'+String(x).replace(/"/g,'""')+'"';const lines=['record,form,term,start_1_based,skip,positions_1_based',...result.matches.map(m=>[m.doc?.id?"ID "+m.doc.id:"Document",labels[m.key||$("stream").value],m.term,m.start+1,m.skip,m.positions.map(x=>x+1).join(' ')].map(quote).join(','))];download('ELS-results.csv',lines.join('\n'),'text/csv;charset=utf-8');};
$('saveText').onclick=()=>download('extracted-text.txt',$('source').value,'text/plain;charset=utf-8');
for(const id of ['source','terms','min','max','direction','digits','stream'])$(id).addEventListener('input',invalidate);
$('clear').onclick=()=>{if($('source').value&&!confirm('Clear the current text?'))return;chooseBatch(null);imported=null;$('source').value='';$('scopeRow').classList.add('hidden');status('importStatus','');invalidate();};
$('sample').onclick=()=>{chooseBatch(null);imported=null;$('scopeRow').classList.add('hidden');$('source').value='A x B y C z D. This example contains a deliberately planted ELS: A B C D at skip +2. Try forward and reverse searches.';$('terms').value='ABCD\nDCBA';$('min').value=1;$('max').value=10;invalidate();};
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('active',t===b);t.setAttribute('aria-pressed',String(t===b));});document.querySelectorAll('.tab-content').forEach(t=>t.classList.toggle('hidden',t.id!==b.dataset.tab));});
function extracted(full,body,name,email=null){
 chooseBatch(null)
 const select=$('scope')
 select.replaceChildren()
 if(email){
  imported={body,subject:email.subject,both:[email.subject,body].filter(Boolean).join('\n\n')}
  for(const [key,label] of [['both','Body + subject'],['body','Body only'],['subject','Subject only']]){
   const option=new Option(label,key)
   option.disabled=!imported[key]
   select.add(option)
  }
  select.value=email.field
 }else{
  imported={body:readable(body),full:readable(full)}
  select.add(new Option('Main body only','body'))
  select.add(new Option('Full document','full'))
  select.value='body'
 }
 $('scopeRow').classList.toggle('hidden',!email&&imported.full===imported.body)
 $('source').value=imported[select.value]
 invalidate()
 status('importStatus',name+' imported. Review the text before searching.')
}
$('scope').onchange=()=>{if(imported){$('source').value=imported[$('scope').value];invalidate();}};
function htmlExtract(html){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('script,style,noscript,template,svg,iframe').forEach(x=>x.remove());const text=node=>{const copy=node.cloneNode(true);copy.querySelectorAll('br, p, div, li, h1, h2, h3, h4, section, article, tr, blockquote').forEach(x=>x.append(document.createTextNode('\n')));return copy.textContent.replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n\n').trim();};const full=text(doc.body);doc.querySelectorAll('nav,header,footer,aside,form,button,[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true],.advertisement,.ads,.menu,.sidebar').forEach(e=>e.remove());const body=text(doc.querySelector('article,main,[role=main]')||doc.body);return {full,body:body||full};}
$('fetchUrl').onclick=async()=>{const b=$('fetchUrl');try{const url=new URL($('urlInput').value);if(!['https:','http:'].includes(url.protocol))throw Error('Enter a valid HTTP or HTTPS URL.');b.disabled=true;status('importStatus','Fetching page…');const res=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('Website returned '+res.status);const s=await res.text(),v=htmlExtract(s);extracted(v.full,v.body,url.hostname);}catch(e){status('importStatus','Page unavailable: '+e.message+'. Save the web page as HTML and upload it, or paste its text.',true);}finally{b.disabled=false;}};
async function zipEntries(buffer){const view=new DataView(buffer),bytes=new Uint8Array(buffer),dec=new TextDecoder(),entries=new Map();let end=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){if(view.getUint32(p,true)===0x06054b50){end=p;break;}}if(end<0)throw Error('Invalid DOCX archive.');let p=view.getUint32(end+16,true),n=view.getUint16(end+10,true);for(let i=0;i<n;i++){if(view.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory.');const method=view.getUint16(p+10,true),size=view.getUint32(p+20,true),nameLen=view.getUint16(p+28,true),extra=view.getUint16(p+30,true),comment=view.getUint16(p+32,true),off=view.getUint32(p+42,true),name=dec.decode(bytes.slice(p+46,p+46+nameLen));if(/^word\/(document|header\d+|footer\d+)\.xml$/.test(name)){const start=off+30+view.getUint16(off+26,true)+view.getUint16(off+28,true);let data=bytes.slice(start,start+size);if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else if(method!==0)throw Error('Unsupported DOCX compression.');entries.set(name,dec.decode(data));}p+=46+nameLen+extra+comment;}return entries;}
function wordXml(s){const d=new DOMParser().parseFromString(s,'application/xml');return [...d.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')).join('\n');}
async function createOCR(){const lang=$('ocrLang').value;if(!window.Tesseract)throw Error('OCR engine unavailable.');const base=new URL('./vendor/',location.href).href;return await Tesseract.createWorker(lang,1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.js',langPath:lang==='eng'?base:'https://tessdata.projectnaptha.com/4.0.0_best',logger:m=>status('importStatus','OCR: '+m.status+' '+Math.round((m.progress||0)*100)+'%')});}
async function imageText(file){const w=await createOCR();try{return (await w.recognize(file)).data.text;}finally{await w.terminate();}}
function stripRepeated(pages){if(pages.length<3)return pages.join('\n\n');const counts=new Map();for(const page of pages){const lines=page.split('\n').filter(x=>x.trim());for(const x of new Set([...lines.slice(0,2),...lines.slice(-2)])){counts.set(x,(counts.get(x)||0)+1);}}return pages.map(p=>p.split('\n').filter(x=>(counts.get(x)||0)<Math.ceil(pages.length*.6)).join('\n')).join('\n\n');}
async function pdfText(file){const pdfjs=await import('./vendor/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',location.href).href;const pdf=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;const pages=[];let ocr=null;try{for(let i=1;i<=pdf.numPages;i++){status('importStatus','Reading PDF page '+i+' of '+pdf.numPages);const p=await pdf.getPage(i),content=await p.getTextContent();let text=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('');if(!text.trim()){ocr??=await createOCR();const viewport=p.getViewport({scale:1.7}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;text=(await ocr.recognize(canvas)).data.text;canvas.width=0;canvas.height=0;}pages.push(text);}return {full:pages.join('\n\n'),body:stripRepeated(pages)};}finally{if(ocr)await ocr.terminate();await pdf.destroy();}}
$('fileInput').onchange=async()=>{const f=$('fileInput').files[0];if(!f)return;$('fileInput').disabled=true;try{if(f.size>50*1024*1024)throw Error('Maximum file size is 50 MB.');status('importStatus','Reading '+f.name+'…');const ext=f.name.split('.').pop().toLowerCase();let out;if(ext==='pdf')out=await pdfText(f);else if(ext==='docx'){const entries=await zipEntries(await f.arrayBuffer()),body=wordXml(entries.get('word/document.xml')||'');if(!body)throw Error('No DOCX body text found.');const headers=[...entries].filter(([k])=>k.includes('header')).map(([,v])=>wordXml(v));const footers=[...entries].filter(([k])=>k.includes('footer')).map(([,v])=>wordXml(v));out={body,full:[...headers,body,...footers].join('\n')};}else if(['html','htm'].includes(ext))out=htmlExtract(await f.text());else if(f.type.startsWith('image/')||['png','jpg','jpeg','webp','bmp'].includes(ext)){const text=await imageText(f);out={full:text,body:text};}else if(['txt','md','csv'].includes(ext)||f.type.startsWith('text/')){const text=await f.text();out={full:text,body:text};}else throw Error('Unsupported file. Convert to PDF, DOCX, TXT, HTML or an image.');if(!out.full.trim())throw Error('No text was extracted.');extracted(out.full,out.body,f.name);}catch(e){status('importStatus','Import failed: '+e.message,true);}finally{$('fileInput').disabled=false;$('fileInput').value='';}};
invalidate();



const collections=[
 ['House, court & other',[0]],['All emails',[2]],['All documents',[0,1,3,4,5]],['Emails + documents',[2,0,1,3,4,5]],
 ['Documents · Vol. 8',[1]],['Documents · Vol. 9',[5]],['Documents · Vol. 10',[4]],['Documents · Set 11',[3]],['Local Jmail NDJSON / .gz',[]]]
const pick=$('collection'),list=$('records')
collections.forEach(([name],i)=>pick.add(new Option(name,i)))
pick.value='3'
const indices=()=>$('field').value==='subject'&&pick.value==='3'?[2]:collections[pick.value][1]
$('field').onchange=()=>pick.onchange()
pick.onchange=()=>{
 const subjectOption=$('field').querySelector('[value=subject]')
 subjectOption.disabled=!['1','3','8'].includes(pick.value)
 if(subjectOption.disabled&&$('field').value==='subject')$('field').value='body'
 const ids=indices()
 $('dump').hidden=!!ids.length
 $('estimate').textContent=ids.length?ids.reduce((s,i)=>s+catalog[i].count,0).toLocaleString()+' records · up to '+Math.ceil(ids.reduce((s,i)=>s+catalog[i].size,0)/1048576)+' MB per scan':'Choose a downloaded Jmail file'
}
pick.onchange()
let scan
const auto=$('autoPause'), slider=$('interval'), exact=$('exact')
const pauseEvery=()=>auto.checked?Number(slider.value):0
function configure(){
 exact.value=slider.value
 $('unit').textContent=slider.value==='1'?'match':'matches'
 $('mode').textContent=auto.checked?'Auto-pause on':'Continuous scan'
 if(!auto.checked&&!$('nextSet').hidden){
 $('nextSet').hidden=true
 $('log').textContent='Continuing…'
 }
 scan?.postMessage({settings:true,interval:pauseEvery()})
}
auto.onchange=configure
slider.oninput=()=>{auto.checked=true;configure()}
exact.oninput=()=>{if(exact.value&&exact.validity.valid){slider.value=exact.value;auto.checked=true;configure()}}
exact.onchange=()=>{slider.value=exact.value||slider.value;auto.checked=true;configure()}
const pageSize=50
let scanField='',pages=[],tail=[],page=0,query='',view=0
function controls(){
 const total=pages.length*pageSize+tail.length
 $('bulk').disabled=!total; $('bulk').textContent=total?'Import all '+total.toLocaleString()+' results':'Import all results';$('pager').hidden=!total
 $('rangeLabel').textContent=(page*pageSize+1)+'–'+Math.min(total,(page+1)*pageSize)+' of '+total.toLocaleString()
 $('previous').disabled=!page
 $('latest').disabled=$('forwardPage').disabled=(page+1)*pageSize>=total
}
async function display(n){
 const token=++view
 page=n
 controls()
 const rows=pages[n]?JSON.parse(await pages[n].text()):tail
 if(token!==view)return
 list.replaceChildren()
 list.scrollTop=0
 for(const row of rows)showRecord(row,query)
}
function collect(row){
 tail.push(row)
 if(page===pages.length)showRecord(row,query)
 if(tail.length===pageSize){
 pages.push(new Blob([JSON.stringify(tail)]))
 tail=[]
 }
 controls()
}
$('previous').onclick=()=>display(page-1)
$('forwardPage').onclick=()=>display(page+1)
$('latest').onclick=()=>display(pages.length-(tail.length?0:1))
function endScan(){
 scan?.terminate();scan=null
 $('stopScan').hidden=$('nextSet').hidden=true
}
$('stopScan').onclick=()=>{endScan();$('log').textContent=query+' · '+(pages.length*pageSize+tail.length).toLocaleString()+' found · Stopped'}
$('nextSet').onclick=()=>{$('nextSet').hidden=true;scan.postMessage({more:true});$('log').textContent='Continuing…'}
$('purge').onclick=async()=>{
 endScan()
 try{await caches.delete('els-jmail-20261102');$('log').textContent='Archive cache cleared.'}catch{$('log').textContent='Cache unavailable.'}
}
function showRecord(r,q){
 const box=document.createElement('article')
 function add(tag,t,parent=box){const node=document.createElement(tag);node.textContent=t;parent.append(node);return node}
 add('strong',r.title)
 add('small',r.batch+' · '+r.id)
 const review=r.field==='body'?r.body:r.field==='subject'?r.subject:[r.subject,r.body].filter(Boolean).join('\n\n')
 if(review){
 const term=q.split(/\s+/)[0].toLowerCase()
 const pos=review.toLowerCase().indexOf(term)
 if(pos>=0){
 const line=add('p', (pos>70?'…':'')+review.slice(Math.max(0,pos-70),pos))
 add('mark',review.slice(pos,pos+term.length),line)
 line.append(review.slice(pos+term.length,pos+term.length+100)+(review.length>pos+term.length+100?'…':''))
 }
 const details=add('details','')
 add('summary','Review text · '+review.length.toLocaleString()+' characters',details)
 add('pre',review,details)
 const btn=add('button','Import into ELS')
 btn.className='primary'
 btn.onclick=()=>{
 if($('source').value.trim()&&!confirm('Replace the current source text and clear its results?'))return
 document.querySelector('[data-tab=paste]').click()
 extracted(r.body,r.body,'Jmail · '+r.id,r.mail?r:null)
 $('source').focus({preventScroll:true});$('source').scrollIntoView({block:'center'})
 }
 }else{
 add('small','No extracted text. Download the original if available, then use Upload file for OCR.')
 add('button','Upload file').onclick=()=>{const b=document.querySelector('[data-tab=file]');b.click();b.scrollIntoView({block:'center'})}
 }
 if(r.url&&/^https:\/\//i.test(r.url)){
 const a=add('a','Original source ↗');a.href=r.url;a.target='_blank';a.rel='noreferrer'
 }
 list.append(box)
}
$('lookup').onsubmit=e=>{
 e.preventDefault()
 const q=$('query').value.trim(),ids=indices(),file=ids.length?null:$('dump').files[0]
 endScan();list.replaceChildren();view++;pages=[];tail=[];page=0;query=q;scanField=$('field').selectedOptions[0].text;controls()
 if(!q||(!ids.length&&!file)){status('log','Enter keywords and select a source.');return}
 $('nextSet').disabled=false;scan=new Worker('./archive-worker.js?v=ac9123d')
 const current=scan
 $('stopScan').hidden=false
 status('log','Opening '+pick.selectedOptions[0].text+'…')
 let note=''
 scan.onerror=()=>{if(scan===current){endScan();status('log','Archive reader failed to start. Try reloading in Chrome.')}}
 scan.onmessage=({data:d})=>{
 if(scan!==current)return
 if(d.row)collect(d.row)
 if(d.cacheFailed)note=' · Cache unavailable'
 if(d.msg){
 const result=d.hits||d.complete?d.hits.toLocaleString()+' found':d.failed?'Results unavailable for missing records':'Searching…'
 status('log',q+' · '+result+' · '+d.scanned.toLocaleString()+' checked · '+d.msg+' · '+d.missing.toLocaleString()+' without body text'+note,!!d.failed)
 }
 if(d.paused){if(auto.checked)$('nextSet').hidden=false;else scan.postMessage({more:true})}
 if(d.done)endScan()
 }
 scan.postMessage({interval:pauseEvery(),indices:ids.length?ids:[0],file,q,field:$('field').value,cache:$('keep').checked})
}

$('source').addEventListener('paste',e=>{
 const raw=e.clipboardData?.getData('text/plain')
 if(!raw)return
 const clean=readable(raw)
 if(clean===raw)return
 e.preventDefault()
 if(batch)chooseBatch(null);const box=e.currentTarget
 box.setRangeText(clean,box.selectionStart,box.selectionEnd,'end')
 invalidate()
})
