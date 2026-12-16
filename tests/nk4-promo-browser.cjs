'use strict';
// Run with the NTC build overlay applied: git apply deploy/ntc-nk4-2026.patch
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    await page.clock.install({time:new Date('2026-12-16T20:00:00+01:00')});
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(!['clubdisplay.ntc93.de','clubdisplay.tennilo.de'].includes(u.hostname))return route.abort();
      if(u.pathname.endsWith('.php'))return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'unavailable',matches:[],events:[],posts:[]})});
      const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));
      if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
      return route.abort();
    });
    const checkInRotation=()=>page.evaluate(()=>screens.filter(s=>s==='nk4-promo').length);
    await page.goto('https://clubdisplay.ntc93.de/');
    assert.equal(await checkInRotation(),1);
    await page.evaluate(()=>{go('info');slide=screens.indexOf('nk4-promo');render();});
    await page.waitForFunction(()=>document.querySelector('.nk4-signup img')?.naturalWidth===41);
    for(const [width,height] of [[1920,1080],[1366,768],[1024,600]]){
      await page.setViewportSize({width,height});
      const header=page.locator('body>header'),nav=page.locator('body>nav#nav');
      assert.equal(await header.isVisible(),true);
      assert.equal(await nav.isVisible(),true);
      const [h,n,ad]=await Promise.all([header.boundingBox(),nav.boundingBox(),page.locator('.nk4-promo').boundingBox()]);
      assert.equal(ad.x,0); assert.equal(ad.width,width);
      assert.ok(Math.abs(ad.y-(h.y+h.height))<=1,JSON.stringify({h,n,ad}));
      assert.ok(Math.abs(ad.y+ad.height-n.y)<=1,JSON.stringify({h,n,ad}));
      const bounds=await page.locator('.nk4-promo').evaluate(el=>{
        const pick=s=>el.querySelector(s).getBoundingClientRect().toJSON();
        const copy=el.querySelector('.nk4-copy');
        return {copy:pick('.nk4-copy'),title:pick('.nk4-title'),entries:pick('.nk4-entries'),visual:pick('.nk4-visual'),qr:pick('.nk4-signup img'),client:copy.clientWidth,scroll:copy.scrollWidth};
      });
      assert.ok(bounds.entries.bottom<=n.y&&bounds.title.top>=ad.y&&bounds.scroll<=bounds.client+1,JSON.stringify({width,height,bounds}));
      assert.ok(bounds.qr.width>=64&&bounds.qr.bottom<=n.y&&bounds.qr.right<=width,JSON.stringify({width,height,bounds}));
      if(process.env.NK4_PREVIEW)await page.screenshot({path:process.env.NK4_PREVIEW+'/'+width+'.png'});
    }
    await page.locator('.nk4-promo').click();
    assert.equal(await page.evaluate(()=>view),'home');
    assert.equal(await page.locator('body>header').isVisible(),true);
    await page.evaluate(()=>{go('info');slide=screens.indexOf('nk4-promo');render();});
    await page.clock.setFixedTime(new Date('2026-12-28T08:59:59+01:00'));
    await page.evaluate(()=>syncMatchGreetings());
    assert.equal(await checkInRotation(),1);
    await page.clock.setFixedTime(new Date('2026-12-28T09:00:00+01:00'));
    await page.evaluate(()=>syncMatchGreetings());
    assert.equal(await checkInRotation(),0);
    assert.equal(await page.locator('.nk4-promo').count(),0);
    assert.equal(await page.locator('body>header').isVisible(),true);
    await page.clock.setFixedTime(new Date('2026-12-16T20:00:00+01:00'));
    await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
    assert.equal(await checkInRotation(),0);
    await page.goto('https://clubdisplay.tennilo.de/');
    assert.equal(await checkInRotation(),0);
    console.log('NK4: one NTC clubhouse panel between visible header and navigation; image, touch, cutoff, hall and demo verified.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
