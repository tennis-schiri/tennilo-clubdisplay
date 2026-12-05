<?php
declare(strict_types=1);
// Public submission and restricted-field, read-only overview. Mutations remain PIN-protected.
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');
function dbk_reply(int $status,array $body):never{http_response_code($status);echo json_encode($body);exit;}
if(($_SERVER['HTTP_HOST']??'')!=='clubdisplay.ntc93.de'||empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')dbk_reply(404,['ok'=>false]);
if(($_SERVER['REQUEST_METHOD']??'')==='GET'&&($_GET['overview']??'')==='1'){
    try{
        $private=__DIR__.'/devices-private';
        if(!is_file($private.'/.htaccess')||!is_file($private.'/config.php'))dbk_reply(503,['ok'=>false]);
        define('CW_LIBRARY_ONLY',true);require_once __DIR__.'/caretaker.php';
        dbk_reply(200,['ok'=>true,'issues'=>cw_defect_public(cw_db($private.'/caretaker.sqlite'),null,true)]);
    }catch(Throwable $e){dbk_reply(503,['ok'=>false]);}
}
if(($_SERVER['REQUEST_METHOD']??'')!=='POST')dbk_reply(405,['ok'=>false]);
if(($_SERVER['HTTP_ORIGIN']??'')!=='https://clubdisplay.ntc93.de'||!str_starts_with(strtolower($_SERVER['CONTENT_TYPE']??''),'application/json'))dbk_reply(403,['ok'=>false]);
if((int)($_SERVER['CONTENT_LENGTH']??0)>32768)dbk_reply(413,['ok'=>false]);
$raw=(string)file_get_contents('php://input',false,null,0,32769);
if(strlen($raw)>32768)dbk_reply(413,['ok'=>false]);
$b=json_decode($raw,true);
if(!is_array($b))dbk_reply(400,['ok'=>false]);
$private=__DIR__.'/devices-private';
try{
    if(!is_file($private.'/.htaccess')||!is_file($private.'/config.php'))dbk_reply(503,['ok'=>false]);
    define('CW_LIBRARY_ONLY',true);require_once __DIR__.'/caretaker.php';
    // Short-lived rate-limit key; raw IP addresses are not part of maintenance records.
    $cfg=require $private.'/config.php';$salt=$cfg['hash']??'';
    if(!is_string($salt)||strlen($salt)<50)dbk_reply(503,['ok'=>false]);
    $source=hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'unknown',$salt);
    $result=cw_defect_add(cw_db($private.'/caretaker.sqlite'),$b,$source,time());
    if($result==='rate')dbk_reply(429,['ok'=>false]);
    if($result==='full')dbk_reply(503,['ok'=>false]);
    dbk_reply(200,['ok'=>true]);
}catch(InvalidArgumentException $e){dbk_reply(400,['ok'=>false]);}
catch(Throwable $e){dbk_reply(503,['ok'=>false]);}
