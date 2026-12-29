const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const root=process.argv[2]||'http://127.0.0.1:8765/larkin-charts-2/';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try{
 for(const [file,n] of [['antichrist.html',26],['daniel-revelation.html',12]]){
 for(const viewport of [{width:1360,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500});
 let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 const get=s=>page.locator(s);
 const url=new URL(file,root).href;
 const r=await page.goto(url);assert.equal(r.status(),200);
 await page.waitForFunction(()=>document.querySelector('#switch-chart').options.length>=3);
 assert.equal(await get('#markers button').count(),n);
 assert.equal(await get('#markers').isVisible(),true);
 assert.equal(await get('#return-to-beginning').isVisible(),false);
 assert.equal(await get('#scan').evaluate(i=>i.naturalWidth>1500),true);
 await get('#pins').click(); assert.equal(await get('#markers').isVisible(),false);
 await get('#pins').click();
 await get('#source').click();assert.equal(await get('#zoom').textContent(),'300%');
 await get('#source').click();assert.equal(await get('#zoom').textContent(),'100%');
 await get('#more').click(); assert.equal(await get('#zoom').textContent(),'125%');
 await get('#less').click();
 const stageBox=await get('#stage').boundingBox();
 const x=Math.round(stageBox.x+stageBox.width/2),y=Math.round(stageBox.y+stageBox.height/2);
 if(viewport.width<500){
  await get('#pins').click();
  const client=await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-28,y,id:1},{x:x+28,y,id:2}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-68,y,id:1},{x:x+68,y,id:2}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert(Number.parseInt(await get('#zoom').textContent())>100);
  await get('#source').click();await get('#source').click();
  await get('#pins').click();
 }else{
  await get('#source').click();
  const before=await get('#plate').boundingBox();
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+65,y+20,{steps:5});await page.mouse.up();
  const after=await get('#plate').boundingBox();assert(Math.abs(after.x-before.x)>30);
  await get('#source').click();
 }
 await get('#begin').click();
 assert.equal(await get('#return-to-beginning').isVisible(),true);
 const seen=new Set();
 for(let i=0;i<n;i++){
  assert.match(await get('#count').textContent(),new RegExp('^Point '+(i+1)+' / '+n+'$'));
  assert.equal(await get('#markers button').nth(i).getAttribute('aria-current'),'true');
  const details=get('.supporting-kjv details');assert((await details.count())>0);
  assert(await details.first().evaluate(d=>d.open&&d.innerText.length>60));
  if((await details.count())>1){await details.nth(1).locator('summary').click();assert(await details.nth(1).evaluate(d=>d.open&&d.innerText.length>45));}
  assert((await get('.passage-summary p').first().innerText()).length>20);
  const art=get('#lesson-art');await art.evaluate(im=>im.decode());
  const source=await art.getAttribute('src'); assert(!seen.has(source));seen.add(source);
  if(i+1<n) await get('#next').click();
 }
 assert(await get('#next').isDisabled());
 await get('#prev').click();
 if(viewport.width>=700){
  await get('#new-expand').click(); const chart=get('section').filter({has:get('button[aria-label="Minimize Interactive chart"]')}).last();
  assert(await chart.isVisible());
  const old=await get('#stage').boundingBox();assert(old.height>200);
  const bar=chart.locator(':scope > div').first();const b=await bar.boundingBox();
  await page.mouse.move(b.x+40,b.y+12);await page.mouse.down();await page.mouse.move(b.x+80,b.y+62);await page.mouse.up();
  assert((await bar.boundingBox()).x>b.x+20);
  assert.equal(await chart.evaluate(el=>getComputedStyle(el).resize),'both');
  await get('button[aria-label="Minimize Interactive chart"]').click();
  await get('button[aria-label="Expand illustration"]').click();
  const pic=get('button[aria-label="Minimize Study illustration"]');assert(await pic.isVisible());
  await pic.click();
 }
 await get('#return-to-beginning').click();
 assert.equal(await get('#return-to-beginning').isVisible(),false);
 assert.equal(await get('#markers').isVisible(),true);
 await page.emulateMedia({media:'print'});
 assert(await get('#print-scan').isVisible());assert.equal(await get('#markers').isVisible(),false);
 if(viewport.width>=700) await page.pdf({path:''+file+'.pdf',preferCSSPageSize:true});
 await page.emulateMedia({media:'screen'});
 await get('#switch-chart').selectOption({label:file==='antichrist.html'?'Daniel and Revelation Compared':'Antichrist and the Times of the Gentiles'});
 await page.waitForURL(file==='antichrist.html'? '**/daniel-revelation.html':'**/antichrist.html');
 await get('.v2-home').click();await page.waitForURL(root);
 assert.equal(await get('article').count()>=2,true);
 assert.deepEqual(errors,[]);
 console.log('PASS',file,viewport.width,n+' lessons');
 await page.close();
 }}
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
