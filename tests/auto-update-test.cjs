'use strict';
const assert=require('node:assert/strict');
const {cdCreateAutoUpdater,cdUpdateBlockReason}=require('../public/assets/auto-update.js');
// Simulate older Chrome with AbortController but no AbortSignal.timeout.
const fs=require('node:fs'),vm=require('node:vm');
for(const [file,name] of [['app.js','cdFetchTimeout'],['auto-update.js','cdUpdateTimeout']]){
  const source=fs.readFileSync(require('node:path').join(__dirname,'../public/assets',file),'utf8');
  const start=source.indexOf('function '+name+'(ms){');
  const end=source.indexOf('\n}',start)+2;
  assert.ok(start>=0&&end>start);
  let callback,delay;
  const ctx=vm.createContext({AbortSignal:{},AbortController,setTimeout:(fn,ms)=>{callback=fn;delay=ms;}});
  vm.runInContext(source.slice(start,end),ctx);
  const signal=vm.runInContext(name+'(1234)',ctx);
  assert.equal(signal.aborted,false);assert.equal(delay,1234);callback();assert.equal(signal.aborted,true);
  const nativeSignal=new AbortController().signal;
  ctx.AbortSignal={timeout:ms=>{assert.equal(ms,99);return nativeSignal;}};
  assert.equal(vm.runInContext(name+'(99)',ctx),nativeSignal);
}
const old='a'.repeat(40),next='b'.repeat(40);
const ready={idle:true,readOnly:true};
assert.equal(cdUpdateBlockReason(ready),'');
for(const [field,label] of Object.entries({fullscreen:'Website-Vollbild',showcase:'Demo läuft',premiere:'Präsentation läuft',nuscore:'nuScore noch geöffnet',dialog:'Dialog geöffnet',caretaker:'Adminbereich aktiv',booking:'Buchung geöffnet',paused:'Infomodus pausiert',offline:'Offline',hidden:'Browser nicht sichtbar'})){
  assert.equal(cdUpdateBlockReason({...ready,[field]:true}),label);
}
assert.equal(cdUpdateBlockReason({...ready,idle:false}),'Bedienpause');
assert.equal(cdUpdateBlockReason({...ready,readOnly:false}),'Ansicht aktiv');
function setup(){
  let safe=true,release=next,htmlBuild=next,fail=false,blockDuringPage=false,requests=[],nav=[],states=[],reasons=[];
  const updater=cdCreateAutoUpdater({
    build:old,safe:()=>safe,pageUrl:()=> 'https://clubdisplay.ntc93.de/?other=1#test',
    parseBuild:s=>s,navigate:u=>nav.push(u),status:(s,b,r)=>{states.push(s);reasons.push(r);},
    request:async(u,opts)=>{
      requests.push(u);assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');
      if(fail)throw Error('offline');
      if(new URL(u).pathname==='/release.json')return {ok:true,json:async()=>({build:release})};
      if(blockDuringPage)safe=false;
      return {ok:true,text:async()=>htmlBuild};
    }
  });
  return {updater,requests,nav,states,reasons,setSafe:v=>safe=v,setRelease:v=>release=v,setHtml:v=>htmlBuild=v,setFail:v=>fail=v,block:()=>blockDuringPage=true};
}
(async()=>{
  let t=setup();t.setRelease(old);await t.updater.check();assert.equal(t.nav.length,0);assert.equal(t.requests.length,1);
  t=setup();t.setSafe(false);await t.updater.check();assert.equal(t.nav.length,0);assert.equal(t.requests.length,1);await t.updater.check(true);assert.equal(t.requests.length,1);assert.equal(t.states.at(-1),'pending');
  t.setSafe(true);await t.updater.check(true);assert.equal(t.nav.length,1);const url=new URL(t.nav[0]);assert.equal(url.searchParams.get('cd-release'),next);assert.equal(url.searchParams.get('other'),'1');assert.equal(url.hash,'#test');
  await t.updater.check();assert.equal(t.nav.length,1);
  t=setup();t.setFail(true);await t.updater.check();assert.equal(t.nav.length,0);assert.equal(t.states.at(-1),'unavailable');
  t=setup();t.setSafe(false);await t.updater.check();assert.equal(t.states.at(-1),'pending');t.setSafe(true);t.setFail(true);await t.updater.check(true);assert.equal(t.states.at(-1),'pending');t.setFail(false);await t.updater.check(true);assert.equal(t.nav.length,1);assert.equal(t.states.at(-1),'updating');
  t=setup();t.setHtml(old);await t.updater.check();assert.equal(t.nav.length,0);assert.equal(t.reasons.at(-1),'Veröffentlichung noch nicht vollständig');t.setHtml(next);await t.updater.check(true);assert.equal(t.nav.length,1);
  t=setup();t.block();await t.updater.check();assert.equal(t.nav.length,0);
  t=setup();t.setRelease('invalid');await t.updater.check();assert.equal(t.nav.length,0);
  t=setup();await Promise.all([t.updater.check(),t.updater.check()]);assert.equal(t.nav.length,1);
  // Explicit manual authorization bypasses the normal idle gate but is
  // checked both before requesting and immediately before navigation.
  t=setup();t.setSafe(false);assert.equal(await t.updater.check(false,()=>true),'updating');assert.equal(t.nav.length,1);
  t=setup();assert.equal(await t.updater.check(false,()=>false),'blocked');assert.equal(t.requests.length,0);
  t=setup();let calls=0;assert.equal(await t.updater.check(false,()=>++calls<3),'blocked');assert.equal(t.nav.length,0);
  t=setup();t.setRelease(old);assert.equal(await t.updater.check(false,()=>true),'current');assert.equal(t.nav.length,0);
  t=setup();t.setHtml(old);assert.equal(await t.updater.check(false,()=>true),'unavailable');assert.equal(t.nav.length,0);
  console.log('AutoUpdate: unchanged, deferred, offline, mismatch, concurrent checks, navigation OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
