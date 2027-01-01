#!/usr/bin/env python3
"""Prepare Android-local assets from the current GitHub Pages source."""
from pathlib import Path
import shutil
import sys
root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]).resolve() / "news"
out.mkdir(parents=True, exist_ok=True)
for name in ("index.html","podcasts.js","podcasts.css","categorized-news.json","podcasts.json"):
    shutil.copyfile(root / name, out / name)
html = out / "index.html"
text = html.read_text().replace('<html lang="en">','<html lang="en" class="apk-local">').replace('<script defer src="/kaspetto/analytics.js"></script>\n','')
html.write_text(text)
js = out / "podcasts.js"
text = js.read_text()
old = "note('Requesting the publisher’s audio file…');try{"
new = "if(location.hostname==='appassets.androidplatform.net'){location.href='kaspetto-download://episode?'+new URLSearchParams({url:r.audio,name:r.title});note('Download requested.');return}"+old
assert old in text
text = text.replace(old, new)
old = "const response=await fetch(sub.feed,{mode:'cors',credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(12000)})"
new = "const feedEndpoint=location.hostname==='appassets.androidplatform.net'?'./public-rss?id='+encodeURIComponent(sub.id):sub.feed;const response=await fetch(feedEndpoint,{mode:'cors',credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(35000)})"
assert old in text
js.write_text(text.replace(old,new))
