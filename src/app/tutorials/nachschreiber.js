export function createNachschreiberTutorialDefinition(context = {}) {
  const {
    TAB_NACHSCHREIBER,
    createModuleTutorialStep,
    withSection,
    visibleTutorialNode,
    activateNachschreiberTutorialDemo,
  } = context;
  const findVisible = (container, selectors) => {
    for (const selector of selectors) {
      const node = visibleTutorialNode(container?.querySelector?.(selector));
      if (node) return node;
    }
    return null;
  };
  const sidebarStep = (title, copy, ...selectors) => createModuleTutorialStep({
    tab: TAB_NACHSCHREIBER,
    title,
    copy,
    target: (nodes) => findVisible(nodes.nachschreiberSidebar, selectors) || nodes.nachschreiberSidebar || nodes.tabNachschreiber,
    placement: 'right',
  });
  const resultStep = (title, copy, ...selectors) => createModuleTutorialStep({
    tab: TAB_NACHSCHREIBER,
    title,
    copy,
    target: (nodes) => findVisible(nodes.nachschreiberShell, selectors) || nodes.nachschreiberShell || nodes.tabNachschreiber,
    placement: 'bottom',
  });
  const steps = [
    ...withSection('Klausurenplan laden', [
      sidebarStep(
        'IServ-Klausurenplan öffnen',
        'Trage den Teil deiner IServ-Adresse vor „.de“ ein. Der Link daneben führt direkt zum Klausurenplan, den du dort als CSV exportierst.',
        '.nachschreiber-iserv-row',
        '#nachschreiber-iserv-prefix'
      ),
      sidebarStep(
        'Klausurenpläne laden',
        'Wähle CSV- oder PDF-Dateien aus oder ziehe sie in dieses Feld. Mehrere Pläne werden zusammengeführt.',
        '#nachschreiber-drop-zone'
      ),
      sidebarStep(
        'Geladene Pläne aktuell halten',
        'Mit „Aktualisieren“ ersetzt du einen Plan durch eine neue Fassung. Ältere Pläne werden hier gekennzeichnet.',
        '#nachschreiber-file-list',
        '#nachschreiber-drop-zone'
      ),
    ]),
    ...withSection('Angaben machen', [
      sidebarStep(
        'Prüflinge eintragen',
        'Jahrgang und Klasse sind nötig, der Name ist freiwillig. Mit dem Plus suchst du einen gemeinsamen Termin für mehrere Prüflinge.',
        '#nachschreiber-student-list'
      ),
      sidebarStep(
        'Freistunden angeben',
        'Termine in einer Freistunde stehen weiter oben, weil dann kein Unterricht ausfällt. Dafür müssen die Uhrzeiten in der Planung eingetragen sein.',
        '#nachschreiber-period-list',
        '#nachschreiber-add-period'
      ),
      sidebarStep(
        'Dauer festlegen',
        'Wähle, wie viele Unterrichtsstunden die Arbeit dauert. Zu kurze Termine werden nicht vorgeschlagen.',
        '#nachschreiber-duration'
      ),
      sidebarStep(
        'Zeitraum eingrenzen',
        'Beide Angaben sind freiwillig. Ohne Startdatum beginnt die Suche morgen.',
        '.nachschreiber-date-filters'
      ),
      sidebarStep(
        'Eigenen Namen eintragen',
        'Dein Name steht später unter den Nachrichten. Bleibt das Feld leer, gilt der Name aus den Einstellungen.',
        '.nachschreiber-name-fields',
        '#nachschreiber-sender-first-name'
      ),
      sidebarStep(
        'Vorschläge anzeigen',
        'Sobald ein Plan geladen und die Klasse eingetragen ist, startet dieser Knopf die Suche.',
        '#nachschreiber-submit'
      ),
    ]),
    ...withSection('Termin auswählen', [
      resultStep(
        'Terminvorschläge lesen',
        'Jede Zeile ist eine Arbeit einer anderen Lerngruppe, bei der dein Prüfling mitschreiben könnte. Günstige Termine stehen oben.',
        '#nachschreiber-results'
      ),
      resultStep(
        'Freistunden erkennen',
        'Dieser Hinweis zeigt, dass der Termin in eine eingetragene Freistunde fällt.',
        '.nachschreiber-period-match',
        '#nachschreiber-results'
      ),
      resultStep(
        'Belastung in der Woche',
        'Die Spalte zählt die Arbeiten, die die Klasse in dieser Woche schon schreibt. Ab drei Arbeiten wird die Zeile hervorgehoben und rückt nach unten.',
        '#nachschreiber-own-exam-count',
        '#nachschreiber-results'
      ),
      resultStep(
        'Nachrichten vorbereiten',
        'Hier öffnest du fertige Entwürfe für Aufsicht, Lehrkraft und Prüfling. TeachHelper verschickt nichts, du kopierst den Text selbst.',
        '.nachschreiber-notice-cell',
        '#nachschreiber-results'
      ),
      sidebarStep(
        'Vorgang leeren',
        '„Leeren“ entfernt Eingaben und Vorschläge, sobald alles erledigt ist. Die geladenen Klausurenpläne bleiben erhalten.',
        '#nachschreiber-clear'
      ),
      sidebarStep(
        'Voreinstellungen öffnen',
        'Hier hinterlegst du deinen Absendernamen und legst fest, ab wann ein Klausurenplan als älter gilt.',
        '#nachschreiber-settings-trigger'
      ),
    ]),
  ];
  return {
    steps,
    demo: {
      activate: activateNachschreiberTutorialDemo,
      auto: true,
    },
  };
}
