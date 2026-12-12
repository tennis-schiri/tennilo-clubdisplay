<?php
declare(strict_types=1);
// NTC caretaker: independent server-enforced five-minute capability, private audit.
function cw_db(string $path):PDO{
    $db=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout=5000');
    $db->exec('CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, role TEXT NOT NULL, expires INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS attempts (at INTEGER NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS attendance (id TEXT PRIMARY KEY, area TEXT NOT NULL, court INTEGER NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, label TEXT NOT NULL, category TEXT NOT NULL, absent INTEGER NOT NULL, markedAt INTEGER NOT NULL, role TEXT NOT NULL)');
    $db->exec('CREATE TABLE IF NOT EXISTS defects (id TEXT PRIMARY KEY, location TEXT NOT NULL, categories TEXT NOT NULL, description TEXT NOT NULL, reporter TEXT NOT NULL, strokes TEXT NOT NULL, created INTEGER NOT NULL, doneAt INTEGER, doneRole TEXT)');
    $db->exec('CREATE TABLE IF NOT EXISTS defect_attempts (at INTEGER NOT NULL, source TEXT NOT NULL)');
    // In-place migration preserves existing reports and their completion history.
    $columns=array_column($db->query('PRAGMA table_info(defects)')->fetchAll(PDO::FETCH_ASSOC),'name');
    if(!in_array('workStatus',$columns,true)||!in_array('shareSketch',$columns,true)||!in_array('shareDescription',$columns,true)){
        $db->exec('BEGIN IMMEDIATE');
        try{
            $columns=array_column($db->query('PRAGMA table_info(defects)')->fetchAll(PDO::FETCH_ASSOC),'name');
            if(!in_array('workStatus',$columns,true))$db->exec("ALTER TABLE defects ADD COLUMN workStatus TEXT NOT NULL DEFAULT 'new'");
            if(!in_array('shareSketch',$columns,true))$db->exec('ALTER TABLE defects ADD COLUMN shareSketch INTEGER NOT NULL DEFAULT 0');
            if(!in_array('shareDescription',$columns,true))$db->exec('ALTER TABLE defects ADD COLUMN shareDescription INTEGER NOT NULL DEFAULT 0');
            $db->exec('COMMIT');
        }catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
    }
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
function cw_defect_validate(array $b):array{
    $id=$b['id']??null;$loc=$b['location']??null;$cats=$b['categories']??null;$description=$b['description']??null;$name=$b['name']??null;$strokes=$b['strokes']??null;
    $locations=['1','2','3','4','5','6','7','H1','H2','clubhouse','grounds','other'];
    $allowed=['line','surface','hose','net','fence','other'];
    if(!is_string($id)||!preg_match('/^[a-f0-9]{32}$/D',$id)||!is_string($loc)||!in_array($loc,$locations,true)||!is_array($cats)||count($cats)>count($allowed)||!is_string($description)||strlen($description)>2400||!is_string($name)||strlen($name)>240||!is_array($strokes)||count($strokes)>20)throw new InvalidArgumentException('input');
    $cats=array_values(array_unique(array_filter($cats,fn($c)=>is_string($c)&&in_array($c,$allowed,true))));
    if(count($cats)!==count($b['categories']))throw new InvalidArgumentException('category');
    $description=trim($description);$name=trim($name);
    if(preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/',$description.$name)||!preg_match('//u',$description.$name)||(!$cats&&$description===''))throw new InvalidArgumentException('description');
    if($strokes&&!preg_match('/^(?:[1-7]|H[12])$/D',$loc))throw new InvalidArgumentException('location');
    $total=0;$clean=[];
    foreach($strokes as $stroke){
        if(!is_array($stroke)||!array_is_list($stroke)||count($stroke)<1||count($stroke)>200)throw new InvalidArgumentException('stroke');
        $total+=count($stroke);if($total>1500)throw new InvalidArgumentException('points');
        $line=[];foreach($stroke as $pt){
            if(!is_array($pt)||!array_is_list($pt)||count($pt)!==2||!is_int($pt[0])||!is_int($pt[1])||$pt[0]<0||$pt[0]>1000||$pt[1]<0||$pt[1]>560)throw new InvalidArgumentException('point');
            $line[]=$pt;
        }$clean[]=$line;
    }
    return ['id'=>$id,'location'=>$loc,'categories'=>$cats,'description'=>$description,'name'=>$name,'strokes'=>$clean,'shareSketch'=>($b['shareSketch']??false)===true&&count($clean)>0,'shareDescription'=>($b['shareDescription']??false)===true];
}
function cw_defect_add(PDO $db,array $b,string $source,int $now):string{
    $b=cw_defect_validate($b);
    $db->exec('BEGIN IMMEDIATE');
    try{
        $q=$db->prepare('SELECT 1 FROM defects WHERE id=?');$q->execute([$b['id']]);
        if($q->fetchColumn()){$db->exec('COMMIT');return 'saved';}
        $db->prepare('DELETE FROM defect_attempts WHERE at<?')->execute([$now-86400]);
        $q=$db->prepare('SELECT COUNT(*) FROM defect_attempts WHERE source=? AND at>=?');$q->execute([$source,$now-3600]);
        if((int)$q->fetchColumn()>=20||(int)$db->query('SELECT COUNT(*) FROM defect_attempts')->fetchColumn()>=150){$db->exec('COMMIT');return 'rate';}
        if((int)$db->query('SELECT COUNT(*) FROM defects WHERE doneAt IS NULL')->fetchColumn()>=500){$db->exec('COMMIT');return 'full';}
        $db->prepare('INSERT INTO defects (id,location,categories,description,reporter,strokes,created,shareSketch,shareDescription) VALUES (?,?,?,?,?,?,?,?,?)')->execute([$b['id'],$b['location'],json_encode($b['categories']),$b['description'],$b['name'],json_encode($b['strokes']),$now,$b['shareSketch']?1:0,$b['shareDescription']?1:0]);
        $db->prepare('INSERT INTO defect_attempts VALUES (?,?)')->execute([$now,$source]);
        $db->exec('COMMIT');return 'saved';
    }catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
function cw_defects(PDO $db,bool $done=false):array{
    $q=$db->query($done?'SELECT * FROM defects WHERE doneAt IS NOT NULL ORDER BY doneAt DESC LIMIT 100':'SELECT * FROM defects WHERE doneAt IS NULL ORDER BY created,id');
    $rows=$q->fetchAll(PDO::FETCH_ASSOC);
    foreach($rows as &$b){$b['categories']=json_decode($b['categories'],true)?:[];$b['strokes']=json_decode($b['strokes'],true)?:[];}
    unset($b);return $rows;
}
// Anonymous damage zones, not a reconstruction of the original freehand drawing.
function cw_damage_zones(string $location, $strokes):array{
    if(!preg_match('/^(?:[1-7]|H[12])$/D',$location)||!is_array($strokes))return [];
    $zones=[];
    foreach(array_slice($strokes,0,20) as $stroke){
        if(!is_array($stroke))continue;
        foreach(array_slice($stroke,0,200) as $p){
            if(!is_array($p)||!array_is_list($p)||count($p)!==2||!is_int($p[0])||!is_int($p[1])||$p[0]<0||$p[0]>1000||$p[1]<0||$p[1]>560)continue;
            $x=min(7,(int)floor($p[0]*8/1000));$y=min(3,(int)floor($p[1]*4/560));
            $zones[$y*8+$x]=true;
        }
    }
    $out=array_keys($zones);sort($out,SORT_NUMERIC);return $out;
}
// Public projection: sketches explicitly released at submission only; existing private sketches stay private.
function cw_defect_public(PDO $db,?int $now=null,bool $includeId=false):array{
    $now=$now??time();
    $q=$db->prepare('SELECT location,categories,created,workStatus,strokes,shareSketch,doneAt,id FROM defects WHERE doneAt IS NULL OR doneAt>? ORDER BY CASE WHEN doneAt IS NULL THEN 0 ELSE 1 END, CASE WHEN doneAt IS NULL THEN created ELSE -doneAt END,id');
    $q->execute([$now-14*86400]);
    $rows=$q->fetchAll(PDO::FETCH_ASSOC);
    $allowed=['line','surface','hose','net','fence','other'];
    foreach($rows as &$b){
        $b['categories']=array_values(array_intersect(json_decode($b['categories'],true)?:[],$allowed));
        $b['doneAt']=$b['doneAt']===null?null:(int)$b['doneAt'];
        $b['workStatus']=$b['doneAt']!==null?'done':(in_array($b['workStatus'],['new','seen','working'],true)?$b['workStatus']:'new');
        $b['created']=(int)$b['created'];
        $drawing=json_decode($b['strokes'],true);
        $b['damageZones']=cw_damage_zones($b['location'],$drawing);
        if((int)$b['shareSketch']===1&&is_array($drawing))$b['sharedSketch']=$drawing;
        unset($b['strokes'],$b['shareSketch']);if(!$includeId)unset($b['id']);
    }
    unset($b);return $rows;
}
function cw_defect_status(PDO $db,string $id,string $status):bool{
    if(!preg_match('/^[a-f0-9]{32}$/D',$id)||!in_array($status,['seen','working'],true))return false;
    $q=$db->prepare('UPDATE defects SET workStatus=? WHERE id=? AND doneAt IS NULL');$q->execute([$status,$id]);
    return $q->rowCount()===1;
}
function cw_defect_done(PDO $db,string $id,string $role,int $now):bool{
    if(!preg_match('/^[a-f0-9]{32}$/D',$id))return false;
    $q=$db->prepare('UPDATE defects SET doneAt=?,doneRole=? WHERE id=? AND doneAt IS NULL');$q->execute([$now,$role,$id]);
    return $q->rowCount()===1;
}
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
    // Never delete unresolved issues; completed maintenance records are retained for 90 days.
    $db->prepare('DELETE FROM defects WHERE doneAt IS NOT NULL AND doneAt<?')->execute([$now-90*86400]);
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
    if($action==='defect-status'){
        if(!is_string($body['id']??null)||!is_string($body['status']??null)||!cw_defect_status($db,$body['id'],$body['status']))cw_reply(409,['error'=>'defect']);
        cw_reply(200,['ok'=>true,'issues'=>cw_defects($db),'completedIssues'=>cw_defects($db,true)]);
    }
    if($action==='defect-done'){
        if(!is_string($body['id']??null)||!cw_defect_done($db,$body['id'],$auth['role'],$now))cw_reply(409,['error'=>'defect']);
        cw_reply(200,['ok'=>true,'issues'=>cw_defects($db),'completedIssues'=>cw_defects($db,true)]);
    }
    if($action==='refresh-nuliga'||$action==='refresh-website'){
        // These actions are only reachable after device and PIN-session authorization.
        if($action==='refresh-nuliga'){
            define('CLUBDISPLAY_NULIGA_TEST',true);require_once __DIR__.'/nuliga.php';
            $league=getMeetings(true);
            try{$standings=getStandingsSnapshot(true);}catch(Throwable $e){$standings=['status'=>'unavailable','teams'=>[]];}
            $standings['teams']=array_map(static function($t){unset($t['table'],$t['url'],$t['centralGroup']);return $t;},$standings['teams']??[]);
            $result=['league'=>$league,'standings'=>$standings];
        }else{
            define('CLUBDISPLAY_NEWS_TEST',true);require_once __DIR__.'/news.php';
            define('CLUBDISPLAY_EVENTS_TEST',true);require_once __DIR__.'/events.php';
            $news=newsCache(true);
            try{$events=getEvents(true);}catch(Throwable $e){$events=['status'=>'unavailable','events'=>[],'fetchedAt'=>null];}
            $result=['news'=>$news,'events'=>$events];
        }
        if(!cw_auth($db,$token,time()))cw_reply(401);
        cw_reply(200,$result);
    }
    if(!in_array($action,['list','mark','refresh-ebusy'],true))cw_reply(400);
    if($action==='refresh-ebusy'){
        define('EB_OCCUPANCY_LIBRARY_ONLY',true);require_once __DIR__.'/ebusy-occupancy.php';
        $cache=eb_cached_snapshot($cfg,true);
    }else{
        $cache=[];$f=@fopen(__DIR__.'/ebusy-private/cache-v6.lock','r');
        if($f){if(flock($f,LOCK_SH|LOCK_NB)){$cache=json_decode((string)stream_get_contents($f),true)?:[];flock($f,LOCK_UN);}fclose($f);}
    }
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
    cw_reply(200,['ready'=>$ready,'fetchedAt'=>$ready?(int)$snapshot['fetchedAt']:null,'current'=>$current,'next'=>array_values($next),'history'=>$history,'issues'=>cw_defects($db),'completedIssues'=>cw_defects($db,true),'expires'=>(int)$auth['expires']]);
}catch(Throwable $e){cw_reply(503,['error'=>'unavailable']);}
