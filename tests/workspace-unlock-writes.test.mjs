import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspaceModuleLoader } from './helpers/workspace-modules.mjs';

const load = createWorkspaceModuleLoader({
  './archive-pdf.js': 'export async function buildWorkspaceArchivePdfBytes() {} export function downloadWorkspaceArchivePdf() {}',
});
const [{ WorkspaceRuntime }, { WorkspaceStore }] = await Promise.all(
  ['runtime.js', 'store.js'].map(async (name) => import(await load(name))),
);
const password = 'sicheres-test-passwort';

function createRuntime(t) {
  const store = new WorkspaceStore();
  const runtime = new WorkspaceRuntime(store, { eventTarget: new EventTarget() });
  t.after(() => runtime.disposeGradeVaultSession());
  return { store, runtime };
}

async function loadLockedDatabase(t) {
  const seed = createRuntime(t);
  const yearId = seed.store.getActiveSchoolYear().id;
  const usedCourseId = seed.store.createCourse(yearId, 'Kurs A');
  const emptyCourseId = seed.store.createCourse(yearId, 'Kurs B');
  await seed.runtime.setupGradeVault(password);
  await seed.runtime.runGradeCourseMutation(usedCourseId, () => {
    seed.store.replaceGradeStudentsForCourse(usedCourseId, [{ firstName: 'Person', lastName: 'Muster' }]);
  }, { skipAutoSave: true });
  await seed.runtime.refreshNameLearningDueSummary();
  const { bytes } = await seed.runtime.buildContainer('seed');
  const { store, runtime } = createRuntime(t);
  await runtime.loadBytes(bytes);
  return { store, runtime, usedCourseId, emptyCourseId };
}

function trackRefresh(runtime) {
  const refresh = runtime.refreshNameLearningDueSummary.bind(runtime);
  const tracked = { pending: null };
  runtime.refreshNameLearningDueSummary = () => {
    tracked.pending = refresh();
    return tracked.pending;
  };
  return tracked;
}

test('das Entsperren ändert eine aktuelle Datenbank nicht und meldet die Übersicht danach neu', async (t) => {
  const { store, runtime } = await loadLockedDatabase(t);
  const summary = structuredClone(store.state.settings.nameLearningDueSummary);
  const publicChanges = t.mock.method(runtime, 'onPublicChanged');
  const publishedCounts = [];
  runtime.bindController({
    markChanged() {},
    publish: () => publishedCounts.push(runtime.getNameLearningDueCount()),
  });
  const tracked = trackRefresh(runtime);
  assert.equal(summary.complete, true);

  await runtime.unlockGradeVault(password);
  assert.equal(runtime.getNameLearningDueCount(), null);
  await tracked.pending;

  assert.equal(publicChanges.mock.callCount(), 0);
  assert.deepEqual([runtime.publicDirty, runtime.manualDirty], [false, false]);
  assert.deepEqual(store.state.settings.nameLearningDueSummary, summary);
  assert.equal(runtime.getNameLearningDueCount(), 0);
  assert.equal(publishedCounts.at(-1), 0);
});

test('eine veraltete Übersicht wird beim Entsperren genau einmal gespeichert', async (t) => {
  const { store, runtime } = await loadLockedDatabase(t);
  store.state.settings.nameLearningDueSummary = { complete: false, courses: {} };
  const publicChanges = t.mock.method(runtime, 'onPublicChanged');
  const tracked = trackRefresh(runtime);

  await runtime.unlockGradeVault(password);
  await tracked.pending;

  assert.equal(publicChanges.mock.callCount(), 1);
  assert.equal(store.state.settings.nameLearningDueSummary.complete, true);
});

test('das Sperren während der Übersicht zeigt wieder den gespeicherten Stand', async (t) => {
  const { runtime } = await loadLockedDatabase(t);
  const tracked = trackRefresh(runtime);

  await runtime.unlockGradeVault(password);
  await runtime.lockGradeVaultSession();
  assert.equal(runtime.getNameLearningDueCount(), 0);
  assert.equal(await tracked.pending, false);
});

test('ein Kurs ohne Notenstruktur gilt nach dem Öffnen nicht als geändert', async (t) => {
  const { store, runtime, emptyCourseId } = await loadLockedDatabase(t);
  const tracked = trackRefresh(runtime);
  await runtime.unlockGradeVault(password);
  await tracked.pending;

  assert.equal(await runtime.ensureGradeCourseLoaded(emptyCourseId), true);

  assert.ok(store.getGradeStructure(emptyCourseId).categories.length > 0);
  assert.deepEqual([...runtime.dirtyCourseIds], []);
  assert.equal(runtime.manualDirty, false);
  assert.equal(await runtime.lockGradeVaultSession(), true);
});

test('die erste echte Änderung speichert die Standardstruktur mit', async (t) => {
  const { store, runtime, emptyCourseId } = await loadLockedDatabase(t);
  await runtime.unlockGradeVault(password);
  await runtime.ensureGradeCourseLoaded(emptyCourseId);
  const structure = store.getGradeStructure(emptyCourseId);

  await runtime.runGradeCourseMutation(emptyCourseId, () => {
    store.replaceGradeStudentsForCourse(emptyCourseId, [{ firstName: 'Neu', lastName: 'Muster' }]);
  }, { skipAutoSave: true });
  assert.deepEqual([...runtime.dirtyCourseIds], [emptyCourseId]);
  const { bytes } = await runtime.buildContainer('test');

  const reloaded = createRuntime(t);
  await reloaded.runtime.loadBytes(bytes);
  await reloaded.runtime.unlockGradeVault(password);
  await reloaded.runtime.ensureGradeCourseLoaded(emptyCourseId);
  assert.deepEqual(reloaded.store.getGradeStructure(emptyCourseId), structure);
});
