const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.argv[2], expected=Number(process.argv[3]);
if(!root||!Number.isInteger(expected)) throw Error('Usage: node verify-gallery.cjs URL EXPECTED-CARD-COUNT');
(async()=>{
 const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox'],proxy:root.startsWith('https://')&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 const b=await launch();
 try{
  const p=await b.newPage({ignoreHTTPSErrors:true});
  assert.equal((await p.goto(root)).status(),200);
  const cards=await p.locator('article').evaluateAll(es=>es.map(e=>({href:e.querySelector('a').href,title:e.querySelector('h2').textContent,more:e.querySelector('details p').textContent,thumb:e.querySelector('img').src})));
  assert.equal(cards.length,expected);assert.equal(new Set(cards.map(x=>x.href)).size,expected);
  for(const card of cards){assert(card.href.startsWith(root));assert(card.thumb.startsWith(root));assert(card.more.trim().length>20);}
  await p.locator('article img').evaluateAll(imgs=>Promise.all(imgs.map(im=>im.decode())));
  await p.close();
  console.log('GALLERY PASS',cards.length,'unique playable cards and thumbnails');
  const slices=cards.map((card,i)=>[card,i]);
  for(const viewport of [{width:1360,height:900},{width:390,height:844}]){
   let cursor=0,total=0;
   await Promise.all(Array.from({length:4},async()=>{
    const ctx=await b.newContext({viewport,ignoreHTTPSErrors:true,isMobile:viewport.width<700,hasTouch:viewport.width<700});
    const pg=await ctx.newPage();
    try{while(cursor<slices.length){
     const [c]=slices[cursor++];const get=s=>pg.locator(s);const errors=[];
     const fail=e=>errors.push(e.message);pg.on('pageerror',fail);
     const response=await pg.goto(c.href);assert.equal(response.status(),200,c.title);
     await get('#scan').evaluate(im=>im.decode());
     assert((await get('#markers').isVisible()),c.title+' pins not visible');
     const n=await get('#markers button').count();assert(n>=6,c.title+' too few points');
     await pg.waitForFunction(n=>document.getElementById('switch-chart')?.options.length===n+1,expected);
     assert.equal(await get('#v2-study-header h1').textContent(),c.title);
     await get('#begin').click();
     const ret=get('#return-to-beginning');assert(await ret.isVisible());
     const nb=await get('#v2-study-header').boundingBox(),rb=await ret.boundingBox();assert(rb.x+rb.width>nb.x+nb.width-32,c.title+' Return is not top right');
     for(let i=0;i<n;i++){
      assert.equal(await get('#markers button').nth(i).getAttribute('aria-current'),'true',c.title+' point '+(i+1));
      const art=get('#lesson-art');
      await art.evaluate(im=>im.decode());
      const first=get('.supporting-kjv details').first();
      assert(await first.evaluate(d=>d.open&&d.innerText.length>35),c.title+' point '+(i+1)+' KJV');
      if(i+1<n)await get('#next').click();
     }
     assert(await get('#next').isDisabled());assert.deepEqual(errors,[],c.title);
     total+=n;pg.off('pageerror',fail);
    }}finally{await ctx.close();}
   }));
   console.log('COLLECTION PASS',viewport.width,cards.length,total+' lessons');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
