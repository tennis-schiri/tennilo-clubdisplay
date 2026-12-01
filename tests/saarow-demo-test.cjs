'use strict';
const assert=require('node:assert/strict');
const {entries,COURTS,at,nextAt,greetings,sceneList,routeText,formatTime}=require('../public/bad-saarow/app.js');
assert.deepEqual(COURTS,[1,2,3,4,5,6]);
assert.equal(at(1,600).id,'m1');assert.equal(at(2,600).id,'m1');
assert.equal(at(3,600).id,'b2');assert.equal(at(4,600).id,'b1');
assert.equal(at(5,600).id,'m2');assert.equal(at(6,600).id,'m2');
assert.equal(nextAt(3,600).id,'b3');assert.equal(at(4,660).id,'b4');
assert.equal(at(4,720),null);assert.equal(at(1,900),null);
assert.deepEqual(entries.filter(e=>e.kind==='match'&&!e.pending).map(e=>e.courts),[[1,2],[5,6]]);
assert.ok(routeText([1,2]).includes('erste Halle'));assert.ok(routeText([5,6]).includes('Treppe'));assert.ok(routeText([],true).includes('nach Freiwerden'));
assert.ok(greetings(600).some(e=>e.kind==='match'));assert.ok(greetings(600).some(e=>e.kind==='booking'));
assert.equal(new Set(sceneList(600)).size,sceneList(600).length);
assert.ok(!entries.find(e=>e.pending).courts.length);assert.equal(formatTime(930),'15:30');
for(const n of COURTS)for(let t=0;t<1440;t++){assert.ok(entries.filter(e=>!e.pending&&e.courts.includes(n)&&e.start<=t&&t<e.end).length<=1);}
console.log('Bad Saarow: bookings, no overlapping assignments, greetings, route and pending fixtures OK');
const {demoMinute,scheduleRows,overviewRows,overviewFocus,overviewDuration,focusAt,OUTDOOR_COURTS}=require('../public/bad-saarow/app.js');
assert.equal(demoMinute(''),600);assert.equal(demoMinute('?zeit=15:00'),900);assert.equal(demoMinute('?zeit=99:00'),600);
assert.equal(sceneList(600).filter(s=>s.startsWith('bookings:')).length,2);
assert.equal(scheduleRows('booking',600).length,6);
assert.ok(sceneList(900).includes('greeting:m3'));
assert.deepEqual(OUTDOOR_COURTS,[1,2,3,4,5,6]);
assert.deepEqual(overviewRows(600).map(r=>r.courts),[[1,2],[3],[4],[5,6]]);
assert.deepEqual(overviewFocus(600).map(e=>e.id),['m1','b2','b1','m2']);
assert.equal(overviewDuration(600),12000);
assert.deepEqual([0,3000,6000,9000].map(t=>focusAt(600,t).courts),[[1,2],[3],[4],[5,6]]);
assert.ok(greetings(540).some(e=>e.id==='m1'));assert.ok(!greetings(539).some(e=>e.id==='m1'));
assert.ok(greetings(659).some(e=>e.id==='m1'));assert.ok(!greetings(660).some(e=>e.id==='m1'));
assert.ok(!greetings(569).some(e=>e.id==='b1'));assert.ok(greetings(570).some(e=>e.id==='b1'));
assert.ok(sceneList(600).includes('outdoor'));
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/bad-saarow/app.js','utf8');
const markup=fs.readFileSync('public/bad-saarow/index.html','utf8');
assert.doesNotMatch(markup,/<(?:button|select|nav|dialog|a)\b/i);
for(const query of ['','?zeit=15:00']){
  const nodes=Object.fromEntries(['view-title','mode-label','clock','screen','position','progress'].map(id=>[id,{textContent:'',innerHTML:'',style:{}}]));
  let clock=0,tick;
  const ctx=vm.createContext({document:{getElementById:id=>nodes[id]},location:{search:query},URLSearchParams,Date:{now:()=>clock},setInterval:fn=>{tick=fn;}});
  vm.runInContext(source,ctx);
  const list=sceneList(demoMinute(query));
  const rendered=[];
  if(!query){
    const expected=[[1,2],[3],[4],[5,6]];
    for(let n=0;n<4;n++){
      clock=n*3000;tick();const html=nodes.screen.innerHTML;
      assert.deepEqual([...html.matchAll(/class="map-court selected" data-hall="(\d+)"/g)].map(m=>Number(m[1])).sort((a,b)=>a-b),expected[n]);
      assert.equal((html.match(/class="court-row selected"/g)||[]).length,1);
      assert.equal((html.match(/data-booking-id="m1"/g)||[]).length,1);
      assert.equal((html.match(/data-booking-id="m2"/g)||[]).length,1);
    }
    clock=0; // restart this VM's clock for the normal scene-loop test
    vm.runInContext('started=0;render()',ctx);
  }
  for(let n=0;n<list.length;n++){
    rendered.push(nodes['screen'].innerHTML);
    assert.doesNotMatch(nodes['screen'].innerHTML,/<(?:button|select|a)\b|data-court=|data-entry=|tabindex=|role="button"|antippen|Wegweiser öffnen/i);
    assert.equal(nodes.position.textContent,(n+1)+' / '+list.length);
    clock+=12000;tick();
  }
  assert.equal(nodes.position.textContent,'1 / '+list.length);
  assert.equal(new Set(rendered).size,list.length,'every scene distinct');
  assert.ok(rendered.some(s=>s.includes('Center Court')&&s.includes('Außenplatz 6')));
  assert.ok(rendered.every(s=>!s.includes('data-court=')));
  assert.ok(rendered.some(s=>[1,2,3,4,5,6].every(n=>s.includes('data-outdoor="'+n+'"'))));
  if(!query)assert.ok(rendered.some(s=>s.includes('class="route-path"')));
  if(query.includes('15:00'))assert.ok(rendered.some(s=>s.includes('Platzzuordnung folgt')&&/willkommen/i.test(s)&&!s.includes('class="route-path"')));
}
console.log('Passive monitor: automatic 12s rotation, paginated schedules, no interactive controls, pending routes OK');
