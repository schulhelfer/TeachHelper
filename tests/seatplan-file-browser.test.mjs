import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

test('Sitzplan-Dateien setzen im Kurs die richtigen Personen und enthalten keine Porträts', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 1000 } });
  await evaluate(openSeatplanGradesPage);
  const result = await evaluate(async () => {
    const page = window.seatplanPage;
    const { data, operations, seatplan, view } = page;
    const byId = (id) => seatplan.getElementById(id);
    const courseId = await page.createCourse('Testkurs A', ['Lernperson A', 'Lernperson B', 'Lernperson C'], ['1-1', '1-2', '1-3']);
    const [studentA, studentB] = await operations.runGradeCourseMutation(courseId, () => (
      data.replaceGradeStudentsForCourse(courseId, data.listGradeStudents(courseId).map((student) => ({
        ...student, portrait: { mime: 'image/webp', data: 'QUJD' },
      })))
    ));
    page.setTab('seatplan');
    await page.openCourse(courseId);
    await page.waitFor('Course plan was not loaded', () => page.seatName('1-1') === 'Lernperson A');

    const plan = {
      version: 1,
      grid: { rows: 10, cols: 10 },
      activeSeats: ['2-1', '2-2', '2-3'],
      seats: { '2-1': String(studentA.id), '2-2': String(studentB.id), '2-3': 'fremd' },
      students: [
        { id: String(studentA.id), first: 'Lernperson B', last: '', buddies: [String(studentB.id)], foes: [], genderPref: 'w' },
        { id: String(studentB.id), first: 'Lernperson A', last: '', buddies: [], foes: [] },
        { id: 'fremd', first: 'Andere Person', last: '', buddies: [], foes: [] },
      ],
      conditions: { teacherDistances: [{ studentId: String(studentA.id), maxDistance: 3 }] },
    };
    const input = byId('import-plan-file');
    const files = new view.DataTransfer();
    files.items.add(new view.File([JSON.stringify(plan)], 'sitzplan.json', { type: 'application/json' }));
    input.files = files.files;
    input.dispatchEvent(new view.Event('change', { bubbles: true }));
    await page.waitFor('Plan file was not loaded', () => page.seat('2-1')?.classList.contains('active'));
    const imported = {
      seats: ['2-1', '2-2', '2-3'].map(page.seatName),
      unseated: byId('unseated').textContent.trim(),
      message: byId('message-stack')?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
    byId('message-stack')?.querySelectorAll('button').forEach((button) => button.click());

    byId('export-plan').click();
    byId('course-save-dialog-grades').click();
    await page.wait(250);
    const { gradeSeatPlans } = await operations.getGradeCourseStateSnapshot(courseId);
    const saved = gradeSeatPlans.at(-1).plan;

    let exportedText = '';
    view.showSaveFilePicker = async () => ({
      createWritable: async () => ({ write: async (blob) => { exportedText = await blob.text(); }, close: async () => {} }),
    });
    byId('export-plan').click();
    byId('course-save-dialog-file').click();
    await page.waitFor('File name was not requested', () => byId('export-file-name-dialog').open);
    byId('export-file-name-dialog-confirm').click();
    await page.waitFor('Plan was not exported', () => exportedText);
    const exported = JSON.parse(exportedText);
    return {
      imported,
      wishes: saved.preferences[studentB.id],
      expectedBuddy: String(studentA.id),
      otherBuddies: saved.preferences[studentA.id].buddies,
      distances: saved.conditions.teacherDistances,
      expectedDistanceStudent: String(studentB.id),
      exportedNames: exported.students.map((student) => student.first),
      exportsPortrait: exportedText.includes('portrait') || exportedText.includes('QUJD'),
    };
  });

  assert.deepEqual(result.imported.seats, ['Lernperson B', 'Lernperson A', '']);
  assert.match(result.imported.unseated, /Lernperson C/);
  assert.match(result.imported.message, /2 von 3 Plätzen zugeordnet/);
  assert.deepEqual(result.wishes.buddies, [result.expectedBuddy]);
  assert.equal(result.wishes.genderPref, 'w');
  assert.deepEqual(result.otherBuddies, []);
  assert.deepEqual(result.distances, [{ studentId: result.expectedDistanceStudent, maxDistance: 3 }]);
  assert.deepEqual(result.exportedNames, ['Lernperson A', 'Lernperson B', 'Lernperson C']);
  assert.equal(result.exportsPortrait, false);
});
