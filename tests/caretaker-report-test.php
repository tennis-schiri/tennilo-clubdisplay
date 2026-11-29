<?php
declare(strict_types=1);
require __DIR__.'/../public/ntc/caretaker.php';
require __DIR__.'/../public/ntc/caretaker-report.php';
$db=cw_db(':memory:');
$now=strtotime('2026-12-01T08:17:00+01:00');
$p=cw_report_period($now);
if($p['month']!=='2026-11'||!$p['eligible'])throw new RuntimeException('period');
$q=$db->prepare('INSERT INTO attendance VALUES (?,?,?,?,?,?,?,?,?,?)');
foreach([
 ['a','2026-10-31T23:00:00.000Z',1,'Nov boundary'],
 ['b','2026-11-30T22:59:00.000Z',1,'Nov end'],
 ['c','2026-11-30T23:00:00.000Z',1,'Dec boundary'],
 ['d','2026-11-10T12:00:00.000Z',0,'Undo'],
 ['e','2026-10-31T22:59:59.000Z',1,'Oct boundary']
] as [$id,$date,$absent,$label])$q->execute([$id,'indoor',1,$date,gmdate('c',strtotime($date)+3600),$label,'regular',$absent,$now-3600,'caretaker']);
$rows=cw_report_rows($db,$p);if(count($rows)!==2)throw new RuntimeException('month selection');
$called=0;$send=function($to,$subject,$body,$headers)use(&$called){$called++;if($to!=='sportwart@ntc93.de'||!str_contains($subject,'11/2026')||!str_contains($body,'Nov boundary')||!str_contains($body,'Nov end')||str_contains($body,'Undo')||str_contains($body,'Dec boundary')||str_contains($body,'Oct boundary'))throw new RuntimeException('message');return true;};
if(cw_report_send($db,$now,static fn()=>false)['ok'])throw new RuntimeException('failed send');
if(cw_report_send($db,$now,$send)['status']!=='sent'||cw_report_send($db,$now+86400,$send)['status']!=='already_sent'||$called!==1)throw new RuntimeException('dedup/retry');
if(cw_report_send($db,$now+8*86400,$send)['status']!=='outside_window')throw new RuntimeException('outside window');
if(cw_report_period(strtotime('2027-01-01T08:00:00+01:00'))['month']!=='2026-12')throw new RuntimeException('year boundary');
echo "Caretaker monthly report: month boundaries, undo, fixed recipient, retry and dedup OK\n";
