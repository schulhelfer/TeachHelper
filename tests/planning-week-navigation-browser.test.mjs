import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('week buttons update the week number in the plan and the calendar button opens the mini calendar', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  const observed = await evaluate(async () => {
    const SystemDate = Date;
    window.Date = class extends SystemDate {
      constructor(...values) {
        if (values.length) super(...values);
        else super(2026, 10, 18, 10);
      }
      static now() {
        return new SystemDate(2026, 10, 18, 10).getTime();
      }
    };
    const source = await fetch('/src/modules/planning/app.html').then(response => response.text());
    const fixture = new DOMParser().parseFromString(source, 'text/html');
    fixture.querySelectorAll('script').forEach(script => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    const year = app.store.listSchoolYears().find(item => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    app.weekStartIso = '2026-11-16';
    app.renderAll();
    await app.switchView('week');

    const button = (id) => document.getElementById(id);
    const corner = () => document.querySelector('#week-table thead th:first-child');
    const snapshot = () => ({
      week: corner().textContent.replace(/\s+/g, ' ').trim(),
      weekIsInteractive: Boolean(corner().querySelector('button')),
      monday: document.querySelector('#week-table .day-date').textContent,
      currentDisabled: button('week-picker-btn').disabled,
      calendarDisabled: button('week-calendar-btn').disabled,
    });
    const start = snapshot();
    button('week-next').click();
    const next = snapshot();
    button('week-prev').click();
    button('week-prev').click();
    const previous = snapshot();
    button('week-picker-btn').click();
    const returned = snapshot();

    const calendar = button('week-calendar-dialog');
    button('week-calendar-btn').click();
    const opened = calendar.open;
    calendar.querySelector('tr[data-week-start="2026-11-30"] button').click();
    const jumped = snapshot();
    return {
      start, next, previous, returned, opened, closed: !calendar.open, jumped,
      currentText: button('week-picker-btn').textContent.trim(),
    };
  });
  assert.equal(observed.currentText, 'Zur aktuellen Woche');
  assert.deepEqual(observed.start, {
    week: 'KW47', weekIsInteractive: false, monday: '16.11.', currentDisabled: true, calendarDisabled: false,
  });
  assert.deepEqual([observed.next.week, observed.next.monday, observed.next.currentDisabled], ['KW48', '23.11.', false]);
  assert.deepEqual([observed.previous.week, observed.previous.monday, observed.previous.currentDisabled], ['KW46', '09.11.', false]);
  assert.deepEqual(observed.returned, observed.start);
  assert.equal(observed.opened, true);
  assert.equal(observed.closed, true);
  assert.deepEqual([observed.jumped.week, observed.jumped.monday], ['KW49', '30.11.']);
});

test('the mini calendar fades in and out centered below its button', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  await evaluate.setReducedMotion('no-preference');
  const observed = await evaluate(async () => {
    const { loadModuleStyles } = await import('/tests/helpers/module-styles.mjs');
    await loadModuleStyles('planning');
    const source = await fetch('/src/modules/planning/app.html').then(response => response.text());
    const fixture = new DOMParser().parseFromString(source, 'text/html');
    fixture.querySelectorAll('script').forEach(script => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    const year = app.store.listSchoolYears().find(item => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    app.weekStartIso = '2026-11-16';
    app.renderAll();
    await app.switchView('week');

    const button = document.getElementById('week-calendar-btn');
    const calendar = document.getElementById('week-calendar-dialog');
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const settle = () => Promise.all(calendar.getAnimations().map(animation => animation.finished));
    const center = element => {
      const rect = element.getBoundingClientRect();
      return rect.left + rect.width / 2;
    };
    button.click();
    await nextFrame();
    const fadesIn = calendar.getAnimations().some(animation => animation.transitionProperty === 'opacity');
    await settle();
    const opened = {
      opacity: getComputedStyle(calendar).opacity,
      offset: Math.abs(center(calendar) - center(button)),
      gap: calendar.getBoundingClientRect().top - button.getBoundingClientRect().bottom,
    };
    app.closeWeekCalendarDialog();
    await nextFrame();
    const fadesOut = calendar.getAnimations().some(animation => animation.transitionProperty === 'opacity');
    const visibleWhileClosing = !calendar.open && getComputedStyle(calendar).display !== 'none';
    await settle();
    return { fadesIn, opened, fadesOut, visibleWhileClosing, closedDisplay: getComputedStyle(calendar).display };
  });
  assert.equal(observed.fadesIn, true);
  assert.equal(observed.opened.opacity, '1');
  assert.ok(observed.opened.offset <= 1);
  assert.ok(Math.abs(observed.opened.gap - 8) <= 1);
  assert.equal(observed.fadesOut, true);
  assert.equal(observed.visibleWhileClosing, true);
  assert.equal(observed.closedDisplay, 'none');
});
