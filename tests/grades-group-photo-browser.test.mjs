import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

test('faces from a group photo can be assigned to people who are not saved yet', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 1 });
  const result = await evaluate(async () => {
    const { app, store, courseId } = window.gradesEntryPage;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const waitFor = async (condition) => {
      for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) await wait(20);
    };
    store.setSetting('showGradeStudentPortraits', true);
    app.discardGradesEntryEditSession();
    await app.openCourseStudentsDialog(courseId);
    ['Beispiel', 'Muster', ''].forEach((name) => {
      app.refs.courseDialogStudentsAdd.click();
      const input = [...app.refs.courseDialogStudentsList.querySelectorAll('input[data-student-field="lastName"]')].at(-1);
      input.value = name;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    app.refs.courseDialogGroupPhotoOpen.click();

    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 200;
    const context = canvas.getContext('2d');
    context.fillStyle = 'red';
    context.fillRect(0, 0, 200, 200);
    context.fillStyle = 'blue';
    context.fillRect(200, 0, 200, 200);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], 'gruppe.png', { type: 'image/png' }));
    app.refs.courseGroupPhotoFile.files = transfer.files;
    app.refs.courseGroupPhotoFile.dispatchEvent(new Event('change', { bubbles: true }));
    const stage = app.refs.courseGroupPhotoStage;
    await waitFor(() => stage.querySelector('img'));

    const list = app.refs.courseGroupPhotoSelectionList;
    const pills = () => [...list.querySelectorAll('button')].map((pill) => pill.textContent);
    const offered = pills();
    const drawCircle = (left) => {
      const { left: x, top: y, width, height } = stage.querySelector('img').getBoundingClientRect();
      const send = (type, share) => stage.querySelector('img').dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, clientX: x + width * (left + share), clientY: y + height * (0.2 + share),
      }));
      send('pointerdown', 0);
      send('pointermove', 0.2);
      send('pointerup', 0.2);
    };
    const assign = (name) => [...list.querySelectorAll('button')].find((pill) => pill.textContent.includes(name)).click();
    drawCircle(0.1);
    assign('Muster');
    drawCircle(0.6);
    assign('Beispiel');
    const labels = [...stage.querySelectorAll('.course-group-photo-circle-label')].map((label) => label.textContent);
    const left = pills();
    app.refs.courseGroupPhotoDialogForm.requestSubmit();
    await waitFor(() => !app.refs.courseGroupPhotoDialog.open);
    await app.submitCourseStudentsDialog();

    const colourOf = async (portrait) => {
      if (!portrait) return '';
      const image = await createImageBitmap(await (await fetch(`data:${portrait.mime};base64,${portrait.data}`)).blob());
      const target = document.createElement('canvas');
      target.width = image.width;
      target.height = image.height;
      const pixels = target.getContext('2d');
      pixels.drawImage(image, 0, 0);
      const [red, , blue] = pixels.getImageData(image.width / 2, image.height / 2, 1, 1).data;
      return red > blue ? 'red' : 'blue';
    };
    const saved = {};
    for (const student of store.listGradeStudents(courseId)) saved[student.lastName] = await colourOf(student.portrait);
    return { offered, labels, left, saved };
  });
  assert.deepEqual(result, {
    offered: ['01, Person', 'Beispiel', 'Muster'],
    labels: ['Muster', 'Beispiel'],
    left: ['01, Person'],
    saved: { '01': '', Beispiel: 'blue', Muster: 'red' },
  });
});
