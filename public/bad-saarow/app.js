'use strict';
// Venue demonstration only. Fixtures and bookings are fictional and never sent to any external system.
const COURTS=[1,2,3,4,5,6];
const surfaces={hard:{label:'Laykold · Hartplatz',courts:[1,2,3]},carpet:{label:'Teppich · hellgrün',courts:[4,5,6]}};
// Typical winter league allocations in Bad Saarow: courts 1/2 and 5/6.
// Courts 3 and 4 remain available for independent bookings in this scenario.
const entries=[
 {id:'m1',kind:'match',start:600,end:900,courts:[1,2],title:'TC Musterstadt – TC Beispielpark',home:'TC Musterstadt',away:'TC Beispielpark',detail:'Herren 40 · Verbandsliga',surface:'hard'},
 {id:'b1',kind:'booking',start:600,end:660,courts:[4],title:'Buchung A104',detail:'Einzel · 60 Minuten',surface:'carpet'},
 {id:'b2',kind:'booking',start:600,end:720,courts:[3],title:'Buchung B205',detail:'Doppel · 120 Minuten',surface:'hard'},
 {id:'b3',kind:'booking',start:720,end:780,courts:[3],title:'Training C306',detail:'Training · 60 Minuten',surface:'hard'},
 {id:'b4',kind:'booking',start:660,end:720,courts:[4],title:'Buchung D407',detail:'Einzel · 60 Minuten',surface:'carpet'},
 {id:'m2',kind:'match',start:600,end:1020,courts:[5,6],title:'TC Seeblick – TC Sonnenpark',home:'TC Seeblick',away:'TC Sonnenpark',detail:'Damen 30 · Verbandsliga',surface:'carpet'},
 {id:'m3',kind:'match',start:900,end:1200,courts:[],title:'TC Beispiel-West – TC Beispiel-Ost',home:'TC Beispiel-West',away:'TC Beispiel-Ost',detail:'Herren 50 · Verbandsliga · nach Freiwerden',surface:'hard',pending:true},
 {id:'b5',kind:'booking',start:1020,end:1080,courts:[5],title:'Buchung E508',detail:'Einzel · 60 Minuten',surface:'carpet'},
 {id:'b6',kind:'booking',start:1020,end:1140,courts:[6],title:'Buchung F609',detail:'Doppel · 120 Minuten',surface:'carpet'}
];
const validCourt=n=>COURTS.includes(Number(n));
const formatTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const surfaceOf=n=>Number(n)<=3?'hard':'carpet';
const at=(n,minute,rows=entries)=>rows.find(e=>e.courts.includes(n)&&!e.pending&&e.start<=minute&&minute<e.end)||null;
const nextAt=(n,minute,rows=entries)=>rows.filter(e=>e.courts.includes(n)&&!e.pending&&e.start>minute).sort((a,b)=>a.start-b.start)[0]||null;
const greetings=(minute,rows=entries)=>rows.filter(e=>e.start-30<=minute&&minute<e.start+30);
const SCHEDULE_PAGE_SIZE=4;
function scheduleRows(kind,minute,rows=entries){return rows.filter(e=>e.kind===kind&&e.end>minute).sort((a,b)=>a.start-b.start);}
function sceneList(minute,rows=entries){
 const list=['overview'];
 for(const e of greetings(minute,rows))list.push('greeting:'+e.id);
 for(const [kind,key] of [['match','matches'],['booking','bookings']]){
   const pages=Math.max(1,Math.ceil(scheduleRows(kind,minute,rows).length/SCHEDULE_PAGE_SIZE));
   for(let page=0;page<pages;page++)list.push(key+':'+page);
 }
 list.push('map');
 return [...new Set(list)];
}
function demoMinute(query){
 const value=new URLSearchParams(query).get('zeit')||'';
 const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
 return m?Number(m[1])*60+Number(m[2]):600;
}
function routeText(courts,pending=false,surface='hard'){
 const unique=[...new Set(courts.filter(validCourt).map(Number))].sort((a,b)=>a-b);
 if(!unique.length)return pending?'Platzzuordnung folgt nach Freiwerden. Bitte am Counter melden.':'Bitte am Counter nach der Platznummer fragen.';
 const label=unique.length===1?'Platz '+unique[0]:'Plätze '+unique.join(', ');
 if(unique.every(n=>n<=3))return 'Vom Eingang geradeaus in die erste Halle, dann rechts am Gang entlang zu '+label+'.';
 if(unique.every(n=>n>=4))return 'Vom Eingang durch die erste Halle, über die Treppe in den Teppichbereich und rechts am Gang entlang zu '+label+'.';
 return 'Bitte die markierten Plätze in beiden Hallen beachten.';
}
if(typeof module!=='undefined'&&module.exports){module.exports={entries,COURTS,at,nextAt,greetings,sceneList,routeText,formatTime,surfaceOf,demoMinute,scheduleRows};}
else {
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const minute=demoMinute(location.search);
let index=0,started=Date.now();
const duration=12000;
const current=()=>sceneList(minute)[index]||'overview';
const surfaceName=k=>surfaces[k]?.label||'';
function chips(courts,pending=false){return '<div class="chips">'+(courts.length?courts.map(n=>'<span class="chip '+(n>3?'carpet':'')+'">Platz '+n+'</span>').join(''):'<span class="chip pending">'+(pending?'Platzzuordnung folgt':'Noch nicht zugeordnet')+'</span>')+'</div>'}
function mapSvg(courts=[]){
 const set=new Set(courts.filter(validCourt).map(Number)),courtY={1:352,2:290,3:228,4:122,5:60,6:-2};
 const courtsMarkup=[6,5,4,3,2,1].map(n=>{
   const y=courtY[n]+31,active=set.has(n),booking=at(n,minute),carpet=n>3;
   return '<g class="map-court '+(active?'selected':'')+'"><rect class="court-bg" x="22" y="'+y+'" width="208" height="49" rx="4" fill="'+(carpet?'#8eb58e':'#2e5a95')+'" stroke="'+(carpet?'#c5dfbd':'#8caed4')+'"/><g fill="none" stroke="#ecf1f5" stroke-width=".8"><rect x="33" y="'+(y+7)+'" width="186" height="35"/><path d="M126 '+(y+2)+'v45 M80 '+(y+7)+'v35 M172 '+(y+7)+'v35 M33 '+(y+24.5)+'h186"/></g><circle cx="126" cy="'+(y+24.5)+'" r="14" fill="'+(active?'#f6cb69':carpet?'#345840':'#183653')+'"/><text x="126" y="'+(y+29)+'" text-anchor="middle" font-size="15" font-weight="850" fill="'+(active?'#14263a':'#fff')+'">'+n+'</text><circle cx="217" cy="'+(y+9)+'" r="4" fill="'+(booking?.kind==='match'?'#f4cb76':booking?'#b9d9f3':'#e0f6dc')+'" stroke="#153047" stroke-width="1"/></g>';
 }).join('');
 const furthest=[...set].sort((a,b)=>b-a)[0],y=furthest?courtY[furthest]+55.5:0;
 const route=furthest?'<path class="route-path" d="M150 495V470H263V'+y+'H239"/>'+[...set].map(n=>'<path class="route-path" d="M263 '+(courtY[n]+55.5)+'H239"/><path d="M242 '+(courtY[n]+50.5)+'L235 '+(courtY[n]+55.5)+'L242 '+(courtY[n]+60.5)+'Z" class="route-target"/>').join(''):'';
 return '<svg viewBox="0 0 320 510" xmlns="http://www.w3.org/2000/svg" aria-label="Hallenplan: Eingang unten, Hartplätze 1 bis 3 und Teppichplätze 4 bis 6 oben"><rect x="12" y="10" width="281" height="207" rx="7" fill="#344e3e" stroke="#7ea481"/><text x="22" y="23" fill="#d0ead0" font-size="10" font-weight="700">TEPPICH · PLÄTZE 4–6</text><rect x="243" y="30" width="39" height="184" rx="3" fill="#263e35" stroke="#708b74"/><rect x="12" y="226" width="281" height="207" rx="7" fill="#173955" stroke="#507eab"/><text x="22" y="239" fill="#b9d8f6" font-size="10" font-weight="700">LAYKOLD · PLÄTZE 1–3</text><rect x="243" y="246" width="39" height="184" rx="3" fill="#203d55" stroke="#507eab"/><rect x="243" y="214" width="39" height="33" fill="#455564" stroke="#a7b3bd"/><path d="M244 219H281M244 225H281M244 231H281M244 237H281M244 243H281" stroke="#a7b3bd" stroke-width=".8"/><text x="234" y="224" text-anchor="end" font-size="9" fill="#d3dfe9">Treppe</text><rect x="243" y="430" width="39" height="23" fill="#233d51" stroke="#537088"/><rect x="5" y="453" width="310" height="47" rx="6" fill="#213a50" stroke="#57768e"/><text x="15" y="474" fill="#ccdeed" font-size="10">← Umkleiden</text><text x="305" y="474" text-anchor="end" fill="#ccdeed" font-size="10">Restaurant →</text><path d="M203 479Q227 490 245 479" stroke="#a5c1d9" stroke-width="5" fill="none"/><text x="223" y="494" text-anchor="middle" fill="#ccdeed" font-size="9">Counter</text>'+courtsMarkup+route+'<circle cx="150" cy="495" r="5" fill="#f6cb69"/><text x="143" y="507" text-anchor="end" font-weight="700" fill="#f6cb69" font-size="10">Eingang · Sie sind hier</text></svg>';
}
function mapPanel(courts=[],entry=null){return '<aside class="map-panel"><h3>Lageplan · '+(courts.length?'Weg zu '+(courts.length===1?'Platz ':'Plätzen ')+esc(courts.join(', ')):'Hallenübersicht')+'</h3>'+mapSvg(courts)+'<div class="route-text">'+esc(courts.length||entry?routeText(courts,entry?.pending,entry?.surface):'Eingang unten · Laykold 1–3 · über die Treppe zu Teppich 4–6')+'</div><p>Hallenschema nach Skizze · nicht maßstabsgetreu</p></aside>'}
function courtRow(n){
 const e=at(n,minute),next=nextAt(n,minute),carpet=n>3;
 const status=e?e.kind==='match'?'Verbandsspiel':'Gebucht':'Nicht gebucht';
 const text=e?e.title:'Aktuell nicht gebucht';
 const detail=e?e.detail:next?'Nächste Buchung: '+formatTime(next.start)+' · '+next.title:'Keine weitere Beispielbuchung';
 return '<article class="court-row"><span class="court-id '+(carpet?'carpet':'')+'">'+n+'</span><span class="booking-copy"><strong>'+esc(text)+'</strong><small>'+esc(detail)+'</small></span><span class="time-state"><strong>'+esc(e?formatTime(e.start)+'–'+formatTime(e.end):next?'bis '+formatTime(next.start):'–')+'</strong><small class="state-'+(e?e.kind:'free')+'">'+status+'</small></span></article>';
}
function overview(){
 return '<div class="overview-layout"><div class="roster">'+Object.entries(surfaces).map(([k,s])=>'<section><div class="surface-head '+(k==='carpet'?'carpet':'')+'"><span>'+s.label+'</span><small>Plätze '+s.courts[0]+'–'+s.courts[2]+'</small></div>'+s.courts.map(courtRow).join('')+'</section>').join('')+'<div class="legend"><span><i style="background:#f4cb76"></i>Verbandsspiel</span><span><i style="background:#b9d9f3"></i>Buchung</span><span><i style="background:#a6dcb1"></i>Nicht gebucht</span></div></div>'+mapPanel()+'</div>';
}
function card(e){const active=e.start<=minute&&minute<e.end;return '<article class="booking-card"><div class="topline"><span class="kind">'+(e.kind==='match'?'Verbandsspiel':'Buchung')+'</span><strong>'+formatTime(e.start)+(e.pending?'*':'')+'–'+formatTime(e.end)+'</strong></div><h3>'+esc(e.title)+'</h3><p>'+esc(e.detail)+' · '+esc(surfaceName(e.surface))+'</p>'+chips(e.courts,e.pending)+'<p>'+(e.pending?'* Nach Freiwerden · keine feste Platzzuordnung':active?'Aktueller Zeitraum':e.end<=minute?'Beispielzeitraum beendet':'Bevorstehend')+'</p></article>'}
function schedule(kind,page=0){
 const all=scheduleRows(kind,minute),rows=all.slice(page*SCHEDULE_PAGE_SIZE,(page+1)*SCHEDULE_PAGE_SIZE);
 return '<div class="schedule-grid">'+(rows.map(card).join('')||'<p class="notice">Keine weiteren Beispieltermine.</p>')+'</div>'+(kind==='match'?'<p class="notice">* Nachfolgespiele können später beginnen. Ohne bestätigte Platzzuordnung wird kein konkreter Platz angezeigt.</p>':'<p class="notice">Buchungscodes sind fiktiv. Im Live-Betrieb erscheinen nur freigegebene Buchungsinformationen.</p>');
}
function greeting(e){return '<div class="greeting-layout"><article class="greeting"><div class="welcome">Herzlich willkommen in Bad Saarow!</div><span class="eyebrow">'+(e.kind==='match'?'TVBB · VERBANDSSPIEL':'IHRE TENNISBUCHUNG')+'</span>'+(e.kind==='match'?'<h3>'+esc(e.home)+'</h3><span class="vs">gegen</span><h3>'+esc(e.away)+'</h3>':'<h3>'+esc(e.title)+'</h3>')+'<p>'+esc(e.detail)+'</p><p><strong>'+formatTime(e.start)+(e.pending?'*':'')+' Uhr</strong> · '+esc(surfaceName(e.surface))+'</p>'+chips(e.courts,e.pending)+'<p class="route-text">'+esc(routeText(e.courts,e.pending,e.surface))+'</p>'+'</article>'+mapPanel(e.courts,e)+'</div>'}
function mapView(){return '<div class="map-only">'+mapPanel()+'<section class="court-picker"><h3 class="picker-title">Orientierung im Tenniscenter</h3><div class="direction-card hard"><strong>Plätze 1–3</strong><span>Laykold · erste Halle</span><p>Vom Eingang geradeaus, rechts am Hallengang entlang.</p></div><div class="direction-card carpet"><strong>Plätze 4–6</strong><span>Teppich · zweite Halle</span><p>Durch die erste Halle, über die Treppe in den Teppichbereich.</p></div><div class="direction-card"><strong>Empfang &amp; Umkleiden</strong><p>Umkleiden links vom Eingang, Restaurant rechts am Counter vorbei.</p></div></section></div>'}
function render(){
 const scene=current(),[kind,page]=scene.split(':');
 const e=kind==='greeting'?entries.find(x=>x.id===page):null;
 const titles={overview:'Wer spielt wo?',matches:'Verbandsspiele heute',bookings:'Buchungen heute',map:'Orientierung im Tenniscenter'};
 const pages=kind==='matches'||kind==='bookings'?Math.max(1,Math.ceil(scheduleRows(kind==='matches'?'match':'booking',minute).length/SCHEDULE_PAGE_SIZE)):1;
 $('view-title').textContent=e?'Willkommen im Tenniscenter':(titles[kind]||titles.overview)+(pages>1?' · '+(Number(page)+1)+' / '+pages:'');
 $('mode-label').textContent=kind==='matches'?'TVBB · VERBANDSHALLE':kind==='bookings'?'eBuSy · DEMO-BUCHUNGEN':e?'WILLKOMMEN · HALLENWEGWEISER':'EMPFANG · HALLENÜBERSICHT';
 $('clock').textContent=formatTime(minute);
 $('screen').innerHTML=e?greeting(e):kind==='matches'?schedule('match',Number(page)):kind==='bookings'?schedule('booking',Number(page)):kind==='map'?mapView():overview();
 rotationStatus();
}
function rotationStatus(){const list=sceneList(minute);$('position').textContent=(index+1)+' / '+list.length;$('progress').style.width=Math.min(100,(Date.now()-started)/duration*100)+'%';}
function advance(){index=(index+1)%sceneList(minute).length;started=Date.now();render();}
setInterval(()=>{if(Date.now()-started>=duration)advance();else rotationStatus();},250);
render();
}