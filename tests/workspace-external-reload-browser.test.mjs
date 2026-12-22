import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('returning to the app shows a newer database stand and keeps drafts and the open grade area', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 800 } });
  await evaluate(() => {
    localStorage.setItem('teachhelper:tutorial-seen', '1');
    location.href = '/index.html';
  }).catch(() => undefined);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await evaluate(() => Boolean(window.__teachhelperWorkspaceController)).catch(() => false)) break;
    await pause(50);
  }

  const opened = await evaluate(async () => {
    const wait = async (condition) => {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        if (await condition()) return true;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      return false;
    };
    const [{ WorkspaceStore }, { WorkspaceRuntime }] = await Promise.all([
      import('/src/modules/workspace/store.js'), import('/src/modules/workspace/runtime.js'),
    ]);
    const password = 'sicheres-test-passwort';
    let bytes = new Uint8Array();
    let modified = 1;
    const handle = {
      name: 'Datenbank.json',
      kind: 'file',
      async queryPermission() { return 'granted'; },
      async requestPermission() { return 'granted'; },
      async isSameEntry(other) { return other === handle; },
      async getFile() { return new File([bytes], 'Datenbank.json', { lastModified: modified }); },
      async createWritable() {
        let next;
        return {
          async write(value) { next = value.slice(); },
          async close() { bytes = next; modified += 1; },
          async abort() {},
        };
      },
    };
    const store = new WorkspaceStore();
    const second = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
    await second.setupGradeVault(password);
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Kurs A');
    await second.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Vorname', lastName: 'Nachname' }]);
    }, { skipAutoSave: true });
    second.fileHandle = handle;
    second.databaseLoaded = true;
    await second.saveToConnectedFile('seed');

    const runtime = window.__teachhelperWorkspaceController.getOwner();
    runtime.persistence.storeHandle = async () => true;
    runtime.persistence.removeStoredHandle = async () => true;
    await runtime.acceptWorkspaceSyncFileHandle(handle);
    await runtime.unlockGradeVault(password);
    const getFrame = (name) => [...document.querySelectorAll('iframe')].find((frame) => frame.src.includes(`/${name}/app.html`));
    document.getElementById('tab-grades').click();
    await wait(() => getFrame('grades')?.contentWindow.__teachhelperGradesApp?.frame);
    document.getElementById('tab-planning').click();
    await wait(() => getFrame('planning')?.contentWindow.__teachhelperPlannerApp);
    const planning = getFrame('planning').contentWindow.__teachhelperPlannerApp;
    const grades = getFrame('grades').contentWindow.__teachhelperGradesApp.frame;
    const courseNames = (app) => [...app.refs.sidebarCourseList.querySelectorAll('button[data-course-id]')]
      .map((button) => button.textContent.trim()).filter((name) => name.startsWith('Kurs')).join();
    const rename = async (name) => {
      const course = store.state.courses[0];
      store.updateCourse(course.schoolYearId, course.id, name, course.color, false, false, course.subject);
      await second.lastQueuedSyncSave;
    };
    const settle = async () => {
      await runtime.operationTail;
      await new Promise((resolve) => setTimeout(resolve, 250));
      await runtime.operationTail;
    };
    await settle();
    for (const dialog of [document, getFrame('planning').contentDocument, getFrame('grades').contentDocument]
      .flatMap((root) => [...root.querySelectorAll('dialog[open]')])) dialog.close();
    window.reloadTest = { second, store, runtime, planning, grades, courseId, courseNames, rename, settle, wait, getFrame };
    return { planning: courseNames(planning), dirty: runtime.hasLocalChanges(), unlocked: runtime.isGradeVaultUnlocked() };
  });
  assert.match(opened.planning, /Kurs A/);
  assert.equal(opened.dirty, false);
  assert.equal(opened.unlocked, true);

  const result = await evaluate(async () => {
    const { second, runtime, planning, grades, courseId, courseNames, rename, settle, wait, getFrame } = window.reloadTest;
    const reloadSecond = async () => { await settle(); await second.reloadExternalChanges(); };
    const shown = (name) => wait(() => courseNames(planning).includes(name));

    await reloadSecond();
    await rename('Kurs B');
    window.dispatchEvent(new Event('focus'));
    const afterShellFocus = await shown('Kurs B');
    const toast = document.getElementById('toast-stack')?.textContent || '';
    await settle();
    const wroteBack = runtime.knownRevision !== second.knownRevision;

    await reloadSecond();
    await rename('Kurs C');
    planning.openDialog(planning.refs.courseDialog);
    getFrame('planning').contentWindow.dispatchEvent(new Event('focus'));
    await settle();
    const duringDraft = { names: courseNames(planning), open: planning.refs.courseDialog.open };
    planning.closeDialog(planning.refs.courseDialog);
    getFrame('planning').contentWindow.dispatchEvent(new Event('focus'));
    const afterDraft = await shown('Kurs C');

    document.getElementById('tab-grades').click();
    await settle();
    grades.selectedCourseId = courseId;
    grades.currentView = 'grades';
    grades.gradesSubView = 'overview';
    grades.renderAll();
    await wait(() => grades.refs.gradesTable.textContent.includes('Nachname'));
    await reloadSecond();
    await second.runGradeCourseMutation(courseId, () => {
      second.store.replaceGradeStudentsForCourse(courseId, second.store.listGradeStudents(courseId)
        .map((student) => ({ ...student, lastName: 'Anders' })));
    });
    await second.lastQueuedSyncSave;
    getFrame('grades').contentWindow.dispatchEvent(new Event('focus'));
    const gradesUpdated = await wait(() => grades.refs.gradesTable.textContent.includes('Anders'));
    await settle();
    runtime.store.setSetting('showGradeStudentPortraits', true);
    return {
      afterShellFocus, toast, wroteBack, duringDraft, afterDraft, gradesUpdated,
      unlocked: runtime.isGradeVaultUnlocked(),
      selectedCourseKept: grades.selectedCourseId === courseId,
      inert: getFrame('grades').contentDocument.body.inert,
      saved: await runtime.lastQueuedSyncSave,
      failure: runtime.persistenceFailure,
    };
  });
  if (process.env.RELOAD_SCREENSHOT) {
    await writeFile(process.env.RELOAD_SCREENSHOT, Buffer.from(await evaluate.captureScreenshot(), 'base64'));
  }
  assert.equal(result.afterShellFocus, true);
  assert.match(result.toast, /Neuerer Stand der Datenbankdatei geladen/);
  assert.equal(result.wroteBack, false);
  assert.match(result.duringDraft.names, /Kurs B/);
  assert.equal(result.duringDraft.open, true);
  assert.equal(result.afterDraft, true);
  assert.equal(result.gradesUpdated, true);
  assert.equal(result.unlocked, true);
  assert.equal(result.selectedCourseKept, true);
  assert.equal(result.inert, false);
  assert.equal(result.saved, true);
  assert.equal(result.failure, null);
});
