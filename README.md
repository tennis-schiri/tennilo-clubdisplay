# TENNILO ClubDisplay

Copyright © 2026 TENNILO. Alle Rechte vorbehalten, soweit nicht anders angegeben.
Öffentlich einsehbarer Quellcode; keine Open-Source-Lizenz oder Nutzungsfreigabe.

## Version 0.1.0 – interaktiver Prototyp
- TENNILO: clubdisplay.tennilo.de (Entwicklung)
- NTC: clubdisplay.ntc93.de (Pilot)
- Browser im Vollbild, Touch-Navigation, automatisch wechselnder Informationsmodus.
- Beispielinhalte und simulierte Platzbuchung ohne Speicherung oder externe Anbindung.
- Keine echten Mitgliederdaten, Zugangsdaten oder Vereinsbuchungen im Repository.
- Admin-Backend, Schnittstellen und produktive Buchung folgen nach Abstimmung.

## Veröffentlichung
Automatischer Upload auf beide Umgebungen bei Änderungen an public/ oder dem Deployment-Skript auf main; Änderungen am jeweiligen Workflow lösen dessen Upload aus. Manueller Start über Actions weiterhin möglich (nur main).
FTP-Zugang muss auf die jeweilige Subdomain begrenzt sein. HTTPS-Prüfung des
Zielverzeichnisses über eine harmlose Prüfdatei vor Übertragung der Anwendung.
Die beiden Umgebungen werden unabhängig voneinander veröffentlicht.
Die Admin-Secrets werden erst mit einem serverseitigen Backend verwendet.

## 0.2.0 – nuLiga
Öffentliche NTC-Vereinsbegegnungen (Vereins-ID 36381) serverseitig, ohne Anmeldung. Nur Mannschaften, Liga, Spielzeit, Heim/Auswärts und Matchpunkte. 30 Minuten Cache, 5 Minuten Wiederholsperre nach Fehlern, veraltete Daten maximal sieben Tage und klar markiert. Keine Speicherung personenbezogener Kontaktdaten. Beide Hosts zeigen in dieser Pilotphase dieselbe Vereinsquelle. Keine Buchungen oder Schreibzugriffe bei nuLiga. Die öffentliche HTML-Quelle ist keine garantierte API; bei Strukturänderungen ist eine Anpassung nötig. PHP cURL und DOM erforderlich.

## 0.2.3 – NTC branding
Auf clubdisplay.ntc93.de: unverändertes rundes NTC-Vereinslogo aus dem Vereinsbestand (Drive: NTC93-Rundes-Logo.png), Vereinsfarben Petrol/Gelb/Weiß, eigenes Favicon und Titel. Die TENNILO-Entwicklungsdemo bleibt im bisherigen Design. Gemeinsamer Anwendungscode, hostabhängiges Theme.

## 0.3.0 – Vereinskalender
Öffentliche NTC-Veranstaltungen, REST-Abruf (180 Tage) mit iCalendar-Monatsexport als Fallback (3 Monate). Anzeige von Titel, Datum, Zeit und Veranstaltungsort; keine personenbezogenen Zusatzdaten. 30 Minuten Cache, 5 Minuten Wiederholsperre, Ausfallkennzeichnung. iCalendar-Serienregeln werden nicht expandiert. Die tatsächliche Verfügbarkeit der beiden Abrufwege muss serverseitig geprüft werden. eBuSy bleibt bis zur API-Freischaltung offen.


## Pflichtfunktion für NTC-Pilot: Außenplatzbuchung am Touchscreen
- Vor Ort echte Buchung im bestehenden eBuSy-Freiplatzmodul (1731), keine separate ClubDisplay-Anmeldung und kein Benutzername/Passwort. Persönliche eBuSy-PIN als einzige geheime Eingabe; Namens-/Mitspielerauswahl entsprechend eBuSy-Konfiguration.
- Platz und Zeit auswählen, ggf. Einzel/Doppel und Mitspieler, PIN im offiziellen Buchungsdialog eingeben, verbindliche Bestätigung von eBuSy abwarten. Danach Rückkehr zum Display; keine persönliche Sitzung am öffentlichen Gerät bestehen lassen.
- PINs nie über ClubDisplay sammeln, auslesen, speichern oder protokollieren. Keine Mitgliederliste oder personenbezogene Buchungsdaten auf die öffentliche Demo übertragen.
- eBuSy bleibt führendes Buchungssystem; bestehende Regeln, Sperren, Buchungsdauer und Spielberechtigung bleiben verbindlich. Keine lokalen Ersatzbuchungen und kein Umgehen von Terminalbeschränkungen.
- Bevorzugt offiziell unterstützter Terminal-/Embed-Modus; konkrete NTC-Terminal-URL, Einbettbarkeit, Einschränkungen und sichere Rückkehr/Inaktivitätsverhalten mit eBuSy verifizieren. Nur bei nachgewiesener Unterstützung für echte Buchungen aktivieren. Die bereitgestellte OpenAPI 1.1.2 dokumentiert für das Freiplatzmodul nur lesende Platz-/Reservierungsendpunkte, keine Erstellung einer Platzreservierung.
- Akzeptanztest vor Pilotstart: echte Buchung auf dem Vereinsgerät mit berechtigtem Testmitglied, Ablehnung ungültiger PIN und belegter Plätze, keine zurückbleibenden personenbezogenen Daten, Abbruch/Rückkehr ohne Buchung; Demo bleibt Simulation.

## 0.3.1 – Spielanzeige und eBuSy-Einbettung
Datum/Uhrzeit groß, Mannschaften horizontal in Heim-/Gast-Reihenfolge, Ergebnis mittig. Auf NTC-Host wird der eBuSy-Freiplatzplan versuchsweise über /embed/lite-module/1731 eingebettet, mit Link zur Originalseite. TENNILO bleibt Buchungssimulation. Keine PIN-Eingabe durch ClubDisplay. Während der Buchungsansicht ist die automatische Inaktivitätsrückkehr deaktiviert, da Interaktionen im fremden Frame nicht beobachtet werden können; explizite Rückkehr über Schaltfläche. Sprache während Buchung gesperrt, damit der Dialog nicht versehentlich neu lädt. NTC-Embed-Freigabe, PIN-Buchung, Cookies, Sitzungsende und Kiosk-Verhalten müssen real getestet werden, bevor öffentlicher Terminalbetrieb freigegeben wird.

## 0.3.2 – Kiosk / Admin-PIN
Externe Links aus der NTC-Buchungsansicht und den NTC-Spiel-/Terminlisten entfernt. eBuSy-Frame blockiert Popups und Navigation des übergeordneten Fensters per Sandbox. Interne Rückkehr bleibt möglich; kein automatischer Abbruch einer laufenden Buchung. Vollbild-Einstieg frei, Verlassen über die App ausschließlich mit serverseitiger PIN-Prüfung. Je Umgebung GitHub-Secret NTC_ADMIN_PIN bzw. TENNILO_ADMIN_PIN (6–20 Ziffern). Deploy erzeugt einen bcrypt-Hash; fehlendes Secret sperrt den App-Ausstieg. Fünf Fehlversuche pro 5 Minuten je Umgebung. Browser-/Windows-Tastenkürzel, Systemdialoge und erzwungenes Ende des Vollbilds sind nicht durch die Website kontrollierbar; für öffentlichen Betrieb Edge/Windows-Kioskmodus nötig. eBuSy-Sandbox-Kompatibilität und PIN-Buchung müssen am echten Gerät geprüft werden.

## 0.3.3 – NTC-Terminaladresse
Offizieller vom Betreiber angegebener Pfad /court-module/3076 mit ebusy-client-Parameter. Client-ID nur als NTC_EBUSY_CLIENT_ID Secret, serverseitig in terminal.php eingefügt; keine Ausgabe in Logs. Einmalige Admin-PIN-Freigabe am vorgesehenen NTC-Gerät setzt ein Secure/HttpOnly-Cookie (365 Tage, jeweils ein Terminal; erneute Freigabe ersetzt das vorige). Öffentlich zugängliche Displays ohne Freigabe erhalten keine Client-ID. Die ID bleibt für den autorisierten Browser technisch sichtbar. Einbettung des normalen Terminalpfads sowie PIN-Buchung und Restriktionen müssen vor Ort geprüft werden. Modul 3076 war bisher als Hallenmodul bekannt; Zuordnung zur gewünschten Freiplatzbuchung vom Betreiber prüfen. TENNILO-Demo unverändert simuliert.

## 0.3.4 – Freiplatzterminal
Korrigierter Betreiberpfad /lite-module/1731 mit ebusy-client-Parameter (Außenplätze). Bestehendes NTC_EBUSY_CLIENT_ID Secret und einmalige Admin-Freigabe unverändert; keine Weiterleitung aus dem eingebetteten Frame in einen neuen Tab. Funktion der Einbettung vor Ort weiterhin zu prüfen.

## 0.3.5 – Zwei Platzansichten
NTC: Außenplätze bleiben interaktives PIN-Buchungsterminal (1731). Halle (3076) nutzt versuchsweise den öffentlichen Embed-Pfad ohne Client-ID, getrennt von der geschützten Terminalfreigabe, mit deaktivierten Formularen, Popups, Top-Navigation und Touch-/Tastaturinteraktionen (inert, pointer-events, Overlay, credentialless sofern unterstützt). Nur Anzeige des eBuSy-Standardplans; die Ansichtsinteraktionen und Datumswahl sind bewusst gesperrt. Eigener Aktualisieren-Button, Hallenansicht kehrt nach Inaktivität zurück. Kein serverseitig bestätigter eBuSy-Read-only-Modus; browserseitige Anzeigesperre ist keine Zugriffskontrolle in eBuSy selbst. Echte Einbettung und Darstellung vor Ort prüfen. Nach API-Freischaltung bevorzugt native, datensparsame Hallenbelegung. TENNILO-Demo unverändert.

## 0.3.6 – Begegnungsansicht
Einheitliche, volle Breite nutzende Spielkarten: gut lesbares Datum und Uhrzeit oben, Liga und Heim/Auswärts rechts, Mannschaft und horizontale Begegnung darunter, Platzanlage und verfügbare Platznummern als gemeinsame Zusatzzeile. Nicht gelieferte Platznummern werden nicht als vermeintliche Zuordnung angezeigt. Seitengröße bei Desktop abhängig von Fensterhöhe (2/3/4), mobil 3. Kompakter Kopfbereich nur in der Spielansicht. NTC- und TENNILO-Farben bleiben erhalten.

## 0.3.7 – Kompakte Begegnungen
Datum/Uhrzeit, Mannschaft, Liga und Heim/Auswärts in einer gemeinsamen Kopfzeile; Paarung und vorhandene Platzinformationen direkt darunter. Kein künstlicher Abstand zwischen den Informationsgruppen. Reduzierte Kartenabstände, 3–6 Begegnungen je Seite abhängig von der Fensterhöhe (mobil 3). Namen bleiben nebeneinander, Umbruch innerhalb langer Namen möglich.

## 0.3.8 – Zweispaltige Begegnungsübersicht
Ab 1200 CSS-Pixeln zwei Spielkarten nebeneinander in chronologischer Reihenfolge, 4/6/8 Begegnungen pro Seite nach Fensterhöhe. Einzelne verbleibende Karte behält die halbe Breite. Datum/Mannschaft und Liga/Heimstatus bilden eine kompakte Kopfzeile, Begegnungen bleiben horizontal mit zentriertem Trenner/Ergebnis. Lange Mannschaftsnamen dürfen innerhalb ihrer Spalte umbrechen. Schmale Displays bleiben einspaltig. Keine Änderungen an Datenquellen oder Buchungen.

## 0.3.9 – CD-M04
Freigegebener Entwurf: jede Begegnung über die gesamte Breite, gelber Datumsblock beim NTC (TENNILO in Cyan), Mannschaft/Liga und horizontale Paarung mittig, Ergebnis in einer festen rechten Spalte. Platzanlage und Platznummern in der unteren Infozeile; bei Heimspielen ohne bestätigte Platznummern „noch offen“. Ergebnis ohne nuLiga-Matchpunkte als „– : –“. 3–5 Karten je Seite nach Fensterhöhe. Keine Änderung an der Datenquelle.

## 0.3.10 – CD-M04 Detailkorrektur
Beide Mannschaftsnamen direkt nebeneinander, linksbündig, ohne zentrierten Zwischenraum. Platznummern in einem kontrastreichen eigenen Feld rechts in der Infozeile; noch nicht zugeordnete Heimspielplätze als gelb/cyan umrandetes Feld. Datum, Ergebnisfeld und volle Kartenbreite bleiben unverändert.

## 0.3.11 – CD-M04c
Kompakte, vollbreite Spielkarte mit ausgeschriebenem Wochentag, gelbem Datumsblock und dunklerem gelben Platzstreifen (NTC; TENNILO cyan). Jede bestätigte Platznummer wird als eigenes Tennisplatzsymbol angezeigt. Numerische Bereiche werden einzeln aufgelöst; keine geratenen Platznummern. Ohne bestätigte Platzzuordnung steht bei Heimspielen ein Strich. Paarung bleibt linksbündig, Ergebnis rechts. Bis zu sechs Spiele pro Seite abhängig von der Fensterhöhe. Noch keine eBuSy-API-Zuordnung verfügbar.

## 0.4.0 – Wetter
Fest eingestellter Demo-/Pilotstandort Neuenhagen bei Berlin (52.5333, 13.6833; Ortsmitte, nicht exakte Anlage). DWD Open Data über die öffentliche Bright Sky API, kostenfrei ohne Schlüssel nach Anbieterbedingungen, Quellenangabe sichtbar. Servercache 10 min, bei Fehler maximal 3h alte Wetterdaten mit Hinweis; aktuelle Stationswerte oder klar gekennzeichneter Modellwert. Sonnenauf-/untergang astronomisch mit PHP. 12h Stunden- und 7-Tage-Prognose, Tageswerte und maximale stündliche Regenwahrscheinlichkeit. Regionaler DWD-WMS-Radarversuch mit 5-min-Cache, Zeitstempel, Ortsmarkierung und Fehlerzustand; derzeit statisches Bild ohne Grundkarte und Animation. API-/WMS-Live-Verfügbarkeit auf Hosting muss geprüft werden. Wetter im Kopf, Menü und Infomodus; keine Buchungsdaten berührt.

## 0.4.1 – Radar mit Grundkarte
Amtliche basemap.de Web Raster (BKG) als eigene WMS-Ebene, DWD RV-Radar darüber. Identische EPSG:4326-Box und PNG-Abmessungen, sichtbare Namensnennung und Standortmarkierung. Getrennte Servercaches (Karte 24h, Radar 5 min); expliziter Fehlerstatus statt grauer Fläche. Vollständig transparente Radarbilder werden als ohne sichtbare Echos gekennzeichnet, nicht als garantierte Regenfreiheit. Keine externen Navigationslinks im NTC-Kiosk; Quellen-URLs dort als Text. Live-Erreichbarkeit beider WMS-Dienste und Kartenbild noch zu prüfen.

## 0.4.2 – Ansichten ohne vertikales Scrollen
Mannschaften und Wetter belegen die verfügbare Viewporthöhe mit sichtbarer Kopfzeile und Navigation. Begegnungsseiten werden anhand der tatsächlich gemessenen Kartenhöhen gebildet, nicht anhand einer festen Anzahl; CD-M04c bleibt unverändert. Wetter mit kompakter Gesamtübersicht und bedarfsabhängigen Reitern für aktuell, Stunden, Tage und Radar. Radar bleibt quadratisch und passt in die Resthöhe. Sehr kleine Fenster oder außergewöhnlich lange Inhalte werden als letzte Rückfallebene proportional verkleinert. Neuberechnung bei Fenstergröße, Vollbild und Datenaktualisierung. Browserprüfung am tatsächlichen Touchscreen noch erforderlich.

## 0.4.3 – Kopfzeile
Erweiterter antippbarer Wetterblock mit Temperatur, Wetterzustand, Tagesminimum/-maximum, Wind, Niederschlagswahrscheinlichkeit der nächsten verfügbaren Stunde sowie eigenen SVG-Sonnenauf-/untergangssymbolen. Uhrzeit/Datum als eigener Block ganz rechts nach den Sprach-/Vollbild-Buttons. Auf schmalen Displays werden zunächst Zusatzwerte ausgeblendet; Sonnenzeiten bleiben sichtbar. Keine Änderung an Wetterquellen oder Spielkarten.

## 0.4.4 – Kopfzeilenanordnung
Logo/Vereinsname, umrandeter Datums-/Uhrzeitblock, Wetterblock, Sprach- und Vollbildsteuerung. Datum/Uhrzeit direkt links neben Wetter; beide Informationsblöcke gleich hoch. Wetterinhalte unverändert.

## 0.4.5 – Direkte Außenplatzbuchung
Zusätzliche ClubDisplay-Terminalfreigabe entfernt. Bei gesetztem NTC_EBUSY_CLIENT_ID wird das eBuSy-Freiplatzterminal 1731 direkt eingebettet, die Mitgliederanmeldung übernimmt eBuSy. Admin-PIN nur zum Verlassen des Vollbildmodus. Keine Client-ID im Git-Quellcode; bei öffentlich erreichbarer NTC-Seite ist die Terminaladresse jedoch für jeden Besucher technisch abrufbar. Vor regulärem Einsatz eBuSy-seitige Beschränkung der Terminal-ID auf den Vereinsstandort bzw. Schutz des NTC-Displays auf Netzwerkebene prüfen. Hallenansicht unverändert.

## 0.4.6 – Einheitlicher Kopf und Platzansicht
Flache Kopfzeile der Wetteransicht auf allen Reitern; Logo, Datum/Uhrzeit und Wetter unverändert angeordnet. Plätze belegen exakt den verbleibenden Flex-Bereich zwischen Kopf und Navigation, ohne bisherige feste Mindesthöhe des iframes. Kompakte Umschaltung und Hallen-Statuszeile. Fenstergrößenänderungen passen den iframe per CSS an, ohne laufende Buchungen neu zu laden. Kein vertikales Scrollen der ClubDisplay-Hülle; Scrollverhalten innerhalb der fremden eBuSy-Seite ist durch deren eigenes Layout bestimmt. Buchungsfunktion und Hallen-Anzeigesperre unverändert.

## 0.4.7 – Terminkarten
Termine im CD-M04c-Stil mit identischem Datumsblock (ausgeschriebener Wochentag, Datum, Beginn bzw. ganztägig), linksbündigem Veranstaltungstitel und vorhandener Zeitspanne/Ort; mehrtägige Termine mit zusätzlichem Datumsbereich. Keine leeren Platz-/Ergebnisspalten. Wie Mannschaftsspiele dynamisch nach gemessener Kartenhöhe paginiert, feste Kopfzeile und Navigation. Kalenderdaten und externe Linkregeln unverändert.

## 0.4.8 – Einheitlicher Seitenrahmen
Ein einziger viewportgebundener CSS-Grid-Rahmen für sämtliche Ansichten einschließlich Start, Vereinsinfos, Sponsoren und Infomodus. Feste Kopf-, Status-, Navigations- und Fußzeilenabmessungen pro Bildschirmgröße; ausschließlich der mittlere Bereich variiert inhaltlich. Gleich breite Navigationsbuttons mit konstanter Schriftstärke/Höhe verhindern Umbrüche beim Reiterwechsel. Alle nicht eingebetteten Inhalte nutzen vorhandene Höhenanpassung, Mannschaften und Termine weiterhin dynamische Seiteneinteilung. eBuSy-Frames behalten native Größe und werden bei Größenänderungen nicht neu geladen; internes eBuSy-Scrolling bleibt außerhalb der Kontrolle. Visuelle Kontrolle am Zielgerät ausstehend.

## 0.4.9 – Terminkarten: Zeitraum und Ort
Zeitspanne bzw. Enddatum und Veranstaltungsort als eigene, leicht dunklere Felder am rechten Kartenrand. Titel bleibt links neben dem gelben Datumsblock; bei mehrtägigen Terminen bleibt der Datumsbereich zusätzlich unter dem Titel sichtbar. Mobile Ansicht stapelt die beiden Metafelder platzsparend. Keine Änderung am festen Seitenrahmen.

## 0.4.10 – Startmenü und Fokusrahmen
Fokus- und Hover-Umrandungen liegen innerhalb der Buttons, damit sie an keinem Rand des festen Inhaltsbereichs abgeschnitten werden. Aktive gelbe/cyanfarbene Buttons erhalten kontrastierende dunkle Fokusumrandungen. Startmenü mit fünf größeren Touch-Karten im 3+2-Raster, kurzen zweisprachigen Funktionsbeschreibungen und Pfeil; mobile Ansicht zweispaltig. Unveränderter fester Seitenrahmen, keine Änderung an Datenquellen oder Buchungen.

## 0.4.11 – NTC-Vereinsmeldungen
Auf dem NTC-Display werden bis zu drei neueste öffentliche WordPress-Beiträge von ntc93.com mit Datum, Titel und kurzem Originalauszug (max. 240 Zeichen) angezeigt; REST-API primär, RSS als Alternative. Servercache 15 Minuten, bei Ausfall bis 7 Tage alter Stand klar gekennzeichnet. Keine API-Schlüssel, keine externen Links im Kiosk, Originaltexte bleiben deutsch. TENNILO-Demo behält Beispielmeldungen. Parser-Tests und Live-Endpunktprüfung im Deployment; tatsächliche Erreichbarkeit der News-Feeds bis zur Ausführung nicht bestätigt.

## 0.4.12 – Interne News-Leseansicht
News-Karten mit größerem Veröffentlichungsdatum und nicht verlinktem Quellenhinweis ntc93.com. Erst beim Antippen wird der vollständige WordPress-Artikel in einer internen Ansicht geöffnet; die drei neuesten Beiträge werden im Servercache gemeinsam abgerufen. Sichere Neu-Erzeugung von Artikel-HTML anhand erlaubter Text-/Bild-Tags; Links werden zu normalem Text, aktive Inhalte und Fremd-Embeds entfernt. Bilder aus dem offiziellen NTC-Upload-Verzeichnis, inklusive Beitragsbild, sofern die API es liefert. RSS-Volltext als Rückfall, andernfalls Hinweis auf unvollständigen Artikel. Leseansicht mit Zurück-Taste und internem Scrollbereich samt Pfeiltasten, feste ClubDisplay-Navigation bleibt sichtbar. Keine externe Seitennavigation. Berechtigung zur Weiterverwendung von Beiträgen/Bildern ist durch den Vereinsbetreiber sicherzustellen. Live-Bildprüfung ausstehend.

## 0.4.13 – NTC-Sponsoren
Alle 15 Bilder aus dem eindeutig ermittelten Sponsorenbereich der NTC-Startseite (Prüflauf 45626245298 vom 25.11.2026) in Originalreihenfolge als fester 5×3-Logoraster im Infomodus, auf kleinen Displays 3×5. Bildquellen sind die offiziellen NTC-Upload-URLs, ohne klickbare Links; Finwire erhält wegen der hellen Logobestandteile einen dunklen Hintergrund. Sponsorenauswahl als feste Momentaufnahme im JavaScript gespeichert. Kein automatischer täglicher Abgleich; bei Bedarf Prüflauf check-sponsors.yml erneut manuell starten und Liste aktualisieren. Bilder direkt vom NTC-Webserver geladen, nicht lokal dupliziert. TENNILO-Demo unverändert. Optische Prüfung am Zielgerät ausstehend.

## 0.4.14 – Infomodus-Steuerung
Dezente Vor-/Zurück- und Pause/Fortsetzen-Tasten neben der Fortschrittsleiste. Die Pause hält den Fortschritt und die automatische Rotation an, manuelles Blättern bleibt möglich und startet die jeweilige Seite bei null; beim Fortsetzen läuft der verbleibende Zeitraum weiter. Seitenzahl, zweisprachige zugängliche Beschriftungen und zyklischer Wechsel. Nur im Infomodus sichtbare Buttons, in allen Ansichten gleich hohe Steuerzeile, damit Navigation und Inhaltsrahmen nicht springen. Beim erneuten Wechsel in den Infomodus beginnt die automatische Rotation wie zuvor auf der ersten Seite.

## 0.4.15 – Zeitbegrenzte Infomodus-Pause
25 Sekunden ohne Eingabe beenden die Pause automatisch; kleiner Sekunden-Countdown neben der Steuerung, nur während der Pause sichtbar. Tastendruck, Klick, Berührung und Scrollen setzen die Frist zurück; reine Mausbewegung nicht. Manuelles Fortsetzen jederzeit möglich. Nach Ablauf läuft die verbleibende Anzeigezeit der aktuellen Infoseite weiter. Fester Seitenrahmen unverändert.

## 0.4.16 – Einheitliche Sponsorenhintergründe
Alle Logokarten einschließlich Finwire auf reinweißem Hintergrund. Keine dunkle Sonderkarte mehr; bereits in den Originalbildern vorhandene Hintergrundfarben (z. B. Allianz) bleiben unverändert. Logos werden weder eingefärbt noch verzerrt. Raster und Reihenfolge bleiben erhalten. Bei transparenten weißen Logodetails kann eine geeignete offizielle Logoalternative nötig sein; Sichtprüfung ausstehend.

## 0.4.17 – Allianz-Logokarte
Nur Allianz erhält einen zur Originalgrafik passenden hellgrauen Hintergrund. Beim NTC-Deployment wird der dominante helle neutrale Randfarbton der offiziellen JPEG-Datei ausgelesen und als CSS-Farbwert gesetzt; bei Abruf-/Analysefehler greift ein hellgrauer Ersatzwert (#ededed). Andere Sponsorenfelder bleiben reinweiß. Layout und Bildproportionen unverändert.

## 0.4.18 – Sichtbarer Infomodus-Countdown
Numerische Anzeige durchgehend sichtbar, normal „Weiter in: 12 s“, pausiert gelb/cyan hervorgehoben „Pause: 25 s“. Bei Eingabe während der Pause erneute 25 Sekunden; automatische Rückkehr zur verbleibenden Seitenzeit. Automatischer Test der tatsächlichen JS-Funktionen mit kontrollierter Uhr (Sichtbarkeit, Countdown, Zurücksetzen, Ablauf, manueller Seitenwechsel) läuft vor jedem Deployment. Grund für die bisherige fehlende sichtbare Anzeige am Zielgerät nicht unabhängig reproduziert.

## 0.4.19 – Platzbelegung im Infomodus
NTC-Startfolie mit Außenplätzen 1–7 und Hallenplätzen 1–2, aktueller Berliner Kalenderstunde plus den zwei folgenden Stunden. Bei Stundenwechsel automatische Aktualisierung der Spalten. Belegung bis zur freigegebenen eBuSy-Anbindung ausschließlich unbekannt (27 Striche, ausdrücklicher Datenhinweis), keine simulierte Verfügbarkeit. Vorbereitetes UI-Format: {status:'ok',fetchedAt:Unixsekunden,slots:[{area:'outdoor'|'indoor',court:Nummer,start:ISO-UTC,end:ISO-UTC,status:'free'|'occupied'|'partial'|'blocked'}]}; fehlende oder ältere als drei Minuten Daten werden nicht als frei angezeigt. Echte Zuordnung von Platz-IDs und Reservierungen sowie Abruf/Cache erst nach API-Freigabe. Keine personenbezogenen Daten. Buchungsplan-Schaltfläche bleibt. Automatisierte Stunden-/Status-/DST-Tests im Deployment; visuelle Prüfung am Zielgerät ausstehend.

## 0.4.20 – Grafische Platzbelegung
Statt Tabellen neun gestaltete Court-Karten mit abstrahierten Tennisplatzlinien und zentralen Platznummern. Außenplätze sandfarben, Hallenplätze blau (rein illustrative Oberflächenfarben, keine Aussage über tatsächlichen Belag). Sieben Außenplätze im 4+3-Raster, zwei Hallenplätze rechts; pro Platz drei Zeitfelder mit Statusfarbe, Symbol und Text. Aktuelle Stunde gelb hervorgehoben. Ohne eBuSy-Daten alle Zeitfelder neutral und ausdrücklich unbekannt. Fester Seitenrahmen und übrige Funktionen unverändert. Mobile Ansicht kompakt umgebrochen. Visuelle Prüfung noch ausstehend.

## 0.4.21 – Wer spielt wo?
Namenorientierte Belegungsansicht: neun flache Court-Zeilen mit kleinen Platzgrafiken und drei breiten Buchungsfeldern, Außen/Halle getrennt; Belegungsname statt Statussymbol im Mittelpunkt. Die künftige normalisierte Slot-Struktur kann `bookings:[{displayLabel,start,end}]` mit freigegebenen Spielerpaaren, Mannschaften, Trainingsgruppen oder Sperrtexten liefern. Mehrere Teilbuchungen mit Zeitangaben darstellbar. Keine Namen aus fehlenden/veralteten Daten, keine erfundenen Angaben. Personenbezogene Namen erst nach freigegebener eBuSy-Anbindung und geeigneter Zugriffsbeschränkung des NTC-Displays; öffentlich erreichbare Demo enthält keine personenbezogenen Belegungsdaten. Visualisierung und echte Datenanbindung noch zu prüfen.

## 0.4.22 – Hallenplatzgrafiken
Hallenplätze ebenfalls sandfarben wie die Außenplätze; Gruppenüberschriften bleiben getrennt.

## 0.4.23 – Zeitgesteuerte Begrüßung der Heimmannschaften
Für jedes NTC-Heimspiel ohne Ergebnis wird eine eigene Begrüßungsfolie in die Infomodus-Rotation aufgenommen, exakt ab geplantem Beginn minus 30 Minuten bis (exklusiv) plus 30 Minuten. Parallelspiele erhalten eigene Folien; Auswärtsspiele, abgesagte (sofern im Feed markiert) und abgeschlossene Begegnungen werden ausgeschlossen. Bei Ablauf verschwindet die Folie auch während einer Pause. Begegnung, Spielklasse, Uhrzeit und bestätigte Platznummern werden groß dargestellt. Der bestehende nuLiga-Feed enthält derzeit keine Platzzuordnung und kein separates Absagefeld; bis zur eBuSy-Integration wird die fehlende Zuordnung ausdrücklich angezeigt. Die Rotationsreihenfolge wird dynamisch angepasst, ohne andere Folien unnötig neu zu starten. Automatische Tests für Zeitgrenzen, Mehrfachspiele, fehlende Plätze und Ablauf. Optische Kontrolle ausstehend.

## 0.4.24 – Funktionsgleichheit TENNILO-Demo
Dieselben vier Ansichten in NTC und TENNILO: 9 Plätze mit drei Stunden, zeitgesteuerte Mannschaftsbegrüßungen, vollständige anklickbare News mit Illustrationen und Sponsorenraster. TENNILO nutzt klar markierte fiktive Inhalte und eigene Markenfarben. Demo-Heimspiel beginnt auf der nächsten Viertelstunde nach Laden der Seite; nach ±30-Minuten-Fenster verschwindet Folie, Neuladen erzeugt neues Beispiel. Mannschaftsliste passend zum Demo-Spiel. Wetter und öffentlicher NTC-Veranstaltungskalender wie bisher. NTC-Datenquellen und eBuSy-Anbindung unverändert. Visuelle Kontrolle ausstehend.

## 0.4.25 – Due Fratelli im NTC-Infomodus
Eigene Restaurantfolie nach Vereinsnews und vor Sponsoren, ausschließlich auf NTC-Domain. Helles eigenständiges Gastronomiedesign mit Original-Logo, Gastraum-, Pizza- und Pastafotos von der offiziellen Restaurantwebsite (Assetpfade im Repository Due-Fratelli-Neuenhagen/website verifiziert). Reguläre Öffnungszeiten, Telefonnummer, Webadresse als Text ohne externe Navigation; zeitlich begrenzte Sonderhinweise gemäß Website am 25.11.2026. Keine automatische Aktualisierung der Gastronomiedaten; Anpassung bei Bedarf. Deutsch/Englisch; unveränderter Seitenrahmen. TENNILO erhält keine Due-Fratelli-Werbung. Bildabruf und optische Live-Prüfung noch ausstehend.

## 0.4.26 – Due Fratelli: reduzierte Infotafel
Keine großformatigen Fotos oder Werbeslogans. Original-Logo und Telefonnummer prominent im Kopf; drei klar getrennte Bereiche für Wochenaktionen (Dienstag Pizza 9,90 €, Mittwoch Pasta 9,90 €, Auswahl im Restaurant erfragen), reguläre Öffnungszeiten und Sonderöffnungszeiten einschließlich 06.12. privater Veranstaltung. Angaben anhand der offiziellen Website-Quelldateien business.ts, weeklyOffer.ts und specialHours.ts verifiziert. Feiertagsblock nach 01.01.2027 automatisch ausgeblendet, Hinweis zum 06.12. ab Folgetag ausgeblendet. Statische Wochenaktion und Öffnungszeiten müssen bei Änderungen im Restaurant abgeglichen werden. Visuelle Live-Kontrolle steht aus.

## 0.4.27 – Due Fratelli im originalen Homepage-Stil
Drei ruhige Informationsspalten beibehalten. Originale Dolce-Vita-Farben aus der Website: Weinrot/Gold für Wochenaktionen, Creme für reguläre Zeiten, Tannengrün/Gold für den Feiertagsbereich; Georgia-Überschriften, Arial-Informationstexte, weiche Rundungen. Italienische Wochentagslabels und automatische HEUTE-Markierung wie auf der Homepage. Original-Logo jetzt von der in astro.config.mjs ausgewiesenen offiziellen Subdomain neu.due-fratelli-neuenhagen.de. Keine zusätzlichen Fotos; keine Änderung der übrigen ClubDisplay-Ansichten. Live-Sichtprüfung ausstehend.

## 0.4.28 – Due Fratelli: Reservierung und Webadresse
Webadresse deutlich größer in der Fußzeile der Restaurantfolie. Reservierungshinweis vor Ort, telefonisch oder online im bestehenden Kontaktfeld, zweisprachig. Webadresse bleibt für den Infomodus reiner Anzeigetext, ohne externe Navigation. Sonst unverändertes Layout. Visuelle Live-Prüfung ausstehend.

## 0.4.29 – Originale Pizza- und Pastafotos
Die beiden Wochenaktionskarten erhalten die Originalfotos aus WeeklyOffer.astro der Due-Fratelli-Homepage (gericht-pizza.jpg, gericht-pasta.jpg). Kompakte Bildspalte neben Tag, Gericht und Preis; heutige Aktion weiterhin hervorgehoben. Keine weiteren großen Fotos, übriges Layout unverändert. Live-Bildabruf und optische Prüfung stehen aus.

## 0.4.30 – Mehr Raum für Sonderöffnungszeiten
Rechte Weihnachtsspalte leicht verbreitert. Datumsangaben und Zeiten nebeneinander statt untereinander; 06.12. als separate, goldgerahmte Hinweisfläche mit hervorgehobener Reservierungszeit. Mobile Ansicht behält kompakte Umbrüche. Originalfarben, Fotos, Aktionen und Reservierungsinformationen bleiben erhalten. Screenshot des Nutzers zeigte v0.4.28; Änderung basiert auf aktuellem v0.4.29-Code. Optische Prüfung des neuen Live-Standes ausstehend.

## 0.4.31 – Restaurantfolie: Webadresse im Kopf
Homepage-Adresse zwischen Logo und Reservierungsfeld; auf schmalen Bildschirmen direkt darunter. Fußzeile mit Trattoria-am-NTC-Hinweis vollständig entfernt, sodass die drei Informationsspalten mehr Höhe erhalten. Übriges Layout unverändert. Visuelle Live-Prüfung ausstehend.

## 0.4.32 – TENNILO-Entwicklerhinweis im Footer
Auf beiden Domains dauerhaft Design & Entwicklung, Original-TENNILO-Wortmarke (lokale Kopie aus tennilo-website/public/assets/tennilo-logo.png, einfarbig weiß per CSS für dunklen Footer) und tennilo.de als Text ohne externe Navigation. Deutsch/Englisch. Bestehender Footer bleibt 30 px bzw. 24 px hoch; Release-Nummer und Quellenhinweis bleiben erhalten. Logo wird beim FTP-Upload mit verifiziert. Visuelle Kontrolle ausstehend.

## 0.4.33 – Restaurantfolie: intrinsische Höhenanpassung
Die bisherige feste Boxhöhe verdeckte überlaufende Karten. Jetzt wird die natürliche Höhe vor dem Strecken gemessen. Kompakte/tight-Layouts bei knapper Fläche; proportionale Skalierung nur falls nötig. Keine ausgeblendeten Inhalte; Bildladevorgänge lösen erneute Messung aus. Fester Header/Footer unverändert. Firefox-Geometrieprüfung separat.

## 0.4.34 – Produktseite aus der TENNILO-Demo
Im Kopfbereich von clubdisplay.tennilo.de führt ein dauerhaft sichtbarer Link zur ClubDisplay-Produktseite (DE/EN passend zur Sprache, neuer Tab). Auf dem NTC-Terminal bleibt der Link verborgen; Buchung und Kiosk-Funktionen unverändert.

## 0.5.0 – Administrationsbackend (erste Ausbaustufe, noch nicht live bestätigt)
Separates Admin-Portal https://clubdisplay.tennilo.de/admin/ für den Betreiber. SQLite-Vereinsprofile, Lizenztyp, Module, Sprache, Akzentfarbe und Folienwechsel; NTC und Demo als Konfigurationsentwürfe. Keine Verbindung zu bestehenden Displays, keine Buchungen, kein Vereinslogin. Ausschließlich manuelles Admin-Deployment über https://github.com/tennis-schiri/tennilo-clubdisplay/actions/workflows/deploy-admin.yml. Secrets TENNILO_ADMIN_PASSWORD (neues starkes Passwort, 16–72 Bytes, nicht der Kiosk-PIN) und TENNILO_ADMIN_STORAGE_DIR (existierendes beschreibbares, nicht öffentlich erreichbares privates Verzeichnis außerhalb sämtlicher Webroots, PHP PDO SQLite erforderlich) zusätzlich zu vorhandenen TENNILO_FTP-Secrets setzen. Speicherpfad und Backup beim Hoster prüfen. Kein automatischer Upload der Admin-Dateien auf das NTC-Terminal. Browser-Login, Speichern, Logout, Sperrung und Dauerhaftigkeit nach Upload testen. Logo-Uploads, Medien, Datenquellen und Live-Konfigurationsanbindung folgen separat.

## 0.5.1 – TENNILO → Verein → Bildschirm
Zentrale Kundenverwaltung und separate, durch TENNILO freischaltbare Vereinszugänge. Ein Verein kann mehrere Bildschirmprofile mit Betriebsart, Sprache, Modulen, Wechselzeit und Aktivstatus verwalten. Vereinszugänge sehen ausschließlich den eigenen Verein und können weder Lizenzen noch Zugangsdaten anderer Vereine ändern. Profile sind weiterhin Entwürfe; Geräteanbindung und Vereinsinhalte folgen. Vorhandenes TENNILO_ADMIN_PASSWORD wird weiterverwendet; kein neues Passwort-Secret. Privater SQLite-Speicher und manuelle Abnahme erforderlich.

## 0.5.2 – Gemeinsame Vereinsinhalte
Vereinslogo (PNG/JPEG/WebP, max. 2 MB, serverseitig als PNG neu kodiert; PHP GD erforderlich), Akzentfarbe und Begrüßungstext sowie redaktionelle Einträge für Nachrichten, Termine, Sponsoren und Gastronomie. Einträge mit Titel, Text, optionalem Zeitraum und HTTPS-Link, aktiv/inaktiv, bearbeitbar und löschbar. Logos liegen privat in SQLite und werden nur nach Login und Vereinsrechteprüfung angezeigt. Vereinsinhalte sind noch nicht an produktive Displays angebunden. Sponsorenbilder, strukturierte Gastronomiezeiten und externe Datenquellen folgen.

## 0.5.3 – Speicherpfad für den bestehenden ALL-INKL-FTP-Zugang
Ersetzt die Speicherpfad-Anleitung aus 0.5.0: Das Admin-Backend ermittelt den Pfad relativ zur Installation (clubdisplay-admin/ neben admin/). TENNILO_ADMIN_STORAGE_DIR wird nicht mehr gelesen. TENNILO_ADMIN_PASSWORD bleibt unverändert. Der manuelle Upload setzt zuerst Apache Require all denied in clubdisplay-admin/.htaccess und prüft per HTTPS eine harmlose Testdatei, den Ordner sowie die vorgesehenen SQLite-Dateien und die Freigabedatei. Erst nach HTTP 403 für sämtliche Prüfpfade wird das Backend freigeschaltet. Die Anwendung prüft den erwarteten Pfad, die Schutzdatei und die zum Deployment gehörende Freigabe vor Datenbankzugriff. Die Datenbank wird bei späteren Uploads nicht überschrieben. Der HTTP-Test bestätigt den geprüften Host zum Uploadzeitpunkt; bei Hosting- oder Alias-Änderungen erneut prüfen. PHP PDO SQLite, Schreibrechte und PHP GD für Logos bleiben erforderlich. Keine Änderung an NTC oder öffentlicher Demo; Live-Abnahme steht aus.

## 0.5.4 – Redaktionelle Medien
Je Nachricht, Termin, Sponsor oder Gastronomieeintrag ein Bild hochladen, ersetzen, ansehen oder entfernen. PNG/JPEG/WebP bis 2 MB und 3000 × 3000 Pixel, serverseitig PNG-Neukodierung, 50 MB redaktionelle Medien pro Verein. Bilder als BLOB im geschützten SQLite-Speicher, ausschließlich authentifizierte Vorschau mit Vereins- und Modulprüfung. Beim Löschen eines Eintrags wird das Bild ebenfalls gelöscht. Keine öffentliche Medienauslieferung, Display-Anbindung folgt. PHP GD erforderlich; Live-Tests ausstehend.

## 0.4.35 – Admin-Link in der Entwicklungsdemo
Kleiner Admin-Link im Footer von clubdisplay.tennilo.de öffnet /admin/ in einem neuen Tab. Auf dem NTC-Host und im Vollbild ausgeblendet. Keine Änderung am Passwortschutz.

## 0.4.36 / Admin 0.5.5 – Getrennter Vereinslogin
Produktseite und beide Display-Hosts verlinken ausschließlich den Vereinslogin /admin/?portal=club; NTC-Display mit zusätzlicher fester Vereinskennung verein=ntc93. Link im Display-Footer nur außerhalb des Vollbilds. Betreiberlogin /admin/ bleibt separat, eigene Session-Cookies, Betreiberpasswort wird am Vereinsportal nicht als Betreiberzugang akzeptiert. Vereinsrechte weiterhin serverseitig. NTC-Zugang muss durch TENNILO freigeschaltet sein. Noch keine Live-Anbindung der Inhaltsprofile.

## Admin 0.5.6 – Strukturierte Gastronomie
Pro Verein mit Gastronomiemodul: Name, Telefon, Website, Online-Reservierungslink, Reservierung vor Ort/telefonisch, Hinweise, reguläre Wochenöffnungszeiten mit bis zu zwei Zeitfenstern je Tag (auch über Mitternacht), datumsbezogene Sonderöffnungszeiten und wiederkehrende Wochenangebote mit optionalem Gültigkeitszeitraum und Preis. Neue SQLite-Tabelle; bestehende redaktionelle Restaurant-Einträge und Bilder bleiben bestehen. Bis zu 40 Sondertermine und 40 Angebote; zusätzliche Eingabezeilen nach Speichern. Keine automatische Veröffentlichung auf Displays, keine echte Reservierung, keine vorbefüllten NTC-Daten. Live-Abnahme ausstehend.


## Admin 0.6.0–0.6.2 – Verwaltete Displays und Betriebsverwaltung

- Zentraler Betreiber- und Vereinslogin mit getrennten Sitzungen. Das Betreiberpasswort bleibt im vorhandenen GitHub-Secret; bestehende Betreiber-Sitzungen werden beim Deployment durch den neu generierten Hash ungültig.
- Pro Bildschirm: eigene Sprache, Module, Intervall, Modus und Vorschau. Geräteschlüssel werden zufällig erzeugt, nur als SHA-256-Hash dauerhaft gespeichert, sind einzeln widerrufbar und erscheinen nach Ausgabe genau einmal. Die Geräteadresse enthält den Schlüssel im URL-Fragment; nicht weitergeben. Schlüssel wird über HTTPS im JSON-POST übertragen, nicht als Query-Parameter.
- Verwalteter Player: neuer separater Einstieg, aktualisiert freigegebene Inhalte etwa einmal pro Minute, berücksichtigt aktive Anzeigezeiträume, kommende Kalendertermine, Sonderöffnungszeiten und Tagesangebote, rendert Bilddateien über geschützte Abrufe, paginiert längere Inhalte. Bei Verbindungsfehlern werden Daten nur kurz im RAM gehalten; nach etwa drei Minuten ohne erfolgreichen Abruf Offline-Hinweis, bei 403 sofort gesperrt. Für dauerhaften Betrieb Browser-/OS-Kioskmodus und Autostart konfigurieren; Browser-Vollbild allein ist kein Sicherheitsmechanismus.
- Datenquellen: öffentliche nuLiga-clubMeetings-URL, WordPress-Posts-REST, The Events Calendar REST, öffentliche nicht wiederkehrende ICS-Termine (keine RRULE-Expansion), Bright Sky / DWD-Wetter mit Koordinaten, vorhandene NTC-Feeds. Externe Quellen werden durch TENNILO freigegeben; Vereinsadmin kann nicht eigenmächtig einen freigegebenen Endpunkt ändern. HTTPS, öffentliche IPv4-DNS-Auflösung mit IP-Pinning, keine Redirects oder privaten Netze, begrenzte Antwortgröße/Timeout, Cache. Nur öffentliche Daten ohne Zugangsschlüssel; Anbieterfreigaben und konkrete Datenqualität je Kunde prüfen. Quellenprüfung im Admin.
- PLUS (interne Kennung INTERACTIVE): ausdrücklich freigegebener externer eBuSy-Lite-Terminallink; NTC optional vorhandener terminal.php-Einstieg. BASIC (interne Kennung INFO) und Vorschau haben keine Buchungsaktion. Keine allgemeine Live-Belegungs-API, keine Buchungsdaten im Admin, kein automatisierter Anbieter-Login; Freigabe und Eignung des externen Terminals müssen je Verein geprüft werden.
- Betrieb: Online-Status aus letztem Kontakt (180 Sekunden), Geräteschlüssel erneuern/widerrufen, Vertragsstatus und Bildschirmkontingent (Standard: 1 gekoppeltes Profil je Verein; weitere Profile bleiben Entwürfe), interne Abrechnung mit vereinbarten Beträgen, Netto-/Brutto-Basis, Intervall, Rechnungsreferenz und Zahlungsstatus; CSV-Export nur für TENNILO. Keine automatisch ausgestellten Rechnungen, kein Zahlungsdienst und keine automatische Mahnung. Änderungsprotokoll der letzten 100 sichtbaren Einträge, auf max. 5000 begrenzt. Kein Fernzugriff auf das Betriebssystem des Geräts.
- Backup: Betreiber kann konsistente SQLite-Sicherung herunterladen. Geschützte Datei clubdisplay-admin/backup-admin.php ist nur im CLI-Modus nutzbar. Für täglichen Host-Cron: PHP-CLI mit vollständigem Skriptpfad und einem bereits bestehenden privaten Ausgabeordner außerhalb sämtlicher Webroots aufrufen; 30 Tage lokale Rotation, Integritätsprüfung. Cron, externe verschlüsselte Sicherung und Restore-Prozess beim Hoster einrichten und prüfen. Keine automatischen Live-Wiederherstellungen.
- Migration: bestehende Datenbank bleibt erhalten; neue Tabellen über SQLite-Schemaversion 602. Bestehende NTC- und TENNILO-Displays werden nicht automatisch auf den neuen Player umgestellt. NTC-Datenquellen und Vertrags-/Geräteprofil zunächst im Admin freigeben; Gastro- und Medieninhalte prüfen/einpflegen; zuerst Vorschau, dann eigenes Testgerät, erst nach Abnahme Live-Wechsel.
- CI: .github/workflows/check-admin.yml prüft Alt- und Neufunktionen ohne Upload; isolierte echte HTTP-Anmeldungen, CSRF, Upload, Snapshot, Gerätewiderruf, Backup; separater Chromium-Test mit Desktop-/Mobil-Screenshots. Der manuelle Admin-Upload verlangt dieselben HTTP- und Browserprüfungen, Schutzordner-Proben, API-Sperrtests und Asset-Prüfung vor/nach Upload. Nur öffentliche Display-Dateien lösen weiterhin automatische Display-Uploads aus.
- Hosting: PHP 8.2+ (unterstützte Version), PDO SQLite, GD, DOM/XML, cURL, FTPS, HTTPS, Apache .htaccess-Schutz und ausreichend geschützter Speicher. Vor regulärem Verkauf: Testgerät 48–72 Stunden im Dauerbetrieb, Anbieter-/Datenschutzfreigaben, Backup-Wiederherstellung, Support-/Vertragsprozesse und Sicherheitsabnahme.

Links: Admin https://github.com/tennis-schiri/tennilo-clubdisplay/actions/workflows/deploy-admin.yml · Qualitätsprüfung https://github.com/tennis-schiri/tennilo-clubdisplay/actions/workflows/check-admin.yml.

## Display 0.4.37 – Vereinsadmin außerhalb des Kiosks
Der Vereinsadmin-Link wurde vollständig aus dem Footer beider öffentlichen Display-Versionen entfernt, auch außerhalb des Browser-Vollbilds. Der Vereinslogin auf der TENNILO-Produktseite und die direkten Admin-Adressen bleiben erhalten. Admin-PIN zur Vollbild-Freigabe unverändert.

## Admin 0.6.3 – Individuelle zusätzliche Bildschirme
Verwaltete Bildschirmprofile besitzen eine eigene Modulreihenfolge, eine optionale Begrüßung (leer = Vereinsbegrüßung) und optionale Anzeigezeit je Modul (leer = Profilstandard). Einzelne redaktionelle Inhalte einschließlich Bilder können für alle passenden Bildschirme oder eine explizite Auswahl innerhalb desselben Vereins freigegeben werden. Bestehende Einträge gelten weiterhin für alle passenden Bildschirme; neue Displays erhalten nur allgemeine Inhalte, nicht bereits gezielt zugewiesene. Externe automatische Feeds und strukturierte Gastronomiedaten werden über die Modulwahl gesteuert. Die Migration auf SQLite-Schema 603 ist additiv. Die klassischen NTC-/TENNILO-Displays bleiben unverändert; die Funktionen gelten für gekoppelte verwaltete Geräte und deren Vorschau.

## Produktnamen – BASIC und PLUS
Die öffentlichen Lizenznamen sind BASIC (19 €/Monat, 190 €/Jahr, Einrichtung 149 €) und PLUS (39 €/Monat, 390 €/Jahr, Einrichtung 299 €). Die Datenbank- und API-Kennungen INFO und INTERACTIVE bleiben absichtlich kompatibel; die Administration übersetzt diese in BASIC und PLUS. Zusätzliche Displays weiterhin 9 €/Monat bzw. 90 €/Jahr. Informationsmodus und interaktiver Modus sind weiterhin Funktionsbeschreibungen, keine Tarifnamen.

## Display 0.4.39 – Veranstaltungsbegrüßung
Für jeden Kalendereintrag mit gültigem Beginn und Ende erscheint eine eigene Begrüßungsfolie ab 30 Minuten vor Beginn bis zum angegebenen Ende. Mehrere gleichzeitig stattfindende Veranstaltungen und Heimspielbegrüßungen laufen gemeinsam in der Rotation. Die Folie enthält Titel, vollständiges Datum, Zeitraum und gegebenenfalls Veranstaltungsort; abgesagte oder zeitlich ungültige Einträge werden nicht begrüßt. Die Begrüßung endet automatisch, auch bei pausierter Folie. Kalenderdaten bleiben von der verfügbaren Datenquelle abhängig.

## Admin 0.6.4 – Veranstaltungsbegrüßung
Verwaltete Geräte zeigen die zusätzliche Begrüßungsfolie nur bei aktiviertem Kalendermodul und für freigegebene Kalenderfeeds mit gültigem Start- und Endzeitpunkt. WordPress, iCalendar und NTC-Feed liefern vorhandene Endzeiten mit. Redaktionelle Datumseinträge ohne Uhrzeit werden nicht als zeitgesteuerte Begrüßung interpretiert. Die lokale Zeitsteuerung endet unabhängig vom nächsten Serverabruf.

## SmartDisplay – public displays 0.4.51
The rotation automatically repeats today's home fixtures and currently scheduled events plus active event welcome slides once per cycle; NTC match welcomes appear exactly once per cycle per fixture. The public TENNILO demo retains its existing welcome priorities. Normal slides remain available. Season ordering: indoor first Oct 1–Apr 30, outdoor first May 1–Sep 30. Additional seasonal slides Dec 24–26, Dec 31 and Jan 1–6, local Europe/Berlin time. No private booking data, actual live-match status, automatic physical screen power control or weather alerts are inferred. Managed display settings are not changed by this release.

## Public display 0.4.53
Thursday–Sunday: weekend preview of Saturday/Sunday home fixtures and overlapping calendar events, five items per page. No preview when no entries are known. Individual Neuenhagen Open countdowns start 100 local calendar days before each event and expire when the welcome window starts 30 minutes before the scheduled beginning. No youth-training integration. Both slides use existing feeds and do not require manual event maintenance.

## Spielpartnerbörse (0.4.54 / 0.6.5)
The demo has fictional examples. The NTC board is initially disabled; activate it in the protected club admin. Invite codes are one-use, valid 48 hours and issued only after checking adult membership. Members submit structured requests or private interest via the smartphone form. The moderator must approve a listing; it expires after 14 days. Public feed and screens receive only a random reference and predefined categories, never private contact details. Contact mediation is performed by the club. Disable the board to delete open requests and invitations. NTC QR opens the invitation form; managed profiles require the partner_search module enabled. No direct messaging or automatic matching. Youth training is excluded.

## Spielpartnerbörse 0.4.58
QR-Code und Smartphone-Eingabe ohne Einladungscode. Nur anonyme Kategorien und Referenzen werden veröffentlicht. Auch bei leerer aktivierter Börse erscheint die QR-Folie. Kontaktanfragen werden separat an die Vereinsadministration gemeldet; Freigabe und Weiterleitung nur nach unabhängiger Prüfung beider Identitäten und der Empfängeradresse. eBuSy-Mitgliederabgleich ist perspektivisch vorgesehen, nicht aktiviert.

### Altersgruppen (0.4.60)
18+: reguläre manuelle Freigabe. 16–17: zusätzliche Jugendschutzprüfung. Unter 16: Einreichung ausschließlich durch Erziehungsberechtigte mit eigenen Kontaktdaten. Altersgruppen bleiben privat. Bei Beteiligung Minderjähriger ist die automatische Weiterleitung von Kontaktdaten serverseitig gesperrt; der Verein vermittelt geschützt und bestätigt den Abschluss. Bestehende Gesuche vor dieser Version wurden unter der bisherigen 18+-Bestätigung angenommen.

## NTC-Domain (0.4.61)
https://clubdisplay.ntc93.de/spielpartner/ und https://clubdisplay.ntc93.de/admin/ verwenden ein fest auf den NTC begrenztes HTTPS-Gateway zum zentralen Backend. Keine lokale Datenbank und kein Betreiberlogin auf der NTC-Domain. Vorhandene FTP-Zugänge genügen, PHP-cURL und ausgehendes HTTPS erforderlich. NTC-Portal in Vereinsfarben mit Vereinslogo; NTC-Absenderadresse gesucht@ntc93.de als From/Reply-To, tatsächliche Zustellung/DMARC-Ausrichtung und Hosting-Berechtigung separat prüfen. Kein SMTP-Passwort im Repository. Die zentrale Rate-Limitierung sieht bei Proxy-Anfragen die Gateway-IP; bei hoher gleichzeitiger Nutzung ist eine gemeinsame Begrenzung möglich. Bestehende Links auf der TENNILO-Domain bleiben funktionsfähig. NTC-Deploy prüft die Gateway-Routen vor Veröffentlichung des neuen QR-Codes.

## Spielpartner-Komplettprogramm 0.4.62
Neue Anfragen werden erst nach einer einmaligen 24h-E-Mail-Bestätigung dem Verein vorgelegt. Name und E-Mail Pflicht, Telefon freiwillig, LK-Bereich freiwillig (1–5, 6–10, 11–15, 16–20, 21–25). Nur strukturierte Spielwünsche und LK erscheinen öffentlich. Statusmails: Bestätigung, Eingang, Freigabe/Ablehnung, neue Kontaktanfrage, Eingang und Entscheidung der Kontaktanfrage, Vermittlung, Ablaufwarnung, Ablauf, Verlängerung und Rücknahme. Persönliche Links werden gehasht gespeichert und erfordern POST-Bestätigung. Verlängerung setzt Gesuch bis zur erneuten Freigabe auf pending. NTC-HTML-Design mit Textalternative. Wartungsworkflow stündlich (GitHub-Zeitplan kann verzögert werden); Mail-outbox mit Wiederholungen, maximal sieben Tage/acht Versuche, Versandstatus bedeutet Mailserverannahme, nicht Zustellung. Wartungsschlüssel aus bestehendem Admin-Secret zweckgebunden abgeleitet. Altdaten ohne verifizierte E-Mail erhalten keine neuen Mitglieder-Statusmails. Bestehende Jugend- und Identitätsprüfung bleibt obligatorisch.

## 0.4.63
Smartphone-Einstieg zeigt ausschließlich freigegebene anonyme Gesuche als Karten. Spielart/LK-Filter, eigener Gesuch-Button, Interesse pro Karte; getrennte Formulare. QR auf dem Kiosk ist reine scanbare Grafik ohne Link, Klick- oder Tastatur-Navigation. Freigabe, Datenschutz und E-Mail-Verifikation unverändert.

### NTC Formular-POST (26.11.2026)
Referrer-Policy strict-origin statt no-referrer, damit der Browser bei HTML-Formularen die eigene Origin beibehält, ohne persönliche URL-Token als Referrer zu übertragen. Alte offene Formulare mit Origin: null nur bei Sec-Fetch-Site: same-origin akzeptieren. Fremde Origins und Cross-Site-Fetch-Metadaten bleiben gesperrt. NTC-Deployment prüft echte POST-Routen mit absichtlich unvollständigen Formulardaten ohne E-Mail-Versand, inklusive negativem Cross-Site-Test. Browserregression prüft serverseitige Formularvalidierung.

## 0.4.66
NTC-ClubDisplay: jeder freigegebene Eintrag erhält einen lokal berechneten QR-Code (QR Model 2, Version 4-L) mit eigener öffentlicher Referenz und Direktlink zum passenden Interessenformular. Kein Klickziel, keine personenbezogenen Angaben im Code, keine Drittanbieter-Abfragen. Allgemeiner QR-Code zur anonymen Übersicht bleibt. Bei nicht mehr verfügbaren Referenzen erscheint die aktuelle Übersicht mit Hinweis. Fiktive Demo-Gesuche haben bewusst keine realen Kontaktlinks.

## 0.4.68
Mehrfachauswahl Wochentage und Tageszeiten als kanonische, kommaseparierte Auswahlschlüssel (bisherige Einzelauswahl bleibt kompatibel). Eigene Altersgruppe einmalig für Einzel/Training; weitere Altersgruppen für Doppel/Mixed. Gesuchte Altersgruppen mehrfach. Bei Beteiligung Minderjähriger greift die strengste Schutzstufe; konkrete Jugend-Altersangaben und Suchwünsche mit Jugendgruppen werden öffentlich durch 'Geschützte Vermittlung' ersetzt. Nur grobe Erwachsenen-Altersbereiche erscheinen nach Freigabe. Altgesuche ohne Alterswünsche bleiben funktionsfähig.

## 0.4.71
Geschützte Vereinsverwaltung in Übersicht, Einstellungen, Freigaben, aktive Gesuche, Kontaktvermittlung und E-Mail-Warteschlange gegliedert. Wiederholung ausstehender Statusmails auf Vereinskennung beschränkt. Verlängerung durch erneute Freigabe, keine Veröffentlichung ohne Prüfung. Öffentliche Smartphone-Ansicht: Altersgruppe bei eigenem Gesuch nur einmal erfassen, Altersprüfung daraus serverseitig ableiten; Tages-/Zeitfilter, Formularwerte bei Fehlern erhalten, sichtbare Versionsnummer. Upload prüft die tatsächlichen Eingabefelder auf TENNILO und NTC. Versandstatus bedeutet Annahme, keine Zustellbestätigung.

## 0.4.73 · MATCHBALL Newsletter
NTC-Neuigkeiten enthalten zusätzlich eine eigene Matchball-Kachel, aktuelle Ausgabe und Archiv (10/26, 09/26). Lesefassungen aus den vom Verein gelieferten PDFs, mit Quellseiten und eindeutigem Zusammenfassungshinweis. Keine öffentlichen Original-PDFs, Jugendfotos oder vereinsinternen Kontaktdaten; kein externer Browserwechsel. Die Kachel bleibt verfügbar, wenn der WordPress-Feed ausfällt. Neue Ausgaben werden zunächst redaktionell in matchballIssues (public/assets/app.js) ergänzt; ein automatischer PDF-Import ist noch nicht enthalten. In der TENNILO-Demo erscheinen keine echten NTC-Newsletter.

## 0.4.74 · MATCHBALL Verwaltung
Eigenständiger NTC-Bereich im geschützten Vereinsadmin: PDF-Originale bis 10 MB in der geschützten SQLite-Datenbank, maximal 60 Ausgaben/150 MB je Verein, Monatskennung, bis acht redaktionelle Themen, Vorschau, explizite Freigabe und Rücknahme. Änderungen speichern als Entwurf. Originale ausschließlich als authentifizierter Download; öffentlicher Feed enthält nur freigegebene Lesefassungen. Seed der September-/Oktober-Lesefassungen einmalig, ohne Originale. Display aktualisiert Feed jede Minute, keine alten statischen Fallbacks nach Rücknahme. Hosting muss PHP upload_max_filesize >=10 MB und post_max_size >=11 MB unterstützen. Kein automatischer PDF-Textimport. Ausschließlich NTC-Display integriert.

### Spielpartnerbörse: neutrale Gesuchprüfung
Benachrichtigungs-E-Mail enthält nur noch den Button „Gesuch ansehen“ (kein Entscheidungsschlüssel in der URL). Detailseite zeigt Spielwünsche, LK, Altersbereiche, private Kontaktdaten und E-Mail-Bestätigung sowie getrennte bestätigungspflichtige Freigabe-/Ablehnungsformulare. Alte Links öffnen ebenfalls neutral. Bestehende 48h-Einmal-Token und Jugendschutz bleiben erhalten.

## 0.4.75 · Original-PDF und WhatsApp-Communitys
MATCHBALL: Original-PDF nach separater, ausdrücklicher öffentlicher Freigabe direkt im eingebetteten Browser-PDF-Viewer anzeigen, ohne verpflichtende Lesefassung. Veröffentlichungsstatus und separate Freigabe werden bei jeder PDF-Bearbeitung zurückgesetzt. Private Originaldownloads bleiben authentifiziert. Alte Ausgaben ohne Original bleiben Lesefassungen. START zeigt die über das NTC-Backend hochgeladenen und ausdrücklich freigegebenen quadratischen QR-PNGs für Jugend und Aktive/Senioren; keine Einladungscodes im öffentlichen Git-Repo. Einladungen sind nach Freigabe über die öffentliche Anzeige abrufbar; Community-Admins müssen Beitritte kontrollieren. Keine Originaldateien automatisch aus Chat-Anhängen übernommen. Native PDF-Viewer-Funktion hängt vom eingesetzten Browser ab.

## 0.4.76
Gesuche mit getrennten, beschrifteten Feldern auf Display, Smartphone und Player. Fehlende LK-/Altersangaben explizit sichtbar. Alte Spielstärke-/LK-Angaben werden nicht nachträglich als eigene oder gesuchte Spielstärke umgedeutet. Formulare erfordern eine bewusste Spielart-/Spielstärke-Auswahl; widersprüchliche flexible und konkrete Zeit-/Tagesauswahl wird verständlich zurückgewiesen statt konkrete Angaben zu verwerfen. Keine Änderung an bestehenden Gesuchsdaten.

### MATCHBALL: Originale für vorhandene Ausgabemonate
Eigenständiger PDF-Upload legt neue Monate an oder ergänzt vorhandene Ausgaben ohne Überschreiben der Lesefassung. Austausch eines bereits gespeicherten Originals erfordert Bestätigung; nach jedem Upload erfolgt die öffentliche Freigabe erneut. HTTP-Regression testet Nachtrag zur Oktober-Ausgabe, Ersetzen und Freigabe.

## 0.4.77
Kompakte 2×2-Gesuchskarten mit zusammengefasster Alters-/Geschlechtszeile und kleinerem QR-Code. Freiwillige eigene Geschlechtsangabe (männlich/weiblich/divers), zusätzliche Gruppenangaben bei Doppel/Mixed und Wunschgeschlecht einschließlich egal. Unveränderte Altgesuche ohne Angaben; Jugendschutz unterdrückt öffentliche Geschlechtsangaben zu minderjährigen Suchenden und gesuchten Jugendgruppen. Speicherung, Prüfung und Smartphone-Ansicht erweitert.

### WhatsApp-QR-Upload
Originale quadratische PNGs (einschließlich 1-Bit-Schwarzweiß) werden ohne GD-Konvertierung übernommen. PNG-Signatur, Maße, Chunk-Längen/CRC und Abschluss werden geprüft, Metadaten entfernt. NTC-Gateway leitet PNG und PDF mit passenden MIME-Typen und Dateiendungen weiter. HTTP-Test verwendet ein künstliches 574×574-1-Bit-PNG ohne Einladungsdaten.

QR-Upload: PNG-Maße direkt aus IHDR gelesen, 128–2048 Pixel quadratisch, JPEG/WebP nach Möglichkeit serverseitig in PNG konvertiert. Fehlermeldungen enthalten erkanntes Bildformat und Abmessungen. QR-Inhalte bleiben außerhalb des Repositories.

## 0.4.78 · QR-Bildzuschnitte
QR-Bilder mit bis zu 10 % Seitenabweichung werden akzeptiert (128–2048 Pixel pro Seite, 2 MB). Originalpixel bleiben erhalten; START zentriert die Bilder mit weißem Scanrand. Regression prüft synthetische RGB-PNGs in den Maßen 510×510 und 516×522, ohne private Einladungsdaten im Repository. Hochformatige Screenshots bleiben ausgeschlossen.

## 0.4.80 · TENNILO-Demo
Startseite mit sechs Kacheln und zwei Demo-Community-QRs, fünf fiktive Spielpartnergesuche mit Alter/Geschlecht/LK und individuellen QR-Zielen, Beispielnewsletter mit zwei PDF-Ausgaben und Archiv, fiktiver Gastro-Partner mit Website-QR. Öffentliche QR-Ziele auf demo.php sind zustandslose Vorschauen ohne E-Mail, Speicherung oder echte WhatsApp-Einladung. Kalender auf fiktive Daten umgestellt. NTC-Daten bleiben getrennt. Geschütztes Verwaltungsbackend ist nicht öffentlich in der Demo enthalten.


## 0.4.93 – AutoUpdate (klassische NTC- und TENNILO-Displays)
Alle fünf Minuten wird die veröffentlichte Git-Commit-ID über release.json ohne Browsercache abgefragt. Die Veröffentlichung erfolgt am Ende des geprüften Display-Deployments. Bei abweichender ID wird die neue HTML-Seite zusätzlich geprüft. Aktualisierung ausschließlich im sichtbaren, unpausierten Infomodus nach mindestens 60 Sekunden ohne Interaktion; keine Aktualisierung in Buchungsansicht, Admin-Dialog oder bei fehlgeschlagenem Abruf. Bei erkanntem Update wird nach Erreichen des sicheren Zustands alle zehn Sekunden erneut geprüft. Website-Vollbild (Fullscreen API) blockiert automatische Navigation, da ein Neuladen dieses Vollbild verlassen kann. Für unbeaufsichtigten Betrieb Chrome auf Windows vollständig schließen und mit `chrome.exe --kiosk https://clubdisplay.ntc93.de/` (alternativ Browser-F11) starten; Website-Vollbild nicht zusätzlich aktivieren. Einmalig 0.4.93 manuell laden. Kiosk-Funktion vor Ort prüfen; keine Betriebssystem-Fernwartung, keine Änderungen am verwalteten Admin-Player.


## 0.4.95 – Wetter und Advent
Dezente, auf den Header begrenzte Wettereffekte verwenden den aktuellen Wetterzustand (nicht die Niederschlagswahrscheinlichkeit): Regen, Schnee, Schneeregen, Hagel, Gewitter ohne Blitze, Nebel, Wind, Sonne, Wolken und Sternenhimmel. Bei nicht aktuellen Daten keine Wetterdekoration; reduzierte Bewegung wird respektiert. Adventssonntage werden jährlich in Europe/Berlin berechnet, mit passender Kerzenzahl im Infomodus und festlichem Header. Weihnachten vom 24.–26.12. hat Vorrang. Silvester/Neujahr bleiben unverändert. Keine zusätzlichen Datenquellen und keine Änderung an Buchung, Navigation oder Kiosk-Update.


## 0.4.96 – Adventskerzen im Header und NTC-Geburtstag
Adventssonntage zeigen vier Kerzen mit passender Anzahl leuchtender Flammen in einer eigenen Header-Spalte. NTC erhält am 6. Dezember eine separate jährliche Geburtstagseite mit Gründungsdatum 06.12.1993 und berechnetem Vereinsalter; die Adventsseite und Headerkerzen bleiben am selben Tag erhalten. Keine Geburtstagseite in der TENNILO-Demo. Wettereffekte bleiben unverändert.


## 0.4.97 – NTC-Geburtstagsgruß
Am 6. Dezember erscheint zusätzlich ein eigener Header-Badge mit dynamischem Vereinsalter und Geburtstagsgruß. Die Adventskerzen behalten ihren Platz. Die Geburtstagsseite im Infomodus enthält einen ausführlicheren, zweisprachigen Dank an die Vereinsgemeinschaft. Keine NTC-Geburtstagsanzeige in der TENNILO-Demo.


## Paketdefinition 26.11.2026 – BASIC / PLUS
BASIC (INFO): automatische Infotafel ohne Bedienelemente, Sprache im Backend, Branding, Datum/Uhrzeit, aktuelles Wetter im Header, Punktspiele/Ergebnisse, Kalender, News, Sponsoren und Gastronomie mit regulären Öffnungszeiten; zentrale Verwaltung, Geräteprofile und Softwareupdates. PLUS (INTERACTIVE) enthält BASIC und zusätzlich Touch-Navigation, Sprachwechsel, Wetterdetails/Radar/Effekte, SmartDisplay (Begrüßungen mit dynamischem vereinsindividuellem Lageplan, Wochenende, Countdown, Vereinsgeburtstag, Feiertage, saisonale Rotation), Live-Belegung/Buchung nach Anbieter- und Datenschutzfreigabe, Spielpartnerbörse, Newsletter/PDF, Community-QRs, Gastro-Angebote/Sonderzeiten sowie den PIN-geschützten Platzwart-Modus mit Buchungsübersichten, Anwesenheitskontrolle und Monatsprotokoll, Platzsperren über das autorisierte Buchungsterminal und digitalem Platzwart-Buch (Meldung ohne Login, Freihand-Markierung, Aufgaben und Archiv). Zielumfang für Marktstart, nicht jede Pilotfunktion ist im verwalteten Player verfügbar. Preise unverändert: 19/39 EUR monatlich, 190/390 EUR jährlich, Einrichtung 149/299 EUR, Zusatzdisplay 9/90 EUR. Vereinseigenes Hosting Standard, betreutes Hosting separat nach Angebot. NTC bleibt PLUS-Referenzpilot. Serverseitige Modul- und Snapshot-Grenzen, BASIC ohne Bedienelemente, reguläre Gastrozeiten und Headerwetter umgesetzt; weitere PLUS-Player-Parität und AutoUpdate für verwaltete Geräte offen. PLUS-Lizenz kann auch passive INFO-Bildschirmprofile verwenden, ohne die PLUS-Inhaltsmodule zu verlieren.


## 0.5.0 – NTC-Pilot / Nachtmodus
NTC-Host: tägliche Ruhezeit 22:00–10:00 Europe/Berlin (inklusive Zeitumstellung). Beim Start in der Ruhezeit direkt dunkle Uhranzeige, sonst nach fünf Minuten ohne Bedienung. Berührung aktiviert das normale Menü; nach fünf Minuten Inaktivität wieder Nachtmodus. Um 10 Uhr normale Rotation und Aktualisierung. Laufendes Außenplatz-Buchungsterminal und Admin-Dialog werden nicht unterbrochen. Während Ruhezeit pausieren die Folienrotation, Wetteranimation und reguläre Datenabfragen, der Release-Check bleibt aktiv. Kein Ausschalten der Hardware oder Änderung der Monitorhelligkeit; öffentliche TENNILO-Demo und verwaltete Kundenplayer bleiben unverändert.

0.5.1: Ruhezeit richtet sich nach tatsächlicher Bedienung statt internen Ansichtswechseln. Ein offener Außenplatz-Buchungsiframe wird bei Inaktivität überblendet und beim Aufwecken unverändert weiter angezeigt; AutoUpdate bleibt während dieser Buchungsansicht gesperrt. Externe eBuSy-Sitzungsablaufzeiten sind davon unabhängig.


## 0.5.2 – NTC-Premiere
Am 06.12.2026 (Berliner Ortszeit) erscheint der manuelle Premiere-Button. Vorabtest auf dem NTC-Host mit `?premiere=1`. Acht Folien à 18 Sekunden, manuelle Navigation, Pause, Abbruch (auch Escape), Rückkehr zur normalen Rotation. Bedienungseinführung und Feedback auf der Startseite. Nach fünf Minuten ohne Eingabe wird auch eine pausierte Präsentation geschlossen. Feedback: `/feedback.php`; Verwaltung `/feedback.php?manage=1` mit vorhandenem NTC-Admin-PIN. Speicherung in der bereits HTTPS-geschützten privaten Geräteablage (SQLite), keine Namens- oder E-Mail-Felder, Löschfunktion und Bereinigung bei Zugriff nach 90 Tagen. Die reguläre öffentliche TENNILO-Demo bleibt unverändert.


## 0.5.3 – offizielles eBuSy-Buchungswidget (NTC)
Unter Plätze zusätzlich „Außenplätze · Online“ (offizielle `ebusy.api.js` / `ebusy.createBookingView`, Modul 1731, Offset 0, da der Wrapper keinen festen Header besitzt). Das PIN-Terminal bleibt Standard, die Hallenansicht Modul 3076 bleibt schreibgeschützt. Reguläre Anmeldung und verbindliche Buchung ausschließlich bei eBuSy; keine Terminal-Client-ID im Widget. Volle Höhe und Nachtmodus erhalten die laufende iframe-Instanz. Bei nicht erreichbarer Widget-API Hinweis und erneutes Laden; der PIN-Buchungsweg bleibt separat verfügbar. Anbieterfreigabe für clubdisplay.ntc93.de wurde vom Support bestätigt; echte Buchung und Login im Zielbrowser sind vor Ort zu prüfen. Keine Änderung der Live-Belegungs-API oder der öffentlichen Produktdemo.


## 0.5.4 – Widget-Domain (NTC)
Testweise offizielle eBuSy-Widget-Integration auf der eigenen eBuSy-Subdomain `cd-ebusy.ntc93.de` mit unveränderter Freiplatz-Modul-ID 1731. JavaScript und Content-Security-Policy ebenfalls auf diese Domain abgestimmt. PIN-Terminal, Hallenbelegung und Live-Daten-API bleiben unverändert. Freischaltung des Außenplatz-Widgets muss im realen Betrieb bestätigt werden.


## 0.5.5 – Intelligenter Ruhemodus (NTC)
Ersetzt 22–10 Uhr durch aktive Zeiten: Gastro Di–Fr 14–22, Sa/So 12–22, Mo geschlossen, Sonderzeiten 06.12.2026 (öffentliche Gastro ab 16), 24.12. geschlossen, 25./26.12. 12–22, 31.12./01.01. 14–22. Gemeinsame Zeitdefinition mit Gastroanzeige; Änderungen an Öffnungszeiten müssen dort gepflegt werden. Termine mit Clubhaus/Klubhaus/Vereinsheim/Clubhouse als Veranstaltungsort starten 30 Minuten vorher und enden zum hinterlegten Ende. Für den bestätigten NTC-Geburtstag wird die geschlossene Gastroveranstaltung bis etwa 16 berücksichtigt; bei nicht verfügbarem Kalender ist der bestätigte Beginn 11 Uhr als Ausfallreserve enthalten. Bei gültigem Kalender ohne Geburtstag wird kein Termin erfunden. Der Kalender wird beim Start und alle fünf Minuten auch im Ruhemodus abgefragt; übrige Datenabfragen bleiben pausiert, AutoUpdate bleibt aktiv. Anzeige nennt den nächsten geplanten Start. Touch, Fünf-Minuten-Rückkehr und Schutz bestehender Buchungsframes bleiben erhalten. Nur NTC, Zeitzone Europe/Berlin. Kein physisches Abschalten des Monitors.


## 0.5.7 – eBuSy-Modultyp und eigene Domain
Laut eBuSy-Support ist das Außenplatz-Widget unter `https://cd-ebusy.ntc93.de/embed/lite-module/1731` ohne zusätzliche Freischaltung verfügbar. Hallenbelegung bleibt `embed/court-module/3076` und schreibgeschützt. Widget-JavaScript, PIN-Terminal und beide Einbettungen verwenden die eigene HTTPS-Subdomain, um Browser-Anmeldeprobleme zu vermeiden. Die serverseitige Belegungs-API bleibt unverändert. Tatsächliche Anmeldung und verbindliche Buchung im Vereinsbrowser prüfen.


## 0.5.8 – eBuSy-Widget nutzt volle verfügbare Höhe
Der eingebettete eBuSy-Frame wird in der regulären und vergrößerten Buchungsansicht auf 100 % der jeweiligen Wrapper-Viewporthöhe gesetzt, auch wenn das Anbieter-JavaScript eine kleinere Inline-Höhe setzt. Keine zusätzlichen Leerflächen durch den Wrapper; die eBuSy-interne Scrollfunktion bleibt erhalten. Der Größenwechsel ersetzt die laufende Buchungssitzung nicht. Browserregression simuliert eine 70%-Anbieterhöhe und prüft beide Größen sowie Rückkehr zur Normalansicht. PIN-Terminal und Hallenbelegung unverändert.


## 0.5.9 – nuScore 2.0 Testzugang (NTC)
Unter Punktspiele ist ein experimenteller Demo-Zugang verfügbar. Er nutzt ausschließlich die aus älteren DTB-Anleitungen bekannte Demo-Domain und den für 2.0 abgeleiteten, noch nicht extern verifizierten Pfad. Keine echten Gamecodes oder PINs verwenden. Einbettung ausschließlich in einem bildschirmfüllenden Dialog innerhalb von ClubDisplay; keine separaten Fenster oder Tabs (ab 0.5.11). Die iframe-Sandbox erlaubt keine Popups oder Navigation des Hauptfensters. Zurück blendet das bestehende iframe aus und erhält es in derselben Seite. Automatische Updates sind bis zum ausdrücklichen Schließen der Testansicht blockiert; Informations- und Ruhemodus unterbrechen den offenen Dialog nicht. Keine Datenübernahme oder interne API; dauerhafte Speicherung und mehrere lokale Berichte sind in der echten Anbieteranwendung zu prüfen. Produktionsintegration noch nicht freigegeben.


## 0.5.12 – NTC eBuSy-PIN-Pilot
Admin-geschützter Test unter `/spielpartner/pin-test.php`, auch im NTC-Vereinsbackend verlinkt. Nur eigener Benutzername/PIN, Admin-PIN pro Test, CSRF, global zehn Versuche pro 15 Minuten, HTTPS, exakte Code-Prüfung mit führenden Nullen, archivierte Konten ausgeschlossen. Nur der dokumentierte GET `/general/person/by-username/{username}`; PINs niemals in URL, Rohantwort und personenbezogene Felder nicht gespeichert oder ausgegeben. Altersgruppe nur nach erfolgreichem Abgleich; Mitgliedsstatus und Freigabe zur Authentifizierung noch zu klären. Keine Änderung der bestehenden öffentlichen Spielpartnerbörse. Tests mit fiktiven Daten; echte API-Berechtigung erst durch autorisierten eigenen Test prüfen.


## 0.5.13 – PIN-Pilot Diagnose
Nach Admin-Freigabe differenzierte Diagnose für API-Fehler, fehlende Personen, Antwortformat, Archivstatus, fehlenden/leeren Code und exakten PIN-Abgleich. Keine Rohdaten, PIN-Werte oder API-Fehlertexte werden ausgegeben. Kein gelockerter Vergleich, keine zusätzliche Personenabfrage, unveränderte Rate-Limits und Zugriffsprüfung.


## 0.5.14 – Klassifizierung von eBuSy-API-Fehlern
Admin-PIN-Test unterscheidet feste Fehlerkategorien aus error/message, ohne Originaltexte, Codes oder personenbezogene Daten auszugeben. HTTP-200-Anwendungsfehler bleiben grundsätzlich gesperrt; auch leere, von null abweichende Fehlerwerte führen nicht zur Freigabe. Diagnose enthält nur Kategorie, Typ des Fehlerfelds, Vorhandensein des Antwortobjekts und UTC-Zeit für Support. Keine zusätzlichen API-Aufrufe.


## 0.5.15 – Alternative Personenabfragen im PIN-Pilot
Admin kann explizit Benutzername, Mitgliedsnummer oder Kundennummer wählen. Die dokumentierten nummernbasierten GET-Abfragen verlangen offset=0 und limit=2 und werden nur bei genau einem eindeutigen Treffer mit vollständigen benötigten Feldern zur PIN-Prüfung zugelassen. Kein Abruf von Mitgliederlisten, kein automatisches Durchprobieren von Kennungen, keine Ausgabe von Stammdaten. Mitgliedsstatus weiterhin nicht verifiziert; keine produktive Anmeldung.


## 0.5.16 – Personen-ID im Admin-PIN-Pilot
Voreinstellung Personen-ID (nicht Benutzer-ID) mit dokumentiertem GET `/general/person/by-id/{person_id}`. Nur positive numerische ID, Rückgabe-ID muss exakt übereinstimmen, bevor der PIN-Abgleich erfolgt. Keine zusätzlichen Abfragen, keine Lockerung von Admin-Freigabe, CSRF, Rate-Limit oder PIN-Prüfung. Produktive Mitgliederanmeldung weiterhin nicht aktiviert.


## 0.5.17 – Name + PIN im geschützten Test
Voreinstellung Vor- und Nachname. Die API dokumentiert keine direkte Namenssuche. Für den eigenen Admin-Test wird einmalig die eigene Personen-ID zusätzlich eingegeben, Name und PIN werden anhand der gelieferten Person geprüft. Nach Erfolg bleibt ausschließlich die bestätigte Name-ID-Zuordnung für 30 Minuten in der privaten PHP-Sitzung, danach erfordert der Test erneut die Zuordnung. Kein PIN, keine Stammdaten-Rohantwort und keine Mitgliederliste gespeichert. Produktionslösung benötigt eine geeignete autorisierte, PIN-freie Namenszuordnung oder offizielle Namenssuche; Mehrdeutigkeiten und Mitgliedschaft sind noch nicht gelöst.


## 0.5.18 – Namensverzeichnis und Live-Mitgliedschaftsprüfung (Admin-Pilot)
Kein Abruf vollständiger Personenlisten, da die API-Dokumentation keine PIN-freie Projektion garantiert. Admin-geschützter Sammelimport aus autorisierter, exakt dreispaltiger UTF-8-CSV Personen-ID;Vorname;Nachname (max. 5000, atomarer Ersatz, Löschung möglich). Nur Name und ID in bereits geschützter SQLite-Datenbank. Verzeichnis nach sieben Tagen nicht nutzbar bis Aktualisierung. Eindeutige Namenszuordnung führt zu einer gezielten Personenabfrage, doppelte Namen werden abgelehnt. Name und ID werden live geprüft, PIN nicht gespeichert. Modul-Metadaten über general/modules; bei erfolgreichem PIN-Abgleich und expliziter Modul-ID wird Mitgliedschaft per Personen-ID abgefragt, aktiv nur bei nicht archiviert, ACTIVE, consideredActive und gültigen Daten. Noch keine Produktiv-Anmeldung, keine automatische API-Synchronisierung der Namensliste; tatsächliches NTC-Modul und Berechtigungen müssen im Pilot bestätigt werden. Keine Weitergabe der Rohantwort oder Daten an TENNILO-Backend.


## Preisstruktur – 27.11.2026 (beschlossen für Marktstart, unverbindlich)
BASIC 19 €/Monat, 190 €/Jahr, Abo-Einrichtung 149 €, Kauf 699 €; PLUS 39 €/Monat, 390 €/Jahr, Abo-Einrichtung 299 €, Kauf 1.399 €. Kauflizenz inkl. Einrichtung und 24 Monate Updates/Support, unbefristetes Nutzungsrecht für erworbenen Softwarestand. Freiwillige Serviceverlängerung BASIC 99/179 € für 12/24 Monate, PLUS 199/359 €. Zusatzdisplay 9 €/Monat, 90 €/Jahr oder 249 € einmalig. Vereinseigenes Hosting Standard; betreutes Hosting, Hardware, Fremdlizenzen und individuelle Leistungen separat. Vertragsverwaltung unterstützt einmalige Kauflizenz als Abrechnungsintervall once; Preisreferenz im internen Backend und Serviceende über bisheriges Verlängerungsdatum. Keine Änderung vorhandener Verträge, keine automatische Preisberechnung, Rechnungsstellung oder Sperre bei Ablauf des Servicezeitraums. Versionierte Updateberechtigungen und Vertrags-/Sicherheitsupdate-Regelung vor Verkauf klären.


## 0.5.19 – Dynamischer Lageplan zur Mannschaftsbegrüßung (PLUS)
NTC-Pilot: schematische Draufsicht mit Außenplätzen 1–7, Clubhaus (ClubDisplay blickt auf Platz 3), Ballwand/Pavillon zwischen Platz 5 und 6 und rechts versetzter Halle hinter Platz 7. H2 links, H1 rechts, beide längs ausgerichtet; Halleneingang oben rechts. Zugewiesene Außen- und Hallenplätze in Limegrün, übrige in Sandrot, mit Richtungspfeilen zur Platzgruppe bzw. zum Halleneingang. Halle im Winter (Oktober–April) und bei expliziten Hallenbuchungen sichtbar. Nur bestätigte Platzzuordnungen; ohne Zuordnung keine Wegweisung. Die öffentliche PLUS-Demo demonstriert das Prinzip mit einer klar gekennzeichneten Beispielanlage und fiktiven Buchungen. BASIC enthält keine Mannschaftsbegrüßung oder dynamische Wegweisung. Individuelle Lagepläne werden pro Verein eingerichtet; kein universeller NTC-Plan für andere reale Vereine. Die Einbindung in den separat verwalteten Player und dessen Vereins-Konfigurationsoberfläche ist noch offen. NTC und TENNILO-Demo: automatische Veröffentlichung; Live-Abnahme am Zielgerät erforderlich.


## 0.5.20 – Vereinspremiere am 06.12.2026
Die NTC-Vollpräsentation enthält zwei zusätzliche Folien der tatsächlichen Mannschaftsbegrüßung mit dynamischem Lageplan: Sommer (Beispielplätze 2–4) und Winter (H1/H2, Eingang oben rechts). Beide ausdrücklich als fiktive Demonstration markiert; keine Änderung an Live-Begegnungen oder Buchungen. Insgesamt zehn Folien; Kurzanleitung bleibt vier Folien, Feedback bleibt separat. Premiere am 06.12. über die vorhandene Schaltfläche, Vorschau vorher per ?premiere=1. Browserregression für beide Saisonfolien, automatischen Ablauf und unveränderte Navigation.


## 0.5.21 – Punktspielstatus und neue Ergebnisse
Ab geplantem Beginn sechs Stunden als laufend, auch über Mitternacht. Ein vorhandenes Mannschaftsergebnis hat Vorrang und verschiebt die Begegnung sofort bei Datenaktualisierung in Ergebnisse. Nach sechs Stunden ohne Ergebnis: Beendet / Ergebnis offen, ausschließlich in Ergebnisse. NEU für 48 Stunden ab erstmals serverseitig beobachtetem Resultat, Zeitstempel im bestehenden nuLiga-Cache; historische Ergebnisse ohne bekannten Erfassungszeitpunkt konservativ ab Spielbeginn. Kein erneutes NEU bei Aktualisierung/Korrektur. Server-Cache fünf Minuten, Browserabruf jede Minute; Anzeige-Zeitgrenzen alle zehn Sekunden. Ergebnisfolie auch im PLUS-Infomodus. Demo mit fiktivem neuem und offenem Ergebnis. Kein tatsächlicher Live-Matchstatus von nuLiga angenommen.


## 0.5.22 – PLUS-Demo: vier parallele Verbandsspiele
Fiktive Begegnungen zur nächsten Viertelstunde: Herren 30 auf 1–3, Damen 40 auf 4–5, Herren 50 auf 6–7, Herren 60 in H1/H2. Alle vier erscheinen gleichzeitig unter Heimspiele; je Mannschaft eigene automatische Begrüßungsfolie mit identischem Beispiel-Lageplan, ausschließlich ihren zugewiesenen Plätzen und Richtungspfeilen. Die vollständige Beispielanlage einschließlich Halle bleibt in allen vier PLUS-Begrüßungen sichtbar, auch im Sommer. Fiktive Platzbelegung nutzt dieselben Zuordnungen für sechs Stunden. BASIC bleibt ohne Begrüßungs-/Lageplanfunktion, NTC-Live-Daten und saisonale NTC-Lageplanlogik unverändert. Tests für neun überschneidungsfreie Plätze, Hallenkennungen, Belegungsdaten und Hallenwegweisung.


## 0.5.23 – Mannschaftsbegrüßungen ohne Wiederholung
NTC und TENNILO PLUS nutzen dieselbe Regel: je aktiver Begegnung genau eine Mannschaftsbegrüßung pro vollständigem Infomodus-Umlauf, auch bei vier parallelen Spielen und doppelten Eingangsdaten. Die frühere zusätzliche TENNILO-Prioritätsfolie nach den Vereinsmeldungen entfällt. Veranstaltungsbegrüßungen und Spieltagsprioritäten bleiben unverändert. BASIC weiterhin ohne Mannschaftsbegrüßung.


## 0.5.24 – Manueller Ruhemodus in der TENNILO-PLUS-Demo
Die öffentliche PLUS-Demo erhält die Schaltfläche „Ruhemodus“ im Header. Schwarze Ruheansicht mit gedimmtem TENNILO- bzw. Vorschau-Vereinslogo, Berliner Uhrzeit und Datum, Aufwecken per Berührung/Klick oder Enter/Leertaste. Keine automatische Aktivierung, kein automatisches Aufwecken und keine NTC-Gastro-/Kalenderzeiten in der Demo. Nach Aufwecken Rückkehr ins Menü; nach Neuladen normaler Betrieb. BASIC ohne Schaltfläche. Automatischer NTC-Ruhemodus und Buchungssitzungsschutz bleiben unverändert. Browserregression für Start, Inaktivität, manuelles Aufwecken und BASIC-Abgrenzung.


## 0.5.25 – Einheitliche Ortskacheln für Termine
NTC und TENNILO: Termine in Kalender und Wochenendübersicht erhalten unmittelbar nach der Datumskachel eine gleich breite Ortsgrafik wie die Platzspalte der Punktspiele. Eigene gedämpfte Markenfarbe (NTC warmes Gelb/Oliv, TENNILO Petrol). Automatische SVG-Ortssymbole für Clubhaus, Anlage/Außenplätze, Halle, Gastronomie und sonstigen Ort aus dem vorhandenen Kalender-Ortsfeld (venue bzw. LOCATION). Bei fehlendem Ort neutrales Kalendersymbol, keine erfundene Ortsangabe. Bestehende Orts- und Zeitinformationen bleiben erhalten. Demo-Termine enthalten klar fiktive Ortsangaben. Gleiches Spaltenraster auch mobil; Tests für beide Systeme, Ortstypen und gemischte Wochenendkarten.


## 0.5.26 – Aktuelle Platzbelegung im Lageplan (PLUS)
Eine zusätzliche gemeinsame Infomodusfolie direkt nach der bestehenden Drei-Stunden-Belegungsübersicht: Lageplan mit Status aller Plätze und daneben die Buchungsnamen/-arten der aktuellen Berliner Stunde aus denselben freigegebenen eBuSy-Daten. Gebucht limegrün, nicht gebucht sandrot, teilbelegt gold, gesperrt grau, unbekannt dunkel gestrichelt. Keine Einzelbuchungsfolien und keine Wegweisungspfeile in dieser Gesamtansicht. Hallen im Winter bzw. bei Hallenbuchung oder Sperre, in TENNILO-Demo ganzjährig. Bestehende Mannschaftsbegrüßungen und Drei-Stunden-Raster unverändert. BASIC ohne diese Folie. Datenalter und Gerätefreigabe unverändert; keine Buchungsnamen bei fehlenden/veralteten Daten. Aktualisierung bei Stundenwechsel und Live-Datenabruf.


## 0.5.27 – Lageplan mit 15-Minuten-Vorschau und Navigation
NTC und TENNILO PLUS: H1/H2 ganzjährig im Belegungslageplan. Laufende Buchungen bleiben bis zum Ende sichtbar, kommende Buchungen erscheinen exakt 15 Minuten vorher (auch bei unterstündigen Starts und über die Stundengrenze) mit Startzeit, nur kommende Belegung blau markiert. Bestehende Infomodusfolie zusätzlich über „Lageplan“ in Navigation direkt aufrufbar. Infomodus-Schaltfläche kompakt als Symbol mit zugänglicher Beschriftung. Automatische Aktualisierung auch bei manuell geöffnetem Lageplan. BASIC unverändert. Tests für Zeitgrenzen, Hallenplätze und Startzeiten.


## 0.5.28 – Platzwart-Modus (PLUS / NTC)
Werkzeug-Symbol im Header öffnet PIN-Dialog, maximal fünf Minuten feste Freigabe (kein Verlängern durch Bedienung), manuell beendbar; Rückkehr zum Infomodus, iframe entfernt. NTC: vorhandene Admin-PIN oder optionale eigene sechs- bis zwanzigstellige `NTC_CARETAKER_PIN` als GitHub Actions Secret. PIN-Prüfung serverseitig, fünf Versuche pro fünf Minuten, kurzlebige zufällige Token (nur Hash serverseitig), vorhandene Vereinsnetz-/Gerätefreigabe. Geschützte eBuSy-Daten: aktuell laufende und nächste Buchung je Außen-/Hallenplatz, chronologisch, aus vorhandenen Abrufen (bis zu sieben Tage). Öffentlicher Feed bleibt drei Stunden. Anwesenheitsmarkierung nur für laufende, nicht gesperrte Buchungen, Bestätigung und Rückgängig-Funktion; serverseitig gegen aktuellen Cache geprüft, SQLite-Protokoll in geschütztem devices-private, Zeit/Platz/Name/Status/Rolle, 90 Tage (Bereinigung bei API-Zugriff), letzte 100 Einträge sichtbar. Keine automatische Sanktion oder Buchungsänderung. Platzsperre über reguläres eBuSy-Außenplatz-PIN-Terminal; eBuSy-Rechte weiterhin nötig. Keine Garantie über eBuSy-interne Sitzungsdauer. TENNILO-Demo: PIN 123456, fiktive Buchungen, Markierungen nur lokal im Browser, Sperrzugang simuliert; BASIC unverändert. 


## 0.5.29 – Platzwart-Login und Monatsprotokoll
Platzwart-Werkzeug-Symbol ganz rechts im Header, kein Navigationseintrag (BASIC unverändert). Nur NTC: automatisches Nicht-anwesend-Protokoll des abgeschlossenen Kalendermonats (Zeitzone Europe/Berlin) am 1. des Folgemonats um 07:17 UTC; tägliche Wiederholung bis zum 7. nur falls noch nicht erfolgreich an Maildienst übergeben. Empfänger fest sportwart@ntc93.de; Absender vorhandene Vereinsmail gesucht@ntc93.de. Auch Nullmeldung, nur weiterhin als abwesend markierte Buchungen, kein Versand korrigierter Markierungen. Private Daten bleiben auf NTC-Server; Workflow erhält nur Versandstatus, keinen Bericht. Monatsversand geschützt per HMAC aus vorhandenem NTC_ADMIN_PASSWORD (mindestens 16 Zeichen), separate Versandtabelle, kein neuer PIN für Mailversand. Versand per PHP mail(), Annahme durch Maildienst ist keine Zustellgarantie. Erster regulärer Lauf 1.12.2026. Tests mit simuliertem Mailversand und Monatsgrenzen. Separate Platzwart-PIN weiterhin NTC_CARETAKER_PIN.


## 0.5.30 – Digitales Platzwart-Buch
NTC und TENNILO PLUS: öffentliche Startmenü-Kachel ohne PIN. Außenplätze 1–7, Hallen H1/H2, Clubhaus, Anlage oder sonstiger Ort; sechs Mehrfachauswahl-Kategorien, Freitext, optionaler Name. Schematische Tennisplatz-Draufsicht mit Finger-/Maus-Freihandmarkierungen, mehreren Stellen, Rückgängig und Löschen. Keine hochgeladenen Bilder oder rohes SVG; nur validierte Koordinaten. NTC speichert Meldungen serverseitig im bestehenden geschützten SQLite-Speicher; öffentliche API erlaubt ausschließlich neue Meldungen, keine Einsicht/Änderung. Rate-Limits, Größenlimits, Duplikatschutz. Platzwart-/Admin-PIN: offene Meldungen mit Skizze und Zeitstempel oben im Modus, abhaken mit Bestätigung; erledigte Meldungen in Archiv (90 Tage), offene bleiben bis Abschluss. Keine automatische Platzsperre. TENNILO-Demo nur Browser-Speicher. BASIC unverändert. Eingabe-Dialog verhindert automatische Rotation/Ruhemodus/Update während der Eingabe, räumt sich nach drei Minuten Inaktivität auf. Monatliches Nicht-anwesend-Protokoll bleibt getrennt; SQLite-Monatsgrenzenvergleich korrigiert.


## 0.5.31 – Hallenansicht und Platzwart-Vollansicht
NTC: eBuSy-Hallenbelegung wie Außenbuchung auf volle Höhe umschaltbar, ohne Neuladen des Iframes; Eingabeschild, inert und pointer-events:none entfernt. Scrollen und Navigieren in der Belegungsansicht möglich. Weiterhin isoliertes credentialless Embed ohne Formular-/Popup-Freigabe; Browser ohne credentialless erhalten strengere Sandbox ohne same-origin. Hallenansicht kehrt nach fünf Minuten statt einer Minute ohne erfasste Interaktion zurück (iframe-Eingaben sind cross-origin). NTC und TENNILO PLUS: Platzwart-Modus und PIN-Eingabe ersetzen die normale Oberfläche vollständig unter dem unveränderten Header. Normale Navigation, Footer und Infobereich ausgeblendet, übrige Header-Aktionen gesperrt; Werkzeug-Symbol und Beenden schließen den Modus. Vollflächige scrollbare Aufgaben-/Buchungsansicht, eBuSy-Terminal nutzt Resthöhe. Bestehende feste serverseitige Fünf-Minuten-Freigabe bleibt; PIN-Eingabe ohne Anmeldung schließt ebenfalls nach fünf Minuten. BASIC unverändert.


## 0.5.32 – Orientierung im Platzwart-Buch
Zwei dezente Bänke links und rechts am unteren Netzende ausschließlich in der Einzelplatz-Skizze der Schadensmeldung und ihrer Darstellung im geschützten Platzwart-Modus. Bestehende Zeichenkoordinaten, Lageplan, Teambegrüßung und Belegungsübersicht unverändert. Browserregression der Hallenansicht an neue Scroll-/Vollhöhenfunktion angepasst.


## 0.5.33 – Platzwart-Modus im normalen ClubDisplay-Seitenraster
NTC und TENNILO PLUS: gleiche feste Bildschirmaufteilung (Header, Inhaltsbereich, eigene untere Navigation, Footer), eigener dunkelvioletter Farbton mit warmem Gold als Akzent. Startkacheln und sieben Navigationspunkte: Start, aktuell, nächste, Meldungen (offen/erledigt), Sperren, Protokoll, Beenden. Keine Scrollfläche im ClubDisplay; dynamische Seitenaufteilung nach tatsächlicher verfügbarer Höhe, bei übergroßen Einzelmeldungen passgenaue Skalierung. Externes eBuSy-Terminal behält seine eigene Bedienung. Fünf-Minuten-PIN-Sitzung, Meldungs-/Buchungsdaten, Abhaken und Protokoll unverändert. Browserregression für Navigation, Seitenwechsel, Meldungsabschluss, Mobilansicht und Zeitablauf.


## 0.5.34 – Einheitliches Platzwart-Design
Aktuelle und kommende Buchungen als normale Fixture-Karten: breites goldenes Datum-/Zeitfeld mit deutlich größeren Beginn-/Endzeiten, eigener Platzstreifen mit Tennisplatzsymbol, Buchungsname und Kategorie sowie separate Status-/Aktionsspalte. Auf kleinen Displays Zeiten untereinander. Normale Kacheln mit Pfeilen, Tabs und Seitensteuerung. Durchgängige violett-goldene Farbwelt für Header, Footer, Navigation, Karten, Buttons, PIN-Feld und Meldungen; explizite Überschreibung der NTC-spezifischen Standardfarben nur im PW-Modus. Vereinslogo, Schadenskizze und externe eBuSy-Oberfläche unverändert. Kein Scrollen des ClubDisplay; automatische Seitenaufteilung bleibt. Browserprüfung für Zeitgröße und Farbkonsistenz.


## 0.5.35 – Nächste Buchungen auf einer Seite
PW-Modus (NTC/TENNILO PLUS): feste 3×3-Übersicht aller neun Plätze 1–7/H1/H2, keine Seitennavigation oder Scrollleiste. Chronologisch nach nächstem bekannten Beginn, Plätze ohne bekannte Folgebuchung am Ende, fehlende Daten nicht als frei interpretieren. Beginn/Ende, Datum, Platz, Buchungsart und Name weiterhin sichtbar. Kompakte Mobilansicht. Aktuelle Buchungen und übrige PW-Seiten unverändert; Header-/Nav-/Footer-Farbpriorität korrigiert.


## 0.5.36 – Einheitliche Wegweisung in Wer spielt wo?
NTC/TENNILO PLUS: Buchungsliste links, Lageplan rechts wie bei der Mannschaftsbegrüßung. Einzelne laufende und bevorstehende Buchungen (15-Minuten-Vorschau) anklickbar, Markierung und Wegpfeile ausschließlich zum ausgewählten Platz; Halleneingang und H1/H2 separat angezeigt. Erneutes Antippen hebt die Auswahl auf; beim Seitenwechsel bzw. Wegfall der Buchung zurücksetzen. Klick aus dem Infomodus öffnet die feste interaktive Ansicht. Belegungsfarben bleiben erhalten; Sperren und unbekannte Daten sind nicht als Buchungen auswählbar. Tests für Außen-/Hallenweg, veraltete Daten, Layout und Auswahl. PW-Modus unverändert.


## 0.5.37 – ClubDisplay-Produktvorstellung
NTC und TENNILO PLUS: eine Werbefolie je Infomodus-Umlauf ausschließlich bei bestätigten, nicht abgesagten Heimspielen ohne Ergebnis von 30 Minuten vor Start bis maximal sechs Stunden danach. Keine Werbung bei Auswärtsspielen, veralteter/unverfügbarer Spielquelle oder außerhalb des Zeitfensters. QR-Code lokal erzeugt für https://tennilo.de/. Footer-Logo öffnet dieselbe Produktfolie und drei weitere Seiten zu BASIC, PLUS und Platzwart-Modul; Blättern, Schließen, Escape und Rückkehr nach 60 Sekunden Inaktivität. Keine externe Navigation oder automatische Werbung im normalen Bedienmodus. Ruhemodus und Auto-Update während der Produktvorstellung pausiert. BASIC-Demo bleibt bedienungsfrei. NTC-Pilot und Demo teilen die gleichen Produktseiten; Demo zeigt fiktive Begegnungen.


## 0.5.38 – eBuSy-Hallenansicht: Ressourcen und Buchungsabruf
Die experimentelle credentialless-Einbettung sowie die browserabhängige opaque-origin-Sandbox entfallen. Hallenmodul 3076 erhält in allen Browsern allow-scripts und allow-same-origin, normale Cookie-/Ressourcenverarbeitung und origin-referrer wie beim offiziellen Widget. Formulare, Popups und Top-Navigation bleiben sandboxseitig gesperrt; keine Terminal-Client-ID und keine neue Buchungsberechtigung. Scrollen, Refresh und Vollhöhenumschaltung unverändert. Browser-Test simuliert sitzungsgebundenen Buchungsabruf und SVG-Grafik statt rein statischer Seite. Die reale eBuSy-Ansicht und Berechtigungen müssen im Zielbrowser geprüft werden; die Sandbox ersetzt keine anbieterseitige Read-only-Freigabe.


## 0.5.39 – Einheitliche eBuSy-Onlinebuchung
NTC: Normalmodus startet direkt in der offiziellen Außenplatz-Onlinebuchung (Modul 1731), beschriftet „Außenplätze buchen“. Die PIN-Terminal-Registerkarte und deren Lade-/Fallbackpfad entfallen aus der normalen Oberfläche; Hallenbelegung bleibt separat unverändert. Platzwart-Modus nutzt unter Sperren dasselbe offizielle Widget, automatisch in voller verfügbarer Höhe, umschaltbar ohne iframe-Neuladen. Header, Countdown und PW-Navigation bleiben erreichbar; bei voller Höhe entfällt der Footer. eBuSy-Anmeldung und Rechte weiterhin beim Anbieter; ClubDisplay-PIN gewährt keine eBuSy-Sperrberechtigung. Bestehende serverseitige Terminalkonfiguration unverändert, aber nicht mehr über die Anzeige aufgerufen. TENNILO-Demo simuliert weiterhin. Tests an zwei Buchungsansichten und PW-Höhenumschaltung angepasst.


## 0.5.40 – Responsive TENNILO-Demo
BASIC und PLUS auf kleinen, kurzen und hochformatigen Viewports im normalen vertikal scrollbaren Browserlayout statt einer bis zur Unlesbarkeit verkleinerten Kioskfolie. Navigation und Header umbrechbar, mindestens 44px hohe primäre Touch-Elemente, Lageplan und Listen untereinander, Wetteransichten mit allen Karten und Platzwart-Listen ohne höhenbasierte Seitenteilung. Produktdialog und Schadensformular passen sich der verfügbaren Breite an. Große Querformat-Displays behalten die bisherige feste Kioskansicht; die NTC-Pilotoberfläche bleibt unverändert. Keine Änderung der Buchungs- oder Berechtigungslogik.

## 0.5.41 – Zwischenstände und Nachholtermine
Explizit unterbrochene Punktspiele und veröffentlichte Zwischenstände bleiben von Endergebnissen getrennt; auch 0:0 ist bei bestätigter Unterbrechung möglich. Ergebnisansicht zeigt Zwischenstand, Status und bestätigte Fortsetzung, bei fehlendem Termin „Noch offen“. Klick auf Matches lädt veröffentlichte Einzel/Doppel inklusive unvollständiger Sätze und offener Matches; Matchpunkte werden gegen den Mannschaftsstand geprüft. Fehlende Berichtslinks werden ausschließlich über eindeutig zugeordnete NTC-Matchcenter-Daten ergänzt. Keine frei erfundenen Nachholtermine; Demo enthält fiktives Beispiel.

## 0.5.43 – Dezente Ergebnisfarben
Ausschließlich das Ergebnisfeld abgeschlossener Punktspiele erhält einen zurückhaltenden grünen (Sieg) oder roten (Niederlage) Hintergrund aus Sicht des eigenen Vereins, auch bei Auswärtsspielen. Unentschieden und offene Ergebnisse behalten ihr neutrales Design; Zwischenstände bleiben goldfarben. Gilt für interaktive und automatische Ergebnisansichten in NTC und TENNILO.

## 0.5.44 – Einheitliche Punktspielkarten
NEU, Zwischenstand, Matchlink und Nachholtermin werden innerhalb der vorhandenen Kartenhöhe dargestellt. Ergebnis- und Metadatenfelder sind größenbegrenzt; Datum, Mannschaften und Plätze bestimmen die Kartenhöhe. Browsertest vergleicht identische Begegnungen mit und ohne Zusatzangaben auf Desktop, Tablet und Smartphone. Kalender- und Platzwartkarten bleiben unberührt.

## 0.5.45 – Mannschaftstabellen im Normalmodus
Punktspiele > Tabellen: kompakte saisonbezogene Mannschaftsübersicht, mit Gruppen-Overlay (vollständige Tabelle und Spielplan aller Vereine) und verschachteltem Spielbericht. NTC nutzt das vorhandene teams.json und ausschließlich die dort referenzierten offiziellen nuLiga-Gruppen. Berichte werden gegen die veröffentlichten Matchpunkte geprüft. TENNILO-Demo nutzt ausschließlich fiktive Daten. Infomodus unverändert.

## 0.5.46 – Heimspiel-Priorität in der Tabellenübersicht
Im Normalmodus stehen aktuell angesetzte, noch nicht abgeschlossene Heimspiele im Tabellenreiter oben und erhalten eine dezente grüne Markierung. Zuordnung über veröffentlichte Spielberichts-ID bzw. eindeutig zugeordnete Mannschaft; Zeitfenster nach Spielplan ab Beginn bis maximal sechs Stunden, keine Auswärtsspiele oder abgesagten/unterbrochenen Begegnungen ohne Fortsetzung. Infomodus unverändert.

## 0.5.47 – Kompakte Mannschaftskacheln
Die Tabellenübersicht im Normalmodus nutzt den Aufbau der NTC-Mannschaftsübersicht: Name, Gruppe, darunter zwei Kennzahlen für Tabellenplatz und Punkte. Fünf Kacheln je Zeile auf großen Displays, vier auf kleineren Desktopansichten und zwei bis drei auf kleinen Displays. Heimspielmarkierung ohne Höhenänderung, Seitenteilung nach vollständigen Rasterzeilen. Overlays und Infomodus unverändert.

## 0.5.48 – NTC-Vorführmodus am 06.12.2026
10–16 Uhr (Berlin) erscheint „Demo starten“ neben der vorhandenen Premiere. Kein automatischer Start; manuelles Beenden über feste Leiste. Vorabtest mit `?demo-vorschau=1`. Separater, gekennzeichneter NTC-Demobrowser im Overlay, automatische Infoseiten und direkte Szenenauswahl; echte Live-Anwendung bleibt unangetastet. Alle schreibenden Demoaktionen sind lokal simuliert (Platzwart-PIN 123456), echte API-Aufrufe aus dem Demoframe blockiert außer lesendem Wetter. Keine Live-Buchungen, Sperren, Schadensmeldungen oder nuScore-Übermittlungen. Beim Beenden wird der Demoframe zerstört und der normale Infomodus aktualisiert. Der tatsächliche Wetterdienst kann vorübergehend ausfallen.

## 0.5.50 – Eindeutige Demo-Infoseiten
Die öffentliche TENNILO-Produktdemo zeigt jede kanonische Infoseite nur einmal je Umlauf. Prioritätsaliasse für Heimspiele, Kalender und Veranstaltungsbegrüßungen entfallen; einzelne Mannschaftsbegrüßungen, unterschiedliche Übersichtsseiten und die situationsabhängige Produktwerbung bleiben erhalten. NTC-Live-Rotation unverändert. Regressionstest für beide Betriebsarten.

## 0.5.51 – Anzeigezeiten für NTC und TENNILO-Demo
Im jeweiligen Vereinsprofil unter „Infomodus – Anzeigezeiten (Live-Display)“: 12 Sekunden Standard, 5–120 Sekunden, optionale individuelle Folientypen; leere Felder erben den Standard. Einheitliche Dauer löscht Ausnahmen. Eigenständige Profile für die öffentlichen Displays, gekoppelte Player bleiben unverändert. Nur die Zeiten sind öffentlich lesbar; Schreibzugriff über vorhandene Anmeldung, Vereins-Scope und CSRF. Abruf jede Minute, letzter gültiger Stand bei Ausfall. Der separate NTC-Vorführmodus bleibt bei seinem festen Demo-Standard.

## 0.5.52 – Fiktive TENNILO-Beispielanlage
Öffentliche TENNILO-Demo: dynamische Draufsicht nach dem gewählten Entwurf, 8 offene Sandplätze (1–8), Traglufthalle (9–10), feste Halle (11–14), Clubhaus, Tenniswand, Parkplatz und Wege. ClubDisplay am linken Eingangsbereich, Blickrichtung Platz 9. Interne Hallen-IDs H1–H4 werden für die Demo als 11–14 angezeigt. Buchungsdaten, Mannschaftszuordnung, simulierte Buchung, Platzwartübersicht und Schadensmeldungen auf die 14 Plätze erweitert. NTC und Bad Saarow unverändert. Wege sind schematisch und fiktiv.

## 0.5.53 – PIN-Eingabe ohne Tastatur
Platzwartmodus (NTC, TENNILO PLUS und NTC-Vorführung): fest eingebautes Ziffernfeld 0–9, Löschen, Rücktaste und Freischalten. PIN bleibt maskiert, physische Tastatureingabe weiterhin möglich; kein neuer PIN, keine Änderung an serverseitiger Anmeldung, Versuchslimit oder fünfminütiger Sitzung. Browserprüfung nutzt das Ziffernfeld statt Tastatureingabe.

## 0.5.54 – Bildschirmtastatur im digitalen Platzwartbuch
Antippen von Beschreibung oder freiwilligem Namen öffnet eine eigene Touch-Tastatur mit deutscher QWERTZ-Belegung, Umlauten, Umschaltung Groß/Klein, Zahlen/Sonderzeichen, Leerzeichen, Zeilenumbruch (Beschreibung) und Rücktaste. Eingabe wird erst über „Übernehmen“ in das Formular kopiert. Abbrechen, Schließen und Leerlauf-Timeout verwerfen den offenen Entwurf; Skizze und Kategorien bleiben beim Texteingeben erhalten. Physische Tastatur bleibt nutzbar. Keine Änderung der Melde-API oder Berechtigungen. Browser-Regressionsprüfung für beide Felder, Umlaut, Zahlen, Korrektur und Abbruch.

## 0.5.55 – Responsive Mannschaftsübersicht
Die allgemeine Einspaltenregel der mobilen Demo gilt nicht mehr für Mannschaftstabellen. Deren eigenes Raster bleibt mit 5/4/3/2 Spalten (1 bis 320 px) wirksam. Die bestehende Browserprüfung kontrolliert die Spaltenzahl, gleichmäßige Kachelhöhen und horizontales Überlaufen. Keine Änderungen an Buchungen oder Anmeldung.

## 0.5.56 – Vollhöhenansicht mit automatischer Rückkehr
NTC-Buchungsansicht: maximiertes eBuSy-Widget und maximierte Hallenbelegung kehren nach 60 Sekunden ohne erkannte Aktivität in den normalen Infomodus zurück. Vollhöhe wird dabei zurückgesetzt. Restzeit und Verlängern-Schaltfläche sind im erweiterten Kopf sichtbar. Die gleichursprüngliche Widget-Hülle meldet eigene Eingaben sowie Fokuswechsel in das externe Widget; der Browser erlaubt keinen vollständigen Zugriff auf Eingaben im fremden eBuSy-iframe. Normale, nicht maximierte Buchungsansicht und geschützter Platzwartmodus behalten die bisherige Logik. Browserprüfung für beide Vollhöhenansichten und Verlängerung.

## 0.5.57 – Testkorrekturen und Vorführmodus
Eindeutige Auswahl der Platzwart-Navigation im Premiere-Browsertest; isolierter Expansionstest bildet die echte Aktivitätsuhr und die 60-/15-Sekunden-Anzeige ab. Auch der NTC-Vorführmodus zeigt die Verlängerungsmöglichkeit in voller Höhe. Keine Änderung der Live-PINs oder Ruhezeiten.

## 0.5.58 – Sichtbarer Vollhöhen-Countdown
Die Vollhöhen-CSS-Regel blendet den Verlängern-Knopf nicht mehr aus; der Vorführmodus nutzt dieselbe Klasse für den Vollhöhen-Schalter wie die Live-Ansicht.

## 0.5.59 – NTC-Ruhemodus am 06.12.2026
Einmalige, ausdrücklich festgelegte Aktivzeit 10:00–16:00 Uhr (Europe/Berlin), danach reguläre Gastronomie-Aktivzeit 16:00–22:00 Uhr. Unabhängig von Kalendereinträgen, deren Verfügbarkeit und der Vorführung. Der Ruhebildschirm nennt 10:00 als nächste Aktivzeit. Die Vorführung bleibt manuell. Tests prüfen 09:59:59/10:00:00, Kalender verfügbar/nicht verfügbar und den Übergang in die regulären Zeiten. Gastronomie-Öffnungszeiten unverändert.


## 0.5.90 – Platzwartbuch-Details, Fotos und Lost & Found (PLUS)
- Öffentliche Meldungsdetailansicht (Ort, Kategorien, Meldungszeit, Status, freigegebene Skizze, anonymisierte Schadensbereiche, freigegebene Beschreibung und Bilder). Bestehende Beschreibungen bleiben intern; neue Texte nur bei ausdrücklich gesetzter Freigabe. Meldername nie öffentlich. Erledigte Meldungen bleiben wie bisher 14 Tage öffentlich, intern 90 Tage.
- Pro offener Meldung eigener QR-Code mit serverseitig gehashtem zufälligem Upload-Token, 15 Minuten gültig. Maximal fünf Bilder einschließlich noch ungeprüfter Bilder; Transaktion gegen parallele Überschreitung. Smartphone-Upload ohne Konto, JPEG/PNG/WebP (max. 6 MB, 16 MP pro Bild), serverseitige JPEG-Neukodierung bis 1600 Pixel und 450 kB, ohne EXIF. Keine Originaldateien oder öffentlichen Speicherverzeichnisse; geschützte SQLite-Datenbank. HEIC nicht nativ unterstützt. Freigabe/Löschung im PIN-geschützten Platzwartmodus, Bilder erst nach Freigabe öffentlich. Uploads für erledigte Meldungen gesperrt. Bereinigung bei Zugriff.
- Lost & Found: letzte Startkachel (achte bei aktiver Spielpartnerbörse), eigener Navigationseintrag in Clubhaus und Halle, Filter Gefunden/Vermisst. Smartphone-QR für neue Meldung inkl. optionalem Foto. Moderation vor Veröffentlichung, Freigabe der Fotos separat, Abholung/Erledigung archiviert, Löschen. Keine Kontaktdatenfelder oder automatische Zuordnung. Fund-/Suchmeldungen nach 90 Tagen archiviert; Archiv nach weiteren 30 Tagen gelöscht. Eigentumsnachweis und Übergabe durch den Verein. Abgabeorte Vereinsbüro, Clubhaus, Platzwart vor Ort organisatorisch prüfen.
- Bestehende PIN-Sitzung, Vereinsnetz-/Gerätefreigabe und geschütztes Verzeichnis werden weiterverwendet; kein neues Secret. Eingabe- und Speicherlimits, Herkunftsprüfung, zufällige IDs, keine Roh-IP in Meldungen. TENNILO PLUS und NTC-Vorführung mit fiktiven lokal simulierten Fundstücken, Fotovorschau und Moderation ohne Live-Requests; Demo-Fotos und neue Fundmeldungen bleiben in der laufenden Browserinstanz. BASIC unverändert.
- CI: PHP-Funktionstests und Chromium-Test mit simulierten Antworten; Deployment prüft GD auf dem Zielhost und anonymen Zugriff. Tatsächlicher Smartphone-Upload und Moderation müssen im NTC vor Ort abgenommen werden.

## 0.5.91 – Platzwart-/Adminbereich
Der bisherige Platzwart-Modus heißt in der Oberfläche und Produktbeschreibung jetzt Platzwart-/Adminbereich (EN: Caretaker / admin area). Der Bereich umfasst auch Lost & Found. PINs, Rollen, Sitzungsdauer, Schnittstellen und bestehendes separates Admin-Backend bleiben unverändert.

## 0.5.93 – Fotos bereits beim Erfassen einer neuen Schadensmeldung
Der QR-Code erscheint ausschließlich im Formular vor dem Absenden. Fotos werden privat unter der zufälligen Entwurfs-ID vorgemerkt und durch Speicherung der Meldung mit derselben ID zugeordnet. Bestehende Meldungen sind nur noch lesbar. Das Speichern sperrt den Upload-Link sofort; Abbruch löscht Entwurfsbilder, abgelaufene Entwürfe werden beim nächsten Zugriff bereinigt. Der Zähler aktualisiert sich alle drei Sekunden. Freigabe, Fünf-Bilder-Grenze und 15-Minuten-Token bleiben unverändert. Demo-Fotos werden lokal im Entwurf ausgewählt.

## 0.5.95
Lost & Found bleibt als Startkachel verfügbar; der zusätzliche Eintrag in der unteren Navigation entfällt im Clubhaus und in der Halle. Verwaltung unverändert.

## 0.5.98 – NTC-Premiere am 6. Dezember 2026
Die Vollpräsentation umfasst jetzt 14 Folien à 18 Sekunden (4:12 Minuten): zusätzlich Hallenterminal/nuScore, digitales Platzwart-Buch mit QR-Fotoupload vor dem Speichern und privater Fotovorschau, Lost & Found sowie PIN-geschützter Platzwart-/Adminbereich. Kurzanleitung bleibt vier Folien; Zeitfenster und regulärer Betrieb unverändert. In der isolierten interaktiven NTC-Vorführung stehen Fundbüro und Fotoupload als Szenen zur Auswahl. Der Beispiel-QR enthält nur Demo-Text und keine echte Upload-Adresse; Fotos werden lokal ausgewählt und als Vorschau angezeigt. Keine Live-Schreibzugriffe.

## 0.5.99 – Verständliche AutoUpdate-Sperren und verlässlicher Wiederanlauf
Der Footer nennt den konkreten Grund eines wartenden Updates (z. B. Website-Vollbild, nuScore, Buchung, Premiere, Demo, Dialog, Bedienpause oder unvollständige Veröffentlichung). Bereits erkannte Updates aktualisieren diesen Status auch bei gesperrtem Zustand alle zehn Sekunden und starten automatisch, sobald die Sperre aufgehoben ist. Die tatsächliche Benutzeraktivität wird getrennt von automatischen Ansichtswechseln erfasst. Nach 60 Sekunden Inaktivität können auch sichere reine Anzeigeansichten aktualisiert werden (Hallenbelegung erst nach fünf Minuten). Keine Unterbrechung einer Buchung, nuScore-Sitzung, Präsentation oder eines offenen Dialogs. Website-Vollbild bleibt bewusst geschützt: Browser-Kiosk/F11 verwenden. Die neue Update-Logik muss bei einem bisher blockierten Gerät einmal geladen werden.

## 0.6.02 – Abschluss der NTC-Premiere
Im normalen NTC-Betrieb sind die sichtbaren Schaltflächen „Premiere“ und „Demo starten“ nicht mehr vorhanden. Die versteckte Vorführung neben der Versionsnummer bleibt verfügbar; beide Präsentationsfunktionen bleiben auch über die ausdrücklichen Vorschauparameter `?premiere=1` bzw. `?demo-vorschau=1` erreichbar. Kurzanleitung, Feedback, Geburtstag, Advent, regulärer Zeitplan und öffentliche TENNILO-Demo bleiben unverändert. Der isolierte Geburtstagstest lädt den Header-Helfer nicht mehr doppelt.

## 0.6.03 – Manuelles Softwareupdate
Nach PIN-Freigabe im NTC-Platzwart-/Adminbereich steht in der Übersicht „Software aktualisieren“ zur Verfügung. Nach Bestätigung wird die veröffentlichte Release-ID und die dazugehörige HTML-Version geprüft; bei neuer Version wird die aktuelle Display-Adresse neu geladen (inkl. Hallenprofil), bei gleicher Version erscheint eine Statusmeldung. Die automatische Wartezeit und Website-Vollbild-Sperre werden bei diesem ausdrücklich bestätigten Vorgang umgangen, mit Warnung vor Verlust des Website-Vollbilds. Aktive Buchungsframes, nuScore, offene Dialoge, laufende Admin-Aktionen und abgelaufene PIN-Sitzungen blockieren weiterhin. Keine Live-Update-Schaltfläche in Beispieldemos. Mannschaftstabellen-Browsertest misst nach Resize nur noch verbundene, gerenderte DOM-Elemente; alle Spalten- und Höhenprüfungen bleiben erhalten.

## 0.6.04 – NTC-News mit Beitragsbildern
Die drei aktuellen NTC-News zeigen jeweils genau ein randloses Originalbild oben in der Kachel (Hauptbild, sonst erstes zulässiges Artikel-/Galeriebild). Ohne Bild oder bei Ladefehler bleibt der Text lesbar. Betrifft Clubhaus und Halle, Info- und Touch-Ansicht. Vollständige Artikel, Matchball und öffentliche TENNILO-Demo unverändert. Serverfilter für zugelassene NTC-Bildquellen bleiben bestehen.


## 0.6.05 – NTC-HallenDisplay und gemeinsame Vorführung (8. Dezember 2026)

- Einheitliche Startkacheln, Hallenbelegungsplan mit Smartphone-QR-Code und schreibgeschützter Anzeige.
- 60 Sekunden Inaktivität bis Infomodus in regulären Ansichten; Update-Prüfung mit angeglichenem Zeitlimit.
- Beide NTC-Profile verwenden F11 bzw. Browser-Kiosk statt Website-Vollbild.
- Versteckte Demo auf beiden Displays mit getrennten Clubhaus- und Hallenansichten, isolierten Beispieldaten, Demo-QR und nuScore-Simulation.
- Automatisierte Tests an beide Profile und neue Demo-Verzweigung angepasst. Footer-Version für diese zusammengefasste Veröffentlichung auf v0.6.05 erhöht.
