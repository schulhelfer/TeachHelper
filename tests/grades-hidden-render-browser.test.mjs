import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('hidden grades postpone their table, catch up on activation and are cleared by locking', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1440, height: 900 } });
  await evaluate(() => {
    localStorage.setItem('teachhelper:tutorial-seen', '1');
    location.href = '/index.html';
  }).catch(() => undefined);
  const until = async (condition, label) => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      if (await evaluate(condition).catch(() => false)) return;
      await pause(50);
    }
    assert.fail(label);
  };
  await until(() => [...document.querySelectorAll('iframe')]
    .some((frame) => frame.contentWindow?.__teachhelperGradesApp?.frame), 'grades did not start');
  await evaluate(async () => {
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
    const [{ WorkspaceStore }, { WorkspaceRuntime }] = await Promise.all([
      import('/src/modules/workspace/store.js'), import('/src/modules/workspace/runtime.js'),
    ]);
    const store = new WorkspaceStore();
    const seed = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
    await seed.setupGradeVault(password);
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Kurs A');
    await seed.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Alma', lastName: 'Anfang' }]);
    }, { skipAutoSave: true });
    seed.fileHandle = handle;
    seed.databaseLoaded = true;
    await seed.saveToConnectedFile('seed');
    const runtime = window.__teachhelperWorkspaceController.getOwner();
    runtime.persistence.storeHandle = async () => true;
    runtime.persistence.removeStoredHandle = async () => true;
    await runtime.acceptWorkspaceSyncFileHandle(handle);
    await runtime.acceptWorkspaceBackupDirectoryHandle({
      name: 'Backups',
      kind: 'directory',
      async queryPermission() { return 'granted'; },
      async requestPermission() { return 'granted'; },
    });
    await runtime.unlockGradeVault(password);
    const frame = [...document.querySelectorAll('iframe')].find((item) => item.contentWindow?.__teachhelperGradesApp?.frame);
    const app = frame.contentWindow.__teachhelperGradesApp.frame;
    const state = { app, frame, runtime, courseId, renders: 0, text: () => app.refs.gradesTable.textContent };
    const renderAll = app.renderAll.bind(app);
    app.renderAll = (options) => { state.renders += 1; return renderAll(options); };
    state.rename = (lastName) => runtime.runGradeCourseMutation(courseId, () => {
      runtime.store.gradeVaultState.gradeStudents[0].lastName = lastName;
    }, { skipAutoSave: true });
    window.hiddenGrades = state;
  });

  await evaluate(() => document.getElementById('tab-grades').click());
  await until(() => window.hiddenGrades.app.gradesTabHidden === false
    && document.querySelector('#app.app-tab-grades:not(.is-tab-switching)'), 'grades did not open');
  await evaluate(async () => {
    const { app, courseId } = window.hiddenGrades;
    await app.navigateGrades({ courseId, subview: 'overview' });
  });
  await until(() => window.hiddenGrades.text().includes('Anfang'), 'the overview did not appear');
  await evaluate(() => window.hiddenGrades.rename('Sichtbar'));
  await until(() => window.hiddenGrades.text().includes('Sichtbar'), 'visible grades did not update at once');

  await evaluate(() => document.getElementById('tab-groups').click());
  await until(() => window.hiddenGrades.app.gradesTabHidden === true
    && window.hiddenGrades.frame.getClientRects().length === 0, 'grades did not become hidden');
  await pause(300);
  await evaluate(async () => {
    window.hiddenGrades.renders = 0;
    await window.hiddenGrades.rename('Verdeckt');
    window.hiddenGrades.runtime.store.setSetting('showHalfYearBoundaryMarkers', true);
  });
  await pause(300);
  assert.deepEqual(await evaluate(() => ({
    renders: window.hiddenGrades.renders,
    pending: window.hiddenGrades.app.hiddenRenderPending,
    outdated: !window.hiddenGrades.text().includes('Verdeckt'),
  })), { renders: 0, pending: true, outdated: true });

  await evaluate(() => {
    const state = window.hiddenGrades;
    const watch = () => {
      if (state.frame.getClientRects().length > 0) state.shownText = state.text();
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    document.getElementById('tab-grades').click();
  });
  await until(() => window.hiddenGrades.shownText !== undefined, 'grades did not become visible');
  assert.match(await evaluate(() => window.hiddenGrades.shownText), /Verdeckt/);
  assert.equal(await evaluate(() => window.hiddenGrades.app.hiddenRenderPending), false);

  await until(() => Boolean(document.querySelector('#app.app-tab-grades:not(.is-tab-switching)')), 'grades did not settle');
  await evaluate(() => document.getElementById('tab-groups').click());
  await until(() => window.hiddenGrades.app.gradesTabHidden === true, 'grades did not become hidden again');
  await evaluate(async () => {
    await window.hiddenGrades.rename('Geheim');
    await window.hiddenGrades.runtime.saveToConnectedFile('test');
    await window.hiddenGrades.runtime.lockGradeVaultSession();
  });
  assert.equal(await evaluate(() => /Geheim|Verdeckt/.test(window.hiddenGrades.frame.contentDocument.body.textContent)), false);
  assert.equal(await evaluate(() => window.hiddenGrades.app.hiddenRenderPending), false);
});
