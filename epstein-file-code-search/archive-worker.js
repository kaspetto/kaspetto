importScripts('catalog.js?v=ac9123d','readable.js?v=ac9123d')
let resume,interval=0,since=0
onmessage=async({data:d})=>{
 if('interval' in d){
 interval=d.interval
 if(!interval)resume?.()
 if(d.settings)return
 }
 if(d.more){resume?.();return}
 let batch
 try{if(d.batch)batch=(await import('./multi.mjs?v=ac9123d')).accumulator(d.batch)}catch(e){postMessage({error:e.message});return}
 let scanned=0,hits=0,missing=0
 const report=(msg,complete=false)=>postMessage({msg,scanned,hits,missing,complete,failed:errors.length>0})
 const terms=d.q.toLowerCase().split(/\s+/)
 let cache
 try{if(d.cache)cache=await caches.open('els-jmail-20261102')}catch{}
 const errors=[]
 for(const i of d.indices){
 const item=catalog[i],file=d.file
 const name=file?.name||item.key.split('/').pop()
 let offset=0,rows=0,last=0
 function progress(){
 report(name+' · '+(offset/1048576).toFixed(1)+' / '+((file?.size||item.size)/1048576).toFixed(1)+' MB')
 last=Date.now()
 }
 try{
 progress()
 const source=file?file.stream():new ReadableStream({async pull(controller){
 const end=Math.min(offset+4194304,item.size)-1
 const key=new URL('/__snapshot/'+item.key+'/'+offset,location.href).href
 let buf
 if(cache)try{buf=await (await cache.match(key))?.arrayBuffer()}catch{}
 if(!buf){
 let problem
 for(let retry=0;retry<3;retry++){
 try{
 const r=await fetch(item.url,{headers:{Range:'bytes='+offset+'-'+end},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(60000)})
 if(r.status!==206||r.headers.get('Content-Range')!=='bytes '+offset+'-'+end+'/'+item.size)throw Error('Range unavailable or snapshot changed ('+r.status+')')
 buf=await r.arrayBuffer()
 if(buf.byteLength!==end-offset+1)throw Error('Incomplete download')
 problem=null;break
 }catch(e){problem=e}
 }
 if(problem)throw problem
 if(cache)try{await cache.put(key,new Response(buf))}catch{cache=null;postMessage({cacheFailed:true})}
 }
 offset+=buf.byteLength;controller.enqueue(new Uint8Array(buf))
 if(offset===item.size)controller.close()
 }})
 let stream=source
 if(file)stream=stream.pipeThrough(new TransformStream({transform(b,c){offset+=b.length;c.enqueue(b)}}))
 if(!file||/\.gz$/i.test(file.name))stream=stream.pipeThrough(new DecompressionStream('gzip'))
 let pending=''
 const reader=stream.pipeThrough(new TextDecoderStream()).getReader()
 while(true){
 const {value,done}=await reader.read()
 const lines=(pending+(value||'')).split('\n');pending=done?'':lines.pop()
 for(const line of lines){
 if(!line.trim())continue
 const r=JSON.parse(line)
 if(!r.id)throw Error('Expected Jmail records with an ID')
 rows++;scanned++
 const mail='subject' in r||'content_markdown' in r||'content_html' in r
 if(batch&&!mail)continue
 if(!mail&&d.field==='subject')continue
 const subject=mail?readable(r.subject):''
 if(d.field==='subject'&&!terms.every(t=>subject.toLowerCase().includes(t)))continue
 const body=mail?(readable(r.content_markdown)||readable(r.content_html)):readable(r.extracted_text)
 if(!body)missing++
 const field=mail?d.field:'body'
 const selected=field==='subject'?subject:field==='body'?body:subject+'\n\n'+body
 const hay=selected.toLowerCase()
 if(!terms.every(t=>hay.includes(t)))continue
 hits++
 const title=mail?(subject||'(No subject)'):(r.original_filename||r.id)
 if(batch)batch.add({mail,title,subject,field,id:r.id,body});else postMessage({row:{mail,title,subject,field,id:r.id,body,url:r.source_url,batch:name}})
 if(interval && ++since>=interval){
 report('Paused · Resume to continue')
 await new Promise(resolve=>{resume=resolve;postMessage({paused:true})})
 resume=null
 since=0
 }
 if(!interval)since=0
 if(hits%50===0)await new Promise(resolve=>setTimeout(resolve,0))
 }
 if(Date.now()-last>400)progress()
 if(done)break
 }
 if(!file&&rows!==item.count)throw Error('Record count differs from snapshot')
 }catch(e){errors.push(name+' — '+e.message)}
 }
 report(errors.length?'Incomplete · '+errors.join(' / ')+' · Try a downloaded NDJSON file.':'Search complete',!errors.length)
 if(batch){if(errors.length)postMessage({error:errors.join(' / ')});else postMessage({result:batch.finish()});return}
 postMessage({done:true})
}
