<?php
// TENNILO ClubDisplay | Copyright © 2026 TENNILO | Alle Rechte vorbehalten.
declare(strict_types=1);
const NULIGA_URL = 'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/clubMeetings?club=36381';
const NULIGA_TTL = 300;
// Same published, score-validated match details used by the NTC website.
const NTC_MATCHCENTER_URL = 'https://neu.ntc93.de/matches.json';
const NULIGA_RETRY = 300;
function cleanText(string $s): string {
    return trim(preg_replace('/\s+/u', ' ', str_replace("\u{00a0}", ' ', $s)) ?? '');
}
// Only accept public TVBB meeting-report links from the club's own schedule.
function meetingReportLink(string $href): ?array {
    $parts=parse_url($href);
    if ($parts===false || (isset($parts['user']) || isset($parts['pass']) || isset($parts['port'])) || (isset($parts['host']) && strtolower($parts['host'])!=='tvbb.liga.nu') || (isset($parts['scheme']) && !in_array(strtolower($parts['scheme']),['https','http'],true))) return null;
    if (basename($parts['path']??'')!=='meetingReport') return null;
    parse_str($parts['query']??'', $q);
    if (!is_string($q['meeting']??null) || !preg_match('/^\d{1,12}$/D',$q['meeting']) || !is_string($q['championship']??null) || strlen($q['championship'])>120 || ($q['federation']??'TVBB')!=='TVBB') return null;
    return ['id'=>$q['meeting'],'url'=>'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/meetingReport?'.str_replace('%2F','/',http_build_query(['championship'=>$q['championship'],'federation'=>'TVBB','meeting'=>$q['meeting']]))];
}
function parseMeetingReport(string $html): array {
    $dom=new DOMDocument();$old=libxml_use_internal_errors(true);
    try { if (!$dom->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING)) throw new RuntimeException('Invalid report'); }
    finally {libxml_clear_errors();libxml_use_internal_errors($old);}
    $xp=new DOMXPath($dom);$result=['singles'=>[],'doubles'=>[]];$reportTables=0;
    foreach($xp->query('//table') as $table){
        $kind=null;$setStart=null;$pointsStart=null;
        foreach($xp->query('./tr|./thead/tr|./tbody/tr|./tfoot/tr',$table) as $row){
            $cells=[];$positions=[];$col=0;
            foreach($xp->query('./th|./td',$row) as $cell){
                $cells[]=$cell;$positions[]=$col;$col+=min(20,max(1,(int)$cell->getAttribute('colspan')));
            }
            if(!$cells)continue;
            $values=array_map(fn($cell)=>cleanText($cell->textContent),$cells);
            foreach($values as $i=>$value)if(preg_match('/^1\s*\.\s*Satz$/iu',$value)){
                $setStart=$positions[$i];
                $heading=$xp->query('preceding::*[self::h2 or self::h3 or self::h4][1]',$table)->item(0);
                $label=cleanText($heading?->textContent??'');
                $kind=preg_match('/Doppel/i',$label)?'doubles':(preg_match('/Einzel/i',$label)?'singles':($reportTables===0?'singles':'doubles'));
                $reportTables++;
                foreach($values as $hi=>$hv)if(preg_match('/^Matchpunkte$/iu',$hv))$pointsStart=$positions[$hi];
                break;
            }
            if($setStart===null||$kind===null||!preg_match('/^[\d\s–—-]+$/uD',$values[0]))continue;
            $names=[];$scores=[];$pointValue='';
            foreach($cells as $i=>$cell){
                if($positions[$i]<$setStart){
                    $players=[];
                    foreach($xp->query('.//a',$cell) as $link){$name=cleanText($link->textContent);if($name!=='')$players[]=$name;}
                    if(!$players && preg_match('/[\p{L}]/u',$values[$i]) && !preg_match('/^(Einzel|Doppel|Gesamt)$/iu',$values[$i])){
                        $players=array_values(array_filter(array_map('cleanText',preg_split('/\R/u',str_replace(['<br>','<br/>','<br />'],"\n",strip_tags($dom->saveHTML($cell),'<br>')))?:[])));
                    }
                    if($players)$names[]=$players;
                }else{
                    $scores[$positions[$i]-$setStart]=$values[$i];
                    if($positions[$i]===$pointsStart)$pointValue=$values[$i];
                }
            }
            if(count($names)!==2)continue;
            $sets=[];for($i=0;$i<3;$i++)$sets[]=substr($scores[$i]??'',0,24);
            $result[$kind][]=['home'=>$names[0],'away'=>$names[1],'sets'=>$sets,'points'=>substr($pointValue!==''?$pointValue:($scores[3]??''),0,24)];
        }
    }
    return $result;
}
function parseMeetings(string $html): array {
    if (!class_exists('DOMDocument')) throw new RuntimeException('DOM extension unavailable');
    $dom = new DOMDocument();
    $old = libxml_use_internal_errors(true);
    try {
        if (!$dom->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) throw new RuntimeException('HTML parse failed');
    } finally { libxml_clear_errors(); libxml_use_internal_errors($old); }
    $xp = new DOMXPath($dom);
    $found = false; $matches = []; $range = null;
    $body = cleanText($dom->textContent ?? '');
    if (preg_match('/Begegnungen im Zeitraum vom\s*[»„"]?(\d{2}\.\d{2}\.\d{4})[«“"]?\s*bis zum\s*[»„"]?(\d{2}\.\d{2}\.\d{4})/u', $body, $m)) {
        $range = ['from'=>$m[1], 'to'=>$m[2]];
    }
    foreach ($xp->query('//table') as $table) {
        $columns = null; $lastDate = null;
        $spans = [];
        foreach ($xp->query('./tr|./thead/tr|./tbody/tr|./tfoot/tr', $table) as $row) {
            $cells = []; $pos = 0;
            foreach ($spans as $i => $s) { $cells[$i] = $s['cell']; if (--$spans[$i]['left'] <= 0) unset($spans[$i]); }
            foreach ($xp->query('./th|./td', $row) as $cell) {
                while (isset($cells[$pos])) $pos++;
                $colspan = min(20, max(1, (int)$cell->getAttribute('colspan')));
                $rowspan = min(300, max(1, (int)$cell->getAttribute('rowspan')));
                for ($j = 0; $j < $colspan; $j++) {
                    $cells[$pos] = $cell;
                    if ($rowspan > 1) $spans[$pos] = ['cell'=>$cell,'left'=>$rowspan-1];
                    $pos++;
                }
            }
            ksort($cells);
            if (!$cells) continue;
            $texts = array_map(fn($c) => cleanText($c->textContent), $cells);
            $homeCol = $awayCol = $leagueCol = $scoreCol = $venueCol = $reportCol = null;
            foreach ($texts as $i=>$s) {
                if ($s === 'Heimmannschaft') $homeCol = $i;
                if ($s === 'Gastmannschaft') $awayCol = $i;
                if ($s === 'Liga') $leagueCol = $i;
                if ($s === 'Matchpunkte') $scoreCol = $i;
                if ($s === 'Spielbericht') $reportCol = $i;
                if (preg_match('/^(Spielort|Platzanlage|Spielstätte|Halle|Tennishalle|Austragungsort)$/iu', $s)) $venueCol = $i;
            }
            if ($homeCol !== null && $awayCol !== null && $leagueCol !== null) {
                $columns = [$leagueCol,$homeCol,$awayCol,$scoreCol,$venueCol,$reportCol]; $found = true; continue;
            }
            if ($columns === null) continue;
            [$li,$hi,$ai,$si,$vi,$ri] = $columns;
            // Blank date cells and rowspans repeat the last time.
            $dateCells = implode(' ', array_slice($texts,0,$li));
            if (preg_match('/(\d{2}\.\d{2}\.\d{4})\s+(\d{1,2}:\d{2})/u', $dateCells, $m)) {
                $dt = DateTimeImmutable::createFromFormat('!d.m.Y H:i', $m[1].' '.$m[2], new DateTimeZone('Europe/Berlin'));
                $lastDate = $dt ? $dt->format(DATE_ATOM) : null;
            } elseif (preg_match('/\d{2}\.\d{2}\.\d{4}/', $dateCells)) {
                $lastDate = null;
            }
            if ($lastDate === null || !isset($cells[$hi],$cells[$ai],$texts[$li])) continue;
            $name = static function($cell) use ($xp): string {
                foreach ($xp->query('.//a', $cell) as $a) {
                    $s = cleanText($a->textContent);
                    if ($s !== '' && !preg_match('/Routenplan|Karte/i', $s)) return $s;
                }
                return cleanText(str_replace('[Routenplan]', '', $cell->textContent));
            };
            $home = $name($cells[$hi]); $away = $name($cells[$ai]);
            $ownHome = preg_match('/^Neuenhagener\s+(?:Tennisclub|TC)\s+93(?:\s|$)/iu', $home) === 1;
            $ownAway = preg_match('/^Neuenhagener\s+(?:Tennisclub|TC)\s+93(?:\s|$)/iu', $away) === 1;
            if (!$ownHome && !$ownAway) continue;
            $league = $texts[$li];
            if ($home === '' || $away === '' || $league === '') continue;
            $score = $si !== null ? ($texts[$si] ?? '') : '';
            $score = preg_match('/^\d+\s*:\s*\d+$/', $score) ? preg_replace('/\s+/', '', $score) : null;
            if($score==='0:0')$score=null; // nuLiga placeholder, not a played result.
            $venue = $vi !== null ? ($texts[$vi] ?? '') : '';
            // Some nuLiga layouts put a labeled venue inside the fixture cells.
            if ($venue === '') {
                foreach ($cells as $i=>$cell) {
                    if ($i > $ai) break;
                    $parts = preg_split('/\R/u', trim(preg_replace('/<br\s*\/?>/i', "\n", $dom->saveHTML($cell)) ?? '')) ?: [];
                    foreach ($parts as $part) {
                        $part = cleanText(html_entity_decode(strip_tags($part), ENT_QUOTES|ENT_HTML5, 'UTF-8'));
                        if (preg_match('/^(?:Spielort|Platzanlage|Spielstätte|Halle|Tennishalle|Austragungsort)\s*:\s*(.+)$/iu', $part, $vm)) { $venue = $vm[1]; break 2; }
                    }
                    foreach ($xp->query('.//*[@title]', $cell) as $node) {
                        if (preg_match('/^(?:Spielort|Platzanlage|Spielstätte|Halle|Tennishalle|Austragungsort)\s*:\s*(.+)$/iu', cleanText($node->getAttribute('title')), $vm)) { $venue = $vm[1]; break 2; }
                    }
                }
            }
            $venue = cleanText(preg_replace('/\s*\[Routenplan(?:er)?\]\s*/iu', '', $venue) ?? '');
            if ($venue === '' || in_array($venue,['-','–','—'],true)) $venue = null;
            $report=null;
            if($score!==null && $ri!==null && isset($cells[$ri]))foreach($xp->query('.//a[@href]',$cells[$ri]) as $link){
                $report=meetingReportLink($link->getAttribute('href'));if($report!==null)break;
            }
            $key = $lastDate.'|'.$league.'|'.$home.'|'.$away;
            $matches[$key] = ['date'=>$lastDate,'league'=>$league,'home'=>$home,'away'=>$away,'isHome'=>$ownHome,'score'=>$score,'venue'=>$venue,'report'=>$report];
        }
    }
    if (!$found) throw new RuntimeException('nuLiga match table not found');
    $matches = array_values($matches);
    usort($matches, fn($a,$b)=>strcmp($a['date'],$b['date']));
    return ['matches'=>$matches,'range'=>$range];
}
function fetchSource(string $url=NULIGA_URL, int $redirects=0): string {
    if (!function_exists('curl_init')) throw new RuntimeException('cURL extension unavailable');
    $curl = curl_init($url);
    $body = '';
    curl_setopt_array($curl, [
        CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_USERAGENT=>'TENNILO ClubDisplay/0.2 (public club schedule)',
        CURLOPT_HTTPHEADER=>['Accept: text/html'],CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
        CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use (&$body): int {
            if (strlen($body)+strlen($chunk)>4000000) return 0;
            $body.=$chunk; return strlen($chunk);
        }
    ]);
    $ok = curl_exec($curl); $status = curl_getinfo($curl,CURLINFO_RESPONSE_CODE);
    $redirect = curl_getinfo($curl,CURLINFO_REDIRECT_URL);
    curl_close($curl);
    // nuLiga canonicalizes report URLs and may redirect into a numbered WebObjects session.
    // Follow only HTTPS redirects to the same fixed TVBB report, never a user-supplied host.
    if($ok && $status>=300 && $status<400 && $redirects<3 && is_string($redirect) && $redirect!==''){
        $parts=parse_url($redirect);$original=meetingReportLink($url);$target=meetingReportLink($redirect);
        if($original && $target && $original['id']===$target['id'] && ($parts['scheme']??'')==='https' && strtolower($parts['host']??'')==='tvbb.liga.nu' && !isset($parts['user']) && !isset($parts['pass']) && !isset($parts['port']) && preg_match('~^/cgi-bin/WebObjects/nuLigaTENDE\\.woa/(?:[0-9]+/)?wa/meetingReport$~D',$parts['path']??''))return fetchSource($redirect,$redirects+1);
    }
    if (!$ok || $status !== 200 || $body === '') throw new RuntimeException('nuLiga request failed');
    return $body;
}
function resultIdentity(array $match): string {
    return implode('|',[$match['date']??'',$match['league']??'',$match['home']??'',$match['away']??'']);
}
function stampFixtureResults(array $data,?array $previous,int $now): array {
    $old=[];$byId=[];
    foreach($previous['matches']??[] as $m){
        $old[resultIdentity($m)]=$m;
        if(!empty($m['report']['id']))$byId[$m['report']['id']]=$m;
    }
    foreach($data['matches'] as &$match){
        if(empty($match['score'])){$match['result_first_seen']=null;continue;}
        $prior=$byId[$match['report']['id']??'']??$old[resultIdentity($match)]??null;
        $first=is_array($prior)&&is_string($prior['result_first_seen']??null)?strtotime($prior['result_first_seen']):false;
        $start=strtotime($match['date']??'');
        if($first===false||$first>$now){
            if($prior!==null&&empty($prior['score']))$first=$now;
            elseif($prior===null&&$start!==false&&$start>=($previous['fetchedAt']??PHP_INT_MAX))$first=$now;
            else $first=$start!==false?min($now,$start):null;
        }
        $match['result_first_seen']=$first!==null?gmdate(DATE_ATOM,$first):null;
    }
    unset($match);
    return $data;
}
function getMeetings(): array {
    // Cache outside web root, separate per deployed domain/directory.
    $dir = sys_get_temp_dir().'/tennilo-cd-'.hash('sha256', __DIR__);
    if (!is_dir($dir) && !@mkdir($dir,0700) && !is_dir($dir)) throw new RuntimeException('Cache unavailable');
    $lock = @fopen($dir.'/lock','c');
    if (!$lock) throw new RuntimeException('Cache unavailable');
    try {
        if (!flock($lock,LOCK_EX)) throw new RuntimeException('Cache unavailable');
        $cache = is_file($dir.'/meetings-v3.json') ? json_decode((string)file_get_contents($dir.'/meetings-v3.json'),true) : null;
        $now = time();
        if (is_array($cache) && $now-($cache['fetchedAt']??0)<NULIGA_TTL) return stampFixtureResults($cache,$cache,$now)+['status'=>'ok'];
        if (!is_file($dir.'/retry-v3') || $now-(int)file_get_contents($dir.'/retry-v3')>=NULIGA_RETRY) {
            file_put_contents($dir.'/retry-v3',(string)$now,LOCK_EX);
            try {
                $data = stampFixtureResults(parseMeetings(fetchSource()),is_array($cache)?$cache:null,$now);
                $data['fetchedAt'] = $now;
                if (file_put_contents($dir.'/meetings-v3.tmp',json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),LOCK_EX) === false || !rename($dir.'/meetings-v3.tmp',$dir.'/meetings-v3.json')) throw new RuntimeException('Cache write failed');
                return $data+['status'=>'ok'];
            } catch (Throwable $e) { error_log('ClubDisplay nuLiga: '.$e->getMessage()); }
        }
        if (is_array($cache) && $now-($cache['fetchedAt']??0)<=7*86400) return stampFixtureResults($cache,$cache,$now)+['status'=>'stale'];
        return ['status'=>'unavailable','matches'=>[],'fetchedAt'=>null,'range'=>null];
    } finally { fclose($lock); }
}
function matchcenterReport(array $feed,string $id,array $fixture): ?array {
    $expected=explode(':',(string)($fixture['score']??''));
    if(count($expected)!==2 || !ctype_digit($expected[0]) || !ctype_digit($expected[1]))return null;
    $expected=array_map('intval',$expected);
    foreach($feed['matches']??[] as $m){
        if(!is_array($m)||!is_string($m['report']??null))continue;
        $link=meetingReportLink($m['report']);
        if(($link['id']??null)!==$id || !is_bool($m['home']??null) || $m['home']!==($fixture['isHome']??null))continue;
        $home=$m['home'];
        if(($m['score']??null)!==($home?$expected:array_reverse($expected)))continue;
        $sections=$m['details']['sections']??null;if(!is_array($sections)||!$sections)continue;
        $out=['singles'=>[],'doubles'=>[]];$totals=[0,0];$valid=true;
        foreach($sections as $section){
            if(!is_array($section)){$valid=false;break;}
            $kind=['Einzel'=>'singles','Doppel'=>'doubles'][$section['kind']??'']??null;
            if(!$kind||!is_array($section['games']??null)){$valid=false;break;}
            foreach($section['games'] as $g){
                $points=$g['point']??null;
                if(!in_array($points,[[1,0],[0,1],[0,0]],true)||!is_string($g['ntc']??null)||!is_string($g['opponent']??null)||!is_array($g['sets']??null)||count($g['sets'])>3){$valid=false;break 2;}
                if(!$home)$points=array_reverse($points);
                $sets=[];
                foreach($g['sets'] as $set){
                    if(!is_string($set)||strlen($set)>80||!preg_match('/^[\d\s:()¹²³⁴⁵⁶⁷⁸⁹⁰+\-\[\]]+$/uD',$set)||substr_count($set,':')!==1){$valid=false;break 3;}
                    if(!$home){$parts=explode(':',$set,2);$set=trim($parts[1]).':'.trim($parts[0]);}
                    $sets[]=$set;
                }
                $names=static function(string $value):array {return array_values(array_filter(array_map('trim',explode(' / ',$value)),static fn($s)=>$s!==''));};
                $out[$kind][]=['home'=>$names($home?$g['ntc']:$g['opponent']),'away'=>$names($home?$g['opponent']:$g['ntc']),'sets'=>array_pad($sets,3,''),'points'=>implode(':',$points)];
                $totals[0]+=$points[0];$totals[1]+=$points[1];
            }
        }
        if($valid&&$totals===$expected&&($out['singles']||$out['doubles']))return $out+['status'=>'ok','source'=>'NTC Matchcenter / nuLiga','fetchedAt'=>time()];
    }
    return null;
}
function getMatchcenterFeed(): array {
    $dir=sys_get_temp_dir().'/tennilo-cd-'.hash('sha256',__DIR__);
    $file=$dir.'/ntc-matchcenter-v1.json';
    $cached=is_file($file)?json_decode((string)file_get_contents($file),true):null;
    if(is_array($cached)&&time()-($cached['fetchedAt']??0)<300)return $cached['feed'];
    $feed=json_decode(fetchSource(NTC_MATCHCENTER_URL),true,512,JSON_THROW_ON_ERROR);
    if(!is_array($feed)||!is_array($feed['matches']??null))throw new RuntimeException('Invalid NTC matchcenter feed');
    @file_put_contents($file,json_encode(['fetchedAt'=>time(),'feed'=>$feed],JSON_UNESCAPED_UNICODE),LOCK_EX);
    return $feed;
}
if (defined('CLUBDISPLAY_NULIGA_TEST')) return;
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
try { $data = getMeetings(); }
catch (Throwable $e) { error_log('ClubDisplay nuLiga: '.$e->getMessage()); $data=['status'=>'unavailable','matches'=>[],'fetchedAt'=>null,'range'=>null]; }
if(isset($_GET['report'])){
    $id=$_GET['report'];$report=null;$fixture=null;
    if(is_string($id)&&preg_match('/^\d{1,12}$/D',$id))foreach($data['matches']??[] as $match){
        if(($match['report']['id']??null)===$id && !empty($match['score'])){$report=$match['report'];$fixture=$match;break;}
    }
    if(!$report){http_response_code(404);echo json_encode(['status'=>'unavailable']);exit;}
    try{
        // Do not reparse nuLiga HTML: use the same validated snapshot as the homepage.
        $parsed=matchcenterReport(getMatchcenterFeed(),$id,$fixture);
        if($parsed===null)throw new RuntimeException('No matching validated NTC matchcenter report');
        echo json_encode($parsed,JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);
    }catch(Throwable $e){error_log('ClubDisplay report: '.$e->getMessage());http_response_code(503);echo json_encode(['status'=>'unavailable']);}
    exit;
}
echo json_encode($data+['source'=>NULIGA_URL],JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
