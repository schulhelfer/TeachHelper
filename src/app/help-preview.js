const HELP_PREVIEW_QUERY_PARAM = 'help-preview';
export const HELP_PREVIEW_COMMAND_EVENT = 'classroom:help-preview-command';
export const HELP_PREVIEW_STATE_EVENT = 'classroom:help-preview-state';

const preview = (tab, steps) => Object.freeze({
  tab,
  frames: Object.freeze(steps.map((stepTitle) => Object.freeze({ stepTitle, label: stepTitle }))),
});

export const HELP_PREVIEW_CONFIGS = Object.freeze({
  'data-backup': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),
  'settings-theme': preview('planning', ['Einstellungen öffnen', 'Erscheinungsbild wählen', 'Einstellungen übernehmen']),
  'database-setup': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),
  'data-import-export': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),
  'data-privacy-local': preview('grades', ['Datenbank verbinden', 'Noten verschlüsseln', 'Datenschutzmodus']),
  'data-offline-update': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),

  'grades-start': preview('grades', ['Kurs anlegen', 'Teilnehmende verwalten', 'Notenübersicht lesen']),
  'grades-entry': preview('grades', ['Angaben zur Leistung', 'Leistung benennen', 'Ergebnisse erfassen']),
  'grades-protection': preview('grades', ['Noten verschlüsseln', 'Automatisch sperren', 'Datenschutzmodus']),
  'grades-structure': preview('grades', ['Notenstruktur festlegen', 'Prozentgrenzen festlegen', 'Struktur für neue Kurse']),
  'grades-reports': preview('grades', ['Notenübersicht lesen', 'Übersicht drucken', 'Schuljahr archivieren']),
  'grades-roster-transfer': preview('grades', ['Teilnehmende verwalten', 'Kurs anlegen', 'Fotos und Modul „Namen“']),
  'grades-scales-expectations': preview('grades', ['Prozentgrenzen festlegen', 'Erwartungshorizont erstellen', 'Vorlagen hinterlegen']),

  'planning-week': preview('planning', ['Wochenraster', 'Woche wechseln', 'Thema direkt eintragen']),
  'planning-series': preview('planning', ['Serie per Doppelklick anlegen', 'Serie konfigurieren', 'Gültigkeitszeitraum']),
  'planning-courses': preview('planning', ['Kurs hinzufügen', 'Kursdaten', 'Kurse bedienen']),
  'planning-content': preview('planning', ['Thema direkt eintragen', 'Detailplanung', 'Notizen formatieren']),
  'planning-archive': preview('planning', ['Kursverlauf öffnen', 'Archiv vorbereiten', 'Archivumfang wählen']),
  'planning-exceptions': preview('planning', ['Ferien eintragen', 'Unterrichtsfreie Tage', 'Serie per Doppelklick anlegen']),
  'planning-material-richtext': preview('planning', ['Detailplanung', 'Notizen formatieren', 'Sitzplan öffnen']),

  'seatplan-create': preview('seatplan', ['Raumform auswählen', 'Sitzplätze festlegen', 'Sitzplan speichern']),
  'seatplan-suggestions': preview('seatplan', ['Sitzkriterien eingeben', 'Vorschlag oder Zufall', 'Kriterien auswerten']),
  'seatplan-room': preview('seatplan', ['Rastergröße anpassen', 'Raumform auswählen', 'Lehrkraft platzieren']),
  'seatplan-print': preview('seatplan', ['Perspektive umdrehen', 'Sitzplan drucken', 'Sitzplan speichern']),
  'seatplan-course-binding': preview('seatplan', ['Aus dem Notenmodul übernehmen', 'Sitzplan laden', 'Sitzkriterien eingeben']),
  'seatplan-variants-output': preview('seatplan', ['Sitzplan laden', 'Sitzplan speichern', 'Sitzplan drucken']),

  'name-learning-practice': preview('name-learning', ['Foto ansehen', 'Namen aufdecken', 'Gewusst oder nicht']),
  'name-learning-photos': preview('name-learning', ['Karten aus dem Notenmodul', 'Kurse auswählen', 'Foto ansehen']),
  'name-learning-modes': preview('name-learning', ['Fällige Karten abfragen', 'Zufällig üben', 'Nächste Abfrage']),
  'name-learning-selection-progress': preview('name-learning', ['Kurse auswählen', 'Fällige Karten abfragen', 'Nächste Abfrage']),
  'name-learning-photo-privacy': preview('name-learning', ['Karten aus dem Notenmodul', 'Kurse auswählen', 'Foto ansehen']),

  'groups-create': preview('groups', ['Minimale Gruppengröße', 'Vorschlag erzeugen', 'Gruppenraster']),
  'groups-import': preview('groups', ['Namensliste importieren', 'Vorlage für die Namensliste', 'Freie Lernende']),
  'groups-edit': preview('groups', ['Einteilung manuell anpassen', 'Gruppen sperren', 'Gruppenthemen eintragen']),
  'groups-conditions-performance': preview('groups', ['Gruppenkriterien öffnen', 'Vorschlag erzeugen', 'Einteilung manuell anpassen']),
  'groups-save-share': preview('groups', ['Gruppeneinteilung speichern', 'Gruppen drucken', 'Gruppeneinteilung laden']),

  'random-picker': preview('random-picker', ['Picker-Rad', 'Auswahl starten', 'Ergebnis erkennen']),
  'picker-conditions': preview('random-picker', ['Gemeinsame Namensliste', 'Auswahlbedingungen öffnen', 'Nach der Ziehung deaktivieren']),
  'picker-storage': preview('random-picker', ['Pickerstand speichern', 'Pickerstand laden', 'Auswahl starten']),
  'picker-availability-source': preview('random-picker', ['Gemeinsame Namensliste', 'Auswahlbedingungen öffnen', 'Auswahl starten']),
  'picker-repeat-fairness': preview('random-picker', ['Nach der Ziehung deaktivieren', 'Erneut auswählen', 'Picker-Rad']),

  'work-phase': preview('work-phase', ['Arbeitsauftrag eingeben', 'Arbeitsdauer festlegen', 'Ampelfarben verstehen']),
  'work-phase-timer': preview('work-phase', ['Arbeitsdauer festlegen', 'Zwischenwarnungen konfigurieren', 'Arbeitszeit starten']),
  'work-phase-monitor': preview('work-phase', ['Ampelschwellen festlegen', 'Ampel-Warntöne', 'Ampelfarben verstehen']),
  'work-phase-presentation': preview('work-phase', ['Präsentationsansicht', 'Automatisches Vollbildlayout', 'Schnellaktionen im Vollbild']),
  'work-phase-signals': preview('work-phase', ['Zwischenwarnungen konfigurieren', 'Endsignal konfigurieren', 'Ampel-Warntöne']),

  'qr': preview('qr', ['QR-Werkzeuge auswählen', 'Link eingeben', 'QR-Code erstellen']),
  'qr-create-share': preview('qr', ['Link eingeben', 'QR-Code erstellen', 'QR-Code herunterladen']),
  'qr-image-scan': preview('qr', ['QR-Code aus Bild lesen', 'Gelesenes Ergebnis', 'Ergebnis kopieren']),
  'qr-camera': preview('qr', ['Kamera verwenden', 'Kamerabild ausrichten', 'Kamerascan beenden']),
  'qr-share-safely': preview('qr', ['Link eingeben', 'QR-Code kontrollieren', 'Ziel-Link prüfen']),
  'qr-result-safety': preview('qr', ['Gelesenes Ergebnis', 'Ergebnis kopieren', 'Wenn das Lesen nicht klappt']),

  'tools-own-window': preview('work-phase', ['Arbeitsphase im Überblick', 'Arbeitszeit starten', 'Präsentationsansicht']),
  'database-manual-save': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),
  'backup-restore': preview('planning', ['Datenbank', 'Backup', 'Speichern und weiterarbeiten']),
  'database-multiple-devices': preview('planning', ['Datenbank', 'Speichern und weiterarbeiten', 'Backup']),
  'school-year-change': preview('planning', ['Archiv vorbereiten', 'Archivumfang wählen', 'Datenbank']),
  'database-open-problems': preview('planning', ['Einstellungen öffnen', 'Datenbank', 'Backup']),

  'grades-roster-scan': preview('grades', ['Kurs per Rechtsklick verwalten', 'Teilnehmende verwalten', 'Notenübersicht lesen']),
  'grades-photos-group': preview('grades', ['Teilnehmende verwalten', 'Fotos und Modul „Namen“', 'Notenübersicht lesen']),
  'grades-photos-reuse': preview('grades', ['Kurs per Rechtsklick verwalten', 'Teilnehmende verwalten', 'Fotos und Modul „Namen“']),
  'grades-iserv-group': preview('grades', ['Kurs per Rechtsklick verwalten', 'Teilnehmende verwalten', 'Namen sortieren']),
  'grades-entry-modes': preview('grades', ['Modus wählen', 'Leistung einordnen', 'Ergebnisse erfassen']),
  'grades-tasks': preview('grades', ['Modus wählen', 'Ergebnisse erfassen', 'Verteilung prüfen']),
  'grades-points-import': preview('grades', ['Eingabe öffnen', 'Ergebnisse erfassen', 'Leistung speichern']),
  'grades-latex-import': preview('grades', ['Modus wählen', 'Erwartungshorizont erstellen', 'Vorlagen hinterlegen']),
  'grades-word-templates': preview('grades', ['Vorlagen hinterlegen', 'Erwartungshorizont erstellen', 'Kompetenzerwartung erzeugen']),
  'grades-competence-expectations': preview('grades', ['Angaben zur Leistung', 'Kompetenzerwartung erzeugen', 'Vorlagen hinterlegen']),
  'grades-follow-up': preview('grades', ['Ergebnisse erfassen', 'Verteilung prüfen', 'Erwartungshorizont erstellen']),
  'grades-transfer': preview('grades', ['Spalten per Rechtsklick verwalten', 'Namen sortieren', 'Notensystem wählen']),
  'grades-warnings-simulation': preview('grades', ['Notenübersicht lesen', 'Versetzungswarnung simulieren', 'Notenstruktur festlegen']),
  'grades-accommodation': preview('grades', ['Nachteilsausgleich hinterlegen', 'Ergebnisse erfassen', 'Datenschutzmodus']),
  'grades-final-override': preview('grades', ['Notenübersicht lesen', 'Gesamtnote festsetzen', 'Versetzungswarnung simulieren']),
  'grades-occurrences': preview('grades', ['Vorkommnisse vorbereiten', 'Modus wählen', 'Ergebnisse erfassen']),
  'grades-password': preview('grades', ['Noten verschlüsseln', 'Automatisch sperren', 'Datenbank verbinden']),
  'grades-privacy-mode': preview('grades', ['Notenübersicht lesen', 'Datenschutzmodus', 'Automatisch sperren']),
  'grades-learner-search': preview('grades', ['Notenübersicht lesen', 'Kurs per Rechtsklick verwalten', 'Teilnehmende verwalten']),

  'planning-shift': preview('planning', ['Stunde per Rechtsklick steuern', 'Kursverlauf öffnen', 'Unterrichtsverlauf']),
  'planning-cancel-exam': preview('planning', ['Stunde per Rechtsklick steuern', 'Wochenraster', 'Noteneingabe verknüpfen']),
  'planning-double-ab': preview('planning', ['Serie per Doppelklick anlegen', 'Doppelstunden festlegen', 'Wochenrhythmus']),
  'planning-duties': preview('planning', ['Wochenraster', 'Kurs hinzufügen', 'Termin ohne Unterricht']),
  'planning-lesson-times': preview('planning', ['Einstellungen öffnen', 'Unterrichtszeiten pflegen', 'Einstellungen übernehmen']),
  'planning-qualification-phase': preview('planning', ['Kursdaten', 'Ferien eintragen', 'Einstellungen übernehmen']),
  'planning-series-partial': preview('planning', ['Stunde per Rechtsklick steuern', 'Serie anpassen', 'Gültigkeitszeitraum']),

  'seatplan-grading': preview('planning', ['Sitzplan öffnen', 'Noteneingabe verknüpfen', 'Wochenraster']),
  'seatplan-pairs': preview('seatplan', ['Sitzplätze festlegen', 'Zweiertische festlegen', 'Vorschlag oder Zufall']),
  'seatplan-gender-mix': preview('seatplan', ['Sitzkriterien eingeben', 'Vorschlag oder Zufall', 'Kriterien auswerten']),
  'seatplan-score-conflicts': preview('seatplan', ['Kriterien auswerten', 'Sitzkriterien eingeben', 'Belegung zurücksetzen']),
  'seatplan-course-variants': preview('seatplan', ['Aus dem Notenmodul übernehmen', 'Sitzplan nachbearbeiten', 'Sitzplan speichern']),

  'name-learning-hints': preview('name-learning', ['Tipp holen', 'Gewusst oder nicht', 'Nächste Abfrage']),
  'groups-course-roster': preview('groups', ['Aus dem Notenmodul übernehmen', 'Freie Lernende', 'Minimale Gruppengröße']),
  'picker-weights-duration': preview('random-picker', ['Auswahlbedingungen öffnen', 'Nach der Ziehung deaktivieren', 'Auswahl starten']),
  'work-phase-mic-problems': preview('work-phase', ['Lautstärkeüberwachung starten', 'Ampelschwellen festlegen', 'Ampelfarben verstehen']),
  'qr-not-recognized': preview('qr', ['QR-Code aus Bild lesen', 'Kamera verwenden', 'Wenn das Lesen nicht klappt']),

  'nachschreiber-find': preview('nachschreiber', ['Klausurenpläne laden', 'Prüflinge eintragen', 'Vorschläge anzeigen']),
  'nachschreiber-schedules': preview('nachschreiber', ['IServ-Klausurenplan öffnen', 'Klausurenpläne laden', 'Geladene Pläne aktuell halten']),
  'nachschreiber-suggestions': preview('nachschreiber', ['Terminvorschläge lesen', 'Freistunden erkennen', 'Belastung in der Woche']),
  'nachschreiber-messages': preview('nachschreiber', ['Eigenen Namen eintragen', 'Terminvorschläge lesen', 'Nachrichten vorbereiten']),
  'nachschreiber-saving': preview('nachschreiber', ['Voreinstellungen öffnen', 'Vorgang leeren', 'Klausurenpläne laden']),
});

export function getHelpPreviewConfig(articleId) {
  return HELP_PREVIEW_CONFIGS[String(articleId || '')] || null;
}

export function readHelpPreviewRequest(locationLike = null) {
  try {
    const params = new URLSearchParams(String(locationLike?.search || ''));
    const articleId = String(params.get(HELP_PREVIEW_QUERY_PARAM) || '');
    const config = getHelpPreviewConfig(articleId);
    return config ? { articleId, config } : null;
  } catch {
    return null;
  }
}

export function getHelpPreviewFrameNonce(locationLike = null) {
  try {
    const params = new URLSearchParams(String(locationLike?.hash || '').replace(/^#/, ''));
    return String(params.get('moduleFrameNonce') || '');
  } catch {
    return '';
  }
}
