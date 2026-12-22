import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('the name-learning tutorial lists its demo course and restores courses received meanwhile', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  const result = await evaluate(async () => {
    const { createModuleFrame, postToModule } = await import('/src/shared/module-frame-bridge.js');
    const frame = createModuleFrame({ src: '/src/modules/name-learning/app.html', loading: 'eager' });
    const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
    document.body.replaceChildren(frame);
    await loaded;
    const courseNames = () => [...frame.contentDocument.querySelectorAll('#courses .course-name')].map((node) => node.textContent);
    const checkedCourses = () => frame.contentDocument.querySelectorAll('#courses input:checked').length;
    const send = async (type, detail) => {
      postToModule(frame, { type, detail });
      await new Promise((done) => setTimeout(done, 60));
    };
    const command = (name) => send('classroom:name-learning-tutorial-command', { command: name });
    await command('activateDemo');
    const duringDemo = { names: courseNames(), checked: checkedCourses() };
    await send('classroom:name-learning-data-result', {
      ok: true,
      courses: [{ id: 1, name: 'Kurs A' }, { id: 2, name: 'Kurs B', hidden: true }],
      cards: [
        { courseId: 1, courseName: 'Kurs A', studentId: 11, name: 'Person Eins', progress: {} },
        { courseId: 2, courseName: 'Kurs B', studentId: 12, name: 'Person Zwei', progress: {} },
      ],
    });
    const afterData = courseNames();
    await command('cleanupDemo');
    return { duringDemo, afterData, afterCleanup: { names: courseNames(), checked: checkedCourses() } };
  });
  assert.deepEqual(result.duringDemo, { names: ['Tutorial-Beispielkurs'], checked: 1 });
  assert.deepEqual(result.afterData, ['Tutorial-Beispielkurs']);
  assert.deepEqual(result.afterCleanup, { names: ['Kurs A'], checked: 1 });
});
