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
   if(u.pathname==='/embed/court-module/3076')return route.fulfill({contentType:'text/html',headers:{'Set-Cookie':'hall_test=1; Path=/; Secure; SameSite=Lax'},body:'<div style="height:2200px"><div id="hall-reservations"></div><img id="hall-graphic" src="/hall-test-graphic.svg" alt="Mock graphic"></div><script>fetch("/hall-test-reservations",{credentials:"same-origin"}).then(r=>{if(!r.ok)throw Error("session");return r.json()}).then(d=>document.getElementById("hall-reservations").textContent=d.label).catch(()=>document.getElementById("hall-reservations").textContent="failed")</script>'});
   if(u.pathname==='/hall-test-reservations'){const headers=await route.request().allHeaders();return route.fulfill({status:headers.cookie?.includes('hall_test=1')?200:403,contentType:'application/json',body:JSON.stringify({label:'Mock booking loaded'})});}
   if(u.pathname==='/hall-test-graphic.svg')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#075357"/></svg>'});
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
 assert.equal(await page.locator('#fullscreen').isHidden(),true);
 await page.locator('#nav button[data-action="courts"]').click();
 await page.locator('iframe.booking-widget-frame').waitFor();
 assert.equal(await page.locator('[data-action="court-mode:outdoor"]').count(),0);
 assert.equal(await page.locator('[data-action="court-mode:widget"]').textContent(),'Außenplätze buchen');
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
 // Expanded eBuSy must return to the ordinary info rotation, without replacing the
 // iframe before the timeout. The keepalive is a real touch action.
 await page.locator('#booking-expand').click();
 await page.clock.fastForward(45000);
 assert.ok(await page.locator('#booking-idle').isVisible());
 await page.locator('#booking-idle').click();
 await page.clock.fastForward(45000);
 assert.equal(await input.inputValue(),'preserved session');
 await page.clock.fastForward(16000);
 assert.ok(await page.evaluate(()=>view==='info'&&!bookingExpanded));
 assert.equal(await page.locator('iframe.booking-widget-frame').count(),0);
 assert.ok(!(await page.locator('body').evaluate(e=>e.classList.contains('booking-expanded'))));
 await page.locator('#nav button[data-action="courts"]').click();
 await page.locator('[data-action="court-mode:indoor"]').click();
 const hall=page.locator('iframe.hall-frame'),hallBody=page.frameLocator('iframe.hall-frame').locator('body');
 await hallBody.waitFor();assert.equal(await hall.getAttribute('inert'),null);assert.equal(await hall.getAttribute('src'),'https://cd-ebusy.ntc93.de/embed/court-module/3076');
 assert.equal(await hall.getAttribute('credentialless'),null);assert.equal(await hall.getAttribute('sandbox'),'allow-scripts allow-same-origin');
 assert.equal(await hall.getAttribute('referrerpolicy'),'strict-origin-when-cross-origin');
 const hallFrame=page.frameLocator('iframe.hall-frame');
 await hallFrame.locator('#hall-reservations').filter({hasText:'Mock booking loaded'}).waitFor();
 assert.equal(await hallFrame.locator('#hall-graphic').evaluate(img=>img.decode().then(()=>img.naturalWidth)),32);
 assert.equal(await hall.evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
 const hallNormal=(await hall.boundingBox()).height;await hall.hover();await page.mouse.wheel(0,500);
 await page.waitForFunction(()=>true);await new Promise(r=>setTimeout(r,350));
 assert.ok(await hallBody.evaluate(e=>e.ownerDocument.defaultView.scrollY)>0,'Hall schedule scrolls');
 await page.locator('#booking-expand').click();assert.ok((await hall.boundingBox()).height>hallNormal,'Hall expands');
 await page.locator('#booking-expand').click();assert.ok(Math.abs((await hall.boundingBox()).height-hallNormal)<=2,'Hall normal height restored');
 await page.locator('#booking-expand').click();
 await page.clock.fastForward(61000);
 assert.ok(await page.evaluate(()=>view==='info'&&!bookingExpanded),'Expanded indoor view returns to info');
 await page.locator('#nav button[data-action="courts"]').click();
 await page.locator('[data-action="court-mode:indoor"]').click();
 apiAvailable=false;
 await page.locator('[data-action="court-mode:widget"]').click();await widget.locator('#booking-help').waitFor();
 assert.doesNotMatch(await widget.locator('#booking-help').textContent(),/PIN-Terminal/);apiAvailable=true;
 await page.goto('https://clubdisplay.tennilo.de/');await page.locator('#nav button[data-action="courts"]').click();assert.equal(await page.locator('[data-action="court-mode:widget"]').count(),0);
 // Laptop-sized browser windows must retain desktop display mode despite reduced height.
 for(const viewport of [{width:1280,height:600},{width:1024,height:560}]){
   await page.setViewportSize(viewport);
   await page.waitForFunction(()=>!demoResponsiveLayout()&&getComputedStyle(document.body).display==='grid');
   await page.evaluate(()=>{go('info');const key=[...greetingMatches.keys()][0];if(!key)throw Error('Missing demo greeting');slide=screens.indexOf(key);render();toggleInfoPause();});
   // Resize and asynchronous refresh may replace the greeting between locator calls.
   // Read all geometry in one laid-out, connected DOM snapshot.
   const snapshot=await page.waitForFunction(width=>{
     if(innerWidth!==width||view!=='info'||!infoPaused)return false;
     fitActiveScreen();
     const selectors=['#screen','#nav','footer','.ntc-greeting-map','.ntc-greeting-layout .greeting-hero','.greeting-farewell'];
     const nodes=selectors.map(s=>document.querySelector(s));
     if(nodes.some(e=>!e||!e.isConnected))return false;
     const [screen,nav,footer,map,hero,farewell]=nodes.map(e=>e.getBoundingClientRect());
     if([screen,nav,footer,map,hero,farewell].some(r=>r.width<=0||r.height<=0))return false;
     return {screenBottom:screen.bottom,navTop:nav.top,footerBottom:footer.bottom,mapBottom:map.bottom,farewellBottom:farewell.bottom,height:innerHeight,mapLeft:map.left,heroLeft:hero.left};
   },viewport.width,{timeout:10000});
   const bounds=await snapshot.jsonValue();await snapshot.dispose();
   assert.ok(bounds.mapLeft>bounds.heroLeft,'Site map is to the right: '+JSON.stringify(bounds));
   assert.ok(bounds.mapBottom<=bounds.screenBottom+2&&bounds.farewellBottom<=bounds.screenBottom+2&&bounds.navTop>=bounds.screenBottom-1&&bounds.footerBottom<=bounds.height+2,JSON.stringify(bounds));
 }
 await page.setViewportSize({width:1440,height:900});
 await page.locator('#nav button[data-action="home"]').click();
 // Product brochure opens from footer without navigating away; same QR and first slide as match-time ad.
 await page.locator('#footer-product').click();
 await page.locator('#product-dialog').waitFor();
 assert.equal(await page.locator('#product-position').textContent(),'1 / 4');
 assert.equal(await page.locator('#product-content .product-brochure-qr svg').count(),1);
 assert.equal(await page.locator('#product-content .product-brochure-qr strong').textContent(),'tennilo.de');
 for(let n=0;n<3;n++)await page.locator('#product-next').click();
 assert.equal(await page.locator('#product-position').textContent(),'4 / 4');
 assert.match(await page.locator('#product-content').textContent(),/Platzwart/);
 await page.locator('#product-close').click();assert.equal(await page.locator('#product-dialog').isHidden(),true);
 // Public booking wayfinding: map right, select and deselect actual booking, no unrelated arrows.
 await page.locator('#nav button[data-action="court-hour-map"]').click();
 const mapArt=page.locator('.hour-map-art'),roster=page.locator('.hour-map-roster');
 await mapArt.waitFor();assert.ok((await mapArt.boundingBox()).x>(await roster.boundingBox()).x);
 for(const viewport of [{width:1440,height:900},{width:1366,height:768},{width:1280,height:720}]){
   await page.setViewportSize(viewport);
   await page.waitForTimeout(150);
   const layout=await page.evaluate(()=>{
     const r=document.querySelector('.hour-map-roster').getBoundingClientRect(),m=document.querySelector('.hour-map-art').getBoundingClientRect(),f=document.querySelector('.hour-map-footer').getBoundingClientRect(),rows=[...document.querySelectorAll('.hour-court-row')].map(e=>e.getBoundingClientRect());
     return {top:Math.abs(r.top-m.top),bottom:Math.abs(r.bottom-m.bottom),last:Math.max(...rows.map(x=>x.bottom)),footer:f.top};
   });
   assert.ok(layout.top<3&&layout.bottom<3,'Roster and site map aligned: '+JSON.stringify(layout));
   assert.ok(layout.last<=layout.footer+1,'Booking rows do not overlap footer: '+JSON.stringify(layout));
 }
 await page.setViewportSize({width:1440,height:900});
 const outdoorBooking=roster.locator('button[data-action^="hour-route:1:"]').first();await outdoorBooking.click();
 assert.equal(await outdoorBooking.getAttribute('aria-pressed'),'true');
 assert.equal(await mapArt.locator('[data-arrow-to="1"]').count(),1);
 assert.equal(await mapArt.locator('[data-display-origin="clubhouse-left"]').count(),1);
 await outdoorBooking.click();assert.equal(await mapArt.locator('[data-arrow-to]').count(),0);
 const indoorBooking=roster.locator('button[data-action^="hour-route:H1:"]').first();await indoorBooking.click();
 assert.equal(await mapArt.locator('[data-court]').count(),14);assert.equal(await mapArt.locator('[data-display-faces="9"]').count(),1);assert.equal(await mapArt.locator('[data-arrow-to="H1"]').count(),1);
 await page.locator('#nav button[data-action="home"]').click();await page.locator('#nav button[data-action="court-hour-map"]').click();assert.equal(await mapArt.locator('[data-arrow-to]').count(),0);
 // Added match annotations may not increase a row's height at any viewport.
 for(const viewport of [{width:1440,height:900},{width:768,height:1024},{width:390,height:844}]){
   await page.setViewportSize(viewport);
   const measurements=await page.evaluate(()=>{
     const host=document.createElement('div');host.className='fixture-list';host.style.cssText='position:fixed;left:0;right:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
     const base={date:'2026-11-26T14:00:00+01:00',home:'TC Demo',away:'TC Beispielpark',league:'H50 VL',isHome:true,score:'3:2',venue:'Beispielhalle',report:{id:'123'},demoDetails:{singles:[],doubles:[]}};
     const variants=[base,{...base,result_first_seen:new Date().toISOString()},{...base,score:null,status:'in_progress',interim_score:'3:2'},{...base,score:null,status:'interrupted',interim_score:'3:2',rescheduled_at:'2026-12-01T14:00:00+01:00'}];
     const savedView=view;view='teams';host.innerHTML=variants.map(fixtureMatchCard).join('');view=savedView;document.body.append(host);
     try{
       return [...host.children].map(card=>{
         const result=card.querySelector('.fixture-result'),meta=card.querySelector('.fixture-match-meta');
         const within=(parent,child)=>{const a=parent.getBoundingClientRect(),b=child.getBoundingClientRect();return b.top>=a.top-1&&b.bottom<=a.bottom+1;};
         return {height:card.getBoundingClientRect().height,resultFits:[...result.children].every(e=>within(result,e)),metaFits:[...meta.children].every(e=>within(meta,e)),newBadge:!!result.querySelector('.fixture-new'),interim:!!result.querySelector('.fixture-interim-heading')};
       });
     }finally{host.remove();}
   });
   assert.ok(measurements[1].newBadge&&measurements[2].interim);
   for(const m of measurements){assert.ok(Math.abs(m.height-measurements[0].height)<=1,'Same card height at '+viewport.width+': '+JSON.stringify(measurements));assert.ok(m.resultFits&&m.metaFits,'All extras fit at '+viewport.width+': '+JSON.stringify(measurements));}
 }
 await page.setViewportSize({width:1440,height:900});
 // Standings stay in the normal mode; each group and report has its own overlay.
 await page.locator('#nav button[data-action="teams"]').click();
 await page.locator('#screen [data-action="match:standings"]').click();
 // Five columns on wide displays, four on smaller laptops, two on phones.
 for(const viewport of [{width:1440,height:900,cols:5},{width:1100,height:800,cols:4},{width:768,height:1024,cols:3},{width:390,height:844,cols:2},{width:320,height:640,cols:1}]){
   await page.setViewportSize({width:viewport.width,height:viewport.height});
   // A resize can replace the grid during a locator call; take a connected,
   // laid-out snapshot atomically and retain every layout assertion.
   const snapshot=await page.waitForFunction(width=>{
     if(innerWidth!==width||view!=='teams'||matchFilter!=='standings')return false;
     fitActiveScreen();
     const e=document.querySelector('#screen .standing-list');
     if(!e||!e.isConnected||e.clientWidth<=0||getComputedStyle(e).display!=='grid')return false;
     const shown=[...e.children].filter(c=>!c.hidden);
     const rects=shown.map(c=>c.getBoundingClientRect());
     if(!rects.length||rects.some(r=>r.height<=0||r.width<=0))return false;
     const style=getComputedStyle(e);
     return {cols:style.gridTemplateColumns.trim().split(/\s+/).length,count:shown.length,heights:rects.map(r=>r.height),overflow:e.scrollWidth>e.clientWidth+2,columns:style.gridTemplateColumns,display:style.display,width:innerWidth,media320:matchMedia('(max-width:320px)').matches,media600:matchMedia('(max-width:600px)').matches};
   },viewport.width,{timeout:10000});
   const grid=await snapshot.jsonValue();await snapshot.dispose();
   assert.equal(grid.cols,viewport.cols,'Responsive standings column count at '+viewport.width+'px: '+JSON.stringify(grid));
   assert.ok(grid.count>=Math.min(viewport.cols,8),'At least one complete row fits');
   assert.ok(grid.heights.every(v=>Math.abs(v-grid.heights[0])<2),'Uniform team card height');
   assert.equal(grid.overflow,false);
 }
 await page.setViewportSize({width:1440,height:900});
 await page.evaluate(()=>fitActiveScreen());
 await page.locator('#screen .standing-card').first().click();
 await page.locator('#standings-dialog').waitFor();
 assert.equal(await page.locator('#standings-content .standing-table').count(),2);
 assert.equal(await page.locator('#standings-content .standing-table').first().locator('tbody tr').count(),4);
 assert.equal(await page.locator('#standings-content .standing-table').last().locator('tbody tr').count(),6);
 assert.ok(await page.locator('#standings-content .standing-own').count()>0);
 await page.locator('#standings-content [data-action^="standing-report:"]').first().click();
 await page.locator('#match-report-dialog').waitFor();
 assert.ok(await page.locator('#standings-dialog').evaluate(e=>e.open));
 assert.equal(await page.locator('#match-report-content table').count(),2);
 await page.locator('#match-report-close').click();
 assert.ok(await page.locator('#match-report-dialog').isHidden());
 assert.ok(await page.locator('#standings-dialog').isVisible());
 await page.locator('#standings-close').click();
 assert.ok(await page.locator('#standings-dialog').isHidden());
 assert.ok(await page.locator('#screen .standing-card').first().isVisible());
 assert.equal(await page.evaluate(()=>matchView('results').includes('standing-card')),false);
 await page.locator('#nav button[data-action="home"]').click();
 // Current maintenance reports: separate right column, location priority and duplicate guard.
 await page.evaluate(()=>localStorage.setItem('tennilo-defect-book-v1',JSON.stringify([
   {id:'a',location:'2',categories:['net'],created:1795940000,doneAt:null},
   {id:'b',location:'1',categories:['surface'],created:1795940001,doneAt:null,strokes:[[[100,200],[120,230]],[[900,100]]]},
   {id:'c',location:'1',categories:['net'],created:1795940002,doneAt:null},
   {id:'done-recent',location:'2',categories:['net'],created:1795940000,doneAt:Math.floor(Date.now()/1000)-86400},
   {id:'done-old',location:'2',categories:['net'],created:1795940000,doneAt:Math.floor(Date.now()/1000)-14*86400},
   ...Array.from({length:8},(_,i)=>({id:'extra'+i,location:'3',categories:['line'],created:1795940003+i,doneAt:null}))
 ])));
 await page.evaluate(()=>defectOpen());
 const publicReports=page.locator('#defect-overview-list'),reportForm=page.locator('#defect-form');
 await publicReports.locator('.defect-overview-row').first().waitFor();
 assert.equal(await publicReports.locator('.defect-overview-row').count(),12);
 assert.equal(await publicReports.locator('.defect-state-done').count(),1);
 assert.equal(await publicReports.locator('.defect-overview-row').last().locator('.defect-work-done').count(),1);
 assert.equal(await publicReports.locator('.defect-overview-match').count(),2);
 assert.equal(await publicReports.locator('.defect-overview-sketch').count(),12);
 assert.equal(await publicReports.locator('.defect-overview-sketch .defect-mini-zones ellipse').count(),4);
 assert.equal(await publicReports.locator('.defect-overview-sketch [id="defect-draw"]').count(),0);
 assert.equal(await publicReports.locator('.defect-overview-row').first().getAttribute('data-defect-location'),'1');
 assert.ok((await page.locator('#defect-overview').boundingBox()).x>(await reportForm.boundingBox()).x);
 assert.ok(await publicReports.evaluate(e=>e.scrollHeight>e.clientHeight));
 await page.locator('#defect-location').selectOption('2');
 assert.equal(await publicReports.locator('.defect-overview-match').count(),1);
 assert.equal(await publicReports.locator('.defect-overview-row').first().getAttribute('data-defect-location'),'2');
 await page.locator('#defect-categories input[value="net"]').check();
 assert.equal(await publicReports.locator('.defect-overview-duplicate').count(),1);
 assert.ok(await page.locator('#defect-duplicate-confirm').isVisible());
 await page.locator('#defect-submit').click();
 assert.match(await page.locator('#defect-status').textContent(),/Bitte zuerst prüfen/);
 assert.equal(await page.evaluate(()=>defectDemoGet().length),13);
 await page.locator('#defect-location').selectOption('3');
 assert.ok(await page.locator('#defect-duplicate-confirm').isHidden());
 await page.locator('#defect-close').click();
 await page.evaluate(()=>localStorage.removeItem('tennilo-defect-book-v1'));
 // A complete maintenance report can be entered using only on-screen keys.
 await page.evaluate(()=>defectOpen());
 await page.locator('#defect-description').click();
 const defectKeyboard=page.locator('#defect-keyboard-dialog'),draft=page.locator('#defect-keyboard-text');
 await defectKeyboard.waitFor();
 const defectKey=k=>defectKeyboard.locator('[data-defect-key="'+k+'"]').click();
 for(const k of ['shift','l','ö','c','h','e','r','space','a','m','space','n','e','t','z','newline','symbols','1','2','backspace','3'])await defectKey(k);
 assert.equal(await draft.inputValue(),'Löcher am netz\n13');
 await defectKeyboard.locator('#defect-keyboard-done').click();
 assert.equal(await page.locator('#defect-description').inputValue(),'Löcher am netz\n13');
 await page.locator('#defect-name').click();
 for(const k of ['shift','m','a','x'])await defectKey(k);
 await defectKeyboard.locator('#defect-keyboard-done').click();
 assert.equal(await page.locator('#defect-name').inputValue(),'Max');
 await page.locator('#defect-description').click();await defectKey('backspace');
 await defectKeyboard.locator('#defect-keyboard-cancel').click();
 assert.equal(await page.locator('#defect-description').inputValue(),'Löcher am netz\n13');
 await page.locator('#defect-close').click();
 assert.ok(await defectKeyboard.isHidden());
 // Caretaker has its own fixed navigation, paginated lists, and never scrolls the application.
 await page.evaluate(()=>localStorage.setItem('tennilo-defect-book-v1',JSON.stringify(Array.from({length:18},(_,i)=>({id:String(i),location:'4',categories:['surface'],description:'Unebenheit '+i+' '+ 'Längere Beschreibung der Schadensstelle. '.repeat(12),reporter:'',strokes:[[[100,200],[120,230]]],created:1795940000,doneAt:null})))));
 await page.locator('#caretaker-launch').click();
 const keypad=page.locator('#caretaker-keypad');
 await keypad.waitFor();
 assert.equal(await keypad.locator('[data-cw-pin-key]').count(),12);
 await keypad.locator('[data-cw-pin-key="0"]').click();
 await keypad.locator('[data-cw-pin-key="clear"]').click();
 assert.equal(await page.locator('#caretaker-pin').textContent(),'');
 for(const digit of ['1','2','3','4','5','9'])await keypad.locator('[data-cw-pin-key="'+digit+'"]').click();
 await keypad.locator('[data-cw-pin-key="backspace"]').click();
 await keypad.locator('[data-cw-pin-key="6"]').click();
 assert.equal(await page.locator('#caretaker-pin').textContent(),'●●●●●●');
 assert.equal(await page.locator('#caretaker-view input[type="password"]').count(),0);
 assert.ok(await keypad.locator('[data-cw-pin-key="1"]').evaluate(e=>e.getBoundingClientRect().height>=44));
 await page.locator('#caretaker-submit').click();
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
 await page.locator('#caretaker-nav [data-cw-page="current"]').click();
 assert.equal(await page.locator('.cw-current-card:visible').count(),14);
 assert.equal(await page.locator('.cw-current-card[data-cw-court="H1"]').count(),1);
 assert.equal(await page.locator('.cw-pager').count(),0);
 assert.ok((await geometry()).scroll<=(await geometry()).h+2);
 const currentCheck=await page.evaluate(()=>{
   const now=Date.now(),start=new Date(now-60000).toISOString(),end=new Date(now+3600000).toISOString(),root=document.createElement('div');
   root.innerHTML=cwCurrentOverview({ready:true,current:[{id:'one',area:'outdoor',court:1,start,end,label:'Training',category:'regular'},{id:'closed',area:'indoor',court:1,start,end,label:'Gesperrt',category:'blocked'}]});
   return {cards:root.querySelectorAll('.cw-current-card').length,empty:root.querySelectorAll('.cw-next-empty-card').length,blocked:root.querySelectorAll('.cw-next-blocked').length,action:root.querySelectorAll('[data-cw-mark="one"]').length,closedAction:root.querySelectorAll('[data-cw-mark="closed"]').length};
 });
 assert.deepEqual(currentCheck,{cards:14,empty:12,blocked:1,action:1,closedAction:0});
 await page.locator('#caretaker-nav [data-cw-page="next"]').click();assert.ok(await page.locator('.cw-page-head h1').textContent()==='Nächste Buchung je Platz');
 const booking=page.locator('.cw-next-card:not(.cw-next-empty-card):not(.cw-next-blocked)').first();await booking.waitFor();
 assert.equal(await page.locator('.cw-next-card:visible').count(),14);
 assert.equal(await page.locator('.cw-next-card[data-cw-court="H1"]').count(),1);
 assert.equal(await page.locator('.cw-next-card[data-cw-court="H2"]').count(),1);
 assert.equal(await page.locator('.cw-pager').count(),0);
 const startTimes=await page.locator('.cw-next-when[datetime]').evaluateAll(els=>els.map(e=>Date.parse(e.getAttribute('datetime'))));
 assert.deepEqual(startTimes,[...startTimes].sort((a,b)=>a-b));
 assert.equal(await booking.locator('.cw-time-range>span').count(),3);
 assert.ok(await booking.locator('.cw-time-range').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=25);
 assert.equal(await booking.locator('.cw-next-when').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(229, 185, 103)');
 assert.equal(await page.locator('#caretaker-nav').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(37, 31, 54)');
 assert.equal(await page.locator('header').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(37, 31, 54)');
 assert.ok((await geometry()).scroll<=(await geometry()).h+2);
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>demoResponsiveLayout()&&getComputedStyle(document.body).display==='flex');
 assert.equal(await page.locator('.cw-next-card:visible').count(),14);
 await page.locator('#caretaker-nav [data-cw-page="issues"]').click();
 assert.equal(await page.locator('.cw-issue:visible').count(),17,'All remaining issues are readable without pagination on mobile');
 assert.ok(await page.locator('.cw-pager').isHidden());
 assert.ok(await page.locator('#caretaker-nav').isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),'Mobile uses vertical document scrolling');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No horizontal document overflow');
 await page.locator('#caretaker-nav [data-cw-page="block"]').click();assert.ok(await page.locator('.cw-terminal-demo').isVisible());
 assert.equal(await page.locator('#cw-expand').getAttribute('aria-pressed'),'true');
 await page.locator('#cw-expand').click();assert.equal(await page.locator('#cw-expand').getAttribute('aria-pressed'),'false');
 await page.locator('#cw-expand').click();assert.equal(await page.locator('#cw-expand').getAttribute('aria-pressed'),'true');
 await page.locator('#caretaker-nav [data-cw-page="end"]').click();assert.equal(await page.locator('#caretaker-view').isHidden(),true);assert.equal(await page.locator('#nav').isVisible(),true);
 await page.locator('#caretaker-launch').click();await page.locator('#caretaker-pin').focus();await page.keyboard.type('123456');await page.locator('#caretaker-submit').click();await page.clock.fastForward(301000);assert.equal(await page.locator('#caretaker-view').isHidden(),true);
 // Separate NTC hall profile, same protected feeds, no outdoor booking widget.
 await page.setViewportSize({width:1024,height:600});
 await page.goto('https://clubdisplay.ntc93.de/?screen=halle');
 assert.equal(await page.locator('#fullscreen').isVisible(),true);
 await page.locator('.hall-court-grid').waitFor();
 assert.equal(await page.locator('.hall-court-card').count(),2);
 assert.deepEqual(await page.locator('.hall-court-heading h2').allTextContents(),['Hallenplatz 1','Hallenplatz 2']);
 assert.equal(await page.locator('.hall-hour-row').count(),6);
 assert.equal(await page.locator('#nav [data-action="court-hour-map"]').count(),0);
 assert.equal(await page.locator('#nav [data-action="nuscore-demo"]').count(),0);
 assert.deepEqual(await page.locator('#nav button').evaluateAll(buttons=>buttons.map(b=>b.dataset.action)),['home','courts','teams','calendar','news','info']);
 await page.locator('#nav [data-action="teams"]').click();
 assert.equal(await page.locator('#screen .match-heading [data-action="nuscore-demo"]').textContent(),'nuScore 2.0');
 assert.ok(await page.evaluate(()=>!screens.includes('restaurant')&&!screens.includes('court-hour-map')));
 await page.locator('#nav [data-action="courts"]').click();
 await page.locator('iframe.hall-frame').waitFor();
 assert.equal(await page.locator('[data-action="court-mode:widget"]').count(),0);
 const hallQr=page.locator('.hall-booking-qr');
 await hallQr.waitFor();
 assert.equal(await hallQr.getAttribute('data-booking-url'),'https://ntc93v8.ebusy.de/court-module/3076');
 assert.equal(await hallQr.locator('svg path').getAttribute('d'),await page.evaluate(()=>{const root=document.createElement('div');root.innerHTML=partnerQrSvg('https://ntc93v8.ebusy.de/court-module/3076','test');return root.querySelector('path').getAttribute('d');}));
 assert.equal(await hallQr.locator('a,button,input').count(),0);
 assert.equal(await page.locator('iframe.hall-frame').getAttribute('sandbox'),'allow-scripts allow-same-origin');
 assert.ok(await hallQr.locator('svg').evaluate(e=>e.getBoundingClientRect().width>=80));
 await page.clock.fastForward(59000);assert.equal(await page.evaluate(()=>view),'courts');
 await page.clock.fastForward(2000);assert.equal(await page.evaluate(()=>view),'info');
 assert.equal(await page.locator('iframe.hall-frame').count(),0);
 await page.locator('#nav [data-action="home"]').click();
 assert.match(await page.locator('.home-welcome').textContent(),/Tennishalle/);
 const homeActions=()=>page.locator('.home-tiles [data-action]').evaluateAll(nodes=>nodes.map(n=>n.dataset.action));
 // Both home screens use the same common tiles; the hall entry remains read-only.
 await page.evaluate(()=>{partnerBoardData={enabled:true,rows:[]};communityCodes=[{kind:'youth',png:'test'}];render();});
 const hallHomeActions=await homeActions();
 assert.deepEqual(hallHomeActions,['courts','calendar','teams','weather','news','partners','defect-book','lost-found']);
 assert.equal(await page.locator('.community-start').count(),1);
 assert.match(await page.locator('.home-tiles [data-action="courts"]').textContent(),/Hallenbelegung/);
 assert.doesNotMatch(await page.locator('.home-tiles [data-action="courts"]').textContent(),/buchen/);
 await page.locator('.home-tiles [data-action="weather"]').click();assert.ok(await page.evaluate(()=>view==='weather'));
 await page.goto('https://clubdisplay.ntc93.de/');
 assert.equal(await page.locator('#fullscreen').isHidden(),true);
 await page.locator('#nav [data-action="home"]').click();
 await page.evaluate(()=>{partnerBoardData={enabled:true,rows:[]};communityCodes=[{kind:'youth',png:'test'}];render();});
 assert.deepEqual(await homeActions(),hallHomeActions);
 assert.equal(await page.locator('.community-start').count(),1);
 assert.equal(await page.locator('.hall-court-grid').count(),0);
 assert.equal(await page.locator('#nav [data-action="court-hour-map"]').count(),1);
 console.log('Official widget and hall expansion; caretaker desktop pagination, mobile scrolling, completion and timeout; isolated hall profile OK');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
