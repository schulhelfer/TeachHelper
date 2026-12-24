import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

test('confirming an unchanged override keeps half points in the school grade view', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 2 });
  const result = await evaluate(async () => {
    const { app, store, courseId } = window.gradesEntryPage;
    const wait = () => new Promise((done) => setTimeout(done, 60));
    app.isGradesTopTabActive = () => true;
    app.discardGradesEntryEditSession();
    app.gradesSubView = 'overview';
    app.gradeOverviewDisplaySystem = 'school';
    const [student] = store.listGradeStudents(courseId);
    const confirm = async (action) => {
      store.setGradeOverride(student.id, courseId, 'course', 12.5, null, null, 'h1');
      app.renderAll();
      app.refs.gradesTable.querySelector(
        `button[data-grade-open-override="1"][data-student-id="${student.id}"][data-scope="course"][data-period="h1"]`,
      ).click();
      await wait();
      const input = app.getActiveGradeOverrideInput();
      const shown = input.value;
      action((key) => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
      await wait();
      app.closeGradeOverrideDialog();
      return [shown, store.getGradeOverride(student.id, courseId, 'course', null, null, 'h1').value];
    };
    return {
      enter: await confirm((press) => press('Enter')),
      tab: await confirm((press) => press('Tab')),
      next: await confirm(() => app.refs.gradePicker.querySelector('.grade-picker-skip').click()),
      changed: await confirm((press) => ['ArrowUp', 'Enter'].forEach(press)),
      chosen: await confirm(() => app.applyGradePickerValue(13)),
    };
  });
  assert.deepEqual(result, {
    enter: ['1-', 12.5],
    tab: ['1-', 12.5],
    next: ['1-', 12.5],
    changed: ['1-', 14],
    chosen: ['1-', 13],
  });
});
