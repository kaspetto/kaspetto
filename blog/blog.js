(()=>{const q=document.querySelector('#search'),latest=document.querySelector('#latest'),archive=document.querySelector('#archive'),cards=document.querySelector('#entries'),arch=document.querySelector('#archive-view'),empty=document.querySelector('#empty');let mode='latest';const filter=()=>{if(!q)return;const words=q.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);let visible=0;for(const group of [cards,arch]){if(!group)continue;for(const e of group.querySelectorAll('[data-search]')){e.hidden=!words.every(w=>e.dataset.search.toLocaleLowerCase().includes(w));if(!e.hidden&&group===(mode==='latest'?cards:arch))visible++;}for(const e of group.querySelectorAll('.archive-group'))e.hidden=!Array.from(e.querySelectorAll('[data-search]')).some(x=>!x.hidden);}empty.hidden=visible>0;empty.textContent=words.length?'No entries match your search.':'No journal entries have been published yet.'};function switchMode(m){mode=m;latest.classList.toggle('active',m==='latest');archive.classList.toggle('active',m==='archive');latest.setAttribute('aria-pressed',m==='latest');archive.setAttribute('aria-pressed',m==='archive');cards.hidden=m!=='latest';arch.hidden=m!=='archive';filter();}if(q){q.addEventListener('input',filter);latest.addEventListener('click',()=>switchMode('latest'));archive.addEventListener('click',()=>switchMode('archive'));switchMode('latest');}document.addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);const old=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=old,1400)}catch{window.prompt('Copy this link:',b.dataset.copy)}})})();

// Expand the full entry without leaving the journal list.
document.addEventListener('click',event=>{
  const toggle=event.target.closest('.expand-entry');
  if(toggle){
    const body=document.getElementById(toggle.getAttribute('aria-controls'));
    const preview=toggle.closest('.entry').querySelector('.post-preview');
    if(!body||!preview)return;
    const expanding=toggle.getAttribute('aria-expanded')!=='true';
    body.hidden=!expanding;
    preview.hidden=expanding;
    toggle.setAttribute('aria-expanded',String(expanding));
    const label=expanding?'Collapse entry':'Expand entry';
    toggle.setAttribute('aria-label',label);
    toggle.title=label;
    if(!expanding&&toggle.getBoundingClientRect().top<0)toggle.scrollIntoView({block:'nearest'});
  }
  for(const menu of document.querySelectorAll('.share-menu[open]')){
    if(!menu.contains(event.target))menu.open=false;
  }
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  for(const menu of document.querySelectorAll('.share-menu[open]')){
    menu.open=false;
    if(menu.contains(document.activeElement))menu.querySelector('summary').focus();
  }
});

// Published journal entries are loaded from the journal's public JSON index.
(async()=>{
  const list=document.getElementById('entries'),archive=document.getElementById('archive-view');
  if(!list||!archive)return;
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
  const base=new URL('./',location.href);
  const shareIcon='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>';
  const chevron='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const allowed=new Set('P BR H2 H3 H4 H5 STRONG B EM I U S DEL BLOCKQUOTE UL OL LI HR PRE CODE A IMG FIGURE FIGCAPTION TABLE THEAD TBODY TR TH TD SUP SUB'.split(' '));
  function safeUrl(value){if(!value)return '';try{const u=new URL(value,base);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
  function photoThumbnail(src,alt,cover=false){
    const link=make('a','photo-thumb'+(cover?' cover-thumb':'')),img=make('img','');
    link.href=src;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','Enlarge photograph'+(alt?': '+alt:''));link.title='Enlarge photograph';
    img.src=src;img.alt=alt||'Journal photograph';img.loading='lazy';img.decoding='async';link.append(img);return link;
  }
  const viewer=document.getElementById('photo-viewer'),full=document.getElementById('photo-full');
  let opener=null;
  if(viewer&&full&&typeof viewer.showModal==='function'){
    document.addEventListener('click',event=>{
      const anchor=event.target.closest('.photo-thumb');if(!anchor||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();const img=anchor.querySelector('img');opener=anchor;full.src=anchor.href;full.alt=img?.alt||'Journal photograph';viewer.showModal();
    });
    viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close()});
    viewer.addEventListener('close',()=>{full.removeAttribute('src');opener?.focus({preventScroll:true});opener=null});
  }
  function bodyFragment(p){
    const fragment=document.createDocumentFragment();
    if(!p.body_html){for(const line of String(p.body_text||p.body||'').split(/\n\s*\n/))fragment.append(make('p','',line));return fragment}
    const doc=new DOMParser().parseFromString(p.body_html,'text/html');
    function walk(node,parent){
      if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return}
      if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','EMBED'].includes(node.tagName))return;
      if(!allowed.has(node.tagName)){for(const c of node.childNodes)walk(c,parent);return}
      const el=make(node.tagName.toLowerCase());
      if(node.tagName==='A'){const href=safeUrl(node.getAttribute('href'));if(href)el.href=href}
      if(node.tagName==='IMG'){const src=safeUrl(node.getAttribute('src'));if(!src)return;const thumbnail=photoThumbnail(src,node.getAttribute('alt')||'');if(node.closest('a')){const enclosing=parent.closest?.('a');if(enclosing){enclosing.href=src;enclosing.target='_blank';enclosing.rel='noopener noreferrer';enclosing.classList.add('photo-thumb');enclosing.setAttribute('aria-label','Enlarge photograph');enclosing.append(thumbnail.firstChild);return;}}parent.append(thumbnail);return;}
      for(const c of node.childNodes)walk(c,el);parent.append(el);
    }
    for(const n of doc.body.childNodes)walk(n,fragment);
    return fragment;
  }
  function share(title,url){
    const menu=make('details','share-menu'),icon=make('summary','icon-button'),options=make('div','share-options');
    icon.title='Share entry';icon.setAttribute('aria-label','Share entry');icon.innerHTML=shareIcon;
    const u=encodeURIComponent(url),t=encodeURIComponent(title);
    const links=[['Facebook','https://www.facebook.com/sharer/sharer.php?u='+u],['X','https://twitter.com/intent/tweet?url='+u+'&text='+t],['WhatsApp','https://api.whatsapp.com/send?text='+t+'%20'+u],['Email','mailto:?subject='+t+'&body='+u]];
    for(const [label,href] of links){const a=make('a','btn',label);a.href=href;if(label!=='Email'){a.target='_blank';a.rel='noopener noreferrer'}options.append(a)}
    const copy=make('button','','Copy link');copy.dataset.copy=url;options.append(copy);menu.append(icon,options);return menu;
  }
  try {
    const response=await fetch(new URL('data.json',base),{cache:'no-store'});
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();if(!Array.isArray(data))throw Error('Invalid journal index');
    const posts=data.filter(p=>p&&p.title&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)).sort((a,b)=>b.date.localeCompare(a.date));
    const groups=new Map(),target=new URL(location.href).searchParams.get('entry');
    for(const [i,p] of posts.entries()){
      const id=String(p.id||i),title=String(p.title),date=new Date(p.date+'T12:00:00'),day=date.toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'}),month=date.toLocaleDateString('en-US',{year:'numeric',month:'long'});
      const permalink=new URL(base);permalink.searchParams.set('entry',id);
      const article=make('article','entry');article.id='post-'+i;
      const body=make('div','body expanded-body');body.id='full-'+i;body.append(bodyFragment(p));body.hidden=true;
      const fullText=String(body.textContent||p.body_text||'').trim(),pieces=fullText.replace(/\s+/g,' ').split(/(?<=[.!?])\s+/),excerpt=pieces.slice(0,3).join(' ');
      article.dataset.search=[title,p.date,p.summary,fullText].join(' ');
      const h=make('h2',''),a=make('a','',title);a.href=permalink.href;h.append(a);
      const meta=make('p','meta'),time=make('time','',day);time.dateTime=p.date;meta.append(time);article.append(h,meta);
      const pictures=[...new Set([...(Array.isArray(p.images)?p.images:[]),p.cover].filter(x=>typeof x==='string').map(safeUrl).filter(Boolean))];
      if(pictures.length){const photos=make('div','photo-gallery');for(const [j,url] of pictures.entries())photos.append(photoThumbnail(url,title+(pictures.length>1?' — photograph '+(j+1):''),true));article.append(photos);}
      if(p.summary)article.append(make('p','',String(p.summary)));
      const preview=make('div','post-preview',excerpt),controls=make('div','entry-controls');
      const toggle=make('button','icon-button expand-entry');toggle.type='button';toggle.title='Expand entry';toggle.setAttribute('aria-label','Expand entry');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',body.id);toggle.innerHTML=chevron;
      controls.append(toggle,share(title,permalink.href));article.append(preview,body,controls);list.append(article);
      if(!groups.has(month)){const g=make('section','archive-group');g.append(make('h2','archive-month',month));archive.append(g);groups.set(month,g)}
      const row=make('div','archive-entry');row.dataset.search=article.dataset.search;const t2=make('time','',day);t2.dateTime=p.date;const link=make('a','',title);link.href=permalink.href;row.append(t2,link);groups.get(month).append(row);
      if(id===target){toggle.click();requestAnimationFrame(()=>article.scrollIntoView({block:'start'}))}
    }
    document.getElementById('search').dispatchEvent(new Event('input'));
  }catch(err){const empty=document.getElementById('empty');empty.hidden=false;empty.textContent='Journal entries could not be loaded. Please refresh to try again.';console.error(err)}
})();
