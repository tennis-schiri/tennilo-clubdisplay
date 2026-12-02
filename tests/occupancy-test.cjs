'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/assets/app.js','utf8');
const begin=source.indexOf('const occupancyCourts='),end=source.indexOf('function infoControls(){',begin);
assert(begin>=0&&end>begin);
const now=Date.parse('2026-11-25T13:37:22.123Z');
class Clock extends Date{static now(){return now;}}
const ctx=vm.createContext({Date:Clock,Intl,pilot:true,demoEditionHost:false,lang:'de',tr:(de,en)=>de,button:(label)=>label,esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')});
vm.runInContext(source.slice(source.indexOf('function smartDate('),source.indexOf('function smartHoliday(')),ctx);
vm.runInContext(source.slice(source.indexOf('function smartScreenKey('),source.indexOf('function smartRotation(')),ctx);
vm.runInContext(source.slice(source.indexOf('function demoCourtNumber('),source.indexOf('function matchGreetingView(key){')),ctx);
vm.runInContext(source.slice(begin,end),ctx);
const check=s=>vm.runInContext(s,ctx);
assert.equal(check('occupancyHours()[0].start'),'2026-11-25T13:00:00.000Z');
assert.equal(check('occupancyTime(occupancyHours()[2].end)'),'17:00');
assert.equal(check('occupancyCourts.outdoor.length+occupancyCourts.indoor.length'),9);
assert.equal(check("occupancySlot('outdoor',1,occupancyHours()[0])"),'unknown');
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'outdoor',court:1,...occupancyHours()[0],status:'free'}]}");
assert.equal(check("occupancySlot('outdoor',1,occupancyHours()[0])"),'free');
assert.equal(check("occupancySlot('indoor',1,occupancyHours()[0])"),'unknown');
check('occupancyData.fetchedAt-=181');
assert.equal(check("occupancySlot('outdoor',1,occupancyHours()[0])"),'unknown');
assert.equal(check("occupancyView().match(/class=\"occupancy-cell occupancy-unknown\"/g).length"),27);
assert.equal(check("occupancyHours(Date.parse('2026-10-25T00:37:00Z'))[1].start"),'2026-10-25T01:00:00.000Z');
assert.equal(check("occupancyView().match(/class=\"occupancy-court-art\"/g).length"),9);
assert.equal(check("occupancyView().match(/occupancy-hour-head occupancy-hour-current/g).length"),1);
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'outdoor',court:1,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Testspieler A / B'}]}]}");
assert.ok(check("occupancyView().includes('<span class=\"occupancy-booking-name\">Testspieler A / B</span>')"));
check("occupancyData.slots[0].bookings[0].displayLabel='<script>'");
assert.ok(check("occupancyView().includes('&lt;script&gt;')"));
assert.ok(!check("occupancyView().includes('<script>')"));
check('occupancyData.fetchedAt-=181');
assert.ok(!check("occupancyView().includes('&lt;script&gt;')"));
console.log('Court occupancy tests OK');

const winterHtml=check('occupancyView()');assert.ok(winterHtml.indexOf('occupancy-roster-indoor')<winterHtml.indexOf('occupancy-roster-outdoor'));
console.log('Winter court area ordering OK');

check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'outdoor',court:1,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Herren 30 II',category:'match'}]}]}");
assert.ok(check("occupancyView().includes('occupancy-occupied booking-kind-match')"));
assert.equal(check("occupancyCategory('unexpected')"),'regular');
console.log('Booking category colors OK');

check("occupancyData.slots[0].bookings[0].bookingType='Punktspiel'");
assert.ok(check("occupancyView().includes('<span class=\"occupancy-booking-type\">Punktspiel</span>')"));
assert.ok(check("occupancyView().includes('<span class=\"occupancy-booking-name\">Herren 30 II</span>')"));
check("occupancyData.slots[0].bookings[0].displayLabel='Punktspiel'");
assert.ok(!check("occupancyView().includes('<span class=\"occupancy-booking-name\">Punktspiel</span>')"));
console.log('Visible booking type and duplicate suppression OK');

// Current-hour site overview uses the same access-controlled records and never infers free courts.
vm.runInContext(source.slice(source.indexOf('function fixtureCourtLabel('),source.indexOf('function matchGreetingView(key){')),ctx);
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'outdoor',court:1,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Test A / B',category:'regular'}]},{area:'outdoor',court:2,...occupancyHours()[0],status:'partial',bookings:[{displayLabel:'Training',category:'training'}]},{area:'indoor',court:1,...occupancyHours()[0],status:'blocked'},{area:'indoor',court:2,...occupancyHours()[0],status:'free'}]}");
const map=check('courtHourMapView()');assert.match(map,/site-booking-occupied" data-court="1"/);assert.match(map,/site-booking-partial" data-court="2"/);assert.match(map,/site-booking-blocked" data-court="H1"/);assert.match(map,/site-booking-free" data-court="H2"/);assert.match(map,/site-booking-unknown" data-court="3"/);assert.ok(map.includes('Test A / B'));assert.equal((map.match(/class="hour-court-row"/g)||[]).length,9);assert.ok(!map.includes('data-arrow-to='));
check('occupancyData.fetchedAt-=181');const stale=check('courtHourMapView()');assert.ok(!stale.includes('Test A / B'));assert.equal((stale.match(/site-booking-unknown" data-court=/g)||[]).length,9);
console.log('Current-hour site overview: all courts, statuses, privacy and stale data OK');

// Exact booking-level 15-minute preview, including bookings crossing the hour boundary.
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'indoor',court:1,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Laufend',category:'regular',start:new Date(Date.now()-60000).toISOString(),end:new Date(Date.now()+900000).toISOString()},{displayLabel:'Gleich',category:'regular',start:new Date(Date.now()+900000).toISOString(),end:new Date(Date.now()+3600000).toISOString()}]},{area:'indoor',court:2,...occupancyHours()[0],status:'partial',bookings:[{displayLabel:'Noch nicht',category:'regular',start:new Date(Date.now()+900001).toISOString(),end:new Date(Date.now()+3600000).toISOString()}]}]}");
assert.ok(check('courtHourMapView()').includes('Laufend'));assert.ok(check('courtHourMapView()').includes('Gleich'));assert.ok(!check('courtHourMapView()').includes('Noch nicht'));assert.equal(check('courtHourSnapshot(Date.now()).records.H1.bookings[1].upcoming'),true);assert.equal(check('courtHourSnapshot(Date.now()).records.H2.status'),'free');assert.equal(check('courtHourSnapshot(Date.now()+1).records.H2.status'),'upcoming');
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'indoor',court:1,...occupancyHours()[0],status:'free',bookings:[]},{area:'indoor',court:1,...occupancyHours()[1],status:'occupied',bookings:[{displayLabel:'Nächste Stunde',category:'regular',start:occupancyHours()[1].start,end:occupancyHours()[1].end}]}]}");assert.equal(check('courtHourSnapshot(Date.parse(occupancyHours()[1].start)-900001).records.H1.status'),'free');assert.equal(check('courtHourSnapshot(Date.parse(occupancyHours()[1].start)-900000).records.H1.status'),'upcoming');
console.log('Booking preview at exact 15-minute boundary, hall and next-hour data OK');
check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'indoor',court:1,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Laufend',category:'regular',start:new Date(Date.now()-60000).toISOString(),end:new Date(Date.now()+900000).toISOString()},{displayLabel:'Gleich',category:'regular',start:new Date(Date.now()+900000).toISOString(),end:new Date(Date.now()+3600000).toISOString()}]}]}");
const split=check('courtHourMapView()');
assert.match(split,/hour-booking-current[^]*?Laufend[^]*?Aktuell[^]*?hour-booking-next[^]*?Gleich[^]*?Danach/);
assert.equal((split.match(/data-action="hour-route:H1:/g)||[]).length,1);
assert.match(split,/<\/div><\/div><\/div><button type="button" class="hour-court-route" data-action="hour-route:H1:/);
assert.doesNotMatch(split,/<button[^>]*occupancy-booking-entry/);
console.log('Separate current and upcoming bookings, single external route button OK');

check("occupancyData={status:'ok',fetchedAt:Date.now()/1000,slots:[{area:'outdoor',court:3,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Test Spieler',category:'regular'}]},{area:'indoor',court:2,...occupancyHours()[0],status:'occupied',bookings:[{displayLabel:'Halle Test',category:'training'}]}]}");
const routeInitial=check('courtHourMapView()');assert.match(routeInitial,/<div class="hour-map-roster"><span class="hour-map-time">[^<]+<\/span><section class="hour-court-group">/);assert.doesNotMatch(routeInitial,/<\/h1><span class="hour-map-time">/);assert.ok(routeInitial.indexOf('class="hour-map-roster"')<routeInitial.indexOf('class="hour-map-art"'));assert.ok(!routeInitial.includes('data-arrow-to='));
check("hourMapSelection=hourBookingKey('3',courtHourSnapshot().records['3'].bookings[0])");
const routeOutdoor=check('courtHourMapView()');assert.match(routeOutdoor,/data-arrow-to="3"/);assert.match(routeOutdoor,/site-court-selected" data-court="3"/);assert.equal((routeOutdoor.match(/data-arrow-to=/g)||[]).length,1);assert.match(routeOutdoor,/aria-pressed="true"/);
check("hourMapSelection=hourBookingKey('H2',courtHourSnapshot().records.H2.bookings[0])");
const routeIndoor=check('courtHourMapView()');assert.match(routeIndoor,/data-arrow-to="hall"/);assert.match(routeIndoor,/data-arrow-to="H2"/);assert.match(routeIndoor,/site-court-selected" data-court="H2"/);assert.doesNotMatch(routeIndoor,/data-arrow-to="3"/);
check('occupancyData.fetchedAt-=181');assert.ok(!check('courtHourMapView()').includes('data-arrow-to='));assert.equal(check('hourMapSelection'),'');
console.log('Booking wayfinding: selected outdoor/indoor court, route, right-hand map and stale reset OK');
