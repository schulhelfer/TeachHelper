import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('pointing at a course in the sidebar highlights its lessons in the week plan', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  await evaluate(async () => {
    const source = await fetch('/src/modules/planning/app.html').then(response => response.text());
    const fixture = new DOMParser().parseFromString(source, 'text/html');
    fixture.querySelectorAll('script').forEach(script => script.remove());
    for (const link of fixture.querySelectorAll('link[rel="stylesheet"]')) {
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = new URL(link.getAttribute('href'), new URL('/src/modules/planning/app.html', location.origin)).href;
      const loaded = new Promise((resolve, reject) => {
        stylesheet.onload = resolve;
        stylesheet.onerror = reject;
      });
      document.head.append(stylesheet);
      await loaded;
    }
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    const year = app.store.listSchoolYears().find(item => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    app.weekStartIso = '2026-09-14';
    const ids = ['Kurs A', 'Kurs B', 'Kurs C'].map((name) => {
      const course = app.store.createCourse(year.id, name, '#2979FF', false, false, '', null);
      return Number(course?.id ?? course);
    });
    const addSlot = (courseId, day, hour) => app.store.createSlot(courseId, day, hour, 1, '2026-08-13', '2027-06-30');
    addSlot(ids[0], 1, 1);
    addSlot(ids[0], 3, 2);
    addSlot(ids[1], 2, 1);
    app.renderAll();
    await app.switchView('week');
    window.courseRow = (name) => [...document.querySelectorAll('#sidebar-course-list button')]
      .find((button) => button.textContent.includes(name));
    window.highlightState = () => ({
      highlighted: [...document.querySelectorAll('#week-table .lesson-block.course-highlight .title')].map((title) => title.textContent),
      faded: [...document.querySelectorAll('#week-table .lesson-block')]
        .filter((card) => card.getAnimations().forEach((animation) => animation.finish()) || Number(getComputedStyle(card).opacity) < 1)
        .map((card) => card.querySelector('.title').textContent),
    });
  });
  const pointAt = async (name) => {
    const position = await evaluate((label) => {
      const box = window.courseRow(label).getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }, name);
    await evaluate.dispatchMouseEvent({ type: 'mouseMoved', ...position });
    return evaluate(() => window.highlightState());
  };
  const unchanged = { highlighted: [], faded: [] };
  const courseA = { highlighted: ['Kurs A', 'Kurs A'], faded: ['Kurs B'] };

  assert.deepEqual(await evaluate(() => window.highlightState()), unchanged);
  assert.deepEqual(await evaluate(() => { window.courseRow('Kurs A').focus(); return window.highlightState(); }), courseA);
  assert.deepEqual(await evaluate(() => { document.activeElement.blur(); return window.highlightState(); }), unchanged);

  assert.deepEqual(await pointAt('Kurs A'), courseA);
  assert.deepEqual(await evaluate(() => {
    window.__teachhelperPlannerApp.renderWeekTable();
    return window.highlightState();
  }), courseA);
  assert.deepEqual(await pointAt('Kurs B'), { highlighted: ['Kurs B'], faded: ['Kurs A', 'Kurs A'] });
  assert.deepEqual(await pointAt('Kurs C'), unchanged);
  await pointAt('Kurs A');
  assert.deepEqual(await pointAt('Kurs hinzufügen'), unchanged);
  await pointAt('Kurs A');
  await evaluate.dispatchMouseEvent({ type: 'mouseMoved', x: 900, y: 700 });
  assert.deepEqual(await evaluate(() => window.highlightState()), unchanged);

  assert.equal(await evaluate(async () => {
    document.querySelector('#week-table .lesson-block .topic-zone').click();
    await new Promise(resolve => setTimeout(resolve, 100));
    return document.body.dataset.view;
  }), 'week');
});
