import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('course names, counts and topics stay readable on every palette color in both themes', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1600, height: 1000 } });
  const measurements = await evaluate(async () => {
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
    app.renderAll();
    app.refs.sidebarCourseList.querySelector('[data-add-course]').click();
    const palette = [...document.querySelectorAll('#course-dialog-color-palette .swatch-fill')]
      .map(swatch => swatch.style.backgroundColor.match(/\d+/g).slice(0, 3)
        .map(channel => Number(channel).toString(16).padStart(2, '0')).join(''))
      .map(hex => `#${hex}`);
    app.closeDialog(app.refs.courseDialog);
    palette.forEach((color, index) => {
      const course = app.store.createCourse(year.id, `Kurs ${index + 1}`, color, false, false, '', null);
      const courseId = Number(course?.id ?? course);
      app.courseStudentCounts.set(courseId, 20);
      app.store.createSlot(courseId, (index % 5) + 1, Math.floor(index / 5) * 2 + 1, 1, '2026-08-13', '2027-06-30');
    });
    for (const lesson of app.store.listLessonsForWeek(year.id, '2026-09-14', '2026-09-18')) {
      app.store.updateLessonBlock(lesson.id, { topic: 'Beispielthema' });
    }
    app.renderAll();
    await app.switchView('week');

    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const toPixel = (color) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const luminance = ([red, green, blue]) => [red, green, blue]
      .map(channel => channel / 255)
      .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const contrast = (first, second) => {
      const [bright, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
      return (bright + 0.05) / (dark + 0.05);
    };
    const results = [];
    const measure = (theme, state, surface, selectors) => {
      const background = toPixel(getComputedStyle(surface).backgroundColor);
      for (const selector of selectors) {
        const text = surface.querySelector(selector);
        results.push({
          theme, state, selector,
          name: surface.querySelector('.title, .course-name').textContent,
          alpha: background[3],
          contrast: contrast(toPixel(getComputedStyle(text).color), background),
        });
      }
    };
    const freeze = document.createElement('style');
    freeze.textContent = '* { transition: none !important; animation: none !important; }';
    document.head.append(freeze);
    for (const theme of ['dark', 'light']) {
      document.documentElement.dataset.theme = theme;
      for (const card of app.refs.weekTable.querySelectorAll('.lesson-block')) {
        measure(theme, 'card', card, ['.title', '.line']);
        card.classList.add('entfall');
        measure(theme, 'canceled card', card, ['.title', '.line']);
        card.classList.remove('entfall');
        card.classList.add('course-highlight');
        measure(theme, 'highlighted card', card, ['.title', '.line']);
        card.classList.remove('course-highlight');
      }
      for (const row of app.refs.sidebarCourseList.querySelectorAll('button[data-course-id]')) {
        row.classList.add('active');
        measure(theme, 'active course', row, ['.course-name', '.course-student-count']);
        row.classList.remove('active');
      }
    }
    return { palette, results };
  });
  assert.equal(measurements.palette.length, 15);
  assert.equal(measurements.results.length, 15 * 2 * 8);
  for (const entry of measurements.results) {
    const label = JSON.stringify(entry);
    assert.equal(entry.alpha, 255, label);
    assert.ok(entry.contrast >= 4.5, label);
  }
});
