'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:1024,height:600}});
 await page.clock.install({time:new Date('2026-12-05T14:00:00+01:00')});
 const id='a'.repeat(32),photoId='b'.repeat(32),itemId='c'.repeat(32),created=1796475600,token='d'.repeat(48);
 const report={id,location:'H1',categories:['net'],created,workStatus:'working',doneAt:null,damageZones:[7]};
 let calls=[],approved=false,archive=false,submitted=null,draftPhotoCount=0;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),json=data=>route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  if(!['clubdisplay.ntc93.de','clubdisplay.tennilo.de'].includes(u.hostname))return route.abort();
  if(u.pathname==='/admin/'&&u.searchParams.get('partner')==='feed')return json({enabled:true,rows:[]});
  if(u.pathname==='/defect-book.php'){
   if(route.request().method()==='POST'){submitted=route.request().postDataJSON();return json({ok:true});}
   return json({ok:true,issues:[report,...(submitted?[{...submitted,created,workStatus:'new',doneAt:null}]:[])]});
  }
  if(u.pathname==='/caretaker.php'){
   const b=route.request().postDataJSON();if(b.action==='login')return json({token:'e'.repeat(64),expires:Math.floor(Date.now()/1000)+300,role:'caretaker'});
   return json({ready:true,current:[],next:[],history:[],issues:[{...report,description:'Intern',reporter:'Intern',strokes:[]}],completedIssues:[]});
  }
  if(u.pathname==='/club-services.php'){
   calls.push({host:u.hostname,query:u.search,body:route.request().method()==='POST'?route.request().postDataJSON():null});
   const item={id:itemId,kind:'found',title:'Sportuhr',description:'Dunkles Band',location:'Halle',handover:'Vereinsbüro',created,status:approved?'approved':archive?'archived':'pending',photos:[]};
   if(u.searchParams.has('detail'))return json({ok:true,report:{...report,description:'Netz gerissen',photos:[],photoCount:0}});
   if(u.searchParams.has('items'))return json({ok:true,items:approved&&!archive?[item]:[]});
   const b=route.request().postDataJSON();
   if(b.action==='token')return json({ok:true,token,expires:1796476500+86400});
   if(b.action==='draft-count')return json({ok:true,count:draftPhotoCount,photos:[photoId,itemId].slice(0,draftPhotoCount)});
   if(b.action==='draft-preview')return json({ok:true,image:'data:image/jpeg;base64,/9j/2Q=='});
   if(b.action==='draft-cancel')return json({ok:true});
   assert.equal(b.token,'e'.repeat(64));
   if(b.action==='admin-items')return json({ok:true,items:[item]});
   if(b.action==='admin-report-photos')return json({ok:true,photos:[{id:photoId,status:'pending',created}]});
   if(b.action==='item-action'){approved=b.change==='approve';archive=b.change==='archive';return json({ok:true});}
   return json({ok:true});
  }
  if(u.pathname.endsWith('.php'))return json({status:'unavailable',ready:true,configured:true,matches:[],events:[],posts:[]});
  const file=path.join(process.cwd(),'public',u.pathname==='/'?'index.html':u.pathname.slice(1));if(fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  return route.abort();
 });
 await page.goto('https://clubdisplay.ntc93.de/');
 await page.locator('#nav [data-action="partners"]').waitFor();await page.locator('#nav [data-action="home"]').click();
 const tiles=page.locator('.home-tiles>.home-tile');
 assert.equal(await tiles.count(),8);assert.equal(await tiles.nth(7).getAttribute('data-action'),'lost-found');
 assert.equal(await page.locator('#nav [data-action="lost-found"]').count(),0);
 await page.locator('.home-tiles [data-action="defect-book"]').click();
 const detail=page.locator('#club-service-dialog');
 await page.locator('#defect-overview-list [data-cs-report-index]').click();
 await detail.getByText('Netz gerissen',{exact:true}).waitFor();assert.equal(await detail.getByText('Intern',{exact:true}).count(),0);
 assert.equal(await detail.locator('#cs-upload-qr, .cs-upload-link, [data-cs-action="qr"]').count(),0);
 await detail.locator('[data-cs-action="refresh"]').click();
 await detail.getByText('Netz gerissen',{exact:true}).waitFor();
 assert.equal(await detail.locator('#cs-upload-qr, .cs-upload-link').count(),0);
 await detail.locator('#club-service-close').click();
 await page.locator('#cs-draft-upload svg').waitFor();
 const draftId=await page.evaluate(()=>defectId);
 assert.notEqual(draftId,id);
 assert.equal(calls.find(c=>c.body?.action==='token').body.id,draftId);
 assert.equal(calls.filter(c=>c.body?.action==='token').length,1);
 assert.equal(await page.locator('#cs-draft-upload a').count(),0);
 draftPhotoCount=2;await page.clock.fastForward(4000);
 await page.waitForFunction(()=>document.querySelector('#cs-draft-count').textContent==='2 / 5');
 assert.equal(await page.locator('#cs-draft-previews img').count(),2);
 await page.locator('#defect-location').selectOption('2');
 await page.locator('#defect-categories input').first().check();
 await page.locator('#defect-submit').click();
 await page.locator('#defect-status').getByText(/Vielen Dank/).waitFor();
 assert.equal(submitted.id,draftId);
 assert.equal(await page.locator('#cs-draft-upload svg').count(),0);
 assert.equal(await page.locator('#cs-draft-panel').isVisible(),false);
 await page.locator('#defect-close').click();
 await page.locator('#nav [data-action="home"]').click();await page.locator('.home-tiles [data-action="lost-found"]').click();
 await detail.locator('.cs-qr svg').waitFor();assert.equal(await detail.locator('.cs-item').count(),0);
 await detail.locator('#club-service-close').click();
 await page.locator('#caretaker-launch').click();
 assert.equal(await page.locator('#caretaker-title').textContent(),'Platzwart-/Adminbereich');
 for(const digit of '123456')await page.locator('#caretaker-keypad [data-cw-pin-key="'+digit+'"]').click();
 assert.equal(await page.locator('#cw-update').count(),0);
 await page.locator('#caretaker-submit').click();
 await page.locator('#cw-update').waitFor();
 await page.waitForFunction(()=>!cwBusy);
 await page.evaluate(()=>{window.cdManualUpdate=async()=> 'current';});
 page.once('dialog',d=>d.accept());await page.locator('#cw-update').click();
 await page.locator('#cw-update-status').getByText(/Software ist aktuell/).waitFor();
 await page.locator('#caretaker-nav [data-cw-page="lost"]').click();
 await detail.locator('[data-cs-action="item-approve"]').click();await detail.getByText('Veröffentlicht',{exact:true}).waitFor();
 await detail.locator('#club-service-close').click();
 await page.locator('#caretaker-nav [data-cw-page="issues"]').click();
 await page.locator('[data-cs-admin-report]').click();await detail.getByText('Wartet auf Prüfung',{exact:true}).waitFor();
 await detail.locator('#club-service-close').click();await page.locator('#caretaker-nav [data-cw-page="end"]').click();
 await page.locator('#nav [data-action="home"]').click();await page.locator('.home-tiles [data-action="lost-found"]').click();await detail.getByText('Sportuhr',{exact:true}).waitFor();
 await detail.locator('[data-cs-action="filter"][data-cs-id="missing"]').click();assert.equal(await detail.locator('.cs-item').count(),0);
 await detail.locator('#club-service-close').click();
 const before=calls.length;
 await page.goto('https://clubdisplay.tennilo.de/?edition=plus');await page.locator('#nav [data-action="home"]').click();await page.locator('.home-tiles [data-action="lost-found"]').click();await detail.getByText('Sportuhr',{exact:true}).waitFor();assert.equal(calls.length,before);
 await page.goto('https://clubdisplay.tennilo.de/?edition=basic');assert.equal(await page.locator('#nav [data-action="lost-found"]').count(),0);
 console.log('Club services browser: 8th tile, navigation, read-only details, draft QR before submission, moderation, filters and demo isolation OK');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
