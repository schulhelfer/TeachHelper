import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

async function openNameLearning(t) {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  await evaluate(async () => {
    const { createModuleFrame, postToModule } = await import('/src/shared/module-frame-bridge.js');
    const frame = createModuleFrame({ src: '/src/modules/name-learning/app.html', loading: 'eager' });
    frame.style.cssText = 'width:1200px;height:800px;border:0';
    const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
    document.body.replaceChildren(frame);
    await loaded;
    const doc = frame.contentDocument;
    const isVisible = (id) => doc.getElementById(id).getClientRects().length > 0;
    const requests = [];
    window.addEventListener('message', ({ data }) => {
      if (data?.type === 'classroom:name-learning-data-request') requests.push(data.detail);
    });
    window.names = {
      doc,
      requests,
      openTab: async (activeTab) => {
        postToModule(frame, { type: 'classroom:name-learning-shell-layout', detail: { activeTab } });
        await new Promise((done) => setTimeout(done, 50));
      },
      card: (courseId, studentId, dueAt = 1) => ({
        courseId, courseName: `Kurs ${courseId}`, studentId, name: `Person ${studentId}`, progress: { stage: 0, dueAt },
        portrait: { mime: 'image/png', data: 'AA==' },
      }),
      sendData: async (detail) => {
        postToModule(frame, { type: 'classroom:name-learning-data-result', detail: { ok: true, ...detail } });
        await new Promise((done) => setTimeout(done, 100));
      },
      toggleCourse: (id) => doc.querySelector(`#courses li[data-course-id="${id}"] input`).click(),
      chooseMode: (value) => doc.querySelector(`input[name="learning-mode"][value="${value}"]`).click(),
      view: () => ({
        mode: doc.querySelector('input[name="learning-mode"]:checked')?.value,
        surface: ['start', 'practice', 'empty'].filter(isVisible).join(),
        text: isVisible('start') ? doc.getElementById('start-copy').textContent
          : isVisible('empty') ? doc.getElementById('empty-title').textContent : '',
      }),
    };
  });
  return evaluate;
}

test('the name-learning sidebar groups courses, learning modes and tools without truncation', { timeout: 60000 }, async (t) => {
  const evaluate = await openNameLearning(t);
  const result = await evaluate(async () => {
    const { doc, card, sendData, toggleCourse, view } = window.names;
    await sendData({
      showHiddenCourses: true,
      courses: [{ id: 1, name: 'Kurs A' }, { id: 3, name: 'Kurs C', hidden: true }, { id: 2, name: 'Kurs B' }],
      cards: [card(1, 11), card(1, 12), card(2, 21)],
    });
    const snapshot = () => ({
      active: [...doc.querySelectorAll('#courses .sidebar-course.active .course-name')].map((node) => node.textContent),
      ...view(),
    });
    const initial = snapshot();
    toggleCourse(1);
    const single = snapshot();
    toggleCourse(2);
    const none = snapshot();
    toggleCourse(1);
    toggleCourse(2);
    return {
      width: Math.round(doc.querySelector('.side').getBoundingClientRect().width),
      headings: [...doc.querySelectorAll('.side .sidebar-heading')].map((node) => node.textContent),
      rows: [...doc.querySelectorAll('#courses > li')].map((node) => [node.dataset.courseId, node.dataset.hiddenInSidebar || '']),
      truncated: [...doc.querySelectorAll('.side .sidebar-row-label, .side .segment-control__option span')]
        .filter((node) => node.scrollWidth > node.clientWidth).map((node) => node.textContent),
      initial, single, none, restored: snapshot(),
    };
  });
  const both = { active: ['Kurs A', 'Kurs B'], mode: 'due', surface: 'start', text: '3 fällige Karten' };
  assert.equal(result.width, 220);
  assert.deepEqual(result.headings, ['Kurse', 'Lernmodus', 'Werkzeuge']);
  assert.deepEqual(result.rows, [['1', '0'], ['2', '0'], ['separator', ''], ['3', '1']]);
  assert.deepEqual(result.truncated, []);
  assert.deepEqual(result.initial, both);
  assert.deepEqual(result.single, { active: ['Kurs B'], mode: 'due', surface: 'start', text: '1 fällige Karte' });
  assert.deepEqual(result.none, { active: [], mode: 'due', surface: 'empty', text: 'Kein Kurs ausgewählt' });
  assert.deepEqual(result.restored, both);
});

test('the learning mode only selects and the centred start button begins the practice', { timeout: 60000 }, async (t) => {
  const evaluate = await openNameLearning(t);
  const result = await evaluate(async () => {
    const { doc, card, sendData, chooseMode, view } = window.names;
    const click = (id) => doc.getElementById(id).click();
    await sendData({ courses: [{ id: 1, name: 'Kurs A' }], cards: [] });
    const withoutCards = view();
    await sendData({ courses: [{ id: 1, name: 'Kurs A' }], cards: [card(1, 11), card(1, 12)] });
    const ready = view();
    const main = doc.querySelector('.main').getBoundingClientRect();
    const button = doc.getElementById('start-practice').getBoundingClientRect();
    const offset = {
      x: Math.abs((button.left + button.right) / 2 - (main.left + main.right) / 2),
      y: Math.abs((button.top + button.bottom) / 2 - (main.top + main.bottom) / 2),
    };
    chooseMode('random');
    const randomSelected = view();
    click('start-practice');
    const randomRunning = view();
    const focused = doc.activeElement.id;
    chooseMode('due');
    const switchedBack = view();
    chooseMode('random');
    click('start-practice');
    for (let index = 0; index < 2; index += 1) {
      click('flip-card');
      click('known');
      await new Promise((done) => setTimeout(done, 700));
    }
    return { withoutCards, ready, offset, randomSelected, randomRunning, focused, switchedBack, randomFinished: view() };
  });
  assert.deepEqual(result.withoutCards, { mode: 'due', surface: 'empty', text: 'Keine Karten verfügbar' });
  assert.deepEqual(result.ready, { mode: 'due', surface: 'start', text: '2 fällige Karten' });
  assert.ok(result.offset.x <= 1, `horizontal offset ${result.offset.x}`);
  assert.ok(result.offset.y <= 40, `vertical offset ${result.offset.y}`);
  assert.deepEqual(result.randomSelected, { mode: 'random', surface: 'start', text: '2 Karten in zufälliger Reihenfolge' });
  assert.deepEqual(result.randomRunning, { mode: 'random', surface: 'practice', text: '' });
  assert.equal(result.focused, 'flip-card');
  assert.deepEqual(result.switchedBack, { mode: 'due', surface: 'start', text: '2 fällige Karten' });
  assert.deepEqual(result.randomFinished, { mode: 'random', surface: 'start', text: '2 Karten in zufälliger Reihenfolge' });
});

test('switching the mode right after an answer keeps the start view open', { timeout: 60000 }, async (t) => {
  const evaluate = await openNameLearning(t);
  const result = await evaluate(async () => {
    const { doc, card, sendData, chooseMode, view } = window.names;
    await sendData({ courses: [{ id: 1, name: 'Kurs A' }], cards: [card(1, 11), card(1, 12)] });
    chooseMode('random');
    doc.getElementById('start-practice').click();
    doc.getElementById('flip-card').click();
    doc.getElementById('known').click();
    chooseMode('due');
    await new Promise((done) => setTimeout(done, 900));
    return view();
  });
  assert.deepEqual(result, { mode: 'due', surface: 'start', text: '2 fällige Karten' });
});

test('the empty due state offers random practice and moves the mode selection along', { timeout: 60000 }, async (t) => {
  const evaluate = await openNameLearning(t);
  const result = await evaluate(async () => {
    const { doc, card, sendData, view } = window.names;
    await sendData({ courses: [{ id: 1, name: 'Kurs A' }], cards: [card(1, 11, Date.now() + 86400000)] });
    const empty = view();
    doc.getElementById('empty-random').click();
    return { empty, started: view() };
  });
  assert.deepEqual(result.empty, { mode: 'due', surface: 'empty', text: 'Keine Karten fällig' });
  assert.deepEqual(result.started, { mode: 'random', surface: 'practice', text: '' });
});

test('opening the tab reloads the cards without interrupting a running practice', { timeout: 60000 }, async (t) => {
  const evaluate = await openNameLearning(t);
  const result = await evaluate(async () => {
    const { doc, card, sendData, openTab, toggleCourse, requests, view } = window.names;
    const [courseA, courseB, courseC] = [1, 2, 3].map((id) => ({ id, name: `Kurs ${id}` }));
    const selected = () => [...doc.querySelectorAll('#courses .sidebar-course.active .course-name')].map((node) => node.textContent);
    const reopen = async () => {
      const before = requests.length;
      await openTab('grades');
      await openTab('name-learning');
      return requests.slice(before);
    };
    await openTab('name-learning');
    await sendData({ courses: [courseA, courseB], cards: [card(1, 11), card(2, 21)] });
    toggleCourse(2);
    const [request, ...others] = await reopen();
    await sendData({ ...request, courses: [courseA, courseB, courseC], cards: [card(1, 11), card(1, 12), card(2, 21), card(3, 31)] });
    const refreshed = { others: others.length, selected: selected(), ...view() };

    const [lateRequest] = await reopen();
    doc.getElementById('start-practice').click();
    await sendData({ ...lateRequest, courses: [courseA], cards: [card(1, 11)] });
    const duringPractice = { requests: (await reopen()).length, ...view() };

    doc.querySelector('input[name="learning-mode"][value="random"]').click();
    const [emptyRequest] = await reopen();
    await sendData({ ...emptyRequest, courses: [], cards: [] });
    return { refreshed, duringPractice, emptied: { courses: doc.querySelectorAll('#courses > li').length, ...view() } };
  });
  assert.deepEqual(result.refreshed, {
    others: 0, selected: ['Kurs 1', 'Kurs 3'], mode: 'due', surface: 'start', text: '3 fällige Karten',
  });
  assert.deepEqual(result.duringPractice, { requests: 0, mode: 'due', surface: 'practice', text: '' });
  assert.deepEqual(result.emptied, { courses: 0, mode: 'random', surface: 'empty', text: 'Keine Karten verfügbar' });
});
