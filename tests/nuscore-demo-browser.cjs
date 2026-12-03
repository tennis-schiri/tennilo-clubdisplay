'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
const page=await browser.newPage({viewport:{width:1440,height:900}});
await page.clock.install({time:new Date('2026-11-27T14:00:00+01:00')});
let requests=0,adminRequests=0,liveRequests=0,demoRequests=0;
await page.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(['tende-appsdemo.liga.nu','tende-apps.liga.nu'].includes(u.hostname)){assert.equal(u.pathname,'/nuliga/nuscore-tennis2/welcome');requests++;if(u.hostname==='tende-apps.liga.nu')liveRequests++;else demoRequests++;return route.fulfill({contentType:'text/html',body:'<input id="example" value="mock only">'});}
 if(u.hostname==='clubdisplay.ntc93.de'||u.hostname==='clubdisplay.tennilo.de'){
  if(u.pathname==='/admin-pin.php'){
   adminRequests++;
   const pin=route.request().postDataJSON().pin;
   return route.fulfill({status:pin==='654321'?200:403,contentType:'application/json',body:JSON.stringify({ok:pin==='654321'})});
  }
  if(u.pathname.endsWith('.php'))return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'unavailable',ready:true,configured:true,matches:[],events:[],posts:[]})});
  const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
 }return route.abort();
});
await page.goto('https://clubdisplay.ntc93.de/');
const exit=page.locator('#admin-exit-shortcut'),admin=page.locator('#admin-dialog');
assert.ok(await exit.isVisible());
await page.evaluate(()=>{window.close=()=>{window.testCloseAttempt=(window.testCloseAttempt||0)+1;};});
await exit.click();assert.ok(await admin.isVisible());
for(const digit of '111111')await admin.locator('[data-admin-key="'+digit+'"]').click();
assert.equal(await admin.locator('#admin-pin').textContent(),'●●●●●●');
await admin.locator('#admin-submit').click();
await admin.getByText('PIN nicht korrekt.',{exact:true}).waitFor();
assert.equal(await page.evaluate(()=>window.testCloseAttempt||0),0);
for(const digit of '654321')await admin.locator('[data-admin-key="'+digit+'"]').click();
await admin.locator('#admin-submit').click();
await admin.getByText(/Admin-PIN bestätigt/).waitFor();
assert.equal(await page.evaluate(()=>window.testCloseAttempt||0),1);
assert.equal(adminRequests,2);
await admin.locator('#admin-cancel').click();
await page.locator('#nav button[data-action="teams"]').click();
await page.locator('[data-action="nuscore-demo"]').click();
const dialog=page.locator('#nuscore-demo-dialog'),frame=page.frameLocator('#nuscore-demo-frame'),input=frame.locator('#example');
assert.equal(await dialog.locator('a, [target="_blank"]').count(),0);
assert.equal(await page.locator('[data-action="nuscore-demo"]').textContent(),'nuScore 2.0');
assert.equal(await page.locator('#nuscore-demo-frame').getAttribute('src'),'https://tende-apps.liga.nu/nuliga/nuscore-tennis2/welcome');
assert.match(await dialog.locator('#nuscore-demo-note').textContent(),/Produktivsystem/);
assert.equal(await page.locator('#nuscore-demo-frame').getAttribute('sandbox'),'allow-scripts allow-forms allow-same-origin');
assert.equal(page.context().pages().length,1);
await input.fill('saved mock state');assert.equal(requests,1);
await page.clock.fastForward(120000);assert.equal(await dialog.evaluate(el=>el.open),true);
await page.locator('#nuscore-demo-back').click();assert.equal(await dialog.evaluate(el=>el.open),false);
await page.locator('#nav button[data-action="info"]').click();await page.locator('#nav button[data-action="teams"]').click();
await page.locator('[data-action="nuscore-demo"]').click();assert.equal(await input.inputValue(),'saved mock state');assert.equal(requests,1);
page.once('dialog',d=>d.accept());await page.locator('#nuscore-demo-end').click();assert.equal(await page.locator('#nuscore-demo-frame').count(),0);
assert.equal(liveRequests,1);assert.equal(demoRequests,0);
// NTC showcase must use local mock fields, never either external nuScore host.
await page.locator('#showcase-shortcut').click();
await page.locator('#showcase-scene').selectOption('nuscore');
const showcase=page.frameLocator('#showcase-frame');
await showcase.locator('#nuscore-demo-dialog').waitFor();
assert.equal(await showcase.locator('#nuscore-demo-frame').count(),0);
assert.equal(liveRequests,1);assert.equal(demoRequests,0);
await page.locator('#showcase-stop').click();
await page.goto('https://clubdisplay.tennilo.de/?edition=plus');assert.ok(await page.locator('#admin-exit-shortcut').isHidden());await page.locator('#nav button[data-action="teams"]').click();
assert.equal(await page.locator('[data-action="nuscore-demo"]').textContent(),'nuScore 2.0 · Demo');
await page.locator('[data-action="nuscore-demo"]').click();
await page.frameLocator('#nuscore-demo-frame').locator('#example').waitFor();
assert.equal(await page.locator('#nuscore-demo-frame').getAttribute('src'),'https://tende-appsdemo.liga.nu/nuliga/nuscore-tennis2/welcome');
assert.equal(liveRequests,1);assert.equal(demoRequests,1);
await page.goto('https://clubdisplay.tennilo.de/?edition=basic');assert.equal(await page.locator('[data-action="nuscore-demo"]').count(),0);
await page.setViewportSize({width:1024,height:600});
await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
await page.addStyleTag({content:'#nuscore-demo-dialog{height:100vh}'});
await page.locator('#nav [data-action="teams"]').click();
await page.locator('#screen [data-action="nuscore-demo"]').click();
await page.frameLocator('#nuscore-demo-frame').locator('#example').waitFor();
const bounds=await page.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect();const d=box('#nuscore-demo-dialog'),t=box('.nuscore-demo-toolbar'),f=box('#nuscore-demo-frame');return {top:d.top,height:d.height,toolbarTop:t.top,toolbarBottom:t.bottom,frameTop:f.top,frameBottom:f.bottom,frameHeight:f.height,viewport:innerHeight};});
assert.ok(Math.abs(bounds.top)<2&&Math.abs(bounds.toolbarTop)<2,JSON.stringify(bounds));
assert.ok(Math.abs(bounds.height-bounds.viewport)<2&&Math.abs(bounds.frameBottom-bounds.viewport)<2,JSON.stringify(bounds));
assert.ok(Math.abs(bounds.frameTop-bounds.toolbarBottom)<2&&bounds.frameHeight>bounds.viewport*.65,JSON.stringify(bounds));
console.log('nuScore routing: NTC production, TENNILO PLUS test server, isolated NTC showcase, BASIC unchanged (mock requests)');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
