import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function openPage(t) {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 3 });
  await evaluate(() => {
    const { app, store, courseId } = window.gradesEntryPage;
    const category = store.getGradeStructure(courseId).periodCategories.h1[0];
    window.assessmentId = store.createGradeAssessment(courseId, {
      title: 'Leistung A', mode: 'grade', halfYear: 'h1', weight: 1,
      categoryId: category.id, subcategoryId: category.subcategories?.[0]?.id,
    });
    window.studentIds = store.listGradeStudents(courseId).map((student) => student.id);
    window.centerOf = (element, edge = false) => {
      element.scrollIntoView({ block: 'center', inline: 'center' });
      const box = element.getBoundingClientRect();
      return edge ? { x: box.left + 4, y: box.top + 4 } : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    app.discardGradesEntryEditSession();
  });
  const press = async (point, pressedMs) => {
    await evaluate.dispatchMouseEvent({ type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
    if (pressedMs) await wait(pressedMs);
    await evaluate.dispatchMouseEvent({ type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    await wait(60);
  };
  const type = async (text) => {
    for (const digit of text) {
      const key = { key: digit, code: `Digit${digit}`, windowsVirtualKeyCode: digit.charCodeAt(0) };
      await evaluate.dispatchKeyEvent({ type: 'keyDown', text: digit, ...key });
      await evaluate.dispatchKeyEvent({ type: 'keyUp', ...key });
    }
  };
  return { evaluate, press, type };
}

test('Ein Klick in die Notenübersicht speichert die zuvor getippte Note', { timeout: 60000 }, async (t) => {
  const { evaluate, press, type } = await openPage(t);
  for (const pressedMs of [0, 100]) {
    const input = await evaluate(async () => {
      const { app, store, courseId } = window.gradesEntryPage;
      store.setGradeEntry(window.studentIds[0], window.assessmentId, '');
      app.gradesSubView = 'overview';
      app.selectedCourseId = courseId;
      app.renderAll();
      app.activateGradeAssessment(window.assessmentId, 0, window.studentIds[0], courseId);
      await new Promise((done) => setTimeout(done, 80));
      return window.centerOf(document.querySelector(`#grades-table input[data-assessment-id="${window.assessmentId}"]`));
    });
    await press(input, pressedMs);
    await type('09');
    await press(await evaluate(() => window.centerOf(document.querySelector('.grades-master-table tbody td.student-col'), true)), pressedMs);
    assert.deepEqual(await evaluate(() => ({
      stored: window.gradesEntryPage.store.getGradeEntry(window.studentIds[0], window.assessmentId)?.value,
      stillActive: Boolean(window.gradesEntryPage.app.activeGradeAssessmentId),
    })), { stored: 9, stillActive: false }, `${pressedMs} ms`);
  }
});

test('Die Noteneingabe übernimmt Noten beim Verlassen des Felds und meldet nur echte Änderungen', { timeout: 60000 }, async (t) => {
  const { evaluate, press, type } = await openPage(t);
  await evaluate(async () => {
    const { app, store, courseId } = window.gradesEntryPage;
    window.studentIds.forEach((studentId) => store.setGradeEntry(studentId, window.assessmentId, 12));
    await app.navigateToGradesAssessment(window.assessmentId, { courseId });
    await new Promise((done) => setTimeout(done, 80));
  });
  const field = (index) => evaluate((position) => (
    window.centerOf(window.gradesEntryPage.app.refs.gradesEntryContent.querySelectorAll("input[data-grade-draft-input='1']")[position])
  ), index);
  const state = () => evaluate(() => {
    const { app } = window.gradesEntryPage;
    return {
      dirty: app.gradesEntryDraftDirty,
      values: window.studentIds.map((studentId) => app.gradesEntryDraft.entries[studentId]?.value ?? null),
    };
  });
  await press(await field(0), 100);
  await press(await field(1), 100);
  await press({ x: 4, y: 4 }, 100);
  assert.deepEqual(await state(), { dirty: false, values: [12, 12, 12] });

  await press(await field(1), 100);
  await type('09');
  await press({ x: 4, y: 4 }, 100);
  assert.deepEqual(await state(), { dirty: true, values: [12, 9, 12] });
});
