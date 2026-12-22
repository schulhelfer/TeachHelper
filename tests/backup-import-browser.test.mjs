import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

for (const module of ['planning', 'grades']) {
  test(`${module} asks before a backup replaces the connected database`, { timeout: 60000 }, async (t) => {
    const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 800 } });
    const start = await evaluate(async (module) => {
      const { installWorkspaceController } = await import('/src/modules/workspace/index.js');
      const runtime = installWorkspaceController(window).getOwner();
      const createHandle = (name, bytes = new Uint8Array()) => {
        const handle = {
          name,
          kind: 'file',
          async queryPermission() { return 'granted'; },
          async requestPermission() { return 'granted'; },
          async isSameEntry(other) { return other === handle; },
          async getFile() { return new File([bytes], name); },
          async createWritable() {
            let next;
            return {
              async write(value) { next = value.slice(); },
              async close() { bytes = next; },
              async abort() {},
            };
          },
          size: () => bytes.length,
        };
        return handle;
      };
      const copies = new Map();
      const directory = {
        name: 'Backups',
        async queryPermission() { return 'granted'; },
        async getFileHandle(name, { create = false } = {}) {
          if (!copies.has(name) && !create) throw new DOMException('Fehlt', 'NotFoundError');
          if (!copies.has(name)) copies.set(name, createHandle(name));
          return copies.get(name);
        },
      };
      runtime.persistence.storeHandle = async () => true;
      runtime.persistence.removeStoredHandle = async () => true;
      const { store } = runtime;
      const database = createHandle('Datenbank.json');
      await runtime.setupGradeVault('sicheres-test-passwort');
      const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Kurs A');
      runtime.fileHandle = database;
      runtime.databaseLoaded = true;
      await runtime.enqueueConnectedFileSave('seed');
      await runtime.acceptWorkspaceBackupDirectoryHandle(directory);
      const backup = await database.getFile();
      const course = store.state.courses.find((item) => item.id === courseId);
      store.updateCourse(course.schoolYearId, courseId, 'Kurs B', course.color, false, false, course.subject);
      await runtime.lastQueuedSyncSave;

      const frame = document.createElement('iframe');
      frame.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; border: 0';
      await new Promise((resolve) => {
        frame.addEventListener('load', resolve, { once: true });
        frame.src = `/src/modules/${module}/app.html`;
        document.body.append(frame);
      });
      const view = frame.contentWindow;
      const app = module === 'planning' ? view.__teachhelperPlannerApp : view.__teachhelperGradesApp.frame;
      const notices = [];
      app.notifyParentToast = (message) => notices.push(message);
      await app.switchView('settings');
      app.switchSettingsTab('database');
      const wait = async (condition) => {
        for (let attempt = 0; attempt < 200 && !condition(); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 20));
        return Boolean(condition());
      };
      const select = async (file) => {
        const transfer = new view.DataTransfer();
        transfer.items.add(file);
        app.refs.dbBackupImportFile.files = transfer.files;
        app.refs.dbBackupImportFile.dispatchEvent(new view.Event('change'));
        await wait(() => app.refs.messageDialog.open);
        return app.refs.messageDialog.textContent;
      };
      const answer = async (label) => {
        [...app.refs.messageDialog.querySelectorAll('button')]
          .find((button) => button.offsetParent && [button.textContent.trim(), button.getAttribute('aria-label')].includes(label)).click();
        await wait(() => !app.refs.messageDialog.open);
      };
      const name = () => store.state.courses[0].name;
      const safetyCopies = () => [...copies.values()].filter((copy) => copy.name.includes('vor-Import')).map((copy) => copy.size() > 0);
      window.importTest = { runtime, app, backup, safetyCopies, notices, wait, select, answer, name };
      return { question: await select(backup), visible: app.refs.dbBackupImportBtn.offsetParent !== null };
    }, module);
    assert.equal(start.visible, true);
    assert.match(start.question, /Datenbank\.json.*ersetzt alle aktuellen Daten.*vorher im Backup-Ordner gesichert/s);
    if (process.env.IMPORT_SCREENSHOT) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await writeFile(`${process.env.IMPORT_SCREENSHOT}-${module}.png`, Buffer.from(await evaluate.captureScreenshot(), 'base64'));
    }

    const result = await evaluate(async () => {
      const { runtime, app, backup, safetyCopies, notices, wait, select, answer, name } = window.importTest;
      await answer('Abbrechen');
      await runtime.operationTail;
      const cancelled = { name: name(), copies: safetyCopies() };

      await select(backup);
      await answer('Ersetzen');
      await wait(() => notices.length || app.refs.messageDialog.open);
      const sidebar = app.refs.sidebarCourseList.textContent;
      const imported = {
        name: name(), copies: safetyCopies(), notices: [...notices],
        shown: sidebar.includes('Kurs A') && !sidebar.includes('Kurs B'), unlocked: runtime.isGradeVaultUnlocked(),
      };

      await select(new File(['kein Backup'], 'Anderes.json'));
      await answer('Ersetzen');
      await wait(() => app.refs.messageDialog.open);
      return { cancelled, imported, error: app.refs.messageDialog.textContent, after: name(), notices: notices.length };
    });
    assert.deepEqual(result.cancelled, { name: 'Kurs B', copies: [] });
    assert.deepEqual(result.imported, {
      name: 'Kurs A', copies: [true], notices: ['Backup importiert.'], shown: true, unlocked: true,
    });
    assert.match(result.error, /Das Backup wurde nicht importiert.*beschädigt/s);
    assert.equal(result.after, 'Kurs A');
    assert.equal(result.notices, 1);
  });
}
