'use strict';
// Separate club services. No live calls from demo or showcase.
const csDialog=$('club-service-dialog'),csBody=$('club-service-content'),csTitle=$('club-service-title');
let csMode='',csReport=null,csRows=[],csFilter='all',csQR='',csQRUntil=0,csGen=0,csBusy=false,csLast=0,csLoaded=0,csSelectedPhoto='';
const csDemoPhotoMap=new Map(),csDemoLost=[
 {id:'demo-watch',kind:'found',title:'Sportuhr',description:'Dunkles Armband – Eigentümer beschreibt das Modell.',location:'Tennishalle',handover:'Vereinsbüro',created:Math.floor(Date.now()/1000)-86400,status:'approved'},
 {id:'demo-jacket',kind:'missing',title:'Trainingsjacke',description:'Blaue Jacke',location:'Platz 5',handover:'',created:Math.floor(Date.now()/1000)-3600,status:'approved'}
];
const csDemoId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>('0'+b.toString(16)).slice(-2)).join('');
const csAdmin=()=>csMode==='admin-items'||csMode==='admin-photos';
const csValidId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
function csApi(action,extra={},admin=false){
 return fetch('club-services.php',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:cdFetchTimeout(15000),body:JSON.stringify({action,...extra,...(admin?{token:cwToken}:{})})}).then(async r=>{if(!r.ok)throw Error(r.status===401?'expired':'request');const d=await r.json();if(!d.ok)throw Error('request');return d;});
}
function csGet(query){
 return fetch('club-services.php?'+query,{credentials:'same-origin',cache:'no-store',signal:cdFetchTimeout(12000)}).then(async r=>{if(!r.ok)throw Error('request');const d=await r.json();if(!d.ok)throw Error('request');return d;});
}
function csClose(){csGen++;csBusy=false;csMode='';csReport=null;csRows=[];csQR='';csQRUntil=0;csSelectedPhoto='';if(csDialog.open)csDialog.close();csBody.replaceChildren();if(defectDialog.open)defectLastInput=Date.now();infoInput();}
function csOpen(mode,report=null){
 if(demoBasic||nightActive||premiereActive||csDialog.open)return;
 if(mode.startsWith('admin-')&&(!cwActive()||!cwUntil||Date.now()>=cwUntil))return;
 csMode=mode;csReport=report;csRows=[];csFilter='all';csQR='';csQRUntil=0;csSelectedPhoto='';csGen++;csBusy=false;csLast=Date.now();csLoaded=0;
 csTitle.textContent=mode==='detail'?tr('Meldungsdetails','Report details'):mode==='admin-photos'?tr('Fotos zur Schadensmeldung','Report photos'):tr('Lost & Found · Fundbüro','Lost & Found');
 $('club-service-close').textContent=tr('Schließen','Close');
 csBody.textContent=tr('Wird geladen …','Loading …');csDialog.showModal();infoInput();csRefresh();
}
function csOpenLost(){csOpen('lost');}
function csPhotoUrl(p){return pilot?(csValidId(p.id)?'club-services.php?photo='+p.id:''):(p.image||'');}
function csPhotos(kind,owner,admin=false){return (csDemoPhotoMap.get(kind+':'+owner)||[]).filter(p=>admin||p.status==='approved');}
function csDemoReport(b){
 return {...b,description:b.shareDescription===true?b.description:'',reporter:undefined,sharedSketch:b.shareSketch===true?b.strokes:b.sharedSketch,photos:csPhotos('defect',b.id),photoCount:csPhotos('defect',b.id,true).length};
}
function csButton(action,label,extra=''){return '<button type="button" data-cs-action="'+action+'" '+extra+'>'+esc(label)+'</button>';}
function csQr(url,label){
 return '<div class="cs-qr">'+partnerQrSvg(url,label)+'<div><strong>'+esc(label)+'</strong><p>'+esc(tr('Mit der Smartphone-Kamera scannen.','Scan with your smartphone camera.'))+'</p></div></div>';
}
function csGallery(photos){
 return '<div class="cs-gallery">'+(photos||[]).map((p,i)=>{const src=csPhotoUrl(p);return src?'<button type="button" class="cs-picture" data-cs-action="zoom" data-cs-photo="'+esc(p.id)+'"><img loading="lazy" src="'+esc(src)+'" alt="'+esc(tr('Foto ','Photo ')+(i+1))+'"></button>':'';}).join('')+'</div>';
}
function csDetailMarkup(){
 const b=csReport||{},state=defectWorkState(b),photos=b.photos||[],count=Number(b.photoCount)||0;
 const sketch=defectOverviewMini(b);
 let html='<div class="cs-detail-head"><div><small>'+esc(b.id?tr('Meldung #','Report #')+b.id.slice(0,8):tr('Meldung','Report'))+'</small><h3>'+esc(defectLocationLabel(b.location))+'</h3><p>'+esc((b.categories||[]).map(defectKindLabel).join(' · ')||tr('Sonstiges','Other'))+'</p></div>'+defectWorkBadge(b)+'</div><p>'+esc(tr('Gemeldet: ','Reported: ')+cwDate(Number(b.created)*1000))+(b.doneAt?' · '+esc(tr('Erledigt: ','Completed: ')+cwDate(Number(b.doneAt)*1000)):'')+'</p><div class="cs-detail-grid"><div><h3>'+esc(tr('Beschreibung','Description'))+'</h3><p class="cs-text">'+esc(b.description||tr('Keine öffentlich freigegebene Beschreibung.','No public description.'))+'</p></div>'+(sketch?'<div class="cs-sketch">'+sketch+'</div>':'')+'</div><h3>'+esc(tr('Fotos','Photos'))+' · '+photos.length+' / 5</h3>'+csGallery(photos)+(photos.length===0?'<p>'+esc(tr('Noch keine freigegebenen Fotos.','No approved photos yet.'))+'</p>':'');
 if(count>photos.length)html+='<p>'+esc(tr((count-photos.length)+' Foto(s) warten auf Prüfung.',(count-photos.length)+' photo(s) awaiting review.'))+'</p>';
 if(state==='done')html+='<p>'+esc(tr('Erledigte Meldungen sind nur noch lesbar.','Completed reports are read-only.'))+'</p>';
 return html+csButton('refresh',tr('Aktualisieren','Refresh'));
}
function csItemCard(r,admin=false){
 const photos=r.photos||[];
 let html='<article class="cs-item"><div class="cs-item-head"><span class="cs-kind '+(r.kind==='found'?'cs-found':'cs-missing')+'">'+esc(r.kind==='found'?tr('Gefunden','Found'):tr('Vermisst','Missing'))+'</span><small>'+esc(cwDate(Number(r.created)*1000))+'</small></div><h3>'+esc(r.title)+'</h3><p class="cs-text">'+esc(r.description||'')+'</p><p><strong>'+esc(r.kind==='found'?tr('Fundort: ','Found at: '):tr('Zuletzt gesehen: ','Last seen: '))+'</strong>'+esc(r.location)+'</p>'+(r.handover?'<p><strong>'+esc(tr('Abgabeort: ','Handover: '))+'</strong>'+esc(r.handover)+'</p>':'');
 if(admin){
  html+='<p><strong>'+esc(({pending:tr('Wartet auf Freigabe','Awaiting approval'),approved:tr('Veröffentlicht','Published'),archived:tr('Archiviert','Archived')})[r.status]||r.status)+'</strong></p>'+csAdminPhotoList(photos);
  if(r.status==='pending')html+=csButton('item-approve',tr('Freigeben','Approve'),'data-cs-id="'+esc(r.id)+'" class="primary"');
  if(r.status!=='archived')html+=csButton('item-archive',r.kind==='found'?tr('Abgeholt / archivieren','Collected / archive'):tr('Erledigt / archivieren','Resolved / archive'),'data-cs-id="'+esc(r.id)+'"');
  html+=csButton('item-delete',tr('Löschen','Delete'),'data-cs-id="'+esc(r.id)+'"');
 }else html+=csGallery(photos);
 return html+'</article>';
}
function csAdminPhotoList(photos){
 return '<div class="cs-admin-photos">'+(photos||[]).map(p=>'<div class="cs-admin-photo"><small>'+esc(p.status==='approved'?tr('Freigegeben','Approved'):tr('Wartet auf Prüfung','Awaiting review'))+'</small>'+csButton('admin-preview',tr('Foto ansehen','View photo'),'data-cs-id="'+esc(p.id)+'"')+(p.status==='pending'?csButton('photo-approve',tr('Freigeben','Approve'),'data-cs-id="'+esc(p.id)+'" class="primary"'):'')+csButton('photo-delete',tr('Entfernen','Remove'),'data-cs-id="'+esc(p.id)+'"')+'</div>').join('')+'</div>';
}
function csLostMarkup(){
 const admin=csMode==='admin-items';
 const all=csRows.filter(r=>admin||r.status==='approved');
 const rows=all.filter(r=>csFilter==='all'||(admin?r.status===csFilter:r.kind===csFilter));
 const filters=admin?[['all',tr('Alle','All')],['pending',tr('Freigaben','Pending')],['approved',tr('Veröffentlicht','Published')],['archived',tr('Archiv','Archive')]]:[['all',tr('Alle','All')],['found',tr('Gefunden','Found')],['missing',tr('Vermisst','Missing')]];
 let html='<p>'+esc(admin?tr('Angaben und Fotos vor Freigabe prüfen. Persönliche Informationen, Ausweise und eindeutige Schlüsselmerkmale nicht veröffentlichen.','Review details and photos before approval. Do not publish personal information, ID documents or identifiable key details.'):tr('Fundstücke und Suchmeldungen auf der Vereinsanlage. Eigentumsnachweis und Übergabe erfolgen persönlich beim Verein.','Found and missing items at the club. Verify ownership and collect items in person.'))+'</p><div class="cs-tabs">'+filters.map(([id,label])=>csButton('filter',label,'data-cs-id="'+id+'" aria-pressed="'+(csFilter===id)+'"')).join('')+csButton('refresh',tr('Aktualisieren','Refresh'))+'</div>';
 if(!admin){
   if(pilot)html+=csQr('https://clubdisplay.ntc93.de/club-services.php?found=1',tr('Fundstück oder Suchmeldung erfassen','Report a found or missing item'));
   else html+=csButton('demo-item-form',tr('Demo-Meldung erstellen','Create demo report'),'class="primary"')+'<p><small>'+esc(tr('DEMO · Keine Veröffentlichung oder Übermittlung.','DEMO · No publication or transmission.'))+'</small></p>';
 }
 html+='<div class="cs-items">'+(rows.map(r=>csItemCard(r,admin)).join('')||'<p>'+esc(tr('Keine Meldungen in dieser Kategorie.','No reports in this category.'))+'</p>')+'</div>';
 return html;
}
function csRender(){
 if(!csDialog.open)return;
 if(csMode==='detail')csBody.innerHTML=csDetailMarkup();
 else if(csMode==='admin-photos')csBody.innerHTML='<h3>'+esc(defectLocationLabel(csReport.location))+'</h3><p>'+esc(tr('Fotos vor Veröffentlichung prüfen. Nur sachbezogene Bilder ohne Personen oder private Informationen freigeben.','Review photos before publication. Approve only relevant images without people or private information.'))+'</p>'+csAdminPhotoList(csRows)+(csRows.length?'':'<p>'+esc(tr('Noch keine Fotos.','No photos yet.'))+'</p>')+csButton('refresh',tr('Aktualisieren','Refresh'));
 else csBody.innerHTML=csLostMarkup();
}
async function csRefresh(){
 if(!csDialog.open||csBusy)return;
 const gen=csGen,mode=csMode;csBusy=true;csLoaded=Date.now();
 try{
  if(csAdmin()&&(!cwActive()||Date.now()>=cwUntil)){csClose();return;}
  let data;
  if(mode==='detail'){
    data=pilot&&csValidId(csReport.id)?(await csGet('detail='+csReport.id)).report:pilot?csReport:csDemoReport(csReport);
    if(gen!==csGen)return;csReport={...csReport,...data};
  }else if(mode==='admin-photos'){
    data=pilot?(await csApi('admin-report-photos',{id:csReport.id},true)).photos:csPhotos('defect',csReport.id,true);
    if(gen!==csGen)return;csRows=data;
  }else{
    data=pilot?(mode==='admin-items'?(await csApi('admin-items',{},true)).items:(await csGet('items=1')).items):csDemoLost.map(r=>({...r,photos:csPhotos('lost',r.id,mode==='admin-items')}));
    if(gen!==csGen)return;csRows=Array.isArray(data)?data:[];
  }
  if(gen===csGen)csRender();
 }catch(e){if(gen===csGen){if(e.message==='expired')csClose();else csBody.innerHTML='<p>'+esc(tr('Daten derzeit nicht verfügbar.','Data currently unavailable.'))+'</p>'+csButton('refresh',tr('Erneut versuchen','Try again'));}}
 finally{if(gen===csGen)csBusy=false;}
}
function csDemoItemForm(){
 csBody.innerHTML='<form id="cs-demo-item-form" class="cs-demo-form"><label>'+esc(tr('Art','Type'))+'<select name="kind"><option value="found">'+esc(tr('Gefunden','Found'))+'</option><option value="missing">'+esc(tr('Vermisst','Missing'))+'</option></select></label><label>'+esc(tr('Gegenstand','Item'))+'<input name="title" maxlength="80" required></label><label>'+esc(tr('Beschreibung','Description'))+'<textarea name="description" maxlength="300"></textarea></label><label>'+esc(tr('Fundort / zuletzt gesehen','Location / last seen'))+'<input name="location" maxlength="80" required></label><label>'+esc(tr('Abgabeort (nur Fundstücke)','Handover (found only)'))+'<select name="handover"><option>Vereinsbüro</option><option>Clubhaus</option><option>Platzwart</option></select></label><label>'+esc(tr('Foto (freiwillig)','Photo (optional)'))+'<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><label><input name="consent" type="checkbox" required> '+esc(tr('Fiktive Demo-Meldung ohne persönliche Daten.','Fictional demo report without personal information.'))+'</label><button class="primary" type="submit">'+esc(tr('Einreichen','Submit'))+'</button>'+csButton('refresh',tr('Abbrechen','Cancel'))+'</form>';
}
function csReadDemoFile(file){
 return new Promise((resolve,reject)=>{
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>6*1024*1024){reject(Error('file'));return;}
  const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const image=new Image();image.onerror=reject;image.onload=()=>{if(image.width*image.height>16000000){reject(Error('file'));return;}const ratio=Math.min(1,1000/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);resolve({id:csDemoId(),status:'pending',image:canvas.toDataURL('image/jpeg',.65)});};image.src=reader.result;};reader.readAsDataURL(file);
 });
}
function csShowPhoto(src){
 if(!src)return;csSelectedPhoto=src;csBody.innerHTML=csButton('photo-back',tr('Zurück','Back'))+'<img class="cs-full-photo" src="'+esc(src)+'" alt="'+esc(tr('Foto in Großansicht','Full-size photo'))+'">';
}
function csDemoPhotoAction(id,change){for(const [key,photos] of csDemoPhotoMap){const p=photos.find(x=>x.id===id);if(!p)continue;if(change==='delete')csDemoPhotoMap.set(key,photos.filter(x=>x.id!==id));else p.status='approved';return;}}
function csStatus(message){let el=$('cs-status');if(!el){el=document.createElement('p');el.id='cs-status';el.setAttribute('role','status');csBody.prepend(el);}el.textContent=message;}
csBody.addEventListener('click',async e=>{
 const button=e.target.closest('[data-cs-action]');if(!button||csBusy)return;
 const action=button.dataset.csAction,id=button.dataset.csId,gen=csGen;csLast=Date.now();
 if(csAdmin()&&(!cwActive()||Date.now()>=cwUntil)){csClose();return;}
 if(action==='filter'){csFilter=id;csRender();return;}
 if(action==='refresh'||action==='photo-back'){csSelectedPhoto='';csRefresh();return;}
 if(action==='demo-item-form'&&!pilot){csDemoItemForm();return;}
 if(action==='zoom'){const photos=csMode==='detail'?csReport.photos:csRows.flatMap(r=>r.photos||[]);const p=photos.find(p=>p.id===button.dataset.csPhoto);if(p)csShowPhoto(csPhotoUrl(p));return;}
 csBusy=true;button.disabled=true;
 try{
  if(action==='admin-preview'&&csAdmin()){
   let src;if(pilot)src=(await csApi('admin-photo',{id},true)).image;else for(const photos of csDemoPhotoMap.values()){const p=photos.find(p=>p.id===id);if(p){src=p.image;break;}}
   if(gen===csGen&&typeof src==='string'&&src.startsWith('data:image/jpeg;base64,'))csShowPhoto(src);
  }else if(csAdmin()&&(action.startsWith('item-')||action.startsWith('photo-'))){
   const [kind,change]=action.split('-');if(!['approve','archive','delete'].includes(change))return;
   if(change!=='approve'&&!window.confirm(tr('Aktion wirklich ausführen?','Confirm this action?')))return;
   if(pilot)await csApi(kind+'-action',{id,change},true);
   else if(kind==='photo')csDemoPhotoAction(id,change);else{const index=csDemoLost.findIndex(x=>x.id===id);if(index>=0){if(change==='delete'){csDemoLost.splice(index,1);csDemoPhotoMap.delete('lost:'+id);}else csDemoLost[index].status=change==='approve'?'approved':'archived';}}
   if(gen!==csGen)return;csBusy=false;await csRefresh();
  }
 }catch(e){if(gen===csGen)csStatus(e.message==='count'?tr('Maximal fünf Fotos pro Meldung.','Up to five photos per report.'):tr('Aktion nicht möglich. Bitte erneut versuchen.','Unable to complete action. Try again.'));}
 finally{if(gen===csGen){csBusy=false;button.disabled=false;}}
});
csBody.addEventListener('submit',async e=>{
 if(e.target.id!=='cs-demo-item-form'||pilot)return;e.preventDefault();if(csBusy)return;
 const gen=csGen,form=e.target,fd=new FormData(form),id=csDemoId();
 csBusy=true;try{
  const file=fd.get('photo'),photos=file&&file.size?[await csReadDemoFile(file)]:[];
  if(gen!==csGen)return;
  csDemoLost.unshift({id,kind:fd.get('kind'),title:String(fd.get('title')).trim(),description:String(fd.get('description')).trim(),location:String(fd.get('location')).trim(),handover:fd.get('kind')==='found'?fd.get('handover'):'',created:Math.floor(Date.now()/1000),status:'pending'});
  csDemoPhotoMap.set('lost:'+id,photos);csBusy=false;await csRefresh();if(gen===csGen)csStatus(tr('Demo-Meldung eingereicht. Freigabe im Platzwart-/Adminbereich.','Demo report submitted. Approve in caretaker / admin area.'));
 }catch{if(gen===csGen)csStatus(tr('Foto oder Angaben ungültig.','Invalid photo or details.'));}finally{if(gen===csGen)csBusy=false;}
});
$('club-service-close').addEventListener('click',csClose);
csDialog.addEventListener('cancel',e=>{e.preventDefault();csClose();});
csDialog.addEventListener('close',()=>{if(csMode)csClose();});
for(const event of ['pointerdown','keydown','input','wheel'])csDialog.addEventListener(event,()=>{csLast=Date.now();if(defectDialog.open)defectLastInput=csLast;infoInput();});
$('defect-overview-list').addEventListener('click',e=>{const row=e.target.closest('[data-cs-report-index]');if(row){const b=defectOverviewRows&&defectOverviewRows[Number(row.dataset.csReportIndex)];if(b)csOpen('detail',b);}});
$('defect-overview-list').addEventListener('keydown',e=>{const row=e.target.closest('[data-cs-report-index]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();row.click();}});
cwContent.addEventListener('click',e=>{const b=e.target.closest('[data-cs-admin-report]');if(b&&cwActive()&&cwUntil){const report=[...(cwLastData?.issues||[]),...(cwLastData?.completedIssues||[])].find(r=>r.id===b.dataset.csAdminReport);if(report)csOpen('admin-photos',report);}});
setInterval(()=>{if(!csDialog.open)return;if(csAdmin()&&(!cwActive()||Date.now()>=cwUntil)){csClose();return;}if(Date.now()-csLast>180000&&!csBusy){csClose();return;}if(csMode==='detail'&&defectDialog.open)defectLastInput=Date.now();if(!csBusy&&!csSelectedPhoto&&!$('cs-demo-item-form')&&!$('cs-demo-report-files')&&Date.now()-csLoaded>=30000)csRefresh();},1000);

/* Photo staging belongs exclusively to the new-report form. The draft ID is the
   eventual report ID; the server rejects upload tokens once the report exists. */
let csDraftId='',csDraftToken='',csDraftExpiry=0,csDraftGen=0,csDraftBusy=false,csDraftPoll=false,csDraftCount=0,csDraftLast=0;
let csDraftImages=new Map();
function csDraftRenderImages(){
 const box=$('cs-draft-previews');box.replaceChildren();
 for(const src of csDraftImages.values()){const img=document.createElement('img');img.src=src;img.alt=tr('Hochgeladenes Foto','Uploaded photo');box.appendChild(img);}
 box.hidden=!csDraftImages.size;
}
function csDraftActive(){return defectDialog.open&&!defectDone&&csDraftId===defectId;}
function csDraftMessage(message){$('cs-draft-status').textContent=message;}
function csDraftShow(){
 const box=$('cs-draft-upload');box.replaceChildren();
 $('cs-draft-title').textContent=tr('Fotos hinzufügen (freiwillig)','Add photos (optional)');
 $('cs-draft-count').textContent=csDraftCount+' / 5';
 if(!pilot){
  box.innerHTML=(ntcShowcase?'<div class="cs-qr">'+partnerQrSvg('NTC ClubDisplay DEMO - kein Upload',tr('Beispiel-QR-Code','Sample QR code'))+'<div><strong>'+esc(tr('DEMO · Beispiel-QR-Code','DEMO · Sample QR code'))+'</strong><p>'+esc(tr('Keine echte Uploadseite. Im Live-Betrieb mit dem Smartphone scannen.','No real upload page. Scan with your smartphone in live operation.'))+'</p></div></div>':'')+'<label>'+esc(tr('Demo-Fotos auswählen (lokal)','Select demo photos (local)'))+'<input id="cs-draft-files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>'+csButton('draft-local',tr('Fotos hinzufügen','Add photos'));
  return;
 }
 if(csDraftToken&&csDraftExpiry>Date.now()){
  const url='https://clubdisplay.ntc93.de/club-services.php?upload='+csDraftToken;
  if(csDraftCount<5)box.innerHTML=csQr(url,tr('Fotos mit dem Smartphone aufnehmen','Take photos with your smartphone'))+'<p><small>'+esc(tr('15 Minuten gültig. Bitte erst speichern, wenn der Fotozähler vollständig ist.','Valid for 15 minutes. Save the report after the photo count is complete.'))+'</small></p>';
  else box.textContent=tr('Fünf Bilder hinzugefügt. Du kannst die Meldung jetzt speichern.','Five photos added. You can now save the report.');
 }else box.innerHTML=csButton('draft-token',tr('QR-Code laden','Load QR code'),'class="primary"');
}
async function csDraftRequest(){
 if(!csDraftActive()||!pilot||csDraftBusy||csDraftToken)return;
 const gen=csDraftGen,id=csDraftId;csDraftBusy=true;csDraftMessage(tr('QR-Code wird geladen …','Loading QR code …'));
 try{
  const d=await csApi('token',{id});
  if(gen!==csDraftGen||!csDraftActive()){if(d.token)csApi('draft-cancel',{token:d.token}).catch(()=>{});return;}
  if(!/^[a-f0-9]{48}$/.test(d.token)||Number(d.expires)*1000<=Date.now())throw Error('token');
  csDraftToken=d.token;csDraftExpiry=Number(d.expires)*1000;csDraftMessage('');csDraftShow();
 }catch{if(gen===csDraftGen){csDraftMessage(tr('QR-Code konnte nicht geladen werden. Die Meldung kann auch ohne Fotos gespeichert werden.','Unable to load QR code. You can save the report without photos.'));csDraftShow();}}
 finally{if(gen===csDraftGen)csDraftBusy=false;}
}
function csDraftBegin(id){
 csDraftGen++;csDraftId=id;csDraftToken='';csDraftExpiry=0;csDraftCount=0;csDraftLast=0;csDraftBusy=false;csDraftPoll=false;
 csDraftImages.clear();csDraftRenderImages();csDraftMessage('');csDraftShow();if(pilot)csDraftRequest();
}
function csDraftEnd(saved){
 const token=csDraftToken,id=csDraftId;csDraftGen++;csDraftId='';csDraftToken='';csDraftExpiry=0;csDraftBusy=false;csDraftPoll=false;
 if(!saved){if(pilot&&token)csApi('draft-cancel',{token}).catch(()=>{});if(!pilot)csDemoPhotoMap.delete('defect:'+id);}
 $('cs-draft-upload').replaceChildren();csDraftImages.clear();csDraftRenderImages();csDraftMessage('');
}
async function csDraftCheck(){
 if(!pilot||!csDraftActive()||!csDraftToken||csDraftPoll||defectBusy)return;
 const gen=csDraftGen;csDraftPoll=true;csDraftLast=Date.now();
 try{
  const d=await csApi('draft-count',{token:csDraftToken});if(gen!==csDraftGen||!csDraftActive())return;
  const count=Number(d.count);if(!Number.isInteger(count)||count<0||count>5)return;
  if(Array.isArray(d.photos)){
   const ids=d.photos.filter(csValidId).slice(0,5);
   for(const id of csDraftImages.keys())if(!ids.includes(id))csDraftImages.delete(id);
   for(const id of ids){if(csDraftImages.has(id))continue;
    const photo=await csApi('draft-preview',{token:csDraftToken,id});
    if(gen!==csDraftGen||!csDraftActive())return;
    if(typeof photo.image==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo.image))csDraftImages.set(id,photo.image);
   }
   csDraftRenderImages();
  }
  if(count!==csDraftCount){csDraftCount=count;csDraftShow();csDraftMessage(tr('Fotos dem Entwurf hinzugefügt.','Photos added to the draft.'));}
 }catch{if(gen===csDraftGen&&csDraftActive())csDraftMessage(tr('Fotozähler derzeit nicht verfügbar.','Photo count currently unavailable.'));}
 finally{if(gen===csDraftGen)csDraftPoll=false;}
}
$('cs-draft-upload').addEventListener('click',async e=>{
 const b=e.target.closest('[data-cs-action]');if(!b||!csDraftActive()||defectBusy||csDraftBusy)return;
 if(b.dataset.csAction==='draft-token'){csDraftRequest();return;}
 if(b.dataset.csAction!=='draft-local'||pilot)return;
 const gen=csDraftGen,key='defect:'+csDraftId,old=csDemoPhotoMap.get(key)||[],files=Array.from($('cs-draft-files').files||[]);
 if(!files.length||old.length+files.length>5){csDraftMessage(tr('Maximal fünf Fotos pro Meldung.','Up to five photos per report.'));return;}
 csDraftBusy=true;b.disabled=true;
 try{const photos=await Promise.all(files.map(csReadDemoFile));if(gen!==csDraftGen||!csDraftActive())return;csDemoPhotoMap.set(key,old.concat(photos));csDraftCount=old.length+photos.length;for(const p of photos)csDraftImages.set(p.id,p.image);csDraftRenderImages();csDraftShow();csDraftMessage(tr('Fotos hinzugefügt.','Photos added.'));}
 catch{if(gen===csDraftGen)csDraftMessage(tr('Foto ungültig.','Invalid photo.'));}
 finally{if(gen===csDraftGen){csDraftBusy=false;b.disabled=false;}}
});
setInterval(()=>{
 if(!csDraftActive()){if(csDraftId)csDraftEnd(defectDone);return;}
 if(csDraftToken&&csDraftExpiry<=Date.now()){
  csDraftToken='';csDraftExpiry=0;csDraftCount=0;csDraftImages.clear();csDraftRenderImages();csDraftShow();csDraftMessage(tr('QR-Code abgelaufen. Nicht gespeicherte Fotos müssen erneut hochgeladen werden.','QR expired. Unsaved photos need to be uploaded again.'));
 }else if(csDraftToken&&Date.now()-csDraftLast>=3000)csDraftCheck();
},1000);
