export async function openGradesEntryPage({ mode = 'grade', taskCount = 3, studentCount = 24 } = {}) {
  const markup = await fetch('/src/modules/grades/app.html').then((response) => response.text());
  const fixture = new DOMParser().parseFromString(markup, 'text/html');
  const base = new URL('/src/modules/grades/app.html', window.location.origin);
  await Promise.all([...fixture.querySelectorAll('link[rel="stylesheet"]')].map((source) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(source.getAttribute('href'), base).href;
    const loaded = new Promise((done) => { link.onload = done; });
    document.head.append(link);
    return loaded;
  }));
  fixture.querySelectorAll('script').forEach((script) => script.remove());
  document.documentElement.dataset.moduleRole = 'grades';
  document.body.dataset.moduleRole = 'grades';
  document.body.style.margin = '0';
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
    store.replaceGradeStudentsForCourse(courseId, Array.from({ length: studentCount }, (_item, index) => (
      { firstName: 'Person', lastName: String(index + 1).padStart(2, '0') }
    )));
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
  const showMode = (nextMode) => {
    app.gradesEntryDraft = {
      ...app.getGradesEntryDraft(courseId),
      mode: nextMode,
      entries: {},
      testTasks: Array.from({ length: taskCount }, (_item, index) => ({ id: `task-${index}`, maxBe: 5, afb: 'I' })),
    };
    app.renderGradesView();
  };
  app.renderAll();
  showMode(mode);
  window.gradesEntryPage = { app, store, courseId, showMode };
}
