'use strict';
// TENNILO ClubDisplay | Copyright © 2026 TENNILO
function cdUpdateTimeout(ms){
  if(typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
  const controller=new AbortController();
  setTimeout(()=>controller.abort(),ms);
  return controller.signal;
}
// Separate the human-readable reason from the safety decision so a pending
// update is never silently stuck behind a preserved booking or report.
function cdUpdateBlockReason(state){
  if(state.offline)return 'Offline';
  if(state.hidden)return 'Browser nicht sichtbar';
  if(state.fullscreen)return 'Website-Vollbild';
  if(state.showcase)return 'Demo läuft';
  if(state.premiere)return 'Präsentation läuft';
  if(state.personal)return 'Persönliche Demo';
  if(state.nuscore)return 'nuScore noch geöffnet';
  if(state.dialog)return 'Dialog geöffnet';
  if(state.caretaker)return 'Adminbereich aktiv';
  if(state.booking)return 'Buchung geöffnet';
  if(state.paused)return 'Infomodus pausiert';
  if(!state.idle)return 'Bedienpause';
  if(!state.readOnly)return 'Ansicht aktiv';
  return '';
}
function cdCreateAutoUpdater({build, safe, request, pageUrl, parseBuild, navigate, status=()=>{}}) {
  const valid = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
  let pending = false, availableBuild = '', running = false, navigating = false, waitReason = '';
  async function check(quick = false, manualSafe = null) {
    const allowed = manualSafe || safe;
    if (!valid(build)) return 'unavailable';
    if (running || navigating) return 'busy';
    if (quick && !pending) return 'current';
    if (manualSafe && !allowed()) return 'blocked';
    if (quick && !safe()) {status('pending',availableBuild,waitReason);return;}
    running = true;
    try {
      const current = new URL(pageUrl());
      const marker = new URL('/release.json', current);
      marker.searchParams.set('_', String(Date.now()));
      const options = {cache:'no-store', credentials:'same-origin', redirect:'error', signal:cdUpdateTimeout(8000)};
      const response = await request(marker.href, options);
      if (!response.ok) throw Error('release unavailable');
      const release = await response.json();
      if (!valid(release.build)) throw Error('invalid release');
      pending = release.build !== build;
      availableBuild = release.build;
      waitReason = '';
      status(pending?'pending':'current',release.build);
      if (!pending) return 'current';
      if (!allowed()) return 'blocked';
      current.searchParams.set('cd-release', release.build);
      // A stale marker, incomplete upload, or connectivity failure must not trigger navigation.
      waitReason = 'Neue Version wird geprüft';
      const page = await request(current.href, {...options, signal:cdUpdateTimeout(8000)});
      if (!page.ok || parseBuild(await page.text()) !== release.build) {waitReason='Veröffentlichung noch nicht vollständig';throw Error('release not ready');}
      if (!allowed()) {waitReason='';status('pending',availableBuild);return 'blocked';}
      navigating = true;
      status('updating',release.build);
      navigate(current.href);
      return 'updating';
    } catch {
      // Preserve a known pending update through transient errors.
      navigating = false;
      if(pending&&!waitReason)waitReason='Verbindung / Prüfung fehlgeschlagen';
      status(pending?'pending':'unavailable',availableBuild,waitReason);
      return 'unavailable';
    } finally { running = false; }
  }
  return {check};
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {cdCreateAutoUpdater,cdUpdateBlockReason};
} else {
  (() => {
    if(typeof ntcShowcase!=='undefined'&&ntcShowcase)return;
    const build = document.querySelector('meta[name="clubdisplay-build"]')?.content;
    // Browser-level kiosk/F11 survives navigation; DOM fullscreen does not.
    // Track actual user activity, rather than resetting the update clock on
    // automatic changes of the displayed page.
    let lastInteraction=Date.now();
    for(const event of ['pointerdown','keydown','wheel','touchstart','touchmove','click']){
      document.addEventListener(event,()=>{lastInteraction=Date.now();},{capture:true,passive:true});
    }
    const blockReason = () => {
      const currentView=typeof view==='undefined'?'':view;
      const hallReadOnly=currentView==='courts'&&typeof courtMode!=='undefined'&&courtMode==='indoor';
      const booking=currentView==='courts'&&!hallReadOnly;
      const readOnly=['info','home','teams','calendar','weather','news','partners','court-hour-map'].includes(currentView)||hallReadOnly;
      return cdUpdateBlockReason({
        offline:navigator.onLine===false,hidden:document.visibilityState!=='visible',
        fullscreen:!!document.fullscreenElement,
        showcase:typeof showcaseOuterActive!=='undefined'&&showcaseOuterActive,
        premiere:typeof premiereActive!=='undefined'&&premiereActive,
        personal:typeof personalDemo!=='undefined'&&personalDemo,
        nuscore:!!document.getElementById('nuscore-demo-frame'),
        dialog:!!document.querySelector('dialog[open]'),
        caretaker:document.getElementById('caretaker-view')?.hidden===false,
        booking:booking||(typeof nightPreserveBooking!=='undefined'&&nightPreserveBooking),
        paused:currentView==='info'&&typeof infoPaused!=='undefined'&&infoPaused,
        idle:Date.now()-lastInteraction>=(hallReadOnly?300000:60000),
        readOnly
      });
    };
    const safe=()=>!blockReason();
    const version=document.querySelector('footer .version');
    const originalVersion=version?.textContent||'';
    const report=(state,release,reason='')=>{
      if(!version)return;
      version.dataset.updateStatus=state;
      if(release)version.dataset.availableBuild=release;
      const blocked=state==='pending'?(blockReason()||reason||'Prüfung läuft'):'';
      version.title=state==='pending'?'Update verfügbar: '+blocked+(blocked==='Website-Vollbild'?' – für automatische Updates Browser-Kiosk/F11 statt Website-Vollbild nutzen':blocked==='nuScore noch geöffnet'?' – Bericht in nuScore speichern und anschließend nuScore vollständig schließen':''):state==='updating'?'Update wird geladen':state==='unavailable'?'Versionsprüfung derzeit nicht erreichbar':'Versionsprüfung aktuell';
      version.textContent=originalVersion+(state==='pending'?' · Update wartet: '+blocked:state==='updating'?' · Update…':'');
    };
    const updater = cdCreateAutoUpdater({
      build, safe, request: (...args) => fetch(...args),
      pageUrl: () => location.href,
      parseBuild: html => new DOMParser().parseFromString(html, 'text/html').querySelector('meta[name="clubdisplay-build"]')?.content,
      navigate: url => location.replace(url), status:report
    });
    // Manual update is a local, explicitly authorized reload of a verified
    // release. It bypasses only automatic idle, admin and DOM-fullscreen gates.
    window.cdManualUpdate = () => {
      if(typeof pilot==='undefined'||!pilot||typeof cwActive!=='function'||!cwActive()||!cwToken||cwUntil<=Date.now())return Promise.resolve('blocked');
      const generation=cwGeneration;
      const allowed=()=>cwGeneration===generation&&cwActive()&&cwToken&&cwUntil>Date.now()&&cwPage==='start'&&!cwBusy&&!cwBookingOpen&&navigator.onLine!==false&&document.visibilityState==='visible'&&!showcaseOuterActive&&!premiereActive&&!nightPreserveBooking&&!document.querySelector('dialog[open],#nuscore-demo-frame,iframe.booking-widget-frame,iframe.booking-frame,iframe.hall-frame,iframe.cw-booking-frame');
      return updater.check(false,allowed);
    };
    updater.check();
    setInterval(() => updater.check(), 60000);
    setInterval(() => updater.check(true), 10000);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updater.check();});
    window.addEventListener('online',()=>updater.check());
    document.addEventListener('close',()=>updater.check(true),true);
    document.addEventListener('fullscreenchange',()=>updater.check(true));
  })();
}
