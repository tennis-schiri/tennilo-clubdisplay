<?php
declare(strict_types=1);
// TENNILO ClubDisplay: report media and moderated lost/found, NTC only.
function cs_schema(PDO $db):void{
    $db->exec("CREATE TABLE IF NOT EXISTS cs_tokens (digest TEXT PRIMARY KEY, report TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cs_rate (at INTEGER NOT NULL, source TEXT NOT NULL, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cs_items (id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, location TEXT NOT NULL, handover TEXT NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', closed INTEGER);
    CREATE TABLE IF NOT EXISTS cs_photos (id TEXT PRIMARY KEY, kind TEXT NOT NULL, owner TEXT NOT NULL, jpeg BLOB NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending')");
    $db->exec('CREATE INDEX IF NOT EXISTS cs_photo_owner ON cs_photos(kind,owner); CREATE INDEX IF NOT EXISTS cs_rate_at ON cs_rate(at);');
}
function cs_cleanup(PDO $db,int $now):void{
    $db->prepare('DELETE FROM cs_tokens WHERE expires<=?')->execute([$now]);
    $db->prepare('DELETE FROM cs_rate WHERE at<?')->execute([$now-86400]);
    $db->prepare("UPDATE cs_items SET status='archived',closed=? WHERE status IN ('pending','approved') AND created<?")->execute([$now,$now-90*86400]);
    $db->prepare('DELETE FROM cs_items WHERE closed IS NOT NULL AND closed<?')->execute([$now-30*86400]);
    $db->prepare("DELETE FROM cs_photos WHERE (kind='defect' AND NOT EXISTS(SELECT 1 FROM defects d WHERE d.id=cs_photos.owner AND (d.doneAt IS NULL OR d.doneAt>=?)) AND NOT EXISTS(SELECT 1 FROM cs_tokens t WHERE t.report=cs_photos.owner)) OR (kind='lost' AND NOT EXISTS(SELECT 1 FROM cs_items i WHERE i.id=cs_photos.owner))")->execute([$now-90*86400]);
}
function cs_mobile_origin(array $server):bool{
    $origin=$server['HTTP_ORIGIN']??'';
    return $origin==='https://clubdisplay.ntc93.de'||($origin==='null'&&($server['HTTP_SEC_FETCH_SITE']??'')==='same-origin');
}
function cs_id($id):string{if(!is_string($id)||!preg_match('/^[a-f0-9]{32}$/D',$id))throw new InvalidArgumentException('id');return $id;}
function cs_text($v,int $max,bool $required=true):string{
    if(!is_string($v)||strlen($v)>$max*4||!preg_match('//u',$v)||preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/',$v))throw new InvalidArgumentException('text');
    $v=trim($v);if(($required&&$v==='')||preg_match_all('/./us',$v)>$max)throw new InvalidArgumentException('text');return $v;
}
function cs_rate(PDO $db,string $source,string $kind,int $now,int $limit,int $global):bool{
    $q=$db->prepare('SELECT COUNT(*) FROM cs_rate WHERE kind=? AND source=? AND at>=?');$q->execute([$kind,$source,$now-3600]);
    if((int)$q->fetchColumn()>=$limit)return false;
    $q=$db->prepare('SELECT COUNT(*) FROM cs_rate WHERE kind=? AND at>=?');$q->execute([$kind,$now-86400]);
    if((int)$q->fetchColumn()>=$global)return false;
    $db->prepare('INSERT INTO cs_rate VALUES (?,?,?)')->execute([$now,$source,$kind]);return true;
}
function cs_transaction(PDO $db,callable $fn){
    $db->exec('BEGIN IMMEDIATE');try{$v=$fn();$db->exec('COMMIT');return $v;}catch(Throwable $e){$db->exec('ROLLBACK');throw $e;}
}
function cs_report(PDO $db,string $id,int $now,bool $active=false):?array{
    $q=$db->prepare('SELECT * FROM defects WHERE id=? AND (doneAt IS NULL OR doneAt>?)');$q->execute([$id,$now-14*86400]);$r=$q->fetch(PDO::FETCH_ASSOC);
    return !$r||($active&&$r['doneAt']!==null)?null:$r;
}
function cs_photo_rows(PDO $db,string $kind,string $owner,bool $admin=false):array{
    $q=$db->prepare("SELECT id,status,created FROM cs_photos WHERE kind=? AND owner=?".($admin?"":" AND status='approved'")." ORDER BY created,id");$q->execute([$kind,$owner]);return $q->fetchAll(PDO::FETCH_ASSOC);
}
function cs_detail(PDO $db,string $id,int $now):?array{
    $r=cs_report($db,$id,$now);if(!$r)return null;
    $drawing=json_decode($r['strokes'],true)?:[];
    $out=['id'=>$id,'location'=>$r['location'],'categories'=>json_decode($r['categories'],true)?:[],'created'=>(int)$r['created'],'doneAt'=>$r['doneAt']===null?null:(int)$r['doneAt'],'workStatus'=>$r['doneAt']!==null?'done':$r['workStatus'],'damageZones'=>cw_damage_zones($r['location'],$drawing),'description'=>(int)($r['shareDescription']??0)===1?$r['description']:'','photos'=>cs_photo_rows($db,'defect',$id)];
    if((int)$r['shareSketch']===1)$out['sharedSketch']=$drawing;
    $out['photoCount']=count(cs_photo_rows($db,'defect',$id,true));return $out;
}
function cs_report_exists(PDO $db,string $id):bool{
    $q=$db->prepare('SELECT 1 FROM defects WHERE id=?');$q->execute([$id]);return (bool)$q->fetchColumn();
}
function cs_token(PDO $db,string $id,string $source,int $now):string{
    return cs_transaction($db,function()use($db,$id,$source,$now){
        // Only a new draft can receive an upload token, never an existing report.
        if(cs_report_exists($db,$id))throw new DomainException('closed');
        $q=$db->prepare('SELECT 1 FROM cs_tokens WHERE report=? AND expires>?');$q->execute([$id,$now]);
        if($q->fetchColumn())throw new DomainException('closed');
        if(!cs_rate($db,$source,'token',$now,30,300))throw new DomainException('rate');
        $token=bin2hex(random_bytes(24));$db->prepare('INSERT INTO cs_tokens VALUES (?,?,?)')->execute([hash('sha256',$token),$id,$now+900]);return $token;
    });
}
function cs_token_report(PDO $db,string $token,int $now):?string{
    if(!preg_match('/^[a-f0-9]{48}$/D',$token))return null;
    $q=$db->prepare('SELECT report FROM cs_tokens WHERE digest=? AND expires>?');$q->execute([hash('sha256',$token),$now]);$id=$q->fetchColumn();
    return is_string($id)&&!cs_report_exists($db,$id)?$id:null;
}
function cs_cancel_draft(PDO $db,string $token,int $now):void{
    cs_transaction($db,function()use($db,$token,$now){
        $id=cs_token_report($db,$token,$now);if(!$id)return;
        $db->prepare("DELETE FROM cs_photos WHERE kind='defect' AND owner=?")->execute([$id]);
        $db->prepare('DELETE FROM cs_tokens WHERE report=?')->execute([$id]);
    });
}
function cs_encode_image(string $raw):string{
    if(strlen($raw)<16||strlen($raw)>6*1024*1024||!extension_loaded('gd'))throw new InvalidArgumentException('image');
    $info=@getimagesizefromstring($raw);
    if(!$info||!in_array($info[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG,IMAGETYPE_WEBP],true)||$info[0]<1||$info[1]<1||$info[0]>6000||$info[1]>6000||$info[0]*$info[1]>16000000)throw new InvalidArgumentException('image');
    $src=@imagecreatefromstring($raw);if(!$src)throw new InvalidArgumentException('image');
    $scale=min(1,1600/max($info[0],$info[1]));$w=max(1,(int)round($info[0]*$scale));$h=max(1,(int)round($info[1]*$scale));
    $dst=imagecreatetruecolor($w,$h);imagefill($dst,0,0,imagecolorallocate($dst,255,255,255));imagecopyresampled($dst,$src,0,0,0,0,$w,$h,$info[0],$info[1]);imagedestroy($src);
    $out='';foreach([82,68,50,35] as $quality){ob_start();imagejpeg($dst,null,$quality);$out=(string)ob_get_clean();if(strlen($out)<=450000)break;}imagedestroy($dst);
    if(strlen($out)<16||strlen($out)>450000)throw new InvalidArgumentException('image');return $out;
}
function cs_files(array $file,int $max):array{
    if(!isset($file['error']))return [];
    $errs=(array)$file['error'];$paths=(array)$file['tmp_name'];$sizes=(array)$file['size'];
    if(count($errs)>$max)throw new InvalidArgumentException('count');
    $out=[];foreach($errs as $i=>$err){
        if($err===UPLOAD_ERR_NO_FILE)continue;
        if($err!==UPLOAD_ERR_OK||!isset($paths[$i],$sizes[$i])||!is_uploaded_file($paths[$i])||$sizes[$i]>6*1024*1024)throw new InvalidArgumentException('image');
        $out[]=cs_encode_image((string)file_get_contents($paths[$i]));
    }return $out;
}
function cs_insert_photos(PDO $db,string $kind,string $owner,array $photos,int $now):void{
    if(!$photos)return;
    $tot=$db->query('SELECT COUNT(*),COALESCE(SUM(length(jpeg)),0) FROM cs_photos')->fetch(PDO::FETCH_NUM);
    if((int)$tot[0]+count($photos)>1500||(int)$tot[1]+array_sum(array_map('strlen',$photos))>250*1024*1024)throw new DomainException('storage');
    $q=$db->prepare('INSERT INTO cs_photos(id,kind,owner,jpeg,created) VALUES (?,?,?,?,?)');
    foreach($photos as $jpeg){$q->bindValue(1,bin2hex(random_bytes(16)));$q->bindValue(2,$kind);$q->bindValue(3,$owner);$q->bindValue(4,$jpeg,PDO::PARAM_LOB);$q->bindValue(5,$now,PDO::PARAM_INT);$q->execute();}
}
function cs_upload(PDO $db,string $token,array $photos,string $source,int $now):void{
    cs_transaction($db,function()use($db,$token,$photos,$source,$now){
        $id=cs_token_report($db,$token,$now);if(!$id||!$photos||count($photos)+count(cs_photo_rows($db,'defect',$id,true))>5)throw new DomainException('closed');
        if(!cs_rate($db,$source,'upload',$now,20,150))throw new DomainException('rate');
        cs_insert_photos($db,'defect',$id,$photos,$now);
    });
}
function cs_item_add(PDO $db,array $b,array $photos,string $source,int $now):string{
    $kind=$b['kind']??'';if(!in_array($kind,['found','missing'],true)||count($photos)>1)throw new InvalidArgumentException('kind');
    $title=cs_text($b['title']??'',80);$description=cs_text($b['description']??'',300,false);$location=cs_text($b['location']??'',80);$handover=cs_text($b['handover']??'',80,false);
    if($kind==='missing')$handover='';elseif(!in_array($handover,['Vereinsbüro','Clubhaus','Platzwart'],true))throw new InvalidArgumentException('handover');
    return cs_transaction($db,function()use($db,$kind,$title,$description,$location,$handover,$photos,$source,$now){
        if(!cs_rate($db,$source,'lost',$now,10,80))throw new DomainException('rate');
        if((int)$db->query("SELECT COUNT(*) FROM cs_items WHERE status IN ('pending','approved')")->fetchColumn()>=300)throw new DomainException('storage');
        $id=bin2hex(random_bytes(16));$db->prepare('INSERT INTO cs_items(id,kind,title,description,location,handover,created) VALUES (?,?,?,?,?,?,?)')->execute([$id,$kind,$title,$description,$location,$handover,$now]);
        cs_insert_photos($db,'lost',$id,$photos,$now);return $id;
    });
}
function cs_items(PDO $db,bool $admin=false):array{
    $rows=$db->query("SELECT * FROM cs_items ".($admin?"":"WHERE status='approved' ")."ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,created DESC,id LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
    foreach($rows as &$r)$r['photos']=cs_photo_rows($db,'lost',$r['id'],$admin);unset($r);return $rows;
}
function cs_photo(PDO $db,string $id,bool $admin,int $now):?array{
    $q=$db->prepare('SELECT * FROM cs_photos WHERE id=?');$q->execute([$id]);$p=$q->fetch(PDO::FETCH_ASSOC);if(!$p)return null;
    if($admin)return $p;
    if($p['status']!=='approved')return null;
    if($p['kind']==='defect')return cs_report($db,$p['owner'],$now)?$p:null;
    $q=$db->prepare("SELECT 1 FROM cs_items WHERE id=? AND status='approved' AND created>=?");$q->execute([$p['owner'],$now-90*86400]);return $q->fetchColumn()?$p:null;
}
function cs_photo_action(PDO $db,string $id,string $action):bool{
    if($action==='approve'){$q=$db->prepare("UPDATE cs_photos SET status='approved' WHERE id=?");}
    elseif($action==='delete'){$q=$db->prepare('DELETE FROM cs_photos WHERE id=?');}
    else return false;$q->execute([$id]);return $q->rowCount()===1;
}
function cs_item_action(PDO $db,string $id,string $action,int $now):bool{
    return cs_transaction($db,function()use($db,$id,$action,$now){
        if($action==='approve'){$q=$db->prepare("UPDATE cs_items SET status='approved' WHERE id=? AND status='pending'");$q->execute([$id]);}
        elseif($action==='archive'){$q=$db->prepare("UPDATE cs_items SET status='archived',closed=? WHERE id=? AND status IN ('pending','approved')");$q->execute([$now,$id]);}
        elseif($action==='delete'){$db->prepare("DELETE FROM cs_photos WHERE kind='lost' AND owner=?")->execute([$id]);$q=$db->prepare('DELETE FROM cs_items WHERE id=?');$q->execute([$id]);}
        else return false;return $q->rowCount()===1;
    });
}
if(defined('CS_LIBRARY_ONLY')||PHP_SAPI==='cli')return;
ini_set('display_errors','0');
$nonce=bin2hex(random_bytes(16));
header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');header('Referrer-Policy: no-referrer');header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-".$nonce."'; connect-src 'self'; img-src 'self' blob: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
function cs_reply(int $status,array $body):never{http_response_code($status);header('Content-Type: application/json; charset=utf-8');echo json_encode($body,JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function cs_h(string $s):string{return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function cs_page(string $title,string $body,int $status=200):never{
    http_response_code($status);header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.cs_h($title).'</title><style>body{font:16px system-ui,sans-serif;background:#073538;color:white;margin:0;padding:20px}main{max-width:560px;margin:auto}h1{font-size:1.55rem}label{display:block;margin:14px 0}input,select,textarea,button{box-sizing:border-box;font:inherit;width:100%;padding:12px;border-radius:8px;border:1px solid #649a9a}button{background:#f7dc14;color:#073538;font-weight:700}p{line-height:1.5}small{display:block}</style><main><p>NTC 93 · ClubDisplay</p><h1>'.cs_h($title).'</h1>'.$body.'</main><script nonce="'.cs_h($GLOBALS['nonce']).'">
(function(){
var form=document.querySelector("form"),input=form&&form.querySelector("input[type=file]");if(!input||!window.fetch||!window.FormData||!window.URL)return;
var status=document.createElement("p");status.setAttribute("role","status");form.appendChild(status);
function jpeg(file){return new Promise(function(resolve,reject){
var img=new Image(),url=URL.createObjectURL(file);
img.onerror=function(){URL.revokeObjectURL(url);reject(new Error("Dieses Bildformat konnte nicht gelesen werden. Bitte ein anderes Foto auswählen."));};
img.onload=function(){URL.revokeObjectURL(url);try{var scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));var ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(function(b){if(b)resolve(b);else reject(new Error("Foto konnte nicht verarbeitet werden."));},"image/jpeg",0.82);}catch(e){reject(e);}};img.src=url;
});}
form.addEventListener("submit",async function(e){if(!input.files.length)return;e.preventDefault();var button=form.querySelector("button");button.disabled=true;status.textContent="Fotos werden vorbereitet …";try{var files=Array.from(input.files),max=input.multiple?5:1;if(files.length>max)throw new Error("Bitte maximal "+max+" Foto(s) auswählen.");var data=new FormData(form);data.delete(input.name);for(var i=0;i<files.length;i++){var blob=await jpeg(files[i]);data.append(input.name,blob,"foto-"+(i+1)+".jpg");}status.textContent="Fotos werden hochgeladen …";var response=await fetch(location.href,{method:"POST",body:data,credentials:"same-origin"});var doc=new DOMParser().parseFromString(await response.text(),"text/html");var main=doc.querySelector("main");if(response.ok&&main){document.querySelector("main").replaceChildren(document.importNode(main,true));}else{status.textContent=main?main.textContent:"Upload fehlgeschlagen. Bitte erneut versuchen.";}}catch(err){status.textContent=err.message||"Upload fehlgeschlagen.";}finally{button.disabled=false;}});
})();
</script></html>';exit;
}
function cs_error_message(Throwable $e):string{
    return $e instanceof InvalidArgumentException?'Bitte gültige Angaben und JPEG-, PNG- oder WebP-Bilder (max. 6 MB je Bild, 16 Megapixel) verwenden.':($e instanceof DomainException&&$e->getMessage()==='rate'?'Zu viele Anfragen. Bitte später erneut versuchen.':'Der Link ist abgelaufen, die Meldung geschlossen, das Limit erreicht oder der Dienst derzeit nicht verfügbar.');
}
if(($_SERVER['HTTP_HOST']??'')!=='clubdisplay.ntc93.de'||empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')cs_reply(404,['ok'=>false]);
$method=$_SERVER['REQUEST_METHOD']??'';$now=time();$private=__DIR__.'/devices-private';$mobile=isset($_GET['upload'])||isset($_GET['found']);
try{
    if(!is_file($private.'/.htaccess')||!is_file($private.'/config.php'))throw new RuntimeException('config');
    define('CW_LIBRARY_ONLY',true);require_once __DIR__.'/caretaker.php';
    $db=cw_db($private.'/caretaker.sqlite');cs_schema($db);cs_cleanup($db,$now);
    $cfg=require $private.'/config.php';$salt=$cfg['hash']??'';if(!is_string($salt)||strlen($salt)<50)throw new RuntimeException('config');
    $source=hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'unknown',$salt);
    if($method==='GET'&&isset($_GET['photo'])){
        $p=cs_photo($db,cs_id($_GET['photo']),false,$now);if(!$p)cs_reply(404,['ok'=>false]);
        header('Content-Type: image/jpeg');header('Content-Disposition: inline; filename="photo.jpg"');echo $p['jpeg'];exit;
    }
    if($method==='GET'&&isset($_GET['detail'])){
        $r=cs_detail($db,cs_id($_GET['detail']),$now);cs_reply($r?200:404,['ok'=>(bool)$r,'report'=>$r]);
    }
    if($method==='GET'&&isset($_GET['health']))cs_reply(200,['ok'=>true,'imageProcessing'=>extension_loaded('gd')&&function_exists('imagecreatefromstring')]);
    if($method==='GET'&&isset($_GET['items']))cs_reply(200,['ok'=>true,'items'=>cs_items($db)]);
    if($mobile){
        // Same-origin referrers preserve native mobile form Origin; never send the token cross-site.
        header('Referrer-Policy: same-origin');
        if(!in_array($method,['GET','POST'],true))cs_reply(405,['ok'=>false]);
        if($method==='POST'&&!cs_mobile_origin($_SERVER))cs_page('Zugriff nicht erlaubt','<p>Bitte den QR-Code erneut scannen.</p>',403);
        if($method==='POST'&&((int)($_SERVER['CONTENT_LENGTH']??0)>32*1024*1024||!isset($_POST['consent'])||$_POST['consent']!=='yes'))throw new InvalidArgumentException('consent');
        if(isset($_GET['upload'])){
            $token=is_string($_GET['upload'])?$_GET['upload']:'';$id=cs_token_report($db,$token,$now);
            if(!$id)cs_page('Fotoupload','<p>Der Link ist abgelaufen oder die Meldung wurde geschlossen. Bitte die noch nicht gespeicherte Meldung am ClubDisplay prüfen.</p>',410);
            if($method==='POST'){cs_upload($db,$token,cs_files($_FILES['photos']??[],5),$source,$now);cs_page('Fotos gespeichert','<p>Danke! Die Fotos wurden dem Entwurf hinzugefügt. Kehre zum ClubDisplay zurück, prüfe den Fotozähler und speichere dort die neue Meldung. Erst danach können die Fotos im Platzwart-/Adminbereich freigegeben werden.</p>');}
            $left=5-count(cs_photo_rows($db,'defect',$id,true));if($left<=0)cs_page('Fotoupload','<p>Zu dieser Meldung wurden bereits fünf Bilder hinzugefügt.</p>');
            cs_page('Fotos zur Schadensmeldung','<p>Meldung #'.cs_h(substr($id,0,8)).' · Noch '.$left.' Bild(er) möglich. Keine Personen, Ausweise oder anderen personenbezogenen Details fotografieren.</p><form method="post" enctype="multipart/form-data"><label>Fotos auswählen oder aufnehmen<input type="file" name="photos[]" accept="image/*" multiple required></label><small>Fotos werden nach Möglichkeit automatisch verkleinert und als JPEG übertragen.</small><label><input style="width:auto" type="checkbox" name="consent" value="yes" required> Ich bin mit Speicherung und Anzeige nach Prüfung einverstanden und habe die erforderlichen Bildrechte.</label><button>Fotos hochladen</button></form>');
        }
        if($method==='POST'){cs_item_add($db,$_POST,cs_files($_FILES['photo']??[],1),$source,$now);cs_page('Meldung gespeichert','<p>Danke! Deine Meldung erscheint nach Prüfung im Fundbüro. Bitte keine persönlichen Kontaktdaten hinterlegen.</p>');}
        cs_page('Lost &amp; Found','<p>Fundstück oder vermissten Gegenstand melden. Wertgegenstände bitte persönlich im Vereinsbüro abgeben. Keine Ausweisnummern, Schlüsselmerkmale oder Kontaktdaten veröffentlichen.</p><form method="post" enctype="multipart/form-data"><label>Art<select name="kind"><option value="found">Gefunden</option><option value="missing">Vermisst</option></select></label><label>Gegenstand<input name="title" maxlength="80" required></label><label>Beschreibung (freiwillig)<textarea name="description" maxlength="300"></textarea></label><label>Fundort / zuletzt gesehen<input name="location" maxlength="80" required></label><label>Abgabeort (nur Fundstücke)<select name="handover"><option>Vereinsbüro</option><option>Clubhaus</option><option>Platzwart</option></select></label><label>Foto (freiwillig)<input type="file" name="photo" accept="image/*"></label><label><input style="width:auto" type="checkbox" name="consent" value="yes" required> Ich stimme der Veröffentlichung nach Prüfung zu und habe die erforderlichen Bildrechte.</label><button>Meldung einreichen</button></form>');
    }
    if($method!=='POST')cs_reply(405,['ok'=>false]);
    if(($_SERVER['HTTP_ORIGIN']??'')!=='https://clubdisplay.ntc93.de'||!str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'application/json'))cs_reply(403,['ok'=>false]);
    if((int)($_SERVER['CONTENT_LENGTH']??0)>8192)cs_reply(413,['ok'=>false]);
    $b=json_decode((string)file_get_contents('php://input',false,null,0,8193),true);if(!is_array($b))cs_reply(400,['ok'=>false]);
    $action=$b['action']??'';
    if($action==='token')cs_reply(200,['ok'=>true,'token'=>cs_token($db,cs_id($b['id']??null),$source,$now),'expires'=>$now+900]);
    if($action==='draft-count'){
        $token=is_string($b['token']??null)?$b['token']:'';$id=cs_token_report($db,$token,$now);
        if(!$id)cs_reply(410,['ok'=>false]);
        $photos=cs_photo_rows($db,'defect',$id,true);
        cs_reply(200,['ok'=>true,'count'=>count($photos),'photos'=>array_column($photos,'id')]);
    }
    if($action==='draft-preview'){
        $token=is_string($b['token']??null)?$b['token']:'';$id=cs_token_report($db,$token,$now);
        $p=$id?cs_photo($db,cs_id($b['id']??null),true,$now):null;
        if(!$p||$p['kind']!=='defect'||$p['owner']!==$id)cs_reply(404,['ok'=>false]);
        cs_reply(200,['ok'=>true,'image'=>'data:image/jpeg;base64,'.base64_encode($p['jpeg'])]);
    }
    if($action==='draft-cancel'){
        cs_cancel_draft($db,is_string($b['token']??null)?$b['token']:'',$now);cs_reply(200,['ok'=>true]);
    }
    if($action==='item-submit'){if(($b['consent']??false)!==true)cs_reply(400,['ok'=>false]);cs_item_add($db,$b,[],$source,$now);cs_reply(200,['ok'=>true]);}
    $token=$b['token']??'';if(!is_string($token)||!cw_auth($db,$token,$now))cs_reply(401,['ok'=>false]);
    // Apply the same network / registered-browser gate as the caretaker endpoint.
    $ecfg=is_file(__DIR__.'/ebusy-private/config.php')?require __DIR__.'/ebusy-private/config.php':[];
    $ip=$ecfg['ip']??'';$local=filter_var($ip,FILTER_VALIDATE_IP)!==false&&inet_pton($ip)===inet_pton($_SERVER['REMOTE_ADDR']??'');
    if(!$local){
        define('CD_DEVICE_LIBRARY_ONLY',true);require_once __DIR__.'/devices.php';$device=$_COOKIE['__Host-CD_TEST']??'';
        if(!is_string($device)||!is_file($private.'/devices.sqlite')||!cdtest_lookup(cdtest_db($private.'/devices.sqlite'),$device,$now))cs_reply(403,['ok'=>false]);
    }
    if($action==='admin-items')cs_reply(200,['ok'=>true,'items'=>cs_items($db,true)]);
    if($action==='admin-report-photos')cs_reply(200,['ok'=>true,'photos'=>cs_photo_rows($db,'defect',cs_id($b['id']??null),true)]);
    if($action==='admin-photo'){
        $p=cs_photo($db,cs_id($b['id']??null),true,$now);cs_reply($p?200:404,['ok'=>(bool)$p,'image'=>$p?'data:image/jpeg;base64,'.base64_encode($p['jpeg']):null]);
    }
    if($action==='photo-action')cs_reply(200,['ok'=>cs_photo_action($db,cs_id($b['id']??null),(string)($b['change']??''))]);
    if($action==='item-action')cs_reply(200,['ok'=>cs_item_action($db,cs_id($b['id']??null),(string)($b['change']??''),$now)]);
    cs_reply(400,['ok'=>false]);
}catch(Throwable $e){
    $status=$e instanceof InvalidArgumentException?400:($e instanceof DomainException?($e->getMessage()==='rate'?429:409):503);
    if($mobile)cs_page('Meldung nicht gespeichert','<p>'.cs_h(cs_error_message($e)).'</p><p>Bitte zur vorherigen Seite zurückkehren.</p>',$status);
    cs_reply($status,['ok'=>false]);
}
