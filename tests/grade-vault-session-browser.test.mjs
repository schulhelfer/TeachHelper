import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('automatic locking clears focused grade UI and restores uncommitted dialogs', { timeout: 60000 }, async (t) => {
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
    const runtime = new WorkspaceRuntime(store, { ephemeral: true, eventTarget: new EventTarget() });
    try {
      const passwordFields = ['unlock-password', 'setup-password', 'change-current-password', 'change-password']
        .map((name) => {
          const field = document.getElementById(`grade-vault-${name}`);
          return [field.form.id, field.autocomplete, field.minLength];
        });
      let weakPasswordRejected = false;
      try {
        await runtime.setupGradeVault('schwach');
      } catch (error) {
        weakPasswordRejected = /mindestens 12 Zeichen/.test(error.message);
      }
      const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Sicherheitskurs');
      await runtime.runGradeCourseMutation(courseId, () => {
        store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Privater', lastName: 'Schuelername' }]);
      }, { skipAutoSave: true });
      await runtime.setupGradeVault('sicheres-test-passwort');
      runtime.persistence.commitPersistedVaultContainer((await runtime.buildContainer('seed')).bytes);
      runtime.courseRepository.completeSave();
      const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
      app.unregisterWorkspaceClient?.();
      app.workspaceClient = { ...api, getSnapshot: (scope) => runtime.createWorkspaceSnapshot(scope), getRevision: () => 0 };
      app.store = api.data;
      app.promptGradeVaultUnlockForInitialCourse = () => {};
      app.presentGradeVaultAutoLockNotice = async () => {};
      runtime.bindController({
        markChanged(scope) {
          app.handleWorkspaceState({ scope, revision: 1, ready: true, hydrated: true, snapshot: runtime.createWorkspaceSnapshot(scope) });
        },
        publish() {},
      });
      runtime.registerFeatureClient('grades', {
        captureVaultSession: () => app.captureVaultSession(),
        prepareVaultSessionLock: () => app.prepareVaultSessionLock(),
        clearVaultSession: () => app.clearVaultSession(),
        restoreVaultSession: (state) => app.restoreVaultSession(state),
        finishVaultSessionLock: () => app.finishVaultSessionLock(),
      });
      app.currentView = 'grades';
      app.gradesSubView = 'entry';
      app.selectedCourseId = courseId;
      app.gradesEntryDraft = { ...app.getGradesEntryDraft(courseId), title: 'Unfertige Leistung' };
      app.gradesEntryDraftDirty = true;
      app.courseDialogDraft = app.buildCourseDialogDraft(store.state.courses.find((course) => course.id === courseId));
      app.courseDialogDraft.students[0].firstName = 'Nichtgespeichert';
      app.refs.courseStudentsDialogId.value = String(courseId);
      app.renderCourseDialogStudents();
      app.openDialog(app.refs.courseStudentsDialog);
      const control = app.refs.courseDialogStudentsList.querySelector('input');
      control.focus();
      app.pendingGradesEntryControlInteractionUntil = Date.now() + 60000;
      const captured = app.captureVaultSession();
      const locked = await runtime.handleGradeVaultAutoLockTimeout();
      const during = {
        locked, unlocked: runtime.isGradeVaultUnlocked(), inert: document.body.inert,
        dialogOpen: app.refs.courseStudentsDialog.open,
        draft: app.courseDialogDraft,
        names: document.body.textContent.includes('Schuelername')
          || [...document.querySelectorAll('input, textarea')].some((input) => /Schuelername|Nichtgespeichert/.test(input.value)),
        unsaved: app.getWorkspaceUnsavedState().gradesDirty,
      };
      await runtime.unlockGradeVault('sicheres-test-passwort');
      const restoredGradeDraft = app.gradesEntryDraft?.title;
      const restoredGradeDirty = app.gradesEntryDraftDirty;
      runtime.vault.kdf = { invalid: true };
      const failedLock = await runtime.handleGradeVaultAutoLockTimeout();
      return {
        passwordFields, weakPasswordRejected,
        during,
        restoredName: app.courseDialogDraft?.students[0]?.firstName,
        reopened: app.refs.courseStudentsDialog.open,
        inputName: [...app.refs.courseDialogStudentsList.querySelectorAll('input')].some((input) => input.value === 'Nichtgespeichert'),
        savedName: store.listGradeStudents(courseId)[0].firstName,
        dirtyCourseCount: runtime.dirtyCourseIds.size,
        expectedName: captured.courseDialogDraft.students[0].firstName,
        restoredGradeDraft,
        restoredGradeDirty,
        failedLock,
        stillUnlocked: runtime.isGradeVaultUnlocked(),
        stillInteractive: !document.body.inert,
        transferTitle: app.refs.gradeTransferDialog.querySelector('h3').textContent,
      };
    } finally {
      runtime.disposeGradeVaultSession();
    }
  });
  assert.deepEqual(result.passwordFields, [
    ['grade-vault-unlock-form', 'current-password', 10],
    ['grade-vault-setup-form', 'new-password', 12],
    ['grade-vault-change-form', 'current-password', 10],
    ['grade-vault-change-form', 'new-password', 12],
  ]);
  assert.equal(result.weakPasswordRejected, true);
  assert.deepEqual(result.during, { locked: true, unlocked: false, inert: false, dialogOpen: false, draft: null, names: false, unsaved: true });
  assert.equal(result.restoredName, result.expectedName);
  assert.equal(result.reopened, true);
  assert.equal(result.inputName, true);
  assert.equal(result.savedName, 'Privater');
  assert.equal(result.dirtyCourseCount, 0);
  assert.equal(result.restoredGradeDraft, 'Unfertige Leistung');
  assert.equal(result.restoredGradeDirty, true);
  assert.equal(result.failedLock, false);
  assert.equal(result.stillUnlocked, true);
  assert.equal(result.stillInteractive, true);
  assert.equal(result.transferTitle, 'Noten in Schulmanager/AbiWeb übertragen');
});

test('automatic locking restores the lists of every open grade dialog', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { openGradeVaultPage } = await import('/tests/helpers/grade-vault-page.mjs');
    await openGradeVaultPage();
    const { app, runtime, courseIds: [courseId], lock, unlock, nextFrame } = window.gradeVaultPage;
    const { refs } = app;
    try {
      app.gradesSubView = 'entry';
      app.gradesEntryDraft = {
        ...app.getGradesEntryDraft(courseId),
        mode: 'test',
        testTasks: [{ id: 'aufgabe-1', maxBe: 10, competenceExpectationIds: ['k1'], customCompetenceText: '' }],
        competenceExpectations: [{
          id: 't1', topic: 'Thema A', competencies: [{ id: 'k1', text: 'Kompetenz A' }, { id: 'k2', text: 'Kompetenz B' }],
        }],
      };
      app.markGradesEntryDraftDirty();
      const withLockCycle = async (dialog, read) => {
        const before = read();
        const locked = await lock();
        const hidden = !dialog.open && !document.body.textContent.includes('Musterperson');
        await unlock();
        await nextFrame();
        return { before, locked, hidden, reopened: dialog.open, after: read() };
      };

      app.openCompetenceExpectationsDialog({ ready: true, values: app.gradesEntryDraft });
      const competenceInputs = () => [...refs.competenceExpectationsList.querySelectorAll('input')];
      competenceInputs()[1].value = 'Kompetenz A geändert';
      refs.competenceExpectationsList.querySelector('[data-competence-expectations-add-topic]').click();
      competenceInputs().at(-2).value = 'Thema B';
      const competences = await withLockCycle(refs.competenceExpectationsDialog, () => competenceInputs().map((input) => input.value));
      competenceInputs().at(-1).value = 'Kompetenz C';
      const competencesSaved = app.saveCompetenceExpectationsDialog();
      const savedCompetences = app.gradesEntryDraft.competenceExpectations.map((topic) => [
        topic.topic, ...topic.competencies.map((competence) => competence.text),
      ]);
      const keptIds = [
        app.gradesEntryDraft.competenceExpectations[0].id,
        ...app.gradesEntryDraft.competenceExpectations[0].competencies.map((competence) => competence.id),
      ];

      app.openGradeTaskCompetenceDialog('aufgabe-1');
      await nextFrame();
      const taskOptions = () => [...refs.gradeTaskCompetenceList.querySelectorAll('[role="checkbox"]')];
      taskOptions()[1].click();
      refs.gradeTaskCompetenceCustom.value = 'Eigener Text';
      const taskCompetences = await withLockCycle(refs.gradeTaskCompetenceDialog, () => ({
        title: refs.gradeTaskCompetenceDialogTitle.textContent,
        options: taskOptions().map((option) => [option.textContent, option.getAttribute('aria-checked')]),
        custom: refs.gradeTaskCompetenceCustom.value,
      }));
      app.saveGradeTaskCompetenceDialog();
      const [savedTask] = app.gradesEntryDraft.testTasks;

      app.openGradeDeficitFollowUpDialog({
        title: 'Leistung A',
        courseName: 'Kurs A',
        result: { flaggedTaskCount: 1, groups: [{ taskId: 'aufgabe-1', label: 'Aufgabe 1', students: [{ id: 1, name: 'Musterperson, Alex' }] }] },
      });
      const followUps = await withLockCycle(refs.gradeDeficitFollowUpDialog, () => [
        refs.gradeDeficitFollowUpSummary.textContent,
        ...[...refs.gradeDeficitFollowUpList.querySelectorAll('h4, li')].map((node) => node.textContent),
      ]);
      app.closeGradeDeficitFollowUpDialog();

      app.discardGradesEntryEditSession();
      app.gradesSubView = 'overview';
      app.renderAll();
      app.openGradeSimulationDialog();
      refs.gradeSimulationValue.value = '12';
      app.handleGradeSimulationControlChange();
      const simulation = await withLockCycle(refs.gradeSimulationDialog, () => ({
        value: refs.gradeSimulationValue.value,
        rows: [...refs.gradeSimulationResult.querySelectorAll('tbody tr')].map((row) => [...row.cells].map((cell) => cell.textContent)),
      }));
      return {
        competences, competencesSaved, savedCompetences, keptIds, taskCompetences,
        savedTask: { ids: savedTask.competenceExpectationIds, custom: savedTask.customCompetenceText },
        followUps, simulation,
      };
    } finally {
      runtime.disposeGradeVaultSession();
    }
  });
  const restored = (content) => ({ before: content, locked: true, hidden: true, reopened: true, after: content });
  assert.deepEqual(result.competences, restored(['Thema A', 'Kompetenz A geändert', 'Kompetenz B', 'Thema B', '']));
  assert.equal(result.competencesSaved, true);
  assert.deepEqual(result.savedCompetences, [['Thema A', 'Kompetenz A geändert', 'Kompetenz B'], ['Thema B', 'Kompetenz C']]);
  assert.deepEqual(result.keptIds, ['t1', 'k1', 'k2']);
  assert.deepEqual(result.taskCompetences, restored({
    title: 'Kompetenzen – Aufgabe 1',
    options: [['Kompetenz A geändert', 'true'], ['Kompetenz B', 'true'], ['Kompetenz C', 'false']],
    custom: 'Eigener Text',
  }));
  assert.deepEqual(result.savedTask, { ids: ['k1', 'k2'], custom: 'Eigener Text' });
  assert.deepEqual(result.followUps, restored(['Leistung A · Kurs A', 'Aufgabe 1', 'Musterperson, Alex']));
  assert.deepEqual(result.simulation, restored({ value: '12', rows: [['Musterperson, Alex', '—', '12', '—']] }));
});

test('drafts of a course deleted during the lock stay discarded after unlocking', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { openGradeVaultPage } = await import('/tests/helpers/grade-vault-page.mjs');
    await openGradeVaultPage();
    const { app, runtime, courseIds: [keptCourseId, deletedCourseId], lock, unlock, deleteCourse, nextFrame } = window.gradeVaultPage;
    try {
      app.gradesSubView = 'entry';
      app.selectedCourseId = deletedCourseId;
      await app.ensureGradeCourseLoaded(deletedCourseId);
      await app.openCourseStudentsDialog(deletedCourseId);
      app.gradesEntryDraft = { ...app.getGradesEntryDraft(deletedCourseId), title: 'Unfertige Leistung' };
      app.markGradesEntryDraftDirty();
      const locked = await lock();
      await deleteCourse(deletedCourseId);
      await unlock();
      await nextFrame();
      return {
        locked,
        selectedKeptCourse: app.selectedCourseId === keptCourseId,
        oldDraftKept: app.gradesEntryDraft?.title === 'Unfertige Leistung',
        draftDirty: app.gradesEntryDraftDirty,
        dialogDraft: app.courseDialogDraft,
        dialogOpen: app.refs.courseStudentsDialog.open,
        unsaved: app.hasUnsavedDraft(),
      };
    } finally {
      runtime.disposeGradeVaultSession();
    }
  });
  assert.deepEqual(result, {
    locked: true, selectedKeptCourse: true, oldDraftKept: false, draftDirty: false, dialogDraft: null, dialogOpen: false, unsaved: false,
  });
});

test('automatic locking leaves the open course properties untouched', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { openGradeVaultPage } = await import('/tests/helpers/grade-vault-page.mjs');
    await openGradeVaultPage();
    const { app, runtime, courseIds: [courseId], lock, unlock } = window.gradeVaultPage;
    try {
      app.store.updateCourse(app.activeSchoolYear.id, courseId, 'Kurs A', '#336699', false, true);
      app.openCourseDialog(courseId);
      app.refs.courseDialogName.value = 'Kurs A neu';
      const locked = await lock();
      const commands = [];
      app.executeWorkspaceCommand = async (_command, payload) => {
        commands.push([payload.name, payload.hiddenInSidebar]);
        return { ok: true };
      };
      app.persistExplicitDatabaseSave = async () => true;
      await app.submitCourseDialog();
      await unlock();
      return { locked, commands, dialogOpen: app.refs.courseDialog.open, unsaved: app.hasUnsavedDraft() };
    } finally {
      runtime.disposeGradeVaultSession();
    }
  });
  assert.deepEqual(result, { locked: true, commands: [['Kurs A neu', true]], dialogOpen: false, unsaved: false });
});
