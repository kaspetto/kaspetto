import datetime as dt, json, re, html, hashlib, urllib.request, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse
P=Path('news/podcasts.json')
FEEDS=[
 ('gary','https://podcasts.subsplash.com/03fe243/podcast.rss'),
 ('gary','https://www.spreaker.com/show/7148238/episodes/feed'),
 ('missler','https://feeds.soundcloud.com/users/soundcloud:users:654886917/sounds.rss'),
 ('mcgee','https://www.oneplace.com/ministries/thru-the-bible-with-j-vernon-mcgee/subscribe/podcast.xml'),
 ('mcgee','https://www.lighthouse.radio/feed/podcast/thru-the-bible/'),
 ('mcgee','https://www.670kltt.com/podcast/thru-the-bible/feed/?post_type=episode'),
 ('mitchell','https://feeds.simplecast.com/0XkBQua6')]
SOURCES={'gary':'https://studies.prophecywatchers.com/','missler':'https://www.khouse.org/on-demand','mcgee':'https://ttb.org/','mitchell':'https://www.biblemysteriespodcast.com/listen','mitchell-study':'https://www.biblemysteriespodcast.com/listen'}
def plain(v): return ' '.join(html.unescape(re.sub(r'<[^>]*>',' ',v or '')).split())
def url(v):
 try: return v if urlparse(v).scheme=='https' and urlparse(v).hostname else ''
 except: return ''
def tag(e,name):
 for child in e:
  if child.tag.split('}')[-1].lower()==name.lower(): return child.text or ''
 return ''
def image(e):
 for x in e:
  if x.tag.split('}')[-1]=='image':
   return url(x.get('href','') or x.get('url','') or x.findtext('url',''))
 return ''
def gary(title,desc,author):
 if re.search(r'\bstudies\s+with\s+stearman\b',title,re.I): return 'Studies with Stearman'
 if re.search(r'\b(in memory of|tribute to|remembering|about)\s+gary stearman\b',title,re.I): return ''
 if re.search(r'\bgary stearman\b',title,re.I) and re.search(r'\b(?:with|by|featuring|interview|joins|welcomes|teaches|discusses|explains|presents)\b|^gary stearman\s*[:|–-]',title,re.I): return 'Gary Stearman'
 if re.fullmatch(r'\s*Gary Stearman\s*',author,re.I): return 'Gary Stearman'
 if re.search(r'\bGary Stearman\s+(?:welcomes|joins|teaches|explains|discusses|presents|examines|interviews|continues|explores|shares|speaks|looks|answers|takes|talks)\b|\b(?:with|join)\s+Gary Stearman\b',desc[:450],re.I): return 'Gary Stearman'
 return ''
def scott_study(title,desc):
 # Only episode-specific evidence, not boilerplate appended to every episode.
 lead=re.split(r'(?i)study guides available|subscribe today|the unlock the bible now ministry provides weekly',desc,maxsplit=1)[0][:550]
 return bool(re.search(r'\bsowing in the word\b|\bsunday (?:bible study|message|sermon)\b|\bunlock the bible now\b',title,re.I) or re.search(r'\b(?:this|today.s|our) (?:sunday (?:message|study)|unlock the bible now (?:message|study))\b|\bjoin (?:brother |bro\. |pastor )?scott mitchell (?:for|as he)\b.*\b(?:sunday|bible study)\b',lead,re.I))
def date(v):
 try:
  x=parsedate_to_datetime(v)
  if x.tzinfo is None:x=x.replace(tzinfo=dt.timezone.utc)
  return x.astimezone(dt.timezone.utc).isoformat()
 except:
  try:return dt.datetime.fromisoformat(v.replace('Z','+00:00')).isoformat()
  except:return ''
def normalize(title):return re.sub(r'[^a-z0-9]','',re.sub(r'(?i)\s*[|:-]\s*(?:studies with stearman|repost)\s*$','', title.lower()))
def parse(feed,root):
 ch=root.find('channel')
 if ch is None:raise ValueError('Not RSS channel')
 art=image(ch); rows=[]
 for i in ch.findall('item'):
  title=plain(tag(i,'title')); desc=plain(tag(i,'description') or tag(i,'summary')); author=plain(tag(i,'author') or tag(i,'creator'))
  if not title:continue
  label=''
  if feed=='gary':
   label=gary(title,desc,author)
   if not label:continue
  show='mitchell-study' if feed=='mitchell' and scott_study(title,desc) else feed
  en=next((n for n in i.findall('enclosure') if url(n.get('url','')) and (n.get('type','').startswith('audio/') or re.search(r'(?i)\.(?:mp3|m4a|aac|ogg)(?:\?|$)',n.get('url','')))),None)
  if en is None:continue
  media=url(en.get('url','')); when=date(tag(i,'pubDate') or tag(i,'date'))
  if not media or not when:continue
  link=url(tag(i,'link')) or SOURCES[show]
  key=feed+':'+normalize(title)
  rows.append({'id':hashlib.sha256(key.encode()).hexdigest()[:24],'show':show,'title':title,'date':when,'audio':media,'link':link,'image':image(i) or art,'duration':plain(tag(i,'duration')),'series':label})
 return rows
def retrieve(entry):
 feed,endpoint=entry
 try:
  req=urllib.request.Request(endpoint,headers={'User-Agent':'Kaspetto Podcast RSS Reader/1.0','Accept':'application/rss+xml,application/xml,text/xml'})
  with urllib.request.urlopen(req,timeout=35) as res: raw=res.read(18000000)
  rows=parse(feed,ET.fromstring(raw))
  return rows,{'show':feed,'feed':endpoint,'count':len(rows),'ok':True}
 except Exception as e:return [],{'show':feed,'feed':endpoint,'count':0,'ok':False,'error':str(e)[:200]}
def main():
 try:old=json.loads(P.read_text())
 except Exception:old={}
 current={r['id']:r for r in old.get('episodes',[]) if r.get('id') and (r.get('show')!='gary' or r.get('series') in ('Studies with Stearman','Gary Stearman'))}
 with ThreadPoolExecutor(max_workers=6) as pool: results=list(pool.map(retrieve,FEEDS))
 status=[]
 for rows,state in results:
  status.append(state)
  for r in rows:
   existing=current.get(r['id'])
   if not existing or not existing.get('audio') or r['date']>=existing.get('date',''):current[r['id']]=r
 # A link-only archive entry yields to a matching playable feed episode.
 audio_keys={(r['show'],normalize(r['title'])) for r in current.values() if r.get('audio')}
 rows=[r for r in current.values() if r.get('audio') or (r['show'],normalize(r['title'])) not in audio_keys]
 rows.sort(key=lambda r:r.get('date',''),reverse=True)
 # Keep Gary's full available history, while capping the rolling caches of daily shows.
 keep=[]; counts={}
 for r in rows:
  k=r['show'];counts[k]=counts.get(k,0)+1
  if k=='gary' or counts[k]<=500:keep.append(r)
 P.parent.mkdir(parents=True,exist_ok=True);P.write_text(json.dumps({'updated':dt.datetime.now(dt.timezone.utc).isoformat(),'episodes':keep,'status':status},ensure_ascii=False,indent=1)+'\n')
 print('Podcasts:',counts,'status:',status)
if __name__=='__main__':main()
