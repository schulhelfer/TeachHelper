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

async function prepareModeSwitch(evaluate, options) {
  await evaluate(openGradesEntryPage, { studentCount: 3, ...options });
  await evaluate(() => {
    const { app, store, courseId } = window.gradesEntryPage;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const find = (selector) => app.refs.gradesEntryContent.querySelector(selector);
    const findAll = (selector) => [...app.refs.gradesEntryContent.querySelectorAll(selector)];
    const modeRadio = (mode) => find(`input[data-grades-entry-mode='1'][value="${mode}"]`);
    const waitForMode = async (mode) => {
      const deadline = performance.now() + 5000;
      while (!modeRadio(mode)?.defaultChecked) {
        if (performance.now() > deadline) throw new Error(`Mode ${mode} was not shown`);
        await wait(16);
      }
    };
    const enter = async (input, value) => {
      input.focus();
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      app.hideGradePicker();
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
      await wait(20);
    };
    window.modeSwitch = {
      wait, find, findAll, modeRadio, enter,
      press: async (mode, beforeRender = () => {}) => {
        modeRadio(mode).click();
        beforeRender();
        await waitForMode(mode);
      },
      values: () => findAll("input[data-grade-draft-input='1']:not([type='checkbox'])").map((input) => input.value),
      openAssessment: async (mode, grade) => {
        const category = store.getGradeStructure(courseId).periodCategories.h1[0];
        const assessmentId = store.createGradeAssessment(courseId, {
          title: 'Leistung A', mode, halfYear: 'h1', weight: 3,
          categoryId: category.id, subcategoryId: category.subcategories?.[0]?.id,
        });
        store.listGradeStudents(courseId).forEach((student) => store.setGradeEntry(student.id, assessmentId, grade));
        app.discardGradesEntryEditSession();
        app.isGradesTopTabActive = () => true;
        app.saveGradesEntryImmediatelyAfterDiskSave = async () => true;
        await app.navigateToGradesAssessment(assessmentId, { courseId });
        await wait(80);
        return {
          assessmentId,
          stored: () => store.listGradeStudents(courseId).map((student) => store.getGradeEntry(student.id, assessmentId)?.value ?? null),
        };
      },
    };
  });
}

test('ein neuer Entwurf behält seine Eingaben beim Wechsel des Leistungsmodus', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await prepareModeSwitch(evaluate, { mode: 'test' });
  const result = await evaluate(async () => {
    const { app } = window.gradesEntryPage;
    const { find, findAll, enter, press, values, wait } = window.modeSwitch;
    const scale = () => find("input[data-grades-entry-test-scale='1']:checked").value;
    find("input[data-grades-entry-test-scale='1']:not(:checked)").click();
    await wait(500);
    const chosenScale = scale();
    app.saveCompetenceExpectationsForCurrentGradeTest([{ topic: 'Thema', competencies: ['Kompetenz'] }]);
    const expectations = JSON.stringify(app.gradesEntryDraft.competenceExpectations);
    for (let index = 0; index < values().length; index += 1) {
      await enter(findAll("input[data-grade-draft-input='1']")[index], '3');
    }
    const typed = values();
    find('input[data-grades-entry-exam-duration]').value = '45';
    await press('grade', () => app.commitVisibleGradeInputs());
    const gradesAfterTest = values();
    const carriedOver = Object.keys(app.gradesEntryDraft.entries);
    await enter(findAll("input[data-grade-draft-input='1']")[0], '11');
    await enter(find('input[data-grades-entry-weight]'), '4');
    await press('homework');
    await press('grade');
    const grades = values();
    const weight = find('input[data-grades-entry-weight]').value;
    await press('test');
    return {
      typed, gradesAfterTest, carriedOver, grades, weight, restored: values(), sameScale: scale() === chosenScale,
      duration: find('input[data-grades-entry-exam-duration]').value,
      sameExpectations: JSON.stringify(app.gradesEntryDraft.competenceExpectations) === expectations && expectations !== '[]',
    };
  });
  assert.deepEqual(result, {
    typed: Array(9).fill('3'),
    gradesAfterTest: ['', '', ''],
    carriedOver: [],
    grades: ['11', '', ''],
    weight: '4',
    restored: Array(9).fill('3'),
    sameScale: true,
    duration: '45',
    sameExpectations: true,
  });
});

test('eine gespeicherte Leistung behält ihre Noten nach dem Hin- und Zurückwechseln des Modus', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await prepareModeSwitch(evaluate);
  const result = await evaluate(async () => {
    const { app } = window.gradesEntryPage;
    const { modeRadio, openAssessment, press, values, wait } = window.modeSwitch;
    const { stored } = await openAssessment('grade', 12);
    const confirmed = [];
    app.showConfirmMessage = async () => {
      app.commitVisibleGradeInputs();
      confirmed.push(confirmed.length > 0);
      return confirmed.at(-1);
    };
    modeRadio('homework').click();
    await wait(100);
    const cancelled = { mode: app.gradesEntryDraft.mode, values: values() };
    await press('homework');
    await press('grade');
    const shown = values();
    const saved = await app.saveCurrentGradesEntry();
    return { cancelled, confirmed, shown, saved, stored: stored() };
  });
  assert.deepEqual(result, {
    cancelled: { mode: 'grade', values: ['12', '12', '12'] },
    confirmed: [false, true],
    shown: ['12', '12', '12'],
    saved: true,
    stored: [12, 12, 12],
  });
});

test('ein Moduswechsel löscht die bisherigen Noten erst beim Speichern', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await prepareModeSwitch(evaluate);
  const result = await evaluate(async () => {
    const { app } = window.gradesEntryPage;
    const { openAssessment, press } = window.modeSwitch;
    const { stored } = await openAssessment('grade', 12);
    app.showConfirmMessage = async () => true;
    await press('homework');
    const beforeSave = stored();
    const saved = await app.saveCurrentGradesEntry();
    return { beforeSave, saved, afterSave: stored() };
  });
  assert.deepEqual(result, { beforeSave: [12, 12, 12], saved: true, afterSave: [null, null, null] });
});
