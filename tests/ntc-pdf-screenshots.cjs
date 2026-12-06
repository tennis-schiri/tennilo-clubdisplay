'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.clock.install({time:new Date('2026-12-06T14:00:00+01:00')});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(['clubdisplay.tennilo.de','clubdisplay.ntc93.de'].includes(u.hostname)){
   if(u.pathname.endsWith('.php'))return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'unavailable',matches:[],events:[],posts:[]})});
   const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  }return route.abort();
 });
 fs.mkdirSync('artifacts',{recursive:true});
 await page.goto('https://clubdisplay.ntc93.de/');
 await page.locator('#showcase-launch').click();
 const frame=page.locator('#showcase-frame'),demo=page.frameLocator('#showcase-frame');
 await demo.locator('#demo').waitFor();
 async function scene(key,selector,file){
  await page.locator('#showcase-scene').selectOption(key);
  await demo.locator(selector).first().waitFor({state:'visible',timeout:8000});
  await page.waitForTimeout(300);
  await frame.screenshot({path:'artifacts/'+file+'.png',timeout:10000});
 }
 await scene('home','.home-tiles [data-action="lost-found"]','01-start');
 await scene('court-hour-map','.ntc-site-map','02-lageplan');
 await scene('teams','#screen','03-punktspiele');
 await scene('calendar','#screen','04-termine');
 await scene('greeting-indoor','.ntc-site-map','05-hallenbegrussung');
 await scene('defect','#cs-draft-upload .cs-qr svg','06-schadensmeldung');
 await demo.locator('#defect-overview-list [data-cs-report-index]').first().click();
 await demo.locator('#club-service-dialog').waitFor({state:'visible'});
 await page.waitForTimeout(300);await frame.screenshot({path:'artifacts/07-meldungsdetails.png'});
 await scene('lost-found','#club-service-dialog .cs-item','08-fundbuero');
 await scene('caretaker','#caretaker-keypad','09-admin-pin');
 for(const digit of '123456')await demo.locator('#caretaker-keypad [data-cw-pin-key="'+digit+'"]').click();
 await demo.locator('#caretaker-submit').click();await demo.locator('#caretaker-nav').waitFor();
 await page.waitForTimeout(300);await frame.screenshot({path:'artifacts/10-admin.png'});
 await demo.locator('#caretaker-nav [data-cw-page="lost"]').click();
 await demo.locator('#club-service-dialog .cs-item').first().waitFor();
 await page.waitForTimeout(300);await frame.screenshot({path:'artifacts/11-fundbuero-admin.png'});
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
