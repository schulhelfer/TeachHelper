import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

test('Durchschnitt und Druck der Noteneingabe zeigen auch ungespeicherte Änderungen', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 3 });
  const changeStoredValues = (mode) => evaluate(async (entryMode) => {
    const { app, store, courseId } = window.gradesEntryPage;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const category = store.getGradeStructure(courseId).periodCategories.h1[0];
    const assessmentId = store.createGradeAssessment(courseId, {
      title: 'Leistung A', mode: entryMode, halfYear: 'h1', weight: 1,
      categoryId: category.id, subcategoryId: category.subcategories?.[0]?.id,
      testTasks: [{ id: 'task-1', label: '1', maxBe: 10, afb: 'I' }],
    });
    store.listGradeStudents(courseId).forEach((student) => {
      if (entryMode === 'test') store.setGradeTestEntry(student.id, assessmentId, { 'task-1': 10 });
      else store.setGradeEntry(student.id, assessmentId, 12);
    });
    app.discardGradesEntryEditSession();
    app.isGradesTopTabActive = () => true;
    await app.navigateToGradesAssessment(assessmentId, { courseId });
    await wait(80);
    const content = app.refs.gradesEntryContent;
    const average = () => content.querySelector('[data-grade-entry-average], [data-grade-test-average-result]').textContent.trim();
    const before = average();
    for (const input of content.querySelectorAll("input[data-grade-draft-input='1']")) {
      input.focus();
      input.value = entryMode === 'test' ? '1' : '03';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      app.hideGradePicker();
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
      await wait(40);
    }
    const after = average();
    let printed = [];
    window.print = () => {
      printed = [...app.refs.gradesPrintArea.querySelectorAll('.grades-entry-print-table tbody tr')].map((row) => row.cells[1].textContent);
    };
    app.printGradesEntry();
    await wait(80);
    const storedEntry = store.getGradeEntry(store.listGradeStudents(courseId)[0].id, assessmentId);
    return { before, after, printed, stored: entryMode === 'test' ? storedEntry.testScores : storedEntry.value };
  }, mode);

  assert.deepEqual(await changeStoredValues('grade'), {
    before: '12', after: '03', printed: ['03', '03', '03', '03'], stored: 12,
  });
  const test = await changeStoredValues('test');
  assert.notEqual(test.after, test.before);
  assert.deepEqual(test.printed, Array(4).fill(test.after));
  assert.deepEqual(test.stored, { 'task-1': 10 });
});
