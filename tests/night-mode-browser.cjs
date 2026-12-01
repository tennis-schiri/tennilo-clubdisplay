'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});let calendarPolls=0,bookingLoads=0;
 const wrapper=execFileSync('php',['-r','$_SERVER["HTTP_HOST"]="clubdisplay.ntc93.de";$_SERVER["REQUEST_METHOD"]="GET";include "public/ntc/booking-widget.php";'],{encoding:'utf8'});
 await page.clock.install({time:new Date('2026-11-26T21:59:50+01:00')});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cd-ebusy.ntc93.de'){
   if(u.pathname==='/resources/js/ebusy.api.js')return route.fulfill({contentType:'application/javascript',body:'window.ebusy={createBookingView(id,url){const f=document.createElement("iframe");f.src=url;document.getElementById(id).append(f);}};'});
   if(u.pathname==='/embed/lite-module/1731'){bookingLoads++;return route.fulfill({contentType:'text/html',body:'<input id="booking" value="keep me">'});}
   return route.abort();
  }
  if(['clubdisplay.tennilo.de','clubdisplay.ntc93.de'].includes(u.hostname)){
   if(u.pathname==='/booking-widget.php')return route.fulfill({contentType:'text/html',body:wrapper});
   if(u.pathname==='/events.php'){calendarPolls++;return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'ok',events:[{title:'NTC-Geburtstag',venue:'Clubhaus NTC 93',start:'2026-12-06T11:00:00+01:00',end:'2026-12-06T15:00:00+01:00'}]})});}
   if(u.pathname.endsWith('.php'))return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'unavailable',ready:true,configured:true,matches:[],events:[],posts:[]})});
   const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  }return route.abort();
 });
 await page.goto('https://clubdisplay.ntc93.de/');
 const screen=page.locator('#night-screen');
 assert.ok(await screen.isHidden());
 await page.clock.fastForward(11000);
 assert.ok(await screen.isVisible(),'22:00 unattended transition');
 await screen.click();
 assert.ok(await screen.isHidden());
 await page.clock.fastForward(299000);
 assert.ok(await screen.isHidden(),'five-minute grace period');
 await page.clock.fastForward(2000);
 assert.ok(await screen.isVisible(),'returns to night after grace');
 await screen.click();
 await page.locator('#nav button[data-action="courts"]').click();
 const frame=page.locator('#screen iframe.booking-frame');
 await frame.waitFor();
 const bookingInput=page.frameLocator('#screen iframe.booking-widget-frame').frameLocator('#booking-container iframe').locator('#booking');
 await bookingInput.fill('test session');
 assert.equal(bookingLoads,1);
 await page.evaluate(()=>{window.savedBookingFrame=document.querySelector('#screen iframe.booking-frame');});
 await page.clock.fastForward(301000);
 assert.ok(await screen.isVisible(),'booking screen does not block standby');
 await screen.click();
 assert.ok(await screen.isHidden());
 assert.equal(await page.evaluate(()=>window.savedBookingFrame===document.querySelector('#screen iframe.booking-frame')),true);
 assert.equal(await bookingInput.inputValue(),'test session');
 assert.equal(bookingLoads,1,'No nested eBuSy widget reload after standby');
 await page.clock.fastForward(301000);
 assert.ok(await screen.isVisible());
 await page.clock.setSystemTime(new Date('2026-11-27T14:00:00+01:00'));
 await page.clock.fastForward(1000);
 assert.ok(await screen.isHidden(),'14:00 automatic wake');
 await page.clock.setSystemTime(new Date('2026-11-27T23:00:00+01:00'));
 await page.reload();assert.ok(await screen.isVisible(),'night startup');
 await page.waitForFunction(()=>eventData?.status==='ok');
 const before=calendarPolls;await page.clock.fastForward(301000);await page.waitForFunction(()=>!eventFetching);assert.ok(calendarPolls>before,'calendar polled in rest mode');
 // The independently configured display opening is 10:00; the showcase is manual.
 await page.clock.setSystemTime(new Date('2026-12-06T09:59:00+01:00'));await page.clock.fastForward(1000);assert.ok(await screen.isVisible(),'standby before showcase window');
 assert.ok(await page.locator('#showcase-launch').isHidden());
 assert.match(await page.locator('#night-label').textContent(),/10:00/);
 await page.clock.fastForward(60000);assert.ok(await screen.isHidden(),'scheduled opening wakes display at 10:00');
 assert.ok(await page.locator('#showcase-launch').isVisible());
 assert.ok(await page.locator('#showcase-dialog').isHidden(),'showcase never starts automatically');
 await page.clock.fastForward(30*60000);assert.ok(await screen.isHidden(),'birthday opening overlaps showcase window');
 await page.goto('https://clubdisplay.tennilo.de/?edition=plus');assert.ok(await screen.isHidden(),'public demo stays active');
 const rest=page.locator('#demo-rest-launch');assert.ok(await rest.isVisible());
 await page.clock.fastForward(601000);assert.ok(await screen.isHidden(),'PLUS inactivity never starts rest mode');
 await rest.click();assert.ok(await screen.isVisible(),'manual PLUS rest mode starts');
 assert.match(await page.locator('#night-logo').getAttribute('src'),/clubdisplay\.png$/);
 assert.equal(await page.locator('#night-label').textContent(),'Ruhemodus');
 await page.clock.setSystemTime(new Date('2026-12-07T14:00:00+01:00'));
 await page.clock.fastForward(601000);assert.ok(await screen.isVisible(),'no scheduled automatic wake in demo');
 assert.equal(await page.locator('#night-clock').textContent(),'14:10');
 await screen.click();assert.ok(await screen.isHidden(),'manual wake');
 await page.clock.fastForward(601000);assert.ok(await screen.isHidden(),'no automatic return to rest');
 await page.goto('https://clubdisplay.tennilo.de/?edition=basic');assert.ok(await rest.isHidden());assert.ok(await screen.isHidden());
 await page.clock.fastForward(601000);assert.ok(await screen.isHidden(),'BASIC never sleeps automatically');
 console.log('Night browser: 22:00 transition, wake, inactivity, preserved iframe, 14:00 wake, night startup, demo isolation');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
