import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

async function saveTwiceAfterConflict(label) {
  const { app, store } = window.conflictPage;
  const messages = [];
  app.showInfoMessage = async (message) => { messages.push(message); };
  app.persistExplicitDatabaseSave = async () => true;
  const year = store.getActiveSchoolYear();
  const courseId = store.createCourse(year.id, 'Testkurs');
  const addOtherCourse = () => store.createCourse(year.id, `Anderer Kurs ${store.listCourses(year.id).length}`);

  await app.openCourseDialog(courseId);
  addOtherCourse();
  app.refs.courseDialogName.value = label;
  await app.submitCourseDialog();
  const afterConflict = [app.refs.courseDialog.open, messages.length];
  await app.submitCourseDialog();
  const course = [app.refs.courseDialog.open, messages.length, store.getCourse(courseId).name];

  const { showHiddenSidebarCourses } = app.refs;
  showHiddenSidebarCourses.checked = true;
  showHiddenSidebarCourses.dispatchEvent(new Event('change', { bubbles: true }));
  addOtherCourse();
  const settings = [
    await app.applySettingsDraftToStore(), await app.applySettingsDraftToStore(), store.getSetting('showHiddenSidebarCourses', false),
  ];
  return { afterConflict, course, settings, messages };
}

function assertSecondSaveWorks({ afterConflict, course, settings, messages }, label) {
  assert.deepEqual(afterConflict, [true, 1]);
  assert.deepEqual(course, [false, 1, label]);
  assert.deepEqual(settings, [false, true, true]);
  assert.equal(messages.length, 2);
  messages.forEach((message) => assert.match(message, /zwischenzeitlich geändert/));
}

test('Kursdialog und Einstellungen der Planung lassen sich nach einem Konflikt speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(async () => {
    const html = await fetch('/src/modules/planning/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    window.conflictPage = { app, store: app.store };
  });
  assertSecondSaveWorks(await evaluate(saveTwiceAfterConflict, 'Kurs P'), 'Kurs P');
});

test('Kursdialog und Einstellungen der Noten lassen sich nach einem Konflikt speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openSeatplanGradesPage);
  await evaluate(() => {
    const { grades } = window.seatplanPage;
    window.conflictPage = { app: grades, store: grades.store };
  });
  assertSecondSaveWorks(await evaluate(saveTwiceAfterConflict, 'Kurs N'), 'Kurs N');
});
