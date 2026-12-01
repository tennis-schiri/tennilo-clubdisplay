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