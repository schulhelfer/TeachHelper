import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const KEY_CODES = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27 };

async function pressKey(evaluate, key) {
  const event = { key, code: key, windowsVirtualKeyCode: KEY_CODES[key] };
  if (key === 'Enter') event.text = '\r';
  await evaluate.dispatchKeyEvent({ type: 'keyDown', ...event });
  await evaluate.dispatchKeyEvent({ type: 'keyUp', ...event });
}

async function clickAt(evaluate, { x, y }) {
  await evaluate.dispatchMouseEvent({ type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await evaluate.dispatchMouseEvent({ type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

function centerOf(evaluate, selector) {
  return evaluate((target) => {
    const rect = document.querySelector(target).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, selector);
}

async function openPlanning(t) {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 900 } });
  await evaluate(async () => {
    const { loadModuleStyles } = await import('/tests/helpers/module-styles.mjs');
    await loadModuleStyles('planning');
    const source = await fetch('/src/modules/planning/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(source, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    const year = app.store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    app.weekStartIso = '2026-11-16';
    app.renderAll();
    await app.switchView('week');
  });
  return evaluate;
}

test('the month list scrolls, selects, and closes without closing the mini calendar', { timeout: 60000 }, async (t) => {
  const evaluate = await openPlanning(t);
  await evaluate(async () => {
    document.getElementById('week-calendar-btn').click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const readState = () => evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const select = document.getElementById('week-calendar-month');
    return {
      calendarOpen: document.getElementById('week-calendar-dialog').open,
      listOpen: select.matches(':open'),
      value: select.value,
    };
  });

  await clickAt(evaluate, await centerOf(evaluate, '#week-calendar-month'));
  const opened = await readState();
  assert.deepEqual([opened.calendarOpen, opened.listOpen], [true, true]);

  const lastOption = await evaluate(async () => {
    const option = document.getElementById('week-calendar-month').lastElementChild;
    const before = option.getBoundingClientRect().top;
    option.scrollIntoView({ block: 'end' });
    await new Promise((resolve) => setTimeout(resolve, 150));
    const rect = option.getBoundingClientRect();
    return { value: option.value, scrolled: rect.top < before, x: rect.left + 20, y: rect.top + rect.height / 2 };
  });
  assert.equal(lastOption.scrolled, true);
  assert.equal((await readState()).calendarOpen, true);

  await clickAt(evaluate, lastOption);
  assert.deepEqual(await readState(), { calendarOpen: true, listOpen: false, value: lastOption.value });

  await clickAt(evaluate, await centerOf(evaluate, '#week-calendar-month'));
  assert.equal((await readState()).listOpen, true);
  await pressKey(evaluate, 'Escape');
  assert.deepEqual(await readState(), { calendarOpen: true, listOpen: false, value: lastOption.value });
});

test('suggestions filter, support the keyboard, and keep free input', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 800, height: 600 } });
  await evaluate(async () => {
    document.body.innerHTML = `
      <dialog><form method="dialog"><label>Farbe <input id="color" data-suggestions="colors"></label>
      <datalist id="colors"><option value="" label="Keine"></option><option value="Blau"></option><option value="Dunkelrot"></option><option value="Rot"></option></datalist></form></dialog>`;
    const { installSuggestionInputs } = await import('/src/shared/suggestion-input.js');
    installSuggestionInputs(document);
    window.observedEvents = [];
    for (const type of ['input', 'change']) {
      document.getElementById('color').addEventListener(type, (event) => window.observedEvents.push([type, event.target.value]));
    }
    document.querySelector('dialog').showModal();
  });
  const readState = () => evaluate(() => ({
    options: [...document.querySelectorAll('[role="listbox"] [role="option"]')].map((option) => option.textContent),
    active: document.getElementById(document.getElementById('color').getAttribute('aria-activedescendant'))?.textContent ?? null,
    expanded: document.getElementById('color').getAttribute('aria-expanded'),
    value: document.getElementById('color').value,
    dialogOpen: document.querySelector('dialog').open,
  }));
  const type = (text) => evaluate((value) => {
    const input = document.getElementById('color');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);

  await clickAt(evaluate, await centerOf(evaluate, '#color'));
  assert.deepEqual((await readState()).options, ['Keine', 'Blau', 'Dunkelrot', 'Rot']);

  await type('rot');
  assert.deepEqual((await readState()).options, ['Rot', 'Dunkelrot']);
  await pressKey(evaluate, 'ArrowDown');
  await pressKey(evaluate, 'ArrowDown');
  assert.equal((await readState()).active, 'Dunkelrot');
  await evaluate(() => { window.observedEvents.length = 0; });
  await pressKey(evaluate, 'Enter');
  assert.deepEqual(await readState(), { options: [], active: null, expanded: 'false', value: 'Dunkelrot', dialogOpen: true });
  assert.deepEqual(await evaluate(() => window.observedEvents), [['input', 'Dunkelrot'], ['change', 'Dunkelrot']]);

  await pressKey(evaluate, 'ArrowDown');
  assert.equal((await readState()).active, 'Dunkelrot');
  await pressKey(evaluate, 'Escape');
  assert.deepEqual(await readState(), { options: [], active: null, expanded: 'false', value: 'Dunkelrot', dialogOpen: true });

  await clickAt(evaluate, await centerOf(evaluate, '#color'));
  await clickAt(evaluate, await centerOf(evaluate, '[role="option"]:nth-child(2)'));
  assert.equal((await readState()).value, 'Blau');

  await type('Türkis');
  assert.deepEqual(await readState(), { options: [], active: null, expanded: 'false', value: 'Türkis', dialogOpen: true });
  await pressKey(evaluate, 'Escape');
  assert.equal((await readState()).dialogOpen, false);
});
