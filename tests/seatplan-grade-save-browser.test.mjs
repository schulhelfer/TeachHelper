import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

test('Noten speichern behält einen geänderten Sitzplan, bis auch er gespeichert ist', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 1000 } });
  await evaluate(openSeatplanGradesPage);
  const result = await evaluate(async () => {
    const page = window.seatplanPage;
    const { planning, operations, grades, seatplan } = page;
    const app = seatplan.querySelector('#app');
    const courseId = await page.createCourse('Testkurs A', ['Lernperson A', 'Lernperson B'], ['1-1', '1-2', '1-3']);
    planning.createSlot(courseId, 1, 1, 1);
    const lesson = planning.listLessons().find((item) => item.courseId === courseId && !item.canceled);
    grades.updateAccessLock = () => { grades.locked = false; grades.lockReason = ''; };
    const planningRequests = [];
    window.addEventListener('message', ({ data }) => {
      if (data?.type === 'classroom:planning-view-request') planningRequests.push(data.detail.view);
    });
    const names = () => ['1-1', '1-2', '1-3'].map(page.seatName);
    const readCourse = async () => {
      const snapshot = await operations.getGradeCourseStateSnapshot(courseId);
      return { grades: snapshot.gradeEntries.map((entry) => entry.value), seats: snapshot.gradeSeatPlans.at(-1).plan.seats['1-3'] };
    };
    const saveGrade = async (value) => {
      await page.openCourse(courseId, lesson);
      await page.waitFor('Grade entry did not open', () => app.dataset.courseGradeMode === '1' && page.seatName('1-2'));
      return async () => {
        const input = seatplan.querySelector('input[data-course-grade-input="1"]');
        input.focus();
        input.value = value;
        input.dispatchEvent(new page.view.Event('input', { bubbles: true }));
        input.dispatchEvent(new page.view.Event('change', { bubbles: true }));
        seatplan.querySelector('#course-grade-overlay-save').click();
        await page.waitFor('Grades were not saved', () => app.dataset.courseGradeMode !== '1');
        await page.wait(100);
      };
    };
    page.setTab('seatplan');
    const saveFirst = await saveGrade('11');
    await page.moveSeat('1-1', '1-3');
    await saveFirst();
    const changed = { names: names(), planningRequests: [...planningRequests], ...await readCourse() };

    seatplan.querySelector('#export-plan').click();
    seatplan.querySelector('#course-save-dialog-grades').click();
    await page.wait(500);
    const planSaved = { names: names(), ...await readCourse() };

    const saveSecond = await saveGrade('12');
    await saveSecond();
    return { changed, planSaved, unchanged: { names: names(), planningRequests } };
  });
  assert.deepEqual(result.changed, {
    names: ['', 'Lernperson B', 'Lernperson A'], planningRequests: [], grades: [11], seats: null,
  });
  assert.deepEqual(result.planSaved.names, ['', 'Lernperson B', 'Lernperson A']);
  assert.equal(result.planSaved.seats, '1');
  assert.deepEqual(result.unchanged, { names: ['', '', ''], planningRequests: ['course'] });
});
