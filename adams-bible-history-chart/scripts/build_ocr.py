#!/usr/bin/env python3
"""Build searchable OCR cache of the complete Adams chart. Run with local full-resolution Wikimedia JPEG."""
import concurrent.futures as cf, csv, io, json, math, os, pathlib, subprocess, sys, time
from PIL import Image,ImageOps
Image.MAX_IMAGE_PIXELS=None
src=sys.argv[1]; out=pathlib.Path(sys.argv[2]); tmp=pathlib.Path(sys.argv[3]);tmp.mkdir(parents=True,exist_ok=True)
im=Image.open(src); W,H=im.size; im.load()
stepx,stepy,margin=1800,1500,180
tasks=[]
for y in range(0,H,stepy):
 for x in range(0,W,stepx):
  a,b=max(0,x-margin),max(0,y-margin);c,d=min(W,x+stepx+margin),min(H,y+stepy+margin)
  name=f'{x}_{y}'; p=tmp/(name+'.png'); result=tmp/(name+'.json')
  if not p.exists() and not result.exists():
   crop=im.crop((a,b,c,d)).convert('L')
   crop=ImageOps.autocontrast(crop,cutoff=1)
   crop.save(p,compress_level=1)
  tasks.append((name,a,b,p,result))
del im
print(f'Prepared {len(tasks)} overlapping full-resolution regions ({W} x {H})',flush=True)
env=dict(os.environ,OMP_THREAD_LIMIT='1')
def run(task):
 name,x,y,p,result=task
 if result.exists():return json.loads(result.read_text())
 proc=subprocess.run(['tesseract',str(p),'stdout','-l','eng','--psm','11','tsv'],capture_output=True,text=True,env=env,timeout=200,check=True)
 lines={}
 for r in csv.DictReader(io.StringIO(proc.stdout),delimiter='\t',quoting=csv.QUOTE_NONE):
  if r['level']!='5' or not r.get('text','').strip():continue
  try: conf=float(r['conf'])
  except ValueError:continue
  if conf<15:continue
  t=r['text'].strip()
  if not any(c.isalnum() for c in t):continue
  bx=x+int(r['left']);by=y+int(r['top']);bw=int(r['width']);bh=int(r['height'])
  key=(r['block_num'],r['par_num'],r['line_num'])
  lines.setdefault(key,[]).append([t,bx,by,bw,bh,round(conf)])
 data=list(lines.values());result.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
 return data
records=[]; failed=[]
with cf.ThreadPoolExecutor(max_workers=8) as pool:
 futures={pool.submit(run,t):t[0] for t in tasks}
 for i,f in enumerate(cf.as_completed(futures),1):
  try: records.extend(f.result())
  except Exception as e:failed.append(futures[f]);print('FAILED',futures[f],str(e)[:150],flush=True)
  if i%10==0 or i==len(tasks):print('OCR',i,'/',len(tasks),'regions;',sum(len(l) for l in records),'word detections',flush=True)
cache={'schema':1,'source':'Wikimedia Commons: Adams Synchronological Chart, 1881.jpg (David Rumsey Map Collection)','sourceUrl':'https://commons.wikimedia.org/wiki/File:Adams_Synchronological_Chart,_1881.jpg','width':W,'height':H,'regions':len(tasks),'failed':failed,'wordDetections':sum(len(l) for l in records),'lines':records}
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(cache,ensure_ascii=False,separators=(',',':')))
print('OCR cache written:',out,'bytes',out.stat().st_size,'failed',len(failed),flush=True)
