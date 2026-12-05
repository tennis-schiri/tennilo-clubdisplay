<?php
// TENNILO ClubDisplay | Copyright © 2026 TENNILO | Alle Rechte vorbehalten.
define('CLUBDISPLAY_NULIGA_TEST',true);
require __DIR__.'/../public/nuliga.php';
function check($condition,$message){if(!$condition)throw new RuntimeException($message);}
$html='<html><meta charset="utf-8"><body>Begegnungen im Zeitraum vom »01.11.2026« bis zum »30.04.2027«<table><tr><th colspan="3">Datum</th><th>Liga</th><th>Heimmannschaft</th><th>Gastmannschaft</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th><th>Spielbericht</th></tr><tr><td>Sa.</td><td>19.12.2026 10:00</td><td></td><td>U12 VL</td><td><a>Neuenhagener Tennisclub 93 II</a></td><td><a>Testverein</a></td><td></td><td></td><td></td><td>offen</td></tr><tr><td></td><td></td><td></td><td>H30 VL</td><td><a>Testverein</a><a>[Routenplan]</a></td><td><a>Neuenhagener Tennisclub 93</a></td><td>3 : 3</td><td></td><td></td><td>anzeigen</td></tr><tr><td rowspan="2">So.</td><td rowspan="2">20.12.2026 14:00</td><td></td><td>D40 VL</td><td>Neuenhagener Tennisclub 93</td><td>Testverein</td><td></td></tr><tr><td></td><td>H40 VL</td><td>Testverein</td><td>Neuenhagener Tennisclub 93</td><td></td></tr></table></body></html>';
$r=parseMeetings($html);
check(count($r['matches'])===4,'Expected 4 rows');
check($r['matches'][0]['isHome']===true,'Home');
check($r['matches'][1]['isHome']===false,'Away');
check($r['matches'][1]['score']==='3:3','Score');
check($r['matches'][1]['date']===$r['matches'][0]['date'],'Inherited date');
check($r['matches'][3]['date']===$r['matches'][2]['date'],'Rowspan date');
check($r['range']['to']==='30.04.2027','Range');
try{parseMeetings('<html>unavailable</html>');throw new LogicException('Missing table accepted');}catch(RuntimeException $e){}
$winter='<table><tr><th colspan="3">Datum</th><th>Liga</th><th>Spielort</th><th>Heimmannschaft</th><th>Gastmannschaft</th><th>Matchpunkte</th></tr><tr><td>Sa</td><td>05.12.2026 10:00</td><td></td><td>H30 VL</td><td><a>Neuenhagen</a> <a>[Routenplan]</a></td><td>Neuenhagener Tennisclub 93 II</td><td>Testverein</td><td></td></tr><tr><td>So</td><td>06.12.2026 10:00</td><td></td><td>D40 VL</td><td>Beispielhalle</td><td>Testverein</td><td>Neuenhagener Tennisclub 93</td><td></td></tr></table>';
$w=parseMeetings($winter);
check(count($w['matches'])===2,'Winter rows');
check($w['matches'][0]['venue']==='Neuenhagen','Home venue');
check($w['matches'][1]['venue']==='Beispielhalle','Away venue');
check($r['matches'][0]['venue']===null,'Missing venue must remain null');
$labeled=str_replace('<th>Spielort</th>','',str_replace('<td><a>Neuenhagen</a> <a>[Routenplan]</a></td>','',str_replace('<td>Beispielhalle</td>','',$winter)));
$labeled=str_replace('<td>Neuenhagener Tennisclub 93 II</td>','<td><a>Neuenhagener Tennisclub 93 II</a><br>Spielort: Neuenhagen</td>',$labeled);
check(parseMeetings($labeled)['matches'][0]['venue']==='Neuenhagen','Inline venue');
echo "nuLiga parser tests OK\n";

$reportLink=meetingReportLink('/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/meetingReport?championship=TVBB+Winter+2026%2F2027&federation=TVBB&meeting=13006055');
check($reportLink['id']==='13006055','Report link ID');
check(meetingReportLink('https://evil.example/meetingReport?meeting=1&championship=TVBB')===null,'Reject external host');
$linked=str_replace('<td>anzeigen</td>','<td><a href="meetingReport?championship=TVBB+Winter+2026%2F2027&amp;federation=TVBB&amp;meeting=13006055">anzeigen</a></td>',$html);
check(parseMeetings($linked)['matches'][1]['report']['id']==='13006055','Score report association');
$reportHtml='<h2>Einzelspiele</h2><table><tr><th colspan="2">Heim</th><th colspan="2">Gast</th><th>1.Satz</th><th>2.Satz</th><th>3.Satz</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th></tr><tr><td>1</td><td><a>Spieler A</a></td><td>1</td><td><a>Spieler B</a></td><td>6:4</td><td>4:6</td><td>10:8</td><td>1:0</td><td>2:1</td><td>11:11</td></tr><tr><td colspan="7">Einzel</td><td>1:0</td></tr></table><h2>Doppelspiele</h2><table><tr><th colspan="3">Heim</th><th colspan="3">Gast</th><th>1.Satz</th><th>2.Satz</th><th>3.Satz</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th></tr><tr><td>1</td><td>3</td><td><a>Spieler A</a><br><a>Spieler C</a></td><td>2</td><td>5</td><td><a>Spieler B</a><br><a>Spieler D</a></td><td>6:2</td><td>6:3</td><td></td><td>1:0</td><td>2:0</td><td>12:5</td></tr></table>';
$details=parseMeetingReport($reportHtml);
check(count($details['singles'])===1 && $details['singles'][0]['sets'][2]==='10:8','Singles and match tiebreak');
check(count($details['doubles'])===1 && count($details['doubles'][0]['home'])===2,'Doubles players');

check(str_contains($reportLink['url'],'2026/2027'),'Canonical season URL uses literal slash');
$walkover='<h2>Einzelspiele</h2><table><tr><th colspan="2">Heim</th><th colspan="2">Gast</th><th>1.Satz</th><th>2.Satz</th><th>3.Satz</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th></tr><tr><td>4</td><td><a>Spieler A</a></td><td>-</td><td><a>Spieler/in nicht anwesend (w.o.)</a></td><td></td><td></td><td></td><td>1:0</td><td>2:0</td><td>12:0</td></tr></table><h2>Doppelspiele</h2><table><tr><th colspan="3">Heim</th><th colspan="3">Gast</th><th>1.Satz</th><th>2.Satz</th><th>3.Satz</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th></tr><tr><td>3<br>4</td><td>7</td><td><a>Spieler A</a><br><a>Spieler C</a></td><td>-<br>-</td><td>-</td><td><a>Spieler/in nicht anwesend (w.o.)</a><br><a>Spieler/in nicht anwesend</a></td><td></td><td></td><td></td><td>1:0</td><td>2:0</td><td>12:0</td></tr></table>';
$wo=parseMeetingReport($walkover);check(count($wo['singles'])===1 && $wo['singles'][0]['points']==='1:0','Walkover singles');check(count($wo['doubles'])===1 && $wo['doubles'][0]['points']==='1:0','Walkover doubles');

// The website publishes club-oriented scores; the display uses home/away order.
$homepage=['matches'=>[['report'=>$reportLink['url'],'home'=>true,'score'=>[1,1],'details'=>['sections'=>[['kind'=>'Einzel','games'=>[['ntc'=>'Spieler A','opponent'=>'Spieler B','sets'=>['6:4','4:6','10:8'],'point'=>[1,0]]]],['kind'=>'Doppel','games'=>[['ntc'=>'Spieler A / Spieler C','opponent'=>'Spieler B / Spieler D','sets'=>['3:6','4:6'],'point'=>[0,1]]]]]]]]];
$homeReport=matchcenterReport($homepage,'13006055',['isHome'=>true,'score'=>'1:1']);
check($homeReport['singles'][0]['sets'][2]==='10:8'&&$homeReport['doubles'][0]['home']===['Spieler A','Spieler C'],'Website home report mapping');
$homepage['matches'][0]['home']=false;
$awayReport=matchcenterReport($homepage,'13006055',['isHome'=>false,'score'=>'1:1']);
check($awayReport['singles'][0]['home']===['Spieler B']&&$awayReport['singles'][0]['sets'][2]==='8:10'&&$awayReport['singles'][0]['points']==='0:1','Website away report mapping');
check(matchcenterReport($homepage,'13006055',['isHome'=>false,'score'=>'2:0'])===null,'Reject wrong overall score');
check(matchcenterReport($homepage,'999',['isHome'=>false,'score'=>'1:1'])===null,'Reject wrong meeting ID');
$homepage['matches'][0]['details']['sections'][1]['games'][0]['point']=[1,0];
check(matchcenterReport($homepage,'13006055',['isHome'=>false,'score'=>'1:1'])===null,'Reject partial or inconsistent details');

// The result timestamp survives refreshes and score corrections; old results are not all marked new on deployment.
$start=strtotime('2026-11-28T10:00:00+01:00');$now=$start+7200;
$fixture=['date'=>gmdate(DATE_ATOM,$start),'league'=>'H30','home'=>'NTC','away'=>'Test','score'=>null];
$before=['fetchedAt'=>$start,'matches'=>[$fixture]];
$scored=$fixture;$scored['score']='4:2';
$first=stampFixtureResults(['matches'=>[$scored]],$before,$now);
check(strtotime($first['matches'][0]['result_first_seen'])===$now,'First result observed now');
$scored['score']='5:1';$later=stampFixtureResults(['matches'=>[$scored]],$first,$now+3600);
check($later['matches'][0]['result_first_seen']===$first['matches'][0]['result_first_seen'],'Keep first result timestamp on correction');
$legacy=stampFixtureResults(['matches'=>[$scored]],null,$now+10*86400);
check(strtotime($legacy['matches'][0]['result_first_seen'])===$start,'Conservative timestamp on legacy result');


// Actual nuLiga schedule shape: current date is the continuation, original is in the report cell.
$interrupted=str_replace('>anzeigen</a>','>unterbrochen am 12.12. 10:00</a>',$linked);
$f=parseMeetings($interrupted)['matches'][1];
check($f['status']==='interrupted'&&$f['score']===null&&$f['interim_score']==='3:3','Interim result is not final');
check($f['original_date']==='2026-12-12'&&$f['rescheduled_at']===$f['date'],'Continuation date from schedule');
$zero=parseMeetings(str_replace('3 : 3','0:0',$interrupted))['matches'][1];
check($zero['interim_score']==='0:0'&&$zero['score']===null,'Explicit 0:0 interim score');
check((fixtureScheduleStatus('unterbrochen am 19.12. 10:00',$f['date'],'3:3')['rescheduled_at']??null)===null,'No invented continuation');
$homepage['matches'][0]['details']['sections'][1]['games'][0]['point']=[0,0];
$homepage['matches'][0]['score']=null;
$homepage['matches'][0]['interim_score']=[1,0];
$partial=matchcenterReport($homepage,'13006055',['isHome'=>false,'status'=>'interrupted','interim_score'=>'0:1']);
check($partial!==null&&$partial['partial']&&$partial['doubles'][0]['points']==='0:0','Incomplete detail and away orientation');
$missing=$f;$missing['report']=null;
$feed=['matches'=>[['date'=>'2026-12-19','time'=>'10:00','home'=>false,'league'=>'H30 VL','opponent'=>'Testverein','report'=>$reportLink['url'],'status'=>'interrupted','interim_score'=>[3,3]]]];
check(enrichFixtureProgress(['matches'=>[$missing]],$feed)['matches'][0]['report']['id']==='13006055','Unambiguous missing report recovered from club feed');
$feed['matches'][]=$feed['matches'][0];
check(enrichFixtureProgress(['matches'=>[$missing]],$feed)['matches'][0]['report']===null,'Ambiguous reports rejected');
echo "Interrupted fixture and partial report tests OK\n";

// Regression: real nuLiga wording for a published but unfinished team match.
$interim=str_replace(['>anzeigen</a>','3 : 3'],['>Zwischenstand</a>','3:2'],$linked);
$f=parseMeetings($interim)['matches'][1];
check($f['status']==='in_progress'&&$f['score']===null&&$f['interim_score']==='3:2'&&$f['report']['id']==='13006055','Exact nuLiga Zwischenstand label');
check(!isset($f['rescheduled_at']),'No continuation date published');
$openReport=str_replace(['<a>Spieler A</a>','<td>6:2</td><td>6:3</td><td></td><td>1:0</td>'],['<a>Spieler A (2, LK13,8)</a>','<td>6:7</td><td>1:1</td><td></td><td></td>'],$reportHtml);
$rows=parseMeetingReport($openReport);
check($rows['singles'][0]['home']===['Spieler A'],'Remove rank and LK metadata from player name');
check($rows['doubles'][0]['sets']===['6:7','1:1','']&&$rows['doubles'][0]['points']==='','Unfinished doubles with published set scores');
echo "Exact Zwischenstand label and unfinished doubles regression OK\n";


$group='<table><tr><th>Datum</th><th>Heimmannschaft</th><th>Gastmannschaft</th><th>Matchpunkte</th><th>Sätze</th><th>Spiele</th><th>Spielbericht</th></tr><tr><td>28.11.2026 10:00</td><td>TC A</td><td>TC B</td><td>3:2</td><td>5:4</td><td>30:25</td><td><a href="meetingReport?championship=TVBB&amp;meeting=123">Zwischenstand</a></td></tr><tr><td>05.12.2026 14:00</td><td>TC C</td><td>TC D</td><td>0:0</td><td></td><td></td><td>offen</td></tr></table>';
$g=parseGroupFixtures($group);
check(count($g)===2&&$g[0]['home']==='TC A'&&$g[0]['interim_score']==='3:2'&&$g[0]['score']===null,'All group fixtures and interim score');
check($g[1]['score']===null&&$g[1]['time']==='14:00','Future group match');
check(canonicalGroupUrl('https://evil.example/groupPage?group=123&championship=TVBB')===null,'Only official group links');
$snap=standingsSnapshot(['updated'=>'2026-11-29T10:00:00+01:00','teams'=>[['name'=>'Herren 50','season'=>'Winter 2026/2027','id'=>'t1','group'=>'VL','group_url'=>'https://tvbb.liga.nu/cgi-bin/WebObjects/nuLigaTENDE.woa/wa/groupPage?group=123&championship=TVBB','table'=>[['rank'=>2,'name'=>'NTC 93','own'=>true,'points'=>'4:2','played'=>'3']]]]]);
check($snap['teams'][0]['rank']===2&&$snap['teams'][0]['points']==='4:2','Standing snapshot from club feed');
echo "Group standings and schedule OK\n";

 
// Central snapshot adapter: match dates, team identity, score direction, and age.
$update=gmdate(DATE_ATOM,time()-600);
$seen=gmdate(DATE_ATOM,time()-3600);
$rows=[
    ['date'=>'2026-12-06','time'=>'12:00','team'=>'Herren 40 II','league'=>'H40 VL','opponent'=>'TC Test I','home'=>false,'score'=>[4,2],'report'=>$reportLink['url'],'result_first_seen'=>$seen],
    ['date'=>'2026-12-07','time'=>'09:00','team'=>'Damen 40','league'=>'Verbandsliga','opponent'=>'TC West','home'=>true,'score'=>[0,0],'venue'=>'Halle [Routenplan]'],
    ['date'=>'2026-12-08','time'=>'09:00','team'=>'U12 männlich III','league'=>'Verbandsliga','opponent'=>'TC Ost','home'=>false,'status'=>'partial','interim_score'=>[2,1],'rescheduled_date'=>'2026-12-12','rescheduled_time'=>'14:00'],
    ['date'=>'2026-12-09','time'=>'09:00','team'=>'Herren','league'=>'H VL','opponent'=>'TC Süd','home'=>true,'status'=>'cancelled','score'=>[4,2]],
    ['date'=>'2026-12-10','time'=>null,'team'=>'Herren','league'=>'H VL','opponent'=>'TC Nord','home'=>true],
];
$adapted=matchcenterFixtures(['updated'=>$update,'matches'=>$rows]);
check($adapted['fetchedAt']===strtotime($update)&&$adapted['source']===NTC_MATCHCENTER_URL&&$adapted['status']==='ok','Actual import timestamp and source');
check(count($adapted['matches'])===4,'No fabricated fixture time');
check($adapted['matches'][0]['score']==='2:4'&&$adapted['matches'][0]['away']==='Neuenhagener Tennisclub 93 II'&&$adapted['matches'][0]['date']==='2026-12-06T12:00:00+01:00','Away score, team and Berlin time');
check(strtotime($adapted['matches'][0]['result_first_seen'])===strtotime($seen),'Original result timestamp retained');
check($adapted['matches'][1]['score']===null&&$adapted['matches'][1]['league']==='D40 Verbandsliga'&&$adapted['matches'][1]['venue']==='Halle','Open fixture and group league mapping');
check($adapted['matches'][2]['status']==='in_progress'&&$adapted['matches'][2]['interim_score']==='1:2'&&$adapted['matches'][2]['rescheduled_at']==='2026-12-12T14:00:00+01:00','Interim away score and continuation');
check($adapted['matches'][3]['score']===null&&$adapted['matches'][3]['cancelled']===true,'Cancelled fixture');
check(matchcenterFixtures(['updated'=>gmdate(DATE_ATOM,time()-5*3600),'matches'=>$rows])['status']==='stale','Old import not mislabeled fresh');
check(berlinFixtureDate('2026-06-05','10:00')==='2026-06-05T10:00:00+02:00'&&berlinFixtureDate('2026-02-30','10:00')===null,'DST and invalid date');
$centralGroup=[['date'=>'2026-12-06','time'=>'12:00','home'=>'TC A','away'=>'TC B','score'=>[1,0],'report'=>$reportLink['url'],'details'=>['sections'=>[['kind'=>'Einzel','games'=>[['ntc'=>'Spieler A','opponent'=>'Spieler B','sets'=>['6:2','6:4'],'point'=>[1,0]]]]]]]];
$mappedGroup=importGroupFixtures($centralGroup);
check($mappedGroup[0]['score']==='1:0'&&$mappedGroup[0]['home']==='TC A','Group score already in home order');
$detail=groupReport($mappedGroup[0]+['centralUpdated'=>$update]);
check($detail['singles'][0]['home']===['Spieler A']&&$detail['singles'][0]['points']==='1:0'&&$detail['fetchedAt']===strtotime($update),'Group report from central data without network');
$team=$snap['teams'][0];$team['centralGroup']=$centralGroup;$team['updated']=$update;
check(getGroupFixtures($team)['status']==='ok'&&getGroupFixtures($team)['matches'][0]['away']==='TC B','Central group schedule without network');
echo "Central nuLiga snapshot tests OK\n";
