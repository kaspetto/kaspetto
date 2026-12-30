import {normalize,initialStream,search} from './engine.mjs?v=ac9123d'
export const labels={els:'ELS',word:'Word initials',sentence:'Sentence initials',paragraph:'Paragraph initials'}
export function stream(text,key,options){
 return key==='els'?normalize(text,options):initialStream(text,key,options)
}
export function accumulator(d){
 const modes=d.stream==='all'?Object.keys(labels):[d.stream]
 const out={count:0,letters:0,records:0,empty:0,matched:0,byTerm:d.terms.map(()=>0),counts:{},matches:[]}
 const groups={}
 for(const key of modes){groups[key]=[];out.counts[key]=0}
 let last=0
 function add(row){
  const source=row.field==='subject'?row.subject:row.field==='both'?[row.subject,row.body].filter(Boolean).join('\n\n'):row.body
  out.records++
  if(!source){out.empty++;return}
  const before=out.count
  for(const key of modes){
   const {letters}=stream(source,key,d.options)
   out.letters+=letters.length
   const group=groups[key]
   const r=search(letters,d.terms,d.min,d.max,d.direction,500-group.length)
   out.count+=r.count;out.counts[key]+=r.count
   r.byTerm.forEach((n,i)=>out.byTerm[i]+=n)
   if(r.matches.length){
    const doc={id:row.id,title:row.title,source}
    for(const m of r.matches)group.push({...m,key,doc})
   }
  }
  if(out.count>before)out.matched++
  if(Date.now()-last>400){last=Date.now();postMessage({progress:out.records,hits:out.count})}
 }
 function finish(){
  for(let i=0;i<500&&out.matches.length<500;i++)
   for(const key of modes)if(groups[key][i]&&out.matches.length<500)out.matches.push(groups[key][i])
  return out
 }
 return {add,finish}
}
