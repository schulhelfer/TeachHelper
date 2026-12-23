import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
  .then((source) => source.split('\r\n').join('\n'));

const [moduleWindow, bootstrap, serviceWorker, tabsSource] = await Promise.all([
  read('../src/app/module-window.js'),
  read('../src/app/bootstrap.js'),
  read('../sw.js'),
  read('../src/shell/tabs.js'),
]);

const toModuleUrl = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const tabsUrl = toModuleUrl(tabsSource);
const moduleWindowUrl = toModuleUrl(
  moduleWindow.replace("'../shell/tabs.js'", JSON.stringify(tabsUrl)),
);
const {
  TEAR_OFF_TABS,
  buildModuleWindowUrl,
  computeModuleWindowPlacement,
  getModuleWindowName,
  isTearOffTab,
  openModuleWindow,
  readModuleWindowLessonTimes,
  readModuleWindowRequest,
} = await import(moduleWindowUrl);
test('nur Werkzeuge ohne Datenbankzwang lassen sich ausklinken', () => {
  assert.deepEqual(
    [...TEAR_OFF_TABS].sort(),
    ['groups', 'nachschreiber', 'qr', 'random-picker', 'work-phase'],
  );
  for (const tab of ['grades', 'planning', 'seatplan', 'name-learning']) {
    assert.equal(isTearOffTab(tab), false, `${tab} darf nicht ausklinkbar sein`);
  }
});

test('der Bootparameter wird streng validiert', () => {
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=qr&window=module' }),
    { tab: 'qr', isModuleWindow: true },
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=grades&window=module' }),
    { tab: '', isModuleWindow: true },
    'gesperrte Tabs kommen auch per URL nicht durch',
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=merger&window=module' }),
    { tab: '', isModuleWindow: true },
    'das entfernte PDF-Modul wird auch über alte Links nicht mehr geöffnet',
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=duplicate-check&window=module' }),
    { tab: '', isModuleWindow: true },
    'die ausgelagerte Duplikatprüfung wird auch über alte Links nicht mehr geöffnet',
  );
  assert.deepEqual(
    readModuleWindowRequest({ search: '?tab=voellig-unbekannt' }),
    { tab: '', isModuleWindow: false },
    'Unbekanntes faellt nicht auf Gruppen zurueck',
  );
  assert.deepEqual(
    readModuleWindowRequest(null),
    { tab: '', isModuleWindow: false },
  );
});

test('die Fenster-URL bleibt im App-Scope und traegt beide Parameter', () => {
  const url = new URL(buildModuleWindowUrl('work-phase', 'https://example.test/app/index.html?tab=qr'));
  assert.equal(url.pathname, '/app/');
  assert.equal(url.searchParams.get('tab'), 'work-phase');
  assert.equal(url.searchParams.get('window'), 'module');
  assert.equal(getModuleWindowName('work-phase'), 'teachhelper-tab-work-phase');
});

test('nur das Nachschreiber-Fenster erhaelt gueltige Unterrichtszeiten', () => {
  const lessonTimes = [
    { lesson: 1, start: '08:10', end: '08:55' },
    { lesson: 2, start: '', end: '' },
    { lesson: 3, start: '10:05', end: '10:50' },
  ];
  const read = (url) => readModuleWindowLessonTimes(new URL(url));
  const base = 'https://example.test/app/';
  assert.deepEqual(read(buildModuleWindowUrl('nachschreiber', base, { lessonTimes })), [lessonTimes[0], lessonTimes[2]]);
  assert.deepEqual(read(buildModuleWindowUrl('nachschreiber', base)), []);
  assert.equal(new URL(buildModuleWindowUrl('qr', base, { lessonTimes })).searchParams.has('lesson-times'), false);
  assert.deepEqual(read(`${base}?tab=nachschreiber&window=module&lesson-times=0-08:00-08:45,1-09:00-08:00,2-25:00-26:00,x`), []);
  assert.deepEqual(read(`${base}?tab=nachschreiber&lesson-times=1-08:10-08:55`), []);
});

function createWindowHarness() {
  const windows = new Map();
  const windowRef = {
    location: { href: 'https://example.test/app/' },
    screen: { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1080 },
    open(url, name) {
      if (!windows.has(name)) {
        const opened = { location: new URL('about:blank'), loads: 0, focused: 0, focus() { this.focused += 1; } };
        opened.load = (target) => {
          opened.loads += 1;
          opened.location = Object.assign(new URL(target), { replace: opened.load });
        };
        opened.location.replace = opened.load;
        windows.set(name, opened);
      }
      const opened = windows.get(name);
      if (url) opened.load(url);
      return opened;
    },
  };
  return windowRef;
}

test('erneutes Ausklinken holt das offene Fenster nach vorn, ohne es neu zu laden', () => {
  const windowRef = createWindowHarness();
  const lessonTimes = [{ lesson: 1, start: '08:10', end: '08:55' }];
  const first = openModuleWindow('nachschreiber', { lessonTimes, windowRef });
  assert.equal(first.loads, 1);
  assert.deepEqual(readModuleWindowLessonTimes(first.location), lessonTimes);

  const second = openModuleWindow('nachschreiber', { lessonTimes: [], windowRef });
  assert.equal(second, first);
  assert.equal(second.loads, 1);
  assert.equal(second.focused, 2);

  const other = openModuleWindow('qr', { windowRef });
  assert.notEqual(other, first);
  assert.equal(readModuleWindowRequest(other.location).tab, 'qr');
});

test('ein blockiertes Fenster meldet keinen Erfolg', () => {
  const windowRef = { ...createWindowHarness(), open: () => null };
  assert.equal(openModuleWindow('nachschreiber', { windowRef }), null);
});

const SIDEBAR_STACK_BREAKPOINT = 980;
const SIDEBAR_NARROW_BREAKPOINT = 1100;

test('das Fenster startet breit genug fuer das zweispaltige Layout', () => {
  const screen = { availLeft: 0, availTop: 0, availWidth: 2560, availHeight: 1440 };
  const { width } = computeModuleWindowPlacement({ screenX: 1280, screenY: 400, ...screen });
  assert.ok(width > SIDEBAR_NARROW_BREAKPOINT, `${width}px klappt die Sidebar nach oben oder quetscht sie`);
});

test('nur ein zu kleiner Bildschirm darf unter den Umbruchpunkt zwingen', () => {
  const narrow = computeModuleWindowPlacement({
    screenX: 400,
    screenY: 300,
    availLeft: 0,
    availTop: 0,
    availWidth: 900,
    availHeight: 700,
  });
  assert.equal(narrow.width, 900, 'auf einem 900px-Schirm bleibt nur die volle Breite');
  assert.ok(narrow.width < SIDEBAR_STACK_BREAKPOINT);
});

test('das Fenster bleibt auch bei Randwuerfen auf dem Bildschirm', () => {
  const screen = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1080 };
  const centered = computeModuleWindowPlacement({ screenX: 960, screenY: 400, ...screen });
  assert.equal(centered.width, 1280);
  assert.equal(centered.left, 960 - 640);

  for (const [screenX, screenY] of [[0, 0], [1920, 1080], [-500, -500], [4000, 4000]]) {
    const placement = computeModuleWindowPlacement({ screenX, screenY, ...screen });
    assert.ok(placement.left >= 0, `left ${placement.left}`);
    assert.ok(placement.top >= 0, `top ${placement.top}`);
    assert.ok(placement.left + placement.width <= screen.availWidth, 'rechter Rand');
    assert.ok(placement.top + placement.height <= screen.availHeight, 'unterer Rand');
  }
});

test('ein kleiner Bildschirm verkleinert das Fenster statt es hinauszuschieben', () => {
  const placement = computeModuleWindowPlacement({
    screenX: 600,
    screenY: 400,
    availLeft: 0,
    availTop: 0,
    availWidth: 800,
    availHeight: 600,
  });
  assert.equal(placement.width, 800);
  assert.equal(placement.height, 600);
  assert.equal(placement.left, 0);
  assert.equal(placement.top, 0);
});

test('ein Mehrmonitor-Offset wird beruecksichtigt', () => {
  const placement = computeModuleWindowPlacement({
    screenX: -1500,
    screenY: 200,
    availLeft: -1920,
    availTop: 0,
    availWidth: 1920,
    availHeight: 1080,
  });
  assert.ok(placement.left >= -1920, `left ${placement.left}`);
  assert.ok(placement.left + placement.width <= 0, 'bleibt auf dem linken Monitor');
});

test('das Modulfenster haengt sich nie an die Datenbank', () => {
  assert.match(
    bootstrap,
    /const moduleWindowRequest = readModuleWindowRequest\(window\.location\);[\s\S]*?const helpPreviewRequest = readHelpPreviewRequest\(window\.location\);[\s\S]*?installWorkspaceController\(window, \{\s*ephemeral: moduleWindowRequest\.isModuleWindow \|\| Boolean\(helpPreviewRequest\),/,
  );
});

test('beide neuen Dateien liegen im Precache', () => {
  const appShell = serviceWorker.slice(
    serviceWorker.indexOf('const APP_SHELL = ['),
    serviceWorker.indexOf('];', serviceWorker.indexOf('const APP_SHELL = [')),
  );
  assert.match(appShell, /'\.\/src\/app\/module-window\.js'/);
  assert.match(appShell, /'\.\/src\/app\/tab-tear-off\.js'/);
});
