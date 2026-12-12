<?php
// TENNILO ClubDisplay | Copyright © 2026 TENNILO | Alle Rechte vorbehalten.
declare(strict_types=1);
const NULIGA_URL = 'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/clubMeetings?club=36381';
const NULIGA_TTL = 300;
// Same published, score-validated match details used by the NTC website.
const NTC_MATCHCENTER_URL = 'https://neu.ntc93.de/matches.json';
const NULIGA_RETRY = 300;

const NTC_TEAMS_URL = 'https://neu.ntc93.de/teams.json';
// Overnight imports have longer intervals; never mistake a cache read for a new import.
const NTC_IMPORT_MAX_AGE = 4*3600;
function importTimestamp($value): ?int {
    if(!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/D',$value))return null;
    $stamp=strtotime($value);
    return $stamp!==false&&$stamp<=time()+300?$stamp:null;
}
function berlinFixtureDate($day,$clock): ?string {
    if(!is_string($day)||!is_string($clock)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$clock))return null;
    $dt=DateTimeImmutable::createFromFormat('!Y-m-d H:i',$day.' '.$clock,new DateTimeZone('Europe/Berlin'));
    return $dt&&$dt->format('Y-m-d H:i')===$day.' '.$clock?$dt->format(DATE_ATOM):null;
}
function importScore($pair,bool $home,bool $allowZero=false): ?string {
    if(!is_array($pair)||count($pair)!==2||!isset($pair[0],$pair[1])||!is_int($pair[0])||!is_int($pair[1])||min($pair)<0||(!$allowZero&&!array_sum($pair)))return null;
    return implode(':',$home?$pair:array_reverse($pair));
}
function importFixtureStatus(array $m,bool $home): array {
    $state=$m['status']??'';
    if($state==='partial')$state='in_progress';
    $out=[];
    if(in_array($state,['interrupted','in_progress','postponed','cancelled'],true))$out['status']=$state;
    if($state==='cancelled')$out['cancelled']=true;
    if(in_array($state,['interrupted','in_progress'],true))$out['interim_score']=importScore($m['interim_score']??$m['score']??null,$home,true);
    foreach(['original_date','original_time','rescheduled_date'] as $key)if(is_string($m[$key]??null)&&$m[$key]!=='')$out[$key]=$m[$key];
    $next=berlinFixtureDate($m['rescheduled_date']??null,$m['rescheduled_time']??null);
    if($next!==null)$out['rescheduled_at']=$next;
    return $out;
}
function importLeague(string $league,string $team): string {
    // Group-only fixtures may have a full group name instead of the club schedule's age prefix.
    if(preg_match('/^(U\d{1,2}\s*[mw]?|[DH](?:\s*\d{2})?[mw]?|Mid|Mixed)(?=\s|$)/iu',$league))return $league;
    $prefix='';
    if(preg_match('/^(Herren|Damen)(?:\s+(\d{2}))?(?=\s|$)/u',$team,$m))$prefix=($m[1]==='Herren'?'H':'D').($m[2]??'');
    elseif(preg_match('/^(U\d{1,2})(?:\s+(männlich|weiblich))?(?=\s|$)/u',$team,$m))$prefix=$m[1].(['männlich'=>'m','weiblich'=>'w'][$m[2]??'']??'');
    elseif(preg_match('/^Mixed\b/iu',$team))$prefix='Mixed';
    return trim($prefix.' '.$league);
}
function matchcenterFixtures(array $feed): array {
    $stamp=importTimestamp($feed['updated']??null);
    if($stamp===null||!is_array($feed['matches']??null)||!$feed['matches'])throw new RuntimeException('Invalid NTC matchcenter snapshot');
    $matches=[];
    foreach($feed['matches'] as $m){
        if(!is_array($m)||!is_bool($m['home']??null)||!is_string($m['team']??null)||!is_string($m['league']??null)||!is_string($m['opponent']??null)||trim($m['opponent'])==='')continue;
        $date=berlinFixtureDate($m['date']??null,$m['time']??null);
        if($date===null)continue; // No invented start time or greeting.
        $isHome=$m['home'];
        $suffix=preg_match('/\s+(I{1,3}|IV|V|VI{0,3}|IX|X)$/D',trim($m['team']),$sm)?' '.$sm[1]:'';
        $own='Neuenhagener Tennisclub 93'.$suffix;
        $home=$isHome?$own:cleanText($m['opponent']);$away=$isHome?cleanText($m['opponent']):$own;
        $league=importLeague(cleanText($m['league']),$m['team']);
        $state=importFixtureStatus($m,$isHome);
        $score=isset($state['status'])?null:importScore($m['score']??null,$isHome);
        $report=is_string($m['report']??null)?meetingReportLink($m['report']):null;
        $venue=is_string($m['venue']??null)?cleanText(preg_replace('/\s*\[Routenplan(?:er)?\]\s*/iu','',$m['venue'])??''):'';
        $first=$score!==null?importTimestamp($m['result_first_seen']??null):null;
        $fixture=['date'=>$date,'league'=>$league,'home'=>$home,'away'=>$away,'isHome'=>$isHome,'score'=>$score,'venue'=>$venue!==''&&!in_array($venue,['-','–','—'],true)?$venue:null,'report'=>$report,'result_first_seen'=>$first!==null?gmdate(DATE_ATOM,$first):null]+$state;
        $key=$date.'|'.$league.'|'.$home.'|'.$away;
        $matches[$key]=$fixture;
    }
    if(!$matches)throw new RuntimeException('No dated NTC fixtures');
    $matches=array_values($matches);
    usort($matches,fn($a,$b)=>strcmp($a['date'],$b['date']));
    return ['matches'=>$matches,'range'=>null,'fetchedAt'=>$stamp,'source'=>NTC_MATCHCENTER_URL,'status'=>time()-$stamp>NTC_IMPORT_MAX_AGE?'stale':'ok'];
}
function importGroupFixtures(array $rows): array {
    $matches=[];
    foreach($rows as $m){
        if(!is_array($m)||!is_string($m['home']??null)||!is_string($m['away']??null)||trim($m['home'])===''||trim($m['away'])==='')continue;
        $state=importFixtureStatus($m,true);
        $report=is_string($m['report']??null)?meetingReportLink($m['report']):null;
        $day=$m['date']??null;$clock=$m['time']??null;
        $match=['date'=>is_string($day)&&$day!==''?$day:null,'time'=>is_string($clock)&&$clock!==''?$clock:null,'home'=>$m['home'],'away'=>$m['away'],'score'=>isset($state['status'])?null:importScore($m['score']??null,true),'report'=>$report]+$state;
        if(is_array($m['details']??null))$match['centralReport']=$m;
        $matches[$report['id']??implode('|',[$day,$clock,$m['home'],$m['away'],$m['round_label']??''])]=$match;
    }
    if($rows&&!$matches)throw new RuntimeException('Invalid central group schedule');
    return array_values($matches);
}

function cleanText(string $s): string {
    return trim(preg_replace('/\s+/u', ' ', str_replace("\u{00a0}", ' ', $s)) ?? '');
}
// Only accept public TVBB meeting-report links from the club's own schedule.
function meetingReportLink(string $href): ?array {
    $parts=parse_url($href);
    if ($parts===false || (isset($parts['user']) || isset($parts['pass']) || isset($parts['port'])) || (isset($parts['host']) && strtolower($parts['host'])!=='tvbb.liga.nu') || (isset($parts['scheme']) && !in_array(strtolower($parts['scheme']),['https','http'],true))) return null;
    if (basename($parts['path']??'')!=='meetingReport') return null;
    parse_str($parts['query']??'', $q);
    if (!is_string($q['meeting']??null) || !preg_match('/^\d{1,12}$/D',$q['meeting']) || (isset($q['championship'])&&!is_string($q['championship'])) || strlen($q['championship']??'')>150 || ($q['federation']??'TVBB')!=='TVBB') return null;
    return ['id'=>$q['meeting'],'url'=>'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/meetingReport?'.str_replace('%2F','/',http_build_query((isset($q['championship'])?['championship'=>$q['championship']]:[])+['federation'=>'TVBB','meeting'=>$q['meeting']]))];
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
                    foreach($xp->query('.//a',$cell) as $link){$name=cleanText(preg_replace('/\s*\(\d+(?:\s*,\s*LK\s*[\d.,]+)?\)\s*$/u','',cleanText($link->textContent))??'');if($name!=='')$players[]=$name;}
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
// Explicit public schedule status; the table date is the continuation date if it differs.
function fixtureScheduleStatus(string $label,string $date,?string $score): array {
    $out=[];
    if(preg_match('/\bunterbrochen\b/iu',$label))$out=['status'=>'interrupted','interim_score'=>$score];
    elseif(preg_match('/\b(?:abgesagt|annulliert)\b/iu',$label))$out=['status'=>'cancelled','cancelled'=>true];
    elseif(preg_match('/\b(?:verschoben|verlegt|ursprünglich am)\b/iu',$label))$out=['status'=>'postponed'];
    elseif(preg_match('/\b(?:Zwischenstand|Zwischenergebnis|läuft|in Bearbeitung)\b/iu',$label))$out=['status'=>'in_progress','interim_score'=>$score];
    if(!$out)return [];
    $zone=new DateTimeZone('Europe/Berlin');$current=new DateTimeImmutable($date,$zone);
    if(preg_match('/(?:unterbrochen|ursprünglich)\s+am\s+(\d{1,2})\.(\d{1,2})\.(?:(20\d{2})\b)?(?:\s+(\d{1,2}:\d{2}))?/iu',$label,$m)){
        $y=isset($m[3])&&$m[3]!==''?(int)$m[3]:(int)$current->format('Y');
        $day=(int)$m[1];$month=(int)$m[2];
        if(checkdate($month,$day,$y)){
            $old=sprintf('%04d-%02d-%02d',$y,$month,$day);
            if(empty($m[3])&&$old>$current->format('Y-m-d')&&checkdate($month,$day,$y-1))$old=sprintf('%04d-%02d-%02d',$y-1,$month,$day);
            $out['original_date']=$old;
            if(!empty($m[4]))$out['original_time']=str_pad($m[4],5,'0',STR_PAD_LEFT);
            if($old!==$current->format('Y-m-d')||(!empty($m[4])&&$out['original_time']!==$current->format('H:i')))$out['rescheduled_at']=$date;
        }
    }
    if(preg_match('/(?:verschoben|verlegt)\s+auf\s+(\d{1,2}\.\d{1,2}\.20\d{2})(?:\s+(\d{1,2}:\d{2}))?/iu',$label,$m)){
        $dt=DateTimeImmutable::createFromFormat('!d.m.Y',$m[1],$zone);
        if($dt&&$dt->format('j.n.Y')===implode('.',array_map('intval',explode('.',$m[1])))){
            $out['rescheduled_date']=$dt->format('Y-m-d');
            if(!empty($m[2])&&preg_match('/^(?:[01]?\d|2[0-3]):[0-5]\d$/D',$m[2])){
                [$hour,$minute]=array_map('intval',explode(':',$m[2]));
                $out['rescheduled_at']=$dt->setTime($hour,$minute)->format(DATE_ATOM);
            }
        }
    }
    return $out;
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
            $reportLabel=$ri!==null?($texts[$ri]??''):'';
            $status=fixtureScheduleStatus($reportLabel,$lastDate,$score);
            if(in_array($status['status']??'',['interrupted','in_progress','postponed','cancelled'],true)||$score==='0:0')$score=null; // 0:0 is valid only as an explicit interim result.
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
            if($ri!==null && isset($cells[$ri]))foreach($xp->query('.//a[@href]',$cells[$ri]) as $link){
                $report=meetingReportLink($link->getAttribute('href'));if($report!==null)break;
            }
            $key = $lastDate.'|'.$league.'|'.$home.'|'.$away;
            $matches[$key] = ['date'=>$lastDate,'league'=>$league,'home'=>$home,'away'=>$away,'isHome'=>$ownHome,'score'=>$score,'venue'=>$venue,'report'=>$report]+$status;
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
    $jsonFeed=in_array($url,[NTC_MATCHCENTER_URL,NTC_TEAMS_URL],true);
    $limit=$jsonFeed?20000000:4000000;
    curl_setopt_array($curl, [
        CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>$jsonFeed?9:15,CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_USERAGENT=>'TENNILO ClubDisplay/0.2 (public club schedule)',
        CURLOPT_HTTPHEADER=>[$jsonFeed?'Accept: application/json':'Accept: text/html'],CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
        CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use (&$body,$limit): int {
            if (strlen($body)+strlen($chunk)>$limit) return 0;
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
        if(canonicalGroupUrl($url)!==null&&canonicalGroupUrl($url)===canonicalGroupUrl($redirect)&&preg_match('~^/cgi-bin/WebObjects/nuLigaTENDE\.woa/(?:[0-9]+/)?wa/groupPage$~D',$parts['path']??''))return fetchSource($redirect,$redirects+1);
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
function getMeetings(bool $manual=false): array {
    // Cache outside web root, separate per deployed domain/directory.
    $dir=sys_get_temp_dir().'/tennilo-cd-'.hash('sha256',__DIR__);
    if(!is_dir($dir)&&!@mkdir($dir,0700)&&!is_dir($dir))throw new RuntimeException('Cache unavailable');
    $lock=@fopen($dir.'/lock','c');
    if(!$lock)throw new RuntimeException('Cache unavailable');
    try{
        if(!flock($lock,LOCK_EX))throw new RuntimeException('Cache unavailable');
        $file=$dir.'/meetings-v6.json';
        $cached=is_file($file)?json_decode((string)file_get_contents($file),true):null;
        $now=time();
        $retry=$dir.'/retry-v6';$lastTry=(int)@file_get_contents($retry);
        $interval=$manual&&is_array($cached['data']??null)&&($cached['checkedAt']??0)>=$lastTry?60:NULIGA_TTL;
        if(is_array($cached['data']??null)&&$now-($cached['checkedAt']??0)<$interval)return $cached['data'];
        if(!$lastTry||$now-$lastTry>=$interval){
            file_put_contents($retry,(string)$now,LOCK_EX);
            try{
                $data=matchcenterFixtures(getMatchcenterFeed($manual));
                if($now-$data['fetchedAt']>7*86400)throw new RuntimeException('NTC snapshot too old');
            }catch(Throwable $e){
                error_log('ClubDisplay central matchcenter unavailable: '.$e->getMessage());
                // Keep the direct public fixture parser as a recovery route only.
                try{
                    $prior=$cached['data']??null;
                    if(!is_array($prior)){
                        $old=$dir.'/meetings-v5.json';
                        $prior=is_file($old)?json_decode((string)file_get_contents($old),true):null;
                    }
                    $data=stampFixtureResults(parseMeetings(fetchSource()),is_array($prior)?$prior:null,$now);
                    $data+=['fetchedAt'=>$now,'status'=>'ok','source'=>NULIGA_URL];
                }catch(Throwable $fallback){error_log('ClubDisplay nuLiga fallback: '.$fallback->getMessage());$data=null;}
            }
            if(is_array($data)){
                if(file_put_contents($file.'.tmp',json_encode(['checkedAt'=>$now,'data'=>$data],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),LOCK_EX)===false||!rename($file.'.tmp',$file))throw new RuntimeException('Cache write failed');
                return $data;
            }
        }
        if(is_array($cached['data']??null)&&$now-($cached['data']['fetchedAt']??0)<=7*86400)return array_merge($cached['data'],['status'=>'stale']);
        return ['status'=>'unavailable','matches'=>[],'fetchedAt'=>null,'range'=>null];
    }finally{fclose($lock);}
}
// Match missing report links only against an unambiguous corresponding NTC matchcenter row.
function enrichFixtureProgress(array $data,array $feed): array {
    $compact=static fn($s)=>strtolower(preg_replace('/[^\p{L}\d]+/u','', (string)$s)??'');
    foreach($data['matches'] as &$f){
        if(!empty($f['score'])||!empty($f['cancelled']))continue;
        $date=new DateTimeImmutable($f['date']);$day=$date->format('Y-m-d');$time=$date->format('H:i');
        $opponent=$compact($f['isHome']?$f['away']:$f['home']);
        $id=$f['report']['id']??null;$hits=[];
        foreach($feed['matches']??[] as $m){
            if(!is_array($m)||($m['home']??null)!==$f['isHome'])continue;
            $link=is_string($m['report']??null)?meetingReportLink($m['report']):null;
            if($id){if(($link['id']??null)!==$id)continue;}
            elseif($opponent!==$compact($m['opponent']??'')||$compact($f['league'])!==$compact($m['league']??'')||($m['date']??'')!==$day||($m['time']??'')!==$time)continue;
            $hits[]=[$m,$link];
        }
        if(count($hits)!==1)continue;
        [$m,$link]=$hits[0];$state=$m['status']??'';
        if(!in_array($state,['interrupted','in_progress','postponed'],true))continue;
        // Never replace a newer explicit schedule status or score with an older snapshot.
        if(empty($f['status']))$f['status']=$state;
        if(!in_array($f['status'],['interrupted','in_progress'],true))continue;
        if(!$f['report']&&$link)$f['report']=$link;
        $pair=$m['interim_score']??null;
        if(($f['interim_score']??null)===null&&is_array($pair)&&count($pair)===2&&isset($pair[0],$pair[1])&&is_int($pair[0])&&is_int($pair[1])&&min($pair)>=0)$f['interim_score']=implode(':',$f['isHome']?$pair:array_reverse($pair));
        $rd=$m['rescheduled_date']??null;$rt=$m['rescheduled_time']??null;
        if(empty($f['rescheduled_at'])&&is_string($rd)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$rd)){
            $dt=DateTimeImmutable::createFromFormat('!Y-m-d',$rd,new DateTimeZone('Europe/Berlin'));
            if($dt&&$dt->format('Y-m-d')===$rd){
                $f['rescheduled_date']=$rd;
                if(is_string($rt)&&preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$rt)){
                    [$hr,$min]=array_map('intval',explode(':',$rt));
                    $f['rescheduled_at']=$dt->setTime($hr,$min)->format(DATE_ATOM);
                }
            }
        }
    }
    unset($f);return $data;
}
function matchcenterReport(array $feed,string $id,array $fixture): ?array {
    $partial=in_array($fixture['status']??'',['interrupted','in_progress'],true);
    $expected=explode(':',(string)($partial?($fixture['interim_score']??''):($fixture['score']??'')));
    if(count($expected)!==2 || !ctype_digit($expected[0]) || !ctype_digit($expected[1]))return null;
    $expected=array_map('intval',$expected);
    foreach($feed['matches']??[] as $m){
        if(!is_array($m)||!is_string($m['report']??null))continue;
        $link=meetingReportLink($m['report']);
        if(($link['id']??null)!==$id || !is_bool($m['home']??null) || $m['home']!==($fixture['isHome']??null))continue;
        $home=$m['home'];
        if(($partial?($m['interim_score']??null):($m['score']??null))!==($home?$expected:array_reverse($expected)))continue;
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
        if($valid&&$totals===$expected&&($out['singles']||$out['doubles']))return $out+['status'=>'ok','source'=>'NTC Matchcenter / nuLiga','fetchedAt'=>importTimestamp($feed['updated']??null),'partial'=>$partial];
    }
    return null;
}
function getMatchcenterFeed(bool $manual=false): array {
    $dir=sys_get_temp_dir().'/tennilo-cd-'.hash('sha256',__DIR__);
    if(!is_dir($dir)&&!@mkdir($dir,0700)&&!is_dir($dir))throw new RuntimeException('Cache unavailable');
    $file=$dir.'/ntc-matchcenter-v1.json';
    $cached=is_file($file)?json_decode((string)file_get_contents($file),true):null;
    if(is_array($cached)&&time()-($cached['fetchedAt']??0)<($manual?60:300))return $cached['feed'];
    $feed=json_decode(fetchSource(NTC_MATCHCENTER_URL),true,512,JSON_THROW_ON_ERROR);
    if(!is_array($feed)||!is_array($feed['matches']??null))throw new RuntimeException('Invalid NTC matchcenter feed');
    $temp=tempnam($dir,'ntc-feed-');
    if($temp!==false){try{if(file_put_contents($temp,json_encode(['fetchedAt'=>time(),'feed'=>$feed],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),LOCK_EX)!==false)rename($temp,$file);}finally{if(is_file($temp))unlink($temp);}}
    return $feed;
}

// Public NTC group standings and all pairings from the shared website snapshot.
function standingsCache(string $key,int $ttl,callable $load): array {
    $dir=sys_get_temp_dir().'/tennilo-cd-'.hash('sha256',__DIR__);
    if(!is_dir($dir)&&!@mkdir($dir,0700)&&!is_dir($dir))throw new RuntimeException('Cache unavailable');
    $file=$dir.'/standings-'.hash('sha256',$key).'.json';
    $lock=fopen($file.'.lock','c');if(!$lock)throw new RuntimeException('Lock unavailable');
    try{
        if(!flock($lock,LOCK_EX))throw new RuntimeException('Lock unavailable');
        $old=is_file($file)?json_decode((string)file_get_contents($file),true):null;
        $now=time();
        if(is_array($old)&&$now-($old['cachedAt']??0)<$ttl)return $old['value']+['status'=>'ok'];
        try{
            $value=$load();
            file_put_contents($file.'.tmp',json_encode(['cachedAt'=>$now,'value'=>$value],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),LOCK_EX);
            rename($file.'.tmp',$file);
            return $value+['status'=>'ok'];
        }catch(Throwable $e){
            if(is_array($old)&&$now-($old['cachedAt']??0)<7*86400)return array_merge($old['value'],['status'=>'stale']);
            throw $e;
        }
    }finally{fclose($lock);}
}
function canonicalGroupUrl(string $url): ?string {
    $p=parse_url($url);
    if(!$p||($p['scheme']??'')!=='https'||strtolower($p['host']??'')!=='tvbb.liga.nu'||isset($p['user'])||isset($p['pass'])||isset($p['port'])||basename($p['path']??'')!=='groupPage')return null;
    parse_str($p['query']??'',$q);
    if(!is_string($q['group']??null)||!preg_match('/^\d{1,12}$/D',$q['group'])||!is_string($q['championship']??null)||strlen($q['championship'])>150)return null;
    return 'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/groupPage?'.http_build_query(['championship'=>$q['championship'],'group'=>$q['group']]);
}
function standingsSnapshot(array $feed): array {
    $teams=[];
    foreach($feed['teams']??[] as $team){
        if(!is_array($team)||!is_string($team['name']??null)||!is_string($team['season']??null))continue;
        foreach(array_merge([$team],is_array($team['rounds']??null)?$team['rounds']:[]) as $group){
            if(!is_array($group))continue;
            $url=canonicalGroupUrl(is_string($group['group_url']??null)?$group['group_url']:'');
            if(!$url)continue;
            $id=substr(hash('sha256',$team['season'].'|'.($team['id']??$team['name']).'|'.$url),0,24);
            $table=[];
            foreach($group['table']??[] as $row){
                if(!is_array($row)||!is_string($row['name']??null)||!is_int($row['rank']??null))continue;
                $item=['rank'=>$row['rank'],'name'=>$row['name'],'own'=>($row['own']??false)===true];
                foreach(['played','wins','draws','losses','points','match_points','sets','games','promotion_status','relegation_status'] as $k)$item[$k]=is_scalar($row[$k]??null)?(string)$row[$k]:'';
                $table[]=$item;
            }
            $own=null;foreach($table as $row)if($row['own']){$own=$row;break;}
            // Stable public report IDs and schedule references connect each group
            // to the live club fixture list without guessing from a rank or team name.
            $homeFixtures=[];
            foreach($group['matches']??[] as $m){
                if(!is_array($m)||($m['home']??null)!==true||!is_string($m['date']??null)||!is_string($m['opponent']??null))continue;
                $link=is_string($m['report']??null)?meetingReportLink($m['report']):null;
                $homeFixtures[]=['date'=>$m['date'],'time'=>$m['time']??null,'opponent'=>$m['opponent'],'reportId'=>$link['id']??null];
            }
            $teams[$id]=['homeFixtures'=>$homeFixtures,'centralGroup'=>is_array($group['group_matches']??null)?$group['group_matches']:null,'id'=>$id,'name'=>$team['name'],'season'=>$team['season'],'group'=>(string)($group['group']??''),'url'=>$url,'rank'=>$own['rank']??null,'points'=>$own['points']??'','played'=>$own['played']??'','total'=>count($table),'table'=>$table,'placement'=>($group['placement']??false)===true,'dataStatus'=>(string)($group['status']??''),'updated'=>($group['data_updated']??'')?:($feed['updated']??null)];
        }
    }
    if(!$teams)throw new RuntimeException('No team standings');
    return ['teams'=>array_values($teams),'updated'=>$feed['updated']??null];
}
function getStandingsSnapshot(bool $manual=false): array {
    $snapshot=standingsCache('ntc-teams-v3',($manual?60:300),static function(){
        $data=json_decode(fetchSource(NTC_TEAMS_URL),true,512,JSON_THROW_ON_ERROR);
        if(!is_array($data))throw new RuntimeException('Invalid teams feed');
        return standingsSnapshot($data);
    });
    $stamp=importTimestamp($snapshot['updated']??null);
    if($stamp===null||time()-$stamp>NTC_IMPORT_MAX_AGE)$snapshot['status']='stale';
    return $snapshot;
}
function parseGroupFixtures(string $html): array {
    $dom=new DOMDocument();$old=libxml_use_internal_errors(true);
    try{if(!$dom->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING))throw new RuntimeException('Invalid group');}
    finally{libxml_clear_errors();libxml_use_internal_errors($old);}
    $xp=new DOMXPath($dom);$matches=[];$found=false;
    foreach($xp->query('//table') as $table){
        $header=false;$day=null;$time=null;
        foreach($xp->query('./tr|./thead/tr|./tbody/tr|./tfoot/tr',$table) as $tr){
            $cells=[];foreach($xp->query('./td|./th',$tr) as $cell)$cells[]=$cell;
            $v=array_map(fn($cell)=>cleanText($cell->textContent),$cells);
            if(in_array('Heimmannschaft',$v,true)&&in_array('Gastmannschaft',$v,true)){$header=true;$found=true;continue;}
            if(!$header||count($cells)<7)continue;
            $h=count($cells)-6;$a=$h+1;
            $lead=implode(' ',array_slice($v,0,$h));
            if(preg_match('/\b(\d{1,2})\.(\d{1,2})\.(20\d{2})\b/u',$lead,$m)){
                $day=checkdate((int)$m[2],(int)$m[1],(int)$m[3])?sprintf('%04d-%02d-%02d',$m[3],$m[2],$m[1]):null;$time=null;
            }
            if(preg_match('/\b((?:[01]?\d|2[0-3]):[0-5]\d)\b/',$lead,$m))$time=str_pad($m[1],5,'0',STR_PAD_LEFT);
            $name=static function($cell)use($xp){foreach($xp->query('.//a',$cell) as $link){$n=cleanText($link->textContent);if($n!==''&&!preg_match('/Routenplan|Karte/i',$n))return $n;}return cleanText($cell->textContent);};
            $home=$name($cells[$h]);$away=$name($cells[$a]);if(!$home||!$away)continue;
            $score=preg_match('/^\d+\s*:\s*\d+$/D',$v[$a+1]??'')?preg_replace('/\s+/','',$v[$a+1]):null;
            $status=$day?fixtureScheduleStatus($v[count($v)-1],$day.'T'.($time??'00:00').':00'.(new DateTimeImmutable($day,new DateTimeZone('Europe/Berlin')))->format('P'),$score):[];
            // Explicit interim labels also apply to undated placement games.
            if(!$day&&preg_match('/\b(?:Zwischenstand|Zwischenergebnis|unterbrochen)\b/iu',$v[count($v)-1]))$status=['status'=>'in_progress','interim_score'=>$score];
            if($score==='0:0'||in_array($status['status']??'',['interrupted','in_progress','postponed','cancelled'],true))$score=null;
            $report=null;foreach($xp->query('.//a[@href]',$tr) as $link){$report=meetingReportLink($link->getAttribute('href'));if($report)break;}
            $key=($report['id']??implode('|',[$day,$time,$home,$away]));
            $matches[$key]=['date'=>$day,'time'=>$time,'home'=>$home,'away'=>$away,'score'=>$score,'report'=>$report]+$status;
        }
    }
    if(!$found)throw new RuntimeException('Group schedule not found');
    return array_values($matches);
}
function getGroupFixtures(array $team): array {
    if(is_array($team['centralGroup']??null)){
        try{
            $stamp=importTimestamp($team['updated']??null);
            return ['matches'=>importGroupFixtures($team['centralGroup']),'status'=>($team['dataStatus']??'')==='cached'||($stamp===null||time()-$stamp>NTC_IMPORT_MAX_AGE)?'stale':'ok'];
        }catch(Throwable $e){error_log('ClubDisplay central group invalid: '.$e->getMessage());}
    }
    return standingsCache('group-v1|'.$team['url'],300,static fn()=>['matches'=>parseGroupFixtures(fetchSource($team['url']))]);
}
function groupReport(array $match): array {
    $score=$match['interim_score']??$match['score']??null;
    if(!$score||empty($match['report']['url']))throw new RuntimeException('No published result');
    if(is_array($match['centralReport']??null)){
        $row=$match['centralReport'];
        $row['home']=true; // teams.json group reports already use home/away order.
        if(in_array($match['status']??'',['interrupted','in_progress'],true)&&!isset($row['interim_score']))$row['interim_score']=$row['score']??null;
        $parsed=matchcenterReport(['matches'=>[$row],'updated'=>$match['centralUpdated']??null],$match['report']['id'],['isHome'=>true,'score'=>$match['score']??null,'status'=>$match['status']??null,'interim_score'=>$match['interim_score']??null]);
        if($parsed!==null)return $parsed;
    }
    $raw=parseMeetingReport(fetchSource($match['report']['url']));
    $totals=[0,0];
    foreach(array_merge($raw['singles'],$raw['doubles']) as $row){
        $points=$row['points'];if($points===''||$points==='0:0')continue;
        if(!preg_match('/^([01])\s*:\s*([01])$/D',$points,$m)||$m[1]===$m[2])throw new RuntimeException('Invalid report points');
        $totals[0]+=(int)$m[1];$totals[1]+=(int)$m[2];
    }
    if(!($raw['singles']||$raw['doubles'])||implode(':',$totals)!==$score)throw new RuntimeException('Report totals mismatch');
    return $raw;
}
function standingsRequest(): void {
    if(($_SERVER['HTTP_HOST']??'')!=='clubdisplay.ntc93.de'){http_response_code(404);echo json_encode(['status'=>'unavailable']);return;}
    try{
        $data=getStandingsSnapshot();
        if(!isset($_GET['group'])){
            $data['teams']=array_map(static function($t){unset($t['table'],$t['url'],$t['centralGroup']);return $t;},$data['teams']);
            echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);return;
        }
        $id=$_GET['group'];$team=null;
        if(is_string($id)&&preg_match('/^[a-f0-9]{24}$/D',$id))foreach($data['teams'] as $t)if($t['id']===$id){$team=$t;break;}
        if(!$team){http_response_code(404);echo json_encode(['status'=>'unavailable']);return;}
        try{$group=getGroupFixtures($team);}catch(Throwable $e){$group=['status'=>'unavailable','matches'=>[]];}
        if(isset($_GET['groupReport'])){
            $reportId=$_GET['groupReport'];$match=null;
            if(is_string($reportId)&&preg_match('/^\d{1,12}$/D',$reportId))foreach($group['matches'] as $m)if(($m['report']['id']??null)===$reportId){$match=$m;break;}
            if(!$match){http_response_code(404);echo json_encode(['status'=>'unavailable']);return;}
            $match['centralUpdated']=$team['updated']??null;
            $report=standingsCache('group-report-v2|'.$reportId.'|'.($match['interim_score']??$match['score']??'').'|'.($match['centralUpdated']??''),300,static fn()=>groupReport($match));
            echo json_encode($report,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);return;
        }
        unset($team['url'],$team['centralGroup']);
        $group['matches']=array_map(static function($m){unset($m['centralReport']);return $m;},$group['matches']);
        echo json_encode(['status'=>$data['status'],'team'=>$team,'scheduleStatus'=>$group['status'],'matches'=>$group['matches']],JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
    }catch(Throwable $e){error_log('ClubDisplay standings: '.$e->getMessage());http_response_code(503);echo json_encode(['status'=>'unavailable']);}
}

if (defined('CLUBDISPLAY_NULIGA_TEST')) return;
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if(isset($_GET['standings'])){standingsRequest();exit;}
try { $data = getMeetings(); }
catch (Throwable $e) { error_log('ClubDisplay nuLiga: '.$e->getMessage()); $data=['status'=>'unavailable','matches'=>[],'fetchedAt'=>null,'range'=>null]; }
if(isset($_GET['report'])){
    $id=$_GET['report'];$report=null;$fixture=null;
    if(is_string($id)&&preg_match('/^\d{1,12}$/D',$id))foreach($data['matches']??[] as $match){
        if(($match['report']['id']??null)===$id && (!empty($match['score'])||in_array($match['status']??'',['interrupted','in_progress'],true))){$report=$match['report'];$fixture=$match;break;}
    }
    if(!$report){http_response_code(404);echo json_encode(['status'=>'unavailable']);exit;}
    try{
        $partial=in_array($fixture['status']??'',['interrupted','in_progress'],true);
        $parsed=null;
        try{$parsed=matchcenterReport(getMatchcenterFeed(),$id,$fixture);}catch(Throwable $e){error_log('ClubDisplay central report unavailable');}
        if($parsed===null){
            // Direct fallback is score-validated and never overwrites the common fixture.
            $parsed=groupReport($fixture)+['status'=>'ok','partial'=>$partial,'source'=>'nuLiga','fetchedAt'=>time()];
        }
        echo json_encode($parsed,JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);
    }catch(Throwable $e){error_log('ClubDisplay report: '.$e->getMessage());http_response_code(503);echo json_encode(['status'=>'unavailable']);}
    exit;
}
echo json_encode($data+['source'=>NULIGA_URL],JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
