<?php
declare(strict_types=1);
require __DIR__.'/../public/ntc/caretaker.php';
$db=cw_db(':memory:');$now=1700000000;
$token=cw_issue($db,'caretaker',$now);
if(!cw_auth($db,$token,$now+299)||cw_auth($db,$token,$now+300)||$db->query('SELECT digest FROM sessions')->fetchColumn()===$token)throw new RuntimeException('session expiry');
$b=['id'=>str_repeat('a',64),'area'=>'indoor','court'=>2,'start'=>gmdate('c',$now-60),'end'=>gmdate('c',$now+60),'label'=>'Test','category'=>'regular'];
$s=['status'=>'ok','fetchedAt'=>$now,'caretakerBookings'=>[$b]];
$r=cw_rows($s,$now);if(!cw_mark($db,$r,$b['id'],true,'caretaker',$now)||!cw_history($db)[0]['absent'])throw new RuntimeException('mark');
if(!cw_mark($db,$r,$b['id'],false,'admin',$now)||cw_history($db)[0]['absent'])throw new RuntimeException('undo');
if(cw_mark($db,$r,$b['id'],true,'admin',$now+60)||cw_rows($s,$now+181))throw new RuntimeException('expired booking/feed');
for($i=0;$i<5;$i++)if(!cw_attempt($db,$now))throw new RuntimeException('attempt');
if(cw_attempt($db,$now))throw new RuntimeException('rate limit');
echo "Caretaker session, mark/undo, stale data and rate limit OK\n";
