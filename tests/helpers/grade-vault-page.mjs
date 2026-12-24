export async function openGradeVaultPage() {
  const markup = await fetch('/src/modules/grades/app.html').then((response) => response.text());
  const fixture = new DOMParser().parseFromString(markup, 'text/html');
  fixture.querySelectorAll('script').forEach((script) => script.remove());
  document.body.replaceChildren(...fixture.body.childNodes);
  const [{ GradesApp }, { WorkspaceStore }, { WorkspaceRuntime }, { createWorkspacePublicApi }] = await Promise.all([
    import('/src/modules/grades/app.js?dom-test'), import('/src/modules/workspace/store.js'),
    import('/src/modules/workspace/runtime.js'), import('/src/modules/workspace/public-api.js'),
  ]);
  const password = 'sicheres-test-passwort';
  const app = new GradesApp();
  const store = new WorkspaceStore();
  const runtime = new WorkspaceRuntime(store, { ephemeral: true, eventTarget: new EventTarget() });
  const schoolYearId = store.getActiveSchoolYear().id;
  const courseIds = ['Kurs A', 'Kurs B'].map((name) => store.createCourse(schoolYearId, name, '#336699'));
  for (const courseId of courseIds) {
    await runtime.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Alex', lastName: 'Musterperson' }]);
      store.saveGradeStructure(courseId, store.getDefaultGradeStructure().periodCategories);
    }, { skipAutoSave: true });
  }
  await runtime.setupGradeVault(password);
  runtime.persistence.commitPersistedVaultContainer((await runtime.buildContainer('seed')).bytes);
  runtime.courseRepository.completeSave();
  const api = createWorkspacePublicApi({ getStore: () => store, getRuntime: () => runtime, scope: 'grades' });
  app.unregisterWorkspaceClient?.();
  app.workspaceClient = { ...api, getSnapshot: (scope) => runtime.createWorkspaceSnapshot(scope), getRevision: () => 0 };
  app.store = api.data;
  app.promptGradeVaultUnlockForInitialCourse = () => {};
  app.presentGradeVaultAutoLockNotice = async () => false;
  app.updateAccessLock = () => { app.locked = false; };
  app.updateAccessLock();
  const applyWorkspaceChange = (scope) => app.handleWorkspaceState({
    scope, revision: 1, ready: true, hydrated: true, snapshot: runtime.createWorkspaceSnapshot(scope),
  });
  runtime.bindController({ markChanged: applyWorkspaceChange, publish() {} });
  runtime.registerFeatureClient('grades', {
    captureVaultSession: () => app.captureVaultSession(),
    prepareVaultSessionLock: () => app.prepareVaultSessionLock(),
    clearVaultSession: () => app.clearVaultSession(),
    restoreVaultSession: (state) => app.restoreVaultSession(state),
    finishVaultSessionLock: () => app.finishVaultSessionLock(),
  });
  store.setGradeVaultAutoSaveBeforeLock(false);
  app.currentView = 'grades';
  [app.selectedCourseId] = courseIds;
  await app.ensureGradeCourseLoaded(app.selectedCourseId);
  app.renderAll();
  window.gradeVaultPage = {
    app,
    runtime,
    courseIds,
    lock: () => runtime.handleGradeVaultAutoLockTimeout(),
    unlock: () => runtime.unlockGradeVault(password),
    deleteCourse: async (courseId) => {
      await runtime.handleWorkspaceCommand({ command: 'delete-course', client: 'planning', payload: { courseId, destructive: true } });
      applyWorkspaceChange('grades');
    },
    nextFrame: () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  };
}
