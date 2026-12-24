export const MODULE_LABELS = {
  allgemein: 'Allgemein',
  grades: 'Noten',
  planning: 'Planung',
  seatplan: 'Sitzplan',
  'name-learning': 'Namen',
  groups: 'Gruppen',
  'random-picker': 'Picker',
  'work-phase': 'Arbeitsphase',
  qr: 'QR',
  nachschreiber: 'Nachschreiber',
};

const MODULE_PRACTICE_TIPS = {
  allgemein: 'Notiere wichtige Speicherorte und prüfe Änderungen bewusst, bevor du den Arbeitsstand weiterverwendest.',
  grades: 'Arbeite bei personenbezogenen Noten möglichst in einer geschützten Ansicht und prüfe Änderungen direkt im betroffenen Kurs.',
  planning: 'Halte Informationen an der passenden Stunde fest, damit sie bei Rückblick, Vertretung und Anschlussplanung verständlich bleiben.',
  seatplan: 'Ein Vorschlag ist ein Ausgangspunkt: Prüfe ihn immer gegen die aktuelle pädagogische Situation und speichere bewährte Varianten.',
  'name-learning': 'Nutze nur abgesprochene Porträts und korrigiere unklare Zuordnungen, bevor du mit einer Übungsrunde startest.',
  groups: 'Kontrolliere Vorschläge vor dem Einsatz und halte nur die Bedingungen fest, die für die Lerngruppe wirklich hilfreich sind.',
  'random-picker': 'Mache Auswahlbedingungen transparent, damit Zufall und mögliche Gewichtungen für die Lerngruppe nachvollziehbar bleiben.',
  'work-phase': 'Stimme sichtbare Zeit- und Lautstärkehilfen mit der Lerngruppe ab und passe sie an die konkrete Unterrichtssituation an.',
  qr: 'Prüfe erzeugte oder gelesene Inhalte, bevor du sie veröffentlichst oder einen darin enthaltenen Link öffnest.',
  nachschreiber: 'Ein Vorschlag ist noch keine Zusage: Kläre die Aufsicht, bevor du den Termin weitergibst.',
};

function article(id, module, title, summary, keywords, sections, options = {}) {
  const guidance = ARTICLE_GUIDANCE[id] || {};
  const tags = options.tags || ARTICLE_TAGS[id] || [];
  const enrichedSections = sections.length >= 3
    ? sections
    : [...sections, { title: 'Praxis-Tipp', text: MODULE_PRACTICE_TIPS[module] }];
  return {
    id,
    module,
    title,
    summary,
    keywords,
    tags: [...new Set(tags)].slice(0, 5),
    visualId: options.visualId || module,
    sections: enrichedSections,
    steps: options.steps || guidance.steps || [],
    relatedArticleIds: options.relatedArticleIds || guidance.relatedArticleIds || [],
  };
}

const ARTICLE_GUIDANCE = {
  'data-backup': {
    steps: ['Datenbankdatei verbinden und den Speicherort notieren.', 'Einen Backup-Ordner auswählen, der regelmäßig gesichert wird.', 'Nach wichtigen Änderungen eine aktuelle Sicherung im Backup-Ordner prüfen.'],
    relatedArticleIds: ['grades-protection', 'settings-theme'],
  },
  'settings-theme': {
    steps: ['Den gewünschten Bereich über die Modulreiter öffnen.', 'In den Einstellungen Darstellung oder Bedienung anpassen.', 'Die Änderung prüfen; sie gilt direkt für die passende Ansicht oder die gesamte App.'],
    relatedArticleIds: ['data-backup', 'planning-week'],
  },
  'grades-start': {
    steps: ['Im Notenbereich einen neuen Kurs anlegen und benennen.', 'Jahrgangsstufe und weitere Kursangaben kontrollieren.', 'Lernende hinzufügen oder eine vorhandene Liste übernehmen.'],
    relatedArticleIds: ['grades-entry', 'grades-protection', 'name-learning-practice'],
  },
  'grades-entry': {
    steps: ['Im gewünschten Kurs eine neue Leistung öffnen.', 'Titel, Bewertungsart und Gewichtung festlegen.', 'Punkte oder Noten eintragen und die Übersicht vor dem Speichern prüfen.'],
    relatedArticleIds: ['grades-start', 'grades-protection'],
  },
  'grades-protection': {
    steps: ['Notenbereich nur bei Bedarf entsperren.', 'Bei einer Unterbrechung wieder sperren.', 'Vor umfangreichen Änderungen Datenbank und Sicherung prüfen.'],
    relatedArticleIds: ['data-backup', 'grades-start'],
  },
  'planning-week': {
    steps: ['Die gewünschte Kalenderwoche öffnen.', 'Eine Stunde des passenden Kurses auswählen.', 'Inhalte, Material und Notizen dokumentieren und den Verlauf prüfen.'],
    relatedArticleIds: ['planning-series', 'seatplan-create'],
  },
  'planning-series': {
    steps: ['Kurs, Wochentag und Unterrichtsstunde für die Serie festlegen.', 'Den Zeitraum und mögliche Ausnahmen prüfen.', 'Ferien, Feiertage und Sondertage in den Einstellungen ergänzen.'],
    relatedArticleIds: ['planning-week', 'data-backup'],
  },
  'seatplan-create': {
    steps: ['Kurs oder Lerngruppe auswählen.', 'Raumstruktur und Plätze anlegen.', 'Lernende platzieren, den Plan prüfen und eine Variante speichern.'],
    relatedArticleIds: ['seatplan-suggestions', 'grades-start'],
  },
  'seatplan-suggestions': {
    steps: ['Passende Kriterien für die Lerngruppe auswählen.', 'Einen Vorschlag erzeugen.', 'Das Ergebnis pädagogisch prüfen, bei Bedarf manuell ändern und speichern.'],
    relatedArticleIds: ['seatplan-create', 'groups-create'],
  },
  'name-learning-practice': {
    steps: ['Im Notenbereich Lernende und Fotos vervollständigen.', 'Im Modul „Namen“ einen oder mehrere Kurse auswählen.', 'Fällige oder zufällige Karten starten und Antworten als gewusst oder unsicher markieren.'],
    relatedArticleIds: ['grades-start', 'random-picker'],
  },
  'groups-create': {
    steps: ['Lerngruppe importieren oder erfassen.', 'Minimale und maximale Gruppengröße festlegen.', 'Bedingungen ergänzen, Vorschlag prüfen und bei Bedarf anpassen.'],
    relatedArticleIds: ['seatplan-suggestions', 'random-picker'],
  },
  'random-picker': {
    steps: ['Verfügbare Namen und ihre Gewichtungen kontrollieren.', 'Die Auswahl starten.', 'Das Ergebnis nennen und die Verfügbarkeit für die nächste Auswahl bei Bedarf anpassen.'],
    relatedArticleIds: ['groups-create', 'name-learning-practice'],
  },
  'work-phase': {
    steps: ['Arbeitsauftrag und Dauer eintragen.', 'Timer starten und die Anzeige für die Lerngruppe prüfen.', 'Bei Bedarf die Lautstärkeampel transparent aktivieren und die Arbeitsphase beenden.'],
    relatedArticleIds: ['random-picker'],
  },
  qr: {
    steps: ['Link oder Text eingeben beziehungsweise eine Bildquelle auswählen.', 'QR-Code erzeugen oder auslesen.', 'Ergebnis kontrollieren, bevor es geteilt oder ein Link geöffnet wird.'],
    relatedArticleIds: ['qr-create-share', 'qr-image-scan'],
  },
  'database-setup': {
    steps: ['In den Einstellungen den Bereich für Daten öffnen.', 'Eine Datenbankdatei auswählen oder neu anlegen.', 'Speicherort bestätigen und anschließend eine Sicherung einrichten.'],
    relatedArticleIds: ['data-backup', 'data-import-export'],
  },
  'data-import-export': {
    steps: ['Das passende Import- oder Exportformat auswählen.', 'Datei oder Zielordner bewusst wählen.', 'Das Ergebnis öffnen und Stichproben auf Vollständigkeit prüfen.'],
    relatedArticleIds: ['database-setup', 'data-backup'],
  },
  'grades-structure': {
    steps: ['Den gewünschten Kurs öffnen.', 'Bewertungsbereiche, Gewichtungen und Skalen festlegen.', 'Eine Beispielbewertung prüfen, bevor echte Leistungen eingetragen werden.'],
    relatedArticleIds: ['grades-entry', 'grades-reports'],
  },
  'grades-reports': {
    steps: ['Kurs und gewünschten Zeitraum auswählen.', 'Übersicht auf fehlende oder auffällige Werte prüfen.', 'Ansicht drucken oder die benötigten Werte verantwortungsvoll übertragen.'],
    relatedArticleIds: ['grades-entry', 'grades-protection'],
  },
  'planning-courses': {
    steps: ['Kurs öffnen oder einen neuen Kurs anlegen.', 'Bezeichnung und Unterrichtszuordnung kontrollieren.', 'Kursserie oder einzelne Termine passend einrichten.'],
    relatedArticleIds: ['planning-series', 'planning-week'],
  },
  'planning-content': {
    steps: ['Die betreffende Unterrichtsstunde öffnen.', 'Inhalt, Material und Aufgaben erfassen.', 'Nach der Stunde Verlauf und nächste Schritte ergänzen.'],
    relatedArticleIds: ['planning-week', 'planning-archive'],
  },
  'planning-archive': {
    steps: ['Abgeschlossene Inhalte oder alte Kurse auswählen.', 'Vor dem Archivieren Verlauf und Daten prüfen.', 'Archiv öffnen, wenn ältere Informationen benötigt werden.'],
    relatedArticleIds: ['planning-content', 'data-backup'],
  },
  'seatplan-room': {
    steps: ['Rastergröße und Raumform auswählen.', 'Sitzplätze, Zweiertische und Lehrkraftposition festlegen.', 'Das leere Raster kontrollieren, bevor Lernende platziert werden.'],
    relatedArticleIds: ['seatplan-create', 'seatplan-print'],
  },
  'seatplan-print': {
    steps: ['Den gespeicherten Sitzplan laden.', 'Perspektive und Druckansicht kontrollieren.', 'Druck starten oder eine geprüfte Variante für später speichern.'],
    relatedArticleIds: ['seatplan-create', 'seatplan-room'],
  },
  'name-learning-photos': {
    steps: ['Im Notenbereich die passende Kursliste öffnen.', 'Porträts für die Lernenden ergänzen oder korrigieren.', 'Zum Modul „Namen“ wechseln und die Karteikartenansicht prüfen.'],
    relatedArticleIds: ['grades-start', 'name-learning-practice'],
  },
  'name-learning-modes': {
    steps: ['Einen oder mehrere Kurse auswählen.', 'Fällige oder zufällige Karten als Übungsmodus starten.', 'Nach der Antwort gewusst oder unsicher wählen und die nächste Karte öffnen.'],
    relatedArticleIds: ['name-learning-practice', 'name-learning-photos'],
  },
  'groups-import': {
    steps: ['Namensliste importieren oder eine Vorlage verwenden.', 'Namen und freie Lernende kontrollieren.', 'Gruppengrößen festlegen, bevor ein Vorschlag berechnet wird.'],
    relatedArticleIds: ['groups-create', 'groups-edit'],
  },
  'groups-edit': {
    steps: ['Einen vorhandenen Vorschlag öffnen.', 'Lernende per Drag-and-drop oder über die Gruppenaktionen verschieben.', 'Gruppen sperren, Themen ergänzen und die geprüfte Einteilung speichern.'],
    relatedArticleIds: ['groups-create', 'groups-import'],
  },
  'picker-conditions': {
    steps: ['Gemeinsame Namensliste und Auswahlbedingungen öffnen.', 'Verfügbare Namen und Gewichtungen kontrollieren.', 'Auf Wunsch ausgewählte Namen nach der Ziehung automatisch deaktivieren.'],
    relatedArticleIds: ['random-picker', 'picker-storage'],
  },
  'picker-storage': {
    steps: ['Den aktuellen Pickerstand prüfen.', 'Speichern wählen und einen eindeutigen Namen vergeben.', 'Gespeicherten Stand später laden und die Auswahlbedingungen kontrollieren.'],
    relatedArticleIds: ['random-picker', 'picker-conditions'],
  },
  'work-phase-timer': {
    steps: ['Arbeitsauftrag und Dauer festlegen.', 'Zwischenwarnungen, Endsignal und Sekundenanzeige nach Bedarf einstellen.', 'Timer starten und Restzeit sowie Endzeit im Blick behalten.'],
    relatedArticleIds: ['work-phase', 'work-phase-monitor'],
  },
  'work-phase-monitor': {
    steps: ['Ampelschwellen und optionale Warntöne einstellen.', 'Lautstärkeüberwachung mit transparenter Absprache starten.', 'Ampelfarben beobachten, Überwachung beenden und bei Bedarf die Präsentationsansicht nutzen.'],
    relatedArticleIds: ['work-phase', 'work-phase-timer'],
  },
  'qr-create-share': {
    steps: ['Generator öffnen und Link oder Text eingeben.', 'QR-Code erzeugen und den Ziel-Link kontrollieren.', 'Code herunterladen oder als Bild kopieren.'],
    relatedArticleIds: ['qr', 'qr-image-scan'],
  },
  'qr-image-scan': {
    steps: ['Decoder öffnen und eine Bilddatei auswählen oder ein Bild einfügen.', 'Gelesenen Inhalt prüfen.', 'Ergebnis kopieren oder einen Link erst nach Kontrolle öffnen.'],
    relatedArticleIds: ['qr', 'qr-camera'],
  },
  'qr-camera': {
    steps: ['Decoder öffnen und Kamerazugriff bewusst erlauben.', 'QR-Code ruhig und gut beleuchtet in das Kamerabild halten.', 'Scan beenden, Ergebnis kontrollieren und bei Problemen ein Bild verwenden.'],
    relatedArticleIds: ['qr-image-scan', 'qr-create-share'],
  },
};

const ARTICLE_TAGS = {
  'data-backup': ['Datenbank', 'Sicherung', 'Wiederherstellung'],
  'settings-theme': ['Einstellungen', 'Darstellung', 'Bedienung'],
  'database-setup': ['Datenbank', 'Speicherort', 'Einrichtung'],
  'data-import-export': ['Import', 'Export', 'Dateien'],
  'grades-start': ['Notenkurs', 'Lernende', 'Einrichtung'],
  'grades-entry': ['Leistungen', 'Noteneingabe', 'Kontrolle'],
  'grades-protection': ['Datenschutz', 'Verschlüsselung', 'Sperren'],
  'grades-structure': ['Bewertung', 'Gewichtung', 'Skala'],
  'grades-reports': ['Auswertung', 'Übersicht', 'Ausgabe'],
  'planning-week': ['Wochenansicht', 'Unterricht', 'Verlauf'],
  'planning-series': ['Kursserie', 'Kalender', 'Ausfälle'],
  'planning-courses': ['Kurse', 'Termine', 'Zuordnung'],
  'planning-content': ['Inhalte', 'Material', 'Nachbereitung'],
  'planning-archive': ['Archiv', 'Verlauf', 'Sicherung'],
  'seatplan-create': ['Sitzordnung', 'Platzierung', 'Varianten'],
  'seatplan-suggestions': ['Sitzvorschlag', 'Kriterien', 'Pädagogik'],
  'seatplan-room': ['Raumraster', 'Sitzplätze', 'Lehrkraft'],
  'seatplan-print': ['Druckansicht', 'Ausgabe', 'Vertretung'],
  'name-learning-practice': ['Karteikarten', 'Wiederholung', 'Kurse'],
  'name-learning-photos': ['Porträts', 'Datenschutz', 'Lernende'],
  'name-learning-modes': ['Fälligkeiten', 'Zufall', 'Übungsmodus'],
  'groups-create': ['Gruppenbildung', 'Gruppengröße', 'Vorschlag'],
  'groups-import': ['Namenslisten', 'Import', 'Lerngruppe'],
  'groups-edit': ['Gruppen ändern', 'Sperren', 'Themen'],
  'random-picker': ['Zufallsauswahl', 'Gewichtung', 'Fairness'],
  'picker-conditions': ['Verfügbarkeit', 'Gewichtung', 'Auswahl'],
  'picker-storage': ['Speicherstand', 'Wiederverwenden', 'Bedingungen'],
  'work-phase': ['Arbeitsauftrag', 'Timer', 'Lautstärkeampel'],
  'work-phase-timer': ['Dauer', 'Zwischenwarnung', 'Endzeit'],
  'work-phase-monitor': ['Ampel', 'Mikrofon', 'Präsentation'],
  qr: ['QR-Code', 'Generator', 'Decoder'],
  'qr-create-share': ['Erzeugen', 'Teilen', 'Prüfung'],
  'qr-image-scan': ['Bildscan', 'Zwischenablage', 'Decoder'],
  'qr-camera': ['Kamera', 'Berechtigung', 'Scan'],
};

export const HELP_ARTICLES = [
  article('data-backup', 'allgemein', 'Daten, Speichern und Sicherungen', 'So bleiben Arbeitsdaten verfügbar und nachvollziehbar gesichert.', ['datenbank', 'datei', 'speichern', 'backup', 'sicherung', 'export'], [
    { title: 'Grundsatz', text: 'Arbeite mit einer verbundenen Datenbankdatei und wähle zusätzlich einen Backup-Ordner. TeachHelper kann dort aktuelle Sicherungen ablegen, bevor sensible Änderungen oder ein Tutorial gestartet werden.' },
    { title: 'Gute Routine', text: 'Prüfe regelmäßig den Speicherort und bewahre Sicherungen getrennt vom Arbeitsgerät auf. Eine Sicherung ersetzt nicht die Datenbankdatei, sondern ergänzt sie als Wiederherstellungspunkt.' },
  ]),
  article('settings-theme', 'allgemein', 'Einstellungen und Darstellung', 'Darstellung, Bedienung und modulübergreifende Einstellungen anpassen.', ['einstellungen', 'darstellung', 'hell', 'dunkel', 'sidebar', 'seitenleiste', 'tooltip', 'tooltips', 'hinweise'], [
    { title: 'Darstellung', text: 'Die Einstellungen für helles, dunkles oder systemabhängiges Design gelten für ganz TeachHelper. Änderungen an der Breite der Seitenleiste betreffen die passende Arbeitsansicht und bleiben beim Wechsel erhalten.' },
    { title: 'Tooltips', text: 'Mit „Erklärende Tooltips anzeigen“ blendest du in den Einstellungen unter „Anzeige“ Tooltips aus, die nur Funktionen beschreiben. Angaben wie die nicht gerundete Note oder der Grund für eine Sperre erscheinen weiterhin. Der Schalter wirkt sofort in allen Modulen auf diesem Gerät.' },
    { title: 'Orientierung', text: 'Die Modulreiter oben wechseln die Arbeitsbereiche. Auf schmalen Ansichten erscheinen weniger häufig genutzte Bereiche im Menü „Weitere Tools“. Das Hilfe-Symbol bietet immer Tutorial und Hilfe an.' },
  ]),
  article('grades-start', 'grades', 'Notenkurse und Lernende einrichten', 'Kurse anlegen, Lernende pflegen und die Grundlage für die Notenverwaltung schaffen.', ['noten', 'kurs', 'lernfamilie', 'schueler', 'schüler', 'teilnehmende'], [
    { title: 'Kurs anlegen', text: 'Lege zuerst einen Kurs mit passender Jahrgangsstufe und Bezeichnung an. Die Kursverwaltung bündelt anschließend Lernende, Bewertungsstruktur und Einträge dieses Kurses.' },
    { title: 'Lernende verwalten', text: 'Öffne die Teilnehmendenverwaltung des Kurses, um Namen zu erfassen oder eine vorhandene Liste zu übernehmen. Prüfe Namen vor dem Speichern sorgfältig: Sie erscheinen später in Übersichten, Sitzplänen und beim Namenlernen.' },
  ]),
  article('grades-entry', 'grades', 'Leistungen erfassen und auswerten', 'Bewertungen konfigurieren, eintragen und in der Übersicht kontrollieren.', ['leistung', 'bewertung', 'punkte', 'note', 'noteneingabe', 'verteilung'], [
    { title: 'Eintrag vorbereiten', text: 'Wähle im Kurs eine Bewertungsart und vergib einen aussagekräftigen Titel. Die Struktur legt fest, wie einzelne Leistungen in Teil- und Gesamtnoten einfließen.' },
    { title: 'Ergebnisse prüfen', text: 'Nach der Eingabe zeigt die Übersicht Werte, Gewichtungen und Verteilungen. Kontrolliere Ausreißer und fehlende Werte vor dem Speichern; Korrekturen gehören in den jeweiligen Leistungseintrag. Schon während der Eingabe zeigt „Verteilung“ unter „Werkzeuge“ Häufigkeiten und Defizitanteil. Ein Warnsymbol an der Zeile bedeutet, dass der Defizitanteil zu hoch ist. Die Grenze von 30 % änderst du in den Einstellungen unter „Anzeige“.' },
  ]),
  article('grades-protection', 'grades', 'Schutz sensibler Notendaten', 'Passwortschutz, Privatsphäre und Sicherung der Notendaten.', ['passwort', 'schutz', 'datenschutz', 'privacy', 'verschluesselung', 'backup'], [
    { title: 'Umfang der Verschlüsselung', text: 'Notendaten und zugehörige Daten im Notenmodul werden immer verschlüsselt. Beim ersten Öffnen legst du dafür ein Passwort fest. Es lässt sich nicht wiederherstellen: Ohne Passwort sind die Notendaten verloren. Andere Inhalte der Datenbank, etwa die Planung, werden nicht verschlüsselt. Ältere, unverschlüsselte Kopien und Backups bleiben lesbar, bis du sie löschst.' },
    { title: 'Vertraulich arbeiten', text: 'Sperre den Notenbereich, sobald du den Arbeitsplatz verlässt. Verwende ein Passwort, das nicht mit anderen Zugängen geteilt wird, und zeige Übersichten nur Personen, die sie sehen dürfen.' },
    { title: 'Vor der automatischen Sperre speichern', text: 'Unter Verschlüsselung → Automatische Sperre kannst du das Speichern vor der Sperre einschalten. Die Option ist standardmäßig ausgeschaltet und benötigt eine direkte Verbindung zur Datenbankdatei. Gespeichert werden bereits übernommene Notenänderungen; offene Eingabeentwürfe werden nicht übernommen. Bei ungespeicherten Noten bleibt der Bereich offen, wenn die Option ausgeschaltet ist oder das Speichern scheitert.' },
    { title: 'Vor Änderungen sichern', text: 'Bei verbundenem Backup-Ordner erstellt TeachHelper vor bestimmten Abläufen eine Sicherung. Prüfe dennoch nach umfangreichen Änderungen, ob die Datenbankdatei und die Sicherung am erwarteten Ort liegen.' },
  ]),
  article('planning-week', 'planning', 'Woche und Unterricht planen', 'Wochenansicht, Termine und Unterrichtsverlauf sinnvoll nutzen.', ['planung', 'woche', 'unterricht', 'stunde', 'termin', 'verlauf'], [
    { title: 'Wochenansicht', text: 'Die Wochenansicht bündelt anstehende Stunden und macht sichtbar, welcher Kurs wann unterrichtet wird. Navigiere über die Woche, um vergangene oder kommende Stunden zu prüfen.' },
    { title: 'Unterricht dokumentieren', text: 'Öffne eine Stunde, um Inhalte, Material, Aufgaben und Notizen festzuhalten. Halte Informationen möglichst im passenden Eintrag fest, damit der Verlauf eines Kurses vollständig bleibt.' },
  ]),
  article('planning-series', 'planning', 'Kursserien und freie Tage', 'Regelmäßige Stunden erzeugen und Ausnahmen zuverlässig behandeln.', ['serie', 'kurs', 'ferien', 'feiertag', 'ausfall', 'sondertag'], [
    { title: 'Serien anlegen', text: 'Eine Kursserie verbindet Kurs, Wochentag und Unterrichtsstunde. Aus diesen Angaben entstehen die einzelnen Termine; Änderungen an der Serie wirken auf die vorgesehenen Folgestunden.' },
    { title: 'Ausnahmen pflegen', text: 'Hinterlege Ferien, Feiertage und Sondertage in den Einstellungen. So erscheinen ausgefallene Stunden nicht als reguläre Termine und die Wochenplanung bleibt realistisch.' },
  ]),
  article('seatplan-create', 'seatplan', 'Sitzpläne erstellen und speichern', 'Klasse platzieren, Plan bearbeiten und Varianten verwalten.', ['sitzplan', 'platz', 'tisch', 'speichern', 'klasse', 'raum'], [
    { title: 'Ausgangspunkt', text: 'Wähle einen Kurs oder eine Lernendengruppe und lege die Raumstruktur an. Ziehe Personen auf Plätze, um einen Plan manuell zu erstellen oder zunächst einen Vorschlag zu erzeugen.' },
    { title: 'Varianten', text: 'Speichere einen funktionierenden Plan, bevor du größere Änderungen ausprobierst. So kannst du eine bewährte Sitzordnung behalten und eine neue Variante getrennt weiterentwickeln.' },
  ]),
  article('seatplan-suggestions', 'seatplan', 'Sitzvorschläge und Kriterien', 'Vorschläge nachvollziehbar erzeugen und anschließend prüfen.', ['vorschlag', 'kriterien', 'geschlecht', 'nebeneinander', 'sitzordnung', 'optimieren'], [
    { title: 'Kriterien setzen', text: 'Lege fest, welche Beziehungen oder Eigenschaften bei der Platzierung berücksichtigt werden sollen. Kriterien sind eine Entscheidungshilfe und ersetzen nicht die pädagogische Einschätzung.' },
    { title: 'Ergebnis kontrollieren', text: 'Prüfe jeden Vorschlag auf konkrete Klassensituationen, die die Daten nicht abbilden. Verschiebe einzelne Personen bei Bedarf manuell und speichere den geprüften Plan.' },
  ]),
  article('name-learning-practice', 'name-learning', 'Namen mit Karteikarten lernen', 'Fotos aus Notenkursen zum gezielten Namenlernen verwenden.', ['namen', 'fotos', 'karteikarten', 'lernen', 'wiederholen', 'kurs'], [
    { title: 'Voraussetzung', text: 'Das Modul verwendet Lernende und Fotos aus dem Notenbereich. Sorge dort für korrekte Namen und geeignete Porträts, bevor du eine Übung startest.' },
    { title: 'Üben', text: 'Wähle einen oder mehrere Kurse und starte fällige oder zufällige Karten. Markiere Antworten ehrlich als gewusst oder noch unsicher; daraus ergibt sich eine sinnvolle Wiederholungsreihenfolge.' },
  ]),
  article('groups-create', 'groups', 'Gruppen bilden', 'Lernende verteilen, Bedingungen berücksichtigen und Gruppen ausgeben.', ['gruppen', 'einteilung', 'partner', 'groesse', 'größe', 'zufall'], [
    { title: 'Vorbereitung', text: 'Importiere oder erfasse die Lerngruppe und lege eine minimale und maximale Gruppengröße fest. Unvollständige Listen führen zu unvollständigen Vorschlägen.' },
    { title: 'Bedingungen', text: 'Gute und schwierige Gruppenpartner helfen bei der Optimierung. Prüfe den Vorschlag trotzdem fachlich, denn spontane Konflikte oder Förderbedarfe stehen nicht zwingend in den Daten.' },
  ]),
  article('random-picker', 'random-picker', 'Picker fair einsetzen', 'Zufällige Auswahl steuern und Gewichtungen bewusst verwenden.', ['picker', 'zufall', 'gewichtung', 'auswahl', 'name', 'ziehen'], [
    { title: 'Auswahl starten', text: 'Der Picker zieht aus den aktuell verfügbaren Namen. Entferne Personen nur, wenn sie wirklich nicht teilnehmen sollen, damit die Auswahl transparent bleibt.' },
    { title: 'Gewichtungen', text: 'Gewichtungen verändern die Wahrscheinlichkeit einer Auswahl. Nutze sie sparsam und erkläre der Lerngruppe bei Bedarf, nach welchem Prinzip sie eingesetzt werden.' },
  ]),
  article('work-phase', 'work-phase', 'Arbeitsphase mit Timer und Ampel', 'Arbeitsauftrag sichtbar machen, Zeit strukturieren und Lautstärke begleiten.', ['arbeitsphase', 'timer', 'ampel', 'lautstaerke', 'lautstärke', 'arbeitsauftrag'], [
    { title: 'Arbeitsauftrag', text: 'Formuliere den Auftrag kurz und sichtbar. Ergänze eine realistische Dauer, damit Lernende Ziel und verbleibende Arbeitszeit gleichzeitig sehen können.' },
    { title: 'Lautstärkeampel', text: 'Die Ampel unterstützt die Selbststeuerung, ersetzt aber keine Aufsicht. Starte die Mikrofonüberwachung nur mit transparenter Absprache und beachte die Rahmenbedingungen der Schule.' },
  ]),
  article('qr', 'qr', 'QR-Codes erzeugen und lesen', 'Links oder Texte als QR-Code bereitstellen und vorhandene Codes auswerten.', ['qr', 'code', 'generator', 'scanner', 'kamera', 'link'], [
    { title: 'Code erstellen', text: 'Gib einen Link oder Text ein und erzeuge den QR-Code. Prüfe den Inhalt mit einem Testscan, bevor du ihn druckst oder weitergibst.' },
    { title: 'Code auslesen', text: 'Zum Auslesen kannst du eine Bilddatei, die Zwischenablage oder – nach Freigabe – die Kamera verwenden. Kontrolliere das Ergebnis, bevor du einen darin enthaltenen Link öffnest.' },
  ]),
  article('database-setup', 'allgemein', 'Datenbankdatei einrichten', 'Eine verlässliche Datenbasis für die Arbeit mit TeachHelper verbinden.', ['datenbank', 'datei', 'einrichten', 'verbinden', 'speicherort', 'arbeitsdatei'], [
    { title: 'Datenquelle wählen', text: 'Öffne die Daten-Einstellungen und wähle eine vorhandene Datenbankdatei oder lege eine neue Arbeitsdatei an. Bewahre die Datei an einem Ort auf, der regelmäßig gesichert wird.' },
    { title: 'Verbindung prüfen', text: 'Nach dem Verbinden sollte der angezeigte Speicherort zu deiner Arbeitsdatei passen. Richte anschließend einen Backup-Ordner ein, bevor du umfangreiche Daten einpflegst.' },
  ]),
  article('data-import-export', 'allgemein', 'Daten importieren und exportieren', 'Listen und Arbeitsstände sicher übernehmen oder weitergeben.', ['import', 'export', 'csv', 'datei', 'uebernehmen', 'übernehmen', 'sichern'], [
    { title: 'Vor dem Import', text: 'Prüfe Format, Spalten und Inhalt einer Datei, bevor du sie übernimmst. Bei sensiblen Daten empfiehlt sich vorher eine aktuelle Sicherung.' },
    { title: 'Nach dem Export', text: 'Öffne die exportierte Datei oder den Zielordner direkt und kontrolliere Namen, Anzahl und Inhalt stichprobenartig. So fallen falsche Zielorte oder unvollständige Daten früh auf.' },
  ]),
  article('grades-structure', 'grades', 'Bewertungsstruktur und Gewichtung festlegen', 'Leistungsbereiche, Gewichtungen und Skalen vor der Noteneingabe einrichten.', ['bewertungsstruktur', 'gewichtung', 'skala', 'kategorie', 'teilnote', 'gesamtleistung'], [
    { title: 'Struktur planen', text: 'Lege zuerst fest, welche Leistungsbereiche im Kurs vorkommen und wie stark sie zählen sollen. Eine klare Struktur verhindert spätere Rechen- und Zuordnungsfehler.' },
    { title: 'Plausibilität prüfen', text: 'Kontrolliere Gewichtungen mit einer Beispielbewertung. Falls der Kurs besondere Regeln nutzt, dokumentiere sie verständlich für die eigene spätere Kontrolle.' },
  ]),
  article('grades-reports', 'grades', 'Notenübersichten prüfen und ausgeben', 'Kursdaten kontrollieren, übersichtlich darstellen und verantwortungsvoll ausgeben.', ['uebersicht', 'übersicht', 'ausgabe', 'drucken', 'liste', 'notenspiegel', 'bericht'], [
    { title: 'Übersicht lesen', text: 'Nutze die Kursübersicht, um fehlende Leistungen, unerwartete Gewichtungen und auffällige Ergebnisse zu erkennen. Änderungen gehören in den einzelnen Leistungseintrag.' },
    { title: 'Ausgabe schützen', text: 'Drucke oder übertrage nur die Daten, die im jeweiligen Kontext benötigt werden. Schließe oder sperre den Notenbereich nach der Ausgabe wieder.' },
  ]),
  article('planning-courses', 'planning', 'Kurse in der Planung verwalten', 'Kurse vorbereiten und mit passenden Terminen verbinden.', ['kurs', 'kursverwaltung', 'fach', 'unterricht', 'serie', 'termin'], [
    { title: 'Kursgrundlage', text: 'Lege für jedes Fach oder jede Lerngruppe einen eindeutigen Kurs an. Eine klare Bezeichnung erleichtert die Auswahl in der Wochenansicht und bei Kursserien.' },
    { title: 'Termine zuordnen', text: 'Verbinde regelmäßige Stunden über eine Kursserie mit dem Kurs. Einzelne besondere Termine können anschließend gezielt ergänzt oder angepasst werden.' },
  ]),
  article('planning-content', 'planning', 'Unterrichtsinhalte dokumentieren', 'Material, Aufgaben und Verlauf direkt an einer Unterrichtsstunde festhalten.', ['inhalt', 'material', 'aufgabe', 'notiz', 'unterrichtsverlauf', 'dokumentation'], [
    { title: 'Vorbereiten', text: 'Trage Ziele, Material und geplante Aufgaben vor der Stunde in den passenden Termin ein. So ist die Planung beim nächsten Öffnen direkt verfügbar.' },
    { title: 'Nachbereiten', text: 'Ergänze nach der Stunde, was tatsächlich behandelt wurde und welche nächsten Schritte offen sind. Das erleichtert Vertretung, Rückblick und Anschlussplanung.' },
  ]),
  article('planning-archive', 'planning', 'Planungen archivieren', 'Abgeschlossene Kurse und Inhalte geordnet aufbewahren.', ['archiv', 'archivieren', 'alt', 'vergangen', 'kursabschluss', 'verlauf'], [
    { title: 'Vor dem Archivieren', text: 'Prüfe, ob der Unterrichtsverlauf vollständig ist und ob wichtige Informationen noch aktiv benötigt werden. Eine aktuelle Sicherung schützt vor versehentlichen Verlusten.' },
    { title: 'Archiv nutzen', text: 'Archivierte Inhalte bleiben für Rückblicke und Wiederverwendung erreichbar, stören aber nicht die laufende Planung. Öffne sie nur bei Bedarf erneut.' },
  ]),
  article('seatplan-room', 'seatplan', 'Raum und Sitzraster einrichten', 'Raumform, Plätze und Lehrkraftposition für einen Sitzplan vorbereiten.', ['raum', 'raster', 'tisch', 'sitzplatz', 'zweiertisch', 'lehrkraft'], [
    { title: 'Raster aufbauen', text: 'Wähle zunächst eine passende Raumform und Rastergröße. Lege anschließend nur die Sitzplätze an, die im realen Raum tatsächlich nutzbar sind.' },
    { title: 'Details ergänzen', text: 'Markiere Zweiertische und die Position der Lehrkraft, damit Vorschläge und Druckansicht den Klassenraum verständlich abbilden.' },
  ]),
  article('seatplan-print', 'seatplan', 'Sitzplan drucken und weitergeben', 'Eine geprüfte Sitzordnung für Unterricht oder Vertretung ausgeben.', ['drucken', 'druck', 'ausgabe', 'perspektive', 'vertetung', 'vertretung'], [
    { title: 'Druckansicht vorbereiten', text: 'Lade die gewünschte Variante und kontrolliere Perspektive, Namen und Raumraster. Speichere Änderungen am Plan, bevor du ihn ausgibst.' },
    { title: 'Verwendung', text: 'Nutze Ausdrucke nur im nötigen Umfang und bewahre sie datenschutzgerecht auf. Für Vertretungen hilft eine klare, lesbare Raumansicht.' },
  ]),
  article('name-learning-photos', 'name-learning', 'Fotos für das Namenlernen vorbereiten', 'Porträts und Namen aus dem Notenbereich für Karteikarten nutzbar machen.', ['foto', 'portrait', 'porträt', 'bild', 'namen', 'lernfamilie'], [
    { title: 'Daten pflegen', text: 'Öffne den passenden Notenkurs und kontrolliere Schreibweise der Namen. Ergänze geeignete Porträts nur dort, wo ihre Nutzung abgesprochen und zulässig ist.' },
    { title: 'Karteikarten prüfen', text: 'Wechsle danach zum Modul „Namen“ und kontrolliere die Kartenansicht. Unklare oder fehlende Bilder sollten vor einer Übungsrunde korrigiert werden.' },
  ]),
  article('name-learning-modes', 'name-learning', 'Übungsmodi beim Namenlernen', 'Fällige und zufällige Karten passend zur eigenen Übungsroutine einsetzen.', ['uebung', 'übung', 'faellig', 'fällig', 'zufall', 'karteikarte', 'wiederholung'], [
    { title: 'Modus wählen und starten', text: 'Stelle in der Seitenleiste unter „Lernmodus“ „Fällig“ oder „Zufällig“ ein und klicke in der Hauptansicht auf „Starten“. Wechselst du den Modus während einer Abfrage, endet die Runde; bereits bewertete Karten bleiben gespeichert.' },
    { title: 'Fällige Karten', text: 'Dieser Modus konzentriert sich auf Namen, die wiederholt werden sollen. Er eignet sich für kurze, regelmäßige Übungsphasen.' },
    { title: 'Zufällige Karten', text: 'Zufällige Karten helfen, den gesamten Kurs im Blick zu behalten. Markiere Antworten ehrlich, damit unsichere Namen häufiger wiederkehren.' },
  ]),
  article('groups-import', 'groups', 'Namenslisten für Gruppen importieren', 'Eine Lerngruppe sauber vorbereiten, bevor Gruppen gebildet werden.', ['namensliste', 'import', 'csv', 'vorlage', 'lerngruppe', 'freie lernende'], [
    { title: 'Liste vorbereiten', text: 'Nutze bei Bedarf die Vorlage und prüfe Vor- und Nachnamen vor dem Import. Doppelte oder leere Einträge sollten vor dem Gruppenvorschlag bereinigt werden.' },
    { title: 'Teilnahme prüfen', text: 'Kontrolliere nach dem Import, welche Lernenden frei verfügbar sind. Erst dann lassen sich realistische Gruppengrößen festlegen.' },
  ]),
  article('groups-edit', 'groups', 'Gruppeneinteilung manuell anpassen', 'Vorschläge pädagogisch prüfen und einzelne Gruppen gezielt verändern.', ['manuell', 'verschieben', 'sperren', 'gruppenthema', 'anpassen', 'drag drop'], [
    { title: 'Vorschlag prüfen', text: 'Betrachte die berechneten Gruppen zuerst als Ausgangspunkt. Berücksichtige aktuelle Klassensituationen, die in den gespeicherten Bedingungen nicht enthalten sind.' },
    { title: 'Änderungen sichern', text: 'Verschiebe Lernende gezielt, sperre fertige Gruppen und ergänze Gruppenthemen. Speichere die geprüfte Einteilung, bevor du eine neue Variante ausprobierst.' },
  ]),
  article('picker-conditions', 'random-picker', 'Auswahlbedingungen im Picker', 'Verfügbarkeit und Gewichtungen für nachvollziehbare Ziehungen steuern.', ['bedingungen', 'gewichtung', 'verfuegbar', 'verfügbar', 'deaktivieren', 'wahrscheinlichkeit'], [
    { title: 'Vor der Ziehung', text: 'Kontrolliere, wer teilnehmen soll und ob Gewichtungen bewusst gesetzt sind. So bleibt die Auswahl für die Lerngruppe nachvollziehbar.' },
    { title: 'Nach der Ziehung', text: 'Bei Bedarf kann eine gezogene Person automatisch deaktiviert werden. Prüfe diese Einstellung, wenn wiederholte Aufrufe erwünscht sind.' },
  ]),
  article('picker-storage', 'random-picker', 'Pickerstand speichern und laden', 'Auswahlbedingungen für eine spätere Unterrichtsstunde erhalten.', ['speichern', 'laden', 'pickerstand', 'auswahlbedingungen', 'datei', 'wiederverwenden'], [
    { title: 'Stand speichern', text: 'Ein mit einem Notenkurs verbundener Picker lässt sich ausdrücklich im Notenmodul oder als separate Datei speichern. Ohne Kursbindung wird eine Datei mit einer eindeutigen Bezeichnung angelegt.' },
    { title: 'Speicherziele unterscheiden', text: 'Ein Dateiexport verändert den gespeicherten Stand des Notenkurses nicht. Änderungen an Gewichtungen und Verfügbarkeiten gelangen erst über „Picker speichern“ und „Im Notenmodul“ in den verbundenen Kurs.' },
    { title: 'Stand laden', text: 'Beim Laden einer Datei wird eine bestehende Kursbindung nach einer Sicherheitsabfrage gelöst. Kontrolliere die geladenen Bedingungen vor der nächsten Ziehung.' },
  ]),
  article('work-phase-timer', 'work-phase', 'Timer und Warnungen einrichten', 'Arbeitszeit sichtbar strukturieren und rechtzeitig Hinweise geben.', ['timer', 'dauer', 'warnung', 'endsignal', 'sekunden', 'restzeit'], [
    { title: 'Zeit planen', text: 'Lege eine realistische Dauer fest und ergänze einen klaren Arbeitsauftrag. Zwischenwarnungen helfen, Zwischenziele rechtzeitig sichtbar zu machen.' },
    { title: 'Timer führen', text: 'Nach dem Start zeigt TeachHelper Restzeit und Endzeit. Beende oder passe die Arbeitsphase bewusst an, statt die Anzeige unbemerkt weiterlaufen zu lassen.' },
  ]),
  article('work-phase-monitor', 'work-phase', 'Lautstärkeampel und Präsentation', 'Arbeitslautstärke transparent begleiten und die Ansicht im Raum zeigen.', ['lautstaerke', 'lautstärke', 'ampel', 'schwelle', 'warnsignal', 'praesentation', 'präsentation'], [
    { title: 'Ampel vorbereiten', text: 'Lege Schwellen und optionale Warnsignale passend zur Raumakustik fest. Erkläre der Lerngruppe vorab, was die Farben bedeuten und wie die Anzeige genutzt wird.' },
    { title: 'Präsentieren', text: 'Starte die Überwachung nur transparent und beende sie nach der Arbeitsphase. Die Präsentationsansicht kann Timer und Ampel für den Raum hervorheben.' },
  ]),
  article('qr-create-share', 'qr', 'QR-Code erstellen, laden und kopieren', 'Erzeugte QR-Codes sicher für Material und digitale Kanäle bereitstellen.', ['erstellen', 'herunterladen', 'kopieren', 'teilen', 'generator', 'link'], [
    { title: 'Inhalt vorbereiten', text: 'Gib einen vollständigen Link oder kurzen Text ein und erzeuge daraus den Code. Teste bei Links, ob das Ziel auf dem vorgesehenen Gerät erreichbar ist.' },
    { title: 'Weitergeben', text: 'Lade den Code als Bild herunter oder kopiere ihn in die Zwischenablage. Ein Testscan vor Druck oder Veröffentlichung verhindert falsche Ziele.' },
  ]),
  article('qr-image-scan', 'qr', 'QR-Code aus Bild oder Zwischenablage lesen', 'Vorhandene QR-Codes ohne Kamera auswerten.', ['bild', 'zwischenablage', 'lesen', 'decoder', 'scan', 'datei'], [
    { title: 'Bild wählen', text: 'Ziehe eine Bilddatei in den Decoder oder füge ein Bild aus der Zwischenablage ein. Ein scharfes, gerade ausgerichtetes Bild verbessert die Erkennung.' },
    { title: 'Ergebnis nutzen', text: 'Prüfe Text oder Link nach dem Lesen sorgfältig. Kopiere Inhalte bei Bedarf, statt unbekannte Links direkt zu öffnen.' },
  ]),
  article('qr-camera', 'qr', 'QR-Code mit der Kamera scannen', 'Kamerazugriff nutzen und Probleme beim Scan beheben.', ['kamera', 'scannen', 'zugriff', 'ausrichten', 'licht', 'fehler'], [
    { title: 'Kamera starten', text: 'Erlaube den Zugriff nur, wenn du die Kamera verwenden möchtest. Richte den QR-Code bei ausreichendem Licht möglichst gerade im Bild aus.' },
    { title: 'Wenn es nicht klappt', text: 'Verändere Abstand und Beleuchtung oder beende den Scan. Als Alternative kann der QR-Code als Bilddatei oder aus der Zwischenablage gelesen werden.' },
  ]),
  article('data-privacy-local', 'allgemein', 'Datenschutz, lokale Verarbeitung und Berechtigungen', 'Einordnen, welche Daten TeachHelper verarbeitet und welche Freigaben bewusst erteilt werden.', ['datenschutz', 'lokal', 'berechtigung', 'kamera', 'mikrofon', 'datei'], [
    { title: 'Lokaler Arbeitsbereich', text: 'Arbeitsdateien und die Verarbeitung der Werkzeuge bleiben auf dem verwendeten Gerät. Teile Dateien nur über Wege, die für die jeweilige Lerngruppe und Schule vorgesehen sind.' },
    { title: 'Berechtigungen bewusst wählen', text: 'Kamera, Mikrofon oder Dateiauswahl werden nur für die angeforderte Funktion benötigt. Erlaube sie nur, wenn du die Funktion tatsächlich verwenden möchtest, und beende sie danach.' },
  ], { tags: ['Datenschutz', 'Lokale Verarbeitung', 'Berechtigungen'], steps: ['Vor dem Einsatz prüfen, welche personenbezogenen Angaben in der Ansicht sichtbar sind.', 'Eine angeforderte Berechtigung nur für die gewünschte Funktion freigeben.', 'Dateien, Freigaben und offene Ansichten nach dem Einsatz bewusst schließen.'], relatedArticleIds: ['grades-protection', 'qr-camera', 'data-backup'] }),
  article('data-offline-update', 'allgemein', 'Offline arbeiten, Updates und Wiederherstellung', 'Arbeitsfähig bleiben, wenn die Verbindung fehlt oder eine neue App-Version bereitsteht.', ['offline', 'update', 'version', 'wiederherstellen', 'app', 'cache'], [
    { title: 'Offline weiterarbeiten', text: 'Die installierte App hält ihre Bestandteile für die lokale Nutzung bereit. Prüfe trotzdem vor einem längeren Einsatz, dass die benötigte Datenbankdatei erreichbar ist und der aktuelle Arbeitsstand gespeichert wurde.' },
    { title: 'Updates sicher übernehmen', text: 'Wenn eine neue Version bereitsteht, speichere offene Änderungen und lade die App erst danach neu. Falls ein Arbeitsstand fehlt, nutze die zuletzt geprüfte Datenbankdatei oder Sicherung zur Wiederherstellung.' },
  ], { tags: ['Offline', 'Updates', 'Wiederherstellung'], steps: ['Vor einer Unterbrechung den Arbeitsstand sichern.', 'Eine verfügbare Aktualisierung erst nach dem Speichern übernehmen.', 'Bei Problemen Speicherort und Sicherung prüfen, bevor weitergearbeitet wird.'], relatedArticleIds: ['data-backup', 'database-setup', 'settings-theme'] }),
  article('grades-roster-transfer', 'grades', 'Lernende importieren, pflegen und weiterverwenden', 'Kurslisten sauber führen und sie für Sitzplan und Namenlernen konsistent nutzen.', ['lernende', 'kursliste', 'import', 'sitzplan', 'namenlernen', 'teilnehmende'], [
    { title: 'Eine verlässliche Kursliste', text: 'Übernimm Namen sorgfältig und korrigiere Schreibweisen im Notenkurs. Diese Liste ist die Grundlage für weitere Funktionen, die mit derselben Lerngruppe arbeiten.' },
    { title: 'Verknüpfte Nutzung', text: 'Kurslisten können für Sitzplan und Namenlernen bereitgestellt werden. Prüfe vor dem Wechsel, ob Kursname und Teilnehmendenzahl der gewünschten Lerngruppe entsprechen.' },
  ], { tags: ['Lernende', 'Kurslisten', 'Übernehmen'], steps: ['Den Notenkurs öffnen und Teilnehmende kontrollieren.', 'Fehlende oder doppelte Einträge vor der weiteren Nutzung korrigieren.', 'Die passende Kursliste im Zielmodul bewusst auswählen.'], relatedArticleIds: ['grades-start', 'seatplan-create', 'name-learning-photos'] }),
  article('grades-scales-expectations', 'grades', 'Skalen, Erwartungshorizont und Kommentare', 'Bewertungsvorgaben nachvollziehbar vorbereiten, bevor einzelne Leistungen eingetragen werden.', ['notenskala', 'erwartungshorizont', 'kommentar', 'punkte', 'grenze', 'bewertung'], [
    { title: 'Skalen vorab klären', text: 'Lege Punktebereiche und Bewertungslogik fest, bevor die erste Leistung eingetragen wird. Teste die Einstellungen mit Beispielwerten, damit Grenzfälle nachvollziehbar bleiben.' },
    { title: 'Rückmeldung einordnen', text: 'Erwartungshorizonte und Kommentare helfen bei einer einheitlichen Rückmeldung. Prüfe Formulierungen und individuelle Ergänzungen, bevor sie ausgegeben oder übertragen werden.' },
  ], { tags: ['Notenskalen', 'Erwartungshorizont', 'Kommentare'], steps: ['Bewertungsstruktur und Skala im passenden Kurs öffnen.', 'Grenzen mit einer Beispielbewertung kontrollieren.', 'Erwartungshorizont oder Kommentar vor der Ausgabe auf Vollständigkeit prüfen.'], relatedArticleIds: ['grades-structure', 'grades-entry', 'grades-reports'] }),
  article('planning-exceptions', 'planning', 'Einzeltermine, Ausfälle und Vertretungen planen', 'Regelmäßige Planung gezielt ergänzen, ohne den verlässlichen Wochenverlauf zu verlieren.', ['einzeltermin', 'ausfall', 'vertretung', 'ferien', 'sondertag', 'kalender'], [
    { title: 'Regel und Ausnahme trennen', text: 'Kursserien erzeugen wiederkehrende Stunden. Besondere Termine, Ausfälle und Vertretungen werden anschließend gezielt geprüft oder angepasst, damit die Regel verständlich bleibt.' },
    { title: 'Kalender aktuell halten', text: 'Ferien, Feiertage und Sondertage verhindern falsche Regeltermine. Kontrolliere die betroffene Woche nach einer Änderung, bevor du Inhalte daran planst.' },
  ], { tags: ['Einzeltermine', 'Ausfälle', 'Vertretung'], steps: ['Die betroffene Woche und den Kurs öffnen.', 'Termin, Ausfall oder Vertretung gezielt prüfen beziehungsweise anpassen.', 'Den Verlauf kontrollieren, damit keine reguläre Stunde doppelt geplant bleibt.'], relatedArticleIds: ['planning-series', 'planning-week', 'planning-courses'] }),
  article('planning-material-richtext', 'planning', 'Material, Links und Unterrichtsverlauf dokumentieren', 'Planungsnotizen so strukturieren, dass sie vor, während und nach der Stunde nützlich bleiben.', ['material', 'link', 'formatierung', 'notiz', 'unterrichtsverlauf', 'dokumentation'], [
    { title: 'Vor der Stunde', text: 'Halte Ziele, Material und Arbeitsaufträge im passenden Termin fest. Beschreibe Links so, dass ihr Zweck später ohne erneutes Öffnen erkennbar ist.' },
    { title: 'Nach der Stunde', text: 'Ergänze den tatsächlichen Verlauf und offene Anschlussschritte. So wird aus der Vorbereitung eine belastbare Dokumentation für Rückblick und Weiterplanung.' },
  ], { tags: ['Material', 'Links', 'Unterrichtsverlauf'], steps: ['Die konkrete Unterrichtsstunde öffnen.', 'Material, Aufgaben und Hinweise verständlich ergänzen.', 'Nach der Stunde Verlauf und nächste Schritte aktualisieren.'], relatedArticleIds: ['planning-content', 'planning-week', 'planning-archive'] }),
  article('seatplan-course-binding', 'seatplan', 'Kurslisten aus Noten übernehmen und Bindungen lösen', 'Eine verknüpfte Kursliste gezielt für den Sitzplan nutzen oder wieder in eine eigene Liste überführen.', ['notenkurs', 'kursliste', 'uebernehmen', 'übernehmen', 'bindung', 'teilnehmende'], [
    { title: 'Kursliste übernehmen', text: 'Wähle einen passenden Notenkurs, wenn die Sitzordnung dieselben Teilnehmenden verwenden soll. Die Bindung vermeidet unterschiedliche Namensstände in beiden Modulen.' },
    { title: 'Eigenständig weiterarbeiten', text: 'Löse die Kursbindung nur, wenn ein unabhängiger Sitzplan nötig ist. Prüfe danach, ob alle benötigten Namen und Plätze weiterhin vorhanden sind.' },
  ], { tags: ['Kursbindung', 'Notenkurse', 'Teilnehmende'], steps: ['Den gewünschten Kurs im Sitzplan auswählen.', 'Die übernommene Liste und Anzahl der Lernenden prüfen.', 'Eine Bindung nur bei Bedarf lösen und die eigene Liste anschließend kontrollieren.'], relatedArticleIds: ['grades-roster-transfer', 'seatplan-create', 'seatplan-room'] }),
  article('seatplan-variants-output', 'seatplan', 'Sitzplanvarianten prüfen und ausgeben', 'Bewährte Sitzordnungen behalten, Änderungen vergleichen und eine klare Ansicht weitergeben.', ['variante', 'sitzplan', 'drucken', 'ausgabe', 'vertretung', 'speichern'], [
    { title: 'Varianten sinnvoll nutzen', text: 'Speichere einen geprüften Plan, bevor du eine neue Anordnung ausprobierst. Varianten helfen, unterschiedliche Phasen oder Lerngruppensituationen nachvollziehbar zu trennen.' },
    { title: 'Für andere lesbar machen', text: 'Kontrolliere Namen, Raumraster und Perspektive vor der Ausgabe. Eine reduzierte, klare Ansicht ist für Vertretungen hilfreicher als ein ungeprüfter Zwischenstand.' },
  ], { tags: ['Varianten', 'Ausgabe', 'Vertretung'], steps: ['Die gewünschte Sitzplanvariante laden.', 'Namen und Raumdarstellung prüfen.', 'Erst danach drucken oder eine geprüfte Variante weitergeben.'], relatedArticleIds: ['seatplan-create', 'seatplan-print', 'seatplan-suggestions'] }),
  article('name-learning-selection-progress', 'name-learning', 'Kurse auswählen und Wiederholungen verstehen', 'Übungsumfang und Rückmeldungen so wählen, dass unsichere Namen gezielt wiederkehren.', ['kursauswahl', 'faellig', 'fällig', 'fortschritt', 'wiederholung', 'karteikarte'], [
    { title: 'Passende Kurse wählen', text: 'Wähle nur die Lerngruppen aus, die du gerade üben möchtest. Eine kleine, regelmäßige Auswahl ist oft hilfreicher als eine lange Runde mit vielen unbekannten Karten.' },
    { title: 'Rückmeldungen nutzen', text: 'Markiere Namen ehrlich als gewusst oder unsicher. Die Wiederholung orientiert sich an dieser Rückmeldung und macht Übungsbedarf sichtbar.' },
  ], { tags: ['Kursauswahl', 'Fälligkeiten', 'Fortschritt'], steps: ['Die gewünschten Kurse auswählen.', 'Fällige oder zufällige Karten passend zur Situation starten.', 'Nach jeder Antwort die Rückmeldung setzen und die nächste Karte öffnen.'], relatedArticleIds: ['name-learning-practice', 'name-learning-modes', 'name-learning-photos'] }),
  article('name-learning-photo-privacy', 'name-learning', 'Porträts fürs Namenlernen verantwortungsvoll einsetzen', 'Bilddaten nur mit passender Grundlage verwenden und verständlich für die Übung vorbereiten.', ['portrait', 'porträt', 'foto', 'datenschutz', 'einwilligung', 'lernende'], [
    { title: 'Geeignete Bilder', text: 'Nutze nur Porträts, deren Verwendung abgesprochen und zulässig ist. Ein klar erkennbares, aktuelles Bild unterstützt das Lernen besser als ein unpassender Ausschnitt.' },
    { title: 'Vor der Übung prüfen', text: 'Kontrolliere die Zuordnung von Name und Bild im Notenkurs. Fehlende oder unklare Porträts werden im Modul „Namen“ nicht durch echte Daten ersetzt.' },
  ], { tags: ['Porträts', 'Datenschutz', 'Zuordnung'], steps: ['Die Kursliste im Notenbereich öffnen.', 'Bild und Namenszuordnung prüfen oder korrigieren.', 'Die Karteikartenansicht erst danach für die Übung verwenden.'], relatedArticleIds: ['name-learning-photos', 'grades-protection', 'name-learning-practice'] }),
  article('groups-conditions-performance', 'groups', 'Bedingungen, Leistungsklassen und Partnerwünsche', 'Gruppenvorschläge mit transparenten Regeln vorbereiten und pädagogisch einordnen.', ['bedingungen', 'leistungsklasse', 'partnerwuensche', 'partnerwünsche', 'gruppe', 'kriterien'], [
    { title: 'Bedingungen bewusst setzen', text: 'Leistungsklassen sowie gute oder schwierige Gruppenpartner können einen Vorschlag beeinflussen. Pflege nur Informationen, die aktuell, nachvollziehbar und für die Aufgabe sinnvoll sind.' },
    { title: 'Vorschläge verantwortlich prüfen', text: 'Ein berechnetes Ergebnis kennt nicht jede Tagesform oder Konfliktsituation. Passe Gruppen manuell an, wenn deine pädagogische Einschätzung etwas anderes nahelegt.' },
  ], { tags: ['Bedingungen', 'Leistungsklassen', 'Partnerwünsche'], steps: ['Lerngruppe und Gruppengrößen kontrollieren.', 'Hilfreiche Bedingungen gezielt ergänzen.', 'Den Vorschlag prüfen und bei Bedarf manuell anpassen.'], relatedArticleIds: ['groups-create', 'groups-edit', 'seatplan-suggestions'] }),
  article('groups-save-share', 'groups', 'Gruppeneinteilungen sichern und ausgeben', 'Geprüfte Einteilungen wiederverwenden und für die Unterrichtssituation klar bereitstellen.', ['speichern', 'export', 'ausgabe', 'gruppe', 'wiederverwenden', 'einteilung'], [
    { title: 'Geprüfte Stände behalten', text: 'Speichere eine Einteilung erst, wenn Gruppengrößen, Themen und Sperren stimmen. So kannst du später nachvollziehen, welche Variante im Einsatz war.' },
    { title: 'Ausgabe vorbereiten', text: 'Kontrolliere vor einer Ausgabe, welche Informationen die Lerngruppe wirklich benötigt. Eine klare Darstellung der Gruppen und Themen vermeidet Rückfragen zu Beginn der Arbeitsphase.' },
  ], { tags: ['Einteilungen', 'Speichern', 'Ausgabe'], steps: ['Die fertige Gruppeneinteilung öffnen.', 'Gruppen, Themen und gesperrte Entscheidungen prüfen.', 'Den Stand sichern oder in der passenden Form ausgeben.'], relatedArticleIds: ['groups-edit', 'groups-create', 'work-phase'] }),
  article('picker-availability-source', 'random-picker', 'Namenslisten und Verfügbarkeit im Picker steuern', 'Die Auswahlmenge vor einer Ziehung prüfen und Änderungen nachvollziehbar halten.', ['namensliste', 'verfuegbar', 'verfügbar', 'kursliste', 'picker', 'teilnahme'], [
    { title: 'Auswahlmenge kontrollieren', text: 'Prüfe vor der Ziehung, welche Namen verfügbar sind und ob die Liste zur aktuellen Lerngruppe passt. Nicht teilnehmende Personen sollten nur für die konkrete Situation deaktiviert werden.' },
    { title: 'Quelle bewusst wählen', text: 'Eine aktuelle gemeinsame Namensliste verhindert Überraschungen bei der Ziehung. Übernimm Änderungen erst, nachdem die Namen und Gewichte kontrolliert wurden.' },
  ], { tags: ['Namenslisten', 'Verfügbarkeit', 'Teilnahme'], steps: ['Die aktuelle Namensliste im Picker öffnen.', 'Verfügbarkeit und Gewichtungen kontrollieren.', 'Die Auswahl erst dann starten oder den Zustand speichern.'], relatedArticleIds: ['picker-conditions', 'picker-storage', 'random-picker'] }),
  article('picker-repeat-fairness', 'random-picker', 'Ziehungen wiederholen und fair erklären', 'Automatische Deaktivierung, Gewichtungen und Wiederholungen transparent einsetzen.', ['fairness', 'wiederholung', 'deaktivieren', 'gewichtung', 'zufall', 'auswahl'], [
    { title: 'Wiederholung entscheiden', text: 'Lege vor der Ziehung fest, ob gewählte Namen für die nächste Runde weiter verfügbar bleiben. Die automatische Deaktivierung passt vor allem zu einer Runde ohne Wiederholung.' },
    { title: 'Fairness erklären', text: 'Gewichtungen verändern Wahrscheinlichkeiten. Wenn du sie einsetzt, erkläre das Prinzip und kontrolliere den Zustand, bevor die Lerngruppe die Ziehung sieht.' },
  ], { tags: ['Fairness', 'Wiederholung', 'Gewichtungen'], steps: ['Auswahlbedingungen vor der Runde sichtbar prüfen.', 'Die Ziehung starten und das Ergebnis benennen.', 'Verfügbarkeit für die nächste Runde bewusst zurücksetzen oder beibehalten.'], relatedArticleIds: ['random-picker', 'picker-conditions', 'picker-storage'] }),
  article('work-phase-presentation', 'work-phase', 'Arbeitsauftrag und Zeit im Raum präsentieren', 'Eine klare, gut lesbare Arbeitsphase für die Lerngruppe vorbereiten.', ['praesentation', 'präsentation', 'arbeitsauftrag', 'timer', 'raum', 'anzeige'], [
    { title: 'Auftrag sichtbar formulieren', text: 'Formuliere den Arbeitsauftrag kurz, konkret und so, dass die Lerngruppe ihn ohne zusätzliche Erklärung wiederfindet. Ergänze eine realistische Dauer und kontrolliere die Anzeige vor dem Start.' },
    { title: 'Raumansicht nutzen', text: 'Die Präsentationsansicht hebt Auftrag und Zeit für den Raum hervor. Beende oder aktualisiere die Arbeitsphase bewusst, damit keine veralteten Hinweise sichtbar bleiben.' },
  ], { tags: ['Präsentation', 'Arbeitsauftrag', 'Raumansicht'], steps: ['Arbeitsauftrag und Dauer eintragen.', 'Die Ansicht aus der Lerngruppenperspektive prüfen.', 'Timer starten und die Anzeige nach Abschluss aktualisieren.'], relatedArticleIds: ['work-phase', 'work-phase-timer', 'work-phase-monitor'] }),
  article('work-phase-signals', 'work-phase', 'Warnungen, Ton und Ampel verantwortungsvoll nutzen', 'Zeit- und Lautstärkehinweise verständlich und mit transparenter Absprache einsetzen.', ['warnung', 'ton', 'ampel', 'mikrofon', 'lautstaerke', 'lautstärke'], [
    { title: 'Signale dosieren', text: 'Zwischenwarnungen und Endsignale helfen bei der Zeitstruktur, wenn sie vorher erklärt wurden. Wähle sie so zurückhaltend, dass sie Arbeitsphasen unterstützen und nicht unnötig unterbrechen.' },
    { title: 'Ampel transparent einsetzen', text: 'Eine Mikrofonüberwachung braucht eine klare Absprache. Die Ampel ist eine Orientierung für die Gruppe und ersetzt weder Aufsicht noch pädagogische Rückmeldung.' },
  ], { tags: ['Warnsignale', 'Lautstärkeampel', 'Transparenz'], steps: ['Warnungen und Ampelschwellen passend einstellen.', 'Die Bedeutung der Signale mit der Lerngruppe klären.', 'Überwachung und Ton nach der Arbeitsphase bewusst beenden.'], relatedArticleIds: ['work-phase-monitor', 'work-phase-timer', 'work-phase-presentation'] }),
  article('qr-share-safely', 'qr', 'QR-Codes sicher teilen und vorab testen', 'Erzeugte Codes als Material bereitstellen, ohne falsche oder ungeprüfte Ziele zu verbreiten.', ['qr', 'teilen', 'testscan', 'link', 'herunterladen', 'material'], [
    { title: 'Ziel vorab prüfen', text: 'Kontrolliere Link oder Text vor dem Erzeugen. Bei Links ist ein Test auf dem vorgesehenen Gerät sinnvoll, besonders wenn der Zugang von einem Schulnetz abhängt.' },
    { title: 'Material bereitstellen', text: 'Lade den QR-Code erst nach dem Test herunter oder kopiere ihn in dein Material. Ein sichtbarer Hinweis zum Ziel hilft, wenn Lernende den Code später erneut verwenden.' },
  ], { tags: ['Teilen', 'Testscan', 'Linkprüfung'], steps: ['Link oder Text vollständig eingeben.', 'QR-Code erzeugen und mit einem Testscan prüfen.', 'Den geprüften Code für Druck oder digitale Kanäle bereitstellen.'], relatedArticleIds: ['qr-create-share', 'qr', 'qr-image-scan'] }),
  article('qr-result-safety', 'qr', 'Scan-Ergebnisse und Links sicher beurteilen', 'Gelesene Inhalte erst verstehen und dann kopieren oder öffnen.', ['qr', 'scan', 'link', 'sicherheit', 'decoder', 'zwischenablage'], [
    { title: 'Ergebnis lesen', text: 'Prüfe, ob der gelesene Inhalt ein Link oder freier Text ist. Bei unbekannten Links hilft es, Ziel und Schreibweise zu kontrollieren, statt direkt zu öffnen.' },
    { title: 'Sicher weiterarbeiten', text: 'Kopiere einen geprüften Inhalt bei Bedarf in die Zwischenablage. Kamera und Decoder können anschließend geschlossen werden, wenn sie nicht mehr benötigt werden.' },
  ], { tags: ['Scan-Ergebnis', 'Linksicherheit', 'Decoder'], steps: ['QR-Code aus Bild, Zwischenablage oder Kamera lesen.', 'Das erkannte Ergebnis sorgfältig prüfen.', 'Inhalt kopieren oder einen Link erst nach der Kontrolle öffnen.'], relatedArticleIds: ['qr-image-scan', 'qr-camera', 'qr-share-safely'] }),

  article('tools-own-window', 'allgemein', 'Werkzeuge in einem eigenen Fenster öffnen', 'Gruppen, Picker, Arbeitsphase, QR oder Nachschreiber neben Planung und Noten nutzen, etwa auf einem zweiten Bildschirm.', ['fenster', 'zweiter bildschirm', 'beamer', 'tab', 'reiter', 'abreißen'], [
    { title: 'Fenster öffnen', text: 'Klicke den Reiter eines Werkzeugs mit gedrückter Alt-Taste an oder ziehe ihn aus der Reiterleiste heraus. Das geht bei Gruppen, Picker, Arbeitsphase, QR und Nachschreiber. Alle anderen Bereiche bleiben im Hauptfenster.' },
    { title: 'Was im eigenen Fenster anders ist', text: 'Das Fenster arbeitet ohne deine Datenbank. Notendaten sind dort nicht erreichbar, und der Knopf zum Speichern der Datenbank meldet „Im eigenen Fenster nicht verfügbar“. Namenslisten, Gruppen und Pickerstände speicherst du weiterhin als eigene Datei. Der Nachschreiber übernimmt beim Öffnen deine Unterrichtszeiten, startet sonst leer und speichert den Vorgang nicht. Änderst du die Uhrzeiten später, schließe das Fenster und öffne es erneut. Deine Eingaben im Nachschreiber gehen dabei verloren, deshalb fragt der Browser vorher nach.' },
    { title: 'Typischer Einsatz', text: 'Zeige Timer oder Picker am Beamer, während du im Hauptfenster auf deinem Gerät weiterarbeitest. Prüfe vorher, dass auf dem gezeigten Bildschirm kein Notenbereich offen ist.' },
  ], { tags: ['Eigenes Fenster', 'Zweiter Bildschirm', 'Beamer'], steps: ['Den Reiter des Werkzeugs mit gedrückter Alt-Taste anklicken.', 'Das neue Fenster auf den gewünschten Bildschirm ziehen.', 'Das Werkzeug dort bedienen und das Fenster am Ende schließen.'], relatedArticleIds: ['work-phase-presentation', 'data-privacy-local'] }),
  article('database-manual-save', 'allgemein', 'Speichern ohne dauerhaften Dateizugriff', 'So arbeitest du sicher in Browsern, die TeachHelper keine Datei dauerhaft öffnen lassen.', ['manuell speichern', 'firefox', 'safari', 'download', 'ipad', 'browser', 'dateizugriff'], [
    { title: 'Woran du den Modus erkennst', text: 'In den Datenbank-Einstellungen steht der Hinweis, dass der Browser keinen dauerhaften Zugriff auf Datenbankdateien unterstützt. TeachHelper kann dann nicht von selbst in deine Datei schreiben. Empfohlen sind Edge oder Chrome auf Windows oder macOS.' },
    { title: 'Selbst speichern', text: 'Im Kopfbereich erscheint ein Speichern-Symbol. Es wird hervorgehoben, sobald es ungespeicherte Änderungen gibt. Ein Klick lädt die aktuelle Datenbank als Datei herunter. Bewahre immer die neueste Datei auf und lösche ältere erst nach einer Prüfung.' },
    { title: 'Nach dem Neustart', text: 'Wähle nach jedem Neustart zuerst über „Bestehende Datenbankdatei auswählen“ die zuletzt gespeicherte Datei. Wer versehentlich eine ältere Datei öffnet und weiterarbeitet, hat danach zwei verschiedene Stände.' },
  ], { tags: ['Manuell speichern', 'Browser', 'Download'], steps: ['Beim Start die zuletzt gespeicherte Datenbankdatei auswählen.', 'Nach Änderungen auf das hervorgehobene Speichern-Symbol klicken.', 'Die neue Datei am festen Speicherort ablegen, bevor du das Fenster schließt.'], relatedArticleIds: ['database-setup', 'data-backup', 'database-open-problems'] }),
  article('backup-restore', 'allgemein', 'Ein Backup einspielen', 'Einen früheren Stand zurückholen, ohne den aktuellen zu verlieren.', ['backup', 'wiederherstellen', 'importieren', 'zurückholen', 'alter stand', 'sicherung'], [
    { title: 'Wann das hilft', text: 'Ein Backup ersetzt alle aktuellen Daten durch einen früheren Stand, also Planung und Noten zusammen. Einzelne Kurse oder Stunden lassen sich so nicht zurückholen. Bei einem kleinen Fehler ist es meist schneller, ihn direkt zu korrigieren.' },
    { title: 'Was beim Import geschieht', text: 'TeachHelper sichert zuerst den bisherigen Stand mit dem Zusatz „vor-Import“ im Backup-Ordner und ersetzt dann die verbundene Datei. Schlägt der Import fehl, bleibt der alte Stand erhalten. Voraussetzung sind ein verbundener Backup-Ordner und keine offenen, ungespeicherten Eingaben.' },
    { title: 'Passwort des Backups', text: 'Für die Noten gilt nach dem Import das Passwort, das beim Erstellen des Backups gültig war. Hast du es seitdem geändert, brauchst du also das alte.' },
  ], { tags: ['Wiederherstellen', 'Backup importieren', 'Vor-Import-Sicherung'], steps: ['In den Einstellungen unter „Datenbank“ den Backup-Ordner prüfen.', '„Backup importieren“ wählen und die passende Datei „TeachHelper-Backup-…“ öffnen.', 'Mit „Ersetzen“ bestätigen und danach Planung und Noten stichprobenartig prüfen.'], relatedArticleIds: ['data-backup', 'grades-password', 'database-open-problems'] }),
  article('database-multiple-devices', 'allgemein', 'Dieselbe Datei auf mehreren Geräten nutzen', 'Schule und Zuhause mit einer Datenbank verbinden, ohne Änderungen zu überschreiben.', ['mehrere geräte', 'synchronisieren', 'cloud', 'nextcloud', 'onedrive', 'laptop', 'konflikt'], [
    { title: 'Ein gemeinsamer Speicherort', text: 'Lege die Datenbankdatei in einen Ordner, den dein Synchronisationsdienst auf beiden Geräten bereitstellt, und verbinde dort jeweils dieselbe Datei. TeachHelper überträgt selbst nichts ins Internet. Kläre vorher, ob der Dienst für schulische Daten zugelassen ist.' },
    { title: 'Wechsel zwischen Geräten', text: 'Kehrst du zum Fenster zurück, lädt TeachHelper einen neueren Dateistand automatisch, solange bei dir nichts ungespeichert ist. Warte nach dem Wechsel, bis der Dienst die Datei übertragen hat.' },
    { title: 'Gleichzeitiges Arbeiten vermeiden', text: 'Arbeite nicht gleichzeitig auf zwei Geräten. Wurde die Datei inzwischen anderswo geändert, überschreibt TeachHelper sie nicht ungefragt. Deine letzten Eingaben musst du dann unter Umständen auf dem neuen Stand wiederholen.' },
  ], { tags: ['Mehrere Geräte', 'Synchronisation', 'Konflikte'], steps: ['Die Datenbankdatei in einen synchronisierten Ordner legen.', 'Auf dem zweiten Gerät über „Bestehende Datenbankdatei auswählen“ dieselbe Datei verbinden.', 'Vor jedem Wechsel speichern und die Übertragung des Dienstes abwarten.'], relatedArticleIds: ['database-setup', 'data-backup', 'data-privacy-local'] }),
  article('school-year-change', 'allgemein', 'Ein neues Schuljahr beginnen', 'Das alte Jahr abschließen und mit Planung und Noten sauber neu starten.', ['schuljahr', 'jahreswechsel', 'neues jahr', 'sommerferien', 'archiv', 'neu anfangen'], [
    { title: 'Altes Jahr festhalten', text: 'Erzeuge über „Archivieren“ ein PDF mit Kursverläufen, Wochenansichten und Noten. Sollen die Noten enthalten sein, muss der Notenbereich entsperrt sein. Das PDF ist unverschlüsselt lesbar und gehört an einen geschützten Ort.' },
    { title: 'Mit einer neuen Datei starten', text: 'Lege über „Leere Datenbankdatei neu anlegen“ eine neue Datenbank an und wähle das Schuljahr. Die alte Datei bleibt unverändert und lässt sich jederzeit wieder auswählen. Kurse, Stundenplan und Lernende richtest du in der neuen Datei neu ein.' },
    { title: 'Oder in derselben Datei bleiben', text: 'Möchtest du alles in einer Datei behalten, blende abgeschlossene Kurse per Rechtsklick mit „In Randleiste ausblenden“ aus. In den Einstellungen unter „Anzeige“ holst du sie bei Bedarf zurück.' },
  ], { tags: ['Schuljahreswechsel', 'Archiv', 'Neue Datenbank'], steps: ['Das alte Schuljahr als PDF archivieren und ein Backup erstellen.', 'Eine leere Datenbankdatei für das neue Schuljahr anlegen.', 'Ferien, Kurse und Stundenplan eintragen und danach die Lernenden importieren.'], relatedArticleIds: ['planning-archive', 'database-setup', 'planning-series'] }),
  article('database-open-problems', 'allgemein', 'Wenn sich die Datenbank nicht öffnen lässt', 'Meldungen zum Dateizugriff verstehen und Schritt für Schritt beheben.', ['fehler', 'zugriff erlauben', 'zugriff ausstehend', 'datei nicht gefunden', 'beschädigt', 'laden'], [
    { title: 'Zugriff ausstehend', text: 'Nach einem Neustart fragt der Browser oft erneut nach der Erlaubnis. Klicke in den Datenbank-Einstellungen auf „Zugriff erlauben“ und bestätige die Rückfrage des Browsers. Die Datei selbst ist in diesem Fall in Ordnung.' },
    { title: 'Datei verschoben oder umbenannt', text: 'Wurde die Datei verschoben oder umbenannt oder ist das Laufwerk nicht verbunden, findet TeachHelper sie nicht mehr. Wähle sie über „Bestehende Datenbankdatei auswählen“ neu aus. Lege nicht vorschnell eine leere Datenbank an.' },
    { title: 'Datei wird abgelehnt', text: 'Meldet TeachHelper eine ungültige oder beschädigte Datei, prüfe zuerst, ob du wirklich die Datenbank gewählt hast und nicht etwa einen Sitzplan. Hilft das nicht, öffne ein aktuelles Backup. Bewahre die beschädigte Datei auf, bis alles wieder stimmt.' },
  ], { tags: ['Fehlermeldung', 'Zugriff erlauben', 'Datei fehlt'], steps: ['In den Einstellungen den Bereich „Datenbank“ öffnen und die Meldung lesen.', '„Zugriff erlauben“ anklicken oder die bestehende Datei neu auswählen.', 'Bei einer beschädigten Datei das neueste Backup verwenden.'], relatedArticleIds: ['database-setup', 'backup-restore', 'database-manual-save'] }),

  article('grades-roster-scan', 'grades', 'Namen aus einer gedruckten Liste einlesen', 'Eine Klassenliste abfotografieren oder als PDF öffnen und die Namen erkennen lassen.', ['scan', 'ocr', 'texterkennung', 'foto', 'pdf', 'klassenliste', 'abfotografieren'], [
    { title: 'Bild vorbereiten', text: 'Öffne „Teilnehmende verwalten“ und dort „Aus gedruckter Liste“. Möglich sind JPEG, PNG, WebP und PDF sowie ein Bild aus der Zwischenablage. Drehe die Seite bei Bedarf und beschneide sie so, dass nur Namen und auf Wunsch die Klassenspalte zu sehen sind.' },
    { title: 'Reihenfolge der Namen angeben', text: 'Wähle, ob die Liste „Vorname Nachname“ oder „Nachname, Vorname“ zeigt, und klicke auf „Namen erkennen“. Die Erkennung läuft auf deinem Gerät. Das Bild wird nicht hochgeladen.' },
    { title: 'Ergebnis prüfen', text: 'Vergleiche jede Zeile mit dem Ausdruck, besonders bei Umlauten und Doppelnamen. Der Hinweis „Angepasst: … – bitte prüfen“ zeigt Stellen, die TeachHelper verändert hat. Endgültig übernommen sind die Namen erst, wenn du auch die Teilnehmendenverwaltung speicherst.' },
  ], { tags: ['Texterkennung', 'Klassenliste', 'Scan'], steps: ['In „Teilnehmende verwalten“ die gedruckte Liste als Bild oder PDF laden.', 'Drehen, zuschneiden, Struktur wählen und „Namen erkennen“ anklicken.', 'Namen korrigieren, „Namen übernehmen“ wählen und die Verwaltung speichern.'], relatedArticleIds: ['grades-roster-transfer', 'grades-start', 'grades-photos-group'] }),
  article('grades-photos-group', 'grades', 'Einzelbilder aus einem Gruppenfoto gewinnen', 'Aus einem Klassenfoto Porträts ausschneiden und den Lernenden zuordnen.', ['gruppenfoto', 'klassenfoto', 'porträt', 'gesicht', 'ausschneiden', 'bilder'], [
    { title: 'Foto laden', text: 'Öffne in der Teilnehmendenverwaltung „Bilder aus Gruppenfoto“. Ein JPEG, PNG oder WebP lässt sich auswählen, hineinziehen oder einfügen und danach drehen und vergrößern. Je größer die Gesichter im Original sind, desto besser wird der Ausschnitt.' },
    { title: 'Gesichter zuordnen', text: 'Kreise ein Gesicht ein und ziehe den passenden Namen hinein oder tippe ihn an. Am Rand des Kreises änderst du die Größe. Ein Klick auf den Namen löst die Zuordnung wieder.' },
    { title: 'Übernehmen und prüfen', text: 'Mit „Bilder übernehmen“ landen die Ausschnitte bei den Personen. Speichere danach die Teilnehmendenverwaltung. Verwende nur Fotos, deren Nutzung mit den Beteiligten und der Schule geklärt ist.' },
  ], { tags: ['Porträts', 'Gruppenfoto', 'Bildausschnitt'], steps: ['„Bilder aus Gruppenfoto“ öffnen und das Foto laden.', 'Jedes Gesicht einkreisen und den passenden Namen zuordnen.', 'Bilder übernehmen und die Teilnehmendenverwaltung speichern.'], relatedArticleIds: ['name-learning-photos', 'name-learning-photo-privacy', 'grades-photos-reuse'] }),
  article('grades-photos-reuse', 'grades', 'Bilder aus anderen Kursen übernehmen', 'Vorhandene Porträts wiederverwenden, statt sie für jeden Kurs neu anzulegen.', ['bilder', 'fotos', 'porträt', 'kurs', 'wiederverwenden', 'übernehmen'], [
    { title: 'Wann es sich lohnt', text: 'Unterrichtest du eine Person in mehreren Kursen oder erneut im neuen Schuljahr, liegt ihr Bild oft schon vor. „Bilder aus anderen Kursen importieren“ sucht in deiner Datenbank danach.' },
    { title: 'Wie zugeordnet wird', text: 'Berücksichtigt werden nur Personen ohne Bild, deren Vor- und Nachname genau übereinstimmt. Gibt es mehrere Treffer, wird das Bild aus dem jüngsten Schuljahr bevorzugt. Unterschiedliche Schreibweisen führen zu keinem Treffer.' },
    { title: 'Kontrolle nicht vergessen', text: 'Bei gleichen Namen kann das Bild einer anderen Person erscheinen. Sieh die übernommenen Bilder kurz durch und speichere erst dann die Teilnehmendenverwaltung.' },
  ], { tags: ['Porträts', 'Wiederverwenden', 'Kurswechsel'], steps: ['Im Kursmenü „Teilnehmende verwalten“ öffnen.', '„Bilder aus anderen Kursen importieren“ anklicken.', 'Zugeordnete Bilder kontrollieren und speichern.'], relatedArticleIds: ['grades-photos-group', 'name-learning-photos', 'grades-roster-transfer'] }),
  article('grades-iserv-group', 'grades', 'Eine IServ-Gruppe mit Lernenden füllen', 'Die Kursliste aus TeachHelper in eine IServ-Gruppe übertragen, ohne jeden Namen zu tippen.', ['iserv', 'gruppe', 'lesezeichen', 'bookmarklet', 'mitglieder', 'verwaltung'], [
    { title: 'Einmalig einrichten', text: 'Öffne in der Teilnehmendenverwaltung „IServ-Gruppe bevölkern“ und ziehe das gleichnamige Lesezeichen in die Lesezeichenleiste deines Browsers. Dieser Schritt ist nur beim ersten Mal nötig.' },
    { title: 'Namen übertragen', text: 'Kopiere die Namen mit „Namen in Zwischenablage kopieren“. Öffne dann in IServ die Gruppe zum Bearbeiten, gehe zu den Mitgliedern und klicke auf das Lesezeichen. Bewege die Maus nicht, solange die Übernahme läuft. Du brauchst in IServ das Recht, Gruppen zu bearbeiten.' },
    { title: 'Ergebnis kontrollieren', text: 'IServ schlägt zu jedem Namen den besten Treffer vor. Bei gleichen oder abweichend geschriebenen Namen kann das die falsche Person sein. Prüfe deshalb die Mitgliederliste vor und nach dem Speichern in IServ.' },
  ], { tags: ['IServ', 'Gruppenmitglieder', 'Lesezeichen'], steps: ['Das Lesezeichen „IServ-Gruppe bevölkern“ in die Lesezeichenleiste ziehen.', 'Namen kopieren und die Mitgliederliste der IServ-Gruppe öffnen.', 'Lesezeichen anklicken, bestätigen, Mitglieder prüfen und in IServ speichern.'], relatedArticleIds: ['grades-roster-transfer', 'grades-start', 'grades-transfer'] }),
  article('grades-entry-modes', 'grades', 'Einzelnote, Bewertungseinheiten oder Vorkommnis', 'Den passenden Erfassungsmodus wählen, bevor du Ergebnisse einträgst.', ['modus', 'be', 'bewertungseinheiten', 'einzelnote', 'vorkommnis', 'punkte', 'eingabe'], [
    { title: 'Einzelnote und Bewertungseinheiten', text: '„Einzelnote“ passt, wenn die Note schon feststeht, etwa für mündliche Mitarbeit. Mit „Bewertungseinheiten“ trägst du erreichte Punkte je Aufgabe ein. Die Note berechnet TeachHelper dann aus deinen Prozentgrenzen.' },
    { title: 'Vorkommnis', text: 'Dieser Modus hält fest, bei wem etwas zutrifft, zum Beispiel fehlende Hausaufgaben. Er hat keine Gewichtung und fließt nicht als Note ein. Die Kategorien legst du in den Einstellungen unter „Vorkommnisse“ an.' },
    { title: 'Später wechseln', text: 'Beim Wechsel des Modus gehen bereits eingetragene Ergebnisse dieser Leistung verloren. TeachHelper fragt vorher nach. Entscheide dich deshalb, bevor du die Klasse durchgehst.' },
  ], { tags: ['Erfassungsmodus', 'Bewertungseinheiten', 'Vorkommnisse'], steps: ['Im Kurs die „Noteneingabe“ öffnen, bei Bedarf mit „Optionen“ die rechte Seitenleiste einblenden und die Leistung benennen.', 'Den Modus wählen, der zur Leistung passt.', 'Halbjahr und Kategorie prüfen und dann die Ergebnisse eintragen.'], relatedArticleIds: ['grades-entry', 'grades-tasks', 'grades-occurrences'] }),
  article('grades-tasks', 'grades', 'Aufgaben, Teilaufgaben und Zusatzaufgaben', 'Eine schriftliche Arbeit so gliedern, dass Punkte und Auswertung stimmen.', ['aufgabe', 'teilaufgabe', 'zusatzaufgabe', 'bonus', 'be1', 'be2', 'anforderungsbereich', 'afb'], [
    { title: 'BE1 und BE2', text: 'BE1 ist die erreichbare, BE2 die erreichte Punktzahl. Halbe Punkte sind erlaubt. Zu jeder Aufgabe kannst du einen Anforderungsbereich von I bis III angeben.' },
    { title: 'AFB-Vorgaben', text: '„AFB-Vorgaben“ unter „Werkzeuge“ zeigt, wie sich die BE auf die Anforderungsbereiche verteilen und ob das zum Kerncurriculum passt. Ein Warnsymbol an der Zeile bedeutet, dass eine Vorgabe nicht erfüllt ist.' },
    { title: 'Teilaufgaben', text: 'Mit Teilaufgaben bepunktest du a, b und c getrennt. Fasst du sie später zusammen, werden BE1 und BE2 addiert. Fehlende BE2 zählen dabei als 0.' },
    { title: 'Zusatzaufgaben', text: 'Bei einer Zusatzaufgabe zählen die erreichten Punkte mit, die erreichbaren erhöhen aber nicht die Gesamtsumme. Wer sie auslässt, hat keinen Nachteil. In der Tabelle ist sie als „Zusatz“ gekennzeichnet.' },
  ], { tags: ['Teilaufgaben', 'Zusatzaufgabe', 'Anforderungsbereiche'], steps: ['Im Modus „Bewertungseinheiten“ die Aufgaben mit BE1 anlegen.', 'Teilaufgaben ergänzen und bei Bedarf Zusatzaufgaben markieren.', 'Die Gesamtsumme mit der Arbeit vergleichen und dann BE2 eintragen.'], relatedArticleIds: ['grades-entry-modes', 'grades-scales-expectations', 'grades-points-import'] }),
  article('grades-points-import', 'grades', 'Erreichte Punkte aus einer CSV-Datei importieren', 'Punkte, die du in einer Tabelle erfasst hast, in einem Schritt übernehmen.', ['csv', 'be2', 'import', 'excel', 'tabelle', 'punkte', 'tabellenkalkulation'], [
    { title: 'Aufbau der Datei', text: 'Die Kopfzeile enthält die Aufgabenkennungen, so wie sie in der Noteneingabe stehen. Danach folgt je eine Zeile für alle Personen, die teilgenommen haben, in genau der angezeigten Reihenfolge. Namen sind nicht vorgesehen.' },
    { title: 'Erlaubte Werte', text: 'Möglich sind ganze und halbe Punkte von 0 bis zur jeweiligen BE1. Leere Zellen lassen einen vorhandenen Wert unverändert. So kannst du auch nur einzelne Aufgaben nachtragen.' },
    { title: 'Reihenfolge prüfen', text: 'Weil die Zuordnung nur über die Reihenfolge läuft, müssen Sortierung und Teilnahme in beiden Listen übereinstimmen. „In Entwurf übernehmen“ füllt zunächst nur die Eingabe. Vergleiche einige Personen, bevor du die Leistung speicherst.' },
  ], { tags: ['CSV-Import', 'BE2', 'Tabelle'], steps: ['Aufgaben mit BE1 anlegen und die Teilnahme aller Personen prüfen.', 'In der Seitenleiste „BE2-Import“ wählen und die Datei laden.', '„In Entwurf übernehmen“, Stichproben vergleichen und die Leistung speichern.'], relatedArticleIds: ['grades-tasks', 'grades-entry', 'data-import-export'] }),
  article('grades-latex-import', 'grades', 'Erwartungshorizont aus LaTeX füllen', 'Aufgaben und Lösungen aus deiner LaTeX-Arbeit in den Erwartungshorizont übernehmen.', ['latex', 'tex', 'erwartungshorizont', 'ewh', 'lösungen', 'klausurkopf'], [
    { title: 'Voraussetzung', text: 'Die Datei hat die Endung .tex, .ltx oder .latex, und die Aufgaben stehen in „Aufgabe“-Umgebungen. Auskommentierte Teile werden ignoriert. Der Import liegt im Dialog „Erwartungshorizont“ einer Leistung mit Bewertungseinheiten.' },
    { title: 'Nur Inhalte oder auch die Tabelle', text: 'Du entscheidest beim Import zwischen „Nur Erwartungshorizont ausfüllen“ und „Auch BE-Tabelle ergänzen“. Im zweiten Fall legt TeachHelper fehlende Aufgaben und Teilaufgaben an. Punkteverteilungen aus LaTeX füllen nur leere BE1-Felder.' },
    { title: 'Zusätzliche Angaben', text: 'Mit „Lösungen aus LaTeX einfügen“ und „Formale Daten aus LaTeX übernehmen“ steuerst du, was sonst noch einfließt. Eigene Makros und komplexe Formeln können anders aussehen als im Original. Sieh das erzeugte Word-Dokument deshalb immer durch.' },
    { title: 'Kompetenzerwartungen', text: 'Steht in der Präambel eine „Kompetenzerwartung“-Umgebung, übernimmt der Import auch diese Themen und Kompetenzen. Hat die Leistung schon andere, fragt TeachHelper vorher nach.' },
  ], { tags: ['LaTeX', 'Erwartungshorizont', 'Lösungen'], steps: ['Eine Leistung im Modus „Bewertungseinheiten“ öffnen und „Erwartungshorizont“ wählen.', '„Aus LaTeX-Datei Inhalte in EWH hinzufügen“ anklicken und die Datei laden.', 'Umfang wählen, Dokument generieren und in Word kontrollieren.'], relatedArticleIds: ['grades-scales-expectations', 'grades-tasks', 'grades-competence-expectations'] }),
  article('grades-word-templates', 'grades', 'Eigene Word-Vorlagen hinterlegen', 'Erwartungshorizont und Kompetenzerwartung im Layout deiner Schule ausgeben.', ['word', 'docx', 'vorlage', 'platzhalter', 'layout', 'briefkopf', 'erwartungshorizont'], [
    { title: 'Vorlage anpassen', text: 'Lade in den Einstellungen unter „Vorlagen“ die Word-Vorlage herunter und ändere Schrift, Kopfzeile oder Logo. Platzhalter wie <<Name>>, <<Note>>, <<Datum>> oder <<Aufgabenliste>> müssen unverändert stehen bleiben. TeachHelper ersetzt sie beim Erzeugen.' },
    { title: 'Ort und Kommentar', text: 'Den Ort und einen Standardkommentar trägst du am selben Platz ein. Sie erscheinen an den Stellen <<Ort>> und <<Kommentar>> in jedem neuen Dokument.' },
    { title: 'Nur für eine Arbeit abweichen', text: 'Soll ein Dokument einmalig anders aussehen, lade im Dialog „Erwartungshorizont“ eine geänderte Vorlage für diese Arbeit hoch. Mit „Eingebaute Vorlage wiederherstellen“ kehrst du in den Einstellungen jederzeit zum Original zurück.' },
  ], { tags: ['Word-Vorlage', 'Platzhalter', 'Layout'], steps: ['In den Noten-Einstellungen „Vorlagen“ öffnen und die Word-Vorlage herunterladen.', 'Layout in Word ändern und alle Platzhalter stehen lassen.', 'Eigene Vorlage hochladen und mit einer Testarbeit prüfen.'], relatedArticleIds: ['grades-scales-expectations', 'grades-competence-expectations', 'grades-latex-import'] }),
  article('grades-competence-expectations', 'grades', 'Eine Kompetenzerwartung erzeugen', 'Themen und Kompetenzen zu einer Arbeit als Word-Dokument für die Lerngruppe ausgeben.', ['kompetenz', 'kompetenzerwartung', 'themen', 'lernziele', 'vorbereitung', 'checkliste', 'latex', 'präambel'], [
    { title: 'Themen und Kompetenzen eingeben', text: 'Der Knopf „Kompetenzerwartung“ steht bei Leistungen mit Bewertungseinheiten bereit. Du kannst die Liste im Dialog eingeben oder aus der LaTeX-Datei deiner Arbeit laden.' },
    { title: 'Format in der LaTeX-Datei', text: 'Die Liste steht vor \\begin{document} zwischen \\begin{Kompetenzerwartung} und \\end{Kompetenzerwartung}. Eine Zeile mit „-“ am Anfang ist ein Thema, eine mit „--“ eine Kompetenz dazu. Zeilen mit „!“, Leerzeilen und Auskommentiertes werden übersprungen. Formatierungen entfallen, einfache Formeln erscheinen als lesbarer Text.' },
    { title: 'Mit Aufgaben verbinden', text: 'In der Noteneingabe kannst du jeder Aufgabe Kompetenzen zuordnen. Mit „Generieren“ entsteht das Word-Dokument. Kontrolliere vor der Weitergabe, ob es zum tatsächlichen Umfang der Arbeit passt.' },
  ], { tags: ['Kompetenzen', 'Lernziele', 'Word-Dokument'], steps: ['Eine Leistung im Modus „Bewertungseinheiten“ öffnen.', '„Kompetenzerwartung“ wählen und Themen mit Kompetenzen eintragen oder laden.', 'Dokument generieren, prüfen und für die Lerngruppe bereitstellen.'], relatedArticleIds: ['grades-scales-expectations', 'grades-word-templates', 'grades-follow-up'] }),
  article('grades-follow-up', 'grades', 'Nachbereitung nach einer Arbeit', 'Erkennen, wer welche Aufgabe noch einmal üben sollte.', ['nachbereitung', 'defizit', 'fördern', 'üben', 'diagnose'], [
    { title: 'Aufgaben auswählen', text: 'Markiere in der Noteneingabe mit „Nachbereitung vorschlagen“ die Aufgaben, die für den weiteren Unterricht wichtig sind. Nicht jede Aufgabe eignet sich dafür. Zusatzaufgaben etwa lässt du meist weg.' },
    { title: 'Wer angezeigt wird', text: 'TeachHelper schlägt eine Nachbereitung vor, wenn weniger als ein Drittel der erreichbaren Punkte erzielt wurde. Betroffene Felder sind gelb. Nicht eingetragene Punkte lösen keinen Hinweis aus.' },
    { title: 'Liste nutzen', text: '„Nachbereitung“ in der Seitenleiste zeigt je Aufgabe die betroffenen Lernenden, auch direkt nach dem Speichern. Die Hinweise können in den Erwartungshorizont einfließen. Betrachte sie als Anregung, nicht als vollständige Diagnose.' },
  ], { tags: ['Nachbereitung', 'Förderung', 'Diagnose'], steps: ['Im Modus „Bewertungseinheiten“ passende Aufgaben für die Nachbereitung markieren.', 'Punkte eintragen und gelbe Felder beachten.', '„Nachbereitung“ öffnen und Übungen für die Betroffenen planen.'], relatedArticleIds: ['grades-tasks', 'grades-scales-expectations', 'planning-content'] }),
  article('grades-transfer', 'grades', 'Noten in Schulmanager oder AbiWeb übertragen', 'Eine ganze Notenspalte per Lesezeichen eintragen, statt sie abzutippen.', ['schulmanager', 'abiweb', 'übertragen', 'lesezeichen', 'bookmarklet', 'zeugnisnoten'], [
    { title: 'Einmalig einrichten', text: 'Klicke in der Notenübersicht mit rechts auf eine Spalte und wähle „In Schulmanager/AbiWeb übertragen“. Prüfe die Nummer des ersten Notenfelds und ziehe das Lesezeichen „Schulmanager/AbiWeb-Import“ in die Lesezeichenleiste. Ändert sich die Nummer, musst du das Lesezeichen neu anlegen.' },
    { title: 'Noten kopieren und eintragen', text: 'Stelle Sortierung und Notensystem so ein wie auf der Zielseite und klicke auf „Noten in Zwischenablage kopieren“. Öffne dort die Noteneingabe und klicke auf das Lesezeichen. Vor dem Eintragen nennt eine Rückfrage die Zahl der Werte.' },
    { title: 'Unbedingt kontrollieren', text: 'Die Zuordnung läuft über die Reihenfolge, nicht über die Namen. Fehlt auf einer Seite eine Person, verrutschen alle folgenden Noten. Vergleiche deshalb Anfang, Mitte und Ende der Liste, bevor du auf der Zielseite speicherst. Leere Werte bleiben dort unverändert, Vorkommnisse sind nicht übertragbar.' },
  ], { tags: ['Schulmanager', 'AbiWeb', 'Notenübertragung'], steps: ['Spalte mit rechts anklicken und „In Schulmanager/AbiWeb übertragen“ öffnen.', 'Sortierung und Notensystem angleichen und die Noten kopieren.', 'Auf der Zielseite das Lesezeichen anklicken, Reihenfolge prüfen und speichern.'], relatedArticleIds: ['grades-reports', 'grades-structure', 'grades-iserv-group'] }),
  article('grades-warnings-simulation', 'grades', 'Versetzungswarnung simulieren', 'Vorab sehen, wie sich eine weitere Leistung auf die Jahresnote auswirken würde.', ['warnung', 'blauer brief', 'versetzung', 'simulation', 'prognose', 'jahresnote'], [
    { title: 'Was berechnet wird', text: 'Im Dialog „Versetzungswarnung (Simulation)“ nimmst du eine zusätzliche Note an und wählst Halbjahr, Kategorie und gegebenenfalls Unterkategorie. Die Tabelle stellt die aktuelle Jahresnote der simulierten gegenüber.' },
    { title: 'Ergebnisse lesen', text: 'Die Spalte „Veränderung“ zeigt, bei wem eine schwache Leistung die Jahresnote kippen lässt. Hast du eine Note von Hand festgesetzt, steht dort „manuell gesetzt“, denn sie ändert sich durch die Simulation nicht.' },
    { title: 'Grenzen', text: 'Gespeichert wird nichts, deine Noten bleiben unverändert. Ob eine Warnung verschickt wird, richtet sich nach den Vorgaben deiner Schule. Die Simulation liefert dafür nur eine Rechenhilfe.' },
  ], { tags: ['Simulation', 'Warnung', 'Jahresnote'], steps: ['Den Kurs öffnen und in der Seitenleiste „Versetzungswarnung“ wählen.', 'Simulierte Note, Halbjahr und Kategorie einstellen.', 'Veränderungen prüfen und betroffene Lernende notieren.'], relatedArticleIds: ['grades-structure', 'grades-final-override', 'grades-reports'] }),
  article('grades-accommodation', 'grades', 'Nachteilsausgleich festhalten', 'Vereinbarte Maßnahmen dort vermerken, wo du sie beim Bewerten brauchst.', ['nachteilsausgleich', 'nta', 'zeitzugabe', 'lrs', 'förderbedarf'], [
    { title: 'Eintrag anlegen', text: 'Öffne in der Seitenleiste „Nachteilsausgleich“ und füge eine Kachel hinzu. Suche die Person und beschreibe die Maßnahme kurz im Feld „NTA“, zum Beispiel eine Zeitzugabe. Pro Person gibt es eine Kachel.' },
    { title: 'Beim Bewerten nutzen', text: 'Der Dialog lässt sich in der Kursansicht und in der Noteneingabe öffnen. TeachHelper berechnet daraus nichts. Zeitzugaben oder angepasste Aufgaben berücksichtigst du selbst.' },
    { title: 'Nur das Nötige notieren', text: 'Die Angaben sind besonders schützenswert. Halte die Maßnahme fest, nicht die Diagnose, und öffne den Dialog nicht am Beamer. Gespeichert wird er verschlüsselt mit den Notendaten.' },
  ], { tags: ['Nachteilsausgleich', 'Zeitzugabe', 'Datenschutz'], steps: ['Im Kurs „Nachteilsausgleich“ in der Seitenleiste öffnen.', 'Kachel hinzufügen, Person suchen und die Maßnahme knapp eintragen.', 'Speichern und vor der nächsten Arbeit erneut nachsehen.'], relatedArticleIds: ['grades-protection', 'grades-entry', 'grades-privacy-mode'] }),
  article('grades-final-override', 'grades', 'Eine Gesamtnote selbst festsetzen', 'Vom errechneten Wert abweichen und die Abweichung später wiederfinden.', ['gesamtnote', 'festsetzen', 'überschreiben', 'zeugnisnote', 'manuell', 'pädagogisch'], [
    { title: 'Note ändern', text: 'Klicke in der Notenübersicht auf einen berechneten Gesamtwert und wähle die gewünschte Note. Der Dialog zeigt weiter an, was TeachHelper errechnet hat.' },
    { title: 'Folgen der Festsetzung', text: 'Eine festgesetzte Note bleibt stehen, auch wenn du später weitere Leistungen einträgst. Prüfe sie deshalb vor den Zeugnissen noch einmal. In der Warnungs-Simulation erscheint sie als „manuell gesetzt“.' },
    { title: 'Zurück zum Rechenwert', text: 'Öffne den Wert erneut und wähle „Auf errechnete Note“. Danach rechnet TeachHelper wieder mit. Halte den Grund einer Abweichung getrennt fest, damit du sie auf Nachfrage erklären kannst.' },
  ], { tags: ['Gesamtnote', 'Festsetzen', 'Zeugnisse'], steps: ['In der Notenübersicht den berechneten Gesamtwert anklicken.', 'Errechneten Wert vergleichen und die Note festsetzen.', 'Vor den Zeugnissen alle festgesetzten Noten noch einmal prüfen.'], relatedArticleIds: ['grades-reports', 'grades-structure', 'grades-warnings-simulation'] }),
  article('grades-occurrences', 'grades', 'Vorkommnisse und eigene Kategorien', 'Fehlende Hausaufgaben, Verspätungen oder gutes Arbeitsverhalten übersichtlich festhalten.', ['vorkommnis', 'hausaufgaben', 'verspätung', 'material', 'verhalten', 'kategorie'], [
    { title: 'Kategorien anlegen', text: 'In den Einstellungen unter „Vorkommnisse“ vergibst du Name, Symbol und Wertung, also negativ oder positiv. Fertige Vorschläge wie „Material fehlt“ oder „Gutes Sozialverhalten“ übernimmst du mit einem Klick.' },
    { title: 'Vorkommnisse eintragen', text: 'Wähle in der Noteneingabe den Modus „Vorkommnis“ und die Kategorie und markiere die betroffenen Personen. Im Kurs-Sitzplan geht das auch direkt am Platz.' },
    { title: 'Kategorien ändern oder löschen', text: 'Kategorien gelten für alle Kurse, mindestens eine muss bestehen bleiben. Löschst du eine, werden nach einer Rückfrage auch ihre bisherigen Einträge entfernt. Benenne sie im Zweifel lieber um.' },
  ], { tags: ['Hausaufgaben', 'Verspätung', 'Kategorien'], steps: ['In den Einstellungen die benötigten Kategorien anlegen.', 'In der Noteneingabe „Vorkommnis“ wählen und die Kategorie einstellen.', 'Betroffene Personen markieren und speichern.'], relatedArticleIds: ['grades-entry-modes', 'seatplan-grading', 'grades-structure'] }),
  article('grades-password', 'grades', 'Passwort für Noten ändern oder vergessen', 'Das Passwort sicher wechseln und wissen, was ohne Passwort noch möglich ist.', ['passwort', 'vergessen', 'ändern', 'verschlüsselung', 'entsperren'], [
    { title: 'Passwort ändern', text: 'Öffne in den Noten-Einstellungen „Verschlüsselung“ und wähle „Passwort ändern“. Du brauchst das bisherige Passwort. Das neue muss mindestens 12 Zeichen lang sein.' },
    { title: 'Passwort vergessen', text: 'Ohne Passwort lassen sich die Notendaten nicht wiederherstellen. Es gibt keine Hintertür und keine Rücksetz-Mail. Die Planung ist nicht verschlüsselt und bleibt nutzbar. Vielleicht hilft ein Backup, dessen Passwort du noch kennst.' },
    { title: 'Vorsorgen', text: 'Speichere das Passwort in einem Passwortmanager, nicht auf einem Zettel am Gerät. Ältere Backups behalten das Passwort, das bei ihrer Erstellung galt. Notiere nach einem Wechsel also auch, ab wann das neue gilt.' },
  ], { tags: ['Passwort ändern', 'Vergessenes Passwort', 'Verschlüsselung'], steps: ['Notenbereich entsperren und „Verschlüsselung“ in den Einstellungen öffnen.', '„Passwort ändern“ wählen und altes sowie neues Passwort eingeben.', 'Neues Passwort im Passwortmanager ablegen und ein frisches Backup erstellen.'], relatedArticleIds: ['grades-protection', 'backup-restore', 'data-privacy-local'] }),
  article('grades-privacy-mode', 'grades', 'Datenschutzmodus im Elterngespräch', 'Noten einer Person zeigen, ohne die übrige Lerngruppe offenzulegen.', ['datenschutzmodus', 'elterngespräch', 'elternsprechtag', 'notenmitteilung', 'verdecken'], [
    { title: 'Einschalten', text: 'Klicke in der Notenübersicht auf den Namen der Person oder schalte „Datenschutzmodus“ in der Seitenleiste ein. Alle anderen Zeilen werden verdeckt.' },
    { title: 'Zur nächsten Person', text: 'Mit den Pfeilknöpfen für die vorherige und nächste Person wechselst du, ohne die ganze Liste aufzudecken. Drehe den Bildschirm trotzdem erst nach dem Wechsel zu deinem Gegenüber.' },
    { title: 'Beenden', text: 'Mit Escape verlässt du den Modus, danach ist wieder die ganze Lerngruppe zu sehen. Drücke die Taste also erst, wenn niemand mehr mitliest. Sperre nach dem Gespräch den Notenbereich.' },
  ], { tags: ['Elterngespräch', 'Notenmitteilung', 'Datenschutz'], steps: ['Kurs vor dem Gespräch öffnen und die Person auswählen.', 'Datenschutzmodus einschalten und erst dann den Bildschirm zeigen.', 'Nach dem Gespräch abschirmen, mit Escape beenden und den Notenbereich sperren.'], relatedArticleIds: ['grades-protection', 'data-privacy-local', 'grades-reports'] }),
  article('grades-learner-search', 'grades', 'Lernende in allen Kursen suchen', 'Schnell herausfinden, in welchen deiner Kurse eine Person ist.', ['suche', 'suchen', 'lernendensuche', 'name', 'rufname', 'finden'], [
    { title: 'Suche öffnen', text: 'In der Kursansicht des Notenmoduls findest du „Lernendensuche“ in der Seitenleiste, ebenso im Modul „Namen“. Der Notenbereich muss entsperrt sein.' },
    { title: 'Namen eingeben', text: 'Du kannst nach Vor-, Nach- oder Rufnamen suchen. Auch ähnlich geschriebene Namen erscheinen, was bei unsicherer Schreibweise hilft.' },
    { title: 'Zum Kurs springen', text: 'Zu jeder Person stehen die Kurse, in denen sie eingetragen ist. Ein Klick auf einen Kurs öffnet dessen Teilnehmendenverwaltung und hebt die Person hervor. Taucht jemand doppelt auf, sind die Namen vermutlich unterschiedlich geschrieben.' },
  ], { tags: ['Lernendensuche', 'Rufname', 'Kurse'], steps: ['Notenbereich entsperren und „Lernendensuche“ öffnen.', 'Einen Teil des Namens eingeben.', 'Den passenden Kurs anklicken und die Angaben prüfen.'], relatedArticleIds: ['grades-roster-transfer', 'grades-start', 'name-learning-practice'] }),

  article('planning-shift', 'planning', 'Planung verschieben, wenn Stunden ausfallen', 'Themen eines Kurses um einen Termin nach hinten oder vorn rücken.', ['verschieben', 'zukunft', 'vergangenheit', 'nachholen', 'thema', 'rücken'], [
    { title: 'Nach hinten verschieben', text: 'Klicke die Stunde mit rechts an und wähle „Planung in Zukunft verschieben“. Thema und Notizen rücken auf den nächsten Termin des Kurses. Die Themen danach rücken mit, bis ein freier Termin erreicht ist. Doppelstunden werden als Einheit behandelt.' },
    { title: 'Nach vorn verschieben', text: '„Planung in Vergangenheit verschieben“ arbeitet in die andere Richtung, etwa wenn ihr schneller vorankommt als geplant. Auch hier muss davor ein freier Termin liegen.' },
    { title: 'Wenn es nicht geht', text: 'TeachHelper bricht ab, wenn kein freier Termin mehr vorhanden ist oder eine schriftliche Arbeit oder ein Entfall mitrücken würde. Diese verschiebst du nur, indem du sie selbst anklickst. Schaffe sonst zuerst Platz, zum Beispiel durch Zusammenlegen zweier Themen.' },
  ], { tags: ['Themen verschieben', 'Nachholen', 'Kursverlauf'], steps: ['Die erste betroffene Stunde mit rechts anklicken.', '„Planung in Zukunft verschieben“ oder „Planung in Vergangenheit verschieben“ wählen.', 'Im Kursverlauf prüfen, ob alle Themen am richtigen Termin stehen.'], relatedArticleIds: ['planning-cancel-exam', 'planning-content', 'planning-exceptions'] }),
  article('planning-cancel-exam', 'planning', 'Entfall und schriftliche Arbeit kennzeichnen', 'Besondere Stunden im Wochenplan auf einen Blick erkennbar machen.', ['entfall', 'ausfall', 'klassenarbeit', 'klausur', 'schriftliche arbeit', 'exkursion'], [
    { title: 'Entfall eintragen', text: 'Wähle nach einem Rechtsklick „Entfall“ und gib auf Wunsch einen Grund an, zum Beispiel Exkursion. Der Eintrag ersetzt das bisherige Thema. Willst du es behalten, verschiebe zuerst die Planung.' },
    { title: 'Schriftliche Arbeit eintragen', text: 'Über „Schriftliche Arbeit“ markierst du den Termin einer Klassenarbeit oder Klausur. Auch dabei wird das Thema ersetzt. Für einen Termin ohne Unterricht steht die Funktion nicht zur Verfügung.' },
    { title: 'Wieder aufheben', text: 'Dasselbe Menü bietet danach das Aufheben an. Das frühere Thema kehrt nicht zurück, du trägst es neu ein. Für ganze freie Tage und Ferien nutzt du statt Entfall die Einstellungen.' },
  ], { tags: ['Entfall', 'Klassenarbeit', 'Klausur'], steps: ['Bei Bedarf zuerst die vorhandene Planung verschieben.', 'Die Stunde mit rechts anklicken und „Entfall“ oder „Schriftliche Arbeit“ wählen.', 'Die Wochenansicht und die folgenden Termine prüfen.'], relatedArticleIds: ['planning-shift', 'planning-exceptions', 'grades-entry'] }),
  article('planning-double-ab', 'planning', 'Doppelstunden und A/B-Wochen einrichten', 'Den Stundenplan so abbilden, wie er tatsächlich stattfindet.', ['doppelstunde', 'a woche', 'b woche', 'gerade', 'ungerade', '14-tägig', 'wochenrhythmus', 'kalenderwoche'], [
    { title: 'Doppelstunde', text: 'Doppelklicke im Wochenraster auf die erste freie Stunde und stelle Start- und Endstunde ein. Eine Doppelstunde ist damit eine einzige Serie und keine zwei. Eine Pause zwischen den Stunden brauchst du nicht anzugeben.' },
    { title: 'A- und B-Woche', text: 'Bei „Wiederholung“ wählst du „Nur ungerade Wochen“ oder „Nur gerade Wochen“. Gemeint ist die Nummer der Kalenderwoche. Prüfe an einem Beispiel, welche davon an deiner Schule die A-Woche ist.' },
    { title: 'Einzeltermin und Jahreswechsel', text: 'Mit „Keine“ entsteht nur ein einzelner Termin. Nach dem Jahreswechsel kann sich der Rhythmus verschieben, wenn deine Schule nicht streng nach Kalenderwochen zählt. Kontrolliere deshalb die ersten Wochen im Januar.' },
  ], { tags: ['Doppelstunde', 'A/B-Wochen', 'Wiederholung'], steps: ['Freie Zelle doppelklicken und den Kurs wählen.', 'Start- und Endstunde sowie die Wiederholung einstellen.', 'Zwei aufeinanderfolgende Wochen im Raster kontrollieren.'], relatedArticleIds: ['planning-series', 'planning-series-partial', 'planning-lesson-times'] }),
  article('planning-duties', 'planning', 'Aufsichten und Termine ohne Unterricht', 'Pausenaufsicht, Konferenz oder Sprechstunde neben dem Unterricht eintragen.', ['aufsicht', 'pausenaufsicht', 'konferenz', 'sprechstunde', 'termin', 'besprechung'], [
    { title: 'Aufsicht anlegen', text: 'Klicke im Wochenraster auf die Pause nach der 2., 4. oder 6. Stunde. Gib eine Bezeichnung ein, zum Beispiel „Hof“, und lege Zeitraum und Wiederholung fest. Ein Klick auf eine bestehende Aufsicht öffnet sie zum Ändern.' },
    { title: 'Termin ohne Unterricht', text: 'Für regelmäßige Termine in Unterrichtsstunden legst du einen Kurs an und setzt „Termin ohne Unterricht“. Er erscheint im Wochenplan ohne Kursfarbe und taucht im Notenmodul nicht auf.' },
    { title: 'Nachträglich umstellen', text: 'Ein vorhandener Kurs wird per Rechtsklick mit „Als Termin ohne Unterricht“ umgestellt. Nutze das nicht für Kurse mit eingetragenen Noten. Soll ein Unterrichtskurs nur keine Noten bekommen, wähle im Notenmodul „Als Kurs ohne Noten“.' },
  ], { tags: ['Pausenaufsicht', 'Konferenz', 'Termin'], steps: ['Im Wochenraster die passende Pause anklicken.', 'Bezeichnung, Zeitraum und Wiederholung eintragen und speichern.', 'Für andere Termine einen Kurs mit „Termin ohne Unterricht“ anlegen.'], relatedArticleIds: ['planning-series', 'planning-courses', 'planning-double-ab'] }),
  article('planning-lesson-times', 'planning', 'Uhrzeiten der Unterrichtsstunden pflegen', 'Stunden mit Beginn und Ende versehen, damit andere Funktionen sie nutzen können.', ['uhrzeit', 'stundenzeiten', 'beginn', 'ende', 'klingel', 'zeitraster', '45 minuten'], [
    { title: 'Zeiten eintragen', text: 'Öffne in den Planungs-Einstellungen „Uhrzeiten“ und trage zu jeder Stunde Beginn und Ende ein. Beide Angaben sind nötig. Die Zeiten müssen aufsteigen und dürfen sich nicht überschneiden.' },
    { title: 'Wofür sie gebraucht werden', text: 'Das Notenmodul öffnet damit von selbst den Kurs, der gerade läuft. Die Nachschreiber-Suche ordnet Klausurzeiten den Stunden zu und erkennt, ob ein Termin in eine Freistunde fällt.' },
    { title: 'Bei Kurzstunden', text: 'Die Zeiten gelten für alle Tage. Für einzelne Tage mit Kurzstunden musst du nichts ändern. Beachte dann nur, dass der automatisch geöffnete Kurs nicht stimmen kann.' },
  ], { tags: ['Uhrzeiten', 'Stundenraster', 'Automatisch öffnen'], steps: ['In der Planung die Einstellungen und dort „Uhrzeiten“ öffnen.', 'Beginn und Ende aller Stunden eintragen.', 'Speichern und zur Unterrichtszeit prüfen, ob der richtige Kurs geöffnet wird.'], relatedArticleIds: ['nachschreiber-find', 'planning-double-ab', 'settings-theme'] }),
  article('planning-qualification-phase', 'planning', 'Abweichende Termine in der Qualifikationsphase', 'Halbjahresenden der Oberstufe eintragen, die vom übrigen Schuljahr abweichen.', ['qualifikationsphase', 'oberstufe', 'q1', 'q2', 'abitur', 'halbjahr', 'jahrgang 12', 'jahrgang 13'], [
    { title: 'Warum eigene Daten', text: 'In der Oberstufe enden Halbjahre oft früher als in der Sekundarstufe I. Trage diese Termine ein, damit Markierungen und neue Serien für die Jahrgänge 12 und 13 passen.' },
    { title: 'Wo du sie findest', text: 'In den Planungs-Einstellungen steht unter „Ferien & Unterrichtsfreie Tage“ der Bereich „Abweichende Regelungen für die Qualifikationsphase“. Dort stehen die Enden der Schulhalbjahre 1, 3 und 4. Klicke eine Zeile an und wähle das Datum.' },
    { title: 'Was sich ändert', text: 'Markiert wird der letzte Termin vor dem Ende von Halbjahr 1 bei Kursen in Jahrgang 12 und von Halbjahr 3 in Jahrgang 13. Neue Serien in Jahrgang 13 enden als Vorschlag mit Halbjahr 4. Bestehende Serien werden nicht gekürzt, prüfe also ihr Enddatum.' },
  ], { tags: ['Oberstufe', 'Halbjahresende', 'Abitur'], steps: ['Beim Kurs den richtigen Jahrgang eintragen.', 'In den Einstellungen die Enddaten der Qualifikationsphase festlegen und speichern.', 'Im Kursverlauf die Halbjahresgrenze kontrollieren.'], relatedArticleIds: ['planning-series', 'planning-exceptions', 'planning-courses'] }),
  article('planning-series-partial', 'planning', 'Eine Serie teilweise ändern oder löschen', 'Stundenplanwechsel mitten im Schuljahr eintragen, ohne die Vergangenheit zu verändern.', ['serie ändern', 'serie löschen', 'stundenplanwechsel', 'ab datum', 'halbjahreswechsel'], [
    { title: 'Ab einem Termin ändern', text: 'Klicke die erste Stunde, für die der neue Plan gilt, mit rechts an und wähle „Serie anpassen“. Im Dialog steht dieses Datum bei „Ab Termin“. Die Änderung gilt von dort an, frühere Stunden bleiben, wie sie sind.' },
    { title: 'Die ganze Serie ändern', text: 'Soll die Änderung für alle Termine gelten, öffne „Serie anpassen“ an der ersten Stunde der Serie. Bei langen Serien findest du sie am schnellsten im Kursverlauf oder über den Minikalender.' },
    { title: 'Löschen', text: 'Das Löschen im selben Dialog folgt derselben Regel: Es entfernt die angeklickte und alle späteren Stunden der Serie. Eingetragene Themen dieser Stunden gehen dabei verloren. Fällt nur ein Termin aus, nutze stattdessen „Entfall“.' },
  ], { tags: ['Serie anpassen', 'Stundenplanwechsel', 'Serie löschen'], steps: ['Zur ersten Woche mit dem neuen Stundenplan blättern.', 'Stunde mit rechts anklicken und „Serie anpassen“ wählen.', 'Datum bei „Ab Termin“ prüfen, ändern oder löschen und das Raster kontrollieren.'], relatedArticleIds: ['planning-series', 'planning-double-ab', 'planning-cancel-exam'] }),

  article('seatplan-grading', 'seatplan', 'Noten und Vorkommnisse am Sitzplatz erfassen', 'Mündliche Noten eintragen, während du auf den Plan der Klasse schaust.', ['noten am platz', 'mündliche note', 'vorkommnis', 'sitzplatz', 'mitarbeit'], [
    { title: 'Kurs-Sitzplan öffnen', text: 'Klicke in der Planung auf das Stuhlsymbol der Stunde. Der Sitzplan öffnet sich mit dem Kurs und, sofern möglich, mit der Noteneingabe für diesen Tag. Der Notenbereich muss dafür entsperrt sein.' },
    { title: 'Erfassungsart wählen', text: 'Oben stellst du bei „Erfassungsart wählen“ eine Einzelnote oder eine Vorkommnis-Kategorie ein. Danach trägst du die Werte direkt an den Plätzen ein. Mit der Tab-Taste geht es zum nächsten Platz, mit der Pfeiltaste nach unten überspringst du eine Person.' },
    { title: 'Speichern', text: 'Die Eingaben werden gesammelt und erst mit „Eingaben speichern“ in das Notenmodul übernommen, nicht in die Sitzplan-Datei. Beim Verlassen fragt TeachHelper nach, falls noch etwas offen ist.' },
  ], { tags: ['Mündliche Noten', 'Am Sitzplatz', 'Vorkommnisse'], steps: ['In der Planung das Stuhlsymbol der aktuellen Stunde anklicken.', 'Erfassungsart wählen und Werte an den Plätzen eintragen.', '„Eingaben speichern“ anklicken und die Leistung im Notenmodul prüfen.'], relatedArticleIds: ['grades-occurrences', 'grades-entry-modes', 'seatplan-course-variants'] }),
  article('seatplan-pairs', 'seatplan', '2er-Tische einplanen', 'Nebeneinanderliegende Plätze als gemeinsamen Tisch behandeln.', ['2er tisch', 'zweiertisch', 'doppeltisch', 'paar', 'nachbar', 'verbinden'], [
    { title: 'Drei Einstellungen', text: 'Bei „2er-Tische“ wählst du „Zulässig“, „Symbole ausgeblendet“ oder „Unzulässig“. Mit ausgeblendeten Symbolen bleiben die Tische erhalten, der Plan wirkt aber ruhiger, zum Beispiel für den Ausdruck.' },
    { title: 'Tische verbinden und lösen', text: 'Verbinde zwei benachbarte Plätze über das Symbol dazwischen. Ein Klick auf das Symbol eines bestehenden Tisches löst die Verbindung, mit Ziehen verschiebst du beide Plätze zusammen.' },
    { title: 'Wirkung auf Vorschläge', text: 'Wer an einem 2er-Tisch sitzt, gilt als direkt benachbart. Lege Tische deshalb fest, bevor du Wünsche zu Sitznachbarn auswerten oder einen Vorschlag erzeugen lässt.' },
  ], { tags: ['2er-Tische', 'Sitznachbarn', 'Raumaufbau'], steps: ['Raumform wählen und die Plätze festlegen.', '„2er-Tische“ auf „Zulässig“ stellen und benachbarte Plätze verbinden.', 'Das leere Raster prüfen und erst danach Lernende verteilen.'], relatedArticleIds: ['seatplan-room', 'seatplan-suggestions', 'seatplan-score-conflicts'] }),
  article('seatplan-gender-mix', 'seatplan', 'Geschlechterverteilung berücksichtigen', 'Einstellen, wie stark ein Vorschlag die Lerngruppe durchmischt.', ['geschlecht', 'durchmischung', 'jungen', 'mädchen', 'divers', 'mischen'], [
    { title: 'Angaben ergänzen', text: 'In den Sitzkriterien gibst du bei Bedarf m, w oder d an. „Geschlecht vermuten“ füllt leere Angaben anhand der Vornamen. Das ist nur eine Schätzung: Prüfe jede Angabe und lass sie im Zweifel leer.' },
    { title: 'Grad der Durchmischung', text: 'Der Regler reicht von „Egal“ bis „Zwingend“. Je höher er steht, desto stärker gewichtet der Vorschlag gemischte Nachbarschaften gegenüber anderen Wünschen. „Zwingend“ kann sinnvolle Sitzordnungen verhindern.' },
    { title: 'Maßvoll einsetzen', text: 'Oft reichen Sitznachbarn, Abstand zur Tafel und Ruhe als Kriterien aus. Nutze die Angabe nur, wenn sie pädagogisch hilft, und zeige die Kriterientabelle nicht der Lerngruppe.' },
  ], { tags: ['Durchmischung', 'Geschlecht', 'Sitzkriterien'], steps: ['Die Sitzkriterien öffnen und nur nötige Angaben ergänzen.', 'Vermutete Angaben einzeln prüfen.', 'Grad der Durchmischung einstellen und einen Vorschlag vergleichen.'], relatedArticleIds: ['seatplan-suggestions', 'seatplan-score-conflicts', 'data-privacy-local'] }),
  article('seatplan-score-conflicts', 'seatplan', 'Score lesen und widersprüchliche Wünsche lösen', 'Verstehen, wie gut ein Plan die Kriterien erfüllt und warum etwas nicht klappt.', ['score', 'gesamtscore', 'konflikt', 'widerspruch', 'kriterien', 'wünsche'], [
    { title: 'Gesamtscore', text: 'Der Gesamtscore fasst zusammen, wie gut der Plan die Kriterien erfüllt. Ein Klick darauf öffnet die Gesamtübersicht. Er hilft beim Vergleich zweier Varianten derselben Lerngruppe, nicht zwischen verschiedenen Klassen.' },
    { title: 'Score am Platz', text: 'Der Score an einem Platz zeigt nach einem Klick, welche Wünsche dieser Person erfüllt sind und welche nicht. Mit „Scores ausblenden“ machst du den Plan wieder übersichtlich.' },
    { title: 'Widersprüche', text: 'Bei „Widersprüchliche Sitzwünsche“ passen Angaben nicht zusammen, etwa wenn dieselbe Person als guter und als schlechter Sitznachbar eingetragen ist. Entferne einen der Einträge. Für „weit vorne“ muss außerdem eine Lehrkraftposition gesetzt sein.' },
  ], { tags: ['Gesamtscore', 'Sitzwünsche', 'Konflikte'], steps: ['Einen Vorschlag erzeugen und den Gesamtscore öffnen.', 'Plätze mit niedrigem Score anklicken und unerfüllte Wünsche lesen.', 'Kriterien vereinfachen, Belegung zurücksetzen und erneut vorschlagen lassen.'], relatedArticleIds: ['seatplan-suggestions', 'seatplan-variants-output', 'seatplan-pairs'] }),
  article('seatplan-course-variants', 'seatplan', 'Mehrere Sitzpläne pro Kurs nach Raum und Stunde', 'Für Fachraum und Klassenraum jeweils automatisch den passenden Plan öffnen.', ['raum', 'fachraum', 'mehrere sitzpläne', 'zuordnen', 'variante', 'stunden'], [
    { title: 'Im Notenmodul speichern', text: 'Speichere den Sitzplan eines Kurses mit „Im Notenmodul“. Er liegt dann verschlüsselt bei den Notendaten und erscheint unter „Gespeicherte Sitzpläne“. „Separate Sitzplan-Datei“ erzeugt dagegen eine eigene Datei.' },
    { title: 'Raum und Stunden zuordnen', text: 'Über das Einstellungssymbol eines gespeicherten Plans gibst du ein Raumkürzel an und wählst die Stunden, für die er gilt. Öffnest du den Sitzplan aus einer dieser Stunden, erscheint der passende Plan.' },
    { title: 'Plan für einen anderen Kurs nutzen', text: 'Beim Laden eines anderen Kurses fragt TeachHelper nach. „Kurs wechseln“ öffnet den anderen Kurs. Mit „Sitzplan übernehmen“ behältst du die aktuelle Anordnung für den neuen Kurs. Prüfe danach die Belegung.' },
  ], { tags: ['Fachraum', 'Raumkürzel', 'Kurs-Sitzplan'], steps: ['Den Kurs-Sitzplan erstellen und „Im Notenmodul“ speichern.', '„Raum und Stunden zuordnen“ öffnen, Raumkürzel und Stunden festlegen.', 'Aus der Planung per Stuhlsymbol prüfen, ob der richtige Plan erscheint.'], relatedArticleIds: ['seatplan-course-binding', 'seatplan-variants-output', 'seatplan-grading'] }),

  article('name-learning-hints', 'name-learning', 'Tipp und Wiederholungsabstände verstehen', 'Nachvollziehen, wann eine Karte wiederkommt und was ein Tipp daran ändert.', ['tipp', 'wiederholung', 'intervall', 'fällig', 'karteikarten', 'lernstand'], [
    { title: 'Abstände', text: 'Mit jedem „Gewusst“ wächst der Abstand bis zur nächsten Abfrage: zuerst ein Tag, dann 2, 4 und 7 Tage, später bis zu 90 Tage. „Nicht gewusst“ setzt die Karte ganz an den Anfang zurück.' },
    { title: 'Tipp', text: 'Der Tipp zeigt vier Namen zur Auswahl. Tippst du richtig, geht die Karte eine Stufe zurück, statt aufzusteigen. Bei einer falschen Wahl beginnt sie von vorn. Der Tipp ist also besser als „Nicht gewusst“, aber kein vollwertiges „Gewusst“.' },
    { title: 'Kurz und regelmäßig', text: 'Zufälliges Üben verändert den Lernstand nicht und eignet sich zum Auffrischen vor der Stunde. Für dauerhaftes Behalten zählen die fälligen Karten, am besten an mehreren Tagen je ein paar Minuten.' },
  ], { tags: ['Tipp', 'Wiederholungsabstand', 'Lernstand'], steps: ['Fällige Karten der gewünschten Kurse starten.', 'Erst überlegen, dann bei Bedarf den Tipp nutzen.', 'Ehrlich bewerten und an den nächsten Tagen fällige Karten wiederholen.'], relatedArticleIds: ['name-learning-modes', 'name-learning-selection-progress', 'name-learning-practice'] }),
  article('groups-course-roster', 'groups', 'Eine Kursliste aus den Noten übernehmen', 'Gruppen, Picker und Sitzplan mit der Liste eines vorhandenen Kurses füllen.', ['kursliste', 'notenmodul', 'importieren', 'kursbindung', 'namensliste', 'csv'], [
    { title: 'Liste übernehmen', text: 'Klicke in der Seitenleiste auf „Aus Notenmodul importieren“ und wähle den Kurs. Ist der Notenbereich gesperrt, entsperrst du ihn zuerst. Du sparst dir damit eine CSV-Datei und das doppelte Pflegen von Namen.' },
    { title: 'Kursbindung', text: 'Die Liste bleibt mit dem Kurs verbunden. Sie steht auch im Picker bereit. Namen korrigierst du deshalb im Notenmodul und nicht in der Gruppenansicht.' },
    { title: 'Bindung lösen', text: 'Mit „Kursbindung lösen“ arbeitest du wieder mit einer eigenen Liste, zum Beispiel für eine gemischte Projektgruppe. Sichere eine bestehende Einteilung vorher als Datei.' },
  ], { tags: ['Kursliste', 'Notenmodul', 'Kursbindung'], steps: ['In Gruppen „Aus Notenmodul importieren“ anklicken.', 'Notenbereich bei Bedarf entsperren und den Kurs auswählen.', 'Freie Lernende kontrollieren und die Gruppengröße festlegen.'], relatedArticleIds: ['groups-import', 'groups-create', 'picker-availability-source'] }),
  article('picker-weights-duration', 'random-picker', 'Gewichte und Drehzeit im Picker einstellen', 'Chancen je Person verändern und die Länge der Ziehung anpassen.', ['gewicht', 'doppelt', 'dreifach', 'sicher', 'unmöglich', 'drehzeit', 'sekunden'], [
    { title: 'Fünf Stufen', text: 'In den Auswahlbedingungen stellst du je Name „unmöglich“, „normal“, „doppelt“, „dreifach“ oder „sicher“ ein. „Doppelt“ bedeutet die doppelte Chance gegenüber „normal“. „Unmöglich“ nimmt eine Person aus, etwa weil sie fehlt.' },
    { title: '„Sicher“ bewusst einsetzen', text: 'Bei „sicher“ steht das Ergebnis schon vor dem Drehen fest, die Animation zeigt keinen Zufall mehr. Setze die Stufe danach zurück. Sprich mit der Lerngruppe offen darüber, dass Gewichtungen möglich sind.' },
    { title: 'Drehzeit und Wiederholungen', text: 'Die Drehzeit lässt sich zwischen 1 und 10 Sekunden einstellen, kurze Zeiten passen gut für viele Ziehungen hintereinander. Auf Wunsch schaltet TeachHelper gezogene Namen automatisch auf „unmöglich“, bis du sie zurücksetzt.' },
  ], { tags: ['Gewichtung', 'Drehzeit', 'Auswahlchance'], steps: ['Die Auswahlbedingungen öffnen und fehlende Personen auf „unmöglich“ setzen.', 'Bei Bedarf Gewichte ändern und die automatische Deaktivierung einschalten.', 'Drehzeit einstellen und eine Probeziehung starten.'], relatedArticleIds: ['picker-conditions', 'picker-repeat-fairness', 'picker-availability-source'] }),
  article('work-phase-mic-problems', 'work-phase', 'Wenn die Lautstärkeampel nicht reagiert', 'Mikrofon, Berechtigung und Schwellenwerte der Reihe nach prüfen.', ['mikrofon', 'zugriff verweigert', 'kein mikrofon', 'ampel', 'dezibel', 'schwelle', 'fehler'], [
    { title: 'Kein Mikrofon gefunden', text: 'Bei „Kein Mikrofon angeschlossen“ erkennt der Browser kein Eingabegerät. Schließe ein Mikrofon an oder aktiviere das eingebaute in den Systemeinstellungen. Starte danach die Überwachung erneut.' },
    { title: 'Zugriff verweigert', text: 'Hast du die Rückfrage abgelehnt, fragt der Browser nicht noch einmal. Erlaube das Mikrofon über das Symbol neben der Adresse. TeachHelper misst nur den Pegel und zeichnet nichts auf.' },
    { title: 'Ampel immer grün oder immer rot', text: 'Dann passen die Schwellen nicht zu Raum und Gerät. Voreingestellt sind 60 und 70 dB. Miss einmal bei Stille und einmal bei normaler Gruppenarbeit und setze die Schwellen dazwischen. Die Werte sind Richtwerte, keine geeichte Messung.' },
  ], { tags: ['Mikrofon', 'Berechtigung', 'Schwellenwerte'], steps: ['Meldung lesen und prüfen, ob ein Mikrofon angeschlossen ist.', 'Mikrofonzugriff im Browser erlauben und die Überwachung neu starten.', 'Schwellen bei typischer Arbeitslautstärke anpassen.'], relatedArticleIds: ['work-phase-monitor', 'work-phase-signals', 'data-privacy-local'] }),
  article('qr-not-recognized', 'qr', 'Wenn ein QR-Code nicht erkannt wird', 'Häufige Ursachen bei Bild, Zwischenablage und Kamera beheben.', ['nicht erkannt', 'kein qr code gefunden', 'unscharf', 'kamera', 'bildformat', 'fehler', 'lesen'], [
    { title: 'Bild verbessern', text: 'Bei „In diesem Bild wurde kein QR-Code gefunden“ ist der Code oft zu klein, unscharf oder angeschnitten. Schneide das Bild so zu, dass der Code groß zu sehen ist und rundum ein heller Rand bleibt.' },
    { title: 'Format und Zwischenablage', text: 'Unterstützt werden PNG, JPEG, WebP, GIF und BMP. Eine PDF-Seite musst du vorher als Bild speichern oder als Bildschirmfoto kopieren. Findet sich in der Zwischenablage kein Bild, hast du vermutlich nur einen Link kopiert.' },
    { title: 'Kamera', text: 'Halte den Code ruhig, vermeide Spiegelungen und gehe etwas auf Abstand, wenn die Kamera nicht scharf stellt. Startet sie gar nicht, fehlt meist die Berechtigung im Browser. Beende den Scan danach.' },
  ], { tags: ['Fehlerhilfe', 'Bildqualität', 'Kamera'], steps: ['Prüfen, ob der Code vollständig, scharf und groß genug zu sehen ist.', 'Bild zuschneiden oder in einem unterstützten Format speichern.', 'Erneut lesen oder auf die Kamera ausweichen.'], relatedArticleIds: ['qr-image-scan', 'qr-camera', 'qr-result-safety'] }),

  article('nachschreiber-find', 'nachschreiber', 'Einen Nachschreibtermin finden', 'Vorhandene Klausurtermine nutzen, bei denen eine Aufsicht schon im Raum ist.', ['nachschreiben', 'nachschreibklausur', 'nachholtermin', 'klausur', 'arbeit', 'versäumt', 'termin'], [
    { title: 'Die Idee', text: 'Schreibt eine andere Lerngruppe eine Arbeit, kann jemand dort mitschreiben. „Nachschreiber“ sucht aus deinen Klausurenplänen solche Termine heraus, die lang genug sind und zum gewählten Zeitraum passen.' },
    { title: 'Angaben machen', text: 'Trage Jahrgang und Klasse ein, der Name ist freiwillig. Mehrere Prüflinge sucht TeachHelper gemeinsam. Gib außerdem die Dauer von 1 bis 4 Unterrichtsstunden an und, wenn bekannt, gemeinsame Freistunden.' },
    { title: 'Zeitraum eingrenzen', text: 'Ohne Startdatum beginnt die Suche morgen. Ein Enddatum hilft, wenn die Noten bald feststehen müssen. Ein Vorschlag ist noch keine Zusage: Frage immer zuerst die Lehrkraft, die dort Aufsicht führt.' },
  ], { tags: ['Nachschreibtermin', 'Klausur', 'Aufsicht'], steps: ['Aktuelle Klausurenpläne laden.', 'Prüflinge, Freistunden, Dauer und Zeitraum eintragen.', '„Vorschläge anzeigen“ anklicken und einen Termin auswählen.'], relatedArticleIds: ['nachschreiber-schedules', 'nachschreiber-suggestions', 'nachschreiber-messages'] }),
  article('nachschreiber-schedules', 'nachschreiber', 'Klausurenpläne als CSV oder PDF laden', 'Den Export aus IServ und PDF-Pläne einlesen und aktuell halten.', ['klausurenplan', 'csv', 'pdf', 'iserv', 'export', 'import', 'aktualisieren'], [
    { title: 'CSV aus IServ', text: 'Gib den Teil deiner IServ-Adresse vor „.de“ ein, dann führt ein Link zum Klausurenplan. Exportiere ihn dort und lade die CSV-Datei. Sie enthält Titel, Kalenderwoche, Datum, Beginn, Ende, Gruppen und Lehrkraft.' },
    { title: 'PDF-Pläne', text: 'PDFs müssen echten Text enthalten und ein Wochenraster von Montag bis Freitag zeigen. Eingescannte oder passwortgeschützte Dateien lassen sich nicht lesen. Als Uhrzeiten gelten die Unterrichtszeiten aus deiner Planung.' },
    { title: 'Mehrere Dateien', text: 'Du kannst mehrere Pläne gleichzeitig laden, doppelte Termine werden zusammengeführt. Klausurenpläne ändern sich oft. Mit „Aktualisieren“ ersetzt du eine einzelne Datei durch die neue Fassung. Ältere Pläne kennzeichnet TeachHelper.' },
  ], { tags: ['Klausurenplan', 'IServ-Export', 'PDF'], steps: ['Klausurenplan in IServ öffnen und als CSV exportieren.', 'Datei in den Bereich „Nachschreiber“ ziehen oder dort auswählen.', 'Anzahl der gelesenen Klausuren mit dem Plan vergleichen.'], relatedArticleIds: ['nachschreiber-find', 'planning-lesson-times', 'nachschreiber-saving'] }),
  article('nachschreiber-suggestions', 'nachschreiber', 'Vorschläge und Rangfolge verstehen', 'Erkennen, warum ein Termin oben steht und welcher zur Person passt.', ['rangfolge', 'vorschläge', 'freistunde', 'kalenderwoche', 'belastung', 'reihenfolge'], [
    { title: 'Was aussortiert wird', text: 'Gezeigt werden nur Termine anderer Lerngruppen, die lang genug sind. Tage, an denen die Klasse des Prüflings laut CSV-Plan selbst schreibt, entfallen.' },
    { title: 'Reihenfolge', text: 'Wochen mit höchstens einer eigenen Arbeit stehen vorn, dann folgen Wochen mit zwei. Wochen mit drei oder mehr stehen ganz hinten und sind hervorgehoben. Innerhalb dieser Gruppen kommen Termine zuerst, die in eine Freistunde fallen, danach zählt das Datum.' },
    { title: 'Spalte „Bereits eingetragene Arbeiten in der KW“', text: 'Sie zeigt, wie viele Arbeiten die Klasse in dieser Woche schon schreibt. Bei mehreren Klassen steht dort die höchste Zahl. Ein Strich bedeutet, dass die Zahl nicht ermittelt werden kann, zum Beispiel bei PDF-Plänen. Frage dann selbst nach.' },
  ], { tags: ['Rangfolge', 'Freistunden', 'Belastung'], steps: ['Vorschläge anzeigen und die oberen Zeilen vergleichen.', 'Auf Freistunden und die Zahl der Arbeiten in der Woche achten.', 'Den Termin mit dem Prüfling und den Lehrkräften abstimmen.'], relatedArticleIds: ['nachschreiber-find', 'nachschreiber-messages', 'nachschreiber-schedules'] }),
  article('nachschreiber-messages', 'nachschreiber', 'Nachrichten zum Nachschreibtermin vorbereiten', 'Aufsicht, Lehrkraft und Prüfling mit fertigen Textentwürfen informieren.', ['nachricht', 'mail', 'aufsicht anfragen', 'informieren', 'text kopieren', 'vorlage'], [
    { title: 'Drei Entwürfe', text: 'Neben jedem Vorschlag stehen „Aufsicht anfragen“ und „Prüfling informieren“. „Reguläre Lehrkraft informieren“ kommt hinzu, wenn der Termin nicht vollständig in Freistunden liegt, der Prüfling also Unterricht verpasst.' },
    { title: 'Text anpassen', text: 'Wähle aus, für welche Prüflinge die Nachricht gilt, und ändere den Text direkt im Fenster. Platzhalter in eckigen Klammern wie [XXX] für den Raum füllst du selbst aus. Lies Anrede und Namen noch einmal.' },
    { title: 'Selbst verschicken', text: 'TeachHelper versendet nichts. „Text kopieren“ legt den Entwurf in die Zwischenablage, du fügst ihn in deine Mail oder den Messenger der Schule ein. Frage zuerst die Aufsicht an und informiere den Prüfling erst nach der Zusage.' },
  ], { tags: ['Nachricht', 'Aufsicht', 'Textentwurf'], steps: ['Beim gewählten Termin „Aufsicht anfragen“ öffnen und den Text kopieren.', 'Zusage abwarten und bei Bedarf die reguläre Lehrkraft informieren.', 'Prüfling mit Datum, Raum und Uhrzeit benachrichtigen.'], relatedArticleIds: ['nachschreiber-suggestions', 'nachschreiber-find', 'nachschreiber-saving'] }),
  article('nachschreiber-saving', 'nachschreiber', 'Speichern, Leeren und Voreinstellungen', 'Einen Vorgang später fortsetzen, neu beginnen und Standardwerte festlegen.', ['speichern', 'leeren', 'absender', 'einstellungen', 'entwurf', 'alter', 'hinweis'], [
    { title: 'Automatisch gespeichert', text: 'Mit verbundener Datenbank bleibt der Vorgang samt Klausurenplänen und Vorschlägen erhalten. Kann der Browser nicht dauerhaft auf die Datei zugreifen, speicherst du über „Speichern“ selbst.' },
    { title: 'Namen sparsam verwenden', text: 'Der Vorgang liegt im unverschlüsselten Teil der Datenbank, anders als deine Noten. Lass den Namen des Prüflings weg, wenn du ihn nicht brauchst, und leere den Vorgang nach der Erledigung. „Leeren“ entfernt Eingaben und Vorschläge, die Klausurenpläne bleiben.' },
    { title: 'Voreinstellungen', text: 'Über das Einstellungssymbol hinterlegst du deinen Namen als Absender. Außerdem legst du fest, ab wann ein Plan als älter gilt. Voreingestellt sind 7 Tage für CSV und 3 Monate für PDF. Dafür muss eine Datenbank geöffnet sein.' },
  ], { tags: ['Vorgang leeren', 'Absendername', 'Datenschutz'], steps: ['In den Einstellungen den Absendernamen eintragen und speichern.', 'Einen Vorgang bearbeiten und bei Bedarf später fortsetzen.', 'Nach der Erledigung „Leeren“ anklicken und bestätigen.'], relatedArticleIds: ['data-privacy-local', 'nachschreiber-schedules', 'nachschreiber-find'] }),
];
