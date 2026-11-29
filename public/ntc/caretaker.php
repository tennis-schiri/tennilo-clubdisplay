<?php
declare(strict_types=1);
// NTC caretaker: independent server-enforced five-minute capability, private audit.
function cw_db(string $path):PDO{
    $db=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout=5000');
    $db->exec('CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, role TEXT NOT NULL, expires INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS attempts (at INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS attendance (id TEXT PRIMARY KEY, area TEXT NOT NULL, court INTEGER NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, label TEXT NOT NULL, category TEXT NOT NULL, absent INTEGER NOT NULL, markedAt INTEGER NOT NULL, role TEXT NOT NULL)');
    return $db;
}
function cw_auth(PDO $db,string $token,int $now):?array{
    if(!preg_match('/^[a-f0-9]{64}$/D',$token))return null;
    $q=$db->prepare('SELECT role,expires FROM sessions WHERE digest=? AND expires>?');$q->execute([hash('sha256',$token),$now]);return $q->fetch(PDO::FETCH_ASSOC)?:null;
}
function cw_issue(PDO $db,string $role,int $now):string{
    $token=bin2hex(random_bytes(32));$db->prepare('INSERT INTO sessions VALUES (?,?,?)')->execute([hash('sha256',$token),$role,$now+300]);return $token;
}
function cw_attempt(PDO $db,int $now):bool{
    $db->exec('BEGIN IMMEDIATE');
    try{$db->prepare('DELETE FROM attempts WHERE at<=?')->execute([$now-300]);$ok=(int)$db->query('SELECT COUNT(*) FROM attempts')->fetchColumn()<5;
        if($ok)$db->prepare('INSERT INTO attempts VALUES (?)')->execute([$now]);$db->exec('COMMIT');return $ok;
    }catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
function cw_rows(array $snapshot,int $now):array{
    if(($snapshot['status']??'')!=='ok'||!is_int($snapshot['fetchedAt']??null)||$snapshot['fetchedAt']<$now-180||!is_array($snapshot['caretakerBookings']??null))return [];
    $rows=[];
    foreach($snapshot['caretakerBookings'] as $b){
        if(!is_array($b)||!preg_match('/^[a-f0-9]{64}$/D',$b['id']??'')||!in_array($b['area']??'', ['outdoor','indoor'],true)||!is_int($b['court']??null)||$b['court']<1||$b['court']>($b['area']==='indoor'?2:7))continue;
        $a=strtotime($b['start']??'');$z=strtotime($b['end']??'');if(!$a||!$z||$z<=$now||$z<=$a)continue;
        $rows[$b['id']]=['id'=>$b['id'],'area'=>$b['area'],'court'=>$b['court'],'start'=>$b['start'],'end'=>$b['end'],'label'=>(string)($b['label']??''),'category'=>(string)($b['category']??'regular')];
    }
    uasort($rows,fn($a,$b)=>strcmp($a['start'],$b['start'])?:strcmp($a['area'],$b['area'])?:($a['court']<=>$b['court']));return $rows;
}
function cw_mark(PDO $db,array $rows,string $id,bool $absent,string $role,int $now):bool{
    $b=$rows[$id]??null;
    if(!$b||$b['category']==='blocked'||strtotime($b['start'])>$now||strtotime($b['end'])<=$now)return false;
    $q=$db->prepare('INSERT INTO attendance VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET absent=excluded.absent,markedAt=excluded.markedAt,role=excluded.role');
    $q->execute([$id,$b['area'],$b['court'],$b['start'],$b['end'],$b['label'],$b['category'],$absent?1:0,$now,$role]);return true;
}
function cw_history(PDO $db):array{return $db->query('SELECT id,area,court,start,end,label,category,absent,markedAt,role FROM attendance ORDER BY markedAt DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC);}
if(PHP_SAPI==='cli'||defined('CW_LIBRARY_ONLY'))return;
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');header('Referrer-Policy: no-referrer');
function cw_reply(int $code,array $body=[]):never{http_response_code($code);echo json_encode($body,JSON_INVALID_UTF8_SUBSTITUTE);exit;}
if(($_SERVER['HTTP_HOST']??'')!=='clubdisplay.ntc93.de'||empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')cw_reply(404);
if(($_SERVER['REQUEST_METHOD']??'')!=='POST')cw_reply(405);
if(($_SERVER['HTTP_ORIGIN']??'')!=='https://clubdisplay.ntc93.de'||!str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'application/json'))cw_reply(403);
if((int)($_SERVER['CONTENT_LENGTH']??0)>2048)cw_reply(413);
$body=json_decode((string)file_get_contents('php://input',false,null,0,2049),true);if(!is_array($body))cw_reply(400);
$action=$body['action']??'';$now=time();$private=__DIR__.'/devices-private';
try{
    if(!is_file($private.'/.htaccess')||!is_file($private.'/config.php')||!is_file(__DIR__.'/ebusy-private/config.php'))cw_reply(503);
    $cfg=require __DIR__.'/ebusy-private/config.php';$ip=$cfg['ip']??'';
    $local=filter_var($ip,FILTER_VALIDATE_IP)!==false&&inet_pton($ip)===inet_pton($_SERVER['REMOTE_ADDR']??'');
    define('CD_DEVICE_LIBRARY_ONLY',true);require_once __DIR__.'/devices.php';
    $deviceToken=$_COOKIE['__Host-CD_TEST']??'';
    if(!$local&&(!is_string($deviceToken)||!is_file($private.'/devices.sqlite')||!cdtest_lookup(cdtest_db($private.'/devices.sqlite'),$deviceToken,$now)))cw_reply(403,['error'=>'device']);
    $db=cw_db($private.'/caretaker.sqlite');
    $db->prepare('DELETE FROM sessions WHERE expires<=?')->execute([$now]);
    $db->prepare('DELETE FROM attendance WHERE markedAt<?')->execute([$now-90*86400]);
    if($action==='login'){
        $pin=$body['pin']??null;if(!is_string($pin)||!preg_match('/^\d{6,20}$/D',$pin))cw_reply(400);
        if(!cw_attempt($db,$now))cw_reply(429);
        $admin=require $private.'/config.php';$caretaker=is_file($private.'/caretaker-config.php')?require $private.'/caretaker-config.php':[];
        $role=null;
        if(is_string($admin['hash']??null)&&password_verify($pin,$admin['hash']))$role='admin';
        elseif(is_string($caretaker['hash']??null)&&password_verify($pin,$caretaker['hash']))$role='caretaker';
        if(!$role)cw_reply(403,['error'=>'pin']);
        $db->exec('DELETE FROM attempts');
        cw_reply(200,['token'=>cw_issue($db,$role,$now),'expires'=>$now+300,'role'=>$role]);
    }
    $token=$body['token']??'';$auth=is_string($token)?cw_auth($db,$token,$now):null;if(!$auth)cw_reply(401);
    if($action==='logout'){$db->prepare('DELETE FROM sessions WHERE digest=?')->execute([hash('sha256',$token)]);cw_reply(200,['ok'=>true]);}
    if(!in_array($action,['list','mark'],true))cw_reply(400);
    $cache=[];$f=@fopen(__DIR__.'/ebusy-private/cache-v5.lock','r');
    if($f){if(flock($f,LOCK_SH|LOCK_NB)){$cache=json_decode((string)stream_get_contents($f),true)?:[];flock($f,LOCK_UN);}fclose($f);}
    $now=time();if(!cw_auth($db,$token,$now))cw_reply(401);
    $snapshot=$cache['data']??[];
    $ready=($snapshot['status']??'')==='ok'&&($snapshot['fetchedAt']??0)>=$now-180&&is_array($snapshot['caretakerBookings']??null);
    $rows=cw_rows($snapshot,$now);
    if($action==='mark'){
        if(!$ready)cw_reply(503,['error'=>'data']);
        if(!is_string($body['id']??null)||!is_bool($body['absent']??null)||!cw_mark($db,$rows,$body['id'],$body['absent'],$auth['role'],$now))cw_reply(409,['error'=>'booking']);
    }
    $history=cw_history($db);$marks=array_column($history,'absent','id');
    $current=[];$next=[];foreach($rows as $b){$b['absent']=!empty($marks[$b['id']]);$key=$b['area'].':'.$b['court'];if(strtotime($b['start'])<=$now)$current[]=$b;elseif(!isset($next[$key]))$next[$key]=$b;}
    cw_reply(200,['ready'=>$ready,'current'=>$current,'next'=>array_values($next),'history'=>$history,'expires'=>(int)$auth['expires']]);
}catch(Throwable $e){cw_reply(503,['error'=>'unavailable']);}
