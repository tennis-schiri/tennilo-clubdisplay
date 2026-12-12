<?php
declare(strict_types=1);
require __DIR__.'/../public/ntc/ebusy-occupancy.php';
$tz=new DateTimeZone('Europe/Berlin');
$start=eb_time('26.11.2026','14:00',$tz);
$rows=[['courtId'=>11,'date'=>'26.11.2026','fromTime'=>'14:15','toTime'=>'14:45','type'=>'BOOKING','bookingTypeName'=>'Einzelbuchung','person'=>['firstname'=>'Max','lastname'=>'Muster','email'=>'SECRET'],'additionalPlayerInfos'=>[['type'=>'REGULAR','player'=>['firstname'=>'Eva','lastname'=>'Beispiel']]],'bookingCode'=>'SECRET'],['courtId'=>11,'date'=>'26.11.2026','fromTime'=>'15:00','toTime'=>'16:00','type'=>'BLOCKING'],['courtId'=>11,'date'=>'26.11.2026','fromTime'=>'16:00','toTime'=>'17:00','type'=>'BOOKING','cancelled'=>true]];
$s=eb_slots([['id'=>11,'name'=>'Halle 1']],$rows,'indoor',$start,$tz);
if(array_column($s,'status')!==['partial','blocked','free']||($s[0]['bookings'][0]['displayLabel']??'')!=='Max Muster / Eva Beispiel'||($s[0]['bookings'][0]['bookingType']??'')!=='Einzelbuchung'||str_contains(json_encode($s),'SECRET')||$s[0]['start']!=='2026-11-26T13:00:00.000Z')throw new RuntimeException('slot test failed');
try{eb_slots([['id'=>11,'name'=>'Unknown']],[],'indoor',$start,$tz);throw new LogicException('mapping accepted');}catch(RuntimeException $e){if($e->getMessage()!=='court_mapping')throw $e;}
$matches=[];$future=[['courtId'=>11,'date'=>'27.11.2026','fromTime'=>'10:00','toTime'=>'14:00','type'=>'BLOCKING','bookingTypeName'=>'Punktspiel','displayText'=>'Herren 30 II'],['courtId'=>11,'date'=>'27.11.2026','fromTime'=>'15:00','toTime'=>'16:00','type'=>'BOOKING','displayText'=>'Training Herren 30 II']];
eb_slots([['id'=>11,'name'=>'Halle 1']],$future,'indoor',$start,$tz,$matches);
if(count($matches)!==1||$matches[0]['team']!=='H30:2'||$matches[0]['court']!==1)throw new RuntimeException('fixture mapping');
if(eb_category(['bookingTypeName'=>'Punktspiel','displayText'=>'Herren 30 II','type'=>'BLOCKING'])!=='match'||eb_label(['bookingTypeName'=>'Punktspiel','displayText'=>'Herren 30 II','type'=>'BOOKING','person'=>['firstname'=>'Admin']])!=='Herren 30 II')throw new RuntimeException('match category/label');
if(eb_category(['bookingTypeName'=>'Jugendtraining','type'=>'BLOCKING'])!=='junior'||eb_category(['bookingTypeName'=>'Einzelbuchung','type'=>'BOOKING'])!=='regular'||eb_category(['type'=>'BLOCKING'])!=='blocked')throw new RuntimeException('booking categories');
$stats=eb_booking_stats($rows,$start,$tz);
if($stats['windowBookerNames']!==1||$stats['windowLabels']!==1||str_contains(json_encode($stats),'Muster')||str_contains(json_encode($stats),'SECRET'))throw new RuntimeException('safe booking diagnostics');
$db=cdtest_db(':memory:');$now=time();
$code=cdtest_issue($db,'Büro',$now);$token=cdtest_register($db,$code,$now);
if(!$token||!eb_registered_device($db,$token,$now)||eb_registered_device($db,str_repeat('a',64),$now)||eb_registered_device($db,'',$now)||eb_registered_device(null,$token,$now)||eb_registered_device($db,$token,$now+31536001))throw new RuntimeException('live browser authorization');
$db->exec('DELETE FROM devices');
if(eb_registered_device($db,$token,$now))throw new RuntimeException('revoked browser still authorized');
echo "NTC eBuSy adapter and browser access tests OK\n";

$private=[];$matchRows=[];eb_slots([['id'=>11,'name'=>'Halle 1']],$rows,'indoor',$start,$tz,$matchRows,$private);
if(count($private)!==2||!preg_match('/^[a-f0-9]{64}$/D',$private[0]['id'])||str_contains(json_encode($private),'SECRET'))throw new RuntimeException('caretaker feed');
$private=[];eb_slots([['id'=>11,'name'=>'Halle 1']],$future,'indoor',$start,$tz,$matchRows,$private);
if(count($private)!==2||strtotime($private[0]['start'])<=$start+10800)throw new RuntimeException('extended caretaker horizon');

$now=$start+900;
$fixture=['status'=>'ok','fetchedAt'=>$now,'slots'=>[['area'=>'outdoor','court'=>1],['area'=>'outdoor','court'=>2],['area'=>'indoor','court'=>1]],'publicClosures'=>[
 ['area'=>'outdoor','court'=>1,'start'=>gmdate('c',$now-60),'end'=>gmdate('c',$now+900),'category'=>'blocked','label'=>'Witterung'],
 ['area'=>'outdoor','court'=>2,'start'=>gmdate('c',$now-60),'end'=>gmdate('c',$now+900),'category'=>'match','label'=>'PRIVATE PERSON'],
 ['area'=>'indoor','court'=>1,'start'=>gmdate('c',$now+60),'end'=>gmdate('c',$now+900),'category'=>'blocked','label'=>'PRIVATE PERSON']
]];
$projection=eb_public_courts($fixture,$now);
if(count($projection['courts'])!==9||$projection['courts'][0]['status']!=='closed'||$projection['courts'][0]['reason']!=='Witterung'||$projection['courts'][1]['status']!=='clear'||$projection['courts'][2]['status']!=='unknown'||$projection['courts'][7]['status']!=='clear'||str_contains(json_encode($projection),'PRIVATE')||eb_public_courts($fixture,$now+121)['status']!=='unavailable')throw new RuntimeException('public court status privacy/time test');
echo "Public court status projection OK\n";

$late=eb_time('07.12.2026','22:15',$tz);
$closures=[];$m=[];$p=[];
$slots=eb_slots([['id'=>11,'name'=>'Platz 1'],['id'=>12,'name'=>'Platz 2']],[
 ['courtId'=>11,'date'=>'07.12.2026','fromTime'=>'06:00','toTime'=>'22:00','type'=>'BLOCKING','displayText'=>'Winter'],
 ['courtId'=>11,'date'=>'08.12.2026','fromTime'=>'06:00','toTime'=>'22:00','type'=>'BLOCKING','displayText'=>'Winter'],
 ['courtId'=>12,'date'=>'07.12.2026','fromTime'=>'20:00','toTime'=>'22:00','type'=>'BLOCKING']
],'outdoor',$late,$tz,$m,$p,$closures);
foreach([$late,eb_time('08.12.2026','05:00',$tz)] as $at){
 $d=['status'=>'ok','fetchedAt'=>$at,'slots'=>$slots,'publicClosures'=>$closures];
 $c=eb_public_courts($d,$at)['courts'];
 if($c[0]['status']!=='closed'||$c[0]['reason']!=='Winterbetrieb'||$c[1]['status']!=='clear')throw new RuntimeException('overnight full-day closure regression');
}
echo "Overnight full-day closure tests OK\n";

$cached=['retryAt'=>1060,'data'=>['status'=>'ok','fetchedAt'=>1000]];
$failed=['retryAt'=>1300,'data'=>['status'=>'unavailable','reason'=>'http_429']];
if(eb_cache_due($cached,1014,true)||!eb_cache_due($cached,1015,true)||eb_cache_due($cached,1059)||!eb_cache_due($cached,1060)||eb_cache_due($failed,1299,true)||!eb_cache_due($failed,1300,true)||!eb_cache_due(null,1000,true))throw new RuntimeException('manual cache refresh policy');
echo "Manual eBuSy refresh and Retry-After policy OK\n";
