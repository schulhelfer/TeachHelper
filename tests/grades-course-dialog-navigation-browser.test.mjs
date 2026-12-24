import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

const MENU_LABELS = { students: 'Teilnehmende verwalten', structure: 'Notenstruktur verwalten' };

async function openCourseDialogWithDraft({ dialog, choice, target, menuLabel, typed = ['12', '09'] }) {
  const { app, store, courseId } = window.gradesEntryPage;
  const wait = (ms = 30) => new Promise((done) => setTimeout(done, ms));
  if (!window.otherCourseId) {
    window.otherCourseId = store.createCourse(store.getActiveSchoolYear().id, 'Weiterer Kurs');
    await app.workspaceClient.operations.runGradeCourseMutation(window.otherCourseId, () => {
      store.replaceGradeStudentsForCourse(window.otherCourseId, [{ firstName: 'Andere', lastName: 'Person' }]);
    }, { skipAutoSave: true });
  }
  const questions = [];
  const messages = [];
  app.isGradesTopTabActive = () => true;
  app.saveGradeVaultChanges = async () => true;
  app.showInfoMessage = async (message) => { messages.push(message); };
  app.showChoiceMessage = async (message) => { questions.push(message); return choice; };
  app.discardGradesEntryEditSession();
  await app.ensureGradeCourseLoaded(courseId);
  app.selectedCourseId = courseId;
  app.gradesSubView = 'entry';
  app.renderAll();
  const inputs = () => [...app.refs.gradesEntryContent.querySelectorAll("input[data-grade-draft-input='1']")];
  typed.forEach((value, index) => {
    const input = inputs()[index];
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.blur();
  });
  await wait();
  const assessmentsBefore = store.listGradeAssessments(courseId).length;
  const state = () => ({
    course: app.selectedCourseId === courseId ? 'own' : 'other',
    values: inputs().map((input) => input.value).filter(Boolean),
    draft: Object.values(app.gradesEntryDraft?.entries || {}).map((entry) => entry.value),
    inputs: inputs().length,
  });
  const targetId = target === 'other' ? window.otherCourseId : courseId;
  const row = [...app.refs.sidebarCourseList.querySelectorAll('li[data-course-id]')]
    .find((item) => Number(item.dataset.courseId) === targetId);
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 40 }));
  const afterContextMenu = state();
  if (!dialog) {
    app.hideContextMenu();
    const saved = await app.saveCurrentGradesEntry();
    await app.ensureGradeCourseLoaded(courseId);
    return { afterContextMenu, saved, messages, added: store.listGradeAssessments(courseId).length - assessmentsBefore };
  }
  [...app.refs.contextMenu.querySelectorAll('button')].find((button) => button.textContent.trim() === menuLabel).click();
  await wait(150);
  const element = dialog === 'students' ? app.refs.courseStudentsDialog : app.refs.courseStructureDialog;
  const idField = dialog === 'students' ? app.refs.courseStudentsDialogId : app.refs.courseStructureDialogId;
  const opened = element.open;
  const openedCourse = !opened ? null : Number(idField.value) === courseId ? 'own' : 'other';
  if (opened && dialog === 'students') app.closeCourseStudentsDialog();
  if (opened && dialog === 'structure') app.closeCourseStructureDialog();
  const afterClose = state();
  await app.ensureGradeCourseLoaded(courseId);
  const result = {
    afterContextMenu, afterClose, opened, openedCourse, questions, messages,
    added: store.listGradeAssessments(courseId).length - assessmentsBefore,
  };
  app.discardGradesEntryEditSession();
  return result;
}

test('Rechtsklick und Kursdialoge verlieren keine offene Noteneingabe', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 3 });
  const run = (options) => evaluate(openCourseDialogWithDraft, { ...options, menuLabel: MENU_LABELS[options.dialog] || '' });
  const untouched = { course: 'own', values: ['12', '09'], draft: [12, 9], inputs: 3 };

  const contextMenuOnly = await run({ dialog: '', choice: '', target: 'other' });
  assert.deepEqual(contextMenuOnly.afterContextMenu, untouched);
  assert.deepEqual([contextMenuOnly.saved, contextMenuOnly.added, contextMenuOnly.messages], [true, 1, []]);

  for (const dialog of ['students', 'structure']) {
    const cancelled = await run({ dialog, choice: 'cancel', target: 'other' });
    assert.equal(cancelled.questions.length, 1, dialog);
    assert.equal(cancelled.opened, false, dialog);
    assert.deepEqual(cancelled.afterClose, untouched, dialog);

    const discarded = await run({ dialog, choice: 'discard', target: 'other' });
    assert.deepEqual([discarded.openedCourse, discarded.added], ['other', 0], dialog);
    assert.deepEqual(discarded.afterClose, { course: 'other', values: [], draft: [], inputs: 1 }, dialog);

    const saved = await run({ dialog, choice: 'ok', target: 'other' });
    assert.deepEqual([saved.openedCourse, saved.added, saved.messages], ['other', 1, []], dialog);

    const sameCourse = await run({ dialog, choice: 'discard', target: 'own' });
    assert.deepEqual([sameCourse.openedCourse, sameCourse.questions], ['own', []], dialog);
    assert.deepEqual(sameCourse.afterClose, untouched, dialog);

    const incomplete = await run({ dialog, choice: 'discard', target: 'own', typed: ['12', '9'] });
    assert.deepEqual([incomplete.opened, incomplete.afterClose.values], [false, ['12', '9']], dialog);
  }
});
