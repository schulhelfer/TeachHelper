import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPLANATORY_TOOLTIPS_STORAGE_KEY,
  readExplanatoryTooltipsEnabled,
  subscribeToExplanatoryTooltips,
  writeExplanatoryTooltipsEnabled,
} from '../src/shared/tooltip-preference.js';

function createWindow() {
  const values = new Map();
  const view = new EventTarget();
  view.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  view.origin = 'http://localhost';
  return view;
}

function dispatchStorage(view, key) {
  const event = new Event('storage');
  event.key = key;
  view.dispatchEvent(event);
}

test('erklärende Tooltips sind ohne gespeicherte Wahl aktiviert', () => {
  assert.equal(readExplanatoryTooltipsEnabled(createWindow()), true);
});

test('die Wahl wird gespeichert und wieder gelesen', () => {
  const view = createWindow();
  writeExplanatoryTooltipsEnabled(false, view);
  assert.equal(readExplanatoryTooltipsEnabled(view), false);
  writeExplanatoryTooltipsEnabled(true, view);
  assert.equal(readExplanatoryTooltipsEnabled(view), true);
});

test('blockierter Speicher lässt Tooltips aktiviert und meldet Änderungen trotzdem', () => {
  const view = new EventTarget();
  Object.defineProperty(view, 'localStorage', { get() { throw new Error('blocked'); } });
  const received = [];
  subscribeToExplanatoryTooltips((enabled) => received.push(enabled), view);
  assert.equal(readExplanatoryTooltipsEnabled(view), true);
  writeExplanatoryTooltipsEnabled(false, view);
  assert.deepEqual(received, [false]);
});

test('Abonnenten folgen lokalen und fremden Änderungen bis zur Abmeldung', () => {
  const view = createWindow();
  const received = [];
  const unsubscribe = subscribeToExplanatoryTooltips((enabled) => received.push(enabled), view);
  writeExplanatoryTooltipsEnabled(false, view);
  view.localStorage.setItem(EXPLANATORY_TOOLTIPS_STORAGE_KEY, 'on');
  dispatchStorage(view, 'other-key');
  dispatchStorage(view, EXPLANATORY_TOOLTIPS_STORAGE_KEY);
  view.localStorage.setItem(EXPLANATORY_TOOLTIPS_STORAGE_KEY, 'off');
  dispatchStorage(view, null);
  unsubscribe();
  writeExplanatoryTooltipsEnabled(true, view);
  assert.deepEqual(received, [false, true, false]);
});
