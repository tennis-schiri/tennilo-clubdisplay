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
if(!cw_defect_done($db,$b['id'],'caretaker',$now+60)||cw_defects($db)||count(cw_defects($db,true))!==1||cw_defect_done($db,$b['id'],'admin',$now+61))throw new RuntimeException('completion');
for($i=0;$i<19;$i++){ $b['id']=str_pad(dechex($i+1),32,'0',STR_PAD_LEFT);if(cw_defect_add($db,$b,'source',$now)!=='saved')throw new RuntimeException('rate count');}
$b['id']=str_repeat('f',32);if(cw_defect_add($db,$b,'source',$now)!=='rate')throw new RuntimeException('rate limit');
echo "Defect book: anonymous report, drawing validation, duplicate prevention, completion and rate limit OK\n";
