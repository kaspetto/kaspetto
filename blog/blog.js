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
