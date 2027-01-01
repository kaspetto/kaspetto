#!/usr/bin/env python3
"""Generate an isolated Kaspetto blog; no dependencies or changes to other pages."""
import argparse, html, json, re, shutil
from pathlib import Path
from datetime import date, datetime, timezone
from email.utils import format_datetime
from html.parser import HTMLParser
from urllib.parse import urlparse, quote
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parent
BASE="https://kaspetto.github.io/kaspetto/blog/"
HOME="https://kaspetto.github.io/kaspetto/"
E=lambda s:html.escape(str(s),quote=True)
ALLOWED=set("p br h2 h3 h4 h5 strong b em i u s del blockquote ul ol li hr pre code a img figure figcaption table thead tbody tr th td sup sub".split())
VOID={"br","hr","img"}
class SafeHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.out=[];self.text=[];self.stack=[];self.skip=0
    def handle_starttag(self,tag,attrs):
        if tag in ("script","style","iframe","object","embed"):self.skip+=1;return
        if self.skip or tag not in ALLOWED:return
        a=dict(attrs);out=[]
        if tag in ("a","img"):
            key="href" if tag=="a" else "src";value=a.get(key,"").strip()
            u=urlparse(value)
            valid=(u.scheme=="https" and bool(u.netloc)) or (value.startswith("/kaspetto/blog/media/") and not u.netloc and ".." not in value)
            if not valid:return
            out.append(f'{key}="{E(value)}"')
            if tag=="a":out.append('rel="noopener noreferrer"')
            else:out.extend([f'alt="{E(a.get("alt",""))}"','loading="lazy"'])
        if tag in ("th","td"):
            for key in ("colspan","rowspan"):
                if str(a.get(key,"")).isdigit() and 1<=int(a[key])<=20:out.append(f'{key}="{a[key]}"')
        self.out.append("<"+tag+(" "+" ".join(out) if out else "")+">")
        if tag not in VOID:self.stack.append(tag)
        if tag in ("p","h2","h3","h4","li","br","blockquote"):self.text.append("\n")
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if tag in ("script","style","iframe","object","embed") and self.skip:self.skip-=1;return
        if self.skip or tag not in self.stack:return
        while self.stack:
            t=self.stack.pop();self.out.append("</"+t+">")
            if t==tag:break
        if tag in ("p","h2","h3","h4","li","blockquote"):self.text.append("\n")
    def handle_data(self,s):
        if not self.skip:self.out.append(E(s));self.text.append(s)
    def finish(self):
        self.out.extend("</"+t+">" for t in reversed(self.stack));return "".join(self.out),"".join(self.text).strip()
def sanitize(raw):
    p=SafeHTML();p.feed(str(raw));return p.finish()
def image_ok(s):
    if not s:return ""
    u=urlparse(s)
    return s if (u.scheme=="https" and u.netloc) or (s.startswith("/kaspetto/blog/media/") and ".." not in s and not u.netloc) else ""
def date_label(s):return date.fromisoformat(s).strftime("%B %d, %Y").replace(" 0"," ")
def share(url,title):
    u=quote(url,safe="");t=quote(title,safe="")
    return f'<details class="share-menu"><summary class="icon-button" aria-label="Share entry" title="Share entry"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg></summary><div class="share-options"><a class="btn" rel="noopener noreferrer" target="_blank" href="https://www.facebook.com/sharer/sharer.php?u={u}">Facebook</a><a class="btn" rel="noopener noreferrer" target="_blank" href="https://twitter.com/intent/tweet?url={u}&amp;text={t}">X</a><a class="btn" rel="noopener noreferrer" target="_blank" href="https://api.whatsapp.com/send?text={t}%20{u}">WhatsApp</a><a class="btn" href="mailto:?subject={t}&amp;body={u}">Email</a><button data-copy="{E(url)}">Copy link</button></div></details>'
def page(title,main,depth="",canonical=BASE,description="Personal journal entries from Kaspetto.",cover="",preview=False):
    extra=(f'<meta property="og:image" content="{E(cover if cover.startswith("https:") else "https://kaspetto.github.io"+cover)}">' if cover else "")
    analytics="" if preview else '<script defer src="/kaspetto/analytics.js"></script>'
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(title)} | Kaspetto</title><meta name="description" content="{E(description)}"><link rel="canonical" href="{E(canonical)}"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(description)}"><meta property="og:url" content="{E(canonical)}"><meta property="og:type" content="article"><meta name="twitter:card" content="summary_large_image">{extra}<link rel="alternate" type="application/rss+xml" title="Kaspetto Blog" href="{depth}feed.xml"><link rel="stylesheet" href="{depth}style.css"><script defer src="{depth}blog.js"></script>{analytics}</head><body><header><div class="bar"><h1>Kaspetto Blog</h1><a class="btn" href="{HOME}">Kaspetto Home</a></div></header><main class="shell">{main}</main></body></html>"""
def get_posts(src):
    posts=[]
    for path in sorted(src.glob("*.json")):
        if not re.fullmatch(r"[a-zA-Z0-9_-]+",path.stem):raise ValueError(f"Unsafe filename: {path.name}")
        d=json.loads(path.read_text(encoding="utf-8"));title=str(d["title"]).strip();day=str(d["date"])[:10];date.fromisoformat(day)
        if not title:raise ValueError(f"Empty title: {path.name}")
        body,plain=sanitize(d["body"]);cover=image_ok(str(d.get("cover") or ""));summary=str(d.get("summary") or "").strip() or " ".join(plain.split())[:230]
        posts.append({"id":path.stem,"title":title,"date":day,"summary":summary,"cover":cover,"body_html":body,"body_text":plain,"url":BASE+"posts/"+path.stem+"/"})
    return sorted(posts,key=lambda x:(x["date"],x["id"]),reverse=True)
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--output",type=Path,default=ROOT);ap.add_argument("--source",type=Path,default=ROOT/"entries");ap.add_argument("--preview",action="store_true");args=ap.parse_args();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    if out!=ROOT:
        for name in ("style.css","blog.js"):shutil.copy2(ROOT/name,out/name)
    posts=get_posts(args.source)
    posts_dir=out/"posts"
    if posts_dir.exists():shutil.rmtree(posts_dir)
    posts_dir.mkdir()
    cards=[];months={}
    for p in posts:
        href=f'posts/{p["id"]}/';search=E(" ".join([p["title"],p["date"],p["summary"],p["body_text"]]))
        img=f'<img class="cover" src="{E(p["cover"])}" alt="" loading="lazy">' if p["cover"] else ""
        body_preview = " ".join(p["body_text"].split())
        sentences = re.split(r"(?<=[.!?])\s+", body_preview)
        teaser = " ".join(sentences[:3])
        if len(teaser) > 560:
            teaser = teaser[:557].rsplit(" ", 1)[0] + "…"
        elif len(teaser) < len(body_preview):
            teaser += "…"
        summary = f'<p>{E(p["summary"])}</p>' if p["summary"] and p["summary"] != teaser and not teaser.startswith(p["summary"]) else ""
        cards.append(f'<article class="entry" data-search="{search}">{img}<h2><a href="{href}">{E(p["title"])}</a></h2><p class="meta"><time datetime="{p["date"]}">{date_label(p["date"])}</time></p>{summary}<div class="post-preview">{E(teaser)}</div><div class="body expanded-body" id="full-{p["id"]}" hidden>{p["body_html"]}</div><div class="entry-controls"><button class="icon-button expand-entry" type="button" aria-label="Expand entry" aria-expanded="false" aria-controls="full-{p["id"]}" title="Expand entry"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>{share(p["url"],p["title"])}</div></article>')
        months.setdefault(p["date"][:7],[]).append(f'<div class="archive-entry" data-search="{search}"><time datetime="{p["date"]}">{date_label(p["date"])}</time><a href="{href}">{E(p["title"])}</a></div>')
        article=f'<p><a class="btn" href="../../">Back to blog</a></p><article class="panel article"><h1>{E(p["title"])}</h1><p class="meta"><time datetime="{p["date"]}">{date_label(p["date"])}</time></p>{img}<div class="body">{p["body_html"]}</div>{share(p["url"],p["title"])}</article>'
        folder=posts_dir/p["id"];folder.mkdir();(folder/"index.html").write_text(page(p["title"],article,"../../",p["url"],p["summary"],p["cover"],args.preview),encoding="utf-8")
    groups="".join(f'<section class="archive-group"><h2 class="archive-month">{date.fromisoformat(m+"-01").strftime("%B %Y")}</h2>{"".join(rows)}</section>' for m,rows in months.items())
    note='<p class="preview-note">Private preview — sample entries are fictional demonstrations. <a href="journal-export.html">Open journal export dashboard</a>.</p>' if args.preview else ""
    main_html=note+'<nav class="nav" aria-label="Blog navigation"><button id="latest" class="active" aria-pressed="true">Latest</button><button id="archive" aria-pressed="false">Archive</button><label class="sr" for="search">Search entries</label><input id="search" class="search" type="search" placeholder="Search keywords"></nav>'+f'<section id="entries">{"".join(cards)}</section><section id="archive-view" hidden>{groups}</section><p class="empty" id="empty" {"hidden" if posts else ""}>No journal entries have been published yet.</p><footer class="foot"><a href="feed.xml">RSS feed</a></footer>'
    (out/"index.html").write_text(page("Kaspetto Blog",main_html,preview=args.preview),encoding="utf-8")
    (out/"data.json").write_text(json.dumps(posts,ensure_ascii=False,indent=2),encoding="utf-8")
    rss=ET.Element("rss",{"version":"2.0","xmlns:atom":"http://www.w3.org/2005/Atom"});ch=ET.SubElement(rss,"channel")
    for k,v in [("title","Kaspetto Blog"),("link",BASE),("description","Personal journal entries from Kaspetto."),("language","en")]:ET.SubElement(ch,k).text=v
    ET.SubElement(ch,"atom:link",{"href":BASE+"feed.xml","rel":"self","type":"application/rss+xml"})
    for p in posts:
        item=ET.SubElement(ch,"item")
        for k,v in [("title",p["title"]),("link",p["url"]),("guid",p["url"]),("description",p["body_html"].replace('src="/kaspetto/','src="https://kaspetto.github.io/kaspetto/')),("pubDate",format_datetime(datetime.fromisoformat(p["date"]).replace(tzinfo=timezone.utc)))]:ET.SubElement(item,k).text=v
    ET.ElementTree(rss).write(out/"feed.xml",encoding="utf-8",xml_declaration=True)
    print(f"Generated {len(posts)} entries in {out}")
if __name__=="__main__":main()
