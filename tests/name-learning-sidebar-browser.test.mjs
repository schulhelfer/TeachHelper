import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('the name-learning sidebar groups courses, learning modes and tools without truncation', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  const result = await evaluate(async () => {
    const { createModuleFrame, postToModule } = await import('/src/shared/module-frame-bridge.js');
    const frame = createModuleFrame({ src: '/src/modules/name-learning/app.html', loading: 'eager' });
    frame.style.cssText = 'width:1200px;height:800px;border:0';
    const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
    document.body.replaceChildren(frame);
    await loaded;
    const doc = frame.contentDocument;
    const card = (courseId, studentId) => ({
      courseId, courseName: `Kurs ${courseId}`, studentId, name: `Person ${studentId}`, progress: { stage: 0, dueAt: 1 },
      portrait: { mime: 'image/png', data: 'AA==' },
    });
    postToModule(frame, { type: 'classroom:name-learning-data-result', detail: {
      ok: true,
      showHiddenCourses: true,
      courses: [{ id: 1, name: 'Kurs A' }, { id: 3, name: 'Kurs C', hidden: true }, { id: 2, name: 'Kurs B' }],
      cards: [card(1, 11), card(1, 12), card(2, 21)],
    } });
    await new Promise((done) => setTimeout(done, 100));
    const snapshot = () => ({
      active: [...doc.querySelectorAll('#courses .sidebar-course.active .course-name')].map((node) => node.textContent),
      count: doc.getElementById('start-due-count').textContent,
      countVisible: doc.getElementById('start-due-count').getClientRects().length > 0,
      label: doc.getElementById('start-due').getAttribute('aria-label'),
      dueDisabled: doc.getElementById('start-due').disabled,
    });
    const toggle = (id) => doc.querySelector(`#courses li[data-course-id="${id}"] input`).click();
    const initial = snapshot();
    toggle(2);
    const single = snapshot();
    toggle(1);
    const none = snapshot();
    toggle(1);
    toggle(2);
    return {
      width: Math.round(doc.querySelector('.side').getBoundingClientRect().width),
      headings: [...doc.querySelectorAll('.side .sidebar-heading')].map((node) => node.textContent),
      rows: [...doc.querySelectorAll('#courses > li')].map((node) => [node.dataset.courseId, node.dataset.hiddenInSidebar || '']),
      truncated: [...doc.querySelectorAll('.side .sidebar-row-label')]
        .filter((node) => node.scrollWidth > node.clientWidth).map((node) => node.textContent),
      initial, single, none, restored: snapshot(),
    };
  });
  const both = {
    active: ['Kurs A', 'Kurs B'], count: '3', countVisible: true, label: 'Fällige Karten (3) abfragen', dueDisabled: false,
  };
  assert.equal(result.width, 220);
  assert.deepEqual(result.headings, ['Kurse', 'Lernmodus', 'Werkzeuge']);
  assert.deepEqual(result.rows, [['1', '0'], ['2', '0'], ['separator', ''], ['3', '1']]);
  assert.deepEqual(result.truncated, []);
  assert.deepEqual(result.initial, both);
  assert.deepEqual(result.single, {
    active: ['Kurs A'], count: '2', countVisible: true, label: 'Fällige Karten (2) abfragen', dueDisabled: false,
  });
  assert.deepEqual(result.none, {
    active: [], count: '0', countVisible: false, label: 'Fällige Karten (0) abfragen', dueDisabled: true,
  });
  assert.deepEqual(result.restored, both);
});
