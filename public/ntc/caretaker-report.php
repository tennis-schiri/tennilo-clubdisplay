<?php
declare(strict_types=1);
// NTC only. A fixed role mailbox receives the previous calendar month's final absence records.
function cw_report_period(int $now):array{
    $local=(new DateTimeImmutable('@'.$now))->setTimezone(new DateTimeZone('Europe/Berlin'));
    $end=$local->modify('first day of this month')->setTime(0,0);
    $start=$end->modify('-1 month');
    return ['month'=>$start->format('Y-m'),'start'=>$start->getTimestamp(),'end'=>$end->getTimestamp(),'eligible'=>(int)$local->format('j')<=7];
}
function cw_report_rows(PDO $db,array $period):array{
    // Store dates as ISO UTC text; compare Unix instants, including DST and year changes.
    $q=$db->prepare("SELECT area,court,start,end,label,category,markedAt,role FROM attendance WHERE absent=1 AND unixepoch(start)>=CAST(? AS INTEGER) AND unixepoch(start)<CAST(? AS INTEGER) ORDER BY start,area,court");
    $q->execute([$period['start'],$period['end']]);return $q->fetchAll(PDO::FETCH_ASSOC);
}
function cw_report_format(array $period,array $rows):array{
    $tz=new DateTimeZone('Europe/Berlin');
    $fmt=static fn(int $t,string $format='d.m.Y H:i')=>(new DateTimeImmutable('@'.$t))->setTimezone($tz)->format($format);
    $one=static fn(string $s)=>trim(preg_replace('/[\r\n\t]+/u',' ',$s)??'');
    $month=$fmt($period['start'],'m/Y');
    $body="NTC 93 | ClubDisplay\nNicht-anwesend-Protokoll – ".$month."\n\nZeitraum: ".$fmt($period['start'],'d.m.Y')." bis ".$fmt($period['end']-1,'d.m.Y')."\nAnzahl bestätigter Markierungen: ".count($rows)."\n\n";
    if(!$rows)$body.="Keine als nicht anwesend markierten Buchungen.\n";
    foreach($rows as $b){
        $court=($b['area']==='indoor'?'H':'Platz ').$b['court'];
        $body.=$fmt(strtotime($b['start']))." – ".$fmt(strtotime($b['end']),'H:i')." | ".$court."\n";
        $body.="Buchung: ".$one($b['label']!==''?$b['label']:'Ohne Namensangabe')."\n";
        $body.="Markiert: ".$fmt((int)$b['markedAt'])." | ".($b['role']==='admin'?'Admin':'Platzwart')."\n\n";
    }
    $body.="\nNur zur internen Prüfung durch den Sportwart. Die Markierungen sind keine automatische Feststellung eines Regelverstoßes. Bitte vertraulich behandeln und nicht unnötig weiterleiten.\n";
    return ['to'=>'sportwart@ntc93.de','subject'=>'NTC 93 - Nicht-anwesend-Protokoll '.$month,'body'=>$body,'headers'=>"MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\nFrom: NTC 93 ClubDisplay <gesucht@ntc93.de>"];
}
function cw_report_send(PDO $db,int $now,callable $send):array{
    $p=cw_report_period($now);
    if(!$p['eligible'])return ['ok'=>true,'status'=>'outside_window'];
    $db->exec('CREATE TABLE IF NOT EXISTS monthly_reports (month TEXT PRIMARY KEY, sentAt INTEGER NOT NULL, rowCount INTEGER NOT NULL)');
    $db->exec('BEGIN IMMEDIATE');
    try{
        $q=$db->prepare('SELECT 1 FROM monthly_reports WHERE month=?');$q->execute([$p['month']]);
        if($q->fetchColumn()){$db->exec('COMMIT');return ['ok'=>true,'status'=>'already_sent','month'=>$p['month']];}
        $rows=cw_report_rows($db,$p);$m=cw_report_format($p,$rows);
        if(!$send($m['to'],$m['subject'],$m['body'],$m['headers'])){$db->exec('ROLLBACK');return ['ok'=>false,'status'=>'mail_failed','month'=>$p['month']];}
        $db->prepare('INSERT INTO monthly_reports VALUES (?,?,?)')->execute([$p['month'],$now,count($rows)]);$db->exec('COMMIT');
        return ['ok'=>true,'status'=>'sent','month'=>$p['month']];
    }catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
if(PHP_SAPI==='cli')return;
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');
function cw_report_reply(int $status,array $data):never{http_response_code($status);echo json_encode($data);exit;}
if(($_SERVER['HTTP_HOST']??'')!=='clubdisplay.ntc93.de'||empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')cw_report_reply(404,['ok'=>false]);
if(($_SERVER['REQUEST_METHOD']??'')!=='POST')cw_report_reply(405,['ok'=>false]);
$private=__DIR__.'/devices-private';
try{
    $cfg=is_file($private.'/caretaker-report-config.php')?require $private.'/caretaker-report-config.php':[];
    $key=$cfg['key']??'';$given=$_SERVER['HTTP_X_CD_CARETAKER_REPORT']??'';
    if(!is_string($key)||strlen($key)!==64||!is_string($given)||!hash_equals($key,$given))cw_report_reply(403,['ok'=>false]);
    if(!is_file($private.'/.htaccess'))cw_report_reply(503,['ok'=>false]);
    // Import the existing caretaker storage schema without running its browser endpoint.
    define('CW_LIBRARY_ONLY',true);
    require_once __DIR__.'/caretaker.php';
    $db=cw_db($private.'/caretaker.sqlite');
    $r=cw_report_send($db,time(),static fn($to,$subject,$body,$headers)=>@mail($to,$subject,$body,$headers));
    $db->prepare('DELETE FROM attendance WHERE markedAt<?')->execute([time()-90*86400]);
    cw_report_reply($r['ok']?200:503,$r);
}catch(Throwable $e){cw_report_reply(503,['ok'=>false,'status'=>'unavailable']);}
