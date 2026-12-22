import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('week buttons update the week number in the plan and the number opens the mini calendar', { timeout: 60000 }, async (t) => {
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
      label: corner().querySelector('button').getAttribute('aria-label'),
      monday: document.querySelector('#week-table .day-date').textContent,
      currentDisabled: button('week-picker-btn').disabled,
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
    corner().querySelector('button').focus();
    app.renderWeekTable();
    const keepsFocus = corner().contains(document.activeElement);
    corner().querySelector('button').click();
    const opened = calendar.open;
    calendar.querySelector('tr[data-week-start="2026-11-30"] button').click();
    const jumped = snapshot();
    return {
      start, next, previous, returned, keepsFocus, opened, closed: !calendar.open, jumped,
      currentText: button('week-picker-btn').textContent.trim(),
    };
  });
  assert.equal(observed.currentText, 'Diese Woche');
  assert.deepEqual(observed.start, {
    week: 'KW47', label: 'Kalenderwoche 47, Minikalender öffnen', monday: '16.11.', currentDisabled: true,
  });
  assert.deepEqual([observed.next.week, observed.next.monday, observed.next.currentDisabled], ['KW48', '23.11.', false]);
  assert.deepEqual([observed.previous.week, observed.previous.monday, observed.previous.currentDisabled], ['KW46', '09.11.', false]);
  assert.deepEqual(observed.returned, observed.start);
  assert.equal(observed.keepsFocus, true);
  assert.equal(observed.opened, true);
  assert.equal(observed.closed, true);
  assert.deepEqual([observed.jumped.week, observed.jumped.monday], ['KW49', '30.11.']);
});
