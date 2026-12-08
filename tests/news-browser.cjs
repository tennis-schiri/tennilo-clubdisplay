'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 // Tuesday within regular clubhouse opening hours; Monday is a scheduled rest day.
 await page.clock.install({time:new Date('2026-12-08T18:00:00+01:00')});
 const origin='https://neu.ntc93.de',cover=origin+'/media/cover.jpg',inline=origin+'/media/inline.jpg';
 const posts=[{title:'Mit Hauptbild',image:cover,thumbnail:cover},{title:'Mit Artikelbild',image:null,thumbnail:inline},{title:'Ohne Bild',image:null,thumbnail:null}].map((p,i)=>({...p,date:'2026-12-0'+(6-i)+'T12:00:00+01:00',excerpt:'Kurzer Beispieltext zum Vereinsleben.',article:'<p>Vollständiger Beispielartikel.</p>',complete:true}));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),json=data=>route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  if(u.hostname==='neu.ntc93.de'&&u.pathname.startsWith('/media/'))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#087475"/></svg>'});
  if(!['clubdisplay.ntc93.de','clubdisplay.tennilo.de'].includes(u.hostname))return route.abort();
  if(u.pathname==='/news.php')return json({status:'ok',posts});
  if(u.pathname.endsWith('.php'))return json({status:'unavailable',ready:true,configured:true,matches:[],events:[],posts:[]});
  const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  return route.abort();
 });
 await page.goto('https://clubdisplay.ntc93.de/');
 await page.locator('#nav [data-action="news"]').click();
 const cards=page.locator('#screen [data-action^="news-open:"]');
 await cards.first().waitFor();
 assert.equal(await cards.count(),3);
 assert.equal(await cards.nth(0).locator('img').getAttribute('src'),cover);
 assert.equal(await cards.nth(1).locator('img').getAttribute('src'),inline);
 assert.equal(await cards.nth(2).locator('img').count(),0);
 for(const viewport of [{width:1440,height:900},{width:1280,height:800},{width:1024,height:600}]){
  await page.setViewportSize(viewport);
  const snapshot=await page.waitForFunction(()=>{
   const c=document.querySelector('#screen .news-card-with-photo'),img=c?.querySelector('img');
   if(!c||!img||!img.complete||!img.naturalWidth)return false;
   const a=c.getBoundingClientRect(),b=img.getBoundingClientRect(),style=getComputedStyle(img);
   if(a.width<=0||b.width<=0)return false;
   return {left:b.left-a.left,right:a.right-b.right,top:b.top-a.top,fit:style.objectFit,padding:getComputedStyle(c).padding};
  });
  const g=await snapshot.jsonValue();await snapshot.dispose();
  assert.ok(Math.abs(g.left)<1&&Math.abs(g.right)<1&&Math.abs(g.top)<1,JSON.stringify({viewport,g}));
  assert.equal(g.fit,'cover');assert.equal(g.padding,'0px');
 }
 await cards.first().click();
 await page.locator('#news-article-scroll').getByText('Vollständiger Beispielartikel.').waitFor();
 await page.locator('[data-action="news-back"]').click();
 await cards.first().locator('img').evaluate(e=>e.dispatchEvent(new Event('error')));
 assert.ok(await cards.first().locator('img').isHidden());
 assert.ok(await cards.first().locator('.news-card-title').isVisible());
 await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
 await page.locator('#nav [data-action="news"]').click();
 await cards.first().locator('img').waitFor();
 await page.goto('https://clubdisplay.tennilo.de/');
 await page.locator('#nav [data-action="news"]').click();
 await cards.first().waitFor();
 assert.equal(await page.locator('#screen .news-card-photo').count(),0);
 // Infomodus: background and content shortcuts retain their actual destinations.
 await page.setViewportSize({width:1440,height:900});
 const showInfo=async key=>page.evaluate(key=>{go('info');if(!screens.includes(key))screens.push(key);slide=screens.indexOf(key);render();toggleInfoPause();},key);
 await showInfo('news');await page.locator('#screen [data-action^="news-open:"]').first().click();assert.ok(await page.evaluate(()=>view==='news'&&!!openedNews));
 await showInfo('news');await page.locator('#screen h1').click();assert.ok(await page.evaluate(()=>view==='news'&&!openedNews));
 await showInfo('calendar');await page.locator('#screen .event-card').first().click();assert.ok(await page.evaluate(()=>view==='calendar'));
 await showInfo('results');await page.locator('#screen h1').click();assert.ok(await page.evaluate(()=>view==='teams'&&matchFilter==='results'));
 await showInfo('welcome');await page.locator('#screen .occupancy-roster-indoor .occupancy-roster-row .occupancy-court-ident').first().click();assert.ok(await page.evaluate(()=>view==='courts'));
 await showInfo('weather');await page.locator('#screen h1').click();assert.ok(await page.evaluate(()=>view==='weather'));
 await showInfo('product-ad');await page.locator('#screen .product-feature').first().click();assert.ok(await page.locator('#product-dialog').isVisible());await page.locator('#product-close').click();
 await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
 await showInfo('welcome');await page.locator('#screen .hall-court-card').first().click();assert.ok(await page.evaluate(()=>view==='courts'&&courtMode==='indoor'));
 await page.goto('https://clubdisplay.ntc93.de/');
 await showInfo('restaurant');await page.evaluate(()=>{window.open=(url)=>{window.infoTestUrl=url;};});
 await page.locator('#screen .df-website-block').click();assert.equal(await page.evaluate(()=>window.infoTestUrl),undefined,'Restaurant must not open an external window');
 assert.equal(page.url(),'https://clubdisplay.ntc93.de/');
 // Native external links are blocked even when inserted dynamically.
 await page.evaluate(()=>{const a=document.createElement('a');a.id='kiosk-test-link';a.href='https://example.invalid/';a.target='_blank';a.textContent='External test';document.body.append(a);});
 assert.equal(await page.locator('#kiosk-test-link').evaluate(a=>a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))),false);
 assert.equal(page.context().pages().length,1);assert.equal(page.url(),'https://clubdisplay.ntc93.de/');
 await page.goto('https://clubdisplay.tennilo.de/?edition=basic');
 await showInfo('news');await page.locator('#screen').click();assert.ok(await page.evaluate(()=>view==='info'&&demoBasic));
 // Real inactivity with background refreshes, including the read-only hall schedule.
 await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
 for(const target of ['home','teams','calendar','news','courts']){
   await page.locator('#nav [data-action="'+target+'"]').click();
   await page.clock.fastForward(59000);
   assert.equal(await page.evaluate(()=>view),target,'Retain '+target+' before inactivity deadline');
   await page.clock.fastForward(2000);
   assert.equal(await page.evaluate(()=>view),'info','Return from '+target+' after one minute');
 }
 // A real interaction restarts the deadline.
 await page.locator('#nav [data-action="home"]').click();
 await page.clock.fastForward(45000);
 await page.locator('#nav [data-action="home"]').click();
 await page.clock.fastForward(20000);
 assert.equal(await page.evaluate(()=>view),'home');
 await page.clock.fastForward(41000);
 assert.equal(await page.evaluate(()=>view),'info');
 console.log('NTC news and interactive info shortcuts, hall profile and BASIC isolation OK');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
