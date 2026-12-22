import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('annual total visibility is saved per course through the structure dialog and header menu', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const markup = await fetch('/src/modules/grades/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(markup, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    const [{ GradesApp }, { WorkspaceStore }, { WorkspaceRuntime }, { createWorkspacePublicApi }] = await Promise.all([
      import('/src/modules/grades/app.js?dom-test'), import('/src/modules/workspace/store.js'),
      import('/src/modules/workspace/runtime.js'), import('/src/modules/workspace/public-api.js'),
    ]);
    const app = new GradesApp();
    const store = new WorkspaceStore();
    const runtime = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
    await runtime.setupGradeVault('sicheres-test-passwort');
    const year = store.getActiveSchoolYear();
    const courseId = store.createCourse(year.id, 'Testkurs');
    const otherCourseId = store.createCourse(year.id, 'Weiterer Kurs');
    for (const id of [otherCourseId, courseId]) {
      await runtime.runGradeCourseMutation(id, () => {
        store.saveGradeStructure(id, [{ name: 'Leistungen', weight: 100 }]);
        const [student] = store.replaceGradeStudentsForCourse(id, [{ firstName: 'Testperson' }]);
        store.setGradeOverride(student.id, id, 'course', 11, null, null, 'year');
      }, { skipAutoSave: true });
    }
    let bytes = (await runtime.buildContainer('seed')).bytes;
    runtime.isManualPersistenceMode = () => true;
    runtime.manualLoaded = true;
    runtime.databaseLoaded = true;
    runtime.commitPersistedVaultContainer(bytes);
    runtime.courseRepository.completeSave({ clearDeleted: true });
    let writes = 0;
    runtime.persistence.downloadBytes = (value) => { bytes = value.slice(); writes += 1; };
    const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
    app.unregisterWorkspaceClient?.();
    app.workspaceClient = { ...api, getSnapshot: (scope) => runtime.createWorkspaceSnapshot(scope), getRevision: () => 0 };
    app.store = api.data;
    app.selectedCourseId = courseId;
    app.gradeVaultSession.workspacePublicLoaded = true;
    const messages = [];
    app.showInfoMessage = async (message) => { messages.push(message); };
    app.renderAll = () => {
      const id = app.selectedCourseId;
      app.renderGradesOverview(api.data.getCourse(id), api.data.listGradeStudents(id), api.data.getGroupedGradeAssessments(id));
    };
    const annualHeader = () => app.refs.gradesTable.querySelector('th[data-grade-column-key="total:year"]');
    const annualCell = () => app.refs.gradesTable.querySelector('td[data-grade-column-key="total:year"]');
    const visibility = () => {
      const id = app.selectedCourseId;
      const course = api.data.getCourse(id);
      const groups = api.data.getGroupedGradeAssessments(id);
      const print = app.buildGradesPrintTable(course, api.data.listGradeStudents(id), groups);
      return {
        header: Boolean(annualHeader()), cell: Boolean(annualCell()),
        print: [...print.querySelectorAll('th')].some((header) => header.textContent === 'Jahr'),
        archive: app.getArchiveGradeCourseColumns(course, groups).some((column) => column.type === 'total'),
        halfYears: app.refs.gradesTable.querySelectorAll('td.grade-period-total-col').length,
      };
    };
    app.renderAll();
    const initial = visibility();
    const annualValue = annualCell().textContent;
    await app.openCourseStructureDialog(courseId);
    const toggle = app.refs.courseDialogShowAnnualTotal;
    const initialChecked = toggle.checked;
    toggle.click();
    app.refs.courseDialogStructureFlairSelect.value = 'P1';
    app.refs.courseDialogStructureFlairSelect.dispatchEvent(new Event('change', { bubbles: true }));
    const retainedAfterRender = !toggle.checked;
    app.closeCourseStructureDialog();
    const cancelled = visibility();
    await app.openCourseStructureDialog(courseId);
    const reopenedChecked = toggle.checked;
    toggle.click();
    await app.submitCourseStructureDialog();
    const hiddenByDialog = visibility();
    await app.openCourseStructureDialog(courseId);
    const hiddenChecked = toggle.checked;
    toggle.click();
    await app.submitCourseStructureDialog();
    const restored = visibility();
    const restoredValue = annualCell().textContent;

    let hidePromise;
    const hideAnnualTotal = app.hideGradeStructureAnnualTotal.bind(app);
    app.hideGradeStructureAnnualTotal = (id) => { hidePromise = hideAnnualTotal(id); return hidePromise; };
    annualHeader().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, button: 2, clientX: 20, clientY: 20 }));
    const menuItem = [...app.refs.contextMenu.querySelectorAll('button')].find((item) => item.textContent === 'Jahresgesamtnote ausblenden');
    menuItem.click();
    await hidePromise;
    const hiddenByMenu = visibility();
    await app.ensureGradeCourseLoaded(otherCourseId);
    app.selectedCourseId = otherCourseId;
    app.renderAll();
    const otherCourse = visibility();
    await app.ensureGradeCourseLoaded(courseId);
    app.selectedCourseId = courseId;
    app.renderAll();
    const afterSwitch = visibility();
    const reopenedStore = new WorkspaceStore();
    const reopenedRuntime = new WorkspaceRuntime(reopenedStore, { eventTarget: new EventTarget() });
    await reopenedRuntime.loadBytes(bytes, 'manual');
    await reopenedRuntime.unlockGradeVault('sicheres-test-passwort');
    await reopenedRuntime.ensureGradeCourseLoaded(courseId);
    const [student] = reopenedStore.listGradeStudents(courseId);
    return {
      initial, cancelled, hiddenByDialog, restored, hiddenByMenu, otherCourse, afterSwitch,
      initialChecked, retainedAfterRender, reopenedChecked, hiddenChecked, annualValue, restoredValue,
      persistedVisibility: reopenedStore.getGradeStructure(courseId).showAnnualTotal,
      persistedGrade: reopenedStore.calculateGradeForStudentInCoursePeriod(student.id, courseId, 'year'),
      writes, messages,
    };
  });
  const shown = { header: true, cell: true, print: true, archive: true, halfYears: 2 };
  const hidden = { ...shown, header: false, cell: false, print: false };
  assert.deepEqual(result.messages, []);
  for (const state of ['initial', 'cancelled', 'restored', 'otherCourse']) assert.deepEqual(result[state], shown, state);
  for (const state of ['hiddenByDialog', 'hiddenByMenu', 'afterSwitch']) assert.deepEqual(result[state], hidden, state);
  assert.equal(result.initialChecked, true);
  assert.equal(result.retainedAfterRender, true);
  assert.equal(result.reopenedChecked, true);
  assert.equal(result.hiddenChecked, false);
  assert.equal(result.annualValue, result.restoredValue);
  assert.equal(result.persistedVisibility, false);
  assert.equal(result.persistedGrade, 11);
  assert.equal(result.writes, 3);
});
