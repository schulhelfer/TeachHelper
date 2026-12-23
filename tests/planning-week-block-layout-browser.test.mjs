import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const SHORT_TOPIC = 'Beispielthema';
const LONG_TOPIC = 'Beispielthema mit Wiederholung und Vertiefung der Grundlagen sowie einer Übungsphase und Besprechung im Plenum am Ende';

async function openWeek(t) {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1600, height: 900 } });
  await evaluate(async ({ shortTopic, longTopic }) => {
    const pageUrl = new URL('/src/modules/planning/app.html', location.origin);
    const source = await fetch(pageUrl).then((response) => response.text());
    const fixture = new DOMParser().parseFromString(source, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    for (const link of fixture.querySelectorAll('link[rel="stylesheet"]')) {
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = new URL(link.getAttribute('href'), pageUrl).href;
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
    const year = app.store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    app.weekStartIso = '2026-09-14';
    const topics = new Map();
    [['Testkurs Alpha', shortTopic], ['Kurs B', longTopic]].forEach(([name, topic], index) => {
      const course = app.store.createCourse(year.id, name, '#3b82f6', false, false, '', null);
      const courseId = Number(course?.id ?? course);
      app.courseStudentCounts.set(courseId, 20);
      app.store.createSlot(courseId, 1, index * 2 + 1, 1, '2026-08-13', '2027-06-30');
      topics.set(courseId, topic);
    });
    for (const lesson of app.store.listLessonsForWeek(year.id, '2026-09-14', '2026-09-18')) {
      app.store.updateLessonBlock(lesson.id, { topic: topics.get(Number(lesson.courseId)), notes: 'Testnotiz' });
    }
    app.renderAll();
    await app.switchView('week');
  }, { shortTopic: SHORT_TOPIC, longTopic: LONG_TOPIC });
  return async (width, height) => {
    await evaluate.setViewport({ width, height });
    return evaluate(async () => {
      const app = window.__teachhelperPlannerApp;
      await document.fonts.ready;
      app.renderAll();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      app.syncWeekLayoutScale();
      return [...document.querySelectorAll('#week-table .lesson-block')].map((block) => {
        const zone = block.querySelector('.topic-zone');
        const line = zone.querySelector('.line');
        const title = block.querySelector('.title');
        return {
          title: title.textContent,
          tooltip: title.title || title.dataset.tooltip || title.dataset.appTooltip || '',
          icons: block.querySelectorAll('.lesson-block-action').length,
          fontSize: Number.parseFloat(getComputedStyle(line).fontSize),
          topicFits: zone.clientHeight > 0 && line.scrollHeight <= zone.clientHeight,
          titleLines: Math.round(title.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(title).lineHeight)),
        };
      });
    });
  };
}

test('single lessons keep their topic visible next to the course name and icons', { timeout: 60000 }, async (t) => {
  const measureAt = await openWeek(t);
  for (const [width, height] of [[1600, 900], [1366, 768], [1280, 720], [1100, 700]]) {
    const [block] = await measureAt(width, height);
    const label = `${width}x${height} ${JSON.stringify(block)}`;
    assert.equal(block.icons, 3, label);
    assert.equal(block.topicFits, true, label);
    assert.equal(block.titleLines, 1, label);
    assert.equal(block.tooltip, 'Testkurs Alpha\nKursansicht öffnen', label);
  }
});

test('long topics shrink to a readable minimum and fit into wide single lessons', { timeout: 60000 }, async (t) => {
  const measureAt = await openWeek(t);
  const wide = (await measureAt(1600, 900))[1];
  assert.equal(wide.topicFits, true, JSON.stringify(wide));
  const narrow = (await measureAt(1100, 700))[1];
  assert.ok(Math.abs(narrow.fontSize - 11.2) < 0.1, JSON.stringify(narrow));
});
