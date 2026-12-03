'use strict';
// TENNILO ClubDisplay | Copyright © 2026 TENNILO
function cdUpdateTimeout(ms){
  if(typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
  const controller=new AbortController();
  setTimeout(()=>controller.abort(),ms);
  return controller.signal;
}
function cdCreateAutoUpdater({build, safe, request, pageUrl, parseBuild, navigate, status=()=>{}}) {
  const valid = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
  let pending = false, running = false, navigating = false;
  async function check(quick = false) {
    if (!valid(build) || running || navigating || (quick && (!pending || !safe()))) return;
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
      status(pending?'pending':'current',release.build);
      if (!pending || !safe()) return;
      current.searchParams.set('cd-release', release.build);
      // A stale marker, incomplete upload, or connectivity failure must not trigger navigation.
      const page = await request(current.href, {...options, signal:cdUpdateTimeout(8000)});
      if (!page.ok || parseBuild(await page.text()) !== release.build) throw Error('release not ready');
      if (!safe()) return;
      navigating = true;
      status('updating',release.build);
      navigate(current.href);
    } catch {
      // Preserve a known pending update through transient errors.
      navigating = false;
      status(pending?'pending':'unavailable');
    } finally { running = false; }
  }
  return {check};
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {cdCreateAutoUpdater};
} else {
  (() => {
    if(typeof ntcShowcase!=='undefined'&&ntcShowcase)return;
    const build = document.querySelector('meta[name="clubdisplay-build"]')?.content;
    // Browser-level kiosk/F11 survives navigation; DOM fullscreen does not.
    const blockReason = () => {
      if(navigator.onLine===false)return 'Offline';
      if(document.visibilityState!=='visible')return 'Browser nicht sichtbar';
      if(document.fullscreenElement)return 'Website-Vollbild aktiv – Browser-Kioskmodus verwenden';
      if(typeof showcaseOuterActive!=='undefined'&&showcaseOuterActive)return 'Demo läuft';
      if(typeof premiereActive!=='undefined'&&premiereActive)return 'Präsentation läuft';
      if(typeof personalDemo!=='undefined'&&personalDemo)return 'Persönliche Demo läuft';
      if(document.getElementById('nuscore-demo-frame'))return 'nuScore-Testansicht noch geöffnet – nach dem Speichern vollständig schließen';
      if(document.querySelector('dialog[open]'))return 'Dialog geöffnet';
      if(document.getElementById('caretaker-view')?.hidden===false)return 'Platzwart-Modus aktiv';
      if(typeof view==='undefined'||view!=='info'||infoPaused||Date.now()-last<idle)return 'Warte auf unbedienten Infomodus';
      return '';
    };
    const safe=()=>!blockReason();
    const version=document.querySelector('footer .version');
    const originalVersion=version?.textContent||'';
    const report=(state,release)=>{
      if(!version)return;
      version.dataset.updateStatus=state;
      if(release)version.dataset.availableBuild=release;
      version.title=state==='pending'?'Update verfügbar: '+(blockReason()||'wird erneut geprüft'):state==='updating'?'Update wird geladen':state==='unavailable'?'Versionsprüfung derzeit nicht erreichbar':'Versionsprüfung aktuell';
      version.textContent=originalVersion+(state==='pending'?' · Update wartet':state==='updating'?' · Update…':'');
    };
    const updater = cdCreateAutoUpdater({
      build, safe, request: (...args) => fetch(...args),
      pageUrl: () => location.href,
      parseBuild: html => new DOMParser().parseFromString(html, 'text/html').querySelector('meta[name="clubdisplay-build"]')?.content,
      navigate: url => location.replace(url), status:report
    });
    updater.check();
    setInterval(() => updater.check(), 60000);
    setInterval(() => updater.check(true), 10000);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updater.check();});
    window.addEventListener('online',()=>updater.check());
    document.addEventListener('fullscreenchange',()=>updater.check(true));
  })();
}
