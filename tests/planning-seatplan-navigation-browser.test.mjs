import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('the seat plan button of a lesson opens the course seat plan', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1440, height: 900 } });
  await evaluate(() => {
    localStorage.setItem('teachhelper:tutorial-seen', '1');
    location.href = '/index.html';
  }).catch(() => undefined);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await evaluate(() => Boolean(window.__teachhelperWorkspaceController)).catch(() => false)) break;
    await pause(50);
  }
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
    const year = store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || store.createSchoolYear(2026);
    store.setActiveSchoolYear(year.id);
    const courseId = store.createCourse(year.id, 'Kurs A');
    store.createSlot(courseId, 1, 1, 1, '2026-08-13', '2027-06-30');
    await seed.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Vorname', lastName: 'Nachname' }]);
    }, { skipAutoSave: true });
    seed.fileHandle = handle;
    seed.databaseLoaded = true;
    await seed.saveToConnectedFile('seed');
    const runtime = window.__teachhelperWorkspaceController.getOwner();
    runtime.persistence.storeHandle = async () => true;
    runtime.persistence.removeStoredHandle = async () => true;
    await runtime.acceptWorkspaceSyncFileHandle(handle);
    window.navigationTest = {
      runtime, password, courseId,
      frame: (name) => [...document.querySelectorAll('iframe')].find((frame) => frame.src.includes(`/${name}/app.html`)),
      closeDialogs: () => [document, ...[...document.querySelectorAll('iframe')].map((frame) => frame.contentDocument)]
        .filter(Boolean).forEach((root) => root.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close())),
    };
  });

  const until = async (condition, label) => {
    for (let attempt = 0; attempt < 160; attempt += 1) {
      if (await evaluate(condition)) return;
      await pause(50);
    }
    assert.fail(label);
  };
  const openPlanning = async () => {
    await evaluate(() => document.getElementById('tab-planning').click());
    await until(() => Boolean(window.navigationTest.frame('planning')?.contentWindow.__teachhelperPlannerApp), 'planning did not start');
    await until(() => {
      const app = document.getElementById('app');
      return app.classList.contains('app-tab-planning')
        && !app.matches('.is-tab-switching, .chrome-collapsed, .is-expanding, .is-chrome-layout-settling');
    }, 'planning did not become visible');
    await evaluate(async () => {
      const app = window.navigationTest.frame('planning').contentWindow.__teachhelperPlannerApp;
      window.navigationTest.runtime.backupDirectoryHandle = { name: 'Backups', kind: 'directory', async queryPermission() { return 'denied'; } };
      window.navigationTest.runtime.controller.markChanged('shell');
      app.isAccessLocked = () => false;
      app.updateAccessLock?.();
      app.weekStartIso = '2026-09-14';
      app.renderAll();
      await app.switchView('week');
    });
    await pause(500);
    await evaluate(() => window.navigationTest.closeDialogs());
    await pause(200);
  };
  const clickSeatplan = async () => {
    const point = await evaluate(() => {
      const frame = window.navigationTest.frame('planning');
      const box = frame.contentDocument.querySelector('.lesson-block-seatplan-trigger').getBoundingClientRect();
      const offset = frame.getBoundingClientRect();
      return { x: offset.x + box.x + box.width / 2, y: offset.y + box.y + box.height / 2 };
    });
    await evaluate.dispatchMouseEvent({ type: 'mouseMoved', ...point });
    await evaluate.dispatchMouseEvent({ type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await evaluate.dispatchMouseEvent({ type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  };
  const gradeEntryOpen = () => Boolean(document.querySelector('#app.app-tab-seatplan.chrome-collapsed:not(.is-tab-switching)'))
    && window.navigationTest.frame('seatplan').contentDocument.documentElement.dataset.shellCollapsed === 'true';
  const leaveFullscreen = async () => {
    await pause(500);
    await evaluate(() => document.getElementById('toggle-chrome-overlay').click());
    await until(() => Boolean(document.querySelector('#app:not(.chrome-collapsed, .is-expanding, .is-chrome-layout-settling)')),
      'the seat plan did not leave fullscreen');
  };
  const passwordRequested = () => Boolean(window.navigationTest.frame('grades')?.contentDocument
    .querySelector('.grade-vault-dialog[open] input[type="password"]'));

  await openPlanning();
  await clickSeatplan();
  await until(passwordRequested, 'the locked grade area did not ask for the password');
  await evaluate(() => {
    const input = window.navigationTest.frame('grades').contentDocument
      .querySelector('.grade-vault-dialog[open] input[type="password"]');
    input.value = window.navigationTest.password;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.form.requestSubmit();
  });
  await until(gradeEntryOpen, 'unlocking did not continue to the seat plan');
  await leaveFullscreen();

  await openPlanning();
  await clickSeatplan();
  await until(gradeEntryOpen, 'the unlocked grade area did not open the seat plan');
  await leaveFullscreen();

  await evaluate(async () => {
    const { runtime, courseId, frame } = window.navigationTest;
    const grades = frame('grades').contentWindow.__teachhelperGradesApp.frame;
    await runtime.runGradeCourseMutation(courseId, () => {
      const categoryId = grades.getGradesEntryStructureCategories(courseId, 'h1')[0].id;
      for (let index = 0; index < 2; index += 1) {
        runtime.store.createGradeAssessment(courseId, { categoryId, title: '14.09.26', weight: 1, halfYear: 'h1', mode: 'grade' });
      }
    });
  });
  await openPlanning();
  await clickSeatplan();
  await until(() => document.getElementById('app').classList.contains('app-tab-seatplan'),
    'grades with the same name kept the seat plan closed');
  await until(() => document.getElementById('toast-stack')?.textContent.includes('mehrere gleich benannte Einzelleistungen'),
    'the missing grade entry was not explained');
  assert.equal(await evaluate(() => document.getElementById('app').classList.contains('chrome-collapsed')), false);
});
