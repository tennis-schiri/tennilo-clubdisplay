'use strict';
// TENNILO ClubDisplay | Copyright © 2026 TENNILO | Alle Rechte vorbehalten.
function cdFetchTimeout(ms){
  if(typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
  const controller=new AbortController();
  setTimeout(()=>controller.abort(),ms);
  return controller.signal;
}
const $ = id => document.getElementById(id);

// Kiosk navigation: external destinations are QR-only; never leave the display.
function cdBlockExternalLink(event){
  const anchor=event.target.closest?.('a[href],area[href]');
  if(!anchor)return;
  try{
    const url=new URL(anchor.getAttribute('href'),location.href);
    if(url.origin===location.origin && /^https?:$/.test(url.protocol) && (!anchor.target||anchor.target==='_self') && url.pathname===location.pathname && url.search===location.search && url.hash)return;
  }catch{}
  event.preventDefault();event.stopImmediatePropagation();
}
document.addEventListener('click',cdBlockExternalLink,true);
document.addEventListener('auxclick',cdBlockExternalLink,true);
document.addEventListener('contextmenu',event=>{if(event.target.closest?.('a[href],area[href]'))event.preventDefault();},true);

const ntcHost=location.hostname==='clubdisplay.ntc93.de';
// The demonstration is a separate document, never a switch of the live application's permissions.
const ntcShowcase=ntcHost&&window.parent!==window&&new URLSearchParams(location.search).get('ntc-showcase')==='1';
const pilot=ntcHost&&!ntcShowcase;
// Separate installation profile; no change to device permissions or shared backend.
const hallProfile=(pilot||ntcShowcase)&&new URLSearchParams(location.search).get('screen')==='halle';
if(hallProfile){document.documentElement.dataset.screenProfile='halle';document.title='NTC 93 · ClubDisplay Tennishalle';}
const showcaseMode=()=>ntcShowcase;
const personalDemo=!pilot&&location.hostname==='clubdisplay.tennilo.de'&&new URLSearchParams(location.search).get('customize')==='1';
let personalBrand=null;
// Public preview only: changing edition never changes the NTC pilot or managed licenses.
const demoEditionHost=!pilot&&location.hostname==='clubdisplay.tennilo.de';
let demoBasic=demoEditionHost&&new URLSearchParams(location.search).get('edition')==='basic';
const basicScreens=['calendar','teams','results','news','restaurant','partner'];
function initDemoEdition(){
  if(!demoEditionHost)return;
  const control=document.createElement('select');
  control.id='demo-edition';control.setAttribute('aria-label','Demo-Paket / Demo edition');
  control.innerHTML='<option value="basic">BASIC</option><option value="plus">PLUS</option>';
  control.value=demoBasic?'basic':'plus';
  control.title='Demo-Paket auswählen / Choose demo edition';
  document.querySelector('header .tools').prepend(control);
  const css=document.createElement('style');
  css.textContent=`
    #demo-edition{font:inherit;font-weight:750;color:inherit;background:#14364a;border:1px solid #65cbd2;border-radius:8px;padding:.3rem .45rem;min-height:36px;max-width:100%;cursor:pointer}
    #demo-edition option{color:#f2f6f8;background:#14364a}
    html[data-demo-edition="basic"] body.fixed-screen{grid-template-rows:auto minmax(0,1fr) auto}
    html[data-demo-edition="basic"] #weather-head{pointer-events:none;opacity:1;cursor:default}
    html[data-demo-edition="basic"] #weather-head .wx-head-range,html[data-demo-edition="basic"] #weather-head .wx-head-extra,html[data-demo-edition="basic"] #weather-head .wx-head-sun{display:none!important}
    html[data-demo-edition="basic"] .header-weather-effect,html[data-demo-edition="basic"] .header-season-effect,html[data-demo-edition="basic"] #header-advent-candles,html[data-demo-edition="basic"] #header-birthday{display:none!important}
    html[data-demo-edition="basic"] #screen .news-card{cursor:default}
    html[data-demo-edition="basic"] .df-simple-panels.basic-gastro{grid-template-columns:1fr}
    html[data-demo-edition="basic"] #screen .fit-content{pointer-events:none}
    @media(max-width:700px){#demo-edition{font-size:.75rem;padding:.2rem .3rem}}
  `;
  document.head.append(css);
  control.addEventListener('change',()=>{
    demoBasic=control.value==='basic';
    const url=new URL(location.href);url.searchParams.set('edition',control.value);history.replaceState(null,'',url);
    syncMatchGreetings();go('info');
  });
}
function syncDemoEdition(){
  if(!demoEditionHost)return;
  document.documentElement.dataset.demoEdition=demoBasic?'basic':'plus';
  $('language').hidden=demoBasic;
  $('fullscreen').hidden=demoBasic;
  const rest=$('demo-rest-launch');if(rest){rest.hidden=demoBasic;rest.textContent=tr('Ruhemodus','Rest mode');rest.setAttribute('aria-label',tr('Ruhemodus manuell starten','Start rest mode manually'));}
  $('weather-head').disabled=demoBasic;
  $('nav').hidden=demoBasic;
  $('footer-product').disabled=demoBasic;
  const control=$('demo-edition');if(control){control.value=demoBasic?'basic':'plus';control.setAttribute('aria-label',tr('Demo-Paket auswählen','Choose demo edition'));}
}
let premiereActive=false,premiereIndex=0,premiereDeadline=0,premiereRemaining=0,premierePaused=false,premiereLastInput=0,premiereMode='full';
const premiereDwell=18000,feedbackUrl='https://clubdisplay.ntc93.de/feedback.php';
if(ntcHost){const logo=document.getElementById('brand-logo');logo.src='assets/ntc93-logo-2026.png';logo.alt='Neuenhagener Tennisclub 93 e. V.';}
let lang='de', view='info', slide=0, last=Date.now(), started=Date.now(), court=null, message='';
const dwell=12000, idle=60000;
let infoTiming=null,infoTimingBusy=false;
const nightIdle=300000;
let nightActive=false,nightLastMinute=-1,nightLastInput=0,nightPreserveBooking=false;
// Rest mode uses the NTC venue calendar and the published gastro hours.
const infoPauseLimit=25000;
let infoPaused=false,infoElapsed=0,infoPauseUntil=0;
const dictionary={
de:{club:ntcHost?'Neuenhagener Tennisclub 93 e. V.':'TENNILO · Entwicklungsdemo',info:'Informationsmodus',demo:'PROTOTYP · BEISPIELDATEN',notice:'Keine echten Buchungen oder Vereinsdaten.',welcome:'Willkommen im Clubhaus',intro:'Alles Wichtige rund um deinen Tennisverein. Berühre den Bildschirm und entdecke die Funktionen.',start:'Touch-Menü öffnen',today:'Heute auf der Anlage',courts:'Plätze',calendar:'Termine',teams:'Punktspiele',news:'Neuigkeiten',home:'Start',back:'Infomodus',available:'Frei',busy:'Belegt',court:'Platz',booking:'Platzbuchung',select:'Platz auswählen',slot:'Beispielzeit: 15:00–16:00',confirm:'Buchung simulieren',success:'Simulation erfolgreich. Es wurde nichts tatsächlich gebucht oder gespeichert.',upcoming:'Nächste Termine',events:['Vereinstraining','Mannschaftsspieltag','Clubturnier'],eventTimes:['Heute · 17:00','Samstag · 10:00','Sonntag · 11:00'],matches:'Punktspiele',matchNames:['Herren 30','Damen','Jugend U14'],matchDetails:['Heimspiel · Samstag','Auswärts · Sonntag','Training · Mittwoch'],announcements:'Neues aus dem Club',newsItems:['Willkommen zur neuen Saison','Aktuelle Platzhinweise','Informationen zu Vereinsveranstaltungen'],newsText:'Beispiel für eine Vereinsmeldung. Die späteren Inhalte werden zentral verwaltet.',partner:'Partner & Sponsoren',partnerText:'Dieser Bereich ist für freigegebene Vereinswerbung vorgesehen.',reset:'Zurück zur Auswahl'},
en:{club:ntcHost?'Neuenhagener Tennisclub 93 e. V.':'TENNILO · Development demo',info:'Information mode',demo:'PROTOTYPE · SAMPLE DATA',notice:'No real bookings or club data.',welcome:'Welcome to the clubhouse',intro:'Everything you need to know about your tennis club. Touch the screen to explore.',start:'Open touch menu',today:'Today at the club',courts:'Courts',calendar:'Events',teams:'League matches',news:'News',home:'Home',back:'Info mode',available:'Available',busy:'Occupied',court:'Court',booking:'Court booking',select:'Select a court',slot:'Example time: 15:00–16:00',confirm:'Simulate booking',success:'Simulation successful. Nothing was actually booked or stored.',upcoming:'Upcoming events',events:['Club training','Team match day','Club tournament'],eventTimes:['Today · 17:00','Saturday · 10:00','Sunday · 11:00'],matches:'League matches',matchNames:['Men 30','Women','Junior U14'],matchDetails:['Home · Saturday','Away · Sunday','Training · Wednesday'],announcements:'Club updates',newsItems:['Welcome to the new season','Current court information','Club event information'],newsText:'Example club announcement. Future content will be managed centrally.',partner:'Partners & sponsors',partnerText:'Reserved for approved club advertising.',reset:'Back to selection'}
};
const t=()=>dictionary[lang];
const baseScreens=hallProfile?['welcome','teams','results','calendar','news','partner']:['welcome','court-hour-map','weather','calendar','teams','results','news','restaurant','partner'];
const screens=[...baseScreens];
let greetingMatches=new Map(),greetingEvents=new Map();
let leagueData=null, matchFilter='home', matchPage=0, fetching=false;
const sourceUrl='https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/clubMeetings?club=36381';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=(de,en)=>lang==='de'?de:en;
function shortClub(name){return String(name??'').replace(/^Neuenhagener\s+(?:Tennisclub|TC)\s+93(?=\s|$)/iu,'NTC 93');}
// Fictional TENNILO demo data; never query private NTC booking data.
const demoStart=(typeof ntcShowcase!=='undefined'&&ntcShowcase)?Math.floor(Date.now()/900000)*900000:Math.ceil(Date.now()/900000)*900000;
function demoLeague(){
  const club=(typeof ntcShowcase!=='undefined'&&ntcShowcase)?'Neuenhagener Tennisclub 93':typeof personalBrand!=='undefined'&&personalBrand?personalBrand.name:'TC Demo';
  return {status:'ok',fetchedAt:Math.floor(Date.now()/1000),matches:[
    {date:new Date(demoStart).toISOString(),home:club+' I',away:'TC Beispielpark I',league:'H30 VL',isHome:true,score:null,courts:[1,2,3]},
    {date:new Date(demoStart).toISOString(),home:club+' I',away:'TC Musterstadt I',league:'D40 BL',isHome:true,score:null,courts:[4,5]},
    {date:new Date(demoStart).toISOString(),home:club+' I',away:'TC Sonnenpark I',league:'H50 VL',isHome:true,score:null,courts:(typeof demoEditionHost!=='undefined'&&demoEditionHost)?[9,10]:[6,7]},
    {date:new Date(demoStart).toISOString(),home:club+' I',away:'TC Grünwald I',league:'H60 BL',isHome:true,score:null,courts:['H1','H2'],venue:tr('Tennishalle','Indoor hall')},
    {date:new Date(demoStart+172800000).toISOString(),home:'TC Beispielpark II',away:club+' II',league:'H40 BL',isHome:false,score:null},
    {date:new Date(demoStart-86400000).toISOString(),home:club+' II',away:'TC Musterstadt II',league:'H BL',isHome:true,score:'6:3',result_first_seen:new Date(demoStart-18*3600000).toISOString(),...((typeof ntcShowcase!=='undefined'&&ntcShowcase)?{report:{id:'90000000002'},demoDetails:showcaseReport(6,3)}:{})},
    ...((typeof ntcShowcase!=='undefined'&&ntcShowcase)?[{date:new Date(demoStart-86400000).toISOString(),home:'TC Beispiel-West',away:club+' I',league:'D40 BL',isHome:false,score:'6:0',report:{id:'90000000003'},demoDetails:showcaseReport(6,0)}]:[]),
    {date:new Date(demoStart-10*3600000).toISOString(),home:club+' III',away:'TC Beispielpark III',league:'H40 VL',isHome:true,score:null},
    {date:new Date(demoStart-2*86400000).toISOString(),home:club+' II',away:'TC Demo-Nord',league:'D30 VL',isHome:true,score:null,status:'interrupted',interim_score:'2:1',rescheduled_at:new Date(demoStart+7*86400000).toISOString(),report:{id:'90000000001'},demoDetails:{singles:[
      {home:['Demo A'],away:['Demo E'],sets:['6:3','6:2',''],points:'1:0'},
      {home:['Demo B'],away:['Demo F'],sets:['4:6','3:6',''],points:'0:1'},
      {home:['Demo C'],away:['Demo G'],sets:['6:1','6:4',''],points:'1:0'},
      {home:['Demo D'],away:['Demo H'],sets:['4:3','',''],points:''}
    ],doubles:[]}}
  ]};
}
function demoOccupancy(hours,now=Date.now()){
  const labels={outdoor:[[tr('Demo-Spieler A / B','Demo players A / B'),null,null],[tr('Jugend U14','Juniors U14'),null,null],[null,null,null],[tr('Damen 30','Women 30'),null,tr('Demo-Spieler C / D','Demo players C / D')],[null,tr('Jugendtraining','Junior training'),tr('Jugendtraining','Junior training')],[tr('Platzpflege','Court maintenance'),null,null],[tr('Mixed-Training','Mixed training'),null,tr('Vereinstraining','Club training')]],indoor:[[tr('Damen 50','Women 50'),tr('Damen 50','Women 50'),null],[tr('Demo-Spieler E / F','Demo players E / F'),null,tr('Herren 40','Men 40')]]};
  if((typeof demoEditionHost!=='undefined'&&demoEditionHost)){
    labels.outdoor.push([tr('Demo-Spieler G / H','Demo players G / H'),null,tr('Training','Training')],[null,null,null],[null,null,null]);
    labels.indoor.push([tr('Demo-Spieler I / J','Demo players I / J'),null,tr('Doppeltraining','Doubles training')],[null,tr('Damen 30','Women 30'),null]);
  }
  const slots=[];
  // All simulated bookings and greetings share the same four fixtures and court groups.
  const fixtures=demoLeague().matches.filter(m=>m.isHome&&!m.score&&Date.parse(m.date)===demoStart);
  for(const area of Object.keys(labels))labels[area].forEach((row,ci)=>hours.forEach((hour,i)=>{
    let label=row[i],category=ci===4?'junior':ci===5?'blocked':ci===6||ci===1&&area==='outdoor'?'training':'regular',status=label?'occupied':'free',from=Date.parse(hour.start),to=Date.parse(hour.end);
    const id=area==='indoor'?'H'+(ci+1):String(ci+1);
    const match=fixtures.find(m=>m.courts?.some(n=>String(n)===id));
    if(match&&from<demoStart+6*3600000&&to>demoStart){
      const team={'H30 VL':tr('Herren 30','Men 30'),'D40 BL':tr('Damen 40','Women 40'),'H50 VL':tr('Herren 50','Men 50'),'H60 BL':tr('Herren 60','Men 60')}[match.league]||match.league;
      label=team+' · '+tr('Heimspiel (Demo)','home match (demo)');category='match';from=Math.max(from,demoStart);to=Math.min(to,demoStart+6*3600000);status=from===Date.parse(hour.start)&&to===Date.parse(hour.end)?'occupied':'partial';
    }else if(area==='outdoor'&&ci===5&&i===0)status='blocked';
    slots.push({area,court:ci+1,...hour,status,bookings:label?[{displayLabel:label,category,start:new Date(category==='match'?demoStart:from).toISOString(),end:new Date(category==='match'?demoStart+6*3600000:to).toISOString()}]:[]});
  }));
  return {status:'ok',fetchedAt:Math.floor(now/1000),slots};
}
function demoNews(){
  const items=[
    [tr('Willkommen zur neuen Saison','Welcome to the new season'),tr('Gemeinsamer Start in die Tennissaison.','Starting the tennis season together.'),tr('Zum Saisonauftakt laden wir alle Mitglieder zu einem gemeinsamen Tennisnachmittag ein. Auf den Außenplätzen finden Trainingsangebote und lockere Doppelrunden statt.','Members are invited to an afternoon of tennis, training and friendly doubles.'),tr('Gäste und neue Mitglieder erhalten eine Einführung in die Platzbuchung.','Guests and new members can learn about the booking system.'),'#b67a4c'],
    [tr('Clubturnier steht an','Club tournament coming up'),tr('Ein Spieltag für alle Altersklassen.','A day of tennis for all age groups.'),tr('Das Beispiel-Clubturnier bietet Einzel und Doppel in verschiedenen Spielklassen. Die Begegnungen werden im Clubhaus bekannt gegeben.','The sample tournament features singles and doubles. Fixtures are announced at the clubhouse.'),tr('Die Spielleitung hilft bei Fragen zum Ablauf.','The tournament team can answer questions.'),'#18747b'],
    [tr('Jugendtraining im Verein','Junior training at the club'),tr('Informationen zu den Trainingsgruppen.','Information about training groups.'),tr('In dieser Beispielmeldung stellen wir Trainingsangebote für Kinder und Jugendliche vor.','This sample announcement introduces training for children and juniors.'),tr('Die Gruppen werden nach Alter und Spielstärke zusammengestellt.','Groups are organized by age and experience.'),'#315a8c']
  ];
  return {status:'ok',posts:items.map((p,i)=>{
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320"><rect width="800" height="320" fill="'+p[4]+'"/><g stroke="#fff" fill="none" stroke-width="3" opacity=".85"><rect x="90" y="35" width="620" height="250"/><path d="M90 75h620M90 245h620M280 75v170M520 75v170M280 160h240M400 20v280"/></g><circle cx="400" cy="160" r="37" fill="#d7e96b"/><path d="M374 135q38 22 4 52m45-52q-38 22-4 52" fill="none" stroke="#fff" stroke-width="4"/><text x="20" y="305" font-size="18" font-family="sans-serif" fill="white">TENNILO · DEMO</text></svg>';
    return {date:new Date(demoStart-i*86400000).toISOString(),title:p[0],excerpt:p[1],article:'<p>'+esc(p[2])+'</p><h2>'+tr('Weitere Informationen','More information')+'</h2><p>'+esc(p[3])+'</p><p>'+tr('Fiktiver Beispielartikel der TENNILO-Produktdemo.','Fictional sample article in the TENNILO product demo.')+'</p>',image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),imageAlt:tr('Tennisplatz-Illustration','Court illustration'),complete:true};
  })};
}
const demoSponsors=[['COURT & CO.','SPORT','#167d7f'],['MATCHPOINT','TENNIS SHOP','#30384c'],['CLUBKÜCHE','GASTRO','#a15b32'],['NETZWERK','IT','#2d6392'],['GRÜNWERK','GARTEN','#38794b'],['BASELINE','FITNESS','#b3473c'],['PUNKTGENAU','SERVICE','#484f6f'],['SPIELRAUM','DESIGN','#8f4f79'],['TENNISWERK','AUSRÜSTUNG','#bb772b'],['TEAMPLAY','SPORT','#167c84'],['AUFSCHLAG','EVENTS','#2c4961'],['COURTSIDE','MEDIA','#555'],['VEREINSWERK','PARTNER','#397657'],['TOPSPIN','TRAINING','#355ab3'],['FAIRPLAY','FÖRDERUNG','#8b633f']];
function demoSponsorCards(){
  return demoSponsors.map(([name,kind,color],i)=>'<figure class="sponsor-logo demo-sponsor-logo"><svg viewBox="0 0 240 115" role="img" aria-label="'+esc(name+' · Demo')+'"><g fill="'+color+'">'+(i%3===0?'<circle cx="120" cy="27" r="16"/><path d="M109 16l22 22M109 38l22-22" stroke="#fff" stroke-width="2"/>':i%3===1?'<path d="M100 42l20-31 20 31z"/><circle cx="120" cy="28" r="5" fill="white"/>':'<rect x="105" y="12" width="30" height="30" rx="7"/><path d="M111 27h18M120 18v18" stroke="white" stroke-width="2"/>')+'<text x="120" y="70" font-size="22" font-weight="850" font-family="system-ui,sans-serif" text-anchor="middle">'+esc(name)+'</text><text x="120" y="89" font-size="10" letter-spacing="2" font-family="system-ui,sans-serif" text-anchor="middle">'+esc(kind)+'</text></g><text x="120" y="107" font-size="8" fill="#777" text-anchor="middle" font-family="sans-serif">DEMO</text></svg></figure>').join('');
}

// Match welcome slides normally run from 30 minutes before to 30 minutes after start.
// One-off NTC anniversary presentation: on 6 December 2026 start early at 11:00 Berlin time.
function matchGreetingKey(m){
  return 'greeting:'+JSON.stringify([m.date,m.home,m.away,m.league]);
}
function activeMatchGreetings(data,now=Date.now()){
  if(!data||data.status==='unavailable'||!Array.isArray(data.matches))return [];
  const unique=new Map();
  for(const m of data.matches){
    if(m.isHome!==true||m.score||m.status==='interrupted'||m.status==='in_progress'||m.cancelled===true||m.cancelled==='true'||typeof m.home!=='string'||typeof m.away!=='string'||!m.home.trim()||!m.away.trim())continue;
    const start=Date.parse(m.date);
    if(!Number.isFinite(start))continue;
    const welcomeFrom=typeof pilot!=='undefined'&&pilot&&smartDate(start)==='2026-12-06'
      ?Math.min(start-1800000,Date.parse('2026-12-06T11:00:00+01:00'))
      :start-1800000;
    if(now<welcomeFrom||now>=start+1800000)continue;
    unique.set(matchGreetingKey(m),m);
  }
  return [...unique.values()].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)||String(a.league).localeCompare(String(b.league)));
}
function eventGreetingKey(e){
  return 'event-greeting:'+JSON.stringify([e.title,e.start,e.end,e.venue||'']);
}
function activeEventGreetings(data,now=Date.now()){
  if(!data||data.status==='unavailable'||!Array.isArray(data.events))return [];
  const unique=new Map();
  for(const e of data.events){
    if(!e||typeof e.title!=='string'||!e.title.trim()||e.cancelled===true||e.cancelled==='true'||String(e.status||'').toLowerCase()==='cancelled')continue;
    const start=Date.parse(e.start),end=Date.parse(e.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||now<start-1800000||now>=end)continue;
    unique.set(eventGreetingKey(e),e);
  }
  return [...unique.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||a.title.localeCompare(b.title));
}
function eventGreetingView(key){
  const e=greetingEvents.get(key);if(!e)return '';
  const locale=lang==='de'?'de-DE':'en-GB',timeZone='Europe/Berlin';
  const date=s=>new Date(s).toLocaleDateString(locale,{timeZone,day:'2-digit',month:'2-digit',year:'numeric'});
  const time=s=>new Date(s).toLocaleTimeString(locale,{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const first=date(e.start),last=date(e.end);
  const when=e.allDay?(first===last?first:first+' – '+last)+' · '+tr('Ganztägig','All day'):first+' · '+time(e.start)+' – '+(first===last?'':last+' · ')+time(e.end)+(lang==='de'?' Uhr':'');
  const kind=/geburtstag|jubiläum|anniversary|birthday|feier|fest/i.test(e.title)?'celebration':/turnier|tennis|match|cup|training|tournament/i.test(e.title)?'sport':'event';
  const label=pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase)?tr('HEUTE IM NTC 93','TODAY AT NTC 93'):tr('HEUTE IM CLUB','TODAY AT THE CLUB');
  return '<div class="greeting-hero event-greeting-hero occasion-panel occasion-'+kind+'"><div class="occasion-copy"><div class="occasion-kicker">'+esc(label)+'</div><div class="occasion-welcome">'+tr('Herzlich willkommen!','A warm welcome!')+'</div><h1 class="event-greeting-title">'+esc(e.title)+'</h1><div class="occasion-details"><div class="event-greeting-period">'+esc(when)+'</div>'+(e.venue?'<div class="event-greeting-venue">'+esc(e.venue)+'</div>':'')+'</div><p class="occasion-message">'+tr('Schön, dass ihr da seid. Wir wünschen euch eine schöne Veranstaltung!','Great to have you here. Enjoy the event!')+'</p></div><div class="occasion-visual" aria-hidden="true">'+occasionArt(kind)+'</div></div>';
}
// Smart rotation: calendar dates are evaluated in the club's timezone, not the device timezone.
function smartDate(value){
  const ms=typeof value==='number'?value:Date.parse(value);
  if(!Number.isFinite(ms))return '';
  const fmt=smartDate.formatter||(smartDate.formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}));
  return fmt.format(new Date(ms));
}
function smartSeason(now=Date.now()){
  const day=smartDate(now).slice(5);
  return day>='05-01'&&day<'10-01'?'summer':'winter';
}
// Fourth Advent is the Sunday strictly before Christmas Day, even when Christmas is a Sunday.
// Advent decorations and greetings appear only on Advent Sundays (Europe/Berlin).
function smartAdvent(now=Date.now()){
  const date=smartDate(now);
  if(!date)return 0;
  const year=Number(date.slice(0,4)),today=Date.parse(date+'T00:00:00Z')/86400000;
  const christmas=Date.UTC(year,11,25)/86400000;
  const fourth=christmas-(new Date(christmas*86400000).getUTCDay()||7);
  for(let n=1;n<=4;n++){
    const sunday=fourth-(4-n)*7;
    if(today===sunday)return n;
  }
  return 0;
}
// NTC only, using the Berlin calendar and the actual founding year.
function ntcBirthdayAge(now=Date.now()){
  const date=smartDate(now),year=Number(date.slice(0,4));
  return date.slice(5)==='12-06'&&year>=1993?year-1993:null;
}
function smartHoliday(now=Date.now()){
  const day=smartDate(now).slice(5);
  if(day>='12-24'&&day<='12-26')return 'holiday:christmas';
  if(day==='12-31')return 'holiday:eve';
  if(day>='01-01'&&day<='01-06')return 'holiday:newyear';
  const advent=smartAdvent(now);
  return advent?'holiday:advent:'+advent:'';
}
function smartScreenKey(key){return typeof key==='string'&&key.startsWith('priority:')?key.slice(9):key;}
// Both public product demo and isolated NTC showcase show each distinct scene once.
function uniqueDemoScenes(keys){
  return ((typeof demoEditionHost!=='undefined'&&demoEditionHost)||(typeof ntcShowcase!=='undefined'&&ntcShowcase))
    ? [...new Set(keys.map(smartScreenKey))]
    : keys;
}
function smartDayNumber(value){
  const day=smartDate(value);
  return day?Date.parse(day+'T00:00:00Z')/86400000:NaN;
}
function smartWeekend(matches,events,now=Date.now()){
  const day=smartDayNumber(now),weekday=new Date(day*86400000).getUTCDay();
  if(![4,5,6,0].includes(weekday))return null;
  const saturday=day+(weekday===0?-1:6-weekday),sunday=saturday+1;
  const rows=[];
  if(matches?.status!=='unavailable')for(const m of matches?.matches||[]){
    const d=smartDayNumber(m.date);
    if(m.isHome!==true||m.cancelled===true||m.cancelled==='true'||String(m.status||'').toLowerCase()==='cancelled'||!Number.isFinite(d)||d<saturday||d>sunday)continue;
    rows.push({kind:'match',date:m.date,match:m});
  }
  if(events?.status!=='unavailable')for(const e of events?.events||[]){
    const a=smartDayNumber(e.start),b=smartDayNumber(e.end);
    if(!e.title||e.cancelled===true||e.cancelled==='true'||String(e.status||'').toLowerCase()==='cancelled'||!Number.isFinite(a)||!Number.isFinite(b)||Date.parse(e.end)<Date.parse(e.start)||a>sunday||b<saturday)continue;
    rows.push({kind:'event',date:e.start,event:e});
  }
  const unique=new Map(rows.map(r=>[r.kind+':'+(r.kind==='match'?matchGreetingKey(r.match):eventGreetingKey(r.event)),r]));
  return {saturday,sunday,rows:[...unique.values()].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))};
}
function smartOpenCountdown(events,now=Date.now()){
  if(events?.status==='unavailable')return [];
  const today=smartDayNumber(now),unique=new Map();
  for(const e of events?.events||[]){
    if(!e||typeof e.title!=='string'||!(/^\s*(?:\d+\.?\s*)?NEUENHAGEN\s+(?:SENIOR\s+)?OPEN\s*$/i.test(e.title)||(e.demo===true&&e.title==='DEMO OPEN'))||e.cancelled===true||e.cancelled==='true'||String(e.status||'').toLowerCase()==='cancelled')continue;
    const start=Date.parse(e.start),end=Date.parse(e.end),days=smartDayNumber(e.start)-today;
    if(!Number.isFinite(days)||days<0||days>100||!Number.isFinite(end)||end<=start||now>=start-1800000)continue;
    unique.set(eventGreetingKey(e),{event:e,days});
  }
  return [...unique.values()].sort((a,b)=>Date.parse(a.event.start)-Date.parse(b.event.start));
}
function smartWeekendView(key){
  const demo=typeof ntcShowcase!=='undefined'&&ntcShowcase;
  const data=smartWeekend(leagueData,eventData)||(demo?{saturday:smartDayNumber(demoStart),sunday:smartDayNumber(demoStart),rows:[...(leagueData?.matches||[]).filter(m=>m.isHome&&!m.score).slice(0,4).map(match=>({kind:'match',match})),...(eventData?.events||[]).slice(0,1).map(event=>({kind:'event',event}))]}:null);
  if(!data)return '';
  const locale=lang==='de'?'de-DE':'en-GB';
  const day=n=>new Date(n*86400000).toLocaleDateString(locale,{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
  const page=Number(key.split(':')[1])||0;
  const rows=data.rows.slice(page*5,page*5+5).map(r=>r.kind==='match'?fixtureMatchCard(r.match):fixtureEventCard(r.event,true)).join('');
  const incomplete=[leagueData,eventData].some(d=>!d||d.status!=='ok');
  return '<div class="smart-feature"><div class="match-heading"><h1>'+tr('Das Wochenende','This weekend')+'</h1><span>'+esc(day(data.saturday)+' – '+day(data.sunday))+'</span></div><div class="fixture-list smart-weekend-list">'+rows+'</div><p class="match-source">'+tr('Quelle: nuLiga und Veranstaltungskalender','Source: nuLiga and events calendar')+(incomplete?' · '+tr('Daten teilweise nicht aktuell oder verfügbar','Some data may be outdated or unavailable'):'')+(data.rows.length>5?' · '+(page+1)+' / '+Math.ceil(data.rows.length/5):'')+'</p></div>';
}
function smartCountdownView(){
  const rows=smartOpenCountdown(eventData);
  const fmt=s=>new Date(s).toLocaleDateString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric'});
  return '<div class="smart-feature smart-countdown"><div class="match-heading"><h1>'+tr('Turnier-Countdown','Tournament countdown')+'</h1></div><div class="smart-countdown-grid">'+rows.map(({event:e,days})=>'<article><h2>'+esc(e.title)+'</h2><div class="smart-countdown-number">'+esc(String(days))+'</div><div class="smart-countdown-unit">'+esc(days===0?tr('Heute','Today'):days===1?tr('Tag bis zum Start','day until start'):tr('Tage bis zum Start','days until start'))+'</div><p>'+esc(fmt(e.start)+' – '+fmt(e.end))+'</p></article>').join('')+'</div><p class="match-source">'+(pilot?tr('Quelle: NTC-Veranstaltungskalender','Source: NTC event calendar'):tr('Fiktiver Veranstaltungskalender · TENNILO-Demo','Fictional events · TENNILO demo'))+'</p></div>';
}
// For the hall, prefer explicit court allocations and venue metadata. If neither
// is available, a winter home fixture is treated as an indoor fixture, without inventing courts.
function hallFixture(m){
  if(!m||m.isHome!==true||!Number.isFinite(Date.parse(m.date)))return false;
  const courts=fixtureAssignedCourts(m);
  if(courts.length)return courts.some(n=>/^H[12]$/.test(String(n)));
  const venue=String(m.venue||'');
  if(/außen|aussen|freiplatz|outdoor/i.test(venue))return false;
  if(/halle|indoor/i.test(venue))return true;
  return smartSeason(Date.parse(m.date))==='winter';
}
function hallLeague(data){
  return data&&Array.isArray(data.matches)?{...data,matches:data.matches.filter(hallFixture)}:data;
}
function hallEvents(data){
  return data&&Array.isArray(data.events)?{...data,events:data.events.filter(e=>/halle|indoor/i.test(String(e.venue||'')))}:data;
}
function productMatchActive(data,now=Date.now()){
  // NTC's clubhouse display reaches visiting teams during outdoor season only.
  // Public product and isolated showcase demos retain their example advertisement.
  const hall=typeof hallProfile!=='undefined'&&hallProfile;
  if(typeof pilot!=='undefined'&&pilot&&smartSeason(now)!==(hall?'winter':'summer'))return false;
  if(hall)data=hallLeague(data);
  return data?.status==='ok'&&Array.isArray(data.matches)&&data.matches.some(m=>{
    if(!m||m.isHome!==true||m.score||m.status==='interrupted'||m.cancelled===true||m.cancelled==='true'||/^(cancelled|abgesagt)$/i.test(String(m.status||'')))return false;
    const start=Date.parse(m.date);
    return Number.isFinite(start)&&now>=start-1800000&&now<start+21600000;
  });
}
function smartRotation(base,matches,events,matchKeys,eventKeys,now=Date.now()){
  const today=smartDate(now);
  const matchDay=matches?.status!=='unavailable'&&(matches?.matches||[]).some(m=>m.isHome===true&&!m.cancelled&&!m.score&&smartDate(m.date)===today);
  const eventDay=events?.status!=='unavailable'&&(events?.events||[]).some(e=>e&&!e.cancelled&&String(e.status||'').toLowerCase()!=='cancelled'&&Number.isFinite(Date.parse(e.start))&&Date.parse(e.end)>Math.max(now,Date.parse(e.start))&&smartDate(e.start)<=today&&smartDate(e.end)>=today);
  const holiday=smartHoliday(now);
  const greetings=[...new Set([...matchKeys,...eventKeys])];
  const birthday=pilot&&ntcBirthdayAge(now)!==null;
  const out=[base[0],...greetings,...(birthday?['holiday:ntc-birthday']:[]),...(holiday?[holiday]:[])];
  if(base.includes('calendar')&&base.includes('teams')&&base.includes('news')){
    const weekend=smartWeekend(matches,events,now);
    if(weekend?.rows.length)for(let i=0;i<Math.ceil(weekend.rows.length/5);i++)out.push('weekend:'+i);
    if(smartOpenCountdown(events,now).length)out.push('open-countdown');
  }
  for(const key of base.slice(1)){
    out.push(key);
    if(key==='news'){
      if(matchDay&&base.includes('teams'))out.push('priority:teams');
      if(base.includes('teams')&&productMatchActive(matches,now))out.push('product-ad');
      if(eventDay&&base.includes('calendar'))out.push('priority:calendar');
      // Both NTC and TENNILO: each team welcome appears exactly once per cycle.
      // Event welcomes retain their independent priority repeat.
      const repeatedGreetings=greetings.filter(k=>!matchKeys.includes(k));
      out.push(...repeatedGreetings.map(k=>'priority:'+k));
    }
  }
  // Live NTC keeps its configured situational repeats. Canonical keys distinguish
  // separate greeting IDs and individual pages, but not priority aliases.
  return uniqueDemoScenes(out);
}
function adventCandles(count){
  return '<svg viewBox="0 0 220 110" role="presentation"><g fill="none" stroke="#88ac79" stroke-width="2.5" stroke-linecap="round"><path d="M12 101Q110 72 208 101M30 98l-8-10m23 6-7-12m27 9-5-14m100 14 5-14m15 17 7-12m8 16 8-10"/></g>'+Array.from({length:4},(_,i)=>{
    const x=38+i*48,lit=i<count;
    return '<g><rect x="'+(x-10)+'" y="46" width="20" height="43" rx="3" fill="'+(lit?'#ebd3a0':'#b7b7a5')+'"/><path d="M'+x+' 46v-6" stroke="#573c28" stroke-width="2"/>'+(lit?'<path d="M'+x+' 13q-19 24 0 27q19-3 0-27Z" fill="#ffce72"/><path d="M'+x+' 26q-7 12 0 13q7-1 0-13Z" fill="#fff5c3"/>':'')+'</g>';
  }).join('')+'</svg>';
}
// Decorative vector artwork is local, static, scalable and independent of network assets.
function occasionArt(kind,year){
  const wrap=body=>'<svg viewBox="0 0 360 360" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+body+'</svg>';
  const star=(x,y,s)=>'<path d="M'+x+' '+(y-s)+'v'+(s*2)+'m'+(-s)+' '+(-s)+'h'+(s*2)+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
  const orbit='<circle cx="180" cy="180" r="151" stroke="currentColor" opacity=".22"/><circle cx="180" cy="180" r="131" stroke="currentColor" opacity=".13"/>';
  if(kind==='christmas')return wrap(orbit+'<g stroke="currentColor" stroke-linejoin="round"><path d="M180 63 126 133h25l-62 73h38l-62 66h230l-62-66h38l-62-73h25Z" fill="currentColor" fill-opacity=".08" stroke-width="2.5"/><path d="M180 272v26M121 183q61 29 118 0M96 247q84 28 168 0" opacity=".6" stroke-width="1.5"/><path d="m180 35 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2Z" fill="currentColor"/></g>'+star(72,113,9)+star(280,95,12)+star(306,210,7)+star(59,232,6)+'<g fill="currentColor"><circle cx="160" cy="142" r="3"/><circle cx="201" cy="204" r="4"/><circle cx="148" cy="235" r="3"/><circle cx="219" cy="252" r="3"/></g>');
  if(kind==='eve'||kind==='newyear'){
    const burst=(x,y,r)=>Array.from({length:12},(_,n)=>{const a=n*Math.PI/6;return '<path d="M'+(x+Math.cos(a)*r*.35).toFixed(1)+' '+(y+Math.sin(a)*r*.35).toFixed(1)+'L'+(x+Math.cos(a)*r).toFixed(1)+' '+(y+Math.sin(a)*r).toFixed(1)+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';}).join('');
    return wrap(orbit+'<g opacity=".85">'+burst(98,92,57)+burst(270,119,70)+burst(251,276,43)+'</g>'+star(83,248,9)+star(179,66,8)+'<text x="180" y="215" text-anchor="middle" fill="currentColor" font-size="76" font-weight="800" letter-spacing="-5">'+esc(String(year))+'</text>');
  }
  if(kind==='celebration')return wrap(orbit+'<path d="M84 218h192M110 218v49h140v-49M132 190q48-25 96 0v28h-96Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M162 187v-29m36 29v-29" stroke="currentColor" stroke-width="3"/><path d="M162 128q-20 23 0 25 20-2 0-25M198 128q-20 23 0 25 20-2 0-25" fill="currentColor"/>'+star(89,101,12)+star(267,88,16)+star(288,173,9)+star(72,180,7));
  if(kind==='sport')return wrap(orbit+'<g transform="rotate(-16 180 180)" stroke="currentColor" stroke-width="2.5"><rect x="91" y="59" width="178" height="242" rx="8" fill="currentColor" fill-opacity=".06"/><rect x="108" y="76" width="144" height="208"/><path d="M124 76v208m112-208v208M108 180h144M124 123h112m-112 114h112M180 123v114"/><circle cx="207" cy="150" r="12" fill="currentColor"/><path d="M199 141q14 6 17 18" stroke="#142c35"/></g>');
  return wrap(orbit+'<rect x="77" y="91" width="206" height="177" rx="17" stroke="currentColor" stroke-width="2.5" fill="currentColor" fill-opacity=".07"/><path d="M77 139h206M126 74v35m108-35v35" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><g fill="currentColor" opacity=".55"><rect x="111" y="165" width="24" height="24" rx="3"/><rect x="168" y="165" width="24" height="24" rx="3"/><rect x="225" y="165" width="24" height="24" rx="3"/><rect x="111" y="213" width="24" height="24" rx="3"/><rect x="225" y="213" width="24" height="24" rx="3"/></g><path d="m169 222 9 9 19-23" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
}
function smartHolidayView(key){
  const demo=typeof ntcShowcase!=='undefined'&&ntcShowcase;
  const club=pilot||demo?'NTC 93':tr('CLUBLEBEN','CLUB LIFE');
  const day=smartDate(Date.now());
  const year=Number(day.slice(0,4));
  const panel=(kind,label,title,copy,art,small='')=>'<div class="greeting-hero event-greeting-hero holiday-hero holiday-'+kind+' occasion-panel occasion-'+kind+'"><div class="occasion-copy"><div class="occasion-kicker">'+esc(club)+' · '+esc(label)+'</div><h1 class="event-greeting-title">'+esc(title)+'</h1><p class="occasion-message">'+esc(copy)+'</p>'+(small?'<p class="occasion-signature">'+esc(small)+'</p>':'')+'</div><div class="occasion-visual holiday-art'+(kind==='advent'?' advent-art':'')+'" aria-hidden="true">'+art+'</div></div>';
  if(key==='holiday:ntc-birthday'){
    const age=demo?33:ntcBirthdayAge();
    if((!pilot&&!demo)||age===null)return '';
    return '<div class="greeting-hero event-greeting-hero holiday-hero holiday-birthday occasion-panel occasion-birthday"><div class="occasion-copy"><div class="occasion-kicker">'+tr('VEREINSGEBURTSTAG · 6. DEZEMBER','CLUB ANNIVERSARY · 6 DECEMBER')+'</div><h1 class="birthday-age">'+age+' '+tr(age===1?'Jahr':'Jahre',age===1?'year':'years')+' NTC 93</h1><h2 class="birthday-title">'+tr('Herzlichen Glückwunsch, NTC 93!','Happy birthday, NTC 93!')+'</h2><p class="birthday-story occasion-message">'+tr('Hier werden aus Mitspielern Freunde, aus Begegnungen Erinnerungen und aus vielen Menschen eine Gemeinschaft.','Here, playing partners become friends, encounters become memories, and people become a community.')+'</p><p class="birthday-thanks occasion-signature">'+tr('Danke an alle, die unseren Verein mit Leben füllen. Auf viele weitere gemeinsame Jahre!','Thank you to everyone who brings our club to life. Here’s to many more years together!')+'</p></div><div class="occasion-visual birthday-visual"><div class="birthday-emblem"><img class="birthday-logo" src="assets/'+(ntcHost?'ntc93-logo-2026.png':'ntc93-logo.png')+'" alt="NTC 93"></div><div class="birthday-yearline"><span>1993</span><i></i><span>'+String(1993+age)+'</span></div><p class="birthday-founded">'+tr('Gegründet am 6. Dezember 1993','Founded on 6 December 1993')+'</p></div></div>';
  }
  if(/^holiday:advent:[1-4]$/.test(key)){
    const n=Number(key.split(':')[2]);
    return panel('advent',tr('ADVENTSZEIT','ADVENT SEASON'),tr('Einen schönen '+n+'. Advent!','Happy '+['first','second','third','fourth'][n-1]+' Advent!'),tr('Wir wünschen euch einen entspannten Adventssonntag und eine schöne gemeinsame Zeit.','Wishing you a peaceful Advent Sunday and a lovely time together.'),adventCandles(n));
  }
  if(key==='holiday:christmas')return panel('christmas',tr('24.–26. DEZEMBER','24–26 DECEMBER'),tr('Frohe Weihnachten!','Merry Christmas!'),tr('Wir wünschen allen Mitgliedern, Gästen und Freunden schöne Feiertage und eine besinnliche Zeit mit ihren Liebsten.','Wishing all members, guests and friends wonderful holidays with their loved ones.'),occasionArt('christmas'));
  if(key==='holiday:eve')return panel('eve',tr('JAHRESAUSKLANG','YEAR END'),tr('Guten Rutsch!','Happy New Year’s Eve!'),tr('Danke für die gemeinsamen Momente auf und neben dem Platz. Kommt gut ins neue Jahr!','Thank you for the moments we shared on and off the court. Have a wonderful start to the new year!'),occasionArt('eve',year+1));
  if(key==='holiday:newyear')return panel('newyear',tr('EIN NEUES JAHR','A NEW YEAR'),tr('Frohes neues Jahr '+year+'!','Happy New Year '+year+'!'),tr('Wir wünschen euch Gesundheit, Glück und eine erfolgreiche Tennissaison mit vielen schönen Begegnungen.','Wishing you health, happiness and a great tennis season full of wonderful encounters.'),occasionArt('newyear',year));
  return '';
}
let partnerBoardData=null,partnerPage=0,partnerBusy=false;
function partnerBoardRows(now=Date.now()){
  if(!partnerBoardData?.enabled)return [];
  const groups={category:['singles','doubles','mixed','training'],skill:['any','beginner','recreational','league','advanced'],availability:['flexible','weekday','weekend','mon','tue','wed','thu','fri','sat','sun'],period:['any','morning','afternoon','evening']};
  return (Array.isArray(partnerBoardData.rows)?partnerBoardData.rows:[]).filter(r=>r&&/^[A-F0-9]{10}$/.test(r.ref)&&Number.isFinite(Number(r.expires))&&Number(r.expires)>now/1000&&Object.entries(groups).every(([k,values])=>typeof r[k]==='string'&&(k==='availability'||k==='period'?r[k].split(',').every(v=>values.includes(v)):values.includes(r[k])))).slice(0,30);
}
function partnerBoardScreens(now=Date.now()){
  const count=partnerBoardRows(now).length;
  return Array.from({length:partnerBoardData?.enabled?Math.max(1,Math.ceil(count/4)):0},(_,i)=>'partners:'+i);
}
// QR Model 2, byte mode, versions 4–6 at error correction level L.
function partnerQrMatrix(url){
  const data=Array.from(url,c=>c.charCodeAt(0));
  if(data.length>134||data.some(v=>v>127))throw new Error('QR payload exceeds ASCII capacity');
  const spec=data.length<=78?{n:33,words:80,blocks:1,ecc:20}:data.length<=106?{n:37,words:108,blocks:1,ecc:26}:{n:41,words:136,blocks:2,ecc:18};
  const capacity=spec.words*8;
  const bits=[];const append=(value,n)=>{for(let i=n-1;i>=0;i--)bits.push((value>>>i)&1);};
  append(4,4);append(data.length,8);data.forEach(v=>append(v,8));append(0,Math.min(4,capacity-bits.length));while(bits.length%8)bits.push(0);
  const code=[];for(let i=0;i<bits.length;i+=8)code.push(bits.slice(i,i+8).reduce((v,b)=>(v<<1)|b,0));for(let i=0;code.length<spec.words;i++)code.push(i%2?0x11:0xec);
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;};
  let divisor=[1],root=1;for(let i=0;i<spec.ecc;i++){const next=Array(divisor.length+1).fill(0);divisor.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root);});divisor=next;root=mul(root,2);}
  const blockSize=spec.words/spec.blocks,blocks=[],parity=[];
  for(let b=0;b<spec.blocks;b++){const block=code.slice(b*blockSize,(b+1)*blockSize),ecc=Array(spec.ecc).fill(0);
    for(const v of block){const f=v^ecc.shift();ecc.push(0);for(let i=0;i<spec.ecc;i++)ecc[i]^=mul(divisor[i+1],f);}
    blocks.push(block);parity.push(ecc);
  }
  code.length=0;for(let i=0;i<blockSize;i++)for(const b of blocks)code.push(b[i]);for(let i=0;i<spec.ecc;i++)for(const b of parity)code.push(b[i]);
  const n=spec.n,m=Array.from({length:n},()=>Array(n).fill(-1));const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)m[y][x]=v?1:0;};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(n-7+dx,n-7+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
  const fmt=0x77c4,b=i=>(fmt>>>i)&1;for(let i=0;i<=5;i++)set(8,i,b(i));set(8,7,b(6));set(8,8,b(7));set(7,8,b(8));for(let i=9;i<15;i++)set(14-i,8,b(i));for(let i=0;i<8;i++)set(n-1-i,8,b(i));for(let i=8;i<15;i++)set(8,n-15+i,b(i));set(8,n-8,1);
  let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(m[y][x]!==-1)continue;const bit=k<code.length*8?(code[k>>>3]>>>(7-(k&7)))&1:0;k++;m[y][x]=bit^((x+y)%2===0?1:0);}}}
  return m;
}
function partnerQrSvg(url,label){
  const m=partnerQrMatrix(url);
  const path=m.map((row,y)=>row.map((v,x)=>v?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'').join('')).join('');
  const size=m.length+8;
  return '<svg viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges" role="img" aria-label="'+esc(label)+'"><rect width="'+size+'" height="'+size+'" fill="#fff"/><path d="'+path+'" fill="#000"/></svg>';
}

function demoPartnerRows(){
  const expires=Math.floor(Date.now()/1000)+1209600;
  return [
    ['DE00000001','singles','recreational','mon,wed','evening','16-20','40–49','30–49','Männlich','Egal'],
    ['DE00000002','doubles','league','weekend','morning','6-10','30–39, 40–49','30–39, 40–49','Weiblich, Männlich','Egal'],
    ['DE00000003','mixed','any','fri,sun','afternoon','','50–59','40–49, 50–59','Weiblich','Männlich'],
    ['DE00000004','training','beginner','tue,thu','afternoon,evening','21-25','18–29','18–29','Divers','Egal'],
    ['DE00000005','singles','advanced','flexible','any','1-5','60–69','50–59, 60–69','Männlich','Egal']
  ].map(([ref,category,skill,availability,period,lk,own_age_label,wanted_age_label,own_gender_label,wanted_gender_label])=>({ref,category,skill,availability,period,lk,own_age_label,wanted_age_label,own_gender_label,wanted_gender_label,expires}));
}
const demoQrBase='https://clubdisplay.tennilo.de/demo.php';
function partnerBoardView(active){
  const rows=partnerBoardRows(),pages=Math.max(1,Math.ceil(rows.length/4)),page=active==='partners'?Math.max(0,Math.min(partnerPage,pages-1)):Math.max(0,Number(active.split(':')[1])||0);
  const type={singles:tr('Einzelpartner gesucht','Singles partner wanted'),doubles:tr('Doppelpartner gesucht','Doubles partner wanted'),mixed:tr('Mixed-Partner gesucht','Mixed partner wanted'),training:tr('Trainingspartner gesucht','Practice partner wanted')};
  const skill={any:tr('Alle Spielstärken','Any level'),beginner:tr('Einsteiger','Beginner'),recreational:tr('Freizeitspieler','Recreational'),league:tr('Mannschaftsspieler','League player'),advanced:tr('Fortgeschritten','Advanced')};
  const availability={flexible:tr('Flexibel','Flexible'),weekday:tr('Werktags','Weekdays'),weekend:tr('Am Wochenende','Weekends'),mon:tr('Montag','Monday'),tue:tr('Dienstag','Tuesday'),wed:tr('Mittwoch','Wednesday'),thu:tr('Donnerstag','Thursday'),fri:tr('Freitag','Friday'),sat:tr('Samstag','Saturday'),sun:tr('Sonntag','Sunday')};
  const period={any:tr('Zeitlich flexibel','Any time'),morning:tr('Vormittags','Morning'),afternoon:tr('Nachmittags','Afternoon'),evening:tr('Abends','Evening')};
  const detail=(label,value)=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>';
  const genderLabel=v=>String(v||'').split(', ').filter(Boolean).map(x=>tr(x,({'Männlich':'Male','Weiblich':'Female','Divers':'Diverse','Egal':'Any'})[x]||x)).join(', ');
  const ageLabel=v=>!v?tr('Nicht angegeben','Not specified'):v==='Geschützte Vermittlung'?tr('Geschützte Vermittlung','Protected mediation'):v+tr(' Jahre',' years');
  const cards=rows.slice(page*4,page*4+4).map(r=>'<article class="partner-board-card'+' has-request-qr'+'"><div class="partner-card-copy"><h2>'+esc(type[r.category])+'</h2><dl class="partner-card-details">'+detail(tr('Suchende','Seeking player(s)'),[ageLabel(r.own_age_label),genderLabel(r.own_gender_label)].filter(Boolean).join(' · '))+detail(tr('Gesucht','Wanted'),[ageLabel(r.wanted_age_label),genderLabel(r.wanted_gender_label)].filter(Boolean).join(' · '))+detail(tr('Spielstärke / LK','Level / rating'),skill[r.skill]+(/^(1-5|6-10|11-15|16-20|21-25)$/.test(r.lk||'')?' · LK '+r.lk.replace('-','–'):' · '+tr('LK k. A.','No LK')))+detail(tr('Wochentage','Days'),r.availability.split(',').map(v=>availability[v]).join(', '))+detail(tr('Tageszeiten','Times'),r.period.split(',').map(v=>period[v]).join(', '))+'</dl><small>'+tr('Referenz','Reference')+' · '+esc(r.ref)+'</small></div>'+('<div class="partner-request-code" data-info-url="'+esc(pilot?'https://clubdisplay.ntc93.de/spielpartner/?mode=interest&ref='+encodeURIComponent(r.ref):'')+'"><div class="partner-request-qr">'+partnerQrSvg(pilot?'https://clubdisplay.ntc93.de/spielpartner/?mode=interest&ref='+r.ref:demoQrBase+'?ref='+r.ref,tr('QR-Code zu Gesuch ','QR code for request ')+r.ref)+'</div><small>'+tr('Interesse anmelden','Register interest')+'</small></div>')+'</article>').join('');
  const qr='<div class="partner-board-qr">'+partnerQrSvg(pilot?'https://clubdisplay.ntc93.de/spielpartner/':demoQrBase+'?board=1',tr('QR-Code zur gesamten Spielpartnerbörse','QR code for the entire partner board'))+'</div>';
  const pager=active==='partners'&&pages>1?'<div class="actions"><button data-action="partners-prev" '+(page===0?'disabled':'')+'>‹</button><span>'+(page+1)+' / '+pages+'</span><button data-action="partners-next" '+(page>=pages-1?'disabled':'')+'>›</button></div>':pages>1?'<p class="match-source">'+(page+1)+' / '+pages+'</p>':'';
  return '<div class="smart-feature partner-board"><div class="match-heading"><h1>'+tr('Wer spielt mit? – Unsere Spielpartnerbörse','Find a playing partner – Our partner board')+'</h1></div><div class="partner-board-layout"><div class="partner-board-requests panel"><div class="partner-board-grid">'+(cards||'<div class="partner-board-empty">'+tr('Aktuell sind keine Gesuche veröffentlicht.','No published requests yet.')+'</div>')+'</div>'+('<p class="partner-board-scan-note">'+tr('Einzelnen QR-Code scannen, um direkt Interesse anzumelden.','Scan an individual QR code to register interest directly.')+'</p>')+'</div><aside class="partner-board-help">'+qr+'<div class="partner-board-qr-purpose"><strong>'+tr('Gesuch erstellen','Create a request')+'</strong><strong>'+tr('Alle Gesuche sehen','View all requests')+'</strong></div><small>'+tr('Gesuche und Kontaktanfragen werden vom Verein geprüft. Kontaktdaten bleiben privat.','Requests and contact enquiries are reviewed by the club. Contact details stay private.')+'</small><small>'+tr('Für alle Vereinsmitglieder · unter 18 mit zusätzlichem Schutz, unter 16 über Erziehungsberechtigte','For all club members · extra safeguards under 18, guardian participation under 16')+'</small>'+(pilot?'':'<small>'+tr('Demo · fiktive Gesuche, keine echten Kontaktanfragen','Demo · fictional requests, no real contact requests')+'</small>')+'</aside></div>'+pager+'</div>';
}
function sectionIcon(key){
  const paths={
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    courts:'<rect x="3" y="2.5" width="18" height="19" rx="1.5"/><path d="M7 2.5v19M17 2.5v19M3 12h18M7 7h10M7 17h10M12 7v10"/>',
    'court-hour-map':'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
    'lost-found':'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-12 0v2m6-2v2"/>',
    'defect-book':'<path d="M5 3h12a2 2 0 0 1 2 2v14H7a2 2 0 1 1 0-4h12M5 3v14m4-8h6m-3-3v6"/><path d="M7 21h12"/>',
    'cw-current':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'cw-next':'<circle cx="12" cy="12" r="9"/><path d="M9 8l4 4-4 4m5-4h3"/>',
    'cw-block':'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    'cw-end':'<path d="M10 4H4v16h6m4-12 4 4-4 4m-7-4h14"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m4 0h3m-9 4h2"/>',
    'nuscore-demo':'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6m-6 4h6m-6 4h3m-3 3h6"/>',
    teams:'<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4M12 15v5m-5 1h10"/>',
    weather:'<path d="M12 3V1m6.4 4.6 1.4-1.4M6.4 5.6 5 4.2M21 11h2M8 9a4 4 0 1 1 7.8 1.2M6 20h12a4 4 0 0 0 0-8 5 5 0 0 0-9-1 4.5 4.5 0 0 0-3 9z"/>',
    news:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 7h10M7 11h10M7 15h4m-4 3h4"/><rect x="14" y="15" width="3" height="3" rx=".4"/>',
    partners:'<circle cx="8" cy="7" r="3"/><circle cx="17" cy="8" r="2.5"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 14a5 5 0 0 1 6 5v2"/>',
    info:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="m10 7 5 3-5 3zM12 17v4m-5 0h10"/>'
  };
  return paths[key]?'<svg class="section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths[key]+'</svg>':'';
}
function whatsappLogo(){
  return '<svg class="whatsapp-logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.04 2a9.9 9.9 0 0 0-8.57 14.85L2 22l5.29-1.39A9.99 9.99 0 1 0 12.04 2zm0 1.8a8.2 8.2 0 1 1-4.18 15.26l-.3-.18-3.1.82.83-3.01-.2-.32A8.2 8.2 0 0 1 12.04 3.8z"/><path fill="currentColor" d="M8.2 6.9c-.35 0-.69.18-.96.5-.31.37-.85 1.05-.85 2.23s.86 2.33.98 2.49c.13.16 1.73 2.73 4.29 3.72 2.13.83 2.56.66 3.03.61.46-.04 1.5-.62 1.72-1.22.22-.61.22-1.13.15-1.23-.08-.11-.28-.18-.58-.33l-1.89-.89c-.27-.1-.46-.14-.66.15-.19.29-.74.91-.91 1.1-.17.2-.34.22-.64.07-.29-.14-1.23-.45-2.34-1.43-.87-.77-1.46-1.72-1.63-2.01-.17-.29-.02-.44.12-.59l.44-.51c.15-.17.2-.29.29-.49.1-.19.05-.36-.02-.51L9 7.35c-.2-.47-.39-.45-.8-.45z"/></svg>';
}
function renderNav(){
  if(typeof demoBasic!=='undefined'&&demoBasic){$('nav').hidden=true;$('nav').innerHTML='';return;}
  const l=t(),items=hallProfile?[['home',l.home],['courts',tr('Hallenbelegung','Indoor schedule')],['teams',l.teams],['calendar',l.calendar],['news',l.news]]:[['home',l.home],['courts',l.courts],['court-hour-map',tr('Lageplan','Site map')],['calendar',l.calendar],['teams',l.teams],['weather',tr('Wetter','Weather')],['news',l.news]];
  if(!hallProfile&&partnerBoardData?.enabled)items.push(['partners',tr('Spielpartner','Playing partners')]);
  items.push(['info',l.back]);
  $('nav').style.setProperty('--nav-main-count',String(items.length-1));
  $('nav').innerHTML=items.map(([k,v])=>'<button data-action="'+k+'" aria-pressed="'+(view===k)+'"'+(k==='info'?' class="nav-info-compact" aria-label="'+esc(v)+'" title="'+esc(v)+'"':'')+'>'+sectionIcon(k)+(k==='info'?'':'<span class="nav-label">'+esc(v)+'</span>')+'</button>').join('');
}
async function refreshPartnerBoard(){
  if(partnerBusy)return;partnerBusy=true;
  const before=JSON.stringify(partnerBoardData);
  try{
    if(!pilot){
      partnerBoardData={enabled:true,rows:demoPartnerRows()};
    }else{
      const res=await fetch('https://clubdisplay.tennilo.de/admin/?partner=feed&club=ntc93',{credentials:'omit',cache:'no-store',signal:cdFetchTimeout(8000)});
      if(!res.ok)throw Error('board');
      const data=await res.json();partnerBoardData={enabled:data.enabled===true,rows:Array.isArray(data.rows)?data.rows:[]};
    }
  }catch{partnerBoardData=null;}
  finally{
    partnerBusy=false;
    if(before!==JSON.stringify(partnerBoardData)){
      syncMatchGreetings();
      if(view==='partners'&&!partnerBoardData?.enabled){go('home');return;}
      if(view==='home'||view==='partners'||(view==='info'&&smartScreenKey(screens[slide])?.startsWith('partners:')))render();else renderNav();
    }
  }
}
function syncMatchGreetings(now=Date.now()){
  const hall=typeof hallProfile!=='undefined'&&hallProfile;
  const matchData=hall?hallLeague(leagueData):leagueData;
  const greetingEventData=hall?hallEvents(eventData):eventData;
  const active=activeMatchGreetings(matchData,(typeof ntcShowcase!=='undefined'&&ntcShowcase)?demoStart:now);
  const previous=screens[slide];
  const before=greetingMatches.get(smartScreenKey(previous))||greetingEvents.get(smartScreenKey(previous));
  greetingMatches=new Map(active.map(m=>[matchGreetingKey(m),m]));
  greetingEvents=new Map(activeEventGreetings(greetingEventData,(typeof ntcShowcase!=='undefined'&&ntcShowcase)?demoStart:now).map(e=>[eventGreetingKey(e),e]));
  let next=typeof demoBasic!=='undefined'&&demoBasic?[...basicScreens]:smartRotation(baseScreens,matchData,greetingEventData,[...greetingMatches.keys()],[...greetingEvents.keys()],now);
  if(typeof ntcShowcase!=='undefined'&&ntcShowcase){
    // Retain every demonstration scene throughout the event, independent of real fixtures.
    const extra=[...greetingMatches.keys(),...greetingEvents.keys(),'holiday:ntc-birthday','holiday:advent:2','weekend:0','open-countdown','product-ad'];
    for(const key of extra)if(!next.includes(key))next.push(key);
  }
  if(!hall&&(typeof demoBasic==='undefined'||!demoBasic))next.splice(Math.max(0,next.indexOf('partner')),0,...partnerBoardScreens(now));
  // Final pass after adding showcase-only and partner scenes.
  next=uniqueDemoScenes(next);
  const changed=next.length!==screens.length||next.some((key,i)=>screens[i]!==key);
  if(changed){
    screens.splice(0,screens.length,...next);
    const index=screens.indexOf(previous);
    slide=index>=0?index:0;
    if(view==='info'&&index<0){
      started=now;infoElapsed=0;infoPaused=false;infoPauseUntil=0;
      render();
    }else if(view==='info')infoControls();
  }
  const current=greetingMatches.get(smartScreenKey(screens[slide]))||greetingEvents.get(smartScreenKey(screens[slide]));
  if(view==='info'&&before&&current&&JSON.stringify(before)!==JSON.stringify(current))render();
}
function fixtureAssignedCourts(m){
  const supplied=fixtureCourtNumbers(m.courts);
  if(supplied.length||!pilot||!m.isHome||typeof occupancyData==='undefined'||occupancyData?.status!=='ok'||Date.now()-occupancyData.fetchedAt*1000>180000)return supplied;
  const full=String(m.league??'').trim();
  const cat=full.match(/^(U\d{1,2}\s*[mw]?|[DH](?:\s*\d{2})?|Mixed)(?=\s|$)/iu);
  if(!cat)return [];
  const own=shortClub(m.home);
  const suffix=own.match(/^NTC 93(?:\s+(I{1,3}|IV|V|[1-5]))?$/u);
  if(!suffix)return [];
  const number=({'I':'1','II':'2','III':'3','IV':'4','V':'5'})[suffix[1]]||suffix[1]||'1';
  const team=cat[1].replace(/\s+/g,'').toUpperCase().replace(/^D00$/,'D')+':'+number;
  const start=Date.parse(m.date);
  if(!Number.isFinite(start))return [];
  const matches=Array.isArray(leagueData?.matches)?leagueData.matches:[];
  // A booking must explicitly identify the team and cover the fixture start.
  const rows=(occupancyData.matchBookings||[]).filter(b=>{
    if(b.team!==team||!['indoor','outdoor'].includes(b.area)||!Number.isInteger(b.court)||b.court<1||b.court>(b.area==='indoor'?2:7))return false;
    const a=Date.parse(b.start),z=Date.parse(b.end);
    if(!(a<=start&&start<z))return false;
    return !matches.some(other=>other!==m&&other.isHome&&!other.score&&matchGreetingKey(other)!==matchGreetingKey(m)&&shortClub(other.home)===own&&String(other.league??'').trim().match(/^(U\d{1,2}\s*[mw]?|[DH](?:\s*\d{2})?|Mixed)(?=\s|$)/iu)?.[1]?.replace(/\s+/g,'').toUpperCase()===cat[1].replace(/\s+/g,'').toUpperCase()&&a<=Date.parse(other.date)&&Date.parse(other.date)<z);
  });
  return [...new Set(rows.map(b=>b.area==='indoor'?'H'+b.court:String(b.court)))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}
function demoCourtNumber(n){const id=String(n);return (typeof demoEditionHost!=='undefined'&&demoEditionHost)&&/^H[1-4]$/.test(id)?String(10+Number(id.slice(1))):id;}
function fixtureCourtLabel(n){
 const id=String(n);
 if((typeof demoEditionHost!=='undefined'&&demoEditionHost))return tr('Platz ','Court ')+demoCourtNumber(id)+(/^H[1-4]$/.test(id)?' · '+tr('Tennishalle','Indoor hall'):/^(9|10)$/.test(id)?' · '+tr('Traglufthalle','Air dome'):'');
 return id.startsWith('H')?tr('Halle ','Indoor court ')+id.slice(1):tr('Platz ','Court ')+id;
}
// NTC schematic, viewed from the clubhouse towards court 3. No assumed walking paths.
// Public demo grounds, based on the approved top-down concept.
function demoFacilityMap(courts,occupancy=null,routeCourt=null){
 const positions={};
 for(let i=1;i<=8;i++)positions[String(i)]={x:30+((i-1)%4)*100,y:i<=4?82:306,w:88,h:182,kind:'outdoor'};
 positions['9']={x:453,y:82,w:83,h:172,kind:'dome'};
 positions['10']={x:546,y:82,w:83,h:172,kind:'dome'};
 for(let i=1;i<=4;i++)positions['H'+i]={x:675+(i-1)*76,y:82,w:66,h:172,kind:'hall'};
 const active=new Set(courts.map(String).filter(id=>positions[id]));
 const targets=(occupancy?(Array.isArray(routeCourt)?routeCourt:routeCourt?[routeCourt]:[]):[...active]).map(String).filter(id=>positions[id]);
 const label=(x,y,value,size=16)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#ecf4ed" font-size="'+size+'" font-weight="750">'+esc(value)+'</text>';
 const courtMarkup=Object.entries(positions).map(([id,p])=>{
  const {x,y,w,h,kind}=p,cx=x+w/2,cy=y+h/2;
  const state=occupancy&&['free','occupied','partial','blocked','upcoming'].includes(occupancy[id])?' site-booking-'+occupancy[id]:'';
  return '<g data-court="'+id+'" class="site-court demo-facility-court demo-facility-'+kind+(active.has(id)?' site-court-active':'')+state+(targets.includes(id)?' site-court-selected':'')+'"><title>'+esc(fixtureCourtLabel(id))+'</title><rect class="site-court-fill" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/><g class="site-court-lines" fill="none" stroke-width="1.5"><rect x="'+(x+10)+'" y="'+(y+12)+'" width="'+(w-20)+'" height="'+(h-24)+'"/><path d="M'+(x+16)+' '+(y+12)+'v'+(h-24)+'M'+(x+w-16)+' '+(y+12)+'v'+(h-24)+'M'+(x+16)+' '+(y+48)+'h'+(w-32)+'M'+(x+16)+' '+(y+h-48)+'h'+(w-32)+'M'+cx+' '+(y+48)+'v'+(h-96)+'M'+(x+4)+' '+cy+'h'+(w-8)+'"/></g><rect class="site-number-bg" x="'+(cx-17)+'" y="'+(cy-15)+'" width="34" height="30" rx="6"/><text class="site-court-number" x="'+cx+'" y="'+(cy+1)+'" text-anchor="middle" dominant-baseline="middle">'+demoCourtNumber(id)+'</text></g>';
 }).join('');
 const trees=[[16,24],[115,24],[212,24],[309,24],[406,24],[520,24],[625,24],[735,24],[850,24],[978,24],[16,535],[115,535],[212,535],[309,535],[408,535],[641,535],[982,535]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="13" fill="#527953" stroke="#90a580" stroke-width="1.5"/>').join('');
 const base='<rect x="3" y="3" width="994" height="554" rx="14" fill="#365741" stroke="#86a47a" stroke-width="2"/><rect x="18" y="48" width="412" height="452" rx="7" fill="#294a36" stroke="#7f9b72"/><rect x="440" y="48" width="201" height="225" rx="30" fill="#c6d4d7" stroke="#e1eeef" stroke-width="3"/><path d="M455 70Q540 40 626 70M449 258Q540 276 632 258" fill="none" stroke="#9eafb6" stroke-width="2"/><rect x="660" y="48" width="324" height="225" rx="8" fill="#4a6478" stroke="#a2bcc8" stroke-width="3"/><g fill="#bed0d5"><rect x="686" y="54" width="38" height="11" rx="2"/><rect x="931" y="54" width="38" height="11" rx="2"/></g><g stroke="#c1c6b8" stroke-width="17" stroke-linecap="round" fill="none"><path d="M435 505V285H975M30 285H435M540 285V273M824 285V273M540 285V326M435 505H975M645 285V505M825 285V329M540 505V550"/></g><rect x="455" y="338" width="177" height="126" rx="6" fill="#44586a" stroke="#a9bac1" stroke-width="2"/><path d="M455 338L543 361L632 338M543 361V464" fill="none" stroke="#8a9ba8" stroke-width="2"/><rect x="461" y="464" width="165" height="22" rx="4" fill="#a58460"/><rect x="466" y="444" width="36" height="20" rx="3" fill="#b9c9b9" stroke="#d7e5d6"/><rect x="688" y="326" width="210" height="104" rx="7" fill="#b7c1ad" stroke="#d4dfcb"/><rect x="708" y="335" width="170" height="40" rx="4" fill="#407552" stroke="#b6d2b9"/><path d="M715 360H871" stroke="#f0f3e7" stroke-width="2"/><rect x="663" y="452" width="320" height="82" rx="6" fill="#56616b" stroke="#a5b1b8"/>'+Array.from({length:11},(_,i)=>'<path d="M'+(677+i*28)+' 456v28m0 19v27" stroke="#e0e5e6" stroke-width="1.4"/>').join('')+'<rect x="520" y="266" width="40" height="13" rx="3" fill="#d5e0dc"/><rect x="801" y="266" width="46" height="13" rx="3" fill="#d5e0dc"/>'+trees+
 label(224,69,tr('AUSSENPLÄTZE 1–8','OUTDOOR COURTS 1–8'))+label(540,70,tr('TRAGLUFTHALLE','AIR DOME'),14)+label(822,70,tr('TENNISHALLE','INDOOR HALL'),15)+label(545,390,tr('Clubhaus','Clubhouse'),20)+label(793,417,tr('Tenniswand','Practice wall'),17)+label(823,500,tr('Parkplatz','Parking'),17);
 const routeMarkup=targets.map(id=>{
  const p=positions[id],cx=p.x+p.w/2,exit='M481 449V495H435V285';
  const d=p.kind==='outdoor'?exit+'H'+cx+'V'+(Number(id)<=4?p.y+p.h+2:p.y-2):p.kind==='dome'?exit+'H540V260H'+cx+'V'+(p.y+p.h-2):exit+'H824V260H'+cx+'V'+(p.y+p.h-2);
  return '<path class="demo-facility-route" data-arrow-to="'+id+'" d="'+d+'" marker-end="url(#demo-facility-arrow)"/>';
 }).join('');
 const origin='<g data-display-origin="clubhouse-left" data-display-faces="9"><rect x="471" y="438" width="20" height="13" rx="2" fill="#f3ed83" stroke="#20392e" stroke-width="1.5"/><path d="M481 437V410m-6 7 6-7 6 7" stroke="#f3ed83" stroke-width="3" fill="none" stroke-linejoin="round"/><rect x="501" y="421" width="119" height="35" rx="5" fill="#173a36" stroke="#d2ed46"/><text x="509" y="434" font-size="12" font-weight="800" fill="#eaf3bb">ClubDisplay</text><text x="509" y="447" font-size="10" fill="#eaf3bb">'+tr('Ihr seid hier · Blick zu 9','You are here · facing 9')+'</text></g>';
 return '<svg class="ntc-site-map demo-facility-map" viewBox="0 0 1000 560" role="img" aria-label="'+esc(tr('Fiktive Tennisanlage mit 14 Plätzen. ClubDisplay links am Clubhauseingang, Blickrichtung Platz 9.','Fictional 14-court facility. ClubDisplay at the left of the clubhouse entrance, facing court 9.'))+'"><defs><marker id="demo-facility-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5 0 10Z" fill="#f3ed83"/></marker></defs>'+base+courtMarkup+'<g fill="none" stroke="#f3ed83" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+routeMarkup+'</g>'+origin+'</svg>';
}
// NTC approved site plan, draft 09. Coordinates are those of the original SVG
// (without its print header, footer and uniform translation).
function ntcCourtMap(courts,now=Date.now(),showFullDemoSite=false,occupancy=null,routeCourt=null){
  if(typeof demoEditionHost!=='undefined'&&demoEditionHost)return demoFacilityMap(courts,occupancy,routeCourt);
  const positions={'1':[180,81],'2':[165,182],'3':[165,269],'4':[132,497],'5':[132,584],'6':[120,737],'7':[120,824],'H1':[284,950],'H2':[191,950]};
  const active=new Set(courts.map(String).filter(id=>Object.prototype.hasOwnProperty.call(positions,id)));
  const targets=(occupancy?(routeCourt?[routeCourt]:[]):[...active]).filter(id=>Object.prototype.hasOwnProperty.call(positions,id));
  const rect=(x,y,w,h,fill,stroke='none',sw=1,rx=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const path=(d,stroke,w,extra='')=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>';
  const label=(x,y,value,size=13,fill='#fff',weight=650,anchor='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+esc(value)+'</text>';
  const court=id=>{
    const [x,y]=positions[id],indoor=id.startsWith('H'),cx=x+(indoor?43.5:90.5),cy=y+(indoor?90.5:43.5);
    const state=occupancy?' site-booking-'+(['free','occupied','partial','blocked','upcoming'].includes(occupancy[id])?occupancy[id]:'unknown'):'';
    const classes='site-court'+(indoor?' site-indoor-court':'')+(active.has(id)?' site-court-active':'')+state+(routeCourt===id?' site-court-selected':'');
    const geom='<rect class="site-court-fill" x="'+x+'" y="'+y+'" width="'+(indoor?87:181)+'" height="'+(indoor?181:87)+'" rx="3"/>';
    const lines='<g class="site-court-lines" fill="none" stroke-width="1.1" transform="translate('+cx+' '+cy+')'+(indoor?' rotate(90)':'')+'"><rect x="-78.5" y="-35.5" width="157" height="71"/><path d="M-78.5 -24.85h157 M-78.5 24.85h157 M-42.39 -24.85v49.7 M42.39 -24.85v49.7 M-42.39 0h84.78 M0 -37.5v75"/></g>';
    return '<g class="'+classes+'" data-court="'+id+'"><title>'+esc(fixtureCourtLabel(id))+'</title>'+geom+lines+'<rect class="site-number-bg" x="'+(cx-17)+'" y="'+(cy-13)+'" width="34" height="26" rx="5"/><text class="site-court-number" x="'+cx+'" y="'+(cy+6)+'" text-anchor="middle">'+id+'</text></g>';
  };
  const walkways=['M273 363 H352 V175 H270','M273 363 L284 425 H421 L453 434','M273 363 L236 435 L243 491 H325','M284 425 L325 491 V694 H277','M325 694 H382 L434 687','M408 690 L404 741 L360 870','M277 693 L265 720 L250 737','M236 435 L284 425'];
  const approach=['M270 175V168','M270 175V182','M273 363V356','M243 491V497','M277 693L290 671','M360 870V879'];
  const access=['M263 168h14','M263 182h14','M266 356h14','M236 497h14','M283 671h14','M243 737h14'];
  const parking='M321 745H434V854H438V1145H449V1185H181V1145H385V867H321Z';
  const road='M458 80 L450 261 L461 439 L434 678 L451 874 L459 1187';
  const fence=['M165 81 V165 H145 V356 H98 V912 H183','M430 81 L420 235 V400','M420 460 L405 565 L382 660','M382 722 V728 H315 V850'];
  const base=rect(35,65,480,1135,'#082e34','none',1,12)+rect(95,77,354,1110,'#123f3c','none',1,12)+rect(52,77,28,1110,'#35484d','none',1,2)+path('M59 83V1180 M73 83V1180','#7e8d8e',2)+Array.from({length:74},(_,i)=>path('M55 '+(86+i*15)+'h22','#5c6e71',1.5)).join('')+'<g transform="rotate(-90 43 560)">'+label(43,560,tr('Bahntrasse','Railway'),12,'#9fb6b8',400)+'</g>'+path(road,'#53636b',27)+path(road,'#859498',1.1,'stroke-dasharray="9 10"')+path('M452 272H505 M451 548H505','#53636b',17)+'<g transform="rotate(90 484 520)">'+label(484,520,'Hildesheimer Straße',13,'#d5dfe0',600)+'</g>'+
  rect(119,375,117,112,'#658087','#98b0b1',1.1,5)+rect(119,432,117,55,'#536e77','none',1,4)+label(177,403,tr('Clubhaus','Clubhouse'),15)+label(177,469,'Due Fratelli',13)+rect(134,683,72,44,'#526e58','#819882',1,4)+label(170,710,tr('Ballwand','Practice wall'),12,'#e7ede3')+rect(276,704,36,25,'#526e58','#819882',1,4)+label(294,720,tr('Pavillon','Pavilion'),8.5,'#e7ede3')+
  '<path d="'+parking+'" fill="#465c65" stroke="#829497" stroke-width="1.3" stroke-linejoin="round"/><path class="site-hall-building" d="M183 918 H308 V870 H378 V1146 H183 Z"/>'+label(280,941,tr('Tennishalle','Indoor hall'),15)+rect(337,760,26,26,'#2778ac','none',1,4)+label(350,780,'P',19,'#fff',800)+label(350,802,tr('Parkplätze','Parking'),10,'#e1ecec')+
  ['M448 775h-15m5 -4 -5 4 5 4','M451 834h-15m5 -4 -5 4 5 4','M459 1166h-15m5 -4 -5 4 5 4'].map(d=>path(d,'#c5d5d6',1.8)).join('');
  const boundaries=fence.map(d=>path(d,'#91a7a3',2.4,'stroke-dasharray="5 4" opacity=".9"')).join('');
  const ways=walkways.map(d=>path(d,'#213d3e',11)).join('')+walkways.map(d=>path(d,'#a8b9b1',5.5)).join('')+approach.map(d=>path(d,'#a8b9b1',5)).join('');
  const gates=access.map(d=>path(d,'#f0dc78',3.5)).join('')+'<g data-hall-entrance="360,870"><title>'+tr('Halleneingang','Hall entrance')+'</title>'+path('M353 870h14','#f0dc78',3.5)+'</g>'+path('M420 411v9 M420 434v9 M382 678v9 M382 701v9','#e6d677',4)+['M461 434H445 M451 428L445 434L451 440','M442 687H426 M432 681L426 687L432 693'].map(d=>path(d,'#102e33',6)+path(d,'#e6d677',3,'data-site-entrance="true"')).join('');
  const routePaths={
    '1':'M236 435 L273 363 H352 V175 H270 V168',
    '2':'M236 435 L273 363 H352 V175 H270 V182',
    '3':'M236 435 L273 363 V356',
    '4':'M236 435 L243 491 V497',
    '5':'M236 435 L284 425 L325 491 V694 H277 L290 671',
    '6':'M236 435 L284 425 L325 491 V694 H277 L265 720 L250 737',
    // 7 uses the marked access to the 6/7 pair; no unmarked gate is added.
    '7':'M236 435 L284 425 L325 491 V694 H277 L265 720 L250 737'
  };
  const arrow=(id,d)=>path(d,'#d2ed46',6,'data-arrow-to="'+id+'" marker-end="url(#ntc-site-arrow)"');
  let routes=targets.filter(id=>!id.startsWith('H')).map(id=>arrow(id,routePaths[id])).join('');
  const halls=targets.filter(id=>id.startsWith('H'));
  if(halls.length){
    // End the external route at the approved hall door. The selected indoor
    // court is indicated separately, not by an invented interior walking path.
    routes+=arrow('hall','M236 435 L284 425 L325 491 V694 H382 L408 690 L404 741 L360 870');
    routes+=halls.map(id=>arrow(id,'M'+(id==='H1'?327.5:234.5)+' 942v8')).join('');
  }
  const origin='<g data-display-origin="clubhouse-right"><circle cx="236" cy="435" r="8" fill="#f2e65c" stroke="#183e40" stroke-width="2"/>'+path('M236 423V408m-5 5 5-5 5 5','#f2e65c',2)+path('M228 435H212','#f2e65c',1.5)+label(208,429,'ClubDisplay',10,'#f2e65c',750,'end')+label(208,441,tr('Ihr seid hier','You are here'),9,'#f2e65c',650,'end')+'</g>';
  return '<svg class="ntc-site-map ntc-site-map-v09" viewBox="35 65 480 1135" role="img" aria-label="'+esc(tr('NTC 93 Lageplan mit neun Plätzen und eingezeichneten Zugängen','NTC 93 site map with nine courts and marked access points'))+'"><defs><marker id="ntc-site-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5 0 10Z" fill="#d2ed46"/></marker></defs>'+base+Object.keys(positions).map(court).join('')+boundaries+ways+gates+'<g class="site-route">'+routes+'</g>'+origin+'</svg>';
}
function matchGreetingView(key){
  const m=greetingMatches.get(key);
  return m?matchGreetingMarkup(m,fixtureAssignedCourts(m)):'';
}
function matchGreetingMarkup(m,courts){
  const identity=teamAndLeague(m);
  const time=new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(m.date));
  const hall=typeof hallProfile!=='undefined'&&hallProfile;
  if(hall)courts=courts.filter(n=>/^H[12]$/.test(String(n)));
  const siteMap=!hall&&(pilot||typeof demoBasic==='undefined'||!demoBasic)&&courts.some(n=>((typeof demoEditionHost!=='undefined'&&demoEditionHost)?/^(?:[1-9]|10|H[1-4])$/:/^(?:[1-7]|H[12])$/).test(String(n)));
  const courtList=courts.length?'<div class="greeting-courts">'+courts.map(n=>'<div class="greeting-court"><svg viewBox="0 0 120 68" aria-hidden="true"><rect x="1" y="1" width="118" height="66" rx="8" fill="#96603e"/><g fill="none" stroke="#fff" stroke-width="1.4"><rect x="8" y="8" width="104" height="52"/><path d="M8 16h104M8 52h104M32 16v36M88 16v36M32 34h56M60 4v60"/></g><circle cx="60" cy="34" r="18" fill="#073538"/><text x="60" y="35" dominant-baseline="middle" text-anchor="middle" font-size="24" font-weight="800" fill="#fff">'+esc(n)+'</text></svg><strong>'+esc(fixtureCourtLabel(n))+'</strong></div>').join('')+'</div>':'<p class="greeting-unassigned">'+tr('Platzzuordnung noch nicht verfügbar','Court assignment not yet available')+'</p>';
  const greeting='<div class="greeting-hero"><div class="greeting-kicker"><span>'+tr('HEIMSPIEL','HOME MATCH')+'</span><span>'+esc(time)+(lang==='de'?' Uhr':'')+'</span></div><div class="greeting-welcome">'+((pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase))?tr('Herzlich willkommen beim NTC 93!','Welcome to NTC 93!'):tr('Herzlich willkommen im Demo-Club!','Welcome to the demo club!'))+'</div><div class="greeting-category">'+esc(identity.team)+(identity.league?' · '+esc(identity.league):'')+'</div><div class="greeting-pair"><div class="greeting-home"><small>'+tr('Heim','Home')+'</small><strong>'+esc(shortClub(m.home))+'</strong></div><div class="greeting-versus">–</div><div class="greeting-away"><small>'+tr('Gast','Away')+'</small><strong>'+esc(shortClub(m.away))+'</strong></div></div><div class="greeting-assignment"><h2>'+tr('Eure Plätze','Your courts')+'</h2>'+courtList+'</div><p class="greeting-farewell">'+tr('Wir wünschen euch ein schönes und faires Match!','Have a great and fair match!')+'</p></div>';
  if(!siteMap)return greeting;
  const labels=courts.map(n=>'<span>'+esc(fixtureCourtLabel(n))+'</span>').join('');
  const summary='<div class="greeting-court-summary">'+labels+'</div>';
  return '<div class="ntc-greeting-layout">'+greeting.replace(courtList,summary)+'<aside class="ntc-greeting-map"><h2>'+(pilot?tr('Eure Plätze auf der Anlage','Your courts on site'):tr('Lageplan · Beispielanlage','Site map · Sample club'))+'</h2>'+ntcCourtMap(courts,Date.parse(m.date),!pilot)+'<p>'+(pilot?tr('Schematische Orientierung','Schematic orientation'):tr('Fiktive Platzzuordnung · individuelle Vereinspläne möglich','Fictional court assignment · custom club maps possible'))+'</p></aside></div>';
}
function teamAndLeague(m){
  const full=String(m.league??'').trim();
  const match=full.match(/^(U\d{1,2}\s*[mw]?|[DH](?:\s*\d{2})?[mw]?|Mid|Mixed)(?=\s|$)\s*(.*)$/iu);
  const own=shortClub(m.isHome?m.home:m.away);
  const suffix=own.match(/^NTC 93\s+(.+)$/u)?.[1]??'';
  if(!match)return {team:own,league:full};
  const key=match[1].replace(/\s+/g,'').toUpperCase();
  let team=match[1];
  if(/^H(?:\d{2})?$/.test(key))team=tr('Herren','Men')+(key.length>1?' '+key.slice(1):'');
  else if(/^D(?:\d{2})?$/.test(key))team=tr('Damen','Women')+(key.length>1&&key.slice(1)!=='00'?' '+key.slice(1):'');
  else if(/^U\d+[MW]?$/.test(key))team=key.replace(/M$/,' m').replace(/W$/,' w');
  else if(key==='MID'||key==='MIXED')team='Mixed';
  return {team:team+(suffix?' '+suffix:''),league:match[2]||full};
}
// Only explicitly supplied court numbers; never guess an assignment.
function fixtureCourtNumbers(raw){
  const parts=Array.isArray(raw)?raw:typeof raw==='string'?raw.split(/[,;\/]/):[];
  const numbers=[];
  for(const item of parts){
    const value=String(item).trim().replace(/^(?:Platz|Court)\s+/i,'');
    if(((typeof demoEditionHost!=='undefined'&&demoEditionHost)?/^H[1-4]$/i:/^H[12]$/i).test(value)){numbers.push(value.toUpperCase());continue;}
    if(/^\d{1,3}$/.test(value)){numbers.push(value);continue;}
    const range=value.match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
    if(range&&Number(range[2])>=Number(range[1])&&Number(range[2])-Number(range[1])<=20){
      for(let n=Number(range[1]);n<=Number(range[2]);n++)numbers.push(String(n));
    }
  }
  return [...new Set(numbers)];
}
function matchView(){
  const passiveFilter=arguments[0];
  const info=view==='info', filter=passiveFilter||(info?'home':matchFilter),d=typeof hallProfile!=='undefined'&&hallProfile&&filter==='home'?hallLeague(leagueData):leagueData;
  const headings={home:typeof hallProfile!=='undefined'&&hallProfile?tr('Nächste Hallenheimspiele','Upcoming indoor home matches'):tr('Nächste Heimspiele','Upcoming home matches'),away:tr('Nächste Auswärtsspiele','Upcoming away matches'),all:tr('Alle kommenden Spiele','All upcoming matches'),results:tr('Letzte Ergebnisse','Recent results'),...(!info?{standings:tr('Mannschaftstabellen','Team standings')}:{})};
  const tabs=info?'':'<div class="tabs">'+Object.keys(headings).map(k=>'<button data-action="match:'+k+'" aria-pressed="'+(k===filter)+'">'+({home:tr('Heim','Home'),away:tr('Auswärts','Away'),all:tr('Alle','All'),results:tr('Ergebnisse','Results'),standings:tr('Tabellen','Standings')}[k])+'</button>').join('')+'</div>';
  const title='<div class="match-heading"><h1>'+headings[filter]+'</h1>'+tabs+((pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase)||(typeof demoEditionHost!=='undefined'&&demoEditionHost&&!demoBasic))&&!info?'<button type="button" class="primary" data-action="nuscore-demo">'+(pilot?'nuScore 2.0':'nuScore 2.0 · Demo')+'</button>':'')+'</div>';
  if(filter==='standings'&&!info)return title+standingsView();
  if(!d)return title+'<div class="panel"><p>'+tr('nuLiga-Daten werden geladen …','Loading nuLiga data …')+'</p></div>';
  const source='<p class="match-source">'+(pilot?tr('Quelle: nuLiga · TVBB','Source: nuLiga · TVBB'):tr('Fiktive Begegnungen · TENNILO-Demo','Fictional fixtures · TENNILO demo'))+(d.fetchedAt?' · '+tr('Stand ','Updated ')+esc(new Date(d.fetchedAt*1000).toLocaleString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})):'')+''+'</p>';
  if(d.status==='unavailable')return title+'<div class="panel"><p>'+tr('nuLiga momentan nicht verfügbar.','nuLiga currently unavailable.')+'</p></div>'+source;
  const warning=d.status==='stale'?'<p class="message">'+tr('Zwischengespeicherte Daten – Aktualisierung fehlgeschlagen.','Cached data – refresh failed.')+'</p>':'';
  const now=+new Date();
  let rows=d.matches.filter(m=>fixtureInFilter(m,filter,now));
  if(filter==='results')rows.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  if(!rows.length)return title+warning+'<div class="panel"><p>'+tr('Keine passenden Begegnungen im von nuLiga gelieferten Zeitraum.','No matching fixtures in the period supplied by nuLiga.')+'</p>'+(d.range?'<p>'+esc(d.range.from)+' – '+esc(d.range.to)+'</p>':'')+'</div>'+source;
  const cards=rows.map(m=>fixtureMatchCard(m)).join('');
  const pagination='<div class="actions match-pages"><button data-action="match-prev" aria-label="'+tr('Vorherige Seite','Previous page')+'">‹</button><span class="match-page-number"></span><button data-action="match-next" aria-label="'+tr('Nächste Seite','Next page')+'">›</button></div>';
  return title+warning+'<div class="fixture-list">'+cards+'</div>'+pagination+source;
}
function fixtureMatchCard(m){
  const when=new Date(m.date),locale=lang==='de'?'de-DE':'en-GB',zone='Europe/Berlin';
  const weekday=when.toLocaleDateString(locale,{timeZone:zone,weekday:'long'});
  const dayLabel=when.toLocaleDateString(locale,{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric'});
  const timeLabel=when.toLocaleTimeString(locale,{timeZone:zone,hour:'2-digit',minute:'2-digit'});
  const identity=teamAndLeague(m);
  const venueLabel=typeof m.venue==='string'?m.venue.trim():'';
  const courtNumbers=fixtureAssignedCourts(m);
  const courtStrip='<div class="fixture-court-strip'+(!m.isHome?' fixture-away-strip':'')+'" aria-label="'+(m.isHome?tr('Plätze','Courts'):tr('Auswärtsspiel','Away match'))+'">'+(!m.isHome?'<span class="fixture-away-label">'+tr('Auswärts','Away')+'</span>':courtNumbers.length?courtNumbers.map(n=>'<span class="fixture-court-icon" aria-label="'+esc(fixtureCourtLabel(n))+'"><svg viewBox="0 0 36 22" aria-hidden="true"><rect x="1" y="1" width="34" height="20" rx="3" fill="currentColor"/><path d="M5 4H31V18H5Z M18 4V18 M5 7H31 M5 15H31 M11 7V15 M25 7V15" fill="none" stroke="var(--court-icon-ink)" stroke-width=".8"/><rect x="10" y="3" width="16" height="16" rx="2" fill="currentColor"/><text x="18" y="15" text-anchor="middle" font-size="'+(n.length>2?'8':'13')+'" font-weight="800" fill="var(--court-icon-ink)">'+esc(n)+'</text></svg></span>').join(''):'<span class="fixture-court-unknown">'+tr('Plätze','Courts')+'<strong>–</strong></span>')+'</div>';
  const showVenue=venueLabel&&(!m.isHome||venueLabel.toLocaleLowerCase('de-DE')!=='neuenhagen');
  const meta=showVenue?'<div class="fixture-venue"><span>'+tr('Halle','Indoor venue')+'</span><strong>'+esc(venueLabel)+'</strong></div>':'';
  const infoReport=typeof pilot!=='undefined'&&(pilot||m.demoDetails)&&(m.score||fixturePartial(m))&&m.report&&/^\d{1,12}$/.test(m.report.id)?' data-info-report="'+esc(m.report.id)+'"':'';
  return '<article class="fixture-card"'+infoReport+'><time class="fixture-date-block" datetime="'+esc(m.date)+'"><span class="fixture-weekday">'+esc(weekday)+'</span><strong class="fixture-day">'+esc(dayLabel)+'</strong><span class="fixture-time">'+esc(timeLabel)+(lang==='de'?' Uhr':'')+'</span></time>'+courtStrip+'<div class="fixture-content fixture-match-content"><div class="fixture-match-main"><span class="fixture-identity">'+esc(identity.team)+'</span><div class="fixture-pair"><strong class="fixture-team '+(m.isHome?'fixture-own':'')+'">'+esc(shortClub(m.home))+'</strong><span class="fixture-versus">–</span><strong class="fixture-team '+(!m.isHome?'fixture-own':'')+'">'+esc(shortClub(m.away))+'</strong></div></div><div class="fixture-match-meta">'+(identity.league?'<span class="fixture-league">'+esc(identity.league)+'</span>':'')+meta+(fixturePartial(m)&&(m.status==='interrupted'||fixtureContinuation(m)||Date.now()>=Date.parse(m.date)+6*3600000)?'<div class="fixture-continuation"><span>'+tr('Nachholtermin','Continuation')+'</span><strong>'+esc(fixtureContinuation(m)||tr('Noch offen','Not yet scheduled'))+'</strong></div>':'')+'</div></div>'+fixtureStatusMarkup(m)+'</article>';
}
function fixtureCalendarDay(value){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
  const get=k=>Number(parts.find(p=>p.type===k)?.value);
  return Date.UTC(get('year'),get('month')-1,get('day'))/86400000;
}
function fixtureInFilter(m,filter,now=Date.now()){
  const start=Date.parse(m.date);
  if(!Number.isFinite(start)||m.cancelled===true||m.cancelled==='true'||String(m.status||'').toLowerCase()==='cancelled')return false;
  const partial=fixturePartial(m);
  if(partial){
    if(filter==='results')return true;
    const next=Date.parse(m.rescheduled_at??'');
    return Number.isFinite(next)&&next+6*3600000>now&&(filter==='all'||(filter==='home'?m.isHome:!m.isHome));
  }
  const finished=!!m.score||now>=start+6*3600000;
  return filter==='results'?finished:!finished&&(filter==='all'||(filter==='home'?m.isHome:!m.isHome));
}
function fixturePartial(m){return ['interrupted','in_progress'].includes(m.status);}
function fixtureContinuation(m){
  const at=Date.parse(m.rescheduled_at??'');
  const locale=lang==='de'?'de-DE':'en-GB',timeZone='Europe/Berlin';
  if(Number.isFinite(at))return new Date(at).toLocaleString(locale,{timeZone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+(lang==='de'?' Uhr':'');
  if(typeof m.rescheduled_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(m.rescheduled_date))return new Date(m.rescheduled_date+'T12:00:00Z').toLocaleDateString(locale,{timeZone,day:'2-digit',month:'2-digit',year:'numeric'});
  return '';
}
function fixtureNewResult(m,now=Date.now()){
  const first=Date.parse(m.result_first_seen??'');
  return !!m.score&&Number.isFinite(first)&&first<=now&&now-first<48*3600000;
}
function fixtureStatus(start,now=Date.now()){
  const when=Date.parse(start);
  if(!Number.isFinite(when))return {kind:'pending',label:tr('Spielbeginn','Start'),value:tr('Unbekannt','Unknown')};
  const days=fixtureCalendarDay(when)-fixtureCalendarDay(now);
  const remaining=when-now;
  if(remaining<=0){
    if(now<when+6*3600000)return {kind:'running',label:tr('Nach Zeitplan','Scheduled status'),value:tr('Läuft gerade','In progress')};
    return {kind:'pending',label:tr('Beendet','Finished'),value:tr('Ergebnis offen','Result pending')};
  }
  if(remaining<=3600000){
    const min=Math.ceil(remaining/60000);
    return {kind:'upcoming',label:tr('Spielbeginn','Start'),value:tr('In '+min+' Min.','In '+min+' min')};
  }
  return {kind:'upcoming',label:tr('Spielbeginn','Start'),value:days===0?tr('Heute','Today'):days===1?tr('Morgen','Tomorrow'):tr('In '+days+' Tagen','In '+days+' days')};
}
function fixtureStatusMarkup(m){
  if(m.score||fixturePartial(m)){
    const partial=fixturePartial(m),score=partial?(m.interim_score??'–'):m.score;
    const label=partial?tr('Zwischenstand','Interim score'):tr('Ergebnis','Result');
    const state=partial?'<small class="fixture-interim-label">'+(m.status==='interrupted'?tr('Unterbrochen','Interrupted'):tr('Noch nicht beendet','Not finished'))+'</small>':'';
    const fresh=!partial&&fixtureNewResult(m,+new Date());
    const badge=fresh?'<small class="fixture-new" data-result-first-seen="'+esc(m.result_first_seen)+'">'+tr('NEU','NEW')+'</small>':'';
    const detail=typeof pilot!=='undefined'&&(pilot||!!m.demoDetails)&&typeof view!=='undefined'&&view==='teams'&&m.report&&/^\d{1,12}$/.test(m.report.id);
    // Scores are published in home/away order; the colour is always club-relative.
    const pair=!partial&&String(score).match(/^(\d+)\s*:\s*(\d+)$/);
    const difference=pair&&(m.isHome===true||m.isHome===false)?(Number(pair[1])-Number(pair[2]))*(m.isHome?1:-1):0;
    const resultClass=partial?' fixture-interim':difference>0?' fixture-result-win':difference<0?' fixture-result-loss':'';
    const contents='<span'+(partial?' class="fixture-interim-heading"':'')+'>'+label+'</span><strong class="fixture-result-value">'+esc(score)+'</strong>'+state+badge;
    return detail?'<button type="button" class="fixture-result fixture-report-button'+resultClass+'" data-action="match-report:'+esc(m.report.id)+'" aria-label="'+esc(tr('Einzel- und Doppelergebnisse öffnen','Open singles and doubles results'))+'">'+contents+'<small>Matches ↗</small></button>':'<div class="fixture-result'+resultClass+'">'+contents+'</div>';
  }
  const status=fixtureStatus(m.date,+new Date());
  return '<div class="fixture-result fixture-status fixture-status-'+status.kind+'" data-match-start="'+esc(m.date)+'"><span>'+esc(status.label)+'</span><strong>'+esc(status.value)+'</strong></div>';
}
function refreshFixtureStatuses(now=Date.now()){
  const active=view==='info'?smartScreenKey(screens[slide]):view;
  if(active!=='teams'&&active!=='results'&&!active.startsWith('weekend:'))return;
  const filter=active==='results'?'results':active==='teams'?(view==='info'?'home':matchFilter):null;
  if(filter==='standings'){syncStandingPriority(now);return;}
  if(filter){
    const expected=(leagueData?.matches||[]).filter(m=>fixtureInFilter(m,filter,now));
    const rendered=document.querySelectorAll('#screen .fixture-list .fixture-card');
    if(expected.length!==rendered.length||[...rendered].some(el=>{const start=el.querySelector('[data-match-start]');return start&&((filter==='results')!==(fixtureStatus(start.dataset.matchStart,now).kind==='pending'));})){render();return;}
  }
  for(const badge of document.querySelectorAll('[data-result-first-seen]'))if(!fixtureNewResult({score:true,result_first_seen:badge.dataset.resultFirstSeen},now))badge.remove();
  for(const el of document.querySelectorAll('[data-match-start]')){
    const status=fixtureStatus(el.dataset.matchStart,now);
    const label=el.querySelector('span'),value=el.querySelector('strong');
    if(label.textContent!==status.label)label.textContent=status.label;
    if(value.textContent!==status.value)value.textContent=status.value;
    el.classList.toggle('fixture-status-running',status.kind==='running');
    el.classList.toggle('fixture-status-upcoming',status.kind==='upcoming');
    el.classList.toggle('fixture-status-pending',status.kind==='pending');
  }
}
async function refreshLeague(){
  if(!pilot){leagueData=demoLeague();syncMatchGreetings();if(view==='teams'||(view==='info'&&(['teams','results'].includes(smartScreenKey(screens[slide]))||smartScreenKey(screens[slide]).startsWith('weekend:'))))render();return;}
  if(fetching)return;fetching=true;
  try{
    const response=await fetch('nuliga.php',{cache:'no-store',signal:cdFetchTimeout(25000)});
    if(!response.ok)throw Error('HTTP');
    const data=await response.json();
    if(!Array.isArray(data.matches)||!['ok','stale','unavailable'].includes(data.status))throw Error('invalid feed');
    leagueData=data;
  }catch{leagueData=leagueData&&leagueData.status!=='unavailable'?{...leagueData,status:'stale'}:{status:'unavailable',matches:[]};}
  finally{fetching=false;syncMatchGreetings();if(view==='teams'||(view==='info'&&(['teams','results'].includes(smartScreenKey(screens[slide]))||smartScreenKey(screens[slide]).startsWith('weekend:'))))render();}
}
setInterval(()=>{if(!nightActive)refreshLeague();},60000);
setInterval(()=>{if(!nightActive)refreshFixtureStatuses();},10000);
let eventData=null,eventPage=0,eventFetching=false;
function eventView(){
  const info=view==='info',d=eventData,title='<div class="match-heading"><h1>'+t().upcoming+'</h1></div>';
  const source='<p class="match-source">'+(pilot?tr('Quelle: NTC-Veranstaltungskalender','Source: NTC event calendar'):tr('Fiktive Termine · TENNILO-Demo','Fictional events · TENNILO demo'))+(d?.fetchedAt?' · '+tr('Stand ','Updated ')+esc(new Date(d.fetchedAt*1000).toLocaleString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})):'')+'</p>';
  if(!d)return title+'<div class="panel"><p>'+tr('Termine werden geladen …','Loading events …')+'</p></div>';
  if(d.status==='unavailable')return title+'<div class="panel"><p>'+tr('Vereinskalender momentan nicht verfügbar.','Club calendar currently unavailable.')+'</p></div>'+source;
  const warning=d.status==='stale'?'<p class="message">'+tr('Zwischengespeicherte Termine – Aktualisierung fehlgeschlagen.','Cached events – refresh failed.')+'</p>':'';
  const locale=lang==='de'?'de-DE':'en-GB', fmt=(s,options)=>new Date(s).toLocaleString(locale,{timeZone:'Europe/Berlin',...options});
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const val=k=>parts.find(p=>p.type===k)?.value;const today=val('year')+'-'+val('month')+'-'+val('day');
  const rows=d.events.filter(e=>e.end.slice(0,10)>=today);
  if(!rows.length)return title+warning+'<div class="panel"><p>'+tr('Keine kommenden Veranstaltungen im abgerufenen Zeitraum.','No upcoming events in the retrieved period.')+'</p>'+(d.to?'<p>'+tr('Zeitraum bis ','Period until ')+esc(d.to)+'</p>':'')+'</div>'+source;
  const cards=rows.map(e=>fixtureEventCard(e,info)).join('');
  const paging='<div class="actions match-pages"><button data-action="event-prev" aria-label="'+tr('Vorherige Seite','Previous page')+'">‹</button><span class="match-page-number"></span><button data-action="event-next" aria-label="'+tr('Nächste Seite','Next page')+'">›</button></div>';
  return title+warning+'<div class="fixture-list">'+cards+'</div>'+paging+source;
}
function eventVenueKind(venue){
  const v=String(venue||'').trim().toLowerCase();
  if(/restaurant|trattoria|due\s+fratelli|gastronom|gastro|bistro|café|cafe|gaststätte/.test(v))return 'gastro';
  if(/halle|indoor|sporthall/.test(v))return 'hall';
  if(/clubhaus|klubhaus|vereinsheim|clubhouse|club haus|klub haus/.test(v))return 'clubhouse';
  if(/anlage|außenpl|aussenpl|freipl|tennispl|sportpl|tennisclub|tennis club|tennis courts|outdoor|court|(?:^|\s)platz(?:\s|$)/.test(v))return 'court';
  return v?'other':'unknown';
}
function eventVenueTile(venue){
  const kind=eventVenueKind(venue);
  const icons={
    clubhouse:'<path d="M3 11 12 3l9 8M5 10v11h14V10M10 21v-7h4v7"/>',
    court:'<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M2.5 8h19m-19 8h19M8 8v8m8-8v8M8 12h8M12 5v14"/>',
    hall:'<path d="M2 9 12 3l10 6M4 8v13h16V8M8 21V12h8v9M8 15h8M8 18h8"/>',
    gastro:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M17 3c-3 3-3 7-3 10h4M18 3v18"/>',
    other:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    unknown:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M9 15h6"/>'
  };
  const labels={clubhouse:tr('Clubhaus','Clubhouse'),court:tr('Tennisanlage','Tennis courts'),hall:tr('Tennishalle','Indoor hall'),gastro:tr('Gastronomie','Restaurant'),other:tr('Veranstaltungsort','Event venue'),unknown:tr('Ort nicht angegeben','Venue not specified')};
  const label=String(venue||'').trim()||labels[kind];
  return '<div class="fixture-venue-tile" data-venue-kind="'+kind+'" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[kind]+'</svg></div>';
}
function eventShortVenue(venue){
  const value=String(venue||'').trim();
  if(!value)return '–';
  const parts=value.split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean);
  const name=parts[0]||value;
  if(/^(?:NTC(?:\s*93)?(?:\s*e\.?\s*v\.?)?|Neuenhagener Tennisclub(?:\s*93)?(?:\s*e\.?\s*v\.?)?)$/i.test(name))return 'NTC 93';
  if(/^(?:NTC\s*93|Neuenhagener Tennisclub(?:\s*93)?)\s+Hildesheimer\s+Straße/i.test(name))return 'NTC 93';
  const stripped=name.replace(/\s+\d{5}\s+.*$/,'').replace(/\s+(?:[\wäöüß-]+(?:straße|strasse|str\.|weg|allee|platz))\s+\d+[\w–-]*.*$/i,'').trim();
  if(/(?:straße|strasse|str\.|weg|allee|platz)\s+\d/i.test(stripped))return parts.length>1&&!/(?:straße|strasse|str\.|weg|allee|platz)\s+\d/i.test(parts[parts.length-1])?parts[parts.length-1].replace(/^\d{5}\s+/,''):tr('Externer Veranstaltungsort','External venue');
  return stripped||name;
}
function eventQrTarget(e){
  const fallback='https://neu.ntc93.de/termine/';
  if(!pilot)return {url:'https://clubdisplay.tennilo.de/demo.php?event=1',detail:false};
  const raw=typeof e.url==='string'?e.url.trim():'';
  try{
    const u=new URL(raw);
    if(u.protocol==='https:'&&['neu.ntc93.de','ntc93.de','www.ntc93.de','ntc93.com','www.ntc93.com'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&u.href.length<=134&&/^[\x00-\x7f]+$/.test(u.href))return {url:u.href,detail:true};
  }catch{}
  return {url:fallback,detail:false};
}
function fixtureEventCard(e,info){
  const locale=lang==='de'?'de-DE':'en-GB', fmt=(s,options)=>new Date(s).toLocaleString(locale,{timeZone:'Europe/Berlin',...options});
  const dayKey=s=>fmt(s,{year:'numeric',month:'2-digit',day:'2-digit'});
  const multi=dayKey(e.start)!==dayKey(e.end);
  const weekday=fmt(e.start,{weekday:'long'});
  const date=fmt(e.start,{day:'2-digit',month:'2-digit',year:'numeric'});
  const time=e.allDay?tr('Ganztägig','All day'):fmt(e.start,{hour:'2-digit',minute:'2-digit'})+(lang==='de'?' Uhr':'');
  const endTime=fmt(e.end,{hour:'2-digit',minute:'2-digit'});
  const endDate=fmt(e.end,{day:'2-digit',month:'2-digit',year:'numeric'});
  const dateBlock=multi?'<strong class="fixture-day">'+esc(date)+'</strong><span class="fixture-range-separator">'+tr('bis','to')+'</span><strong class="fixture-day">'+esc(endDate)+'</strong>':'<span class="fixture-weekday">'+esc(weekday)+'</span><strong class="fixture-day">'+esc(date)+'</strong>';
  const target=eventQrTarget(e);
  const label=target.detail?tr('Zum Termin','Event details'):pilot?tr('Termine','Events'):tr('Demo','Demo');
  const code='<div class="event-qr" data-event-url="'+esc(target.url)+'">'+partnerQrSvg(target.url,label)+'<small>'+esc(label)+'</small></div>';
  const period=e.allDay?tr('Ganztägig','All day'):fmt(e.start,{hour:'2-digit',minute:'2-digit'})+(e.endKnown===false?'':' – '+endTime)+(lang==='de'?' Uhr':'');
  const periodLabel=tr('Zeitraum','Time');
  const cell=(label,value)=>'<div class="event-meta-cell"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  return '<article class="fixture-card event-card event-card-qr"><time class="fixture-date-block'+(multi?' fixture-date-range':'')+'" datetime="'+esc(e.start)+'">'+dateBlock+(e.allDay?'':'<span class="fixture-time">'+esc(time)+'</span>')+'</time>'+eventVenueTile(e.venue)+'<div class="fixture-content event-content"><strong class="event-title">'+esc(e.title)+'</strong>'+(e.status&&e.status!=='Bestätigt'?'<small class="muted">'+esc(e.status)+'</small>':'')+'</div><div class="event-meta">'+cell(periodLabel,period)+cell(tr('Ort','Venue'),eventShortVenue(e.venue))+'</div>'+code+'</article>';
}
async function refreshEvents(){
  if(!pilot){
    const d=new Date((typeof ntcShowcase!=='undefined'&&ntcShowcase)?demoStart:Date.now());if(!(typeof ntcShowcase!=='undefined'&&ntcShowcase))d.setHours(17,0,0,0);
    const event=(title,offset,hours,venue)=>({title,venue,start:new Date(d.getTime()+offset*86400000).toISOString(),end:new Date(d.getTime()+offset*86400000+hours*3600000).toISOString()});
    eventData={status:'ok',events:[event((typeof ntcShowcase!=='undefined'&&ntcShowcase)?'Vereinsgeburtstag · Demo':'Clubabend (Demo)',0,3,tr('Clubhaus','Clubhouse')),event('Clubturnier (Demo)',2,4,tr('Tennisanlage','Tennis courts')),{...event('DEMO OPEN',75,8,tr('Tennisanlage','Tennis courts')),demo:true}]};
    syncMatchGreetings();if(view==='calendar'||(view==='info'&&(smartScreenKey(screens[slide])==='calendar'||smartScreenKey(screens[slide]).startsWith('weekend:'))))render();return;
  }
  if(eventFetching)return;eventFetching=true;
  try{const response=await fetch('events.php',{cache:'no-store',signal:cdFetchTimeout(45000)});if(!response.ok)throw Error('HTTP');const data=await response.json();if(!Array.isArray(data.events)||!['ok','stale','unavailable'].includes(data.status))throw Error('feed');eventData=data;}
  catch{eventData=eventData&&eventData.status!=='unavailable'?{...eventData,status:'stale'}:{status:'unavailable',events:[]};}
  finally{eventFetching=false;if(pilot&&nightActive){nightLastMinute=-1;syncNightMode();}syncMatchGreetings();if(view==='calendar'||(view==='info'&&(smartScreenKey(screens[slide])==='calendar'||smartScreenKey(screens[slide]).startsWith('weekend:'))))render();}
}
// The venue calendar remains active in rest mode so new events can wake the display.
setInterval(refreshEvents,300000);

function button(label,action,cls=''){return '<button type="button" class="'+cls+'" data-action="'+action+'">'+label+'</button>'}
function line(a,b){return '<div class="line"><strong>'+a+'</strong><span class="muted">'+b+'</span></div>'}
function panel(title,names,details){return '<div class="panel"><h2>'+title+'</h2>'+names.map((n,i)=>line(n,details[i])).join('')+'</div>'}
function hero(title,description,extra=''){return '<div class="hero"><div><h1>'+title+'</h1><p>'+description+'</p><div class="actions">'+button(t().start,'home','primary large')+'</div></div>'+extra+'</div>'}
let courtMode=hallProfile?'indoor':'widget',bookingExpanded=false;
function bookingExpandLabel(){
  return bookingExpanded?tr('Normale Ansicht','Normal view'):tr('Volle Höhe','Full height');
}
function interactiveCourtMode(){return courtMode==='widget';}
function bookingCanExpand(){return (pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase))&&view==='courts'&&(courtMode==='indoor'||courtMode==='widget');}
function syncBookingExpansion(){
  const active=bookingCanExpand();
  if(!active)bookingExpanded=false;
  document.body.classList.toggle('booking-expanded',active&&bookingExpanded);
  const control=$('booking-expand');
  if(control){
    control.setAttribute('aria-pressed',String(bookingExpanded));
    control.setAttribute('aria-label',bookingExpandLabel());
    control.title=bookingExpandLabel();
    control.querySelector('.booking-expand-label').textContent=bookingExpandLabel();
  }
  updateBookingIdle();
}
function updateBookingIdle(now=Date.now()){
  const control=$('booking-idle');
  if(!control)return;
  control.hidden=!bookingExpanded||!bookingCanExpand();
  if(control.hidden)return;
  const seconds=Math.max(0,Math.ceil((idle-(now-last))/1000));
  control.textContent=tr('Info in '+seconds+' s · Verlängern','Info in '+seconds+' s · Extend');
  control.classList.toggle('booking-idle-warning',seconds<=15);
}
function toggleBookingExpansion(){
  if(!bookingCanExpand())return;
  infoInput();
  bookingExpanded=!bookingExpanded;
  // Resize the existing iframe using CSS. Never rerender or replace the booking session.
  syncBookingExpansion();
}
const hallBookingUrl='https://ntc93v8.ebusy.de/court-module/3076';
function hallBookingQr(){
  if(!hallProfile)return '';
  const url=ntcShowcase?demoQrBase+'?hall-booking=demo':hallBookingUrl;
  return '<div class="hall-booking-qr" data-booking-url="'+esc(url)+'">'+partnerQrSvg(url,tr('QR-Code zur Hallenbuchung bei eBuSy','QR code for indoor court booking on eBuSy'))+'<div><strong>'+tr('Hallenplatz buchen','Book an indoor court')+'</strong><span>'+(ntcShowcase?tr('Beispiel-QR-Code · keine echte Buchung','Sample QR code · no real booking'):tr('QR-Code mit dem eigenen Smartphone scannen.','Scan the QR code with your own smartphone.'))+'</span></div></div>';
}
function ebusyView(){
  const head='<div class="booking-head"><h1>'+ (hallProfile?tr('Hallenbelegung','Indoor schedule'):tr('Plätze','Courts'))+'</h1>'+button(tr('Zurück','Back'),'home','primary')+(hallProfile?'':'<div class="court-switch" role="group" aria-label="'+tr('Platzbereich','Court area')+'"><button data-action="court-mode:widget" aria-pressed="'+(courtMode==='widget')+'">'+tr('Außenplätze buchen','Book outdoor courts')+'</button><button data-action="court-mode:indoor" aria-pressed="'+(courtMode==='indoor')+'">'+tr('Hallenplätze · Belegung','Indoor courts · Availability')+'</button></div>')+(bookingCanExpand()?'<button type="button" id="booking-expand" class="booking-expand-button" data-action="booking-expand" aria-pressed="'+bookingExpanded+'" aria-label="'+esc(bookingExpandLabel())+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="booking-expand-icon" d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path class="booking-collapse-icon" d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/></svg><span class="booking-expand-label">'+esc(bookingExpandLabel())+'</span></button><button type="button" id="booking-idle" data-action="booking-keepalive" hidden></button>':'')+'</div>';
  if(ntcShowcase&&hallProfile){
    const hours=occupancyHours();occupancyData=demoOccupancy(hours);
    return head+'<div class="hall-readonly showcase-hall-readonly"><div class="showcase-warning">'+tr('Hallenbelegung · Beispieldaten','Indoor schedule · sample data')+'</div><div class="hall-frame-wrap">'+hallCourtCards(hours)+'</div><div class="hall-toolbar"><span>'+tr('Nur Ansicht · Demo','View only · demo')+'</span>'+hallBookingQr()+'<button data-action="hall-refresh">'+tr('Belegungsplan aktualisieren','Refresh schedule')+'</button></div></div>';
  }
  if(courtMode==='widget')return head+'<iframe class="booking-frame booking-widget-frame" title="'+tr('Offizielles eBuSy-Buchungs-Widget','Official eBuSy booking widget')+'" src="booking-widget.php?lang='+lang+'" sandbox="allow-scripts allow-forms allow-same-origin" referrerpolicy="strict-origin-when-cross-origin"></iframe>';
  if(courtMode==='indoor')return head+'<div class="hall-readonly"><div class="hall-frame-wrap"><iframe class="booking-frame hall-frame" title="'+tr('Hallenbelegungsplan von eBuSy (nur Ansicht)','eBuSy indoor court schedule (view only)')+'" src="https://cd-ebusy.ntc93.de/embed/court-module/3076" sandbox="allow-scripts allow-same-origin" scrolling="yes" referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="hall-toolbar"><span>'+tr('Hallenbelegung · Nur Ansicht','Indoor court occupancy · View only')+'</span>'+hallBookingQr()+'<button data-action="hall-refresh">'+tr('Belegungsplan aktualisieren','Refresh schedule')+'</button></div></div>';
  return head;
}
function courtList(){return '<div class="grid">'+(demoEditionHost?Array.from({length:14},(_,i)=>i+1):[1,2,3,4]).map(i=>'<button class="tile" data-action="court:'+i+'" '+(i===2?'disabled':'')+'><strong>'+t().court+' '+i+'</strong><span class="'+(i===2?'occupied':'availability')+'">'+(i===2?t().busy:t().available)+'</span><small>'+t().slot+'</small></button>').join('')+'</div>'}

let weatherData=null,radarData=null,baseMapData=null,weatherBusy=false,radarBusy=false,lastRadarAttempt=0;
const weatherLabels={'clear-day':['Sonnig','Sunny','☀'],'clear-night':['Klar','Clear','☾'],'partly-cloudy-day':['Heiter','Partly cloudy','⛅'],'partly-cloudy-night':['Teils bewölkt','Partly cloudy','☾'],'cloudy':['Bewölkt','Cloudy','☁'],'fog':['Nebel','Fog','≋'],'rain':['Regen','Rain','🌧'],'sleet':['Schneeregen','Sleet','🌨'],'snow':['Schnee','Snow','❄'],'hail':['Hagel','Hail','🌨'],'thunderstorm':['Gewitter','Thunderstorm','ϟ'],'wind':['Windig','Windy','≋']};
function weatherLabel(icon){const p=weatherLabels[icon]||['Keine Angabe','Unknown','–'];return tr(p[0],p[1]);}
function weatherIcon(icon){return (weatherLabels[icon]||['','','–'])[2];}
function wxNum(value,unit=''){return typeof value==='number'&&Number.isFinite(value)?Math.round(value)+unit:'–';}
function wxTime(value){return typeof value==='number'?new Date(value*1000).toLocaleTimeString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'}):'–';}
function wxDay(value){return new Date(value+'T12:00:00').toLocaleDateString(lang==='de'?'de-DE':'en-GB',{weekday:'short',day:'numeric',month:'numeric'});}
function weatherActive(){return view==='weather'||(view==='info'&&smartScreenKey(screens[slide])==='weather');}
function headerWeatherSymbol(kind){
  const shapes={
    sunrise:'<path d="M2 18h20M4 21h16M6 18a6 6 0 0 1 12 0M12 2v6m-3-3 3-3 3 3M3 10l2 2m16-2-2 2"/>',
    sunset:'<path d="M2 18h20M4 21h16M6 18a6 6 0 0 1 12 0M12 2v6m-3-3 3 3 3-3M3 10l2 2m16-2-2 2"/>',
    wind:'<path d="M2 8h13a3 3 0 1 0-3-3M2 12h18a3 3 0 1 1-3 3M2 16h8a3 3 0 1 1-3 3"/>',
    rain:'<path d="M12 2c-2.5 4-7 8.8-7 13a7 7 0 1 0 14 0c0-4.2-4.5-9-7-13Z"/>'
  };
  return '<svg class="wx-head-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[kind]||'')+'</svg>';
}
// Decorative only: uses the same current-weather value as the header, never the rain probability.
function headerWeatherEffect(data,now=Date.now()){
  if(data?.status!=='ok'||!Number.isFinite(data.fetchedAt)||Math.abs(now/1000-data.fetchedAt)>1800)return '';
  const c=data.current;
  if(!c||!Number.isFinite(c.time)||Math.abs(now/1000-c.time)>10800)return '';
  const effects={'rain':'rain','sleet':'sleet','snow':'snow','hail':'hail','thunderstorm':'storm','fog':'fog','wind':'wind','clear-day':'sun','clear-night':'stars','partly-cloudy-day':'cloud','partly-cloudy-night':'cloud','cloudy':'cloud'};
  return Object.prototype.hasOwnProperty.call(effects,c.icon)?effects[c.icon]:'';
}
// Local sunrise/sunset controls the decorative sky, independently of precipitation.
function headerSky(data,now=Date.now()){
  const today=smartDate(now),day=data?.daily?.find(d=>d.date===today);
  const sun=day||data?.sun;
  const rise=sun?.sunrise,set=sun?.sunset,seconds=now/1000;
  if(Number.isFinite(rise)&&Number.isFinite(set)&&set>rise&&smartDate(rise*1000)===today&&smartDate(set*1000)===today){
    if(Math.abs(seconds-rise)<1800)return 'dawn';
    if(Math.abs(seconds-set)<1800)return 'dusk';
    return seconds>=rise&&seconds<set?'day':'night';
  }
  const effect=headerWeatherEffect(data,now);
  if(!effect)return '';
  const icon=data.current.icon;
  return icon.endsWith('-day')?'day':icon.endsWith('-night')?'night':'';
}
// Mean synodic cycle approximation; decorative phase, not moonrise or exact ephemeris.
function headerMoonPhase(now=Date.now()){
  const cycle=29.530588853*86400000;
  return ((now-Date.UTC(2000,0,6,18,14))%cycle+cycle)%cycle/cycle;
}
function headerMoonMarkup(phase){
  const angle=phase*2*Math.PI,cos=Math.cos(angle),waxing=phase<.5;
  const radius=Math.abs(cos)*24,outer=waxing?1:0,inner=waxing?(cos>=0?0:1):(cos>=0?1:0);
  const lit=(1-cos)/2;
  const path=lit<.001?'':lit>.999?'<circle cx="32" cy="32" r="24" fill="#e8efff"/>':'<path d="M32 8 A24 24 0 0 '+outer+' 32 56 '+(radius<.01?'L32 8':'A'+radius.toFixed(3)+' 24 0 0 '+inner+' 32 8')+' Z" fill="#e8efff"/>';
  return '<svg class="sky-moon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#192d47" stroke="#8ba6c2" stroke-width=".7"/>'+path+'</svg>';
}
function headerSkyMarkup(sky,effect,phase){
  if(!sky)return '';
  const visible=['sun','stars','cloud'].includes(effect);
  if(!visible)return '';
  const night=sky==='night';
  const cloudy=effect==='cloud';
  const celestial=night?headerMoonMarkup(phase):'<svg class="sky-sun" viewBox="0 0 80 80" aria-hidden="true"><g stroke="#ffdb83" stroke-width="2.5" stroke-linecap="round"><path d="M40 3v10m0 54v10M3 40h10m54 0h10M14 14l7 7m38 38 7 7M14 66l7-7m38-38 7-7"/></g><circle cx="40" cy="40" r="21" fill="#ffda82"/></svg>';
  return '<div class="sky-celestial'+(cloudy?' sky-veiled':'')+'">'+celestial+'</div>';
}
function headerSeasonEffect(now=Date.now()){
  const key=smartHoliday(now);
  return key==='holiday:christmas'?'christmas':key.startsWith('holiday:advent:')?'advent-'+key.slice(-1):'';
}
function headerBirthdayLabel(now=Date.now()){
  const age=(typeof ntcShowcase!=='undefined'&&ntcShowcase)?33:ntcBirthdayAge(now);
  return (pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase))&&age!==null?age+' '+tr(age===1?'Jahr':'Jahre',age===1?'year':'years')+' NTC 93':'';
}
// Fit to the actual grid cell, not the viewport: extra controls and decorations
// can change the available width independently of the screen resolution.
let brandFitFrame=0;
function fitNtcBrandTitle(){
  if(!ntcHost)return;
  cancelAnimationFrame(brandFitFrame);
  brandFitFrame=requestAnimationFrame(()=>{
    const title=$('ntc-brand-title');if(!title||!title.clientWidth)return;
    title.classList.remove('brand-title-stacked');title.style.removeProperty('font-size');
    const base=parseFloat(getComputedStyle(title).fontSize);
    if(title.scrollWidth>title.clientWidth){
      let size=Math.floor(base*title.clientWidth/title.scrollWidth*10)/10;
      if(size<15){
        title.classList.add('brand-title-stacked');
        size=Math.min(base,22);
      }
      title.style.fontSize=Math.max(9,size)+'px';
      for(let i=0;i<6&&title.scrollWidth>title.clientWidth;i++){
        size=Math.max(5,Math.floor(parseFloat(title.style.fontSize)*title.clientWidth/title.scrollWidth*10)/10-.1);
        title.style.fontSize=size+'px';
      }
    }
  });
}
function syncHeaderDecor(now=Date.now()){
  const header=document.querySelector('body > header'),layer=$('header-weather-effect'),season=$('header-season-effect');
  if(!header||!layer||!season)return;
  const effect=headerWeatherEffect(weatherData,now),festive=headerSeasonEffect(now);
  const candles=$('header-advent-candles'),advent=festive.startsWith('advent-')?Number(festive.slice(-1)):0;
  if(candles&&candles.dataset.count!==String(advent)){
    candles.dataset.count=String(advent);
    candles.hidden=!advent;
    candles.innerHTML=advent?adventCandles(advent):'';
    header.classList.toggle('has-advent-candles',!!advent);
  }
  const birthday=$('header-birthday'),birthdayLabel=headerBirthdayLabel(now);
  header.dataset.birthday=birthdayLabel?'true':'false';
  if(birthday){
    birthday.hidden=!birthdayLabel;
    const birthdayGreeting=tr('Alles Gute!','Happy birthday!');
    const birthdayCopy=birthdayLabel+'|'+birthdayGreeting;
    if(birthday.dataset.copy!==birthdayCopy){
      birthday.dataset.copy=birthdayCopy;
      birthday.innerHTML=birthdayLabel?'<strong>'+esc(birthdayLabel)+'</strong><small>'+esc(birthdayGreeting)+'</small>':'';
    }
  }
  const sky=headerSky(weatherData,now),phase=Math.round(headerMoonPhase(now)*96)/96;
  const skyKey=effect+'|'+sky+'|'+(sky==='night'?phase:'');
  header.dataset.sky=sky;
  if(header.dataset.skyKey!==skyKey){
    header.dataset.skyKey=skyKey;
    header.dataset.weatherEffect=effect;
    const count=({rain:38,sleet:32,snow:32,hail:25,storm:42,stars:36,wind:12})[effect]||0;
    layer.innerHTML='<div class="header-weather-particles">'+headerSkyMarkup(sky,effect,phase)+Array.from({length:count},(_,i)=>{
      const snow=effect==='snow'||(effect==='sleet'&&i%2===0);
      const kind=snow?'flake':effect==='hail'?'pellet':effect==='stars'?'star':effect==='wind'?'gust':'drop';
      return '<i class="'+kind+'" style="--x:'+((i*37+7)%100)+'%;--y:'+((i*19+5)%95)+'%;--delay:-'+((i*17)%90/10)+'s;--duration:'+(snow?4+i%5:effect==='stars'?5+i%4:1.6+i%4*.45)+'s;--size:'+(3+i%5)+'px"></i>';
    }).join('')+'</div>';
  }
  fitNtcBrandTitle();
  if(header.dataset.seasonEffect!==festive){
    header.dataset.seasonEffect=festive;
    season.innerHTML=festive?Array.from({length:12},(_,i)=>'<i style="--x:'+((i+0.5)*100/12)+'%;--tone:'+(i%3===0?'#ead9a1':i%3===1?'#e7b45e':'#c4d2a4')+'"></i>').join(''):'';
  }
}
function renderWeatherHeader(){
  syncHeaderDecor();
  const w=weatherData,c=w?.current,s=w?.sun,day=w?.daily?.[0];
  const upcoming=w?.hourly?.find(x=>x.time>=Date.now()/1000);
  const item=(kind,label,value)=>'<span class="wx-head-item">'+headerWeatherSymbol(kind)+'<span><small>'+label+'</small><b>'+value+'</b></span></span>';
  const condition=w?.status==='stale'?tr('Ältere Daten','Cached data'):c?weatherLabel(c.icon):tr('Wetter','Weather');
  $('weather-head').innerHTML='<span class="wx-head-main"><span class="wx-head-icon" aria-hidden="true">'+esc(weatherIcon(c?.icon))+'</span><span class="wx-head-summary"><strong>'+wxNum(c?.temperature,'°C')+'</strong><small>'+esc(condition)+'</small></span></span><span class="wx-head-range"><small>'+tr('Heute','Today')+'</small><b>'+wxNum(day?.min,'°')+' / '+wxNum(day?.max,'°')+'</b></span><span class="wx-head-extra">'+item('wind',tr('Wind','Wind'),wxNum(c?.wind,' km/h'))+item('rain',tr('Regen (nächste Std.)','Rain (next hour)'),wxNum(upcoming?.chance,'%'))+'</span><span class="wx-head-sun">'+item('sunrise',tr('Aufgang','Sunrise'),wxTime(s?.sunrise))+item('sunset',tr('Untergang','Sunset'),wxTime(s?.sunset))+'</span>';
  $('weather-head').title=(typeof demoBasic!=='undefined'&&demoBasic)?tr('Aktuelles Wetter Neuenhagen','Current weather in Neuenhagen'):tr('Wetter Neuenhagen – Details öffnen','Neuenhagen weather – details');
  $('weather-head').setAttribute('aria-label',(demoBasic?tr('Aktuelles Wetter','Current weather'):tr('Wetterdetails öffnen','Open weather details'))+' · '+wxNum(c?.temperature,'°C')+' · '+condition);
}
async function refreshWeather(){
  if(weatherBusy)return;weatherBusy=true;
  try{const r=await fetch('weather.php',{cache:'no-store',signal:cdFetchTimeout(35000)});if(!r.ok)throw Error();weatherData=await r.json();}
  catch{if(weatherData?.fetchedAt&&Date.now()/1000-weatherData.fetchedAt<10800)weatherData.status='stale';else weatherData={status:'unavailable'};}
  finally{if(typeof ntcShowcase!=='undefined'&&ntcShowcase&&(!weatherData?.current||weatherData.status==='unavailable'))weatherData=showcaseWeather();weatherBusy=false;renderWeatherHeader();if(weatherActive()&&!$('admin-dialog').open)render();}
}
async function refreshRadar(){
  if(radarBusy||Date.now()-lastRadarAttempt<300000)return;
  radarBusy=true;lastRadarAttempt=Date.now();
  async function request(kind){const r=await fetch('weather.php?'+kind+'=1',{cache:'no-store',signal:cdFetchTimeout(40000)});if(!r.ok)throw Error();return r.json();}
  const results=await Promise.allSettled([request('radar'),baseMapData?.image&&Date.now()/1000-baseMapData.fetchedAt<86400?Promise.resolve(baseMapData):request('basemap')]);
  if(results[0].status==='fulfilled')radarData=results[0].value;
  else if(radarData?.fetchedAt&&Date.now()/1000-radarData.fetchedAt<1800)radarData.status='stale';else radarData={status:'unavailable'};
  if(results[1].status==='fulfilled')baseMapData=results[1].value;
  else if(!baseMapData?.image)baseMapData={status:'unavailable'};
  radarBusy=false;if(weatherActive()&&!$('admin-dialog').open)render();
}
function inspectRadarImage(){
  const img=$('wx-radar-overlay'),note=$('wx-radar-note');if(!img||!note)return;
  const check=()=>{
    if(!img.naturalWidth||!img.naturalHeight)return;
    try{
      const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
      const data=ctx.getImageData(0,0,c.width,c.height).data;
      let visible=false;
      for(let i=3;i<data.length;i+=4){if(data[i]>0){visible=true;break;}}
      if(!visible)note.textContent=tr('In diesem Radarbild sind keine Niederschlagsechos sichtbar.','No precipitation echoes are visible in this radar image.');
    }catch{}
  };
  img.addEventListener('load',check,{once:true});
  if(img.complete)check();
}
let weatherPage='all';
function weatherView(){
  const w=weatherData,c=w?.current,s=w?.sun,d=w?.daily||[],h=w?.hourly||[];
  const head='<div class="wx-title"><h1>'+tr('Wetter','Weather')+'</h1><span>Neuenhagen bei Berlin</span><div class="wx-pages" role="group" aria-label="'+tr('Wetteransichten','Weather views')+'">'+[['all',tr('Übersicht','Overview')],['now',tr('Aktuell','Current')],['hours',tr('12 Stunden','12 hours')],['days',tr('7 Tage','7 days')],['radar',tr('Radar','Radar')]].map(([k,label])=>'<button data-action="weather-page:'+k+'" aria-pressed="'+(weatherPage===k)+'">'+label+'</button>').join('')+'</div></div>';
  const source='<p class="match-source">'+((typeof ntcShowcase!=='undefined'&&ntcShowcase)&&w?.sample?tr('Fiktive Wetter-Beispieldaten','Fictional weather sample'):tr('Quelle: Deutscher Wetterdienst · über Bright Sky · Sonnenzeiten berechnet','Source: German Weather Service · via Bright Sky · calculated solar times'))+(w?.fetchedAt?' · '+tr('Abruf','Fetched')+' '+wxTime(w.fetchedAt):'')+'</p>';
  if(!w||w.status==='unavailable')return head+'<div class="panel">'+tr(w?'Wetterdaten derzeit nicht verfügbar.':'Wetterdaten werden geladen …',w?'Weather currently unavailable.':'Loading weather …')+'</div>'+source;
  const warn=w.status==='stale'?'<p class="message">'+tr('Zwischengespeicherte Wetterdaten – Aktualisierung fehlgeschlagen.','Cached weather – update failed.')+'</p>':'';
  const current='<div class="panel wx-current"><div class="wx-now"><span class="wx-large-icon">'+esc(weatherIcon(c?.icon))+'</span><div><strong>'+wxNum(c?.temperature,'°C')+'</strong><p>'+esc(weatherLabel(c?.icon))+'</p><small>'+tr(w.observed?'Stationsmessung':'Modellwert',w.observed?'Station observation':'Model estimate')+' · '+wxTime(c?.time)+'</small></div></div><div class="wx-metrics"><div><span>'+tr('Wind','Wind')+'</span><strong>'+wxNum(c?.wind,' km/h')+'</strong></div><div><span>'+tr('Böen','Gusts')+'</span><strong>'+wxNum(c?.gust,' km/h')+'</strong></div><div><span>'+tr('Luftfeuchte','Humidity')+'</span><strong>'+wxNum(c?.humidity,'%')+'</strong></div><div><span>'+tr('Sonnenaufgang','Sunrise')+'</span><strong>↑ '+wxTime(s?.sunrise)+'</strong></div><div><span>'+tr('Sonnenuntergang','Sunset')+'</span><strong>↓ '+wxTime(s?.sunset)+'</strong></div></div></div>';
  const hourly='<section class="panel wx-hours"><h2>'+tr('Nächste 12 Stunden','Next 12 hours')+'</h2><div class="wx-hour-list">'+h.slice(0,12).map(x=>'<div class="wx-hour"><small>'+wxTime(x.time)+'</small><span class="wx-symbol" title="'+esc(weatherLabel(x.icon))+'">'+esc(weatherIcon(x.icon))+'</span><strong>'+wxNum(x.temperature,'°')+'</strong><span class="wx-rain">'+wxNum(x.chance,'%')+'</span></div>').join('')+'</div><small>'+tr('Niederschlagswahrscheinlichkeit in %','Precipitation probability in %')+'</small></section>';
  const daily='<section class="panel wx-daily"><h2>'+tr('7-Tage-Vorhersage','7-day forecast')+'</h2><div class="wx-day-list">'+d.map(x=>'<div class="wx-day"><strong>'+esc(wxDay(x.date))+'</strong><span class="wx-symbol" title="'+esc(weatherLabel(x.icon))+'">'+esc(weatherIcon(x.icon))+'</span><span>'+wxNum(x.min,'°')+' / <b>'+wxNum(x.max,'°')+'</b></span><span class="wx-rain">'+wxNum(x.chance,'%')+'</span></div>').join('')+'</div><small>'+tr('Tagesminimum / -maximum · maximale stündliche Niederschlagswahrscheinlichkeit','Daily min / max · maximum hourly precipitation probability')+'</small></section>';
  const r=radarData,b=baseMapData;
  const pngOk=x=>typeof x?.image==='string'&&x.image.length>0&&/^[A-Za-z0-9+/=]+$/.test(x.image);
  const radarOk=pngOk(r),mapOk=pngOk(b);
  const map=mapOk?'<div class="wx-radar-map"><img class="wx-radar-base" alt="'+tr('Amtliche Karte Berlin-Brandenburg','Official Berlin-Brandenburg map')+'" src="data:image/png;base64,'+b.image+'">'+(radarOk?'<img id="wx-radar-overlay" class="wx-radar-overlay" alt="'+tr('DWD-Niederschlagsradar','DWD precipitation radar')+'" src="data:image/png;base64,'+r.image+'">':'')+'<span class="wx-radar-marker"><i></i>Neuenhagen</span></div>':'<div class="wx-radar-empty">'+tr(b?'Grundkarte derzeit nicht verfügbar.':'Karte wird geladen …',b?'Base map currently unavailable.':'Loading map …')+'</div>';
  const credits=mapOk?'<small class="wx-attribution">© GeoBasis-DE / '+(pilot?'BKG (www.bkg.bund.de)':'BKG (www.bkg.bund.de)')+' ('+esc(b.sourceYear||'')+') · '+(pilot?'CC BY 4.0 (creativecommons.org/licenses/by/4.0/)':'CC BY 4.0 (creativecommons.org/licenses/by/4.0/)')+' · '+tr('Radarüberlagerung und Ortsmarkierung ergänzt','Radar overlay and location marker added')+'</small>':'';
  const note=radarOk?tr('Farbige Flächen zeigen Radarechos.','Colored areas indicate radar echoes.'):tr(r?'Radardaten momentan nicht verfügbar.':'Radar wird geladen …',r?'Radar data currently unavailable.':'Loading radar …');
  const radar='<section class="panel wx-radar"><h2>'+tr('Niederschlagsradar','Precipitation radar')+'</h2>'+map+'<p id="wx-radar-note" class="wx-radar-note">'+note+'</p>'+(radarOk?'<small>'+tr('Radarbild','Radar image')+' · '+wxTime(r.time)+(r.status==='stale'?' · '+tr('älterer Stand','cached'):'')+' · '+tr('Quelle: Deutscher Wetterdienst','Source: German Weather Service')+'</small>':'')+credits+'</section>';
  return head+warn+'<div class="wx-layout"><div class="wx-left">'+current+hourly+daily+'</div>'+radar+'</div>'+source;
}

let newsData=null,newsBusy=false,openedNews=null;
async function refreshNews(){
  if(!pilot||newsBusy)return;newsBusy=true;
  try{
    const response=await fetch('news.php',{cache:'no-store',signal:cdFetchTimeout(30000)});
    if(!response.ok)throw Error('HTTP');
    const data=await response.json();
    if(!Array.isArray(data.posts)||!['ok','stale','unavailable'].includes(data.status))throw Error('feed');
    newsData=data;
  }catch{newsData=newsData?.posts?.length?{...newsData,status:'stale'}:{status:'unavailable',posts:[]};}
  finally{newsBusy=false;if((view==='news'&&!openedNews)||(view==='info'&&smartScreenKey(screens[slide])==='news'))render();}
}
function newsDate(p){return new Date(p.date).toLocaleDateString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric'});}
// NTC Matchball: deliberately public-safe editorial summaries of supplied member PDFs.
let matchballIssues=[],communityCodes=[],matchballBusy=false;
async function refreshMatchball(){
  if(!pilot){matchballIssues=demoNewsletterIssues();return;}
  if(matchballBusy)return;matchballBusy=true;const before=JSON.stringify(matchballIssues);
  try{
    const res=await fetch('https://clubdisplay.tennilo.de/admin/?matchball=feed&club=ntc93',{cache:'no-store',signal:cdFetchTimeout(15000)});
    if(!res.ok)throw Error('feed');const data=await res.json();if(!Array.isArray(data.issues))throw Error('format');
    const oldCommunities=JSON.stringify(communityCodes);
    communityCodes=Array.isArray(data.communities)?data.communities.filter(c=>['youth','adults'].includes(c?.kind)&&typeof c.png==='string'&&c.png.length<=3000000&&/^[A-Za-z0-9+/]+={0,2}$/.test(c.png)):[];
    if(view==='home'&&oldCommunities!==JSON.stringify(communityCodes))render();
    matchballIssues=data.issues.filter(r=>r&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(r.id)&&typeof r.headline==='string'&&typeof r.teaser==='string'&&Array.isArray(r.articles)&&r.articles.every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>typeof v==='string')));
  }catch{matchballIssues=[];if(communityCodes.length){communityCodes=[];if(view==='home')render();}}
  finally{matchballBusy=false;if(before!==JSON.stringify(matchballIssues)&&view==='news'&&openedNews?.matchballId){if(!matchballIssues.some(r=>r.id===openedNews.matchballId))openedNews=null;render();}else if((view==='news'&&!openedNews)||(view==='info'&&smartScreenKey(screens[slide])==='news'))render();}
}
function demoNewsletterIssues(){
  return [
    {id:'2026-11',issue:'11/26',month:tr('November 2026','November 2026'),headline:tr('Winter im Demo-Club','Winter at the demo club'),teaser:tr('Beispielnewsletter · Hallensaison, Clubturnier und Vereinsleben','Sample newsletter · indoor season, club tournament and club life'),pages:2,articles:[],pdf_public:true},
    {id:'2026-10',issue:'10/26',month:tr('Oktober 2026','October 2026'),headline:tr('Rückblick auf die Saison','Season review'),teaser:tr('Fiktive Ausgabe · Sport und Gemeinschaft','Fictional issue · sport and community'),pages:2,articles:[],pdf_public:true}
  ];
}
function matchballCard(){
  const issue=matchballIssues[0];if(!issue)return '';
  return '<button type="button" class="panel news-card matchball-card" data-action="matchball-open:0"><span class="matchball-kicker">'+tr('Unser Vereinsnewsletter','Our club newsletter')+'</span><span class="matchball-brand">'+(pilot?'MATCHBALL':tr('CLUB-NEWS','CLUB NEWS'))+' <b>'+esc(issue.issue)+'</b></span><span class="news-date">'+esc(issue.month)+'</span><strong class="news-card-title">'+esc(issue.headline)+'</strong><span class="news-excerpt">'+esc(issue.teaser)+'</span><span class="news-read-more">'+(issue.pdf_public?tr('PDF lesen · Archiv','Read PDF · archive'):tr('Ausgabe ansehen · Archiv','View issue · archive'))+' →</span></button>';
}
function communityStart(){
  if(!pilot){
    const demoCards=[['youth',tr('Jugend-Community','Junior community')],['adults',tr('Aktive / Senioren','Adults / seniors')]];
    return '<section class="community-start panel"><div class="community-start-heading"><h2>'+whatsappLogo()+'<span>WhatsApp-Communitys</span></h2><p>'+tr('Demo-QR-Codes · keine echten Einladungen','Demo QR codes · no real invitations')+'</p></div><div class="community-start-cards">'+demoCards.map(([kind,label])=>'<div class="community-start-card"><strong>'+esc(label)+'</strong><div class="community-demo-qr">'+partnerQrSvg(demoQrBase+'?community='+kind,label)+'</div></div>').join('')+'</div></section>';
  }
  if(!communityCodes.length)return '';
  const labels={youth:tr('NTC Jugend Community','NTC Junior Community'),adults:tr('NTC Community Aktive / Senioren','NTC Adult / Senior Community')};
  return '<section class="community-start panel"><div class="community-start-heading"><h2>'+whatsappLogo()+'<span>WhatsApp-Communitys</span></h2><p>'+tr('Für Vereinsmitglieder · QR-Code mit WhatsApp scannen','For club members · scan the QR code with WhatsApp')+'</p></div><div class="community-start-cards">'+communityCodes.map(c=>'<div class="community-start-card"><strong>'+esc(labels[c.kind])+'</strong><img src="data:image/png;base64,'+c.png+'" alt="'+esc(labels[c.kind])+' QR-Code" draggable="false"></div>').join('')+'</div></section>';
}
function matchballReader(index){
  const issue=matchballIssues[index];if(!issue)return null;
  const archive=matchballIssues.map((p,i)=>'<button type="button" class="matchball-edition'+(i===index?' is-current':'')+'" data-action="matchball-open:'+i+'" aria-pressed="'+(i===index)+'">'+esc(p.month)+'</button>').join('');
  if(issue.pdf_public===true){
    const src=(pilot?'https://clubdisplay.tennilo.de/admin/?matchball-display-pdf=1&club=ntc93&month=':demoQrBase+'?pdf=')+encodeURIComponent(issue.id)+'#toolbar=1&navpanes=0&view=FitH';
    return '<div class="news-reader-head"><div><span class="matchball-kicker">'+tr('Vereinsnewsletter · Original-PDF','Club newsletter · Original PDF')+'</span><h1>'+(pilot?'MATCHBALL':'CLUB-NEWS · DEMO')+' '+esc(issue.issue)+' · '+esc(issue.month)+'</h1></div>'+button(tr('Zurück zu den Meldungen','Back to news'),'news-back','primary')+'</div><div class="matchball-archive" aria-label="'+tr('Ausgabenarchiv','Issue archive')+'">'+archive+'</div><div class="matchball-pdf-panel"><iframe class="matchball-pdf" src="'+esc(src)+'" title="'+esc('MATCHBALL '+issue.issue)+'" referrerpolicy="no-referrer"></iframe></div><div class="news-reader-foot"><span>'+tr('Original-PDF · Blättern und Zoomen über den PDF-Viewer','Original PDF · page and zoom controls in the PDF viewer')+'</span></div>';
  }
  const articles=issue.articles.map(([title,body,page])=>'<section class="matchball-story"><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p><small>'+tr('Originalausgabe: ','Original issue: ')+esc(page)+'</small></section>').join('');
  return '<div class="news-reader-head"><div><span class="matchball-kicker">'+tr('Vereinsnewsletter · Zusammenfassung','Club newsletter · Summary')+'</span><h1>'+(pilot?'MATCHBALL':'CLUB-NEWS · DEMO')+' '+esc(issue.issue)+' · '+esc(issue.month)+'</h1></div>'+button(tr('Zurück zu den Meldungen','Back to news'),'news-back','primary')+'</div><div class="matchball-archive" aria-label="'+tr('Ausgabenarchiv','Issue archive')+'">'+archive+'</div><div id="news-article-scroll" class="panel news-article-scroll matchball-reader" tabindex="0"><h2>'+esc(issue.headline)+'</h2><p class="matchball-original">'+tr('Lesefassung für das ClubDisplay. Das vollständige Original (','ClubDisplay reading edition. The complete original (')+(issue.pages||tr('Seitenzahl nicht angegeben','page count not specified'))+tr(' Seiten) wurde als E-Mail-Newsletter verschickt.',' pages) was distributed by email.')+'</p><div class="matchball-stories">'+articles+'</div></div><div class="news-reader-foot"><span>'+tr('Quelle: NTC MATCHBALL · redaktionelle Zusammenfassung','Source: NTC MATCHBALL · editorial summary')+'</span><div><button data-action="news-up" aria-label="'+tr('Nach oben','Scroll up')+'">↑</button><button data-action="news-down" aria-label="'+tr('Weiterlesen','Read further')+'">↓</button></div></div>';
}
function newsArticleView(p){
  if(p.matchballId){const i=matchballIssues.findIndex(r=>r.id===p.matchballId);if(i>=0)return matchballReader(i);return '<p>'+tr('Ausgabe nicht verfügbar.','Issue unavailable.')+'</p>';}
  const source='<span class="news-origin">'+(pilot?tr('Originalbeitrag: ','Original article: ')+'neu.ntc93.de':tr('Beispielartikel · TENNILO','Sample article · TENNILO'))+'</span>';
  const image=p.image&&!(p.article||'').includes(esc(p.image))?'<figure class="news-cover"><img src="'+esc(p.image)+'" alt="'+esc(p.imageAlt||'')+'" referrerpolicy="no-referrer"></figure>':'';
  const warning=!p.complete?'<p class="news-article-warning">'+tr('Der vollständige Beitrag ist momentan nicht über die Schnittstelle verfügbar. Angezeigt wird der vorhandene Inhalt.','The complete article is currently unavailable through the feed. Available content is shown.')+'</p>':'';
  return '<div class="news-reader-head"><div><time class="news-date" datetime="'+esc(p.date)+'">'+esc(newsDate(p))+'</time>'+source+'<h1>'+esc(p.title)+'</h1></div>'+button(tr('Zurück zu den Meldungen','Back to news'),'news-back','primary')+'</div><div id="news-article-scroll" class="panel news-article-scroll" tabindex="0" aria-label="'+tr('Artikelinhalt','Article content')+'">'+warning+image+(p.article||'<p>'+esc(p.excerpt)+'</p>')+'</div><div class="news-reader-foot"><span>'+(pilot?tr('Quelle: neu.ntc93.de · Originaltext','Source: neu.ntc93.de · Original text'):tr('Fiktiver Inhalt · TENNILO-Demo','Fictional content · TENNILO demo'))+'</span><div><button data-action="news-up" aria-label="'+tr('Nach oben','Scroll up')+'">↑</button><button data-action="news-down" aria-label="'+tr('Weiterlesen','Read further')+'">↓</button></div></div>';
}
// An unavailable remote photo must not leave a broken image or empty panel.
document.addEventListener('error',e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.classList.contains('news-card-photo')&&img.isConnected){
    img.hidden=true;
    if(typeof fitActiveScreen==='function')fitActiveScreen();
  }
},true);
function newsView(){
  const passive=arguments[0]===true;
  if(view==='news'&&openedNews)return newsArticleView(openedNews);
  const title='<div class="match-heading"><h1>'+t().announcements+'</h1><span class="news-origin">'+(pilot?tr('Aktuelle Meldungen von ','Latest news from ')+'neu.ntc93.de':tr('Fiktive Vereinsmeldungen','Fictional club news'))+'</span></div>';
  const d=pilot?newsData:demoNews();
  const stamp=d?.fetchedAt?new Date(d.fetchedAt*1000).toLocaleString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}):'';
  const source='<p class="match-source">'+(pilot?tr('Quelle: neu.ntc93.de','Source: neu.ntc93.de'):tr('Beispieldaten · TENNILO','Sample data · TENNILO'))+(stamp?' · '+tr('Stand ','Updated ')+esc(stamp):'')+(pilot&&lang==='en'?' · Original German articles':'')+'</p>';
  const newsletter=passive?'':matchballCard();
  if(!d||d.status==='unavailable')return title+'<div class="news-grid'+(newsletter?' has-matchball':'')+'"><div class="panel news-feed-placeholder">'+tr(d?'Vereinsmeldungen momentan nicht verfügbar.':'Vereinsmeldungen werden geladen …',d?'Club news currently unavailable.':'Loading club news …')+'</div>'+newsletter+'</div>'+source;
  if(!d.posts.length)return title+'<div class="news-grid'+(newsletter?' has-matchball':'')+'"><div class="panel news-feed-placeholder">'+tr('Keine veröffentlichten Meldungen gefunden.','No published news found.')+'</div>'+newsletter+'</div>'+source;
  const warn=d.status==='stale'?'<p class="message">'+tr('Zwischengespeicherte Meldungen – Aktualisierung fehlgeschlagen.','Cached news – refresh failed.')+'</p>':'';
  const cards=d.posts.slice(0,3).map((p,i)=>{
    const photo=pilot&&(p.thumbnail||p.image);
    const cls='panel news-card'+(photo?' news-card-with-photo':'');
    const open=passive?'<article class="'+cls+'">':'<button type="button" class="'+cls+'" data-action="news-open:'+i+'">';
    const body='<time class="news-date" datetime="'+esc(p.date)+'">'+esc(newsDate(p))+'</time><strong class="news-card-title">'+esc(p.title)+'</strong><span class="news-excerpt">'+esc(p.excerpt)+'</span>'+(passive?'':'<span class="news-read-more">'+tr('Artikel lesen','Read article')+' →</span>');
    return open+(photo?'<img class="news-card-photo" src="'+esc(photo)+'" alt="" decoding="async" referrerpolicy="no-referrer"><span class="news-card-copy">'+body+'</span>':body)+(passive?'</article>':'</button>');
  }).join('');
  return title+warn+'<div class="news-grid'+(newsletter?' has-matchball':'')+'">'+cards+newsletter+'</div>'+source;
}
// Snapshot of the NTC homepage sponsor section, verified 2026-11-25. Refresh only on request.
const ntcSponsors=[
  {
    "name": "Fördersiegel Neuenhagen",
    "url": "https://ntc93.com/wp-content/uploads/2026/05/Foerdersiegel-Neuenhagen_RZ-1-240x300.jpg"
  },
  {
    "name": "AMSICO",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/amsico_foto-300x276.png"
  },
  {
    "name": "Bruhn",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/logo_bruhn-300x99.jpg"
  },
  {
    "name": "Allianz Maxelon",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/Allianz-Maxelon-300x155.jpeg"
  },
  {
    "name": "Mutter Hoppe",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/mutterhoppe-300x271.png"
  },
  {
    "name": "Landessportbund",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/LSB_Logo_HZ_Standard_4C_270mm-LSB-300x73.png"
  },
  {
    "name": "TVBB",
    "url": "https://ntc93.com/wp-content/uploads/2023/06/TVBB-Logo-300x300.jpg"
  },
  {
    "name": "Eurailpool",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/logo_eurailpool.jpg"
  },
  {
    "name": "Sparkasse",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/Logo_Sparkasse_2021_R-300x97.jpg"
  },
  {
    "name": "Finwire",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/finwire-logo-white-subline-300x169.png"
  },
  {
    "name": "Robert Vermessung",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/Robert-Vermessung-300x100.jpg"
  },
  {
    "name": "Floraland Arnold",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/Logo_FloralandArnold_2014-outline-300x99.png"
  },
  {
    "name": "City Schuhe",
    "url": "https://ntc93.com/wp-content/uploads/2023/07/Logo-City-Schuhe.jpg"
  },
  {
    "name": "B1",
    "url": "assets/b1-logo.webp"
  },
  {
    "name": "Leben retten",
    "url": "https://ntc93.com/wp-content/uploads/2023/10/lebenretten-300x265.png"
  }
];
function sponsorView(){
  const cards=(pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase))?ntcSponsors.map(s=>'<figure class="sponsor-logo'+(s.name==='Allianz Maxelon'?' sponsor-logo-allianz':s.name==='B1'?' sponsor-logo-b1':'')+'"><img src="'+esc(s.url)+'" alt="'+esc(s.name)+'" decoding="async" referrerpolicy="no-referrer"></figure>').join(''):demoSponsorCards();
  return '<div class="match-heading sponsor-heading"><h1>'+tr('Partner & Sponsoren','Partners & sponsors')+'</h1><span class="news-origin">'+tr('Vielen Dank für die Unterstützung!','Thank you for your support!')+'</span></div><div class="sponsor-grid">'+cards+'</div><p class="match-source sponsor-source">'+((pilot||(typeof ntcShowcase!=='undefined'&&ntcShowcase))?tr('Sponsoren und Partner des NTC 93 · Quelle: ntc93.com','NTC 93 sponsors and partners · Source: ntc93.com'):tr('Fiktive Logos · keine tatsächlichen Sponsoren','Fictional logos · not actual sponsors'))+'</p>';
}
// Court overview: only confirmed eBuSy data may mark a court free or occupied.
const occupancyCourts=(typeof demoEditionHost!=='undefined'&&demoEditionHost)?{outdoor:[1,2,3,4,5,6,7,8,9,10],indoor:[1,2,3,4]}:{outdoor:[1,2,3,4,5,6,7],indoor:[1,2]};
const demoSiteIds=()=>[...occupancyCourts.outdoor.map(String),...occupancyCourts.indoor.map(n=>'H'+n)];
let occupancyData=null,occupancyHourKey='',occupancyBusy=false,occupancyRestricted=false,hourMapSignature='',hourMapLastSecond=-1,hourMapSelection='';
async function refreshOccupancy(){
  if(!pilot||occupancyBusy)return;
  occupancyBusy=true;
  try{
    // Renew the existing browser registration, but authorize live data only on the server.
    fetch('devices.php?status=1',{cache:'no-store',credentials:'same-origin',signal:cdFetchTimeout(6000)}).catch(()=>{});
    const r=await fetch('ebusy-occupancy.php',{cache:'no-store',credentials:'same-origin',signal:cdFetchTimeout(55000)});
    occupancyRestricted=r.status===403;
    const d=r.ok?await r.json():null;
    occupancyData=d?.status==='ok'&&Array.isArray(d.slots)?d:null;
  }catch{occupancyData=null;occupancyRestricted=false;}
  finally{occupancyBusy=false;if(view==='court-hour-map'||view==='teams'||(view==='info'&&(['welcome','court-hour-map','teams'].includes(smartScreenKey(screens[slide]))||smartScreenKey(screens[slide]).startsWith('greeting:'))))render();}
}
function occupancyHours(now=Date.now()){
  // Align to the local Berlin hour and advance along the actual time axis (also at DST changes).
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(now));
  const part=k=>Number(parts.find(p=>p.type===k).value);
  const start=now-part('minute')*60000-part('second')*1000-(now%1000);
  return Array.from({length:3},(_,i)=>({start:new Date(start+i*3600000).toISOString(),end:new Date(start+(i+1)*3600000).toISOString()}));
}
function occupancyTime(s){
  return new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(s));
}
function occupancyRecord(area,court,hour,data=occupancyData){
  // Future adapter: only display-approved booking labels, never raw personal records.
  if(!data||data.status!=='ok'||!Number.isFinite(data.fetchedAt)||Date.now()-data.fetchedAt*1000>180000||!Array.isArray(data.slots))return null;
  return data.slots.find(s=>s.area===area&&s.court===court&&s.start===hour.start&&s.end===hour.end)||null;
}
function occupancySlot(area,court,hour,data=occupancyData){
  const slot=occupancyRecord(area,court,hour,data);
  return ['free','occupied','partial','blocked'].includes(slot?.status)?slot.status:'unknown';
}
function occupancyCourtGraphic(court){
  return '<svg class="occupancy-court-art" viewBox="0 0 120 56" aria-hidden="true"><rect class="court-surface" x="1" y="1" width="118" height="54" rx="5"/><g fill="none" stroke="currentColor" stroke-width="1.1"><rect x="7" y="6" width="106" height="44"/><path d="M7 12h106M7 44h106M31 12v32M89 12v32M31 28h58M60 3v50"/></g><circle class="court-number-disc" cx="60" cy="28" r="13"/><text class="court-number" x="60" y="29" dominant-baseline="middle" text-anchor="middle">'+court+'</text></svg>';
}
function occupancyCategory(value){
  return ['match','tournament','junior','training','blocked','guest','doubles','regular'].includes(value)?value:'regular';
}
function occupancyCategoryLabel(value){
  const labels={match:tr('Punktspiel','League match'),tournament:tr('Turnier','Tournament'),junior:tr('Jugendtraining','Junior training'),training:tr('Training','Training'),blocked:tr('Gesperrt','Closed'),guest:tr('Gastbuchung','Guest booking'),doubles:tr('Doppel','Doubles'),regular:tr('Buchung','Booking')};
  return labels[occupancyCategory(value)];
}
function hourBookingKey(id,b){return id+':'+encodeURIComponent(JSON.stringify([b.displayLabel,b.category,b.bookingType,b.start,b.end]));}
function hourBookingSelectable(b){return typeof b?.displayLabel==='string'&&(b.displayLabel.trim()||b.category)&&occupancyCategory(b.category)!=='blocked';}
function occupancyBookingText(area,court,hour,override,wayfinding=false){
  const record=override===undefined?occupancyRecord(area,court,hour):override;
  const status=override===undefined?occupancySlot(area,court,hour):(record?.status||'unknown');
  const fallback={unknown:tr('Noch keine Daten','No data yet'),free:pilot?tr('Nicht gebucht','Not booked'):tr('Frei','Free'),occupied:tr('Belegt','Occupied'),partial:tr('Teilbelegt','Partly occupied'),blocked:tr('Gesperrt','Closed'),upcoming:tr('Buchung beginnt gleich','Booking starting soon')};
  // Each approved label may describe a player pair, team, training group or closure.
  const entries=(status==='occupied'||status==='partial'||status==='blocked'||status==='upcoming')&&Array.isArray(record?.bookings)?record.bookings.filter(r=>typeof r?.displayLabel==='string'&&(r.displayLabel.trim()||r.category)):[];
  const renderEntry=r=>{
    const category=occupancyCategory(r.category||(status==='blocked'?'blocked':'regular'));
    const bookingType=lang==='de'&&typeof r.bookingType==='string'&&r.bookingType.trim()?r.bookingType.trim():occupancyCategoryLabel(category);
    const label=r.displayLabel.trim();
    const name=label&&label.toLocaleLowerCase('de-DE')!==bookingType.toLocaleLowerCase('de-DE')?'<span class="occupancy-booking-name">'+esc(label)+'</span>':'';
    const timed=typeof r.start==='string'&&typeof r.end==='string'&&Number.isFinite(Date.parse(r.start))&&Number.isFinite(Date.parse(r.end))&&Date.parse(r.start)<Date.parse(r.end);
    if(wayfinding){
      const phase=r.upcoming?tr('Danach','Next'):tr('Aktuell','Current');
      const time=timed?'<span class="occupancy-booking-time">'+esc(occupancyTime(r.start)+'–'+occupancyTime(r.end))+'</span>':'';
      const title=name||'<span class="occupancy-booking-name">'+esc(bookingType)+'</span>';
      const kind=name?'<span class="occupancy-booking-type">'+esc(bookingType)+'</span>':'';
      return '<div class="occupancy-booking-entry booking-kind-'+category+'">'+title+'<div class="occupancy-booking-meta"><span class="hour-booking-phase">'+esc(phase)+'</span>'+time+kind+'</div></div>';
    }
    const kind='<span class="occupancy-booking-type">'+esc(bookingType)+'</span>'+(r.upcoming?'<span class="hour-upcoming-label">'+tr('Ab ','From ')+esc(occupancyTime(r.start))+'</span>':'');
    const extra=timed&&(entries.length>1||status==='partial')?'<span class="occupancy-booking-time">'+esc(occupancyTime(r.start)+'–'+occupancyTime(r.end))+'</span>':'';
    return '<div class="occupancy-booking-entry booking-kind-'+category+'">'+name+'<div class="occupancy-booking-meta">'+kind+extra+'</div></div>';
  };
  const group=(upcoming,cls)=>'<div class="hour-booking-group '+cls+'">'+entries.filter(r=>Boolean(r.upcoming)===upcoming).map(renderEntry).join('')+'</div>';
  const body=entries.length?(wayfinding?group(false,'hour-booking-current')+group(true,'hour-booking-next'):entries.map(renderEntry).join('')):'<span class="occupancy-booking-placeholder">'+fallback[status]+'</span>';
  const kinds=[...new Set(entries.map(r=>occupancyCategory(r.category||(status==='blocked'?'blocked':'regular'))))];
  return '<div class="occupancy-cell occupancy-'+status+(kinds.length===1?' booking-kind-'+kinds[0]:kinds.length>1?' booking-kind-multiple':'')+'">'+body+'</div>';
}
function hallCourtCards(hours){
  const cards=[1,2].map(n=>'<article class="hall-court-card"><header class="hall-court-heading"><div class="hall-court-art">'+occupancyCourtGraphic(n)+'</div><div><span class="hall-court-kicker">'+tr('TENNISHALLE','INDOOR HALL')+'</span><h2>'+tr('Hallenplatz ','Indoor court ')+n+'</h2></div></header><div class="hall-court-hours">'+hours.map((hour,i)=>'<div class="hall-hour-row'+(i===0?' hall-current-hour':'')+'"><div class="hall-hour-time"><strong>'+esc(occupancyTime(hour.start)+' – '+occupancyTime(hour.end))+'</strong><small>'+(i===0?tr('Aktuelle Stunde','Current hour'):tr('Danach','Upcoming'))+'</small></div>'+occupancyBookingText('indoor',n,hour)+'</div>').join('')+'</div></article>').join('');
  return '<div class="hall-court-grid">'+cards+'</div>';
}
function hallOccupancyView(){
  const hours=occupancyHours();occupancyHourKey=hours[0].start;
  if(!pilot)occupancyData=demoOccupancy(hours);
  const ready=hours.some(hour=>[1,2].some(n=>occupancySlot('indoor',n,hour)!=='unknown'));
  const status=ntcShowcase?tr('Hallenbelegung · Beispieldaten','Indoor occupancy · sample data'):ready?tr('Live-Belegung · eBuSy','Live occupancy · eBuSy'):occupancyRestricted?tr('Gerät noch nicht für die Live-Belegung freigegeben','Device not authorized for live occupancy'):tr('Belegungsdaten derzeit nicht verfügbar','Occupancy data currently unavailable');
  const cards=hallCourtCards(hours);
  return '<div class="match-heading occupancy-heading hall-heading"><h1>'+tr('Wer spielt in der Halle?','Who is playing indoors?')+'</h1><span class="occupancy-status">'+esc(status)+'</span></div>'+cards+'<div class="occupancy-footer hall-overview-footer"><span class="occupancy-status">'+tr('Nicht gebucht bedeutet nicht automatisch bespielbar.','Not booked does not guarantee availability.')+'</span>'+button(tr('Hallenbelegung öffnen','Open indoor schedule'),'courts','primary')+'</div>';
}
function occupancyView(){
  if(typeof hallProfile!=='undefined'&&hallProfile)return hallOccupancyView();
  const hours=occupancyHours();occupancyHourKey=hours[0].start;
  if(!pilot)occupancyData=demoOccupancy(hours);
  const ready=hours.some(hour=>Object.keys(occupancyCourts).some(area=>occupancyCourts[area].some(court=>occupancySlot(area,court,hour)!=='unknown')));
  const header='<div class="occupancy-timeline-head"><span>'+tr('Platz','Court')+'</span>'+hours.map((hour,i)=>'<div class="occupancy-hour-head'+(i===0?' occupancy-hour-current':'')+'"><strong>'+occupancyTime(hour.start)+' – '+occupancyTime(hour.end)+'</strong><small>'+(i===0?tr('Aktuelle Stunde','Current hour'):tr('Danach','Upcoming'))+'</small></div>').join('')+'</div>';
  const group=(area,title)=>'<section class="occupancy-roster-group occupancy-roster-'+area+'"><div class="occupancy-roster-caption">'+title+'</div>'+occupancyCourts[area].map(court=>'<article class="occupancy-roster-row occupancy-court-'+area+'" aria-label="'+title+' · '+tr('Platz ','Court ')+court+'"><div class="occupancy-court-ident">'+occupancyCourtGraphic(court)+'<strong>'+tr('Platz ','Court ')+(demoEditionHost?demoCourtNumber(area==='indoor'?'H'+court:court):court)+'</strong></div>'+hours.map(hour=>occupancyBookingText(area,court,hour)).join('')+'</article>').join('')+'</section>';
  return '<div class="match-heading occupancy-heading"><h1>'+tr('Wer spielt wo?','Who is playing where?')+'</h1><span class="occupancy-status">'+(!pilot?tr('Fiktive Buchungen · TENNILO-Demo','Fictional bookings · TENNILO demo'):ready?tr('Live-Belegung · eBuSy','Live occupancy · eBuSy'):occupancyRestricted?tr('Live-Belegung nur für freigegebene Geräte und Vereinsnetz','Live occupancy for authorized devices and club network only'):tr('Belegungsdaten derzeit nicht verfügbar','Occupancy data currently unavailable'))+'</span></div><div class="occupancy-roster">' +header+(smartSeason()==='winter'?group('indoor',demoEditionHost?tr('Tennishalle 11–14','Indoor hall 11–14'):tr('Hallenplätze','Indoor courts'))+group('outdoor',demoEditionHost?tr('Außenplätze 1–8 · Traglufthalle 9–10','Outdoor courts 1–8 · Air dome 9–10'):tr('Außenplätze','Outdoor courts')):group('outdoor',demoEditionHost?tr('Außenplätze 1–8 · Traglufthalle 9–10','Outdoor courts 1–8 · Air dome 9–10'):tr('Außenplätze','Outdoor courts'))+group('indoor',demoEditionHost?tr('Tennishalle 11–14','Indoor hall 11–14'):tr('Hallenplätze','Indoor courts')))+'</div><div class="occupancy-footer"><span class="occupancy-status">'+(pilot?tr('Nicht gebucht bedeutet nicht automatisch bespielbar.','Not booked does not guarantee availability.'):tr('Anzeige der gebuchten Spieler, Mannschaften und Trainingsgruppen.','Shows booked players, teams and training groups.'))+'</span>'+button(tr('Buchungsplan öffnen','Open booking plan'),'courts','primary')+'</div>';
}
function courtHourSnapshot(now=Date.now(),data=occupancyData){
  const hours=occupancyHours(now),hour=hours[0],records={};
  if(!pilot)data=demoOccupancy(hours,now);
  for(const area of ['outdoor','indoor'])for(const court of occupancyCourts[area]){
    const id=area==='indoor'?'H'+court:String(court),current=occupancyRecord(area,court,hour,data),next=occupancyRecord(area,court,hours[1],data);
    const entries=new Map();
    for(const slot of [current,next])for(const b of slot?.bookings||[]){
      const start=Date.parse(b.start),end=Date.parse(b.end),timed=Number.isFinite(start)&&Number.isFinite(end)&&start<end;
      if(timed?(end<=now||start>now+900000):slot!==current)continue;
      const item={...b,upcoming:timed&&start>now};
      const key=JSON.stringify([b.displayLabel,b.category,b.bookingType,b.start,b.end]);entries.set(key,item);
    }
    const bookings=[...entries.values()].sort((a,b)=>(Date.parse(a.start)||0)-(Date.parse(b.start)||0));
    const ongoing=bookings.filter(b=>!b.upcoming);
    let status;
    if(ongoing.length)status=ongoing.every(b=>b.category==='blocked')?'blocked':current?.status==='partial'?'partial':'occupied';
    else if(bookings.length)status='upcoming';
    else if(!current)status='unknown';
    else if(!current.bookings?.length&&['occupied','blocked','partial'].includes(current.status))status=current.status;
    else status='free';
    records[id]={status,bookings};
  }
  return {hour,records};
}
function courtHourStates(hour,data=occupancyData){
  const states={};
  for(const area of ['outdoor','indoor'])for(const court of occupancyCourts[area])states[area==='indoor'?'H'+court:String(court)]=occupancySlot(area,court,hour,data);
  return states;
}
function courtHourMapView(){
  const now=Date.now(),snapshot=courtHourSnapshot(now),{hour,records}=snapshot;occupancyHourKey=hour.start;hourMapSignature=JSON.stringify(snapshot);
  const states=Object.fromEntries(Object.entries(records).map(([id,r])=>[id,r.status])),active=Object.keys(states).filter(id=>states[id]==='occupied'||states[id]==='partial');
  const ready=Object.values(states).some(s=>s!=='unknown');
  const selectedCourt=Object.keys(records).find(id=>(records[id].bookings||[]).some(b=>hourBookingSelectable(b)&&hourBookingKey(id,b)===hourMapSelection))||null;
  if(!selectedCourt)hourMapSelection='';
  const selectedBooking=selectedCourt?records[selectedCourt].bookings.find(b=>hourBookingKey(selectedCourt,b)===hourMapSelection):null;
  const routeCourts=demoEditionHost&&selectedBooking?.category==='match'?Object.keys(records).filter(id=>records[id].bookings.some(b=>b.category==='match'&&b.displayLabel===selectedBooking.displayLabel&&b.start===selectedBooking.start&&b.end===selectedBooking.end)):selectedCourt;
  const showHall=true;
  const labels={free:tr('Aktuell nicht gebucht','Not currently booked'),occupied:tr('Gebucht','Booked'),partial:tr('Teilbelegt','Partly booked'),upcoming:tr('Beginnt in ≤ 15 Min.','Starts in ≤ 15 min.'),blocked:tr('Gesperrt','Closed'),unknown:tr('Keine Daten','No data')};
  const legend=Object.entries(labels).map(([state,label])=>'<span><i class="hour-key hour-key-'+state+'"></i>'+esc(label)+'</span>').join('');
  const row=(area,n)=>{
    const id=area==='indoor'?'H'+n:String(n);
    const bookings=records[id].bookings.filter(hourBookingSelectable);
    const target=bookings.find(b=>!b.upcoming)||bookings[0];
    const key=target?hourBookingKey(id,target):'',selected=selectedCourt===id;
    const routeLabel=tr('Weg zu ','Route to ')+fixtureCourtLabel(id);
    const route=target?'<button type="button" class="hour-court-route" data-action="hour-route:'+esc(key)+'" aria-pressed="'+selected+'" aria-label="'+esc(routeLabel)+'" title="'+esc(routeLabel)+'"><svg class="hour-route-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19 10 5l3 6 8 3-18 5z"/></svg></button>':'';
    return '<div class="hour-court-row"><strong class="hour-court-id hour-key-'+states[id]+'">'+demoCourtNumber(id)+'</strong>'+occupancyBookingText(area,n,hour,records[id],true)+route+'</div>';
  };
  const group=(area,title)=>'<section class="hour-court-group"><h2>'+title+'</h2>'+occupancyCourts[area].map(n=>row(area,n)).join('')+'</section>';
  const period='<span class="hour-map-time">'+esc(occupancyTime(hour.start)+' – '+occupancyTime(hour.end))+(lang==='de'?' Uhr':'')+'</span>';
  return '<div class="match-heading occupancy-heading"><h1>'+tr('Wer spielt wo? · Lageplan','Who is playing where? · Site map')+'</h1>'+(!pilot?period:'')+'</div><div class="hour-map-layout"><div class="hour-map-roster">'+(pilot?period:'')+(smartSeason(now)==='winter'&&showHall?group('indoor',demoEditionHost?tr('Tennishalle 11–14','Indoor hall 11–14'):tr('Hallenplätze','Indoor courts')):'')+group('outdoor',demoEditionHost?tr('Außenplätze 1–8 · Traglufthalle 9–10','Outdoor courts 1–8 · Air dome 9–10'):tr('Außenplätze','Outdoor courts'))+(smartSeason(now)!=='winter'&&showHall?group('indoor',demoEditionHost?tr('Tennishalle 11–14','Indoor hall 11–14'):tr('Hallenplätze','Indoor courts')):'')+'</div><aside class="hour-map-art">'+ntcCourtMap(active,now,showHall,states,routeCourts)+'</aside></div><div class="hour-map-footer"><p class="hour-route-help">'+(selectedCourt?tr('Weg zu ','Route to ')+esc(fixtureCourtLabel(selectedCourt)):tr('Weg-Symbol neben dem Platz antippen.','Tap the route icon next to a court.'))+'</p><div class="hour-map-legend">'+legend+'</div><p>'+(!pilot?tr('Fiktive Buchungen · TENNILO-Demo','Fictional bookings · TENNILO demo'):ready?tr('Laufende Buchungen + 15 Min. Vorschau · eBuSy','Current bookings + 15 min preview · eBuSy'):occupancyRestricted?tr('Live-Belegung nur auf freigegebenen Geräten','Live occupancy on authorized devices only'):tr('Belegungsdaten derzeit nicht verfügbar','Occupancy data currently unavailable'))+' · '+tr('Vorschau: 15 Minuten vor Buchungsbeginn. Nicht gebucht bedeutet nicht automatisch bespielbar.','Preview: 15 minutes before booking starts. Not booked does not guarantee availability.')+'</p></div>';
}
function refreshOccupancyHour(now){
  const active=view==='info'?smartScreenKey(screens[slide]):view;
  if(active==='welcome'&&occupancyHours(now)[0].start!==occupancyHourKey)render();
  if(active==='court-hour-map'&&Math.floor(now/1000)!==hourMapLastSecond){
    hourMapLastSecond=Math.floor(now/1000);
    if(JSON.stringify(courtHourSnapshot(now))!==hourMapSignature)render();
  }
}
// NTC-only restaurant slide. Official Due Fratelli assets and published regular hours.
function demoRestaurantView(){
  const passive=arguments[0]===true;
  const row=(a,b)=>'<div class="df-info-row"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong></div>';
  if(passive)return '<article class="df-simple-display"><header class="df-simple-header"><div class="df-simple-logo"><h1>CLUB BISTRO</h1><small>'+tr('Fiktiver Gastro-Partner','Fictional restaurant partner')+'</small></div></header><div class="df-simple-panels basic-gastro"><section class="df-info-panel"><h2>'+tr('Reguläre Öffnungszeiten','Regular opening hours')+'</h2>'+row(tr('Montag','Monday'),tr('Geschlossen','Closed'))+row(tr('Dienstag – Freitag','Tuesday – Friday'),'14:00–22:00')+row(tr('Samstag – Sonntag','Saturday – Sunday'),'12:00–22:00')+'</section></div></article>';
  return '<article class="df-simple-display"><header class="df-simple-header"><div class="df-simple-logo"><h1>CLUB BISTRO</h1><small>'+tr('Fiktiver Gastro-Partner','Fictional restaurant partner')+'</small></div><div class="df-simple-phone"><span>'+tr('Tischreservierung','Table reservations')+'</span><strong>DEMO</strong><span>'+tr('Vor Ort · telefonisch · online','In person · by phone · online')+'</span></div><div class="df-website-block"><strong class="df-website-address">clubdisplay.tennilo.de</strong><div class="df-website-qr">'+partnerQrSvg(demoQrBase+'?restaurant=1',tr('Gastronomie-Demo','Restaurant demo'))+'</div></div></header><div class="df-simple-panels"><section class="df-info-panel"><h2>'+tr('Wochenangebote','Weekly offers')+'</h2>'+row('Pizza Margherita','9,50 €')+row('Pasta al Pomodoro','10,50 €')+'<p>'+tr('Beispielpreise','Sample prices')+'</p></section><section class="df-info-panel"><h2>'+tr('Öffnungszeiten','Opening hours')+'</h2>'+row(tr('Montag','Monday'),tr('Geschlossen','Closed'))+row(tr('Dienstag – Freitag','Tuesday – Friday'),'14:00–22:00')+row(tr('Samstag – Sonntag','Saturday – Sunday'),'12:00–22:00')+'</section><section class="df-info-panel"><h2>'+tr('Sonderöffnungszeiten','Special opening hours')+'</h2>'+row('24.12.',tr('Geschlossen','Closed'))+row('25. / 26.12.','12:00–22:00')+'<p>'+tr('Nur Beispieldaten · keine echten Reservierungen','Sample data only · no real reservations')+'</p></section></div></article>';
}
function restaurantView(){
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const row=(day,hours,closed=false)=>'<div class="df-info-row'+(closed?' df-closed':'')+'"><span>'+day+'</span><strong>'+hours+'</strong></div>';
  const weekday=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Berlin',weekday:'long'}).format(new Date());
  const today=day=>weekday===day?'<small class="df-display-today">'+tr('HEUTE','TODAY')+'</small>':'';
  const festive=date<='2027-01-01';
  const event=date<='2026-12-06';
  const holidays=festive?'<section class="df-info-panel df-holiday-panel"><h2>'+tr('Sonderöffnungszeiten','Holiday opening hours')+'</h2>'+row(tr('24.12. · Heiligabend','24 Dec · Christmas Eve'),tr('Geschlossen','Closed'),true)+row('25. / 26.12.',ntcGastroHoursText(ntcGastroSchedule.special['2026-12-25']))+row('31.12. / 01.01.',ntcGastroHoursText(ntcGastroSchedule.special['2026-12-31']))+(event?'<aside class="df-event-note"><div class="df-event-date"><strong>06.12.</strong><small>'+tr('Sonntag','Sunday')+'</small></div><div class="df-event-copy"><span>'+tr('Geschlossene Veranstaltung bis ca. 16 Uhr','Private event until approximately 16:00')+'</span><strong>'+tr('Reservierungen ab 16 Uhr','Reservations from 16:00')+'</strong></div></aside>':'')+'</section>':'';
  return '<article class="df-simple-display"><header class="df-simple-header"><div class="df-simple-logo"><img src="https://neu.due-fratelli-neuenhagen.de/media/logo.jpg" width="300" height="74" alt="Trattoria Due Fratelli" referrerpolicy="no-referrer"></div><div class="df-simple-phone"><span>'+tr('Tischreservierung','Table reservations')+'</span><strong>03342 203823</strong><span class="df-reservation-options">'+tr('Vor Ort · telefonisch · online','In person · by phone · online')+'</span></div><div class="df-website-block"><strong class="df-website-address">due-fratelli-neuenhagen.de</strong><div class="df-website-qr"><svg viewBox="0 0 37 37" shape-rendering="crispEdges" role="img" aria-label="'+tr('QR-Code zur Website von Due Fratelli','QR code for the Due Fratelli website')+'"><rect width="37" height="37" fill="#fff"/><path d="M4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM13 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM18 4h1v1h-1zM22 4h1v1h-1zM23 4h1v1h-1zM26 4h1v1h-1zM27 4h1v1h-1zM28 4h1v1h-1zM29 4h1v1h-1zM30 4h1v1h-1zM31 4h1v1h-1zM32 4h1v1h-1zM4 5h1v1h-1zM10 5h1v1h-1zM15 5h1v1h-1zM20 5h1v1h-1zM21 5h1v1h-1zM22 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM13 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM21 6h1v1h-1zM23 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM29 6h1v1h-1zM30 6h1v1h-1zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM10 7h1v1h-1zM13 7h1v1h-1zM14 7h1v1h-1zM15 7h1v1h-1zM16 7h1v1h-1zM17 7h1v1h-1zM22 7h1v1h-1zM26 7h1v1h-1zM28 7h1v1h-1zM29 7h1v1h-1zM30 7h1v1h-1zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM10 8h1v1h-1zM13 8h1v1h-1zM16 8h1v1h-1zM26 8h1v1h-1zM28 8h1v1h-1zM29 8h1v1h-1zM30 8h1v1h-1zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM13 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM22 9h1v1h-1zM23 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM27 10h1v1h-1zM28 10h1v1h-1zM29 10h1v1h-1zM30 10h1v1h-1zM31 10h1v1h-1zM32 10h1v1h-1zM14 11h1v1h-1zM16 11h1v1h-1zM17 11h1v1h-1zM21 11h1v1h-1zM22 11h1v1h-1zM24 11h1v1h-1zM4 12h1v1h-1zM7 12h1v1h-1zM9 12h1v1h-1zM10 12h1v1h-1zM12 12h1v1h-1zM14 12h1v1h-1zM15 12h1v1h-1zM18 12h1v1h-1zM19 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM25 12h1v1h-1zM27 12h1v1h-1zM4 13h1v1h-1zM5 13h1v1h-1zM7 13h1v1h-1zM8 13h1v1h-1zM9 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM17 13h1v1h-1zM21 13h1v1h-1zM25 13h1v1h-1zM26 13h1v1h-1zM29 13h1v1h-1zM32 13h1v1h-1zM4 14h1v1h-1zM5 14h1v1h-1zM7 14h1v1h-1zM10 14h1v1h-1zM11 14h1v1h-1zM13 14h1v1h-1zM14 14h1v1h-1zM16 14h1v1h-1zM17 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM23 14h1v1h-1zM25 14h1v1h-1zM27 14h1v1h-1zM28 14h1v1h-1zM29 14h1v1h-1zM30 14h1v1h-1zM31 14h1v1h-1zM4 15h1v1h-1zM6 15h1v1h-1zM9 15h1v1h-1zM13 15h1v1h-1zM14 15h1v1h-1zM15 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM22 15h1v1h-1zM23 15h1v1h-1zM24 15h1v1h-1zM25 15h1v1h-1zM26 15h1v1h-1zM27 15h1v1h-1zM28 15h1v1h-1zM30 15h1v1h-1zM31 15h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM7 16h1v1h-1zM8 16h1v1h-1zM9 16h1v1h-1zM10 16h1v1h-1zM13 16h1v1h-1zM15 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM21 16h1v1h-1zM23 16h1v1h-1zM24 16h1v1h-1zM25 16h1v1h-1zM26 16h1v1h-1zM29 16h1v1h-1zM31 16h1v1h-1zM32 16h1v1h-1zM9 17h1v1h-1zM12 17h1v1h-1zM17 17h1v1h-1zM18 17h1v1h-1zM23 17h1v1h-1zM24 17h1v1h-1zM27 17h1v1h-1zM5 18h1v1h-1zM7 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM12 18h1v1h-1zM13 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM26 18h1v1h-1zM28 18h1v1h-1zM29 18h1v1h-1zM30 18h1v1h-1zM31 18h1v1h-1zM32 18h1v1h-1zM5 19h1v1h-1zM6 19h1v1h-1zM9 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM15 19h1v1h-1zM19 19h1v1h-1zM20 19h1v1h-1zM21 19h1v1h-1zM23 19h1v1h-1zM24 19h1v1h-1zM25 19h1v1h-1zM26 19h1v1h-1zM29 19h1v1h-1zM31 19h1v1h-1zM5 20h1v1h-1zM7 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM14 20h1v1h-1zM16 20h1v1h-1zM17 20h1v1h-1zM21 20h1v1h-1zM24 20h1v1h-1zM25 20h1v1h-1zM31 20h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM12 21h1v1h-1zM16 21h1v1h-1zM17 21h1v1h-1zM18 21h1v1h-1zM20 21h1v1h-1zM21 21h1v1h-1zM25 21h1v1h-1zM26 21h1v1h-1zM27 21h1v1h-1zM29 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM8 22h1v1h-1zM10 22h1v1h-1zM11 22h1v1h-1zM12 22h1v1h-1zM14 22h1v1h-1zM18 22h1v1h-1zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM26 22h1v1h-1zM27 22h1v1h-1zM28 22h1v1h-1zM31 22h1v1h-1zM32 22h1v1h-1zM6 23h1v1h-1zM7 23h1v1h-1zM9 23h1v1h-1zM14 23h1v1h-1zM15 23h1v1h-1zM16 23h1v1h-1zM18 23h1v1h-1zM21 23h1v1h-1zM24 23h1v1h-1zM26 23h1v1h-1zM31 23h1v1h-1zM32 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h1v1h-1zM10 24h1v1h-1zM11 24h1v1h-1zM15 24h1v1h-1zM16 24h1v1h-1zM19 24h1v1h-1zM20 24h1v1h-1zM23 24h1v1h-1zM24 24h1v1h-1zM25 24h1v1h-1zM26 24h1v1h-1zM27 24h1v1h-1zM28 24h1v1h-1zM30 24h1v1h-1zM12 25h1v1h-1zM14 25h1v1h-1zM15 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM21 25h1v1h-1zM23 25h1v1h-1zM24 25h1v1h-1zM28 25h1v1h-1zM30 25h1v1h-1zM31 25h1v1h-1zM32 25h1v1h-1zM4 26h1v1h-1zM5 26h1v1h-1zM6 26h1v1h-1zM7 26h1v1h-1zM8 26h1v1h-1zM9 26h1v1h-1zM10 26h1v1h-1zM14 26h1v1h-1zM15 26h1v1h-1zM16 26h1v1h-1zM22 26h1v1h-1zM24 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM31 26h1v1h-1zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM14 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h1v1h-1zM24 27h1v1h-1zM28 27h1v1h-1zM29 27h1v1h-1zM30 27h1v1h-1zM32 27h1v1h-1zM4 28h1v1h-1zM6 28h1v1h-1zM7 28h1v1h-1zM8 28h1v1h-1zM10 28h1v1h-1zM13 28h1v1h-1zM19 28h1v1h-1zM20 28h1v1h-1zM21 28h1v1h-1zM24 28h1v1h-1zM25 28h1v1h-1zM26 28h1v1h-1zM27 28h1v1h-1zM28 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h1v1h-1zM7 29h1v1h-1zM8 29h1v1h-1zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM21 29h1v1h-1zM23 29h1v1h-1zM26 29h1v1h-1zM28 29h1v1h-1zM29 29h1v1h-1zM30 29h1v1h-1zM31 29h1v1h-1zM4 30h1v1h-1zM6 30h1v1h-1zM7 30h1v1h-1zM8 30h1v1h-1zM10 30h1v1h-1zM13 30h1v1h-1zM15 30h1v1h-1zM16 30h1v1h-1zM17 30h1v1h-1zM18 30h1v1h-1zM23 30h1v1h-1zM25 30h1v1h-1zM28 30h1v1h-1zM29 30h1v1h-1zM30 30h1v1h-1zM32 30h1v1h-1zM4 31h1v1h-1zM10 31h1v1h-1zM16 31h1v1h-1zM17 31h1v1h-1zM18 31h1v1h-1zM19 31h1v1h-1zM20 31h1v1h-1zM21 31h1v1h-1zM22 31h1v1h-1zM23 31h1v1h-1zM24 31h1v1h-1zM27 31h1v1h-1zM31 31h1v1h-1zM4 32h1v1h-1zM5 32h1v1h-1zM6 32h1v1h-1zM7 32h1v1h-1zM8 32h1v1h-1zM9 32h1v1h-1zM10 32h1v1h-1zM12 32h1v1h-1zM15 32h1v1h-1zM16 32h1v1h-1zM17 32h1v1h-1zM18 32h1v1h-1zM21 32h1v1h-1zM24 32h1v1h-1zM27 32h1v1h-1zM28 32h1v1h-1zM29 32h1v1h-1zM31 32h1v1h-1z" fill="#000"/></svg></div></div></header><div class="df-simple-panels'+(festive?'':' df-no-holidays')+'"><section class="df-info-panel df-offer-panel"><h2>'+tr('Wochenaktion','Weekly offer')+'</h2><div class="df-offer'+(weekday==='Tuesday'?' is-today':'')+'"><img class="df-offer-dish" src="https://neu.due-fratelli-neuenhagen.de/media/gericht-pizza.jpg" alt="'+tr('Pizza aus der Küche von Due Fratelli','Pizza from Due Fratelli')+'" decoding="async" referrerpolicy="no-referrer"><span>MARTEDÌ '+today('Tuesday')+'</span><strong>'+tr('Pizza-Dienstag','Pizza Tuesday')+'</strong><b>9,90 €</b></div><div class="df-offer'+(weekday==='Wednesday'?' is-today':'')+'"><img class="df-offer-dish" src="https://neu.due-fratelli-neuenhagen.de/media/gericht-pasta.jpg" alt="'+tr('Pastagericht aus der Küche von Due Fratelli','Pasta from Due Fratelli')+'" decoding="async" referrerpolicy="no-referrer"><span>MERCOLEDÌ '+today('Wednesday')+'</span><strong>'+tr('Pasta-Mittwoch','Pasta Wednesday')+'</strong><b>9,90 €</b></div><p class="df-offer-note">'+tr('Welche Gerichte zur Aktion gehören, erfahrt ihr direkt im Restaurant.','Ask the restaurant which dishes are included in the offer.')+'</p></section><section class="df-info-panel df-regular-panel"><h2>'+tr('Öffnungszeiten','Opening hours')+'</h2>'+row(tr('Montag','Monday'),tr('Ruhetag','Closed'),true)+row(tr('Dienstag – Freitag','Tuesday – Friday'),ntcGastroHoursText(ntcGastroSchedule.weekday))+row(tr('Samstag – Sonntag','Saturday – Sunday'),ntcGastroHoursText(ntcGastroSchedule.weekend))+'<p class="df-offer-note">'+tr('An Feiertagen können die Zeiten abweichen.','Hours may vary on public holidays.')+'</p></section>'+holidays+'</div></article>';
}
function infoSlideDuration(){
  const cfg=typeof infoTiming==='undefined'?null:infoTiming;
  const valid=n=>Number.isInteger(n)&&n>=5&&n<=120;
  const key=String(screens[slide]||'').replace(/^priority:/,'');
  const group=key.startsWith('holiday:advent:')?'holiday:advent':key==='holiday:ntc-birthday'?key:key.startsWith('holiday:')?'holiday':key.split(':')[0];
  const configured=cfg&&valid(cfg.dwell);
  const override=configured?(cfg.overrides?.[key]??cfg.overrides?.[group]):undefined;
  const occasionDefault=group==='holiday:ntc-birthday'?18:group==='holiday'||group==='holiday:advent'?16:group==='event-greeting'||group==='greeting'?15:0;
  if(valid(override))return override*1000;
  return occasionDefault?occasionDefault*1000:configured?cfg.dwell*1000:dwell;
}
function infoControls(){
  const visible=view==='info'&&!(typeof demoBasic!=='undefined'&&demoBasic);
  $('info-controls').hidden=!visible;$('info-controls').setAttribute('aria-label',tr('Informationsmodus','Information mode'));
  if(!visible)return;
  const prev=tr('Vorherige Infoseite','Previous info page'),next=tr('Nächste Infoseite','Next info page');
  for(const [id,label] of [['info-prev',prev],['info-next',next]]){
    $(id).setAttribute('aria-label',label);$(id).title=label;
  }
  const toggle=$('info-toggle'),label=infoPaused?tr('Automatik fortsetzen','Resume automatic rotation'):tr('Automatik anhalten','Pause automatic rotation');
  toggle.setAttribute('aria-label',label);toggle.title=label;toggle.setAttribute('aria-pressed',String(infoPaused));
  $('info-pause-icon').hidden=infoPaused;$('info-play-icon').hidden=!infoPaused;
  $('info-position').textContent=(slide+1)+' / '+screens.length;
  $('info-position').setAttribute('aria-label',tr('Infoseite ','Info page ')+(slide+1)+' / '+screens.length);
  $('mode').textContent=infoPaused?tr('Informationsmodus · angehalten','Information mode · paused'):t().info;
  updateInfoCountdown();
}
function updateInfoCountdown(now=Date.now()){
  const counter=$('info-countdown');
  counter.hidden=view!=='info'||(typeof demoBasic!=='undefined'&&demoBasic);
  if(counter.hidden)return;
  const remaining=Math.max(0,Math.ceil((infoPaused?infoPauseUntil-now:infoSlideDuration()-(now-started))/1000));
  const label=infoPaused?tr('Pause','Pause'):tr('Weiter in','Next in');
  const text=label+': '+remaining+' s';
  if(counter.textContent!==text)counter.textContent=text;
  counter.dataset.paused=String(infoPaused);
  counter.title=infoPaused?tr('Automatische Fortsetzung nach 25 Sekunden ohne Eingabe','Automatically resumes after 25 seconds of inactivity'):tr('Zeit bis zur nächsten Infoseite','Time until next info page');
}
function tickInfo(now=Date.now()){
  if(infoPaused&&now>=infoPauseUntil){
    started=now-infoElapsed;infoPaused=false;infoPauseUntil=0;
    infoControls();
  }
  if(!infoPaused&&now-started>=infoSlideDuration())stepInfo(1);
  updateInfoProgress(now);updateInfoCountdown(now);
}
function infoInput(){
  last=Date.now();
  if(pilot&&!nightActive)nightLastInput=last;
  if(view==='info'&&infoPaused){infoPauseUntil=last+infoPauseLimit;updateInfoCountdown(last);}
}
function updateInfoProgress(now=Date.now()){
  const elapsed=infoPaused?infoElapsed:now-started;
  $('progress').style.setProperty('--progress',Math.max(0,Math.min(100,elapsed/infoSlideDuration()*100))+'%');
}
function stepInfo(direction){
  if(view!=='info')return;
  slide=(slide+direction+screens.length)%screens.length;
  started=Date.now();infoElapsed=0;
  render();updateInfoProgress(started);updateInfoCountdown(started);
}
function toggleInfoPause(){
  if(view!=='info')return;
  const now=Date.now();
  if(infoPaused){started=now-infoElapsed;infoPaused=false;infoPauseUntil=0;}
  else{infoElapsed=Math.max(0,Math.min(infoSlideDuration(),now-started));infoPaused=true;infoPauseUntil=now+infoPauseLimit;}
  infoControls();updateInfoProgress(now);
}
function languageButtonContent(current){
  return current==='de'?'<svg class="language-flag" viewBox="0 0 60 36" aria-hidden="true" focusable="false"><path fill="#012169" d="M0 0h60v36H0z"/><path stroke="#fff" stroke-width="8" d="m0 0 60 36M60 0 0 36"/><path stroke="#C8102E" stroke-width="3" d="m0 0 30 18m0 0 30 18m0-36L30 18m0 0L0 36"/><path fill="#fff" d="M24 0h12v36H24zM0 12h60v12H0z"/><path fill="#C8102E" d="M27 0h6v36h-6zM0 15h60v6H0z"/></svg><span>EN</span>':'<svg class="language-flag" viewBox="0 0 60 36" aria-hidden="true" focusable="false"><path fill="#000" d="M0 0h60v12H0z"/><path fill="#DD0000" d="M0 12h60v12H0z"/><path fill="#FFCE00" d="M0 24h60v12H0z"/></svg><span>DE</span>';
}
function syncLanguageButton(){
  const button=$('language'),label=lang==='de'?'Switch to English':'Auf Deutsch wechseln';
  button.innerHTML=languageButtonContent(lang);
  button.setAttribute('aria-label',label);
  button.title=label;
}
function render(){if(nightActive||premiereActive||view==='caretaker')return;syncPremiereLaunch();syncDemoEdition();const cw=$('caretaker-launch');if(cw){cw.hidden=demoBasic;cw.title=tr('Platzwart-/Adminbereich','Caretaker / admin area');cw.setAttribute('aria-label',cw.title);}const l=t();document.documentElement.lang=lang;$('club').textContent=hallProfile?tr('NTC 93 · Tennishalle','NTC 93 · Indoor hall'):personalBrand?personalBrand.name:l.club;$('mode').textContent=view==='info'?l.info:'';$('mode').hidden=view!=='info';$('mode-dot').hidden=view!=='info';document.body.classList.toggle('ntc-live',pilot);$('demo').hidden=pilot;$('demo').textContent=ntcShowcase?'VORFÜHRUNG · BEISPIELDATEN':pilot?'':(demoEditionHost?(demoBasic?'BASIC':'PLUS')+' · '+tr('BEISPIELDATEN','SAMPLE DATA'):tr('TENNILO · BEISPIELDATEN','TENNILO · SAMPLE DATA'));$('notice').textContent=ntcShowcase?'Demo: keine echten Buchungen, Sperren oder Meldungen.':hallProfile?tr('Hallenprofil · Live-Daten über eBuSy und nuLiga','Indoor profile · Live data from eBuSy and nuLiga'):pilot?tr('Vereinsmeldungen von ntc93.com · Buchung über eBuSy.','Club news from ntc93.com · Booking via eBuSy.'):tr('Buchungen, Mannschaften, News und Sponsoren sind fiktiv.','Bookings, teams, news and sponsors are fictional.');$('credit-label').textContent=tr('Design & Entwicklung','Design & development');$('footer-product').title=tr('TENNILO ClubDisplay kennenlernen','Discover TENNILO ClubDisplay');$('footer-product').setAttribute('aria-label',$('footer-product').title);const productLink=$('product-link');if(productLink){productLink.hidden=true;productLink.textContent=tr('Zur Produktseite ↗','Product page ↗');productLink.href=lang==='de'?'https://tennilo.de/clubdisplay/':'https://tennilo.de/en/clubdisplay/';}syncLanguageButton();syncFullscreen();renderWeatherHeader();infoControls();
renderNav();
const active=view==='info'?smartScreenKey(screens[slide]):view;document.body.classList.toggle('match-screen',active==='teams'||active==='results');document.body.classList.toggle('weather-screen',active==='weather');document.body.classList.toggle('court-screen',active==='courts');document.body.classList.toggle('event-screen',active==='calendar');document.body.classList.toggle('weekend-screen',active.startsWith('weekend:'));document.body.classList.toggle('sponsor-screen',active==='partner');document.body.classList.toggle('occupancy-screen',active==='welcome');document.body.classList.toggle('hour-map-screen',active==='court-hour-map');document.body.classList.toggle('greeting-screen',greetingMatches.has(active)||greetingEvents.has(active)||active.startsWith('holiday:'));document.body.classList.toggle('restaurant-screen',active==='restaurant');document.body.classList.toggle('product-ad-screen',active==='product-ad');let html='';
if(greetingMatches.has(active))html=matchGreetingView(active);else if(greetingEvents.has(active))html=eventGreetingView(active);else if(active.startsWith('holiday:'))html=smartHolidayView(active);else if(active.startsWith('weekend:'))html=smartWeekendView(active);else if(active==='open-countdown')html=smartCountdownView();else if(active==='partners'||active.startsWith('partners:'))html=partnerBoardView(active);else switch(active){
case 'product-ad':html=productPageMarkup(0);break;
case 'welcome':html=occupancyView();break;
case 'court-hour-map':html=courtHourMapView();break;
case 'home':{
  const tiles=[
    ['courts',hallProfile?tr('Hallenbelegung','Indoor schedule'):l.booking,hallProfile?tr('Belegungsplan der beiden Hallenplätze ansehen.','View the schedule for both indoor courts.'):pilot?tr('Außenplätze buchen und die Belegung der Hallenplätze ansehen.','Book outdoor courts and view indoor court availability.'):tr('Platzbelegung ansehen und eine Buchung ausprobieren.','View court availability and try a simulated booking.')],
    ['calendar',l.upcoming,tr('Veranstaltungen, Vereinsfeiern und weitere Clubtermine entdecken.','Explore upcoming events, club celebrations and other dates.')],
    ['teams',l.matches,tr('Heim- und Auswärtsspiele, Spielzeiten und Ergebnisse ansehen.','View home and away matches, match times and results.')],
    ['weather',tr('Wetter','Weather'),tr('Aktuelles Wetter, Vorhersage und Niederschlagsradar für Neuenhagen.','Current weather, forecasts and precipitation radar for Neuenhagen.')],
    ['news',l.announcements,tr('Vereinsmeldungen, Hinweise und Informationen aus dem Club.','Read club announcements, notices and information.')]
  ];
  if(partnerBoardData?.enabled)tiles.push(['partners',tr('Spielpartner gesucht','Find a partner'),tr('Gesuch erstellen oder Spielpartner finden.','Create a request or find a partner.')]);
  tiles.push(['defect-book',tr('Platzwart-Buch','Maintenance book'),tr('Schäden melden und den Bearbeitungsstand ansehen.','Report damage and check progress.')]);
  tiles.push(['lost-found',tr('Lost & Found','Lost & Found'),tr('Fundstücke und vermisste Gegenstände.','Found and missing items.')]);
  html='<div class="home-welcome"><h1>'+esc(hallProfile?tr('Willkommen in der Tennishalle','Welcome to the indoor hall'):l.welcome)+'</h1><p>'+esc(l.intro)+'</p></div><div class="home-tiles'+(tiles.length>=8?' home-tiles-eight home-tiles-six home-tiles-maintenance':tiles.length>=6?' home-tiles-six home-tiles-maintenance':'')+'">'+tiles.map(([key,title,description])=>'<button type="button" class="tile home-tile" data-action="'+key+'"><span class="home-tile-top"><span class="home-tile-label">'+sectionIcon(key)+'<strong>'+esc(title)+'</strong></span><svg class="home-tile-arrow" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span><span class="home-tile-description">'+esc(description)+'</span></button>').join('')+'</div>'+communityStart()+(pilot?'<div class="premiere-home-links"><button data-action="intro">'+tr('So funktioniert ClubDisplay','How ClubDisplay works')+'</button><button data-action="feedback">'+tr('Feedback geben','Give feedback')+'</button></div>':'');
  break;
}
case 'courts':if(pilot){html=ebusyView();break;}if(ntcShowcase){html=hallProfile?ebusyView():showcaseBookingView();break;}html='<h1>'+l.booking+'</h1><p>'+l.select+'</p>'+courtList();if(court!==null)html+='<div class="panel" style="margin-top:1rem"><h2>'+l.court+' '+court+'</h2><p>'+l.slot+'</p><div class="actions">'+button(l.confirm,'confirm','primary')+button(l.reset,'reset')+'</div><p role="status" class="message">'+message+'</p></div>';break;
case 'calendar':html=eventView();break;
case 'teams':html=matchView();break;
 case 'results':html=matchView('results');break;
case 'weather':html=weatherView();if(!radarBusy)refreshRadar();break;
case 'news':html=newsView(demoBasic);break;
case 'restaurant':html=(pilot||ntcShowcase)?restaurantView():demoRestaurantView(demoBasic);break;
case 'partner':html=sponsorView();break;
}
$('language').disabled=pilot&&view==='courts'&&interactiveCourtMode();const embeddedBooking=(pilot||(ntcShowcase&&hallProfile))&&active==='courts',readingNews=active==='news'&&view==='news'&&!!openedNews;document.body.classList.toggle('news-reading',readingNews);$('screen').innerHTML=embeddedBooking||readingNews?html:'<div class="fit-content">'+html+'</div>';if(view==='info'&&!demoBasic)wireInfoLinks(active);syncBookingExpansion();if(!embeddedBooking&&!readingNews)fitActiveScreen();if(active==='weather')inspectRadarImage();clock();}

// Compact public demo follows the matching CSS media query; never shrink text to fit a phone.
function demoResponsiveLayout(){
  return demoEditionHost&&window.matchMedia('(max-width:900px), (orientation:portrait)').matches;
}
function fitResponsiveDemo(screen,content){
  content.style.height='';content.style.minHeight='';content.style.transform='';content.style.width='100%';
  delete content.dataset.restaurantDensity;
  const list=content.querySelector('.fixture-list'),pager=content.querySelector('.match-pages');
  if(list&&pager){for(const card of list.children)card.hidden=false;pager.hidden=true;}
  const layout=content.querySelector('.wx-layout'),controls=content.querySelector('.wx-pages');
  if(layout&&controls){
    const shown=view==='info'?'all':weatherPage;
    const panels={now:layout.querySelector('.wx-current'),hours:layout.querySelector('.wx-hours'),days:layout.querySelector('.wx-daily'),radar:layout.querySelector('.wx-radar')};
    screen.dataset.weatherLayout=shown;
    controls.hidden=view==='info';
    for(const [key,panel] of Object.entries(panels))if(panel)panel.hidden=shown!=='all'&&shown!==key;
    for(const button of controls.querySelectorAll('button')){
      button.hidden=false;
      button.setAttribute('aria-pressed',String(button.dataset.action==='weather-page:'+shown));
    }
    const map=layout.querySelector('.wx-radar-map');if(map)map.style.width='';
  }
}
// Allocate space using rendered content, not viewport-size guesses. Recompute on resize and data changes.
function fitRestaurantScreen(screen,content,available){
  content.style.height='auto';content.style.minHeight='0';content.style.transform='';content.style.transformOrigin='top center';
  const measure=()=>Math.max(content.scrollHeight,content.getBoundingClientRect().height);
  content.dataset.restaurantDensity=available<420?'compact':'normal';
  let natural=measure();
  if(natural>available){content.dataset.restaurantDensity='compact';natural=measure();}
  if(natural>available){content.dataset.restaurantDensity='tight';natural=measure();}
  const scale=Math.min(1,(available-1)/Math.max(1,natural),screen.clientWidth/Math.max(1,content.scrollWidth));
  if(scale<1)content.style.transform='scale('+Math.max(.01,scale)+')';
  else content.style.minHeight=available+'px';
}
$('screen').addEventListener('load',event=>{
  if(event.target.tagName==='IMG'&&document.body.classList.contains('restaurant-screen'))requestAnimationFrame(fitActiveScreen);
},true);
function fitHourMapScreen(screen,content,available){
  const layout=content.querySelector('.hour-map-layout'),roster=content.querySelector('.hour-map-roster');
  if(!layout||!roster)return;
  // Measure the real booking list without squeezing it into a fixed-height flex box.
  content.style.height='auto';content.style.minHeight='0';content.style.transform='';content.dataset.hourMapNatural='1';
  const natural=Math.max(content.scrollHeight,content.getBoundingClientRect().height);
  const scale=Math.min(1,(available-2)/Math.max(1,natural));
  if(scale<1){
    // Use the full available width after scaling, and remeasure wrapping.
    content.style.width=(screen.clientWidth/Math.max(.01,scale))+'px';
    const adjusted=Math.max(content.scrollHeight,content.getBoundingClientRect().height);
    const finalScale=Math.max(.01,Math.min(scale,(available-2)/Math.max(1,adjusted)));
    content.style.transformOrigin='top left';content.style.transform='scale('+finalScale+')';
  }else{
    delete content.dataset.hourMapNatural;
    content.style.height=available+'px';
  }
}
function fitActiveScreen(){
  const screen=$('screen'), content=screen.querySelector('.fit-content');
  if(!content)return;
  content.style.transform='';content.style.width='100%';
  screen.dataset.weatherLayout='';
  if(demoResponsiveLayout()){fitResponsiveDemo(screen,content);return;}
  const available=screen.clientHeight;
  if(available<=0)return;
  if(document.body.classList.contains('restaurant-screen')){fitRestaurantScreen(screen,content,available);return;}
  if(document.body.classList.contains('hour-map-screen')){fitHourMapScreen(screen,content,available);return;}
  if(document.body.classList.contains('match-screen')||document.body.classList.contains('event-screen')){
    const isEvent=document.body.classList.contains('event-screen'),prefix=isEvent?'event':'match';
    const list=content.querySelector('.fixture-list'),pager=content.querySelector('.match-pages');
    if(list&&pager){
      const cards=Array.from(list.children);
      for(const card of cards)card.hidden=false;
      pager.hidden=false;
      const gap=parseFloat(getComputedStyle(list).rowGap)||0;
      // Include all actual rendered chrome (heading, filter, source, pagination, margins).
      const total=content.getBoundingClientRect().height;
      const budget=Math.max(1,available-(total-list.getBoundingClientRect().height)-4);
      const groups=[];let group=[],used=0;
      // A grid consumes vertical space per row, not per individual tile.
      const rows=[];
      for(const card of cards){
        const rect=card.getBoundingClientRect(),row=rows[rows.length-1];
        if(row&&Math.abs(rect.top-row.top)<1){row.cards.push(card);row.height=Math.max(row.height,rect.height);}
        else rows.push({top:rect.top,height:rect.height,cards:[card]});
      }
      for(const row of rows){
        if(group.length&&used+gap+row.height>budget){groups.push(group);group=[];used=0;}
        used+=(group.length?gap:0)+row.height;group.push(...row.cards);
      }
      if(group.length)groups.push(group);
      const page=view==='info'?0:Math.max(0,Math.min(isEvent?eventPage:matchPage,groups.length-1));
      if(view!=='info'){if(isEvent)eventPage=page;else matchPage=page;}
      const shown=new Set(groups[page]||[]);
      for(const card of cards)card.hidden=!shown.has(card);
      pager.hidden=groups.length<=1||view==='info';
      pager.querySelector('.match-page-number').textContent=(page+1)+' / '+groups.length;
      pager.querySelector('[data-action="'+prefix+'-prev"]').disabled=page<=0;
      pager.querySelector('[data-action="'+prefix+'-next"]').disabled=page>=groups.length-1;
    }
  }else{
    const layout=content.querySelector('.wx-layout'), controls=content.querySelector('.wx-pages');
    if(layout&&controls){
      const panels={now:layout.querySelector('.wx-current'),hours:layout.querySelector('.wx-hours'),days:layout.querySelector('.wx-daily'),radar:layout.querySelector('.wx-radar')};
      const map=layout.querySelector('.wx-radar-map');
      if(map){
        map.style.width='';
        // Size the square map by the remaining vertical space; never stretch its projection.
        const panel=panels.radar;
        const overhead=panel.getBoundingClientRect().height-map.getBoundingClientRect().height;
        const chrome=content.getBoundingClientRect().height-layout.getBoundingClientRect().height;
        const left=layout.querySelector('.wx-left');
        const overview=view==='info'||weatherPage==='all';
        const leftHeight=screen.clientWidth>=920&&overview&&left&&[panels.now,panels.hours,panels.days].every(p=>p&&!p.hidden)?left.getBoundingClientRect().height:Infinity;
        map.style.width=Math.max(80,Math.min(map.clientWidth,available-chrome-overhead-8,leftHeight-overhead))+'px';
      }
      // Keep the full dashboard whenever it fits. Otherwise expose full-sized pages.
      const needsPages=screen.clientWidth<920||content.getBoundingClientRect().height>available-2;
      const selected=view==='info'?'all':weatherPage;
      let shown=selected;
      if(needsPages&&selected==='all')shown='now';
      screen.dataset.weatherLayout=shown;
      controls.hidden=!needsPages&&selected==='all';
      for(const [key,panel] of Object.entries(panels))if(panel)panel.hidden=shown!=='all'&&shown!==key;
      for(const button of controls.querySelectorAll('button')){
        const key=button.dataset.action.split(':')[1];
        button.hidden=key==='all'&&needsPages;
        button.setAttribute('aria-pressed',String(key===shown));
      }
      if(map&&shown==='radar'){
        map.style.width='';
        const overhead=panels.radar.getBoundingClientRect().height-map.getBoundingClientRect().height;
        const chrome=content.getBoundingClientRect().height-layout.getBoundingClientRect().height;
        map.style.width=Math.max(80,Math.min(map.clientWidth,available-chrome-overhead-8))+'px';
      }
    }
  }
  // Extreme viewport sizes and unusually long names: keep all remaining content visible.
  const natural=content.getBoundingClientRect().height;
  if(natural>available&&natural>0){
    const scale=available/natural;
    // A uniformly scaled partner board must still meet both screen edges.
    // Keep its right-hand QR panel and title aligned with the navigation.
    if(content.querySelector('.partner-board')){
      content.style.width=(screen.clientWidth/scale)+'px';
      const adjusted=content.getBoundingClientRect().height;
      if(adjusted>natural){
        const smaller=available/adjusted;
        content.style.width=(screen.clientWidth/smaller)+'px';
        content.style.transform='scale('+smaller+')';
        return;
      }
    }
    content.style.transform='scale('+scale+')';
  }
}
let fitFrame=0;
function scheduleScreenFit(){
  cancelAnimationFrame(fitFrame);
  fitFrame=requestAnimationFrame(()=>{
    if(!(pilot&&view==='courts')&&!openedNews)render();
  });
}

function premiereAvailable(now=Date.now()){
  return pilot&&new URLSearchParams(location.search).get('premiere')==='1';
}
function syncPremiereLaunch(now=Date.now()){
  syncShowcaseLaunch(now);
  const b=$('premiere-launch');if(b){b.hidden=hallProfile||!premiereAvailable(now);b.textContent=tr('Premiere','Premiere');}
}
function premierePages(){
  return [
    ['birthday','33 Jahre NTC 93','6. Dezember 1993 – 6. Dezember 2026',tr('Danke an alle, die unseren Verein mit Leben füllen.','Thank you to everyone who brings our club to life.')],
    ['welcome',tr('Ein neues Kapitel im Clubhaus','A new chapter in the clubhouse'),tr('Willkommen beim NTC ClubDisplay','Welcome to NTC ClubDisplay'),tr('Unser digitales Informations- und Buchungsterminal. Für unseren Verein. Für euch.','Our digital information and booking terminal. For our club. For you.')],
    ['touch',tr('Einfach antippen','Simply tap'),tr('1 · Vom Infomodus zum Menü','1 · From info mode to menu'),tr('Berührt den Bildschirm und entdeckt die verschiedenen Bereiche.','Touch the screen to discover the different sections.')],
    ['courts',tr('Plätze im Blick','Courts at a glance'),tr('2 · Platzbelegung und Buchung','2 · Availability and booking'),tr('Im Vereinsnetz Außenplätze buchen, Außen- und Hallenbelegung ansehen und freie Plätze finden.','Book outdoor courts, view outdoor and indoor occupancy and find free courts on the club network.')],
    ['teams',tr('Immer informiert','Stay informed'),tr('3 · Das Vereinsleben auf einen Blick','3 · Club life at a glance'),tr('Punktspiele, Ergebnisse, Mannschaftstabellen, Termine, Wetter, Neuigkeiten, Gastronomie und Spielpartnerbörse.','League matches, results, standings, events, weather, news, restaurant and playing partners.')],
    ['greeting-summer',tr('Mannschaftsbegrüßung · Sommer','Team welcome · Summer'),tr('Automatische Platzorientierung','Automatic court directions'),tr('Beispiel mit Außenplätzen','Example with outdoor courts')],
    ['greeting-winter',tr('Mannschaftsbegrüßung · Winter','Team welcome · Winter'),tr('Automatische Platzorientierung','Automatic court directions'),tr('Beispiel mit Hallenplätzen','Example with indoor courts')],
    ['hall',tr('Auch in der Halle','In the indoor hall too'),tr('Eigenes Hallenterminal · H1 und H2','Dedicated indoor terminal · H1 and H2'),tr('Hallenbelegung, Punktspiele und Termine direkt vor Ort. nuScore 2.0 über die Punktspielansicht öffnen.','Indoor occupancy, league matches and events on site. Open nuScore 2.0 from the league match view.')],
    ['defects',tr('Schäden einfach melden','Report damage easily'),tr('Digitales Platzwart-Buch','Digital maintenance book'),tr('Schadensstelle markieren, Beschreibung ergänzen und vor dem Absenden per QR-Code bis zu fünf Fotos vom Smartphone hinzufügen. Mit Fotozähler und privater Vorschau.','Mark the damaged area, add a description and scan the QR code to add up to five smartphone photos before submitting. With a photo counter and private previews.')],
    ['lost',tr('Lost & Found','Lost & Found'),tr('Das digitale Fundbüro','The digital lost and found'),tr('Gefundene oder vermisste Gegenstände melden. Über die Startkachel zum Fundbüro, per Smartphone neue Meldungen einreichen.','Report found or missing items. Open the lost and found from the home tile; submit new listings with your smartphone.')],
    ['admin',tr('Platzwart-/Adminbereich','Caretaker / admin area'),tr('Alles im geschützten Bereich','Everything in a protected area'),tr('Belegung und Platzsperren verwalten, Schadensmeldungen bearbeiten sowie Fotos und Fundbüro-Einträge prüfen und freigeben. Zugang per PIN.','Manage occupancy and court blocks, process damage reports, and review and approve photos and lost and found listings. PIN protected.')],
    ['info',tr('Zurück zum Infomodus','Back to information mode'),tr('Automatische Anzeige','Automatic display'),tr('Über die Navigation oder nach einer kurzen Pause wechselt ClubDisplay zurück in den Infomodus.','Use the navigation or wait a short while to return to information mode.')],
    ['feedback',tr('Eure Meinung zählt','Your opinion matters'),tr('Helft uns, ClubDisplay weiterzuentwickeln.','Help us improve ClubDisplay.'),tr('QR-Code scannen und Ideen oder Anregungen senden. Ohne Namen und E-Mail-Adresse.','Scan the QR code and send ideas or suggestions. No name or email required.')],
    ['end',tr('Viel Spaß beim Entdecken!','Enjoy exploring!'),tr('Ein Display. Unser Verein.','One display. Our club.'),tr('Entwickelt für den NTC – mit TENNILO ClubDisplay.','Developed for NTC – with TENNILO ClubDisplay.')]
  ];
}
let premiereSelection=null;
function premiereRender(){
  const pages=premiereSelection||premierePages(),p=pages[premiereIndex];if(!p)return;
  const [kind,title,sub,copy]=p;
  const icons={welcome:'home',touch:'home',courts:'courts',teams:'teams',hall:'nuscore-demo',defects:'defect-book',lost:'lost-found',admin:'cw-block',info:'info',end:'home'};
  const art=kind==='birthday'?'<div class="premiere-confetti" aria-hidden="true">'+Array.from({length:36},(_,i)=>'<i style="--x:'+((i*37+7)%100)+'%;--delay:-'+(i%9*.6)+'s;--turn:'+(i*29%180)+'deg"></i>').join('')+'</div><img class="premiere-logo" src="assets/'+(ntcHost?'ntc93-logo-2026.png':'ntc93-logo.png')+'" alt="NTC 93">':kind==='feedback'?'<div class="premiere-qr">'+partnerQrSvg(feedbackUrl,tr('QR-Code zum Feedback','Feedback QR code'))+'</div>':'<div class="premiere-icon">'+sectionIcon(icons[kind]||'home')+'</div>';
  if(kind==='greeting-summer'||kind==='greeting-winter'){
    // Isolated presentation examples: no change to fixtures, occupancy, or live rotation.
    const winter=kind==='greeting-winter';
    const sample={date:winter?'2026-12-06T14:00:00+01:00':'2027-06-06T10:00:00+02:00',home:'Neuenhagener Tennisclub 93',away:tr('TC Beispielverein','Sample tennis club'),league:'H30 VL',isHome:true,score:null};
    const assigned=winter?['H1','H2']:['2','3','4'];
    $('premiere-content').innerHTML='<article class="premiere-page premiere-wayfinding"><div class="premiere-wayfinding-heading"><span>'+esc(tr('NTC CLUBDISPLAY · VEREINSPREMIERE','NTC CLUBDISPLAY · CLUB PREMIERE'))+'</span><h1>'+esc(title)+'</h1><p>'+esc(tr('DEMONSTRATION · Fiktives Heimspiel und Beispiel-Platzzuordnung','DEMONSTRATION · Fictional home match and sample court assignment'))+'</p></div>'+matchGreetingMarkup(sample,assigned)+'</article>';
  }else $('premiere-content').innerHTML='<article class="premiere-page premiere-'+kind+'">'+art+'<div class="premiere-copy"><p class="premiere-kicker">'+(premiereMode==='full'?tr('NTC CLUBDISPLAY · VEREINSPREMIERE','NTC CLUBDISPLAY · CLUB PREMIERE'):premiereMode==='intro'?tr('NTC CLUBDISPLAY · KURZANLEITUNG','NTC CLUBDISPLAY · QUICK GUIDE'):tr('NTC CLUBDISPLAY · FEEDBACK','NTC CLUBDISPLAY · FEEDBACK'))+'</p><h1>'+esc(title)+'</h1><h2>'+esc(sub)+'</h2><p>'+esc(copy)+'</p>'+(kind==='feedback'?'<span>clubdisplay.ntc93.de/feedback.php</span>':'')+'</div></article>';
  $('premiere-position').textContent=(premiereIndex+1)+' / '+pages.length;
  $('premiere-prev').disabled=premiereIndex===0;
  $('premiere-pause').textContent=premierePaused?tr('Fortsetzen','Resume'):tr('Pause','Pause');
  $('premiere-next').textContent=premiereIndex===pages.length-1?tr('Fertig','Done'):tr('Weiter ›','Next ›');
  $('premiere-stop').textContent=tr('Beenden','Exit');
}
function startPremiere(mode='full'){
  if(!pilot||nightActive||premiereActive||view==='caretaker'||adminDialog.open||(mode==='full'&&!premiereAvailable())||(view==='courts'&&interactiveCourtMode()))return;
  const pages=premierePages();premiereSelection=mode==='intro'?pages.filter(p=>['touch','courts','teams','info'].includes(p[0])):mode==='feedback'?pages.filter(p=>p[0]==='feedback'):pages;
  premiereIndex=0;premiereActive=true;premiereMode=mode;premiereLastInput=Date.now();premierePaused=mode==='feedback';premiereRemaining=premiereDwell;premiereDeadline=Date.now()+premiereDwell;
  $('premiere-overlay').hidden=false;document.body.classList.add('premiere-active');
  for(const el of document.querySelectorAll('body>header,body>main,body>nav,body>footer'))el.inert=true;
  premiereRender();$('premiere-stop').focus();
}
function stopPremiere(){
  if(!premiereActive)return;
  premiereActive=false;premiereSelection=null;$('premiere-overlay').hidden=true;document.body.classList.remove('premiere-active');
  for(const el of document.querySelectorAll('body>header,body>main,body>nav,body>footer'))el.inert=false;
  nightLastInput=Date.now();go('info');
}
function premiereStep(delta,now=Date.now()){
  if(!premiereActive)return;
  const next=premiereIndex+delta;
  if(next>=premiereSelection.length){stopPremiere();return;}
  if(next<0)return;
  premiereIndex=next;premiereRemaining=premiereDwell;premiereDeadline=now+premiereDwell;premiereRender();
}
function premiereTick(now=Date.now()){
  if(!premiereActive)return false;
  if(now-premiereLastInput>=300000){stopPremiere();return false;}
  if(!premierePaused&&now>=premiereDeadline)premiereStep(1,now);
  return premiereActive;
}
// Single schedule for the NTC gastro and rest mode; times are Berlin local.
const ntcGastroSchedule={
  weekday:[14,22],weekend:[12,22],
  special:{'2026-12-06':[16,22],'2026-12-24':null,'2026-12-25':[12,22],'2026-12-26':[12,22],'2026-12-31':[14,22],'2027-01-01':[14,22]}
};
function restLocalParts(ms){
  const fmt=restLocalParts.fmt||(restLocalParts.fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
  return Object.fromEntries(fmt.formatToParts(new Date(ms)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
}
function restDateKey(ms){const p=restLocalParts(ms);return p.year+'-'+String(p.month).padStart(2,'0')+'-'+String(p.day).padStart(2,'0');}
function restDateAt(day,hour=0,minute=0){
  const [y,m,d]=day.split('-').map(Number),target=Date.UTC(y,m-1,d,hour,minute);let guess=target;
  for(let i=0;i<3;i++){const p=restLocalParts(guess),actual=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);if(actual===target)break;guess+=target-actual;}
  return guess;
}
function restShiftDate(day,delta){return new Date(Date.parse(day+'T00:00:00Z')+delta*86400000).toISOString().slice(0,10);}
function ntcGastroHours(day){
  if(Object.prototype.hasOwnProperty.call(ntcGastroSchedule.special,day))return ntcGastroSchedule.special[day];
  const weekday=new Date(day+'T00:00:00Z').getUTCDay();return weekday===1?null:weekday===0||weekday===6?ntcGastroSchedule.weekend:ntcGastroSchedule.weekday;
}
function ntcGastroHoursText(hours){return hours.map(h=>String(h).padStart(2,'0')+':00').join('–');}
function restClubhouseEvent(e){
  return e&&typeof e.title==='string'&&e.title.trim()&&e.cancelled!==true&&e.cancelled!=='true'&&String(e.status||'').toLowerCase()!=='cancelled'&&/\b(?:clubhaus|klubhaus|vereinsheim|clubhouse)\b/i.test(String(e.venue||''));
}
function restSchedule(now=Date.now(),data=eventData){
  const minute=Math.floor(now/60000);
  if(restSchedule.cache?.minute===minute&&restSchedule.cache.data===data)return restSchedule.cache.value;
  const today=restDateKey(now),ranges=[];
  for(let i=-1;i<=8;i++){
    const day=restShiftDate(today,i),hours=ntcGastroHours(day);
    if(hours)ranges.push([restDateAt(day,hours[0]),restDateAt(day,hours[1])]);
  }
  // Explicit NTC display opening on 6 December 2026, independent of the calendar and showcase.
  if(today<='2026-12-07'&&restShiftDate(today,8)>='2026-12-06')ranges.push([restDateAt('2026-12-06',10),restDateAt('2026-12-06',16)]);
  const events=data?.status!=='unavailable'&&Array.isArray(data?.events)?data.events:[];
  for(const e of events){
    if(!restClubhouseEvent(e))continue;
    const start=Date.parse(e.start),end=Date.parse(e.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
    if(restDateKey(start)==='2026-12-06'&&/geburtstag/i.test(e.title)){
      // The display opens at 10:00, even if the birthday calendar appointment changes.
      ranges.push([restDateAt('2026-12-06',10),Math.max(end,restDateAt('2026-12-06',16))]);
    }else ranges.push([start-1800000,end]);
  }
  const value={active:ranges.some(([a,z])=>now>=a&&now<z),next:ranges.map(r=>r[0]).filter(a=>a>now).sort((a,b)=>a-b)[0]??null};
  restSchedule.cache={minute,data,value};return value;
}
function nightWindow(now=Date.now()){
  return !restSchedule(now).active;
}
function nightShouldSleep(now,lastInput,initial,modal){
  return nightWindow(now)&&!modal&&(initial||now-lastInput>=nightIdle);
}
function renderNightClock(now=Date.now()){
  const minute=Math.floor(now/60000);if(minute===nightLastMinute)return;nightLastMinute=minute;
  const locale=lang==='de'?'de-DE':'en-GB',date=new Date(now);
  $('night-clock').textContent=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Berlin'}).format(date);
  $('night-date').textContent=new Intl.DateTimeFormat(locale,{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Berlin'}).format(date);
  $('night-hint').textContent=tr('Bildschirm berühren zum Aufwecken','Touch the screen to wake');
  const next=pilot?restSchedule(now).next:null;
  const nextText=next===null?'':new Intl.DateTimeFormat(locale,{timeZone:'Europe/Berlin',...(restDateKey(next)===restDateKey(now)?{}:{weekday:'short',day:'numeric',month:'numeric'}),hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(next));
  $('night-label').textContent=tr('Ruhemodus','Rest mode')+(nextText?' · '+tr('wieder aktiv ab ','active again at ')+nextText+(lang==='de'?' Uhr':''):'');
  const shift=Math.floor(minute/10)%5; $('night-content').style.setProperty('--shift-x',((shift-2)*9)+'px');$('night-content').style.setProperty('--shift-y',((shift*3%5-2)*7)+'px');
}
function refreshDayData(){
  refreshLeague();refreshEvents();refreshWeather();refreshNews();refreshMatchball();refreshPartnerBoard();if(pilot)refreshOccupancy();
}
function leaveNightMode(interactive=false){
  if(!nightActive)return;
  nightActive=false;document.body.classList.remove('night-mode');$('night-screen').hidden=true;
  for(const el of document.querySelectorAll('body>header,body>main,body>nav,body>footer'))el.inert=false;
  nightLastMinute=-1;
  if(interactive)nightLastInput=Date.now();
  if(nightPreserveBooking){
    // Leave the existing iframe attached: do not reload or reset a booking session.
    nightPreserveBooking=false;last=Date.now();clock();refreshDayData();return;
  }
  go(interactive?'home':'info');clock();refreshDayData();
}
function startDemoRestMode(now=Date.now()){
  if(pilot||(!demoEditionHost&&!ntcShowcase)||demoBasic||nightActive||premiereActive||view==='caretaker'||adminDialog.open||$('personal-demo-dialog')?.open)return;
  const logo=$('night-logo'),brand=$('brand-logo');logo.src=brand.src;logo.alt=brand.alt;
  nightPreserveBooking=false;nightLastMinute=-1;
  infoPaused=false;infoElapsed=0;infoPauseUntil=0;started=now;
  nightActive=true;document.body.classList.add('night-mode');$('night-screen').hidden=false;
  for(const el of document.querySelectorAll('body>header,body>main,body>nav,body>footer'))el.inert=true;
  renderNightClock(now);$('night-screen').focus({preventScroll:true});
}
function syncNightMode(now=Date.now(),initial=false){
  // The public demo never enters or leaves rest mode based on time or inactivity.
  if(typeof hallProfile!=='undefined'&&hallProfile)return false; // Hall pilot: independent of restaurant hours until its own operating schedule is defined.
  if(!pilot){if(nightActive)renderNightClock(now);return nightActive;}
  if(premiereActive||(typeof nuscoreDemoActive!=='undefined'&&nuscoreDemoActive()))return false;
  if(nightActive){if(!nightWindow(now)){leaveNightMode();return false;}renderNightClock(now);return true;}
  const modal=adminDialog.open||$('product-dialog')?.open||$('club-service-dialog')?.open||view==='caretaker'||$('defect-dialog')?.open||$('personal-demo-dialog')?.open||(typeof matchReportActive==='function'&&matchReportActive());
  if(!nightShouldSleep(now,nightLastInput,initial,modal))return false;
  // Cover a booking view without removing its iframe; never force an auto-update during that session.
  nightPreserveBooking=view==='courts'&&interactiveCourtMode()&&!!document.querySelector('#screen iframe.booking-frame');
  if(!nightPreserveBooking&&view!=='info'){view='info';slide=0;openedNews=null;court=null;message='';}
  infoPaused=false;infoElapsed=0;infoPauseUntil=0;started=now;
  if(!nightPreserveBooking)last=Math.min(last,now-nightIdle);
  nightActive=true;document.body.classList.add('night-mode');$('night-screen').hidden=false;
  for(const el of document.querySelectorAll('body>header,body>main,body>nav,body>footer'))el.inert=true;
  renderNightClock(now);return true;
}
function clock(){const now=new Date();const locale=lang==='de'?'de-DE':'en-GB';$('clock').textContent=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'}).format(now);$('date').textContent=new Intl.DateTimeFormat(locale,{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Berlin'}).format(now);}
let reportRequest=0;
function matchReportActive(){return !!($('match-report-dialog')?.open||$('standings-dialog')?.open);}
function reportRows(rows){
  return rows.map((r,i)=>{
    const score=String(r.points||'').match(/^(\d+)\s*:\s*(\d+)$/);
    const winner=score&&Number(score[1])!==Number(score[2])?(Number(score[1])>Number(score[2])?'home':'away'):'';
    const names=(list,side)=>'<td class="report-player '+(winner===side?'report-winner':'')+'">'+(Array.isArray(list)?list.map(esc).join('<br>'):'')+'</td>';
    return '<tr><td class="report-number">'+(i+1)+'</td>'+names(r.home,'home')+names(r.away,'away')+[0,1,2].map(n=>'<td>'+esc(r.sets?.[n]||'–')+'</td>').join('')+'<td class="report-points">'+esc(!r.points||r.points==='0:0'?tr('Offen','Pending'):r.points)+'</td></tr>';
  }).join('');
}
async function openMatchReport(id){
  if(view!=='teams'||!/^\d{1,12}$/.test(id))return;
  const match=leagueData?.matches?.find(m=>m.report?.id===id&&(m.score||fixturePartial(m))&&(pilot||m.demoDetails));
  const dialog=$('match-report-dialog'),content=$('match-report-content');if(!match||!dialog)return;
  const token=++reportRequest;
  $('match-report-title').textContent=tr('Spielbericht','Match report')+' · '+teamAndLeague(match).team;
  $('match-report-summary').textContent=shortClub(match.home)+' – '+shortClub(match.away)+'  |  '+(fixturePartial(match)?tr('Zwischenstand ','Interim score ')+(match.interim_score??'–'):match.score)+(fixturePartial(match)&&(match.status==='interrupted'||fixtureContinuation(match)||Date.now()>=Date.parse(match.date)+6*3600000)?' · '+tr('Nachholtermin: ','Continuation: ')+(fixtureContinuation(match)||tr('Noch offen','Not yet scheduled')):'');
  $('match-report-close').textContent=tr('Schließen','Close');
  content.innerHTML='<p role="status">'+tr('Einzel und Doppel werden geladen …','Loading singles and doubles …')+'</p>';
  if(!dialog.open)dialog.showModal();
  try{
    let data;
    if(!pilot)data={status:'ok',...match.demoDetails};
    else{
      const response=await fetch('nuliga.php?report='+encodeURIComponent(id),{cache:'no-store',signal:cdFetchTimeout(35000)});
      if(!response.ok)throw Error('HTTP');
      data=await response.json();
    }
    if(data.status!=='ok')throw Error('report unavailable');
    if(token!==reportRequest||!dialog.open)return;
    const table=(title,rows)=>'<section><h3>'+title+'</h3>'+(Array.isArray(rows)&&rows.length?'<div class="report-table-scroll"><table><thead><tr><th>#</th><th>'+esc(shortClub(match.home))+'</th><th>'+esc(shortClub(match.away))+'</th><th>1.</th><th>2.</th><th>3.</th><th>'+tr('MP','MP')+'</th></tr></thead><tbody>'+reportRows(rows)+'</tbody></table></div>':'<p>'+tr('Keine veröffentlichten Matches.','No published matches.')+'</p>')+'</section>';
    content.innerHTML=table(tr('Einzel','Singles'),data.singles)+table(tr('Doppel','Doubles'),data.doubles)+'<p class="match-source">'+(pilot?tr('Quelle: offizieller nuLiga-Spielbericht · TVBB','Source: official nuLiga match report · TVBB'):tr('Fiktive Matches · TENNILO-Demo','Fictional matches · TENNILO demo'))+'</p>';
  }catch{if(token===reportRequest&&dialog.open)content.innerHTML='<p role="status">'+tr('Spielbericht derzeit nicht verfügbar. Bitte später erneut versuchen.','Match report currently unavailable. Please try again later.')+'</p>';}
}

let standingsData=null,standingsBusy=false,standingsSeason='',standingsLoadedAt=0,standingGroup=null,standingRequest=0,standingActiveKey='';
function demoStandings(){
  const club=(typeof ntcShowcase!=='undefined'&&ntcShowcase)?'Neuenhagener Tennisclub 93':typeof personalBrand!=='undefined'&&personalBrand?personalBrand.name:'TC Demo';
  const season=smartSeason()==='winter'?'Winter '+new Date().getFullYear()+'/'+(new Date().getFullYear()+1):'Sommer '+new Date().getFullYear();
  const teams=['Damen 30','Damen 40','Herren','Herren 30','Herren 40','Herren 50','Herren 60','U12'].map((name,i)=>{
    const rank=i%3+1,rows=['TC Beispielpark',club,'TC Musterstadt','TC Grünwald'];
    const own=rows.splice(1,1)[0];rows.splice(rank-1,0,own);
    const table=rows.map((n,k)=>({rank:k+1,name:n,own:n===club,played:'2',wins:String(3-Math.max(1,k+1)),draws:'0',losses:String(Math.min(2,k)),points:['4:0','2:2','2:2','0:4'][k],match_points:['10:2','7:5','5:7','2:10'][k]}));
    const matches=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]].map(([a,b],k)=>({date:new Date(demoStart+(k-4)*7*86400000).toISOString().slice(0,10),time:'10:00',home:rows[a],away:rows[b],score:k<4?'4:2':null,report:k<4?{id:String(90000000100+i*10+k)}:null}));
    return {id:'demo-'+i,name,season,group:i%2?'Verbandsliga':'Bezirksliga',rank,total:4,points:table[rank-1].points,played:'2',table,matches,dataStatus:'ok'};
  });
  return {status:'ok',updated:new Date().toISOString(),teams};
}

// Compare German/English team designations independently of the display language;
// keep Roman team numbers distinct (I and II must never be conflated).
function standingTeamKey(name){
  return String(name??'').toLowerCase().replace(/\s*\(\d+er\)\s*$/,'').replace(/\bmännlich\b/g,'m').replace(/\bweiblich\b/g,'w').replace(/\b(?:herren|men)\b/g,'h').replace(/\b(?:damen|women)\b/g,'d').replace(/[^a-z0-9äöüß]/g,'').replace(/(?<![ivx])i$/,'');
}
function standingFixtureKey(m){
  const prefix=String(m.league??'').trim().match(/^(U\d{1,2}\s*[mw]?|[DH](?:\s*\d{2})?[mw]?|Mixed|Mid)(?=\s|$)/iu)?.[1];
  if(!prefix)return '';
  const suffix=String(m.home??'').trim().match(/\s+(I{1,3}|IV|V|VI{0,3}|IX|X)$/u)?.[1]??'';
  return standingTeamKey(prefix+' '+suffix);
}
function standingActiveTeams(teams,data,now=Date.now()){
  const active=new Map();
  if(data?.status!=='ok')return active;
  const clubKey=v=>shortClub(v).toLowerCase().replace(/[^\p{L}\d]/gu,'');
  const localTime=value=>new Date(value).toLocaleTimeString('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  for(const m of data.matches||[]){
    if(m.isHome!==true||m.score||m.cancelled===true||m.cancelled==='true'||['cancelled','postponed'].includes(m.status))continue;
    const start=Date.parse(m.status==='interrupted'?m.rescheduled_at??'':m.date);
    if(!Number.isFinite(start)||smartDate(start)!==smartDate(now)||now<start||now>=start+6*3600000)continue;
    const mid=m.report?.id;
    let hits=mid?teams.filter(t=>(t.homeFixtures||[]).some(f=>f.reportId===mid)):[];
    if(!hits.length){
      const nameKey=standingFixtureKey(m);
      const names=teams.filter(t=>nameKey&&standingTeamKey(t.name)===nameKey);
      const scheduled=names.filter(t=>(t.homeFixtures||[]).some(f=>f.date===smartDate(start)&&f.time===localTime(start)&&clubKey(f.opponent)===clubKey(m.away)));
      hits=scheduled.length?scheduled:names.length===1?names:[];
    }
    // Ambiguous groups must not be highlighted.
    if(hits.length===1)active.set(hits[0].id,start);
  }
  return active;
}
function standingOrderedTeams(data,season,now=Date.now()){
  const teams=(data?.teams||[]).filter(t=>t.season===season);
  const active=standingActiveTeams(teams,leagueData,now);
  return teams.map(t=>({...t,activeHome:active.has(t.id),activeStart:active.get(t.id)??0})).sort((a,b)=>Number(b.activeHome)-Number(a.activeHome)||(a.activeHome&&b.activeHome?a.activeStart-b.activeStart:0));
}
function syncStandingPriority(now=Date.now()){
  if(view!=='teams'||matchFilter!=='standings'||matchReportActive())return;
  const data=pilot?standingsData:demoStandings();
  const key=standingOrderedTeams(data,standingsSeason,now).filter(t=>t.activeHome).map(t=>t.id).join('|');
  if(key!==standingActiveKey){matchPage=0;render();}
}

function standingsView(){
  const data=pilot?standingsData:demoStandings();
  if(!data)return '<div class="panel">'+tr('Mannschaftstabellen werden geladen …','Loading team standings …')+'</div>';
  if(!data.teams?.length)return '<div class="panel">'+tr('Mannschaftstabellen momentan nicht verfügbar.','Team standings currently unavailable.')+' <button data-action="standing-refresh">'+tr('Erneut laden','Retry')+'</button></div>';
  const seasons=[...new Set(data.teams.map(t=>t.season))];
  const now=new Date(),winter=smartSeason()==='winter',year=now.getFullYear()-(winter&&now.getMonth()<4?1:0);
  const preferred=seasons.find(s=>new RegExp((winter?'winter':'sommer')+'\\s+'+year,'i').test(s));
  if(!seasons.includes(standingsSeason))standingsSeason=preferred||seasons[0];
  const ordered=standingOrderedTeams(data,standingsSeason);
  const activeKey=ordered.filter(t=>t.activeHome).map(t=>t.id).join('|');
  if(activeKey!==standingActiveKey){matchPage=0;standingActiveKey=activeKey;}
  // Matchcenter-style tiles: heading, group and equal-width metric blocks.
  const cards=ordered.map(t=>{
    const rank=t.rank??'–',points=t.points||'–';
    const group=t.group||'–';
    const status=t.activeHome?tr('Heimspiel · läuft','Home match · in progress'):t.dataStatus==='cached'?tr('Zwischengespeichert','Cached'):'';
    return '<button type="button" class="standing-card'+(t.activeHome?' standing-active-home':'')+'" data-action="standing-team:'+esc(t.id)+'" title="'+esc(t.name+' · '+group+(status?' · '+status:''))+'"><span class="standing-card-heading"><strong>'+esc(t.name)+'</strong><span aria-hidden="true" class="standing-card-arrow">→</span></span><span class="standing-card-group" title="'+esc(group)+'">'+esc(group)+'</span><span class="standing-card-status'+(t.activeHome?' standing-home-marker':'')+'">'+(t.activeHome?'● ':'')+esc(status)+'</span><span class="standing-card-numbers"><span class="standing-stat"><strong class="standing-rank">'+esc(rank)+'</strong><small>'+tr('Tabellenplatz','Rank')+(t.total?' / '+esc(t.total):'')+'</small></span><span class="standing-stat"><strong class="standing-points">'+esc(points)+'</strong><small>'+tr('Punkte','Points')+'</small></span></span></button>';
  }).join('');
  return '<div class="standing-toolbar"><label>'+tr('Saison','Season')+' <select id="standing-season">'+seasons.map(s=>'<option value="'+esc(s)+'"'+(s===standingsSeason?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label><span>'+tr('Mannschaft wählen für Gruppentabelle und Spielplan','Select a team for standings and schedule')+'</span></div><div class="fixture-list standing-list">'+cards+'</div><div class="actions match-pages"><button data-action="match-prev">‹</button><span class="match-page-number"></span><button data-action="match-next">›</button></div><p class="match-source">'+(pilot?tr('Quelle: NTC-Matchcenter · nuLiga','Source: NTC matchcenter · nuLiga'):tr('Fiktive Mannschaften · TENNILO-Demo','Fictional teams · TENNILO demo'))+(data.status==='stale'?' · '+tr('Zwischengespeichert','Cached'):'')+'</p>';
}
async function refreshStandings(){
  if(!pilot||standingsBusy||view!=='teams'||matchFilter!=='standings')return;
  if(standingsData?.teams?.length&&Date.now()-standingsLoadedAt<60000)return;
  standingsBusy=true;
  try{
    const response=await fetch('nuliga.php?standings=1',{cache:'no-store',signal:cdFetchTimeout(22000)});
    if(!response.ok)throw Error('HTTP');const data=await response.json();if(!Array.isArray(data.teams))throw Error('invalid');
    standingsData=data;standingsLoadedAt=Date.now();
  }catch{standingsData=standingsData?.teams?.length?{...standingsData,status:'stale'}:{status:'unavailable',teams:[]};}
  finally{standingsBusy=false;if(view==='teams'&&matchFilter==='standings')render();}
}
function standingDate(m){return m.date?new Date(m.date+'T12:00:00Z').toLocaleDateString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric'})+(m.time?' · '+m.time:''):tr('Termin offen','Date pending');}
function standingGroupMarkup(data){
  const t=data.team;
  const cols=[['rank','#'],['name',tr('Mannschaft','Team')],['played','B'],['wins','S'],['draws','U'],['losses','N'],['points',tr('Punkte','Points')],['match_points','MP'],['sets',tr('Sätze','Sets')],['games',tr('Spiele','Games')]];
  const table=t.table?.length?'<div class="report-table-scroll"><table class="standing-table"><thead><tr>'+cols.map(([k,label])=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+t.table.map(r=>'<tr'+(r.own?' class="standing-own"':'')+'>'+cols.map(([k])=>'<td>'+esc(r[k]??'–')+(k==='rank'&&['position','promoted'].includes(r.promotion_status)?' ↑':k==='rank'&&['position','relegated'].includes(r.relegation_status)?' ↓':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>'+tr('Keine Gruppentabelle verfügbar.','No group table available.')+'</p>';
  const games=(data.matches||[]).map(m=>{
    const partial=fixturePartial(m),score=partial?m.interim_score:m.score;
    const label=partial?tr('Zwischenstand','Interim score')+' '+(score??'–'):score||tr('Offen','Pending');
    const own=(t.table||[]).find(r=>r.own)?.name;
    return '<tr'+(own&&(m.home===own||m.away===own)?' class="standing-own"':'')+'><td>'+esc(standingDate(m))+'</td><td>'+esc(shortClub(m.home))+'</td><td>'+esc(shortClub(m.away))+'</td><td>'+(m.report&&score?'<button class="standing-score'+(partial?' standing-partial':'')+'" data-action="standing-report:'+esc(m.report.id)+'">'+esc(label)+' ↗</button>':esc(label))+'</td></tr>';
  }).join('');
  return '<h3>'+tr('Gruppentabelle','Group standings')+'</h3>'+table+'<h3>'+tr('Alle Begegnungen der Gruppe','All group fixtures')+'</h3>'+(data.scheduleStatus==='unavailable'?'<p>'+tr('Gruppenspielplan vorübergehend nicht verfügbar.','Group schedule temporarily unavailable.')+'</p>':games?'<div class="report-table-scroll"><table class="standing-table"><thead><tr><th>'+tr('Termin','Date')+'</th><th>'+tr('Heim','Home')+'</th><th>'+tr('Gast','Away')+'</th><th>'+tr('Ergebnis','Result')+'</th></tr></thead><tbody>'+games+'</tbody></table></div>':'<p>'+tr('Noch keine Begegnungen verfügbar.','No fixtures available yet.')+'</p>')+'<p class="match-source">'+(pilot?tr('Quelle: nuLiga / TVBB · NTC-Matchcenter','Source: nuLiga / TVBB · NTC matchcenter'):tr('Fiktive Beispieldaten','Fictional sample data'))+([data.status,data.scheduleStatus,t.dataStatus].some(s=>s==='stale'||s==='cached')?' · '+tr('Zwischengespeicherte Daten','Cached data'):'')+'</p>';
}
async function openStandingGroup(id){
  if(view!=='teams'||matchFilter!=='standings')return;
  const t=(pilot?standingsData:demoStandings())?.teams?.find(t=>t.id===id);if(!t)return;
  const dialog=$('standings-dialog'),content=$('standings-content'),token=++standingRequest;
  standingGroup=null;$('standings-title').textContent=t.name;$('standings-subtitle').textContent=t.season+' · '+t.group;$('standings-close').textContent=tr('Schließen','Close');
  content.innerHTML='<p>'+tr('Gruppenspielplan wird geladen …','Loading group fixtures …')+'</p>';
  if(!dialog.open)dialog.showModal();
  try{
    let data;
    if(!pilot)data={status:'ok',team:t,matches:t.matches,scheduleStatus:'ok'};
    else{const response=await fetch('nuliga.php?standings=1&group='+encodeURIComponent(id),{cache:'no-store',signal:cdFetchTimeout(22000)});if(!response.ok)throw Error('HTTP');data=await response.json();}
    if(token!==standingRequest||!dialog.open)return;
    if(!data.team||!Array.isArray(data.matches))throw Error('invalid');standingGroup=data;content.innerHTML=standingGroupMarkup(data);
  }catch{if(token===standingRequest&&dialog.open)content.innerHTML='<p>'+tr('Gruppendaten derzeit nicht verfügbar.','Group data currently unavailable.')+'</p>';}
}
async function openStandingReport(id){
  if(!$('standings-dialog').open||!standingGroup)return;
  const m=standingGroup.matches.find(m=>m.report?.id===id&&(m.score||m.interim_score));if(!m)return;
  const dialog=$('match-report-dialog'),content=$('match-report-content'),token=++reportRequest;
  $('match-report-title').textContent=tr('Spielbericht','Match report');
  $('match-report-summary').textContent=shortClub(m.home)+' – '+shortClub(m.away)+' | '+(fixturePartial(m)?tr('Zwischenstand ','Interim score '):'')+(m.interim_score??m.score);
  $('match-report-close').textContent=tr('Zurück zur Gruppe','Back to group');
  content.innerHTML='<p>'+tr('Einzel und Doppel werden geladen …','Loading singles and doubles …')+'</p>';
  if(!dialog.open)dialog.showModal();
  try{
    let data;
    if(!pilot){data={status:'ok',singles:[1,2,3,4].map((n,i)=>({home:['Demo '+n],away:['Beispiel '+n],sets:i<3?['6:3','6:4','']:['3:6','4:6',''],points:i<3?'1:0':'0:1'})),doubles:[{home:['Demo 1','Demo 2'],away:['Beispiel 1','Beispiel 2'],sets:['6:4','6:3',''],points:'1:0'},{home:['Demo 3','Demo 4'],away:['Beispiel 3','Beispiel 4'],sets:['4:6','3:6',''],points:'0:1'}]};}
    else{const response=await fetch('nuliga.php?standings=1&group='+encodeURIComponent(standingGroup.team.id)+'&groupReport='+encodeURIComponent(id),{cache:'no-store',signal:cdFetchTimeout(25000)});if(!response.ok)throw Error('HTTP');data=await response.json();}
    if(token!==reportRequest||!dialog.open)return;
    if(!['ok','stale'].includes(data.status))throw Error('invalid');
    const table=(title,rows)=>'<section><h3>'+title+'</h3>'+(rows?.length?'<div class="report-table-scroll"><table><thead><tr><th>#</th><th>'+esc(shortClub(m.home))+'</th><th>'+esc(shortClub(m.away))+'</th><th>1.</th><th>2.</th><th>3.</th><th>MP</th></tr></thead><tbody>'+reportRows(rows)+'</tbody></table></div>':'<p>'+tr('Keine veröffentlichten Matches.','No published matches.')+'</p>')+'</section>';
    content.innerHTML=table(tr('Einzel','Singles'),data.singles)+table(tr('Doppel','Doubles'),data.doubles)+'<p class="match-source">'+(pilot?tr('Quelle: offizieller nuLiga-Spielbericht','Source: official nuLiga report'):tr('Fiktive Matches · TENNILO-Demo','Fictional matches · TENNILO demo'))+'</p>';
  }catch{if(token===reportRequest&&dialog.open)content.innerHTML='<p>'+tr('Spielbericht nicht verfügbar oder noch nicht veröffentlicht.','Match report unavailable or not yet published.')+'</p>';}
}
setInterval(()=>{if(!nightActive&&!matchReportActive())refreshStandings();},60000);
$('standings-close').addEventListener('click',()=>$('standings-dialog').close());
$('standings-dialog').addEventListener('close',()=>{standingRequest++;standingGroup=null;last=Date.now();});
document.addEventListener('change',e=>{if(e.target.id==='standing-season'){standingsSeason=e.target.value;matchPage=0;render();}});

$('match-report-close')?.addEventListener('click',()=>$('match-report-dialog').close());
$('match-report-dialog')?.addEventListener('close',()=>{reportRequest++;last=Date.now();});
function go(next){if(demoBasic)next='info';if(demoResponsiveLayout()&&next!==view)window.scrollTo(0,0);hourMapSelection='';openedNews=null;if(next!=='courts'||view!=='courts')bookingExpanded=false;if(next==='weather'&&view!=='weather')weatherPage='all';if((pilot||ntcShowcase)&&next==='courts'&&view!=='courts')courtMode=hallProfile?'indoor':'widget';if(next==='calendar')eventPage=0;if(next==='teams'){matchFilter='home';matchPage=0;}view=next;court=null;message='';last=started=Date.now();if(next==='info'){slide=0;infoPaused=false;infoElapsed=0;infoPauseUntil=0;}render();}
// Keep the passive rotation, but route a touch to the content the visitor touched.
// Existing explicit buttons and native links take precedence over these surface shortcuts.
function wireInfoLinks(active){
  const screen=$('screen');
  const mark=(selector,target,url='')=>{for(const el of screen.querySelectorAll(selector)){
    if(el.closest('[data-action],a,button'))continue;
    el.dataset.infoTarget=target;
    if(url)el.dataset.infoUrl=url;
    if(target==='external'){el.style.cursor='default';return;}
    // Do not turn a container with its own controls into a nested interactive element.
    if(!el.querySelector('button,a,input,select,textarea,[tabindex]')){
      el.setAttribute('role',target==='external'?'link':'button');el.tabIndex=0;
    }
    el.style.cursor='pointer';
  }};
  if(active==='welcome'){
    mark('.occupancy-roster-outdoor .occupancy-roster-row','courts-outdoor');
    mark('.occupancy-roster-indoor .occupancy-roster-row,.hall-court-card','courts-indoor');
  }
  if(active==='weather'){
    for(const [cls,key] of [['current','now'],['hours','hours'],['daily','days'],['radar','radar']])mark('.wx-'+cls,'weather-'+key);
  }
  if(active==='teams'||active==='results'||active.startsWith('weekend:')){
    mark('.fixture-card:not(.event-card)',active==='results'?'results':'teams');
    for(const el of screen.querySelectorAll('.fixture-card[data-info-report]')){
      el.dataset.infoTarget='report';el.setAttribute('aria-label',tr('Spielbericht öffnen','Open match report'));
    }
  }
  if(active==='calendar'||active.startsWith('weekend:')){
    mark('.event-card','calendar');
    if(pilot)for(const card of screen.querySelectorAll('.event-card')){
      const url=card.querySelector('[data-event-url]')?.dataset.eventUrl;
      // Event QR codes remain scannable; touching the card opens the calendar.
    }
  }
  if(active==='open-countdown')mark('.smart-countdown-grid article','calendar');
  if(active==='restaurant'&&pilot)mark('.df-simple-logo,.df-website-block,.df-simple-phone,.df-offer-panel','external','https://www.due-fratelli-neuenhagen.de/');
  if(active==='product-ad'){
    mark('.product-feature','product');
    mark('.product-brochure-qr','external','https://tennilo.de/');
  }
  if(active==='partners'||active.startsWith('partners:')){
    mark('.partner-board-card','partners');
    if(pilot){
      mark('.partner-board-qr,.partner-board-qr-purpose','external','https://clubdisplay.ntc93.de/spielpartner/');
      for(const el of screen.querySelectorAll('.partner-request-code[data-info-url]')){
        if(el.dataset.infoUrl){el.dataset.infoTarget='external';el.removeAttribute('role');el.removeAttribute('tabindex');el.style.cursor='default';}
      }
    }
  }
}
function infoNavigate(target){
  if(view!=='info'||demoBasic)return;
  const active=smartScreenKey(screens[slide]),item=target.closest('[data-info-target]');
  let dest=item?.dataset.infoTarget;
  if(!dest){
    if(greetingMatches.has(active))dest='teams';
    else if(greetingEvents.has(active)||active==='open-countdown'||active.startsWith('weekend:'))dest='calendar';
    else if(active.startsWith('partners:'))dest='partners';
    else dest=({welcome:'courts','court-hour-map':'court-hour-map',teams:'teams',results:'results',calendar:'calendar',news:'news',weather:'weather',restaurant:'restaurant',partner:'partner',partners:'partners','product-ad':'product'})[active]||'home';
  }
  if(dest==='external'){
    // All destinations are generated by the display or the existing validated event URL helper.
    // External information remains available via QR codes, not browser navigation.
    return;
  }
  if(dest==='product'){productOpen();return;}
  if(dest==='partners'){partnerPage=active.startsWith('partners:')?Number(active.split(':')[1])||0:0;go('partners');return;}
  if(dest==='report'){
    const id=item.dataset.infoReport;go('teams');matchFilter='results';matchPage=0;render();openMatchReport(id);return;
  }
  if(dest==='results'){go('teams');matchFilter='results';matchPage=0;render();return;}
  if(dest.startsWith('weather-')){go('weather');weatherPage=dest.slice(8);render();return;}
  if(dest==='courts-indoor'||dest==='courts-outdoor'){
    go('courts');if(pilot||ntcShowcase){courtMode=hallProfile||dest==='courts-indoor'?'indoor':'widget';render();}return;
  }
  go(dest);
}
document.addEventListener('keydown',e=>{
  if(view!=='info'||demoBasic||nightActive||premiereActive||!['Enter',' '].includes(e.key))return;
  const el=e.target.closest?.('#screen [data-info-target][tabindex="0"]');
  if(el&&e.target===el){e.preventDefault();el.click();}
});
document.addEventListener('click',e=>{if(nightActive||premiereActive||demoBasic||view==='caretaker'||$('defect-dialog')?.open||$('product-dialog')?.open||$('club-service-dialog')?.open)return;infoInput();const b=e.target.closest('[data-action]');if(!b){if(e.target.closest('a'))return;if(view==='info'&&e.target.closest('#screen'))infoNavigate(e.target);return;}const a=b.dataset.action;if(a==='defect-book'){defectOpen();}else if(a==='lost-found'){csOpenLost();}else if(a.startsWith('hour-route:')&&(view==='court-hour-map'||(view==='info'&&smartScreenKey(screens[slide])==='court-hour-map'))){const key=a.slice(11),selected=hourMapSelection===key;if(view==='info')go('court-hour-map');hourMapSelection=selected?'':key;render();}else if(a==='standing-refresh'){standingsLoadedAt=0;refreshStandings();}else if(a.startsWith('standing-team:')){openStandingGroup(a.slice(14));}else if(a.startsWith('standing-report:')){openStandingReport(a.slice(16));}else if(a.startsWith('match-report:')){openMatchReport(a.slice(13));}else if(a==='nuscore-demo'&&(pilot||ntcShowcase||(demoEditionHost&&!demoBasic))&&(view==='teams'||hallProfile)){openNuscoreDemo();}else if(a==='intro'||a==='feedback'){startPremiere(a);}else if(a==='info-prev'){stepInfo(-1);}else if(a==='info-next'){stepInfo(1);}else if(a==='info-toggle'){toggleInfoPause();}else if(a.startsWith('news-open:')&&(view==='news'||(view==='info'&&smartScreenKey(screens[slide])==='news'))){const index=Number(a.split(':')[1]);const p=(pilot?newsData:demoNews())?.posts?.[index];if(p){openedNews=p;view='news';render();}}else if(a.startsWith('matchball-open:')&&(view==='news'||(view==='info'&&smartScreenKey(screens[slide])==='news'))){const index=Number(a.split(':')[1]);if(Number.isInteger(index)&&matchballIssues[index]){openedNews={matchballId:matchballIssues[index].id};view='news';render();}}else if(a==='news-back'){openedNews=null;go('news');}else if(a==='news-up'||a==='news-down'){const reader=$('news-article-scroll');if(reader)reader.scrollBy({top:(a==='news-up'?-1:1)*reader.clientHeight*.85,behavior:'smooth'});}else if(a.startsWith('weather-page:')&&weatherActive()){const next=a.split(':')[1];if(['all','now','hours','days','radar'].includes(next)){view='weather';weatherPage=next;render();}}else if(a==='booking-expand'){toggleBookingExpansion();}else if(a==='booking-keepalive'){infoInput();updateBookingIdle();}else if(a.startsWith('court-mode:')&&(pilot||ntcShowcase)&&view==='courts'){const next=a.split(':')[1];if((hallProfile?next==='indoor':['widget','indoor'].includes(next))&&next!==courtMode){courtMode=next;bookingExpanded=false;court=null;message='';render();}}else if(a==='hall-refresh'&&(pilot||ntcShowcase)&&view==='courts'&&courtMode==='indoor'){render();}else if(a==='terminal-retry'&&pilot&&view==='courts'){render();}else if(a==='partners-prev'&&view==='partners'){partnerPage=Math.max(0,partnerPage-1);render();}else if(a==='partners-next'&&view==='partners'){partnerPage++;render();}else if(a==='partners'&&partnerBoardData?.enabled){partnerPage=0;go('partners');}else if(a==='event-prev'){eventPage=Math.max(0,eventPage-1);render();}else if(a==='event-next'){eventPage++;render();}else if(a.startsWith('match:')){matchFilter=a.split(':')[1];matchPage=0;render();if(matchFilter==='standings')refreshStandings();}else if(a==='match-prev'){matchPage=Math.max(0,matchPage-1);render();}else if(a==='match-next'){matchPage++;render();}else if(a.startsWith('court:')){court=Number(a.split(':')[1]);message='';render();}else if(a==='confirm'&&court!==null){message=t().success;render();}else if(a==='reset'){court=null;message='';render();}else if(['info','home','courts','court-hour-map','calendar','teams','news','weather'].includes(a))go(a);});
for(const event of ['pointerdown','keydown','wheel','touchmove'])document.addEventListener(event,()=>{if(!nightActive)infoInput();});
$('demo-rest-launch').addEventListener('click',()=>startDemoRestMode());
$('night-screen').addEventListener('click',e=>{e.stopPropagation();leaveNightMode(true);});
// Moving focus into the embedded booking frame counts as real interaction, not an indefinite exemption.
window.addEventListener('blur',()=>{if(pilot&&!nightActive)setTimeout(()=>{if(view==='courts'&&document.activeElement?.matches('iframe.booking-frame,iframe.hall-frame'))infoInput();},0);});
// The same-origin wrapper can report its own genuine interactions and focus
// entering its external widget. It cannot observe every key inside eBuSy.
window.addEventListener('message',e=>{
  if(!pilot||nightActive||view!=='courts'||!interactiveCourtMode()||e.origin!==location.origin||e.data?.type!=='tennilo-booking-activity')return;
  const frame=document.querySelector('#screen iframe.booking-widget-frame');
  if(frame&&e.source===frame.contentWindow)infoInput();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncNightMode();});
document.addEventListener('keydown',e=>{if(nightActive&&(e.key==='Enter'||e.key===' ')){e.preventDefault();leaveNightMode(true);}});
$('language').addEventListener('click',()=>{if(demoBasic)return;if(pilot&&view==='courts'&&interactiveCourtMode())return;lang=lang==='de'?'en':'de';message='';render();});

const adminDialog=$('admin-dialog'), adminForm=$('admin-form'), adminPin=$('admin-pin'), adminStatus=$('admin-status');
const nuscoreDialog=$('nuscore-demo-dialog');
const nuscoreDemoUrl='https://tende-appsdemo.liga.nu/nuliga/nuscore-tennis2/welcome';
const nuscoreLiveUrl='https://tende-apps.liga.nu/nuliga/nuscore-tennis2/welcome';
function nuscoreDemoActive(){return !!nuscoreDialog?.open;}
function openNuscoreDemo(){
  if((!pilot&&!ntcShowcase&&!(demoEditionHost&&!demoBasic))||nightActive||premiereActive||!nuscoreDialog||nuscoreDialog.open)return;
  if(ntcShowcase){showcaseNuscore();return;}
  $('nuscore-demo-title').textContent=pilot?tr('nuScore 2.0 · Spielbericht','nuScore 2.0 · Match report'):tr('nuScore 2.0 · Testzugang','nuScore 2.0 · Test access');
  $('nuscore-demo-note').textContent=pilot?tr('Produktivsystem · echte Spielberichtserfassung. Vor dem Verlassen in nuScore speichern. Für automatische Updates die Ansicht anschließend vollständig schließen.','Production system · real match reporting. Save in nuScore before leaving. Fully close the view afterwards to allow automatic updates.'):tr('Demo-System · nur Testdaten verwenden. Vor dem Verlassen in nuScore speichern.','Demo system · use test data only. Save in nuScore before leaving.');
  $('nuscore-demo-back').textContent=tr('Zurück zu ClubDisplay','Back to ClubDisplay');
  $('nuscore-demo-end').textContent=pilot?tr('nuScore schließen','Close nuScore'):tr('Testansicht schließen','Close test view');
  if(!$('nuscore-demo-frame')){
    const frame=document.createElement('iframe');frame.id='nuscore-demo-frame';frame.title=pilot?'nuScore 2.0':'nuScore 2.0 Demo';frame.setAttribute('sandbox','allow-scripts allow-forms allow-same-origin');frame.referrerPolicy='no-referrer';frame.src=pilot?nuscoreLiveUrl:nuscoreDemoUrl;$('nuscore-demo-content').append(frame);
  }
  nuscoreDialog.showModal();infoInput();
}
nuscoreDialog.addEventListener('cancel',e=>{e.preventDefault();nuscoreDialog.close();});
nuscoreDialog.addEventListener('close',()=>infoInput());
$('nuscore-demo-back').addEventListener('click',()=>nuscoreDialog.close());
$('nuscore-demo-end').addEventListener('click',()=>{
  if(!window.confirm(pilot?tr('nuScore schließen? Bitte zuerst den Spielbericht in nuScore speichern.','Close nuScore? Save the match report in nuScore first.'):tr('Testansicht schließen? Bitte zuerst in nuScore speichern.','Close test view? Save in nuScore first.')))return;
  $('nuscore-demo-frame')?.remove();nuscoreDialog.close();
});
function syncFullscreen(){
  const active=!!document.fullscreenElement;
  $('fullscreen').textContent=active?'🔒':'⛶';
  $('fullscreen').setAttribute('aria-label',active?tr('Vollbild verlassen – Admin-PIN erforderlich','Exit fullscreen – admin PIN required'):tr('Vollbild starten','Enter fullscreen'));
  $('fullscreen').title=$('fullscreen').getAttribute('aria-label');
}
document.addEventListener('fullscreenchange',syncFullscreen);
$('fullscreen').addEventListener('click',async()=>{
  if(!document.fullscreenElement){
    try{await document.documentElement.requestFullscreen();}catch{ /* Browser may block fullscreen. */ }
    return;
  }
  openAdmin();
});
let adminPinDigits='',adminExitRequested=false,adminGeneration=0;
function adminSetPin(value){
  adminPinDigits=String(value).replace(/[^0-9]/g,'').slice(0,20);
  adminPin.textContent='●'.repeat(adminPinDigits.length);
  adminPin.setAttribute('aria-label',tr('PIN-Ziffern eingegeben: ','PIN digits entered: ')+adminPinDigits.length);
}
function openAdmin(exitRequested=false){
  if(adminDialog.open||ntcShowcase)return;
  adminGeneration++;adminExitRequested=exitRequested===true;
  $('admin-submit').disabled=false;
  $('admin-keypad').hidden=false;
  $('admin-title').textContent=tr('Admin-Freigabe','Admin approval');
  $('admin-label').textContent=tr('Admin-PIN','Admin PIN');
  $('admin-submit').textContent=adminExitRequested?tr('ClubDisplay verlassen','Exit ClubDisplay'):tr('Vollbild verlassen','Exit fullscreen');
  $('admin-cancel').textContent=tr('Abbrechen','Cancel');
  adminSetPin('');adminStatus.textContent='';adminDialog.showModal();adminPin.focus();
}
$('admin-exit-shortcut').hidden=!pilot;
$('admin-exit-shortcut').addEventListener('click',()=>{
  if(!pilot||nightActive||premiereActive||showcaseOuterActive||view==='caretaker'||document.querySelector('dialog[open]'))return;
  openAdmin(true);
});
$('admin-keypad').addEventListener('click',e=>{
  const k=e.target.closest('[data-admin-key]')?.dataset.adminKey;
  if(!k||!adminDialog.open||$('admin-submit').disabled)return;
  adminSetPin(k==='clear'?'':k==='backspace'?adminPinDigits.slice(0,-1):adminPinDigits+k);
  adminStatus.textContent='';adminPin.focus({preventScroll:true});
});
adminForm.addEventListener('keydown',e=>{
  if($('admin-submit').disabled||e.ctrlKey||e.altKey||e.metaKey)return;
  if(/^[0-9]$/.test(e.key)){e.preventDefault();adminSetPin(adminPinDigits+e.key);}
  else if(e.key==='Backspace'){e.preventDefault();adminSetPin(adminPinDigits.slice(0,-1));}
  else if(e.key==='Enter'&&e.target===adminPin){e.preventDefault();$('admin-submit').click();}
});
$('admin-cancel').addEventListener('click',()=>{adminGeneration++;adminSetPin('');adminDialog.close();});
adminDialog.addEventListener('close',()=>{adminGeneration++;adminSetPin('');adminStatus.textContent='';last=Date.now();});
adminForm.addEventListener('submit',async e=>{
  e.preventDefault();
  if(ntcShowcase||$('admin-submit').disabled||!adminDialog.open)return;
  if(adminPinDigits.length<6){adminStatus.textContent=tr('Bitte mindestens sechs PIN-Ziffern eingeben.','Enter at least six PIN digits.');return;}
  $('admin-submit').disabled=true;
  const pin=adminPinDigits,gen=adminGeneration,exitRequested=adminExitRequested;adminSetPin('');
  adminStatus.textContent=tr('Prüfe …','Checking …');
  try{
    const res=await fetch('admin-pin.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin}),cache:'no-store',credentials:'same-origin',signal:cdFetchTimeout(8000)});
    const data=await res.json();
    if(!adminDialog.open||gen!==adminGeneration)return;
    if(res.ok&&data.ok===true){
      if(document.fullscreenElement)await document.exitFullscreen();
      if(gen!==adminGeneration||!adminDialog.open)return;
      if(!exitRequested){adminDialog.close();return;}
      // A regular browser may refuse to close a tab not created by script.
      // Never pretend that OS/browser kiosk mode has been exited.
      try{window.close();}catch{}
      $('admin-keypad').hidden=true;
      $('admin-cancel').textContent=tr('Zurück zum Display','Return to display');
      adminStatus.textContent=tr('Admin-PIN bestätigt. Falls der Browser geöffnet bleibt: Browser-Kioskmodus kann nur auf Windows-Ebene beendet werden (Strg + Alt + Entf).','Admin PIN verified. If the browser remains open, browser kiosk mode can only be exited at OS level (Ctrl + Alt + Delete).');
      return;
    }
    adminStatus.textContent=res.status===429?tr('Zu viele Versuche. Bitte später erneut versuchen.','Too many attempts. Try again later.'):res.status===503?tr('Admin-PIN noch nicht eingerichtet.','Admin PIN not configured.'):tr('PIN nicht korrekt.','Incorrect PIN.');
  }catch{if(adminDialog.open&&gen===adminGeneration)adminStatus.textContent=tr('Prüfung nicht verfügbar.','Verification unavailable.');}
  finally{if(gen===adminGeneration){$('admin-submit').disabled=$('admin-keypad').hidden;if(adminDialog.open&&!$('admin-keypad').hidden)adminPin.focus();}}
});
syncFullscreen();
$('premiere-launch').addEventListener('click',()=>startPremiere());
$('premiere-prev').addEventListener('click',()=>premiereStep(-1));
$('premiere-next').addEventListener('click',()=>premiereStep(1));
$('premiere-stop').addEventListener('click',stopPremiere);
for(const type of ['pointerdown','keydown','touchmove'])$('premiere-overlay').addEventListener(type,()=>{if(premiereActive)premiereLastInput=Date.now();});
$('premiere-pause').addEventListener('click',()=>{if(!premiereActive)return;const now=Date.now();if(premierePaused){premiereDeadline=now+premiereRemaining;premierePaused=false;}else{premiereRemaining=Math.max(0,premiereDeadline-now);premierePaused=true;}premiereRender();});
document.addEventListener('keydown',e=>{if(!premiereActive)return;if(e.key==='Escape'){e.preventDefault();stopPremiere();}else if(e.key==='ArrowRight'){e.preventDefault();premiereStep(1);}else if(e.key==='ArrowLeft'){e.preventDefault();premiereStep(-1);}});
// Inactivity is independent of data refresh and rendering of rotating content.
function infoReturnBlocked(){
  return showcaseOuterActive||premiereActive||nightActive||view==='caretaker'||!!document.querySelector('dialog[open]');
}
function checkInfoReturn(now=Date.now()){
  if(view==='info'||infoReturnBlocked())return;
  // Preserve a real booking session, unless its expanded view already has
  // the existing explicit countdown. Indoor schedules are read-only.
  if(pilot&&view==='courts'&&interactiveCourtMode()&&!bookingExpanded)return;
  if(now-last>=idle)go('info');
}
setInterval(()=>checkInfoReturn(),250);
let lastSmartSecond=-1;
setInterval(()=>{
  const now=Date.now();
  if(showcaseOuterActive||premiereTick(now)||syncNightMode(now))return;
  clock();
  const second=Math.floor(now/1000);
  if(second!==lastSmartSecond){lastSmartSecond=second;syncMatchGreetings(now);if(second%60===0){syncHeaderDecor(now);syncPremiereLaunch(now);}}
  if(infoReturnBlocked())return;
  if(view==='info'){tickInfo(now);refreshOccupancyHour(now);}
  else{
    if(view==='court-hour-map')refreshOccupancyHour(now);
    if(bookingCanExpand()&&bookingExpanded)updateBookingIdle(now);
    $('progress').style.setProperty('--progress','0%');
  }
},250);
window.addEventListener('resize',scheduleScreenFit);
window.addEventListener('resize',fitNtcBrandTitle);
if(ntcHost&&typeof ResizeObserver==='function'){const brandTitleObserver=new ResizeObserver(()=>fitNtcBrandTitle());brandTitleObserver.observe(document.querySelector('body>header .brand'),{box:'content-box'});}
document.addEventListener('fullscreenchange',scheduleScreenFit);
if(document.fonts)document.fonts.ready.then(scheduleScreenFit);
function applyPersonalBrand(brand){
  if(!personalDemo)return;
  personalBrand=brand;
  const root=document.documentElement;
  root.dataset.personalDemo='true';
  root.style.setProperty('--club-color',brand.color);
  const title=$('ntc-brand-title');title.replaceChildren(document.createTextNode(brand.name+' '));
  const small=document.createElement('small');small.textContent='ClubDisplay';title.append(small);
  const logo=$('brand-logo');logo.src=brand.logo||'assets/clubdisplay.png';logo.alt=brand.logo?brand.name:'TENNILO ClubDisplay';
  document.title=brand.name+' · ClubDisplay Demo';
  leagueData=demoLeague();
  syncMatchGreetings();go('home');
}
function initPersonalDemo(){
  if(!personalDemo)return;
  const dialog=$('personal-demo-dialog'),form=$('personal-demo-form'),edit=$('personal-demo-edit');
  edit.hidden=false;
  const open=()=>{last=Date.now();if(personalBrand){$('personal-name').value=personalBrand.name;$('personal-color').value=personalBrand.color;}if(!dialog.open)dialog.showModal();};
  edit.addEventListener('click',open);
  $('personal-cancel').addEventListener('click',()=>dialog.close());
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const name=$('personal-name').value.trim(),color=$('personal-color').value,file=$('personal-logo').files[0],status=$('personal-status'),submit=$('personal-submit');
    if(!name||name.length>60||!/^#[0-9a-f]{6}$/i.test(color))return;
    status.textContent='';submit.disabled=true;
    try{
      let logo=$('personal-remove-logo').checked?'':personalBrand?.logo||'';
      if(file){
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Bitte PNG, JPG oder WebP bis 5 MB wählen.');
        const bitmap=await createImageBitmap(file);
        const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        logo=canvas.toDataURL('image/png');
      }
      applyPersonalBrand({name,color,logo});
      dialog.close();$('personal-logo').value='';$('personal-remove-logo').checked=false;
    }catch(err){status.textContent=err.message||'Logo konnte nicht gelesen werden.';}finally{submit.disabled=false;}
  });
  open();
}


/* Login-free defect book; coordinates stored as bounded points, not user-supplied SVG/HTML. */
const defectDialog=$('defect-dialog'),defectForm=$('defect-form'),defectLocation=$('defect-location'),defectSketch=$('defect-sketch'),defectStatus=$('defect-status');
let defectStrokes=[],defectPointer=null,defectId='',defectBusy=false,defectLastInput=0,defectDone=false;
const defectKinds={line:['Linie kaputt / locker','Court line damaged / loose'],surface:['Loch / Kuhle / Unebenheit','Hole / dip / uneven surface'],hose:['Wasserschlauch / Bewässerung','Hose / watering'],net:['Netz kaputt','Net damaged'],fence:['Zaun / Tor kaputt','Fence / gate damaged'],other:['Sonstiges','Other']};
function defectKindLabel(k){const a=defectKinds[k];return a?tr(a[0],a[1]):tr('Sonstiges','Other');}
function defectLocationLabel(id){
  if((typeof demoEditionHost!=='undefined'&&demoEditionHost)&&/^(?:[1-9]|10|H[1-4])$/.test(id))return fixtureCourtLabel(id);
  if(/^[1-7]$/.test(id))return tr('Außenplatz ','Outdoor court ')+id;
  if(/^H[12]$/.test(id))return tr('Hallenplatz ','Indoor court ')+id;
  return {clubhouse:tr('Clubhaus','Clubhouse'),grounds:tr('Vereinsanlage','Club grounds'),other:tr('Sonstiger Ort','Other location')}[id]||tr('Ort','Location');
}
function defectWorkState(b){return b.doneAt||b.workStatus==='done'?'done':['seen','working'].includes(b.workStatus)?b.workStatus:'new';}
function defectVisibleReports(rows,now=Date.now()/1000){
  return rows.filter(b=>defectWorkState(b)!=='done'||Number(b.doneAt)>now-14*86400);
}
function defectWorkLabel(state){return ({new:tr('Neu','New'),seen:tr('Gesehen','Seen'),working:tr('In Arbeit','In progress'),done:tr('Erledigt','Completed')})[state]||tr('Neu','New');}
function defectWorkBadge(b){const state=defectWorkState(b);return '<span class="defect-work-status defect-work-'+state+'">'+esc(defectWorkLabel(state))+'</span>';}
let defectOverviewBusy=false,defectOverviewLast=0,defectOverviewRows=null,defectDuplicateSignature='';
function defectSelectedCategories(){return [...$('defect-categories').querySelectorAll('input:checked')].map(x=>x.value);}
function defectDamageZones(strokes){
  const zones=new Set();
  for(const stroke of Array.isArray(strokes)?strokes.slice(0,20):[]){
    if(!Array.isArray(stroke))continue;
    for(const p of stroke.slice(0,200)){
      if(!Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||!Number.isInteger(p[1])||p[0]<0||p[0]>1000||p[1]<0||p[1]>560)continue;
      zones.add(Math.min(3,Math.floor(p[1]*4/560))*8+Math.min(7,Math.floor(p[0]*8/1000)));
    }
  }
  return [...zones];
}
function defectOverviewMini(b){
  if(!defectIsCourt(b.location))return '';
  const shared=Array.isArray(b.sharedSketch)?b.sharedSketch:(!pilot&&b.shareSketch===true?b.strokes:null);
  if(Array.isArray(shared)&&shared.length)return '<figure class="defect-overview-sketch">'+defectCourtSvg(shared)+'</figure>';
  const zones=Array.isArray(b.damageZones)?b.damageZones:(!pilot?defectDamageZones(b.strokes):[]);
  const valid=[...new Set(zones.filter(z=>Number.isInteger(z)&&z>=0&&z<32))];
  const pending=new Set(valid),groups=[];
  while(pending.size){
    const first=pending.values().next().value,group=[first];pending.delete(first);
    for(let i=0;i<group.length;i++){
      const n=group[i],x=n%8,y=Math.floor(n/8);
      for(const z of [...pending])if(Math.abs(z%8-x)+Math.abs(Math.floor(z/8)-y)===1){pending.delete(z);group.push(z);}
    }
    groups.push(group);
  }
  const outlines=groups.map(g=>{
    const xs=g.map(z=>z%8),ys=g.map(z=>Math.floor(z/8));
    const x0=Math.min(...xs)*125,x1=(Math.max(...xs)+1)*125,y0=Math.min(...ys)*140,y1=(Math.max(...ys)+1)*140;
    const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)*.47,ry=(y1-y0)*.47;
    const geom=' cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"';
    return '<ellipse'+geom+' fill="none" stroke="#fff" stroke-width="23"/><ellipse'+geom+' fill="none" stroke="#f33232" stroke-width="15"/>';
  }).join('');
  return '<figure class="defect-overview-sketch">'+defectCourtSvg().replace('</svg>','<g class="defect-mini-zones">'+outlines+'</g></svg>')+'</figure>';
}
function defectOverviewRender(resetScroll=false){
  if(!defectDialog.open)return;
  const target=$('defect-overview-list'),focus=$('defect-overview-focus'),confirm=$('defect-duplicate-confirm'),ack=$('defect-duplicate-ack');
  const location=defectLocation.value,categories=defectSelectedCategories(),active=!defectDone;
  const visible=Array.isArray(defectOverviewRows)?defectVisibleReports(defectOverviewRows):[];
  const open=visible.filter(b=>defectWorkState(b)!=='done');
  const completed=visible.filter(b=>defectWorkState(b)==='done').sort((a,b)=>Number(b.doneAt)-Number(a.doneAt));
  const same=active?open.filter(b=>b.location===location):[];
  const duplicate=same.filter(b=>(b.categories||[]).some(k=>categories.includes(k)));
  const signature=JSON.stringify([location,categories,duplicate.map(b=>[b.created,b.categories])]);
  if(signature!==defectDuplicateSignature){ack.checked=false;defectDuplicateSignature=signature;}
  confirm.hidden=!duplicate.length||!active;
  if(!Array.isArray(defectOverviewRows)){focus.textContent='';return;}
  const rows=[...same,...open.filter(b=>!same.includes(b)),...completed];
  $('defect-overview-count').textContent=String(rows.length);
  $('defect-overview-count').setAttribute('aria-label',tr('Offen: ','Open: ')+open.length+' · '+tr('Erledigt: ','Completed: ')+completed.length);
  $('defect-overview-summary').textContent=tr('Offen: ','Open: ')+open.length+' · '+tr('Erledigt (14 Tage): ','Completed (14 days): ')+completed.length;
  focus.classList.toggle('has-matches',same.length>0);
  focus.textContent=!active?'':duplicate.length?tr('Gleiche Kategorie bereits gemeldet. Bitte nur einen neuen Schaden melden.','Same category already reported. Only report a different issue.'):same.length?tr('Bereits gemeldet für ','Already reported for ')+defectLocationLabel(location)+': '+same.length:tr('Keine offene Meldung für ','No open reports for ')+defectLocationLabel(location)+'.';
  const markup=rows.map(b=>{
    const matched=same.includes(b),overlap=duplicate.includes(b),sketch=defectOverviewMini(b);
    return '<article class="defect-overview-row defect-state-'+defectWorkState(b)+(matched?' defect-overview-match':'')+(overlap?' defect-overview-duplicate':'')+(sketch?' has-court-sketch':'')+'" data-defect-location="'+esc(b.location)+'" data-cs-report-index="'+defectOverviewRows.indexOf(b)+'" tabindex="0" role="button" aria-label="'+esc(tr('Meldungsdetails öffnen','Open report details'))+'"><div><strong>'+esc(defectLocationLabel(b.location))+'</strong><span>'+esc((b.categories||[]).map(defectKindLabel).join(' · ')||tr('Sonstiges','Other'))+'</span>'+(overlap?'<small class="defect-duplicate-note">'+tr('Gleiche Kategorie','Same category')+'</small>':'')+'</div>'+defectWorkBadge(b)+'<small class="defect-overview-date">'+(defectWorkState(b)==='done'?tr('Erledigt: ','Completed: '):'')+esc(cwDate(Number(defectWorkState(b)==='done'?b.doneAt:b.created)*1000))+'</small>'+sketch+'</article>';
  }).join('')||'<p class="muted">'+tr('Keine aktuellen Meldungen.','No current reports.')+'</p>';
  if(target.innerHTML!==markup)target.innerHTML=markup;
  if(resetScroll)target.scrollTop=0;
}
async function defectOverviewRefresh(){
  const target=$('defect-overview-list');if(!defectDialog.open||defectOverviewBusy)return;
  defectOverviewBusy=true;defectOverviewLast=Date.now();
  try{
    let rows;
    if(pilot){const r=await fetch('defect-book.php?overview=1',{credentials:'same-origin',cache:'no-store',signal:cdFetchTimeout(10000)});if(!r.ok)throw Error('load');const data=await r.json();if(!data.ok||!Array.isArray(data.issues))throw Error('load');rows=data.issues;}
    else rows=defectVisibleReports(defectDemoGet());
    if(!defectDialog.open)return;
    defectOverviewRows=rows;defectOverviewRender();
  }catch{if(defectDialog.open){$('defect-overview-count').textContent='–';if(defectOverviewRows===null){target.textContent=tr('Übersicht derzeit nicht verfügbar.','Overview currently unavailable.');}else{$('defect-overview-focus').textContent=tr('Letzter bekannter Stand – Aktualisierung nicht verfügbar.','Last known status – update unavailable.');}}}
  finally{defectOverviewBusy=false;}
}
function defectIsCourt(id){return ((typeof demoEditionHost!=='undefined'&&demoEditionHost)?/^(?:[1-9]|10|H[1-4])$/:/^(?:[1-7]|H[12])$/).test(id);}
function defectStrokeMarkup(strokes){
  return (Array.isArray(strokes)?strokes:[]).slice(0,20).map(s=>{
    const pts=(Array.isArray(s)?s:[]).slice(0,200).filter(p=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&Number.isInteger(p[1])&&p[0]>=0&&p[0]<=1000&&p[1]>=0&&p[1]<=560);
    if(!pts.length)return '';
    if(pts.length===1)return '<circle cx="'+pts[0][0]+'" cy="'+pts[0][1]+'" r="9" fill="#ff4545" stroke="white" stroke-width="2"/>';
    const path='M'+pts.map(p=>p.join(' ')).join('L');
    return '<path d="'+path+'" stroke="#fff" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="'+path+'" stroke="#f33232" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  }).join('');
}
function defectCourtSvg(strokes=[],interactive=false){
  return '<svg class="defect-court-svg" '+(interactive?'id="defect-draw" ':'')+'viewBox="0 0 1000 560" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(tr('Tennisplatz in Draufsicht mit Markierungen','Top view of tennis court with markings'))+'"><rect width="1000" height="560" rx="14" fill="#a96c48"/><g stroke="#f9eddb" stroke-width="5" fill="none"><rect x="80" y="65" width="840" height="430"/><path d="M80 119H920M80 441H920M276 119V441M724 119V441M276 280H724M80 280h12m816 0h12"/></g><path d="M500 39V521" stroke="#173c39" stroke-width="11"/><path d="M500 39V521" stroke="#e9f2ee" stroke-width="2.5" stroke-dasharray="7 7"/><g class="defect-benches" aria-hidden="true" fill="#80644f" stroke="#503c2f" stroke-width="2.5"><g transform="translate(378 510)"><rect width="92" height="27" rx="3"/><path d="M3 8H89M3 18H89" fill="none" stroke="#bca288"/><rect x="4" y="23" width="7" height="9" rx="1"/><rect x="81" y="23" width="7" height="9" rx="1"/></g><g transform="translate(530 510)"><rect width="92" height="27" rx="3"/><path d="M3 8H89M3 18H89" fill="none" stroke="#bca288"/><rect x="4" y="23" width="7" height="9" rx="1"/><rect x="81" y="23" width="7" height="9" rx="1"/></g></g><g class="defect-strokes">'+defectStrokeMarkup(strokes)+'</g></svg>';
}
function defectDemoGet(){if(ntcShowcase)return structuredClone(showcaseDefects);try{const data=JSON.parse(localStorage.getItem('tennilo-defect-book-v1')||'[]');return Array.isArray(data)?data:[];}catch{return [];}}
function defectDemoSave(rows){if(ntcShowcase){showcaseDefects=structuredClone(rows);return;}localStorage.setItem('tennilo-defect-book-v1',JSON.stringify(rows));}
function defectUpdateDrawing(){
  const target=$('defect-draw')?.querySelector('.defect-strokes');
  if(target)target.innerHTML=defectStrokeMarkup(defectStrokes);
  $('defect-undo').disabled=!defectStrokes.length||defectBusy;
  $('defect-clear').disabled=!defectStrokes.length||defectBusy;
  $('defect-share-sketch').hidden=!defectStrokes.length;
  if(!defectStrokes.length)$('defect-share-ack').checked=false;
}
function defectResetSketch(){
  defectStrokes=[];defectPointer=null;
  $('defect-sketch-wrap').hidden=!defectIsCourt(defectLocation.value);
  defectSketch.innerHTML=defectIsCourt(defectLocation.value)?defectCourtSvg([],true):'';
  defectUpdateDrawing();
}
function defectPoint(svg,e){
  const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
  const matrix=svg.getScreenCTM();if(!matrix)return null;
  const p=pt.matrixTransform(matrix.inverse());
  return [Math.max(0,Math.min(1000,Math.round(p.x))),Math.max(0,Math.min(560,Math.round(p.y)))];
}
function defectOpen(){
  if(demoBasic||nightActive||premiereActive||defectDialog.open)return;
  defectForm.reset();defectForm.hidden=false;defectStatus.textContent='';defectStatus.classList.remove('defect-success');defectDone=false;defectBusy=false;defectId=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>('0'+b.toString(16)).slice(-2)).join('');
  $('defect-title').textContent=tr('Digitales Platzwart-Buch','Digital maintenance book');
  $('defect-help').textContent=pilot?tr('Was muss repariert werden? Eine Anmeldung ist nicht nötig.','What needs repairing? No login required.'):tr('DEMO · Meldungen bleiben in diesem Browser.','DEMO · Reports stay in this browser.');
  $('defect-location-label').textContent=tr('Wo ist der Schaden?','Where is the damage?');
  defectLocation.innerHTML=[...(demoEditionHost?demoSiteIds():['1','2','3','4','5','6','7','H1','H2']),'clubhouse','grounds','other'].map(id=>'<option value="'+id+'">'+esc(defectLocationLabel(id))+'</option>').join('');
  $('defect-categories-label').textContent=tr('Was ist kaputt? (Mehrfachauswahl)','What is damaged? (Select all that apply)');
  $('defect-categories').innerHTML=Object.keys(defectKinds).map(k=>'<label class="defect-chip"><input type="checkbox" name="category" value="'+k+'"><span>'+esc(defectKindLabel(k))+'</span></label>').join('');
  $('defect-sketch-title').textContent=tr('Schadensstelle(n) markieren','Mark damaged area(s)');
  $('defect-sketch-help').textContent=tr('Schadensstelle mit dem Finger antippen oder einkreisen. Bei Bedarf die genaue Lage in der Beschreibung ergänzen.','Tap or circle the damaged area with your finger. Add the exact location in the description if needed.');
  $('defect-undo').textContent=tr('Rückgängig','Undo');$('defect-clear').textContent=tr('Markierungen löschen','Clear marks');
  $('defect-description-label').textContent=tr('Beschreibung','Description');$('defect-description').placeholder=tr('Was ist zu tun? Wo genau?','What needs fixing? Where exactly?');
  $('defect-name-label').textContent=tr('Name (freiwillig)','Name (optional)');$('defect-name').placeholder=tr('Dein Name','Your name');
  $('defect-privacy').textContent=tr('Ort, Kategorie, Status und Schadensbereiche sind sichtbar. Name bleibt intern. Skizze und Beschreibung nur mit ausdrücklicher Freigabe; Fotos erst nach Prüfung.','Location, category, status and damage areas are visible. Names stay private. Drawings and descriptions require consent; photos require review.');
  $('defect-submit').textContent=tr('Meldung abschicken','Submit report');$('defect-submit').disabled=false;
  $('defect-close').textContent=tr('Schließen','Close');
  $('defect-overview-title').textContent=tr('Aktuelle Meldungen','Current reports');$('defect-overview-count').textContent='–';$('defect-overview-list').textContent=tr('Wird geladen …','Loading …');$('defect-new-title').textContent=tr('Neue Meldung','New report');
  $('defect-overview-summary').textContent='';$('defect-overview-legend').innerHTML=['new','seen','working','done'].map(state=>'<span class="defect-work-status defect-work-'+state+'">'+esc(defectWorkLabel(state))+'</span>').join('');
  defectOverviewRows=null;defectDuplicateSignature='';$('defect-overview-focus').textContent='';$('defect-overview-focus').classList.remove('has-matches');$('defect-duplicate-confirm').hidden=true;$('defect-duplicate-ack').checked=false;
  $('defect-duplicate-label').textContent=tr('Das ist ein weiterer, noch nicht gemeldeter Schaden.','This is a different issue that has not been reported.');
  $('defect-share-label').textContent=tr('Meine Skizze darf öffentlich angezeigt werden (keine persönlichen Angaben einzeichnen).','My drawing may be displayed publicly (do not draw personal information).');
  $('defect-share-ack').checked=false;
  $('defect-share-description').checked=false;$('defect-share-description-label').textContent=tr('Beschreibung öffentlich anzeigen (keine persönlichen Angaben).','Show description publicly (no personal information).');
  defectResetSketch();defectDialog.showModal();defectOverviewRefresh();defectLastInput=Date.now();infoInput();csDraftBegin(defectId);
}

// Local touch keyboard for the report description and optional name.
// The draft stays in the dialog until explicitly accepted; no submission from a key.
const defectKeyboard=$('defect-keyboard-dialog'),defectKeyboardText=$('defect-keyboard-text'),defectKeyboardKeys=$('defect-keyboard-keys');
let defectKeyboardTarget=null,defectKeyboardShift=false,defectKeyboardSymbols=false;
function defectKeyboardCount(){
 $('defect-keyboard-count').textContent=defectKeyboardText.value.length+' / '+defectKeyboardText.maxLength;
}
function defectKeyboardRender(){
 const rows=defectKeyboardSymbols?['1234567890'.split(''),['!','?','@','#','€','%','&','/','(',')'],['+','-','=',':',';','"',"'",',','.','_']]:[
  (lang==='de'?'qwertzuiopü':'qwertyuiopü').split(''),
  'asdfghjklöä'.split(''),
  (lang==='de'?'yxcvbnmß':'zxcvbnmß').split('')
 ];
 const key=(value,label,extra='',pressed=null)=>'<button type="button" class="defect-keyboard-key '+extra+'" data-defect-key="'+esc(value)+'"'+(pressed===null?'':' aria-pressed="'+pressed+'"')+'>'+esc(label)+'</button>';
 defectKeyboardKeys.innerHTML=rows.map((row,i)=>'<div class="defect-keyboard-row">'+(i===2&&!defectKeyboardSymbols?key('shift','⇧','key-command',defectKeyboardShift):'')+row.map(c=>key(c,!defectKeyboardSymbols&&defectKeyboardShift?c.toUpperCase():c)).join('')+(i===2?key('backspace','⌫','key-command'):'')+'</div>').join('')+
 '<div class="defect-keyboard-row defect-keyboard-bottom">'+key('symbols',defectKeyboardSymbols?'ABC':'123','key-command')+key(', ',',','key-punctuation')+key('space',tr('Leerzeichen','Space'),'key-space')+key('.','.','key-punctuation')+(defectKeyboardTarget?.id==='defect-description'?key('newline','↵','key-command'):'')+'</div>';
 defectKeyboardKeys.querySelector('[data-defect-key="backspace"]').setAttribute('aria-label',tr('Letztes Zeichen löschen','Delete last character'));
 if(!defectKeyboardSymbols)defectKeyboardKeys.querySelector('[data-defect-key="shift"]').setAttribute('aria-label',tr('Großbuchstaben','Uppercase letters'));
}
function defectKeyboardOpen(target){
 if(!defectDialog.open||defectBusy||defectDone||defectKeyboard.open)return;
 defectKeyboardTarget=target;defectKeyboardShift=false;defectKeyboardSymbols=false;
 defectKeyboardText.maxLength=target.maxLength;
 defectKeyboardText.rows=target.id==='defect-name'?1:3;
 defectKeyboardText.value=target.value;
 $('defect-keyboard-title').textContent=target.id==='defect-name'?tr('Name (freiwillig)','Name (optional)'):tr('Beschreibung','Description');
 $('defect-keyboard-cancel').textContent=tr('Abbrechen','Cancel');
 $('defect-keyboard-done').textContent=tr('Übernehmen','Apply');
 $('defect-keyboard-hint').textContent=tr('Text eingeben und übernehmen.','Enter text and apply.');
 defectKeyboardKeys.setAttribute('aria-label',tr('Bildschirmtastatur','On-screen keyboard'));
 defectKeyboardRender();defectKeyboardCount();
 defectKeyboard.showModal();defectKeyboardText.focus({preventScroll:true});
 defectKeyboardText.setSelectionRange(defectKeyboardText.value.length,defectKeyboardText.value.length);
 defectLastInput=Date.now();
}
function defectKeyboardClose(apply=false){
 if(!defectKeyboard.open)return;
 if(apply&&defectKeyboardTarget&&!defectBusy&&!defectDone){
   const value=defectKeyboardText.value;
   defectKeyboardTarget.value=defectKeyboardTarget.id==='defect-name'?value.replace(/[\r\n]/g,' '):value;
   defectKeyboardTarget.dispatchEvent(new Event('input',{bubbles:true}));
 }
 defectKeyboard.close();defectKeyboardText.value='';defectKeyboardTarget=null;defectKeyboardKeys.replaceChildren();
 defectLastInput=Date.now();
}
for(const id of ['defect-description','defect-name']){
 const field=$(id);
 field.addEventListener('click',()=>defectKeyboardOpen(field));
}
defectKeyboardKeys.addEventListener('pointerdown',e=>{if(e.target.closest('[data-defect-key]'))e.preventDefault();});
defectKeyboardKeys.addEventListener('click',e=>{
 const button=e.target.closest('[data-defect-key]');if(!button||!defectKeyboard.open||defectBusy)return;
 const key=button.dataset.defectKey,field=defectKeyboardText;
 defectLastInput=Date.now();
 if(key==='shift'){defectKeyboardShift=!defectKeyboardShift;defectKeyboardRender();return;}
 if(key==='symbols'){defectKeyboardSymbols=!defectKeyboardSymbols;defectKeyboardShift=false;defectKeyboardRender();return;}
 let start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
 if(key==='backspace'){if(start===end&&start>0)start-=Array.from(field.value.slice(0,start)).at(-1).length;field.setRangeText('',start,end,'end');}
 else{
  const value=key==='space'?' ':key==='newline'?'\n':key===', '?',':defectKeyboardShift&&!defectKeyboardSymbols?key.toUpperCase():key;
  if(field.value.length-(end-start)+value.length<=field.maxLength)field.setRangeText(value,start,end,'end');
  if(defectKeyboardShift){defectKeyboardShift=false;defectKeyboardRender();}
 }
 defectKeyboardCount();field.focus({preventScroll:true});
});
defectKeyboardText.addEventListener('input',()=>{defectLastInput=Date.now();defectKeyboardCount();});
for(const event of ['pointerdown','keydown','pointermove'])defectKeyboard.addEventListener(event,()=>{defectLastInput=Date.now();});
$('defect-keyboard-done').addEventListener('click',()=>defectKeyboardClose(true));
$('defect-keyboard-cancel').addEventListener('click',()=>defectKeyboardClose(false));
defectKeyboard.addEventListener('cancel',e=>{e.preventDefault();defectKeyboardClose(false);});
defectDialog.addEventListener('close',()=>defectKeyboardClose(false));

function defectClose(){
  if(defectBusy)return;
  defectKeyboardClose(false);
  csDraftEnd(defectDone);
  defectForm.reset();defectStrokes=[];defectPointer=null;defectSketch.replaceChildren();defectStatus.textContent='';defectDialog.close();if(defectDone)go('home');else infoInput();
}
$('defect-close').addEventListener('click',defectClose);
defectDialog.addEventListener('cancel',e=>{e.preventDefault();defectClose();});
for(const event of ['pointerdown','pointermove','keydown','input'])defectDialog.addEventListener(event,()=>{defectLastInput=Date.now();});
defectLocation.addEventListener('change',()=>{defectResetSketch();defectOverviewRender(true);});
$('defect-categories').addEventListener('change',()=>defectOverviewRender(true));
$('defect-undo').addEventListener('click',()=>{if(!defectBusy){defectStrokes.pop();defectUpdateDrawing();}});
$('defect-clear').addEventListener('click',()=>{if(!defectBusy){defectStrokes=[];defectUpdateDrawing();}});
defectSketch.addEventListener('pointerdown',e=>{
  const svg=$('defect-draw');if(!svg||!svg.contains(e.target)||defectBusy||defectPointer!==null||defectStrokes.length>=20||defectStrokes.reduce((n,s)=>n+s.length,0)>=1500)return;
  const p=defectPoint(svg,e);if(!p)return;e.preventDefault();defectPointer=e.pointerId;svg.setPointerCapture(e.pointerId);defectStrokes.push([p]);defectUpdateDrawing();
});
defectSketch.addEventListener('pointermove',e=>{
  if(e.pointerId!==defectPointer||defectBusy)return;const svg=$('defect-draw'),stroke=defectStrokes.at(-1);if(!svg||!stroke||stroke.length>=200||defectStrokes.reduce((n,s)=>n+s.length,0)>=1500)return;
  const p=defectPoint(svg,e);if(!p)return;const last=stroke.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])<3)return;stroke.push(p);defectUpdateDrawing();
});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])defectSketch.addEventListener(ev,e=>{if(e.pointerId===defectPointer)defectPointer=null;});
defectForm.addEventListener('submit',async e=>{
  e.preventDefault();if(defectBusy||defectDone)return;
  if(csDraftBusy&&!pilot){defectStatus.textContent=tr('Bitte warten, bis die Fotos verarbeitet sind.','Please wait for photos to finish processing.');return;}
  const categories=[...$('defect-categories').querySelectorAll('input:checked')].map(x=>x.value),description=$('defect-description').value.trim(),name=$('defect-name').value.trim();
  if(!categories.length&&!description){defectStatus.textContent=tr('Bitte mindestens eine Kategorie auswählen oder den Schaden beschreiben.','Choose at least one category or describe the damage.');return;}
  if(!$('defect-duplicate-confirm').hidden&&!$('defect-duplicate-ack').checked){defectStatus.textContent=tr('Bitte zuerst prüfen, ob der Schaden bereits gemeldet wurde.','Please check whether the issue has already been reported.');$('defect-duplicate-ack').focus();return;}
  const body={id:defectId,location:defectLocation.value,categories,description,name,strokes:defectIsCourt(defectLocation.value)?defectStrokes:[],shareSketch:defectIsCourt(defectLocation.value)&&defectStrokes.length>0&&$('defect-share-ack').checked,shareDescription:$('defect-share-description').checked};
  defectBusy=true;$('defect-submit').disabled=true;$('defect-close').disabled=true;defectStatus.textContent=tr('Meldung wird gespeichert …','Saving report …');
  try{
    if(pilot){const res=await fetch('defect-book.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',signal:cdFetchTimeout(12000)});if(!res.ok||!(await res.json()).ok)throw Error(res.status===429?'rate':'save');}
    else{const rows=defectDemoGet();if(!rows.some(r=>r.id===body.id)){rows.push({...body,reporter:name,created:Math.floor(Date.now()/1000),doneAt:null});defectDemoSave(rows);}}
    defectDone=true;csDraftEnd(true);defectForm.reset();defectOverviewLast=0;defectOverviewRefresh();defectStrokes=[];defectSketch.replaceChildren();defectForm.hidden=true;defectStatus.classList.add('defect-success');defectStatus.textContent=tr('Vielen Dank! Deine Meldung wurde gespeichert. Die hinzugefügten Fotos werden nach Prüfung angezeigt.','Thank you! Your report is saved. Added photos appear after review.');const detailButton=document.createElement('button');detailButton.type='button';detailButton.className='primary';detailButton.textContent=tr('Meldungsdetails','Report details');detailButton.addEventListener('click',()=>csOpen('detail',{...body,created:Math.floor(Date.now()/1000),doneAt:null,workStatus:'new'}));defectStatus.append(document.createElement('br'),detailButton);
  }catch(err){defectStatus.textContent=err.message==='rate'?tr('Zu viele Meldungen in kurzer Zeit. Bitte später erneut versuchen.','Too many reports. Try again later.'):tr('Meldung nicht gespeichert. Bitte erneut versuchen.','Report not saved. Please try again.');}
  finally{defectBusy=false;$('defect-submit').disabled=false;$('defect-close').disabled=false;defectLastInput=Date.now();}
});
setInterval(()=>{if(defectDialog.open&&!defectBusy){if(Date.now()-defectLastInput>(typeof csDraftExpiry!=='undefined'&&csDraftExpiry>Date.now()?900000:180000))defectClose();else if(Date.now()-defectOverviewLast>=30000)defectOverviewRefresh();}},1000);
function cwIssueCard(b,done){
  const cats=(b.categories||[]).map(k=>esc(defectKindLabel(k))).join(' · ');
  const actions='<div class="cw-issue-actions">'+['seen','working'].map(state=>'<button type="button" class="cw-issue-state" data-cw-state="'+state+'" data-cw-state-id="'+esc(b.id)+'" aria-pressed="'+(defectWorkState(b)===state)+'">'+esc(defectWorkLabel(state))+'</button>').join('')+'<button type="button" class="primary cw-issue-done" data-cw-issue="'+esc(b.id)+'">'+tr('✓ Erledigt','✓ Done')+'</button></div>';
  return '<article class="cw-issue defect-state-'+defectWorkState(b)+'"><div class="cw-issue-copy"><strong>'+esc(defectLocationLabel(b.location))+'</strong>'+defectWorkBadge(b)+'<span class="cw-issue-categories">'+cats+'</span>'+(b.description?'<p>'+esc(b.description)+'</p>':'')+'<small>'+esc(cwDate(Number(b.created)*1000))+' · '+esc(b.reporter||tr('Ohne Namen','Anonymous'))+'</small>'+(done?'<small>'+tr('Erledigt ','Completed ')+esc(cwDate(Number(b.doneAt)*1000))+'</small>':actions)+'<button type="button" data-cs-admin-report="'+esc(b.id)+'">'+tr('Fotos prüfen','Review photos')+'</button></div>'+(b.strokes?.length&&defectIsCourt(b.location)?'<div class="cw-issue-sketch">'+defectCourtSvg(b.strokes)+'</div>':'')+'</article>';
}


/* Product information: shared match-time slide and manually opened brochure. */
const productDialog=$('product-dialog');
let productPage=0,productLastInput=0;
function productPageMarkup(page){
  const sections=[
    {k:tr('DIGITALE VEREINSTAFEL','DIGITAL CLUB DISPLAY'),title:tr('Dein Verein. Auf einem Display.','Your club. On one display.'),intro:tr('Mehr Überblick für Mitglieder. Weniger Aufwand für den Verein.','More clarity for members. Less work for the club.'),items:[['teams',tr('Punktspiele & Ergebnisse','Fixtures & results'),tr('Spieltag, Mannschaften und Termine auf einen Blick.','Matchdays, teams and events at a glance.')],['courts',tr('Plätze & Buchungen','Courts & bookings'),tr('Belegung und Wegweisung zu den Plätzen.','Occupancy and directions to courts.')],['defect-book',tr('Platzwart & Vereinsservice','Maintenance & club services'),tr('Digitale Meldungen, Aufgaben und interaktive Angebote.','Digital reports, tasks and interactive services.')]]},
    {k:'BASIC',title:tr('Informieren. Ganz automatisch.','Keep everyone informed. Automatically.'),intro:tr('Die digitale Infotafel für Clubhaus, Halle und Vereinsanlage.','The digital information board for clubhouse, indoor hall and grounds.'),items:[['teams',tr('Punktspiele & Ergebnisse','Fixtures & results'),tr('Ansetzungen, Ergebnisse und Vereinskalender.','Fixtures, results and the club calendar.')],['news',tr('Vereinsleben','Club life'),tr('Nachrichten, Sponsoren und Gastronomie.','News, sponsors and dining.')],['weather',tr('Automatischer Infomodus','Automatic information mode'),tr('Uhrzeit, aktuelles Wetter und wechselnde Infoseiten in Vereinsfarben.','Time, current weather and rotating information in club colours.')]]},
    {k:'PLUS',title:tr('Interaktiv. Für den gesamten Verein.','Interactive. For the entire club.'),intro:tr('Alle BASIC-Funktionen und zusätzliche interaktive Dienste.','All BASIC features and additional interactive services.'),items:[['courts',tr('Live-Belegung & Buchung','Live occupancy & booking'),tr('Mit freigegebener Anbindung, Lageplan und Wegpfeilen.','With approved integration, site map and directions.')],['teams',tr('TENNILO SmartDisplay','TENNILO SmartDisplay'),tr('Mannschaftsbegrüßung, Wochenendvorschau und Countdown.','Team welcomes, weekend previews and countdowns.')],['partners',tr('Vereinsservices','Club services'),tr('Spielpartnerbörse, Newsletter, Wetterradar und QR-Codes.','Partner board, newsletters, weather radar and QR codes.')]]},
    {k:'PLUS',title:tr('Ein digitaler Platzwart-/Adminbereich.','A digital caretaker / admin area.'),intro:tr('Schäden schneller melden und Aufgaben im Blick behalten.','Report damage quickly and stay on top of tasks.'),items:[['cw-current',tr('Buchungen & Anwesenheit','Bookings & attendance'),tr('Aktuelle und nächste Buchungen, Nicht-anwesend-Protokoll.','Current and upcoming bookings, absence records.')],['defect-book',tr('Digitales Platzwart-Buch','Digital maintenance book'),tr('Schadensmeldungen, Freihand-Markierungen, QR-Fotoupload und Aufgabenliste.','Reports, freehand markings, QR photo upload and task list.')],['lost-found',tr('Lost & Found','Lost & Found'),tr('Digitales Fundbüro mit Foto, Suchmeldungen und Freigabe.','Digital lost property board with photos, missing reports and approval.')],['cw-block',tr('Geschützter Arbeitsbereich','Protected workspace'),tr('PIN, fünf Minuten Freigabe und Platzsperren über das autorisierte Buchungsterminal.','PIN, five-minute access and closures via the authorised booking terminal.')]]}
  ];
  const p=sections[page]||sections[0];
  return '<article class="product-brochure"><div class="product-brochure-main"><img class="product-brochure-logo" src="assets/clubdisplay.png" alt="TENNILO ClubDisplay"><span class="product-brochure-kicker">'+esc(p.k)+'</span><h1>'+esc(p.title)+'</h1><p class="product-brochure-intro">'+esc(p.intro)+'</p><div class="product-feature-grid">'+p.items.map(([icon,title,desc])=>'<section class="product-feature">'+sectionIcon(icon)+'<div><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p></div></section>').join('')+'</div></div><aside class="product-brochure-qr"><span>'+tr('AUCH FÜR EUREN VEREIN','FOR YOUR CLUB TOO')+'</span>'+partnerQrSvg('https://tennilo.de/',tr('QR-Code zu tennilo.de','QR code to tennilo.de'))+'<strong>tennilo.de</strong><p>'+tr('Produkte, Funktionen und Live-Demo entdecken.','Discover products, features and the live demo.')+'</p><small>'+tr('Buchungsintegration nach Anbieter- und Vereinsfreigabe.','Booking integration subject to provider and club approval.')+'</small></aside></article>';
}
function productRender(){
  $('product-content').innerHTML=productPageMarkup(productPage);
  $('product-position').textContent=(productPage+1)+' / 4';
  $('product-prev').disabled=productPage===0;$('product-next').disabled=productPage===3;
  $('product-close').textContent=tr('Schließen','Close');
  $('product-prev').setAttribute('aria-label',tr('Vorherige Produktseite','Previous product page'));
  $('product-next').setAttribute('aria-label',tr('Nächste Produktseite','Next product page'));
}
function productOpen(){
  if(demoBasic||nightActive||premiereActive||view==='caretaker'||productDialog.open||adminDialog.open||$('defect-dialog')?.open||$('personal-demo-dialog')?.open||nuscoreDemoActive()||matchReportActive())return;
  productPage=0;productRender();productDialog.showModal();productLastInput=Date.now();infoInput();
}
function productClose(){
  if(!productDialog.open)return;
  productDialog.close();$('product-content').replaceChildren();infoInput();if(view==='info')started=Date.now();
}
$('footer-product').addEventListener('click',productOpen);
$('product-close').addEventListener('click',productClose);
$('product-prev').addEventListener('click',()=>{productPage=Math.max(0,productPage-1);productRender();});
$('product-next').addEventListener('click',()=>{productPage=Math.min(3,productPage+1);productRender();});
productDialog.addEventListener('cancel',e=>{e.preventDefault();productClose();});
productDialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();productPage=Math.max(0,Math.min(3,productPage+(e.key==='ArrowRight'?1:-1)));productRender();}});
for(const type of ['pointerdown','keydown','pointermove'])productDialog.addEventListener(type,()=>{productLastInput=Date.now();});
setInterval(()=>{if(productDialog.open&&Date.now()-productLastInput>=60000)productClose();},1000);

/* Caretaker session: no live token or PIN in persistent browser storage. */
const cwPanel=$('caretaker-view'),cwForm=$('caretaker-form'),cwPin=$('caretaker-pin'),cwContent=$('caretaker-content'),cwStatus=$('caretaker-status');
let cwPinDigits='';
function cwSetPin(value){
  cwPinDigits=String(value).replace(/[^0-9]/g,'').slice(0,20);
  cwPin.textContent='●'.repeat(cwPinDigits.length);
  cwPin.setAttribute('aria-label',tr('PIN-Ziffern eingegeben: ','PIN digits entered: ')+cwPinDigits.length);
}
let cwUpdateBusy=false,cwUpdateMessage='',cwEbusyBusy=false,cwEbusyMessage='',cwSourceMessage='';
let cwToken='',cwUntil=0,cwGeneration=0,cwBusy=false,cwLastPoll=0,cwBookingOpen=false,cwDemoMarks={},cwLoginAt=0,cwPage='start',cwPageIndex=0,cwArchive=false;
function cwActive(){return view==='caretaker'&&!cwPanel.hidden;}
const cwHeaderInert=new Map();
function cwLockHeader(lock){
  if(lock){
    for(const el of document.querySelectorAll('header .tools > :not(#caretaker-launch),header #weather-head,header #product-link')){
      cwHeaderInert.set(el,el.inert);el.inert=true;
    }
  }else{for(const [el,previous] of cwHeaderInert)el.inert=previous;cwHeaderInert.clear();}
  const b=$('caretaker-launch');b.setAttribute('aria-pressed',String(lock));b.title=lock?tr('Platzwart-/Adminbereich beenden','Exit caretaker / admin area'):tr('Platzwart-/Adminbereich','Caretaker / admin area');b.setAttribute('aria-label',b.title);
}
const cwText=(de,en)=>tr(de,en);
function cwCall(action,extra={},token=cwToken){
  return fetch('caretaker.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...extra}),credentials:'same-origin',cache:'no-store',signal:cdFetchTimeout(action.startsWith('refresh-')?90000:10000)}).then(async r=>({code:r.status,data:await r.json()}));
}
function cwDemoData(now=Date.now()){
  const hours=occupancyHours(now),data=demoOccupancy(hours,now),all=new Map();
  for(const s of data.slots)for(const b of s.bookings||[]){
    if(Date.parse(b.end)<=now)continue;
    const id=JSON.stringify([s.area,s.court,b.start,b.end,b.displayLabel,b.category]);
    all.set(id,{id,area:s.area,court:s.court,start:b.start,end:b.end,label:b.displayLabel,category:b.category,absent:!!cwDemoMarks[id]?.absent});
  }
  const rows=[...all.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||a.court-b.court);
  const next=new Map(),current=[];
  for(const b of rows){const key=b.area+':'+b.court;if(Date.parse(b.start)<=now)current.push(b);else if(!next.has(key))next.set(key,b);}
  const issues=defectDemoGet();return {ready:true,current,next:[...next.values()],history:Object.values(cwDemoMarks).sort((a,b)=>b.markedAt-a.markedAt).slice(0,100),issues:issues.filter(b=>!b.doneAt),completedIssues:issues.filter(b=>b.doneAt).slice(-100).reverse()};
}
function cwDate(s){
  return new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(s));
}
function cwCourt(b){return b.area==='indoor'?'H'+b.court:String(b.court);}
let cwRows=new Map(),cwLastData=null;
const cwNavItems=()=>[
  ['start','home',tr('Start','Home')],
  ['current','cw-current',tr('Aktuell','Current')],
  ['next','cw-next',tr('Nächste','Next')],
  ['issues','defect-book',tr('Meldungen','Reports')],
  ['block','cw-block',tr('Sperren','Close courts')],
  ['history','news',tr('Protokoll','Log')],
  ['lost','lost-found',tr('Fundbüro','Lost & Found')],
  ['end','cw-end',tr('Beenden','Exit')]
];
function cwNav(){
  const nav=$('caretaker-nav');
  nav.hidden=!cwActive()||!cwUntil;
  if(nav.hidden){nav.replaceChildren();return;}
  nav.innerHTML=cwNavItems().map(([key,icon,label])=>'<button type="button" data-cw-page="'+key+'" aria-pressed="'+(cwPage===key)+'">'+sectionIcon(icon)+'<span class="nav-label">'+esc(label)+(key==='issues'&&cwLastData?.issues?.length?' ('+cwLastData.issues.length+')':'')+'</span></button>').join('');
}
function cwFitPage(){
  if(!cwActive()||!cwUntil||cwBookingOpen)return;
  const list=cwContent.querySelector('.cw-page-list'),pager=cwContent.querySelector('.cw-pager');
  if(!list||!pager)return;
  const rows=[...list.children],budget=list.clientHeight;
  if(demoResponsiveLayout()){
    for(const row of rows){row.hidden=false;row.style.zoom='';}
    pager.style.display='none';return;
  }
  pager.style.display='';
  if(!budget)return;
  for(const row of rows){row.hidden=false;row.style.zoom='';}
  const gap=parseFloat(getComputedStyle(list).rowGap)||0,pages=[];
  let group=[],used=0;
  for(const row of rows){
    const height=row.getBoundingClientRect().height;
    if(group.length&&used+gap+height>budget){pages.push(group);group=[];used=0;}
    group.push(row);used+=(group.length>1?gap:0)+height;
  }
  if(group.length)pages.push(group);
  cwPageIndex=Math.max(0,Math.min(cwPageIndex,pages.length-1));
  const shown=new Set(pages[cwPageIndex]||[]);
  for(const row of rows)row.hidden=!shown.has(row);
  // A single unusually long report fits in its own page, without losing its text or sketch.
  if(shown.size===1){const row=[...shown][0],height=row.getBoundingClientRect().height;if(height>budget)row.style.zoom=String(Math.max(.05,(budget-2)/height));}
  pager.querySelector('[data-cw-step="-1"]').disabled=cwPageIndex===0;
  pager.querySelector('[data-cw-step="1"]').disabled=cwPageIndex>=pages.length-1;
  pager.querySelector('.cw-page-number').textContent=(cwPageIndex+1)+' / '+Math.max(1,pages.length);
  pager.style.visibility=pages.length>1?'visible':'hidden';
}
function cwPageList(title,rows,empty,extra=''){
  return '<div class="match-heading cw-page-head"><h1>'+esc(title)+'</h1>'+extra+'</div><div class="cw-page-list">'+(rows.join('')||'<p class="muted">'+esc(empty)+'</p>')+'</div><div class="match-pages cw-pager"><button type="button" data-cw-step="-1" aria-label="'+tr('Vorherige Seite','Previous page')+'">‹</button><span class="match-page-number cw-page-number">1 / 1</span><button type="button" data-cw-step="1" aria-label="'+tr('Nächste Seite','Next page')+'">›</button></div>';
}
function cwCurrentOverview(data){
  const courts=demoEditionHost?demoSiteIds():['1','2','3','4','5','6','7','H1','H2'];
  const grouped=new Map(courts.map(id=>[id,[]]));
  if(data.ready)for(const b of data.current||[]){
    const id=cwCourt(b);
    if(grouped.has(id)&&Number.isFinite(Date.parse(b.start))&&Number.isFinite(Date.parse(b.end)))grouped.get(id).push(b);
  }
  const cards=courts.map(id=>{
    const bookings=grouped.get(id).sort((a,b)=>Number(b.category==='blocked')-Number(a.category==='blocked')||Date.parse(a.start)-Date.parse(b.start));
    const blocked=bookings.some(b=>b.category==='blocked');
    const entries=bookings.map(b=>{
      const closed=b.category==='blocked';
      const when='<time class="cw-next-when" datetime="'+esc(b.start)+'"><strong class="cw-time-range"><span>'+esc(occupancyTime(b.start))+'</span><span class="cw-time-dash">–</span><span>'+esc(occupancyTime(b.end))+'</span></strong></time>';
      const label=b.label||occupancyCategoryLabel(b.category);
      const action=closed?'<span class="cw-current-closed-label">'+tr('Gesperrt','Closed')+'</span>':'<button type="button" class="cw-absence'+(b.absent?' cw-marked':'')+'" data-cw-mark="'+esc(b.id)+'" data-absent="'+(!b.absent)+'">'+(b.absent?tr('Nicht anwesend ✓ · Rückgängig','Absent ✓ · Undo'):tr('Nicht anwesend','Mark absent'))+'</button>';
      return '<div class="cw-current-entry'+(closed?' cw-current-closed':'')+'">'+when+'<div class="cw-next-details"><strong class="cw-booking-name">'+esc(label)+'</strong><span class="cw-booking-meta">'+esc(occupancyCategoryLabel(b.category))+'</span>'+action+'</div></div>';
    }).join('');
    const empty='<div class="cw-next-when"><span class="cw-next-empty">'+(data.ready?tr('Keine laufende Buchung','No current booking'):tr('Keine Daten','No data'))+'</span></div>';
    return '<article class="fixture-card cw-next-card cw-current-card'+(!bookings.length?' cw-next-empty-card':blocked?' cw-next-blocked':'')+(bookings.length>1?' cw-current-multiple':'')+'" data-cw-court="'+esc(id)+'"><div class="fixture-court-strip cw-court-strip">'+sectionIcon('courts')+'<strong>'+esc(demoCourtNumber(id))+'</strong></div><div class="cw-next-info">'+(entries||empty)+'</div></article>';
  });
  const count=[...grouped.values()].filter(bs=>bs.length&&bs.every(b=>b.category!=='blocked')).length;
  const closed=[...grouped.values()].filter(bs=>bs.some(b=>b.category==='blocked')).length;
  return '<div class="match-heading cw-page-head"><h1>'+tr('Aktuelle Belegung','Current occupancy')+'</h1><span class="cw-next-summary">'+esc(tr('Alle '+courts.length+' Plätze','All '+courts.length+' courts')+(data.ready?' · '+tr(count+' belegt · '+closed+' gesperrt',count+' booked · '+closed+' closed'):' · '+tr('Keine Belegungsdaten','No occupancy data')))+'</span></div><div class="cw-next-grid cw-current-grid'+(courts.length>9?' cw-current-large':'')+'">'+cards.join('')+'</div><p class="cw-next-note">'+tr('Keine laufende Buchung bedeutet nicht automatisch bespielbar.','No current booking does not necessarily mean playable.')+'</p>';
}
function cwNextOverview(data){
  const next=new Map();
  for(const b of data.next||[]){
    const id=cwCourt(b),start=Date.parse(b.start);
    if(!((typeof demoEditionHost!=='undefined'&&demoEditionHost)?/^(?:[1-9]|10|H[1-4])$/:/^(?:[1-7]|H[12])$/).test(id)||!Number.isFinite(start))continue;
    if(!next.has(id)||start<Date.parse(next.get(id).start))next.set(id,b);
  }
  const courts=demoEditionHost?demoSiteIds():['1','2','3','4','5','6','7','H1','H2'];
  courts.sort((a,b)=>(next.has(a)?Date.parse(next.get(a).start):Infinity)-(next.has(b)?Date.parse(next.get(b).start):Infinity)||0);
  const date=s=>new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',weekday:'short',day:'2-digit',month:'2-digit'}).format(new Date(s));
  const cards=courts.map(id=>{
    const b=next.get(id),blocked=b?.category==='blocked';
    const when=b?'<time class="cw-next-when" datetime="'+esc(b.start)+'"><span class="fixture-weekday">'+esc(date(b.start))+'</span><strong class="cw-time-range"><span>'+esc(occupancyTime(b.start))+'</span><span class="cw-time-dash">–</span><span>'+esc(occupancyTime(b.end))+'</span></strong></time>':'<div class="cw-next-when"><span class="cw-next-empty">'+(data.ready?tr('Keine weitere Buchung bekannt','No further booking known'):tr('Keine Daten','No data'))+'</span></div>';
    return '<article class="fixture-card cw-next-card'+(!b?' cw-next-empty-card':blocked?' cw-next-blocked':'')+'" data-cw-court="'+id+'"><div class="fixture-court-strip cw-court-strip">'+sectionIcon('courts')+'<strong>'+demoCourtNumber(id)+'</strong></div><div class="cw-next-info">'+when+(b?'<div class="cw-next-details"><strong class="cw-booking-name">'+esc(b.label||occupancyCategoryLabel(b.category))+'</strong><span class="cw-booking-meta">'+esc(occupancyCategoryLabel(b.category))+'</span></div>':'')+'</div></article>';
  });
  return '<div class="match-heading cw-page-head"><h1>'+tr('Nächste Buchung je Platz','Next booking per court')+'</h1><span class="cw-next-summary">'+tr('Alle '+courts.length+' Plätze · nach Beginn sortiert','All '+courts.length+' courts · sorted by start')+'</span></div><div class="cw-next-grid">'+cards.join('')+'</div><p class="cw-next-note">'+tr('Nur bekannte Folgebuchungen. Fehlende Buchungsdaten bedeuten nicht automatisch freie oder bespielbare Plätze.','Known upcoming bookings only. Missing booking data does not mean a court is free or playable.')+'</p>';
}
function cwRender(data){
  if(!cwActive()||!cwUntil||cwBookingOpen)return;
  cwLastData=data;
  cwRows=new Map((data.current||[]).map(b=>[b.id,b]));
  if(cwPage==='start'){
    const tiles=[
      ['current','cw-current',tr('Aktuelle Buchungen','Current bookings'),(data.current||[]).length,tr('Laufende Buchungen und Anwesenheit','Ongoing bookings and attendance')],
      ['next','cw-next',tr('Nächste Buchungen','Next bookings'),(data.next||[]).length,tr('Nächste Buchung je Platz','Next booking per court')],
      ['issues','defect-book',tr('Platzwart-Buch','Maintenance book'),(data.issues||[]).length,tr('Offene Schäden und Aufgaben','Open defects and tasks')],
      ['block','cw-block',tr('Plätze sperren','Close courts'),null,tr('eBuSy-Onlinebuchung','eBuSy online booking')],
      ['history','news',tr('Abwesenheitsprotokoll','Absence log'),(data.history||[]).length,tr('Gespeicherte Markierungen','Saved marks')],
      ['lost','lost-found',tr('Lost & Found','Lost & Found'),null,tr('Fund- und Suchmeldungen freigeben, archivieren oder löschen','Approve, archive or delete found and missing items')]
    ];
    cwContent.innerHTML='<div class="home-welcome cw-page-head"><h1>'+tr('Platzwart-/Adminbereich · Übersicht','Caretaker / admin area · Overview')+'</h1>'+(pilot?'<div class="cw-refresh-actions" style="display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end"><button type="button" id="cw-ebusy-refresh"'+(cwEbusyBusy||cwUpdateBusy?' disabled':'')+'>'+esc(tr('eBuSy aktualisieren','Refresh eBuSy'))+'</button><button type="button" id="cw-nuliga-refresh"'+(cwEbusyBusy||cwUpdateBusy?' disabled':'')+'>'+esc(tr('nuLiga aktualisieren','Refresh nuLiga'))+'</button><button type="button" id="cw-website-refresh"'+(cwEbusyBusy||cwUpdateBusy?' disabled':'')+'>'+esc(tr('Website aktualisieren','Refresh website'))+'</button><button type="button" id="cw-update"'+(cwUpdateBusy||cwEbusyBusy?' disabled':'')+'>'+esc(tr('Software aktualisieren','Update software'))+'</button></div>':'')+'</div><div class="cw-home-info">'+(!pilot?tr('DEMO · Beispieldaten','DEMO · Sample data'):data.ready?tr('Live-Belegung · eBuSy','Live bookings · eBuSy'):tr('Belegungsdaten derzeit nicht verfügbar','Booking data currently unavailable'))+(pilot?'<span id="cw-update-status" role="status">'+(cwUpdateMessage?' · '+esc(cwUpdateMessage):'')+'</span><span id="cw-ebusy-status" role="status">'+(cwEbusyMessage?' · '+esc(cwEbusyMessage):'')+'</span><span id="cw-source-status" role="status">'+(cwSourceMessage?' · '+esc(cwSourceMessage):'')+'</span>':'')+'</div><div class="home-tiles cw-home-tiles">'+tiles.map(([key,icon,label,count,description])=>'<button type="button" class="tile home-tile" data-cw-page="'+key+'"><span class="home-tile-top"><span class="home-tile-label">'+sectionIcon(icon)+'<strong>'+esc(label)+'</strong></span>'+(count===null?'':'<span class="cw-tile-count">'+count+'</span>')+'<svg class="home-tile-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span><span class="home-tile-description">'+esc(description)+'</span></button>').join('')+'</div>';
  }else if(cwPage==='current')cwContent.innerHTML=cwCurrentOverview(data);
  else if(cwPage==='next')cwContent.innerHTML=cwNextOverview(data);
  else if(cwPage==='issues'){
    const issues=data.issues||[],done=data.completedIssues||[],toggle='<div class="tabs cw-filter"><button type="button" data-cw-archive="false" aria-pressed="'+!cwArchive+'">'+tr('Offen','Open')+' ('+issues.length+')</button><button type="button" data-cw-archive="true" aria-pressed="'+cwArchive+'">'+tr('Erledigt','Completed')+' ('+done.length+')</button></div>';
    cwContent.innerHTML=cwPageList(tr('Platzwart-Buch','Maintenance book'),(cwArchive?done:issues).map(b=>cwIssueCard(b,cwArchive)),cwArchive?tr('Noch keine erledigten Meldungen.','No completed reports yet.'):tr('Keine offenen Meldungen.','No open reports.'),toggle);
  }else if(cwPage==='history'){
    const history=(data.history||[]).map(b=>'<article class="cw-history-row"><strong>'+esc(cwCourt(b))+'</strong><span>'+esc(b.label||occupancyCategoryLabel(b.category))+' · '+esc(cwDate(b.start))+'</span><span>'+cwText(b.absent?'Nicht anwesend':'Korrigiert',b.absent?'Absent':'Corrected')+' · '+esc(cwDate(Number(b.markedAt)*1000))+'</span></article>');
    cwContent.innerHTML=cwPageList(tr('Abwesenheitsprotokoll','Absence log'),history,tr('Noch keine Einträge.','No entries yet.'));
  }
  cwNav();cwFitPage();
}
function cwSetBookingExpanded(expanded){
  const active=!!expanded&&cwBookingOpen&&cwActive();
  document.body.classList.toggle('cw-booking-expanded',active);
  const control=$('cw-expand');
  if(control){control.setAttribute('aria-pressed',String(active));control.textContent=active?tr('Normale Ansicht','Normal view'):tr('Volle Höhe','Full height');}
}
function cwNavigate(page){
  if(!cwActive()||!cwUntil||Date.now()>=cwUntil){cwClose();return;}
  if(page==='end'){cwClose();return;}
  if(page==='lost'){csOpen('admin-items');return;}
  if(cwBusy||!cwNavItems().some(([key])=>key===page))return;
  if(page===cwPage&&cwBookingOpen)return;
  cwPage=page;cwPageIndex=0;cwArchive=false;
  cwBookingOpen=page==='block';
  if(cwBookingOpen){
    cwContent.innerHTML='<div class="cw-page-head cw-terminal-head"><h1>'+tr('Außenplatz sperren','Close outdoor court')+'</h1><span class="cw-terminal-note">'+tr('eBuSy-Berechtigung erforderlich.','eBuSy permission required.')+'</span><button type="button" id="cw-expand" aria-pressed="false">'+tr('Volle Höhe','Full height')+'</button></div>';
    if(pilot){const frame=document.createElement('iframe');frame.className='cw-booking-frame';frame.title=tr('eBuSy Außenplatzbuchung','eBuSy outdoor booking');frame.src='booking-widget.php?lang='+lang;frame.setAttribute('sandbox','allow-scripts allow-forms allow-same-origin');frame.referrerPolicy='strict-origin-when-cross-origin';cwContent.append(frame);}
    else if(ntcShowcase)cwContent.insertAdjacentHTML('beforeend','<div class="cw-terminal-demo panel"><p>Demo: Platzsperre simulieren – keine echte Sperrung.</p><label>Platz <select id="showcase-block-court">'+[1,2,3,4,5,6,7].map(n=>'<option>'+n+'</option>').join('')+'</select></label><button type="button" id="showcase-block-save">Sperre simulieren</button><p id="showcase-block-message" role="status"></p></div>');
    else cwContent.insertAdjacentHTML('beforeend','<div class="cw-terminal-demo panel">'+tr('Demo: Hier öffnet sich die eBuSy-Onlinebuchung. Es wird keine echte Sperre angelegt.','Demo: eBuSy online booking opens here. No real closure is created.')+'</div>');
    cwSetBookingExpanded(true);cwNav();
  }else{cwSetBookingExpanded(false);cwRender(cwLastData||{ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});cwRefresh();}
}
function cwUpdateFeedback(message,busy=false){
  cwUpdateMessage=message;cwUpdateBusy=busy;
  const status=$('cw-update-status'),button=$('cw-update');
  if(status)status.textContent=message?' · '+message:'';
  if(button)button.disabled=busy;
}
async function cwManualUpdate(){
  if(!pilot||!cwActive()||cwPage!=='start'||!cwToken||cwUntil<=Date.now()||cwUpdateBusy||cwEbusyBusy)return;
  if(cwBusy){cwUpdateFeedback(tr('Daten werden geladen. Bitte erneut versuchen.','Data is loading. Try again.'));return;}
  if(typeof window.cdManualUpdate!=='function'){cwUpdateFeedback(tr('Update-Funktion nicht verfügbar.','Update function unavailable.'));return;}
  if(document.querySelector('dialog[open],#nuscore-demo-frame,iframe.booking-widget-frame,iframe.booking-frame,iframe.hall-frame,iframe.cw-booking-frame')||cwBookingOpen||nightPreserveBooking){
    cwUpdateFeedback(tr('Bitte offene Buchung oder nuScore vollständig schließen.','Fully close the open booking or nuScore first.'));return;
  }
  if(!window.confirm(tr('Jetzt nach einer neuen Softwareversion suchen und das Display bei einem Update neu laden? Der Adminbereich wird dabei beendet.','Check for a new software version and reload the display if available? The admin area will close.')+(document.fullscreenElement?tr(' Das Website-Vollbild kann dabei verlassen werden.',' Website fullscreen may exit.') :'')))return;
  const gen=cwGeneration;cwUpdateFeedback(tr('Update wird geprüft …','Checking for update …'),true);
  try{
    const result=await window.cdManualUpdate();
    if(gen!==cwGeneration||!cwActive())return;
    if(result==='updating'){cwUpdateFeedback(tr('Update wird geladen …','Loading update …'),true);return;}
    cwUpdateFeedback(result==='current'?tr('Software ist aktuell.','Software is up to date.'):result==='busy'?tr('Versionsprüfung läuft bereits. Bitte erneut versuchen.','Version check already running. Try again.'):result==='blocked'?tr('Update derzeit gesperrt. Bitte offene Sitzungen schließen.','Update currently blocked. Close open sessions.'):tr('Update derzeit nicht verfügbar. Bitte erneut versuchen.','Update unavailable. Try again.'));
  }catch{if(gen===cwGeneration&&cwActive())cwUpdateFeedback(tr('Update fehlgeschlagen. Bitte erneut versuchen.','Update failed. Try again.'));}
}
async function cwManualEbusy(){
  if(!pilot||!cwActive()||cwPage!=='start'||!cwToken||cwUntil<=Date.now()||cwBusy||cwUpdateBusy||cwEbusyBusy)return;
  const gen=cwGeneration;cwEbusyBusy=true;cwBusy=true;cwEbusyMessage=tr('eBuSy wird aktualisiert …','Refreshing eBuSy …');
  cwRender(cwLastData||{ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});
  try{
    const r=await cwCall('refresh-ebusy');if(gen!==cwGeneration||!cwActive())return;
    if(r.code===401){cwClose();return;}
    if(r.code!==200)throw Error('refresh');
    cwEbusyMessage=r.data.ready&&r.data.fetchedAt?tr('Datenstand: ','Data as of: ')+new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(r.data.fetchedAt*1000)):tr('eBuSy derzeit nicht verfügbar.','eBuSy currently unavailable.');
    cwLastPoll=Date.now();cwRender(r.data);refreshOccupancy();
  }catch{if(gen===cwGeneration&&cwActive())cwEbusyMessage=tr('Aktualisierung fehlgeschlagen.','Refresh failed.');}
  finally{if(gen===cwGeneration&&cwActive()){cwBusy=false;cwEbusyBusy=false;cwRender(cwLastData||{ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});}}
}
async function cwManualSource(source){
  if(!['nuliga','website'].includes(source)||!pilot||!cwActive()||cwPage!=='start'||!cwToken||cwUntil<=Date.now()||cwBusy||cwUpdateBusy||cwEbusyBusy)return;
  const gen=cwGeneration,label=source==='nuliga'?'nuLiga':'Website';cwEbusyBusy=true;cwBusy=true;
  cwSourceMessage=label+tr(' wird aktualisiert …',' refreshing …');
  cwRender(cwLastData||{ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});
  try{
    const r=await cwCall('refresh-'+source);if(gen!==cwGeneration||!cwActive())return;
    if(r.code===401){cwClose();return;}if(r.code!==200)throw Error('refresh');
    const feeds=source==='nuliga'?[['league','matches',tr('Spiele','Fixtures')],['standings','teams',tr('Tabellen','Standings')]]:[['news','posts','News'],['events','events',tr('Termine','Events')]];
    const status=[];
    for(const [key,field,name] of feeds){
      const d=r.data[key],valid=Array.isArray(d?.[field])&&['ok','stale'].includes(d.status);
      if(valid){
        if(key==='league')leagueData=d;
        if(key==='standings'){standingsData=d;standingsLoadedAt=Date.now();}
        if(key==='news')newsData=d;
        if(key==='events')eventData=d;
      }
      const stamp=key==='standings'?Date.parse(d?.updated||''):Number(d?.fetchedAt)*1000;
      const date=Number.isFinite(stamp)&&stamp>0?new Date(stamp).toLocaleString(lang==='de'?'de-DE':'en-GB',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}):'';
      status.push(name+': '+(!valid?tr('nicht verfügbar','unavailable'):d.status==='stale'?tr('älterer Datenstand','stale data')+(date?' · '+date:''):date||tr('abgerufen','retrieved')));
    }
    syncMatchGreetings();cwSourceMessage=label+' · '+status.join(' · ');
  }catch{if(gen===cwGeneration&&cwActive())cwSourceMessage=label+tr(': Aktualisierung fehlgeschlagen.',': refresh failed.');}
  finally{if(gen===cwGeneration&&cwActive()){cwBusy=false;cwEbusyBusy=false;cwRender(cwLastData||{ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});}}
}
cwContent.addEventListener('click',e=>{if(e.target.closest('#cw-nuliga-refresh')){cwManualSource('nuliga');return;}if(e.target.closest('#cw-website-refresh')){cwManualSource('website');return;}if(e.target.closest('#cw-ebusy-refresh')){cwManualEbusy();return;}if(e.target.closest('#cw-update')){cwManualUpdate();return;}if(ntcShowcase&&e.target.closest('#showcase-block-save')){$('showcase-block-message').textContent='Simulation: Platz '+$('showcase-block-court').value+' wurde im Beispiel gesperrt.';return;}if(e.target.closest('#cw-expand')&&cwActive()&&cwBookingOpen)cwSetBookingExpanded(!document.body.classList.contains('cw-booking-expanded'));});
$('caretaker-nav').addEventListener('click',e=>{const b=e.target.closest('[data-cw-page]');if(b)cwNavigate(b.dataset.cwPage);});
window.addEventListener('resize',()=>{if(cwActive())cwFitPage();});
if(document.fonts)document.fonts.ready.then(()=>{if(cwActive())cwFitPage();});
async function cwRefresh(){
  if(!cwActive()||!cwUntil||cwBusy||cwBookingOpen||cwUpdateBusy)return;
  cwLastPoll=Date.now();
  if(!pilot){cwRender(cwDemoData());return;}
  const gen=cwGeneration;cwBusy=true;
  try{
    const r=await cwCall('list');if(gen!==cwGeneration||!cwActive())return;
    if(r.code===401){cwClose();return;}
    if(r.code!==200)throw Error('load');
    cwRender(r.data);cwStatus.textContent='';
  }catch{if(gen===cwGeneration&&cwActive()){cwRender({ready:false,current:[],next:[],history:[]});cwStatus.textContent=cwText('Daten konnten nicht geladen werden.','Unable to load data.');}}
  finally{if(gen===cwGeneration)cwBusy=false;}
}
function cwClose(){
  if($('club-service-dialog')?.open&&typeof csClose==='function')csClose();
  const token=cwToken,wasOpen=cwActive();
  cwGeneration++;cwUpdateBusy=false;cwUpdateMessage='';cwEbusyBusy=false;cwEbusyMessage='';cwSourceMessage='';cwToken='';cwUntil=0;cwBusy=false;cwBookingOpen=false;cwSetBookingExpanded(false);cwRows.clear();cwLastData=null;cwPage='start';cwPageIndex=0;cwArchive=false;$('caretaker-nav').hidden=true;$('caretaker-nav').replaceChildren();
  cwContent.replaceChildren();cwSetPin('');cwStatus.textContent='';cwForm.hidden=false;$('caretaker-submit').disabled=false;
  if(wasOpen){cwPanel.hidden=true;document.body.classList.remove('caretaker-active');cwLockHeader(false);}
  if(pilot&&token)cwCall('logout',{},token).catch(()=>{});
  if(wasOpen){go('info');if(pilot)refreshOccupancy();$('caretaker-launch').focus({preventScroll:true});}
}
function cwOpen(){
  if(demoBasic||nightActive||premiereActive||cwActive()||adminDialog.open)return;
  cwGeneration++;cwForm.hidden=false;cwStatus.textContent='';cwContent.replaceChildren();cwSetPin('');$('caretaker-title').textContent=cwText('Platzwart-/Adminbereich','Caretaker / admin area');
  $('caretaker-label').textContent=cwText('Platzwart- oder Admin-PIN','Caretaker or admin PIN');
  $('caretaker-keypad').setAttribute('aria-label',cwText('PIN-Ziffernfeld','PIN keypad'));
  $('caretaker-keypad').querySelector('[data-cw-pin-key="clear"]').setAttribute('aria-label',cwText('PIN löschen','Clear PIN'));
  $('caretaker-keypad').querySelector('[data-cw-pin-key="backspace"]').setAttribute('aria-label',cwText('Letzte Ziffer löschen','Delete last digit'));
  $('caretaker-help').textContent=pilot?cwText('Geschützte Ansicht · Freigabe für maximal fünf Minuten.','Protected view · Access for up to five minutes.'):cwText('Fiktive Demo · PIN 123456','Fictional demo · PIN 123456');
  $('caretaker-submit').textContent=cwText('Freischalten','Unlock');$('caretaker-close').textContent=cwText('Beenden','End session');$('caretaker-countdown').textContent='';
  if(!pilot&&!ntcShowcase){try{cwDemoMarks=JSON.parse(localStorage.getItem('tennilo-caretaker-demo-v1')||'{}')||{};}catch{cwDemoMarks={};}}
  view='caretaker';cwLoginAt=Date.now();cwPage='start';cwPageIndex=0;cwArchive=false;cwPanel.hidden=false;document.body.classList.add('caretaker-active');cwLockHeader(true);cwPin.focus({preventScroll:true});infoInput();
}
$('caretaker-launch').addEventListener('click',()=>cwActive()?cwClose():cwOpen());
$('caretaker-close').addEventListener('click',cwClose);
document.addEventListener('keydown',e=>{if(cwActive()&&e.key==='Escape'){e.preventDefault();cwClose();}});
// A dedicated touch keypad works even when Windows kiosk mode has no soft keyboard.
$('caretaker-keypad').addEventListener('click',e=>{
  const key=e.target.closest('[data-cw-pin-key]');
  if(!key||!cwActive()||cwForm.hidden||cwBusy)return;
  const digit=key.dataset.cwPinKey;
  if(digit==='clear')cwSetPin('');
  else if(digit==='backspace')cwSetPin(cwPinDigits.slice(0,-1));
  else if(/^[0-9]$/.test(digit))cwSetPin(cwPinDigits+digit);
  cwStatus.textContent='';
  infoInput();
});
cwForm.addEventListener('keydown',e=>{
  if(!cwActive()||cwForm.hidden||cwBusy||e.ctrlKey||e.altKey||e.metaKey)return;
  if(/^[0-9]$/.test(e.key)){e.preventDefault();cwSetPin(cwPinDigits+e.key);}
  else if(e.key==='Backspace'){e.preventDefault();cwSetPin(cwPinDigits.slice(0,-1));}
  else if(e.key==='Enter'&&e.target===cwPin){e.preventDefault();$('caretaker-submit').click();}
});
$('caretaker-submit').addEventListener('click',async e=>{
  e.preventDefault();if(cwBusy||!cwActive()||cwForm.hidden)return;
  if(cwPinDigits.length<6){cwStatus.textContent=tr('Bitte mindestens sechs PIN-Ziffern eingeben.','Enter at least six PIN digits.');return;}
  const pin=cwPinDigits;cwSetPin('');const gen=cwGeneration,started=Date.now();
  cwBusy=true;$('caretaker-submit').disabled=true;cwStatus.textContent=cwText('Prüfe …','Checking …');
  try{
    if(!pilot){if(pin!=='123456')throw Error('pin');cwToken='demo';}
    else{
      const r=await cwCall('login',{pin},'');
      if(gen!==cwGeneration||!cwActive()){if(r.data.token)cwCall('logout',{},r.data.token).catch(()=>{});return;}
      if(r.code!==200||!r.data.token)throw Error(r.code===429?'rate':r.data.error||'unavailable');
      cwToken=r.data.token;
    }
    cwUntil=started+300000;cwForm.hidden=true;cwStatus.textContent='';cwBusy=false;cwNav();cwRender({ready:false,current:[],next:[],history:[],issues:[],completedIssues:[]});
    if(pilot)refreshOccupancy();cwRefresh();
  }catch(e){if(gen===cwGeneration)cwStatus.textContent=e.message==='pin'?cwText('PIN nicht korrekt.','Incorrect PIN.'):e.message==='rate'?cwText('Zu viele Versuche. Bitte später erneut versuchen.','Too many attempts. Try again later.'):e.message==='device'?cwText('Nur im Vereinsnetz oder auf freigegebenen Geräten.','Club network or registered device required.'):cwText('Anmeldung derzeit nicht möglich.','Login unavailable.');}
  finally{if(gen===cwGeneration){cwBusy=false;$('caretaker-submit').disabled=false;}}
});
cwContent.addEventListener('click',async e=>{
  if(!cwUntil||Date.now()>=cwUntil){cwClose();return;}
  const page=e.target.closest('[data-cw-page]'),step=e.target.closest('[data-cw-step]'),archive=e.target.closest('[data-cw-archive]'),mark=e.target.closest('[data-cw-mark]'),issue=e.target.closest('[data-cw-issue]');
  if(page){cwNavigate(page.dataset.cwPage);return;}
  if(step){cwPageIndex+=Number(step.dataset.cwStep);cwFitPage();return;}
  if(archive){cwArchive=archive.dataset.cwArchive==='true';cwPageIndex=0;cwRender(cwLastData);return;}
  const statusButton=e.target.closest('[data-cw-state]');
  if(statusButton){
    const id=statusButton.dataset.cwStateId,status=statusButton.dataset.cwState;
    if(cwBusy||!['seen','working'].includes(status)||!cwLastData?.issues?.some(b=>b.id===id))return;
    const gen=cwGeneration;cwBusy=true;statusButton.disabled=true;
    try{
      if(pilot){const r=await cwCall('defect-status',{id,status});if(gen!==cwGeneration)return;if(r.code===401){cwClose();return;}if(r.code!==200)throw Error('save');cwRender({...cwLastData,issues:r.data.issues,completedIssues:r.data.completedIssues});}
      else{const rows=defectDemoGet(),b=rows.find(x=>x.id===id&&!x.doneAt);if(!b)throw Error('save');b.workStatus=status;defectDemoSave(rows);cwRender(cwDemoData());}
      cwStatus.textContent=tr('Bearbeitungsstand gespeichert.','Status saved.');
    }catch{if(gen===cwGeneration)cwStatus.textContent=tr('Nicht gespeichert. Bitte erneut versuchen.','Not saved. Try again.');}
    finally{if(gen===cwGeneration){cwBusy=false;statusButton.disabled=false;}}return;
  }
  if(issue){
    if(cwBusy||!cwLastData?.issues?.some(b=>b.id===issue.dataset.cwIssue))return;
    if(!window.confirm(tr('Meldung als erledigt abhaken?','Mark report as completed?')))return;
    if(Date.now()>=cwUntil){cwClose();return;}
    const gen=cwGeneration,id=issue.dataset.cwIssue;cwBusy=true;issue.disabled=true;
    try{
      if(pilot){const r=await cwCall('defect-done',{id});if(gen!==cwGeneration)return;if(r.code===401){cwClose();return;}if(r.code!==200)throw Error('save');cwRender({...cwLastData,issues:r.data.issues,completedIssues:r.data.completedIssues});}
      else{const rows=defectDemoGet(),b=rows.find(x=>x.id===id&&!x.doneAt);if(!b)throw Error('save');b.doneAt=Math.floor(Date.now()/1000);b.doneRole='demo';defectDemoSave(rows);cwRender(cwDemoData());}
      cwStatus.textContent=tr('Meldung erledigt.','Report completed.');
    }catch{if(gen===cwGeneration)cwStatus.textContent=tr('Nicht gespeichert. Bitte erneut versuchen.','Not saved. Try again.');}
    finally{if(gen===cwGeneration){cwBusy=false;issue.disabled=false;}}return;
  }
  if(!mark||cwBusy)return;
  const b=cwRows.get(mark.dataset.cwMark),absent=mark.dataset.absent==='true';
  if(!b||Date.parse(b.start)>Date.now()||Date.parse(b.end)<=Date.now()||b.category==='blocked')return;
  if(!window.confirm(absent?cwText('Buchung als nicht anwesend speichern?','Save this booking as absent?'):cwText('Markierung rückgängig machen?','Undo this mark?')))return;
  if(Date.now()>=cwUntil){cwClose();return;}
  const gen=cwGeneration;cwBusy=true;mark.disabled=true;
  try{
    if(pilot){const r=await cwCall('mark',{id:b.id,absent});if(gen!==cwGeneration)return;if(r.code===401){cwClose();return;}if(r.code!==200)throw Error('save');cwRender(r.data);}
    else{cwDemoMarks[b.id]={...b,absent,markedAt:Math.floor(Date.now()/1000),role:'demo'};try{if(!ntcShowcase)localStorage.setItem('tennilo-caretaker-demo-v1',JSON.stringify(cwDemoMarks));}catch{throw Error('save');}cwRender(cwDemoData());}
    cwStatus.textContent=cwText('Gespeichert.','Saved.');
  }catch{if(gen===cwGeneration)cwStatus.textContent=cwText('Nicht gespeichert. Bitte erneut versuchen.','Not saved. Please try again.');}
  finally{if(gen===cwGeneration){cwBusy=false;mark.disabled=false;}}
});
setInterval(()=>{
  if(!cwActive())return;
  if(!cwUntil){if(Date.now()-cwLoginAt>=300000)cwClose();return;}
  const remaining=Math.max(0,Math.ceil((cwUntil-Date.now())/1000));
  if(!remaining){cwClose();return;}
  $('caretaker-countdown').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
  if(Date.now()-cwLastPoll>=30000)cwRefresh();
},500);


// NTC anniversary: manually launched isolated demonstration, separate from the live display.
let showcaseOuterActive=false;
let showcaseDefects=[{id:'showcase-1',location:'4',categories:['surface'],description:'Beispiel: Unebenheit an der Grundlinie',reporter:'',strokes:[[[230,160],[270,180],[240,195]]],created:Math.floor(Date.now()/1000),doneAt:null},{id:'showcase-2',location:'H1',categories:['net'],description:'Beispiel: Netzspannung prüfen',reporter:'',strokes:[],created:Math.floor(Date.now()/1000),doneAt:null}];
function showcaseWindow(now=Date.now()){
  return typeof pilot!=='undefined'&&pilot&&now>=Date.parse('2026-12-06T10:00:00+01:00')&&now<Date.parse('2026-12-06T16:00:00+01:00');
}
function showcaseAvailable(now=Date.now()){
  return pilot&&new URLSearchParams(location.search).get('demo-vorschau')==='1';
}
function syncShowcaseLaunch(now=Date.now()){
  const b=$('showcase-launch');if(!b)return;
  b.hidden=hallProfile||!showcaseAvailable(now);
  b.textContent=tr('Demo starten','Start demo');
  const shortcut=$('showcase-shortcut');
  if(shortcut){shortcut.hidden=!pilot;shortcut.setAttribute('aria-label',tr('NTC-Demo öffnen','Open NTC demo'));}
}
function showcaseWeather(){
  const n=Math.floor(Date.now()/1000),date=new Date();
  const day=offset=>new Date(date.getTime()+offset*86400000).toISOString().slice(0,10);
  return {status:'ok',sample:true,fetchedAt:n,current:{temperature:5,icon:'cloudy',time:n,wind:12,gust:19,humidity:82},sun:{sunrise:Math.floor(new Date(smartDate(date)+'T08:00:00+01:00').getTime()/1000),sunset:Math.floor(new Date(smartDate(date)+'T15:55:00+01:00').getTime()/1000)},hourly:Array.from({length:12},(_,i)=>({time:n+i*3600,icon:i<6?'cloudy':'rain',temperature:5-Math.floor(i/4),chance:i<6?15:55})),daily:Array.from({length:7},(_,i)=>({date:day(i),icon:i%2?'rain':'cloudy',min:1+i%3,max:5+i%3,chance:i%2?70:20}))};
}
function showcaseReport(a,b){
  const rows=Array.from({length:a+b},(_,i)=>({home:['Demo A'+(i+1)],away:['Demo B'+(i+1)],sets:i<a?['6:3','6:4','']:['3:6','4:6',''],points:i<a?'1:0':'0:1'}));
  return {singles:rows.slice(0,Math.floor(rows.length*2/3)),doubles:rows.slice(Math.floor(rows.length*2/3))};
}
function showcaseBookingView(){
  const indoor=courtMode==='indoor',ids=indoor?['H1','H2']:['1','2','3','4','5','6','7'];
  return '<div class="booking-head"><h1>'+tr('Plätze','Courts')+'</h1><div class="court-switch"><button data-action="court-mode:widget" aria-pressed="'+!indoor+'">'+tr('Außenplätze buchen','Book outdoor courts')+'</button><button data-action="court-mode:indoor" aria-pressed="'+indoor+'">'+tr('Hallenplätze · Belegung','Indoor court availability')+'</button></div><button id="booking-expand" class="booking-expand-button" data-action="booking-expand" aria-pressed="'+bookingExpanded+'"><span class="booking-expand-label">'+bookingExpandLabel()+'</span></button><button type="button" id="booking-idle" data-action="booking-keepalive" hidden></button></div><div class="panel showcase-booking"><p class="showcase-warning">'+tr('eBuSy-Vorführung · simulierte Buchung, keine echte Reservierung','eBuSy demonstration · simulated booking, no real reservation')+'</p><div class="showcase-book-grid">'+ids.map((id,i)=>'<button class="tile" data-action="showcase-court:'+id+'" '+(i===1?'disabled':'')+'><strong>'+esc(fixtureCourtLabel(id))+'</strong><span>'+tr(i===1?'Belegt':'Frei',i===1?'Booked':'Free')+'</span><small>'+esc(occupancyTime(new Date(demoStart)))+' – '+esc(occupancyTime(new Date(demoStart+3600000)))+'</small></button>').join('')+'</div>'+(court!==null?'<div class="panel"><h2>'+esc(fixtureCourtLabel(court))+'</h2>'+button(t().confirm,'confirm','primary')+'<p role="status">'+esc(message)+'</p></div>':'')+'</div>';
}
function showcaseNuscore(){
  $('nuscore-demo-title').textContent='nuScore 2.0 · Funktionsdemo';
  $('nuscore-demo-note').textContent=tr('Lokale Beispielansicht – keine Übermittlung an nuLiga.','Local example – no submission to nuLiga.');
  $('nuscore-demo-back').textContent=tr('Zurück','Back');$('nuscore-demo-end').textContent=tr('Schließen','Close');
  $('nuscore-demo-content').innerHTML='<div class="panel"><h2>NTC 93 – TC Beispielpark</h2><p>Einzel 1 · Demo</p><label>1. Satz <input type="text" value="6:4"></label> <label>2. Satz <input type="text" value="3:2"></label><p>'+tr('Beispiel für die digitale Ergebniseingabe.','Example digital score entry.')+'</p></div>';
  nuscoreDialog.showModal();
}
function startShowcase(manual=false){
  if(!pilot||(!showcaseAvailable()&&manual!==true)||showcaseOuterActive||premiereActive||view==='caretaker'||adminDialog.open||matchReportActive()||$('product-dialog').open||(view==='courts'&&interactiveCourtMode()))return;
  if(nightActive)leaveNightMode(true);
  showcaseOuterActive=true;
  const dialog=$('showcase-dialog'),frame=document.createElement('iframe');
  frame.id='showcase-frame';frame.title='NTC ClubDisplay – Vorführung';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');frame.referrerPolicy='no-referrer';
  $('showcase-frame-wrap').replaceChildren(frame);const key=hallProfile?'hall:info':'info';$('showcase-scene').value=key;showcaseSelect(key);dialog.showModal();
}
function stopShowcase(){
  if(!showcaseOuterActive)return;
  showcaseOuterActive=false;$('showcase-frame-wrap').replaceChildren();
  if($('showcase-dialog').open)$('showcase-dialog').close();
  nightLastInput=last=Date.now();go('info');refreshDayData();
}
function showcaseScene(key){
  if(!ntcShowcase)return;
  // Explicit scene selection remains available even when the automatic rotation is running.
  if(nightActive)leaveNightMode(true);
  if($('club-service-dialog')?.open)csClose();
  if($('defect-dialog')?.open)defectClose();
  if(cwActive())cwClose();
  for(const id of ['match-report-dialog','standings-dialog','product-dialog','nuscore-demo-dialog'])if($(id)?.open)$(id).close();
  if(key==='caretaker'){cwOpen();return;}
  if(key==='defect'){go('home');defectOpen();return;}
  if(key==='lost-found'){go('home');csOpenLost();return;}
  if(key==='rest'){startDemoRestMode();return;}
  if(key==='product'){go('home');$('footer-product').click();return;}
  if(key==='standings'||key==='results'||key==='nuscore'){go('teams');matchFilter=key==='standings'?'standings':key==='results'?'results':'home';render();if(key==='nuscore')openNuscoreDemo();return;}
  if(key==='greeting-outdoor'||key==='greeting-indoor'){
    const m=[...greetingMatches.values()].find(m=>fixtureAssignedCourts(m).some(c=>key==='greeting-indoor'?String(c).startsWith('H'):!String(c).startsWith('H')));
    if(m)key=matchGreetingKey(m);
  }
  if(key==='event-greeting')key=[...greetingEvents.keys()][0]||'calendar';
  if(['home','courts','court-hour-map','calendar','teams','weather','news','partners','info'].includes(key)){go(key);return;}
  if(screens.includes(key)&&key!=='info'){go('info');slide=screens.indexOf(key);started=Date.now();render();toggleInfoPause();return;}
  go(['home','courts','court-hour-map','calendar','teams','weather','news','partners','info'].includes(key)?key:'info');
}
$('showcase-launch').addEventListener('click',()=>startShowcase());
$('showcase-shortcut').addEventListener('click',()=>startShowcase(true));
$('showcase-stop').addEventListener('click',stopShowcase);
$('showcase-dialog').addEventListener('cancel',e=>{e.preventDefault();stopShowcase();});
$('showcase-dialog').addEventListener('close',()=>{if(showcaseOuterActive)stopShowcase();});
function showcaseSelect(value){
  const frame=$('showcase-frame');if(!frame)return;
  const hall=value.startsWith('hall:'),key=hall?value.slice(5):value,profile=hall?'halle':'clubhaus';
  if(frame.dataset.profile===profile){
    try{if(typeof frame.contentWindow?.showcaseScene==='function'&&frame.contentWindow.location.search.includes(hall?'screen=halle':'ntc-showcase=1')){frame.contentWindow.showcaseScene(key);return;}}catch{}
  }
  frame.dataset.profile=profile;
  const params=new URLSearchParams({'ntc-showcase':'1','demo-scene':key});
  if(hall)params.set('screen','halle');
  frame.src='/?'+params.toString();
}
$('showcase-scene').addEventListener('change',e=>showcaseSelect(e.target.value));
document.addEventListener('click',e=>{if(!ntcShowcase)return;const b=e.target.closest('[data-action^="showcase-court:"]');if(b){court=b.dataset.action.slice(15);message='';render();}});
if(ntcShowcase){
  document.documentElement.dataset.ntcShowcase='true';
  // Never send a demonstration mutation to the production API, even if a future
  // feature accidentally invokes a live endpoint. Only public weather reads are permitted.
  const realFetch=window.fetch.bind(window);
  window.fetch=(input,init={})=>{
    const url=new URL(typeof input==='string'?input:input.url,location.href);
    const method=String(init.method||(typeof input==='object'&&input.method)||'GET').toUpperCase();
    if(method==='GET'&&url.origin===location.origin&&url.pathname==='/weather.php')return realFetch(input,init);
    return Promise.reject(new Error('Demo: live API disabled'));
  };
}

async function refreshInfoTiming(){
  if(infoTimingBusy||ntcShowcase||(!pilot&&!demoEditionHost))return;
  infoTimingBusy=true;
  try{
    const club=pilot?'ntc93':'tennilo-demo';
    const res=await fetch('https://clubdisplay.tennilo.de/admin/?info-timing=1&club='+club,{credentials:'omit',cache:'no-store',signal:cdFetchTimeout(8000)});
    if(!res.ok)throw Error('timing unavailable');
    const config=await res.json();
    if(!Number.isInteger(config.dwell)||config.dwell<5||config.dwell>120||!config.overrides||typeof config.overrides!=='object'||Array.isArray(config.overrides))throw Error('invalid timing');
    const changed=JSON.stringify(infoTiming)!==JSON.stringify(config);
    infoTiming=config;
    if(changed&&view==='info'&&!nightActive&&!showcaseOuterActive&&!premiereActive){
      if(infoPaused)infoElapsed=Math.min(infoElapsed,infoSlideDuration());
      updateInfoProgress();updateInfoCountdown();
    }
  }catch{ /* Keep last valid timing; use 12 seconds until first successful fetch. */ }
  finally{infoTimingBusy=false;}
}
initDemoEdition();if(!pilot)leagueData=demoLeague();syncMatchGreetings();render();initPersonalDemo();if(!syncNightMode(Date.now(),true))refreshDayData();else refreshEvents();if(pilot)setInterval(()=>{if(!nightActive)refreshOccupancy();},60000);setInterval(()=>{if(!nightActive)refreshMatchball();},60000);setInterval(()=>{if(!nightActive)refreshPartnerBoard();},60000);setInterval(()=>{if(!nightActive)refreshNews();},900000);setInterval(()=>{if(!nightActive)refreshWeather();},600000);setInterval(()=>{if(!nightActive&&weatherActive())refreshRadar();},300000);

refreshInfoTiming();setInterval(refreshInfoTiming,60000);
if(ntcShowcase){const scene=new URLSearchParams(location.search).get('demo-scene');if(scene&&scene!=='info')showcaseScene(scene);}
