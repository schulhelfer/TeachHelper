import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

const password = 'sicheres-test-passwort';

test('Abgebrochenes Entsperren gibt den Sitzplan wieder frei', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 1000 } });
  await evaluate(() => {
    const setTimer = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...rest) => {
      if (delay < 60000) return setTimer(callback, delay, ...rest);
      window.fireAutoLock = callback;
      return setTimer(() => {}, 0);
    };
  });
  await evaluate(openSeatplanGradesPage);
  const result = await evaluate(async (vaultPassword) => {
    const page = window.seatplanPage;
    const { planning, grades, seatplan } = page;
    const courseId = await page.createCourse('Testkurs A', ['Lernperson A', 'Lernperson B'], ['1-1', '1-2', '1-3']);
    planning.createSlot(courseId, 1, 1, 1);
    const lesson = planning.listLessons().find((item) => item.courseId === courseId && !item.canceled);
    await grades.executeWorkspaceCommand('owner-action', { action: 'vault-setup', detail: { password: vaultPassword } });
    grades.presentGradeVaultAutoLockNotice = async () => false;
    grades.updateAccessLock = () => { grades.locked = false; grades.lockReason = ''; };
    page.setTab('seatplan');
    await page.openCourse(courseId, lesson);
    await page.waitFor('Grade entry did not open', () => seatplan.querySelector('#course-grade-overlay')?.hidden === false);

    const lock = async () => {
      window.fireAutoLock();
      await page.waitFor('Vault stayed open', () => !grades.canAccessGradeVault());
    };
    const cancelUnlock = async () => {
      await page.waitFor('Unlock dialog did not open', () => grades.refs.gradeVaultDialog.open);
      grades.closeGradeVaultDialog();
      await page.wait(60);
    };
    const gradeInputs = () => [...seatplan.querySelectorAll('input[data-course-grade-input="1"]')];
    const enterGrade = (value) => {
      const input = gradeInputs()[0];
      input.focus();
      input.value = value;
      input.dispatchEvent(new page.view.Event('input', { bubbles: true }));
      input.dispatchEvent(new page.view.Event('change', { bubbles: true }));
    };
    enterGrade('12');
    const saveGrades = seatplan.querySelector('#course-grade-overlay-save');
    const before = { inputs: gradeInputs().length, disabled: saveGrades.disabled };
    await lock();
    saveGrades.click();
    await cancelUnlock();
    const afterGradeSave = { disabled: saveGrades.disabled, value: gradeInputs()[0]?.value };

    seatplan.querySelector('#export-plan').click();
    seatplan.querySelector('#course-save-dialog-grades').click();
    const confirm = seatplan.querySelector('#course-seatplan-confirm-dialog');
    await page.wait(30);
    if (confirm.open) seatplan.querySelector('#course-seatplan-confirm-accept').click();
    await cancelUnlock();
    const afterPlanSave = { disabled: seatplan.querySelector('#export-plan').disabled };
    return { before, afterGradeSave, afterPlanSave };
  }, password);
  assert.deepEqual(result, {
    before: { inputs: 2, disabled: false },
    afterGradeSave: { disabled: false, value: '12' },
    afterPlanSave: { disabled: false },
  });
});
