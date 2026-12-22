import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspaceModuleLoader } from './helpers/workspace-modules.mjs';

const load = createWorkspaceModuleLoader({
  './archive-pdf.js': 'export async function buildWorkspaceArchivePdfBytes() {} export function downloadWorkspaceArchivePdf() {}',
});
const [{ WorkspaceRuntime }, { WorkspaceStore }, thdb] = await Promise.all(
  ['./runtime.js', './store.js', '../../shared/school-data/thdb.js'].map(async (name) => import(await load(name))),
);
const password = 'sicheres-test-passwort';
const courseNames = ['Testkurs A', 'Testkurs B'];

function createRuntime(t, options = {}) {
  const store = new WorkspaceStore();
  const runtime = new WorkspaceRuntime(store, { eventTarget: new EventTarget(), ...options });
  t.after(() => runtime.disposeGradeVaultSession());
  return { store, runtime };
}

function readSegments(bytes) {
  return thdb.parseThdb1ContainerBytes(bytes, { includeGradeCourseSegments: true }).gradeCourseSegments
    .map(({ courseId, text }) => ({ courseId, text }));
}

async function buildPlaintextDatabase(t) {
  const { store, runtime } = createRuntime(t, { ephemeral: true });
  const yearId = store.getActiveSchoolYear().id;
  const courseIds = courseNames.map((name) => store.createCourse(yearId, name));
  for (const courseId of courseIds) {
    await runtime.runGradeCourseMutation(courseId, () => {
      store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Lernperson', lastName: `Klartext${courseId}` }]);
    }, { skipAutoSave: true });
  }
  store.state.settings.gradeVaultEncryptionEnabled = false;
  const { bytes } = await runtime.buildContainer('plaintext');
  assert.ok(readSegments(bytes).every(({ text }) => text.includes('Klartext')));
  return { bytes, courseIds };
}

test('a plaintext database keeps grades closed while planning saves its segments unchanged', async (t) => {
  const { bytes, courseIds } = await buildPlaintextDatabase(t);
  const { store, runtime } = createRuntime(t);
  await runtime.loadBytes(bytes);

  assert.equal(runtime.getGradeVaultStatusMode(), 'setup');
  assert.equal(runtime.canAccessGradeVault(), false);
  assert.equal(runtime.hasUnencryptedGradeCourses(), true);
  assert.equal(await runtime.ensureGradeCourseLoaded(courseIds[0]), false);
  assert.equal(await runtime.getGradeCourseStateSnapshot(courseIds[0]), null);
  await assert.rejects(runtime.runGradeCourseMutation(courseIds[0], () => {}), { code: 'VAULT_LOCKED' });
  assert.equal('gradeVaultEncryptionEnabled' in store.exportPublicStateSnapshot().settings, false);

  store.createCourse(store.getActiveSchoolYear().id, 'Testkurs C');
  const saved = await runtime.buildContainer('planning-save');
  assert.deepEqual(readSegments(saved.bytes), readSegments(bytes));
});

test('setting the first password encrypts every existing course without losing data', async (t) => {
  const { bytes, courseIds } = await buildPlaintextDatabase(t);
  const { runtime } = createRuntime(t);
  await runtime.loadBytes(bytes);
  assert.equal(await runtime.setupGradeVault(password), true);
  const saved = await runtime.buildContainer('setup');
  assert.equal(Buffer.from(saved.bytes).includes('Klartext'), false);
  runtime.persistence.commitPersistedVaultContainer(saved.bytes);
  assert.equal(runtime.hasUnencryptedGradeCourses(), false);

  const reopened = createRuntime(t);
  await reopened.runtime.loadBytes(saved.bytes);
  assert.equal(reopened.runtime.getGradeVaultStatusMode(), 'unlock');
  await reopened.runtime.unlockGradeVault(password);
  for (const courseId of courseIds) {
    await reopened.runtime.ensureGradeCourseLoaded(courseId);
    assert.equal(reopened.store.listGradeStudents(courseId)[0].lastName, `Klartext${courseId}`);
  }
});

test('discarding an unsaved first password closes grades again and keeps the original segments', async (t) => {
  const { bytes } = await buildPlaintextDatabase(t);
  const { runtime } = createRuntime(t);
  await runtime.loadBytes(bytes);
  await runtime.setupGradeVault(password);
  assert.equal(await runtime.discardGradeVaultChanges(), true);
  assert.equal(runtime.getGradeVaultStatusMode(), 'setup');
  assert.equal(runtime.canAccessGradeVault(), false);
  assert.equal(runtime.courseCache.size, 0);
  assert.deepEqual(readSegments((await runtime.buildContainer('after-discard')).bytes), readSegments(bytes));
});

test('a failed first setup leaves no readable courses and planning can still save', async (t) => {
  const { bytes } = await buildPlaintextDatabase(t);
  const { runtime } = createRuntime(t);
  await runtime.loadBytes(bytes);
  runtime.gradeVault.applyGradeVaultPassword = async () => { throw new Error('Testfehler'); };
  await assert.rejects(runtime.setupGradeVault(password), /Testfehler/);
  assert.equal(runtime.courseCache.size, 0);
  assert.equal(runtime.dirtyCourseIds.size, 0);
  assert.deepEqual(readSegments((await runtime.buildContainer('after-failure')).bytes), readSegments(bytes));
});

test('changed grades cannot be saved, exported, or backed up without a password', async (t) => {
  const { store, runtime } = createRuntime(t);
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  runtime.courseCache.set(courseId, store.normalizeGradeVaultState(null));
  runtime.dirtyCourseIds.add(courseId);
  const written = [];
  runtime.persistence.downloadBytes = () => written.push('save');
  runtime.backup.downloadBytes = () => written.push('export');
  runtime.backup.ensureHandleReadWritePermission = async () => true;
  runtime.backupDirectoryHandle = { getFileHandle: async () => written.push('backup') };
  await assert.rejects(runtime.saveManualDatabase(), { code: 'VAULT_LOCKED' });
  await assert.rejects(runtime.exportBackup(), { code: 'VAULT_LOCKED' });
  await assert.rejects(runtime.createLatestWebBackup(), { code: 'VAULT_LOCKED' });
  await assert.rejects(runtime.gradeVault.encodeCourse(courseId, {}), { code: 'VAULT_LOCKED' });
  assert.deepEqual(written, []);
});

test('ephemeral workspaces use grades without a password', async (t) => {
  const { runtime } = createRuntime(t, { ephemeral: true });
  assert.equal(runtime.getGradeVaultStatusMode(), 'off');
  assert.equal(runtime.canAccessGradeVault(), true);
});
