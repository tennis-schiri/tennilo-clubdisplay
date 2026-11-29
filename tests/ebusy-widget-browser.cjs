'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.clock.install({time:new Date('2026-11-27T14:00:00+01:00')});
 const wrapper=execFileSync('php',['-r','$_SERVER["HTTP_HOST"]="clubdisplay.ntc93.de";$_SERVER["REQUEST_METHOD"]="GET";include "public/ntc/booking-widget.php";'],{encoding:'utf8'});
 let requested=false,apiAvailable=true;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cd-ebusy.ntc93.de'){
   if(u.pathname==='/resources/js/ebusy.api.js'){if(!apiAvailable)return route.abort();return route.fulfill({contentType:'application/javascript',body:'window.ebusy={createBookingView(id,url,opts){window.widgetOptions=opts;const f=document.createElement("iframe");f.src=url;f.style.height="70vh";f.style.width="100%";document.getElementById(id).append(f);}};'});}
   if(u.pathname==='/embed/court-module/3076')return route.fulfill({contentType:'text/html',body:'<div style="height:2200px">Mock hall schedule</div>'});
   if(u.pathname==='/embed/lite-module/1731'){requested=true;return route.fulfill({contentType:'text/html',body:'<input id="example" value="mock booking only">'});}
   return route.abort();
  }
  if(u.hostname==='clubdisplay.ntc93.de'||u.hostname==='clubdisplay.tennilo.de'){
   if(u.pathname==='/booking-widget.php')return route.fulfill({contentType:'text/html',body:wrapper});
   if(u.pathname==='/terminal.php'&&!u.search)return route.fulfill({contentType:'text/html',body:'<p>PIN terminal</p>'});
   if(u.pathname.endsWith('.php'))return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'unavailable',ready:true,configured:true,matches:[],events:[],posts:[]})});
   const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  }return route.abort();
 });
 await page.goto('https://clubdisplay.ntc93.de/');
 await page.locator('#nav button[data-action="courts"]').click();
 await page.locator('iframe[src="terminal.php"]').waitFor();assert.equal(requested,false);
 await page.locator('[data-action="court-mode:widget"]').click();
 const widget=page.frameLocator('iframe.booking-widget-frame');
 const input=widget.frameLocator('#booking-container iframe').locator('#example');
 await input.fill('preserved session');
 assert.equal(requested,true);
 assert.equal(await widget.locator('#booking-status').isHidden(),true);
 const measure=()=>widget.locator('#booking-container iframe').evaluate(f=>({inner:f.getBoundingClientRect().height,available:f.ownerDocument.defaultView.innerHeight,scroll:f.ownerDocument.documentElement.scrollHeight}));
 const assertFilled=async()=>{const m=await measure();assert.ok(Math.abs(m.inner-m.available)<=2,'Widget fills wrapper: '+JSON.stringify(m));assert.ok(m.scroll<=m.available+2,'No extra wrapper scroll');return m.available;};
 const normal=await assertFilled();
 await page.locator('#booking-expand').click();assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('booking-expanded')));
 assert.equal(await input.inputValue(),'preserved session');
 const full=await assertFilled();assert.ok(full>normal,'Full height grows booking viewport');
 await page.locator('#booking-expand').click();assert.equal(await input.inputValue(),'preserved session');assert.ok(Math.abs(await assertFilled()-normal)<=2,'Normal height restored');
 await page.locator('[data-action="court-mode:indoor"]').click();
 const hall=page.locator('iframe.hall-frame'),hallBody=page.frameLocator('iframe.hall-frame').locator('body');
 await hallBody.waitFor();assert.equal(await hall.getAttribute('inert'),null);assert.equal(await hall.getAttribute('src'),'https://cd-ebusy.ntc93.de/embed/court-module/3076');
 assert.equal(await hall.getAttribute('credentialless'),'');assert.doesNotMatch(await hall.getAttribute('sandbox'),/allow-forms|allow-popups/);
 assert.equal(await hall.evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
 const hallNormal=(await hall.boundingBox()).height;await hall.hover();await page.mouse.wheel(0,500);
 await page.waitForFunction(()=>true);await new Promise(r=>setTimeout(r,350));
 assert.ok(await hallBody.evaluate(e=>e.ownerDocument.defaultView.scrollY)>0,'Hall schedule scrolls');
 await page.locator('#booking-expand').click();assert.ok((await hall.boundingBox()).height>hallNormal,'Hall expands');
 await page.locator('#booking-expand').click();assert.ok(Math.abs((await hall.boundingBox()).height-hallNormal)<=2,'Hall normal height restored');
 await page.locator('[data-action="court-mode:outdoor"]').click();await page.locator('iframe[src="terminal.php"]').waitFor();
 apiAvailable=false;
 await page.locator('[data-action="court-mode:widget"]').click();await widget.locator('#booking-help').waitFor();
 await page.goto('https://clubdisplay.tennilo.de/');await page.locator('#nav button[data-action="courts"]').click();assert.equal(await page.locator('[data-action="court-mode:widget"]').count(),0);
 // Caretaker has its own fixed navigation, paginated lists, and never scrolls the application.
 await page.evaluate(()=>localStorage.setItem('tennilo-defect-book-v1',JSON.stringify(Array.from({length:18},(_,i)=>({id:String(i),location:'4',categories:['surface'],description:'Unebenheit '+i+' '+ 'Längere Beschreibung der Schadensstelle. '.repeat(12),reporter:'',strokes:[[[100,200],[120,230]]],created:1795940000,doneAt:null})))));
 await page.locator('#caretaker-launch').click();
 await page.locator('#caretaker-pin').fill('123456');await page.locator('#caretaker-submit').click();
 await page.locator('#caretaker-nav').waitFor();
 assert.equal(await page.locator('#nav').isHidden(),true);
 assert.equal(await page.locator('header').isVisible(),true);assert.equal(await page.locator('footer').isVisible(),true);
 await page.locator('#caretaker-nav [data-cw-page="issues"]').click();
 const geometry=()=>page.locator('#caretaker-view').evaluate(e=>({h:e.clientHeight,scroll:e.scrollHeight,overflow:getComputedStyle(e).overflowY}));
 assert.equal((await geometry()).overflow,'hidden');assert.ok((await geometry()).scroll<=(await geometry()).h+2);
 assert.ok(await page.locator('.cw-page-number').textContent()!=='1 / 1');
 await page.locator('[data-cw-step="1"]').click();assert.match(await page.locator('.cw-page-number').textContent(),/^2 \//);
 page.once('dialog',d=>d.accept());await page.locator('.cw-issue:not([hidden]) [data-cw-issue]').first().click();
 await page.locator('[data-cw-archive="true"]').click();assert.equal(await page.locator('.cw-issue:not([hidden])').count(),1);
 await page.locator('#caretaker-nav [data-cw-page="next"]').click();assert.ok(await page.locator('.cw-page-head h1').textContent()==='Nächste Buchung je Platz');
 const booking=page.locator('.cw-booking-card:not([hidden])').first();await booking.waitFor();
 assert.equal(await booking.locator('.cw-time-range>span').count(),3);
 assert.ok(await booking.locator('.cw-time-range').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=25);
 assert.equal(await booking.locator('.cw-booking-time').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(229, 185, 103)');
 assert.equal(await page.locator('#caretaker-nav').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(37, 31, 54)');
 assert.equal(await page.locator('header').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(37, 31, 54)');
 assert.ok((await geometry()).scroll<=(await geometry()).h+2);
 await page.setViewportSize({width:390,height:844});await page.locator('#caretaker-nav [data-cw-page="issues"]').click();
 assert.ok((await geometry()).scroll<=(await geometry()).h+2);assert.ok(await page.locator('#caretaker-nav').isVisible());
 await page.locator('#caretaker-nav [data-cw-page="block"]').click();assert.ok(await page.locator('.cw-terminal-demo').isVisible());
 await page.locator('#caretaker-nav [data-cw-page="end"]').click();assert.equal(await page.locator('#caretaker-view').isHidden(),true);assert.equal(await page.locator('#nav').isVisible(),true);
 await page.locator('#caretaker-launch').click();await page.locator('#caretaker-pin').fill('123456');await page.locator('#caretaker-submit').click();await page.clock.fastForward(301000);assert.equal(await page.locator('#caretaker-view').isHidden(),true);
 console.log('Official widget and hall expansion; caretaker fixed navigation, pagination, completion, mobile and timeout OK');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
