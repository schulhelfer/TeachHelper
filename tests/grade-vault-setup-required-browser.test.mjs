import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a missing backup folder is explained instead of blocking the app', { timeout: 90000 }, async (t) => {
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
  await until(() => Boolean(window.__teachhelperWorkspaceController), 'the app did not start');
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
    const year = store.listSchoolYears()[0] || store.createSchoolYear(2026);
    store.setActiveSchoolYear(year.id);
    store.setSetting('showGradeStudentPortraits', true);
    store.setSetting('showNameLearningModule', true);
    const courseId = store.createCourse(year.id, 'Kurs A');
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
    window.setupTest = { runtime };
  });

  const closeDialogs = () => evaluate(() => {
    document.querySelectorAll('#message-stack button').forEach((button) => button.click());
    document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
    document.getElementById('toast-stack')?.replaceChildren();
  }).then(() => until(() => !document.querySelector('#message-stack.active, dialog[open]'), 'the message did not close'));
  const click = async (id) => {
    const point = await evaluate(new Function(`
      const target = document.getElementById(${JSON.stringify(id)}) || document.querySelector(${JSON.stringify(id)});
      const box = target.getBoundingClientRect();
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      return { ...point, reachable: target.contains(document.elementFromPoint(point.x, point.y)) };
    `));
    assert.equal(point.reachable, true, `${id} is covered`);
    const { x, y } = point;
    await evaluate.dispatchMouseEvent({ type: 'mouseMoved', x, y });
    await evaluate.dispatchMouseEvent({ type: 'mousePressed', button: 'left', clickCount: 1, x, y });
    await evaluate.dispatchMouseEvent({ type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
  };
  const explained = () => [...document.querySelectorAll('#message-stack, #toast-stack')]
    .some((host) => host.textContent.includes('braucht zuerst einen Backup-Ordner'));
  const settled = () => !document.querySelector('#app').matches('.is-tab-switching, .is-expanding, .is-chrome-layout-settling');
  const assertUsable = async (label) => {
    await until(explained, `${label} did not explain the missing backup folder`);
    await until(settled, `${label} did not settle`);
    await pause(400);
    assert.equal(await evaluate(() => document.getElementById('app').classList.contains('grade-vault-overlay')), false, label);
    await closeDialogs();
  };

  await until(() => [...document.querySelectorAll('iframe')].some((frame) => (
    frame.src.includes('/grades/app.html')
    && frame.contentWindow.__teachhelperGradesApp?.frame?.lockReason === 'backupDirRequired'
  )), 'the grades module did not notice the missing backup folder');
  await pause(1000);
  await closeDialogs();

  await click('tab-grades-unlock');
  await assertUsable('the unlock button');

  await click('tab-groups');
  await until(() => document.querySelector('#app.app-tab-groups:not(.is-tab-switching)')
    && document.querySelector('.grade-roster-pill')?.getBoundingClientRect().width > 0, 'the course import did not appear');
  await click('.grade-roster-pill');
  await assertUsable('the course import');

  await click('tab-name-learning');
  await until(explained, 'name learning did not explain the missing backup folder');
  assert.equal(await evaluate(() => document.querySelectorAll('#toast-stack .toast-message').length), 1, 'name learning repeated the message');
  await assertUsable('name learning');

  await click('tab-planning');
  await until(() => Boolean(document.querySelector('#app.app-tab-planning:not(.is-tab-switching)')), 'planning did not open');
  await click('tab-grades');
  await assertUsable('the grades tab');

  await evaluate(() => window.setupTest.runtime.acceptWorkspaceBackupDirectoryHandle({
    name: 'Backups',
    kind: 'directory',
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
  }));
  await click('tab-grades-unlock');
  await until(() => [...document.querySelectorAll('iframe')].some((frame) => (
    frame.contentDocument?.querySelector('.grade-vault-dialog[open] input[type="password"]')
  )), 'the password dialog did not open after connecting the backup folder');
  assert.equal(await evaluate(() => document.getElementById('app').classList.contains('grade-vault-overlay')), true);

  const passwordDialogOpen = () => [...document.querySelectorAll('iframe')].some((frame) => (
    frame.contentDocument?.querySelector('.grade-vault-dialog[open] input[type="password"]')
  ));
  await evaluate(() => {
    [...document.querySelectorAll('iframe')].forEach((frame) => (
      frame.contentDocument?.querySelector('#grade-vault-dialog-cancel')?.click()
    ));
  });
  await until(() => !document.querySelector('#app').matches('.grade-vault-overlay, .is-tab-switching'), 'the password dialog did not close');
  await click('tab-planning');
  await until(() => Boolean(document.querySelector('#app.app-tab-planning:not(.is-tab-switching)')), 'planning did not open again');
  await click('tab-name-learning');
  await until(passwordDialogOpen, 'name learning did not ask for the password');
  await until(() => Boolean(document.querySelector('#app.app-tab-name-learning.grade-vault-overlay')), 'name learning did not open behind the password dialog');
});
