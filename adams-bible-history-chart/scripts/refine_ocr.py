#!/usr/bin/env python3
"""Second layout-aware OCR pass; merge recognized coordinate data with the sparse-text cache."""
import concurrent.futures as cf,csv,io,json,os,pathlib,subprocess,sys
cache_path=pathlib.Path(sys.argv[1]); tiles=pathlib.Path(sys.argv[2]); d=json.loads(cache_path.read_text()); original=d['lines']; margin=180
env=dict(os.environ,OMP_THREAD_LIMIT='1')
def run(p):
 result=p.with_suffix('.layout.json')
 if result.exists():return json.loads(result.read_text())
 x,y=map(int,p.stem.split('_'));x=max(0,x-margin);y=max(0,y-margin)
 proc=subprocess.run(['tesseract',str(p),'stdout','-l','eng','--psm','3','tsv'],capture_output=True,text=True,env=env,timeout=200,check=True)
 lines={}
 for r in csv.DictReader(io.StringIO(proc.stdout),delimiter='\t',quoting=csv.QUOTE_NONE):
  if r['level']!='5' or not r.get('text','').strip():continue
  try:conf=float(r['conf'])
  except ValueError:continue
  if conf<35:continue
  t=r['text'].strip()
  if not any(c.isalnum() for c in t):continue
  bx=x+int(r['left']);by=y+int(r['top']);bw=int(r['width']);bh=int(r['height'])
  lines.setdefault((r['block_num'],r['par_num'],r['line_num']),[]).append([t,bx,by,bw,bh,round(conf)])
 arr=list(lines.values());result.write_text(json.dumps(arr,ensure_ascii=False,separators=(',',':')));return arr
files=sorted(tiles.glob('*.png'));new=[];failed=[]
with cf.ThreadPoolExecutor(max_workers=8) as pool:
 futures={pool.submit(run,p):p.name for p in files}
 for i,f in enumerate(cf.as_completed(futures),1):
  try:new.extend(f.result())
  except Exception as e:failed.append(futures[f]);print('FAILED',futures[f],str(e)[:120],flush=True)
  if i%10==0 or i==len(files):print('Layout OCR',i,'/',len(files),'regions;',sum(len(l) for l in new),'word detections',flush=True)
# Keep alternate lines, but remove exact identical text+bboxes. Search consolidates overlapping detections.
existing={tuple(tuple(w[:5]) for w in l) for l in original}
added=[l for l in new if tuple(tuple(w[:5]) for w in l) not in existing]
d['lines']+=added;d['layoutRegions']=len(files);d['layoutFailed']=failed;d['wordDetections']=sum(len(l) for l in d['lines'])
tmp=cache_path.with_suffix('.tmp');tmp.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')));tmp.replace(cache_path)
print('Merged',len(added),'additional lines;',d['wordDetections'],'total word detections',flush=True)
