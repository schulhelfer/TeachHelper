import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('an existing plaintext database opens grades only after setting a password', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  const before = await evaluate(async () => {
    const { installWorkspaceController } = await import('/src/modules/workspace/index.js');
    const { WorkspaceStore } = await import('/src/modules/workspace/store.js');
    const { WorkspaceRuntime } = await import('/src/modules/workspace/runtime.js');
    const store = new WorkspaceStore();
    const source = new WorkspaceRuntime(store, { ephemeral: true, eventTarget: new EventTarget() });
    const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
    await source.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Lernperson', lastName: 'Klartextname' }]);
    }, { skipAutoSave: true });
    const state = { bytes: (await source.buildContainer('plaintext')).bytes, courseId };
    const includesPlaintext = () => new TextDecoder().decode(state.bytes).includes('Klartextname');
    const handle = {
      name: 'Database.json',
      async queryPermission() { return 'granted'; },
      async requestPermission() { return 'granted'; },
      async getFile() { return new File([state.bytes], 'Database.json'); },
      async createWritable() {
        let next;
        return {
          async write(value) { next = value.slice(); },
          async close() { state.bytes = next; },
        };
      },
    };
    const runtime = installWorkspaceController(window).getOwner();
    runtime.persistence.storeHandle = async () => true;
    runtime.persistence.loadStoredHandle = async () => null;
    runtime.persistence.removeStoredHandle = async () => true;
    await runtime.acceptWorkspaceSyncFileHandle(handle);
    await runtime.acceptWorkspaceBackupDirectoryHandle({ name: 'Backups', queryPermission: handle.queryPermission });
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; border: 0';
    await new Promise((resolve) => {
      frame.addEventListener('load', resolve, { once: true });
      frame.src = '/src/modules/grades/app.html';
      document.body.append(frame);
    });
    const view = frame.contentWindow;
    view.dispatchEvent(new view.CustomEvent('classroom:grades-view-request', { detail: { view: 'grades', gradesSubview: 'overview' } }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    const app = view.__teachhelperGradesApp.frame;
    window.vaultTest = { state, includesPlaintext, runtime, app, document: frame.contentDocument };
    const result = {
      plaintext: includesPlaintext(),
      title: app.refs.gradesEmptyState.querySelector('h3').textContent,
      unlockLabel: app.refs.gradesEmptyUnlock.getAttribute('aria-label'),
      unlockVisible: app.refs.gradesEmptyUnlock.getBoundingClientRect().width > 0,
      switchPresent: Boolean(frame.contentDocument.querySelector('#settings-tab-encryption #grade-vault-encryption-enabled')),
      nameVisible: frame.contentDocument.body.textContent.includes('Klartextname'),
    };
    app.refs.gradesEmptyUnlock.click();
    return {
      ...result,
      dialogMode: app.refs.gradeVaultDialog.open && app.refs.gradeVaultDialog.dataset.gradeVaultMode,
      hint: app.refs.gradeVaultDialogHint.textContent,
    };
  });
  assert.equal(before.plaintext, true);
  assert.equal(before.title, 'Passwort erforderlich');
  assert.equal(before.unlockLabel, 'Passwort einrichten');
  assert.equal(before.unlockVisible, true);
  assert.equal(before.switchPresent, false);
  assert.equal(before.nameVisible, false);
  assert.equal(before.dialogMode, 'setup');
  assert.match(before.hint, /keine Wiederherstellungsfunktion/);
  assert.match(before.hint, /Kopien und Backups dieser Datenbank bleiben unverschlüsselt/);

  const after = await evaluate(async () => {
    const { runtime, app, includesPlaintext, document: gradesDocument } = window.vaultTest;
    app.refs.gradeVaultDialogSetupPassword.value = 'sicheres-test-passwort';
    app.refs.gradeVaultDialogSetupConfirmPassword.value = 'sicheres-test-passwort';
    app.refs.gradeVaultDialogForms.setup.requestSubmit();
    const deadline = Date.now() + 10000;
    while ((includesPlaintext() || app.refs.gradeVaultDialog.open
      || !gradesDocument.body.textContent.includes('Klartextname')) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return {
      plaintext: includesPlaintext(),
      unlocked: runtime.isGradeVaultUnlocked(),
      nameVisible: gradesDocument.body.textContent.includes('Klartextname'),
      dialogOpen: app.refs.gradeVaultDialog.open,
    };
  });
  assert.deepEqual(after, { plaintext: false, unlocked: true, nameVisible: true, dialogOpen: false });
});

test('the grades tutorial shows its sample course without asking for a password', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width: 1200px; height: 800px';
    await new Promise((resolve) => {
      frame.addEventListener('load', resolve, { once: true });
      frame.src = '/src/modules/grades/app.html?tutorial-demo=grades';
      document.body.append(frame);
    });
    const app = frame.contentWindow.__teachhelperGradesApp.frame;
    return {
      demo: app.tutorialDemoMode,
      accessible: app.canAccessGradeVault(),
      dialogOpen: app.refs.gradeVaultDialog.open,
      students: app.store.listGradeStudents(app.selectedCourseId).length,
    };
  });
  assert.deepEqual(result, { demo: 'grades', accessible: true, dialogOpen: false, students: 4 });
});
