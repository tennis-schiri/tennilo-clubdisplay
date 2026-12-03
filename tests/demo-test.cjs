'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/assets/app.js','utf8');
const a=source.indexOf('const demoStart='),b=source.indexOf('// Match welcome slides',a);assert(a>=0&&b>a);
const now=Date.parse('2026-11-25T14:29:00Z');class Clock extends Date{static now(){return now;}}
const ctx=vm.createContext({Date:Clock,Intl,tr:(de,en)=>de,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')});
vm.runInContext(source.slice(a,b),ctx);const run=s=>vm.runInContext(s,ctx);
assert.equal(run('demoLeague().matches[0].date'),'2026-11-25T14:30:00.000Z');
assert.equal(run('demoLeague().matches[0].courts.length'),3);
assert.equal(run('demoLeague().matches.filter(m=>m.isHome&&!m.score&&m.date===new Date(demoStart).toISOString()).length'),4);
assert.equal(run('demoLeague().matches.filter(m=>m.isHome&&!m.score&&m.date===new Date(demoStart).toISOString()).flatMap(m=>m.courts).map(String).sort().join(",")'),'1,2,3,4,5,6,7,H1,H2');
assert.equal(run('demoLeague().matches.find(m=>m.league==="H60 BL").courts.join(",")'),'H1,H2');
assert.equal(run('demoNews().posts.length'),3);
assert.ok(run('demoNews().posts.every(p=>p.complete&&p.article.includes("Beispielartikel")&&p.image.startsWith("data:image/svg+xml"))'));
assert.equal(run('demoSponsorCards().match(/<figure/g).length'),15);
assert.ok(!run('demoSponsorCards().includes("<a ")'));
ctx.hours=Array.from({length:3},(_,i)=>({start:new Date(Date.parse('2026-11-25T14:00:00Z')+i*3600000).toISOString(),end:new Date(Date.parse('2026-11-25T14:00:00Z')+(i+1)*3600000).toISOString()}));
assert.equal(run('demoOccupancy(hours).slots.length'),27);
assert.equal(run('demoOccupancy(hours).slots.find(s=>s.area==="outdoor"&&s.court===1).status'),'partial');
assert.ok(run('demoOccupancy(hours).slots.find(s=>s.area==="outdoor"&&s.court===1).bookings[0].displayLabel.includes("Heimspiel")'));
assert.equal(run('demoOccupancy(hours).slots.filter(s=>s.area==="indoor").length'),6);
assert.equal(run('demoOccupancy(hours).slots.filter(s=>s.start===hours[1].start&&s.bookings[0]?.category==="match").length'),9);
assert.match(run('demoOccupancy(hours).slots.find(s=>s.area==="indoor"&&s.court===1&&s.start===hours[1].start).bookings[0].displayLabel'),/Herren 60/);
assert.match(run('demoOccupancy(hours).slots.find(s=>s.area==="outdoor"&&s.court===4&&s.start===hours[1].start).bookings[0].displayLabel'),/Damen 40/);
assert.match(run('demoOccupancy(hours).slots.find(s=>s.area==="outdoor"&&s.court===7&&s.start===hours[1].start).bookings[0].displayLabel'),/Herren 50/);
ctx.demoEditionHost=true;
assert.equal(run('demoOccupancy(hours).slots.length'),42);
assert.equal(run('demoOccupancy(hours).slots.filter(s=>s.area==="indoor").length'),12);
assert.equal(run('demoLeague().matches.find(m=>m.league==="H50 VL").courts.join(",")'),'9,10');
assert.equal(run('demoOccupancy(hours).slots.find(s=>s.area==="outdoor"&&s.court===9&&s.start===hours[1].start).bookings[0].category'),'match');
ctx.demoEditionHost=false;
console.log('TENNILO demo tests OK');

// Kiosk visitors must never be able to open the administration portal from the display footer.
const displayHtml=fs.readFileSync('public/index.html','utf8');
assert.doesNotMatch(displayHtml, /id="admin-link"|class="admin-link"|href="[^"]*\/admin\/\?portal=club/);
assert.doesNotMatch(source, /admin-link|\/admin\/\?portal=club/);

// Exercise the real fixture/calendar rendering with dates spanning the new year.
const dateCtx=vm.createContext({Intl,Date:class extends Date{constructor(...args){super(...(args.length?args:['2026-11-25T12:00:00+01:00']));}},lang:'de',view:'info',matchFilter:'home',pilot:true,tr:(de,en)=>dateCtx.lang==='de'?de:en,t:()=>({upcoming:'Termine'}),esc:s=>String(s??''),shortClub:s=>s,teamAndLeague:()=>({team:'Herren',league:'VL'}),fixtureCourtNumbers:()=>[],leagueData:{status:'ok',matches:[{date:'2027-01-01T10:00:00+01:00',home:'NTC',away:'TC',isHome:true,score:null}]},eventData:{status:'ok',events:[{title:'Regel-Workshop',start:'2027-03-04T19:00:00+01:00',end:'2027-03-04T21:00:00+01:00'},{title:'Jahreswechsel',start:'2026-12-31T20:00:00+01:00',end:'2027-01-01T01:00:00+01:00'}]}});
for(const [start,end] of [['function fixtureAssignedCourts(m){','function matchGreetingView(key){'],['function matchView(){','async function refreshLeague()'],['function eventView(){','async function refreshEvents()']])vm.runInContext(source.slice(source.indexOf(start),source.indexOf(end)),dateCtx);
dateCtx.URL=URL;
vm.runInContext(source.slice(source.indexOf('function partnerQrMatrix('),source.indexOf('function demoPartnerRows(')),dateCtx);
const dates=code=>[...vm.runInContext(code,dateCtx).matchAll(/class="fixture-day">([^<]+)</g)].map(m=>m[1]);
assert.deepEqual(dates('matchView()'),['01.01.2027']);
assert.deepEqual(dates('eventView()'),['04.03.2027','31.12.2026','01.01.2027']);
assert.match(vm.runInContext('eventView()',dateCtx),/01\.01\.2027/);
dateCtx.lang='en';assert.deepEqual(dates('matchView()'),['01/01/2027']);assert.deepEqual(dates('eventView()'),['04/03/2027','31/12/2026','01/01/2027']);
dateCtx.view='teams';dateCtx.matchFilter='results';dateCtx.leagueData.matches[0].score='6:3';assert.deepEqual(dates('matchView()'),['01/01/2027']);
assert.match(vm.runInContext('matchView()',dateCtx),/data-action="nuscore-demo"/);
dateCtx.pilot=false;assert.doesNotMatch(vm.runInContext('matchView()',dateCtx),/data-action="nuscore-demo"/);
dateCtx.pilot=true;dateCtx.view='info';assert.doesNotMatch(vm.runInContext('matchView()',dateCtx),/data-action="nuscore-demo"/);
dateCtx.view='teams';
console.log('Fixture and event year labels in DE/EN, results, cross-year dates and NTC-only nuScore button OK');

const managedSource=fs.readFileSync('public/admin/player.js','utf8');
const managedCtx=vm.createContext({Date,Intl,s:{modules:['calendar'],feeds:{calendar:{status:'ok',rows:[{title:'Workshop',start:'2027-03-04T19:00:00+01:00',end:'2027-03-04T21:00:00+01:00'},{title:'Unvollständig',start:'2027-03-04T19:00:00+01:00'}]}}},start:Date.parse('2027-03-04T19:00:00+01:00')});
vm.runInContext(managedSource.slice(managedSource.indexOf('function activeEventGreetingRows('),managedSource.indexOf('function eventGreetingPeriod(')),managedCtx);
const managedRun=s=>vm.runInContext(s,managedCtx);
assert.equal(managedRun('activeEventGreetingRows(s,start-1800001).length'),0);
assert.equal(managedRun('activeEventGreetingRows(s,start-1800000).length'),1);
assert.equal(managedRun('activeEventGreetingRows(s,start+7199999).length'),1);
assert.equal(managedRun('activeEventGreetingRows(s,start+7200000).length'),0);
assert.equal(managedRun('activeEventGreetingRows({...s,modules:["welcome"]},start).length'),0);
console.log('Managed calendar module gating and welcome timing OK');

dateCtx.lang='de';dateCtx.view='info';dateCtx.eventData.events.push({title:'NEUENHAGEN OPEN',start:'2027-06-15T00:00:00+02:00',end:'2027-06-20T23:59:59+02:00',allDay:true});
const multiHtml=vm.runInContext('eventView()',dateCtx);
const rangeBlocks=[...multiHtml.matchAll(/<time class="fixture-date-block fixture-date-range"[^>]*>(.*?)<\/time>/g)].map(m=>m[1]);
assert.equal(rangeBlocks.length,2);
assert.match(rangeBlocks[0],/31\.12\.2026.*bis.*01\.01\.2027/);
assert.match(rangeBlocks[1],/15\.06\.2027.*bis.*20\.06\.2027/);
assert.doesNotMatch(rangeBlocks[1],/Ganztägig|All day/);
assert.match(multiHtml,/<strong>Ganztägig<\/strong>/);
assert.doesNotMatch(multiHtml,/class="fixture-details event-details"/);
console.log('Multi-day dates fully inside leading date tiles OK');

for(const block of rangeBlocks)assert.doesNotMatch(block,/Mehrtägig|Multi-day/);
dateCtx.lang='en';assert.doesNotMatch(vm.runInContext('eventView()',dateCtx),/Multi-day/);

const enCalendar=vm.runInContext('eventView()',dateCtx);
for(const block of enCalendar.matchAll(/<time class="fixture-date-block[^>]*>(.*?)<\/time>/g))assert.doesNotMatch(block[1],/All day/);
assert.match(enCalendar,/<strong>All day<\/strong>/);

assert.doesNotMatch(source,/Interaktiver Modus|Interactive mode/);
assert.ok(source.includes("$('mode').hidden=view!=='info'"));
assert.ok(source.includes("$('mode-dot').hidden=view!=='info'"));
assert.match(displayHtml,/id="mode-dot"/);

// Home venue suppression and away labels apply to both languages and results.
dateCtx.lang='de';dateCtx.view='teams';dateCtx.matchFilter='all';
const baseFixture={date:'2027-01-02T10:00:00+01:00',home:'NTC',away:'TC',isHome:true,score:null};
dateCtx.leagueData.matches=[{...baseFixture,venue:' NEUENHAGEN '},{...baseFixture,venue:'Halle Hoppegarten'},{...baseFixture,home:'TC Gast',away:'NTC',isHome:false,venue:'Berlin',courts:[1,2]}];
const fixtureHtml=vm.runInContext('matchView()',dateCtx);
const fixtureCards=[...fixtureHtml.matchAll(/<article class="fixture-card">(.*?)<\/article>/g)].map(m=>m[1]);
assert.equal(fixtureCards.length,3);
assert.doesNotMatch(fixtureCards[0],/fixture-venue|Heimspiel|fixture-side|NEUENHAGEN/);
assert.match(fixtureCards[1],/fixture-match-meta.*fixture-venue.*Halle Hoppegarten/);
assert.match(fixtureCards[2],/fixture-away-strip.*fixture-away-label">Auswärts<.*fixture-match-meta.*fixture-venue.*Berlin/);
assert.doesNotMatch(fixtureCards[2],/fixture-court-icon|fixture-side/);
dateCtx.lang='en';assert.match(vm.runInContext('matchView()',dateCtx),/fixture-away-label">Away</);
console.log('Match card layout: venues and away markers OK');

dateCtx.lang='de';assert.match(vm.runInContext('matchView()',dateCtx),/class="fixture-venue"><span>Halle<\/span>/);
assert.doesNotMatch(vm.runInContext('matchView()',dateCtx),/Platzanlage/);
dateCtx.lang='en';assert.match(vm.runInContext('matchView()',dateCtx),/class="fixture-venue"><span>Indoor venue<\/span>/);

dateCtx.lang='de';
dateCtx.statusDate='2027-01-02T10:00:00+01:00';
dateCtx.statusStart=Date.parse(dateCtx.statusDate);
const statusAt=delta=>vm.runInContext('fixtureStatus(statusDate,statusStart+'+delta+').value',dateCtx);
assert.equal(statusAt(-5*86400000),'In 5 Tagen');
assert.equal(statusAt(-86400000),'Morgen');
assert.equal(statusAt(-7200000),'Heute');
assert.equal(statusAt(-3600000),'In 60 Min.');
assert.equal(statusAt(-2100000),'In 35 Min.');
assert.equal(statusAt(-1),'In 1 Min.');
assert.equal(statusAt(0),'Läuft gerade');
assert.equal(statusAt(7200000),'Läuft gerade');
assert.equal(statusAt(6*3600000-1),'Läuft gerade');
assert.equal(statusAt(6*3600000),'Ergebnis offen');
assert.equal(statusAt(15*3600000),'Ergebnis offen');
assert.equal(vm.runInContext('fixtureStatus("2027-01-02T22:00:00+01:00",Date.parse("2027-01-03T02:00:00+01:00")).kind',dateCtx),'running');
assert.ok(vm.runInContext('fixtureInFilter({date:statusDate,isHome:true,score:null},"home",statusStart+6*3600000-1)',dateCtx));
assert.ok(vm.runInContext('!fixtureInFilter({date:statusDate,isHome:true,score:null},"home",statusStart+6*3600000)',dateCtx));
assert.ok(vm.runInContext('fixtureInFilter({date:statusDate,isHome:true,score:null},"results",statusStart+6*3600000)',dateCtx));
assert.ok(vm.runInContext('fixtureInFilter({date:statusDate,isHome:true,score:"4:2"},"results",statusStart+3600000)',dateCtx));
assert.ok(vm.runInContext('fixtureNewResult({score:"4:2",result_first_seen:statusDate},statusStart+48*3600000-1)',dateCtx));
assert.ok(vm.runInContext('!fixtureNewResult({score:"4:2",result_first_seen:statusDate},statusStart+48*3600000)',dateCtx));
assert.match(vm.runInContext('fixtureStatusMarkup({date:statusDate,score:"4:2"})',dateCtx),/Ergebnis.*4:2/);
assert.doesNotMatch(vm.runInContext('fixtureStatusMarkup({date:statusDate,score:null})',dateCtx),/Ergebnis<\/span>|– : –/);
dateCtx.lang='en';assert.equal(statusAt(0),'In progress');assert.equal(statusAt(-2100000),'In 35 min');
console.log('Fixture countdown, scheduled running status and result precedence OK');

const style=fs.readFileSync('public/assets/app.css','utf8');assert.match(style,/\.event-meta-cell>strong\{[^}]*font-weight:600/);assert.match(style,/\.occupancy-roster-indoor \.occupancy-unknown\{[^}]*background:#284b69/);

// Two-column weather overview uses equal-height cards; the single radar page is untouched.
assert.match(style,/\.weather-screen #screen\[data-weather-layout="all"\] \.wx-layout\{align-items:stretch\}/);
assert.match(source,/leftHeight-overhead/);

const demoCtx=vm.createContext({Date,tr:(de,en)=>de});
vm.runInContext(source.slice(source.indexOf('function demoPartnerRows(){'),source.indexOf('function partnerBoardView(active){')),demoCtx);
assert.equal(vm.runInContext('demoPartnerRows().length',demoCtx),5);
assert.ok(vm.runInContext('demoPartnerRows().every(r=>r.own_gender_label&&r.wanted_gender_label&&r.own_age_label)',demoCtx));
assert.match(source,/demoQrBase\+'\?community='/);
assert.match(source,/demoQrBase\+'\?ref='/);
assert.match(source,/demoQrBase\+'\?pdf='/);
assert.match(source,/function demoRestaurantView\(/);
console.log('Demo parity: fictional partner requests, QR destinations, newsletter PDF and restaurant');

const iconCtx=vm.createContext({});
vm.runInContext(source.slice(source.indexOf('function sectionIcon(key){'),source.indexOf('function renderNav(){')),iconCtx);
for(const key of ['home','courts','court-hour-map','calendar','teams','weather','news','partners','info']){
  const svg=vm.runInContext('sectionIcon('+JSON.stringify(key)+')',iconCtx);
  assert.match(svg,/^<svg class="section-icon"/);
  assert.match(svg,/aria-hidden="true"/);
  assert.match(svg,/<\/svg>$/);
}
assert.equal(vm.runInContext('sectionIcon("unknown")',iconCtx),'');
assert.match(vm.runInContext('whatsappLogo()',iconCtx),/class="whatsapp-logo"/);
assert.ok(source.includes('sectionIcon(key)')&&source.includes('sectionIcon(k)'));
console.log('Shared START and navigation icon markup OK');

const expandClasses=new Set(),expandAttrs={},expandLabel={textContent:''},expandButton={setAttribute(k,v){expandAttrs[k]=v},querySelector(){return expandLabel}};
let expandTime=100000;
const idleClasses=new Set(),idleButton={hidden:true,textContent:'',classList:{toggle(k,v){v?idleClasses.add(k):idleClasses.delete(k)}}};
const expandCtx=vm.createContext({pilot:true,hallProfile:false,view:'courts',lang:'de',idle:60000,last:expandTime,Date:class extends Date{static now(){return expandTime;}},infoInput(){expandCtx.last=expandTime;},tr:(de,en)=>de,esc:s=>String(s),button:()=>'<button>Zurück</button>',$:id=>id==='booking-expand'?expandButton:id==='booking-idle'?idleButton:null,document:{body:{classList:{toggle(k,v){v?expandClasses.add(k):expandClasses.delete(k)}}}}});
vm.runInContext(source.slice(source.indexOf("let courtMode="),source.indexOf("function courtList()")),expandCtx);
const expandRun=s=>vm.runInContext(s,expandCtx);
assert.match(expandRun("ebusyView()"),/data-action="booking-expand".*Volle Höhe/);
assert.match(expandRun("ebusyView()"),/src="booking-widget.php\?lang=de"/);
assert.match(expandRun("ebusyView()"),/Außenplätze buchen/);
assert.doesNotMatch(expandRun("ebusyView()"),/court-mode:outdoor|terminal\.php|Außenplätze · PIN|Außenplätze · Online/);
expandRun("toggleBookingExpansion()");
assert.ok(expandClasses.has('booking-expanded'));assert.equal(expandAttrs['aria-pressed'],'true');assert.equal(expandLabel.textContent,'Normale Ansicht');
assert.equal(idleButton.hidden,false);assert.equal(idleButton.textContent,'Info in 60 s · Verlängern');
expandTime+=45000;expandRun('updateBookingIdle()');assert.equal(idleButton.textContent,'Info in 15 s · Verlängern');assert.ok(idleClasses.has('booking-idle-warning'));
expandCtx.infoInput();expandRun('updateBookingIdle()');assert.equal(idleButton.textContent,'Info in 60 s · Verlängern');assert.ok(!idleClasses.has('booking-idle-warning'));
expandRun("toggleBookingExpansion()");
assert.ok(!expandClasses.has('booking-expanded'));assert.equal(expandAttrs['aria-pressed'],'false');assert.equal(idleButton.hidden,true);
expandRun("toggleBookingExpansion();view='home';syncBookingExpansion()");
assert.ok(!expandClasses.has('booking-expanded'));assert.equal(expandRun('bookingExpanded'),false);
expandRun("view='courts';courtMode='indoor';toggleBookingExpansion()");
assert.ok(expandClasses.has('booking-expanded'));assert.match(expandRun('ebusyView()'),/data-action="booking-expand"/);
assert.equal(expandAttrs['aria-pressed'],'true');assert.equal(expandLabel.textContent,'Normale Ansicht');
expandRun("toggleBookingExpansion()");assert.ok(!expandClasses.has('booking-expanded'));
expandRun("courtMode='widget'");
assert.match(expandRun('ebusyView()'),/src="booking-widget.php\?lang=de"/);
assert.match(expandRun('ebusyView()'),/data-action="booking-expand"/);
expandRun('toggleBookingExpansion()');assert.ok(expandClasses.has('booking-expanded'));
expandRun("courtMode='indoor';bookingExpanded=false;syncBookingExpansion()");assert.ok(!expandClasses.has('booking-expanded'));
assert.match(expandRun('ebusyView()'),/sandbox="allow-scripts allow-same-origin" scrolling="yes" referrerpolicy="strict-origin-when-cross-origin"/);
assert.doesNotMatch(expandRun('ebusyView()'),/hall-input-shield|\binert\b|credentialless|allow-forms|allow-popups|allow-top-navigation/);
expandCtx.HTMLIFrameElement=function(){};
assert.match(expandRun('ebusyView()'),/sandbox="allow-scripts allow-same-origin"/);
console.log('Outdoor widget and hall: expansion, scrolling and no obsolete PIN tab OK');

 
// Weekend rotation uses exactly the same fixture and event cards as their own views.
dateCtx.lang='de';dateCtx.view='info';
dateCtx.weekendMatch={date:'2027-01-02T10:00:00+01:00',home:'NTC',away:'TC',isHome:true,score:null,courts:[1,2]};
dateCtx.weekendEvent={title:'Vereinstermin',start:'2027-01-02T12:00:00+01:00',end:'2027-01-03T14:00:00+01:00',venue:'Clubhaus'};
dateCtx.smartWeekend=()=>({saturday:20820,sunday:20821,rows:[{kind:'match',match:dateCtx.weekendMatch},{kind:'event',event:dateCtx.weekendEvent}]});
vm.runInContext(source.slice(source.indexOf('function smartWeekendView('),source.indexOf('function smartCountdownView(')),dateCtx);
const weekendHtml=vm.runInContext('smartWeekendView("weekend:0")',dateCtx);
assert.ok(weekendHtml.includes(vm.runInContext('fixtureMatchCard(weekendMatch)',dateCtx)));
assert.ok(weekendHtml.includes(vm.runInContext('fixtureEventCard(weekendEvent,true)',dateCtx)));
assert.match(weekendHtml,/fixture-date-range/);
assert.match(weekendHtml,/Clubhaus/);
assert.match(weekendHtml,/<\/time><div class="fixture-venue-tile" data-venue-kind="clubhouse"/);
for(const [venue,kind] of [['Clubhaus NTC 93','clubhouse'],['Tennisanlage','court'],['Außenplätze','court'],['Tennishalle','hall'],['Due Fratelli','gastro'],['Berlin','other'],['','unknown'],['Indoor hall','hall'],['Tennis courts','court'],['Clubhouse','clubhouse']]){
  dateCtx.testVenue=venue;
  assert.equal(vm.runInContext('eventVenueKind(testVenue)',dateCtx),kind);
  assert.match(vm.runInContext('eventVenueTile(testVenue)',dateCtx),new RegExp('data-venue-kind="'+kind+'"'));
}
dateCtx.pilot=false;
assert.match(vm.runInContext('fixtureEventCard(weekendEvent,true)',dateCtx),/data-venue-kind="clubhouse"/);
dateCtx.pilot=true;
assert.doesNotMatch(weekendHtml,/smart-weekend-row/);
dateCtx.lang='en';assert.match(vm.runInContext('smartWeekendView("weekend:0")',dateCtx),/This weekend/);
dateCtx.lang='de';
assert.equal(vm.runInContext('eventShortVenue("NTC 93, Hildesheimer Straße 11–13, Neuenhagen")',dateCtx),'NTC 93');
dateCtx.weekendEvent.url='https://neu.ntc93.de/termine/detail/?slug=neuenhagen-open';
assert.match(vm.runInContext('fixtureEventCard(weekendEvent,true)',dateCtx),/data-event-url="https:\/\/neu\.ntc93\.de\/termine\/detail\/\?slug=neuenhagen-open"/);
assert.equal(vm.runInContext('partnerQrMatrix("a".repeat(90)).length',dateCtx),37);
assert.equal(vm.runInContext('partnerQrMatrix("a".repeat(120)).length',dateCtx),41);
assert.match(vm.runInContext('fixtureEventCard({...weekendEvent,url:null},false)',dateCtx),/data-event-url="https:\/\/neu\.ntc93\.de\/termine\/"/);
console.log('Weekend shares match and calendar card rendering in DE/EN');

// Language control displays the target language with an actual inline SVG flag.
vm.runInContext(source.slice(source.indexOf('function languageButtonContent('),source.indexOf('function syncLanguageButton(')),dateCtx);
const enButton=vm.runInContext('languageButtonContent("de")',dateCtx);
const deButton=vm.runInContext('languageButtonContent("en")',dateCtx);
assert.match(enButton,/#012169/);assert.match(enButton,/<span>EN<\/span>/);
assert.match(deButton,/#FFCE00/);assert.match(deButton,/<span>DE<\/span>/);
assert.match(fs.readFileSync('public/assets/app.css','utf8'),/html\[data-club="ntc"\]:not\(\[data-screen-profile="halle"\]\) body>header #fullscreen\{display:none!important\}/);
console.log('Language flags and clubhouse-only fullscreen suppression OK');

// Orientation benches belong exclusively to the defect drawing, not the site map.
const sketchCtx=vm.createContext({tr:(de,en)=>de,esc:s=>String(s)});
vm.runInContext(source.slice(source.indexOf('function defectStrokeMarkup('),source.indexOf('function defectDemoGet(')),sketchCtx);
for(const interactive of [true,false]){const svg=vm.runInContext('defectCourtSvg([[[100,200],[120,210]]],'+interactive+')',sketchCtx);assert.match(svg,/class="defect-benches"/);assert.match(svg,/translate\(378 510\)/);assert.match(svg,/translate\(530 510\)/);assert.ok(svg.indexOf('defect-benches')<svg.indexOf('defect-strokes'));assert.match(svg,/M100 200L120 210/);}
assert.equal((source.match(/class="defect-benches"/g)||[]).length,1);
console.log('Defect court: two orientation benches and unchanged drawing coordinates');

dateCtx.lang='de';dateCtx.view='teams';dateCtx.matchFilter='results';
dateCtx.leagueData.matches=[{...baseFixture,date:'2026-12-31T10:00:00+01:00',score:null,status:'interrupted',interim_score:'2:1',rescheduled_at:'2027-01-03T10:00:00+01:00',report:{id:'123'}}];
const interimHtml=vm.runInContext('matchView()',dateCtx);
assert.match(interimHtml,/Zwischenstand/);assert.match(interimHtml,/2:1/);assert.match(interimHtml,/Unterbrochen/);assert.match(interimHtml,/Nachholtermin/);assert.match(interimHtml,/03\.01\.2027/);assert.match(interimHtml,/match-report:123/);
assert.equal(vm.runInContext("fixtureInFilter(leagueData.matches[0],'home',Date.parse('2027-01-02T10:00:00+01:00'))",dateCtx),true);
assert.equal(vm.runInContext("fixtureInFilter({...leagueData.matches[0],rescheduled_at:null},'home',Date.parse('2027-01-02T10:00:00+01:00'))",dateCtx),false);
console.log('Interim fixture score, continuation and report navigation OK');

dateCtx.leagueData.matches=[{...baseFixture,date:'2026-11-28T16:00:00+01:00',score:null,status:'in_progress',interim_score:'3:2',report:{id:'13005819'}}];
dateCtx.view='teams';dateCtx.matchFilter='results';
const officialInterim=vm.runInContext('matchView()',dateCtx);
assert.match(officialInterim,/class="fixture-interim-heading">Zwischenstand/);
assert.match(officialInterim,/3:2/);
assert.match(officialInterim,/Noch nicht beendet/);
assert.match(officialInterim,/match-report:13005819/);
dateCtx.view='info';
const passiveInterim=vm.runInContext('matchView("results")',dateCtx);
assert.match(passiveInterim,/class="fixture-interim-heading">Zwischenstand/);
assert.match(passiveInterim,/3:2/);
assert.doesNotMatch(passiveInterim,/match-report:13005819/);
console.log('Official Zwischenstand label in interactive and rotating results OK');

 // Outcome colour must follow the club, not the home side.
 for(const mode of ['teams','info']){
   dateCtx.view=mode;
   for(const [isHome,score,expected] of [[true,'6:3','win'],[false,'3:6','win'],[true,'3:6','loss'],[false,'6:3','loss'],[true,'3:3',null],[false,'3:3',null]]){
     dateCtx.outcomeFixture={...baseFixture,isHome,score,report:{id:'123'}};
     const markup=vm.runInContext('fixtureStatusMarkup(outcomeFixture)',dateCtx);
     if(expected){assert.match(markup,new RegExp('fixture-result-'+expected));assert.doesNotMatch(markup,new RegExp('fixture-result-'+(expected==='win'?'loss':'win')));}
     else assert.doesNotMatch(markup,/fixture-result-(win|loss)/);
   }
   dateCtx.outcomeFixture={...baseFixture,isHome:true,score:null,status:'in_progress',interim_score:'3:2',report:{id:'123'}};
   const partialMarkup=vm.runInContext('fixtureStatusMarkup(outcomeFixture)',dateCtx);
   assert.match(partialMarkup,/fixture-interim/);assert.doesNotMatch(partialMarkup,/fixture-result-(win|loss)/);
   dateCtx.outcomeFixture={...baseFixture,isHome:true,score:null};
   assert.doesNotMatch(vm.runInContext('fixtureStatusMarkup(outcomeFixture)',dateCtx),/fixture-result-(win|loss)/);
 }
 console.log('Final result colours: home and away, win/loss/draw, interim, upcoming, interactive and info');


// Standings priority: report identity, team number, time window and live status.
const standingCtx=vm.createContext({Date,Intl,shortClub:s=>s,smartDate:v=>new Date(v).toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'})});
vm.runInContext(source.slice(source.indexOf('function standingTeamKey('),source.indexOf('function syncStandingPriority(')),standingCtx);
standingCtx.teams=[{id:'away',name:'Damen 40',season:'Winter'},{id:'second',name:'Herren 50 II',season:'Winter'},{id:'first',name:'Herren 50',season:'Winter'},{id:'report',name:'Damen 30',season:'Winter',homeFixtures:[{reportId:'123'}]}];
standingCtx.now=Date.parse('2026-11-29T11:00:00+01:00');
standingCtx.leagueData={status:'ok',matches:[{isHome:true,home:'NTC I',away:'TC A',league:'H50 VL',date:'2026-11-29T10:00:00+01:00',score:null},{isHome:true,home:'NTC II',away:'TC B',league:'H50 VL',date:'2026-11-29T14:00:00+01:00',score:null},{isHome:false,home:'TC C',away:'NTC',league:'D40 VL',date:'2026-11-29T10:00:00+01:00',score:null},{isHome:true,home:'NTC',away:'TC D',league:'D30 VL',date:'2026-11-29T09:00:00+01:00',report:{id:'123'},score:null}]};
assert.equal(vm.runInContext("standingOrderedTeams({teams},'Winter',now).map(t=>t.id).join(',')",standingCtx),'report,first,away,second');
standingCtx.leagueData.matches[0].score='4:2';standingCtx.leagueData.matches[3].status='interrupted';
assert.equal(vm.runInContext("standingOrderedTeams({teams},'Winter',now).filter(t=>t.activeHome).length",standingCtx),0);
standingCtx.leagueData.matches[0].score=null;standingCtx.leagueData.status='stale';
assert.equal(vm.runInContext("standingOrderedTeams({teams},'Winter',now).filter(t=>t.activeHome).length",standingCtx),0);
console.log('Active home team standings: priority, report ID, team number, finished/interrupted, away and stale exclusions OK');
