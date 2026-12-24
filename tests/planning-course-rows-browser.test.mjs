import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('Kursansicht bearbeitet benachbarte Termine gemeinsam und trennt abweichende Planung', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1200, height: 900 } });
  const result = await evaluate(async () => {
    const html = await fetch('/src/modules/planning/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    app.persistExplicitDatabaseSave = async () => true;
    const { store, refs } = app;
    const year = store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || store.createSchoolYear(2026);
    store.setActiveSchoolYear(year.id);
    const courseId = store.createCourse(year.id, 'Testkurs');
    const [date, nextDate] = ['2026-09-14', '2026-09-21'];
    [2, 3].forEach((hour) => store.createSlot(courseId, 1, hour, 1, date, nextDate, 0, 'lesson', year.id));
    const lessons = () => store.listLessonsForWeek(year.id, date, date, courseId);
    const planned = () => lessons().map(({ topic, notes, isEntfall }) => [topic, notes, isEntfall]);
    app.selectedCourseId = courseId;
    await app.switchView('course');

    const tableRows = () => [...refs.courseTable.querySelectorAll('tbody tr')];
    const rows = () => tableRows()
      .filter((row) => row.querySelector('.course-date-link').dataset.date === date)
      .map((row) => {
        const { value, disabled } = row.querySelector('.course-topic-input');
        return [row.cells[2].textContent, value, disabled];
      });
    const input = () => tableRows()[0].querySelector('.course-topic-input');
    const wait = () => new Promise((resolve) => setTimeout(resolve, 30));
    const chooseFromMenu = async (rowIndex, label) => {
      tableRows()[rowIndex].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
      [...refs.contextMenu.querySelectorAll('button')].find((button) => button.textContent.trim() === label).click();
      await wait();
    };

    const before = rows();
    input().value = 'Thema A';
    input().dispatchEvent(new Event('change', { bubbles: true }));
    const topic = { rows: rows(), planned: planned() };

    const [, secondLesson] = lessons();
    app.openEntfallDialog(secondLesson.id);
    refs.entfallDialogReason.value = '';
    await app.submitEntfallDialog();
    const canceled = { rows: rows(), planned: planned() };

    await chooseFromMenu(1, 'Entfall aufheben');
    const restored = { rows: rows(), planned: planned() };

    input().focus();
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    const afterTab = planned();

    tableRows()[0].querySelector('.course-notes-edit').click();
    refs.topicDialogNotes.textContent = 'Notiz A';
    await app.submitTopicDialog();
    const notes = { rows: rows(), planned: planned() };

    await chooseFromMenu(0, 'Entfall');
    await app.submitEntfallDialog();
    const allCanceled = { rows: rows(), planned: planned() };

    await chooseFromMenu(0, 'Entfall aufheben');
    tableRows()[0].querySelector('.course-notes-edit').click();
    refs.topicDialogNotes.textContent = Array.from({ length: 60 }, (_value, index) => `Schritt ${index + 1}`).join(' ');
    await app.submitTopicDialog();
    const archive = app.collectArchivePlanningSections(year, { includePlanningCourses: true, includePlanningWeeks: true })
      .filter((section) => JSON.stringify(section).includes('Schritt 1'))
      .map((section) => [section.type, JSON.stringify(section).includes('Schritt 60')]);
    return { before, topic, canceled, restored, afterTab, notes, allCanceled, archive };
  });

  assert.deepEqual(result.before, [['2', '', false]]);
  assert.deepEqual(result.topic, {
    rows: [['2', 'Thema A', false]],
    planned: [['Thema A', '', false], ['Thema A', '', false]],
  });
  assert.deepEqual(result.canceled, {
    rows: [['1', 'Thema A', false], ['1', 'Entfall laut Plan', true]],
    planned: [['Thema A', '', false], ['Entfall laut Plan', '', true]],
  });
  assert.deepEqual(result.restored, {
    rows: [['2', 'Thema A', false]],
    planned: [['Thema A', '', false], ['', '', false]],
  });
  assert.deepEqual(result.afterTab, result.restored.planned);
  assert.deepEqual(result.notes, {
    rows: [['2', 'Thema A', false]],
    planned: [['Thema A', 'Notiz A', false], ['Thema A', 'Notiz A', false]],
  });
  assert.deepEqual(result.allCanceled, {
    rows: [['2', 'Entfall laut Plan', true]],
    planned: [['Entfall laut Plan', 'Notiz A', true], ['Entfall laut Plan', 'Notiz A', true]],
  });
  assert.deepEqual(result.archive.filter(([type]) => type === 'table'), [['table', false], ['table', false]]);
  assert.ok(result.archive.some(([type]) => type === 'richText'));
  assert.ok(result.archive.every(([type, isComplete]) => isComplete === (type === 'richText')));
});
