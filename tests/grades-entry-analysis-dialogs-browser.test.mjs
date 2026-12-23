import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('distribution and AFB requirements open as sidebar tools during grade entry', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate.setReducedMotion('reduce');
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
    const runtime = new WorkspaceRuntime(store, { ephemeral: true, eventTarget: new EventTarget() });
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
    await runtime.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [
        { firstName: 'Person', lastName: 'Eins' },
        { firstName: 'Person', lastName: 'Zwei' },
      ]);
    }, { skipAutoSave: true });
    await runtime.setupGradeVault('sicheres-test-passwort');
    const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
    app.unregisterWorkspaceClient?.();
    app.workspaceClient = { ...api, getSnapshot: (scope) => runtime.createWorkspaceSnapshot(scope), getRevision: () => 0 };
    app.store = api.data;
    app.promptGradeVaultUnlockForInitialCourse = () => {};
    app.presentGradeVaultAutoLockNotice = async () => {};
    app.currentView = 'grades';
    app.gradesSubView = 'entry';
    app.selectedCourseId = courseId;
    app.updateAccessLock = () => { app.locked = false; };
    app.updateAccessLock();

    const element = (id) => document.getElementById(id);
    const distributionButton = element('sidebar-grade-distribution-btn');
    const afbButton = element('sidebar-grade-afb-check-btn');
    const distributionDialog = element('grade-distribution-dialog');
    const afbDialog = element('grade-afb-check-dialog');
    const chart = () => element('grade-distribution-content');
    const setDraft = (values) => {
      app.gradesEntryDraft = { ...app.getGradesEntryDraft(courseId), ...values };
      app.renderGradesView();
    };
    const tools = () => ({
      distribution: !element('sidebar-grade-distribution-section').hidden && !distributionButton.disabled,
      afb: !element('sidebar-grade-afb-check-section').hidden && !afbButton.disabled,
      warning: !element('sidebar-grade-afb-check-warning').hidden,
      afbLabel: afbButton.getAttribute('aria-label'),
    });
    const counts = () => [...chart().querySelectorAll('.grades-entry-distribution-chart-item')]
      .filter((item) => item.querySelector('strong').textContent !== '0')
      .map((item) => [item.querySelector('span').textContent, item.querySelector('strong').textContent]);
    const tasks = (first, second, third) => [
      { id: 'a', title: 'Aufgabe 1', maxBe: first, afb: 'I' },
      { id: 'b', title: 'Aufgabe 2', maxBe: second, afb: 'II' },
      { id: 'c', title: 'Aufgabe 3', maxBe: third, afb: 'III' },
    ];

    setDraft({ mode: 'homework' });
    const homework = tools();
    setDraft({ mode: 'grade' });
    const grade = tools();
    const inlinePanels = document.querySelectorAll('#grades-entry-content .grades-entry-distribution-chart, #grades-entry-content .grades-entry-afb-check').length;

    const gradeInput = document.querySelector('#grades-entry-content input[data-grade-input="1"]');
    gradeInput.value = '15';
    distributionButton.click();
    const points = { open: distributionDialog.open, columns: chart().querySelectorAll('.grades-entry-distribution-chart-item').length, counts: counts() };
    const levelInput = distributionDialog.querySelector('input[value="levels"]');
    levelInput.click();
    const levels = { columns: chart().querySelectorAll('.grades-entry-distribution-chart-item').length, counts: counts() };
    element('grade-distribution-dialog-close').click();
    const closed = { open: distributionDialog.open, children: chart().childElementCount };
    const persistedAssessments = store.listGradeAssessments(courseId).length;

    const students = store.listGradeStudents(courseId);
    const distributionWarning = () => ({
      visible: !element('sidebar-grade-distribution-warning').hidden,
      label: distributionButton.getAttribute('aria-label'),
    });
    const setValues = (values) => {
      setDraft({
        mode: 'grade',
        entries: Object.fromEntries(values.map((value, index) => [students[index].id, { value }])),
      });
      return distributionWarning();
    };
    const limitInput = element('grade-deficit-share-warning-percent');
    app.renderDisplaySection();
    const defaultLimit = limitInput.value;
    const deficit = {
      none: setValues([]),
      low: setValues([10, 10]),
      high: setValues([10, 2]),
    };
    app.settingsDraft = app.buildSettingsDraftFromStore();
    const dirtyBefore = app.isSettingsDraftDirty();
    limitInput.value = '50';
    limitInput.dispatchEvent(new Event('input', { bubbles: true }));
    const dirtyAfter = app.isSettingsDraftDirty();
    const entryDraft = app.gradesEntryDraft;
    app.executeWorkspaceCommand = async (command, payload) => {
      await runtime.handleWorkspaceCommand({ client: 'grades', command, payload });
      return { ok: true, revision: 1 };
    };
    app.activeSettingsTab = 'display';
    const settingsSaved = await app.applySettingsDraftToStore();
    const storedLimit = store.getSetting('gradeDeficitShareWarningPercent');
    app.gradesEntryDraft = entryDraft;
    deficit.atLimit = setValues([10, 2]);
    deficit.aboveCustomLimit = setValues([2, 2]);
    limitInput.value = '250';
    limitInput.dispatchEvent(new Event('change', { bubbles: true }));
    const clampedLimit = limitInput.value;
    limitInput.value = '';
    limitInput.dispatchEvent(new Event('change', { bubbles: true }));
    const emptyLimit = limitInput.value;

    setDraft({ mode: 'test', testTasks: tasks(null, null, null), entries: {} });
    const withoutBe = tools();
    setDraft({ testTasks: tasks(10, 2, 1) });
    const violated = tools();
    afbButton.click();
    const violatedDialog = {
      open: afbDialog.open,
      status: afbDialog.querySelector('.grades-entry-afb-check-status')?.textContent,
      rules: [...afbDialog.querySelectorAll('li')].map((item) => item.classList.contains('is-ok')),
    };
    const cancel = new Event('cancel', { cancelable: true });
    afbDialog.dispatchEvent(cancel);
    const closedByCancel = !afbDialog.open;
    const maxInputs = [...document.querySelectorAll('[data-grade-test-task-field="maxBe"]')];
    maxInputs[1].value = '20';
    maxInputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    maxInputs[1].dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const fulfilled = tools();

    distributionButton.click();
    const openBeforeLock = distributionDialog.open;
    app.clearVaultSession();
    const locked = { open: distributionDialog.open, children: chart().childElementCount };

    app.gradesSubView = 'overview';
    app.renderGradesView();
    const overview = tools();
    return {
      homework, grade, inlinePanels, points, levels, closed, persistedAssessments, withoutBe, violated,
      violatedDialog, closedByCancel, fulfilled, openBeforeLock, locked, overview,
      deficit, defaultLimit, dirtyBefore, dirtyAfter, settingsSaved, storedLimit, clampedLimit, emptyLimit,
      title: distributionDialog.querySelector('h3').textContent,
    };
  });

  assert.deepEqual([result.homework.distribution, result.homework.afb], [false, false]);
  assert.deepEqual([result.grade.distribution, result.grade.afb], [true, false]);
  assert.equal(result.inlinePanels, 0);
  assert.deepEqual(result.points, { open: true, columns: 16, counts: [['15', '1']] });
  assert.deepEqual(result.levels, { columns: 6, counts: [['sehr gut', '1']] });
  assert.deepEqual(result.closed, { open: false, children: 0 });
  assert.equal(result.persistedAssessments, 0);
  assert.deepEqual([result.withoutBe.afb, result.withoutBe.warning], [true, false]);
  assert.equal(result.violated.warning, true);
  assert.match(result.violated.afbLabel, /nicht erfüllt/);
  assert.deepEqual(result.violatedDialog, { open: true, status: 'nicht erfüllt', rules: [true, false, true] });
  assert.equal(result.closedByCancel, true);
  assert.equal(result.fulfilled.warning, false);
  assert.doesNotMatch(result.fulfilled.afbLabel, /nicht erfüllt/);
  assert.equal(result.openBeforeLock, true);
  assert.deepEqual(result.locked, { open: false, children: 0 });
  assert.deepEqual([result.overview.distribution, result.overview.afb], [false, false]);
  assert.equal(result.title, 'Verteilung');
  assert.equal(result.defaultLimit, '30');
  assert.deepEqual(result.deficit.none, { visible: false, label: 'Verteilung anzeigen' });
  assert.equal(result.deficit.low.visible, false);
  assert.deepEqual(result.deficit.high, { visible: true, label: 'Verteilung anzeigen: Defizitanteil 50%' });
  assert.equal(result.deficit.atLimit.visible, false);
  assert.equal(result.deficit.aboveCustomLimit.visible, true);
  assert.deepEqual([result.dirtyBefore, result.dirtyAfter], [false, true]);
  assert.deepEqual([result.settingsSaved, result.storedLimit], [true, 50]);
  assert.deepEqual([result.clampedLimit, result.emptyLimit], ['100', '30']);
});
