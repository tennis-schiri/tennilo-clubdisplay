<?php
declare(strict_types=1);
require __DIR__.'/../public/ntc/caretaker.php';
$db=cw_db(':memory:');$now=1700000000;
$b=['id'=>str_repeat('a',32),'location'=>'H2','categories'=>['net','surface'],'description'=>'Netz und Kuhle','name'=>'','strokes'=>[[[120,220],[200,300],[120,220]],[[900,100]]]];
if(cw_defect_add($db,$b,'source',$now)!=='saved'||cw_defect_add($db,$b,'source',$now)!=='saved'||count(cw_defects($db))!==1)throw new RuntimeException('save/idempotency');
if(cw_defects($db)[0]['strokes']!==$b['strokes']||cw_defects($db)[0]['reporter']!=='')throw new RuntimeException('drawing/name');
foreach([['location'=>'H3'],['strokes'=>[[[1001,0]]]],['strokes'=>[[['1',0]]]],['categories'=>['invalid']],['location'=>'clubhouse'],['categories'=>[],'description'=>'']] as $bad){
  try{cw_defect_validate(array_replace($b,$bad));throw new RuntimeException('invalid report accepted');}catch(InvalidArgumentException $e){}
}
if(cw_defects($db)[0]['workStatus']!=='new'||!cw_defect_status($db,$b['id'],'seen')||cw_defects($db)[0]['workStatus']!=='seen')throw new RuntimeException('seen status');
if(!cw_defect_status($db,$b['id'],'working')||cw_defects($db)[0]['workStatus']!=='working'||cw_defect_status($db,$b['id'],'invalid'))throw new RuntimeException('working status');
$public=cw_defect_public($db);
if(count($public)!==1||$public[0]['workStatus']!=='working'||array_keys($public[0])!==['location','categories','created','workStatus','doneAt','damageZones']||$public[0]['damageZones']!==[7,8,17])throw new RuntimeException('public projection');
if(isset($public[0]['sharedSketch']))throw new RuntimeException('legacy sketch remains private');
if(!cw_defect_done($db,$b['id'],'caretaker',$now+60)||cw_defects($db)||count(cw_defects($db,true))!==1||cw_defect_done($db,$b['id'],'admin',$now+61))throw new RuntimeException('completion');
$recent=cw_defect_public($db,$now+60+14*86400-1);
if(count($recent)!==1||$recent[0]['workStatus']!=='done'||$recent[0]['doneAt']!==$now+60)throw new RuntimeException('recent completion remains visible');
if(cw_defect_public($db,$now+60+14*86400)||cw_defect_status($db,$b['id'],'seen'))throw new RuntimeException('completed issue excluded after 14 days');
if(count(cw_defects($db,true))!==1)throw new RuntimeException('private archive retained');
for($i=0;$i<19;$i++){ $b['id']=str_pad(dechex($i+1),32,'0',STR_PAD_LEFT);if(cw_defect_add($db,$b,'source',$now)!=='saved')throw new RuntimeException('rate count');}
$b['id']=str_repeat('f',32);if(cw_defect_add($db,$b,'source',$now)!=='rate')throw new RuntimeException('rate limit');
$consentDb=cw_db(':memory:');$consent=$b;$consent['shareSketch']=true;
if(cw_defect_add($consentDb,$consent,'source',$now)!=='saved'||cw_defect_public($consentDb)[0]['sharedSketch']!==$consent['strokes'])throw new RuntimeException('explicit sketch permission');
echo "Defect book: anonymous report, drawing validation, duplicate prevention, completion and rate limit OK\n";
