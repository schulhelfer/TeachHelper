import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('hidden planning postpones its views and shows the current state on activation', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1440, height: 900 } });
  await evaluate(() => {
    localStorage.setItem('teachhelper:tutorial-seen', '1');
    location.href = '/index.html';
  }).catch(() => undefined);
  const until = async (condition, label) => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      if (await evaluate(condition).catch(() => false)) return;
      await pause(50);
    }
    assert.fail(label);
  };
  await until(() => Boolean([...document.querySelectorAll('iframe')]
    .find((frame) => frame.src.includes('/planning/app.html'))?.contentWindow.__teachhelperPlannerApp), 'planning did not start');
  await evaluate(() => {
    const frame = [...document.querySelectorAll('iframe')].find((item) => item.src.includes('/planning/app.html'));
    const app = frame.contentWindow.__teachhelperPlannerApp;
    const store = window.__teachhelperWorkspaceController.getStore();
    const state = { app, frame, store, renders: [], manualStates: 0 };
    const renderAll = app.renderAll.bind(app);
    app.renderAll = (options) => {
      state.renders.push(document.getElementById('app').classList.contains('app-tab-planning'));
      return renderAll(options);
    };
    window.addEventListener('classroom:planning-manual-save-state', () => { state.manualStates += 1; });
    state.courseNames = () => app.refs.sidebarCourseList.textContent;
    window.hiddenPlanning = state;
    store.createCourse(store.getActiveSchoolYear().id, 'Kurs Alpha');
  });
  await until(() => window.hiddenPlanning.courseNames().includes('Kurs Alpha'), 'visible planning did not update at once');

  await evaluate(() => document.getElementById('tab-groups').click());
  await until(() => window.hiddenPlanning.app.planningTabHidden === true
    && window.hiddenPlanning.frame.getClientRects().length === 0, 'planning did not become hidden');
  await evaluate(() => {
    const state = window.hiddenPlanning;
    state.renders.length = 0;
    state.manualStates = 0;
    state.store.createCourse(state.store.getActiveSchoolYear().id, 'Kurs Beta');
    state.store.createCourse(state.store.getActiveSchoolYear().id, 'Kurs Gamma');
  });
  await until(() => window.hiddenPlanning.manualStates > 0, 'shell did not receive the save state from hidden planning');
  assert.deepEqual(await evaluate(() => ({
    renders: window.hiddenPlanning.renders,
    pending: window.hiddenPlanning.app.hiddenRenderPending,
    outdated: !window.hiddenPlanning.courseNames().includes('Kurs Beta'),
  })), { renders: [], pending: true, outdated: true });

  await evaluate(() => {
    const state = window.hiddenPlanning;
    const watch = () => {
      if (state.frame.getClientRects().length > 0) state.namesWhenShown ??= state.courseNames();
      if (state.namesWhenShown === undefined) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    document.getElementById('tab-planning').click();
  });
  await until(() => window.hiddenPlanning.namesWhenShown !== undefined, 'planning did not become visible');
  const shown = await evaluate(() => ({
    names: window.hiddenPlanning.namesWhenShown,
    pending: window.hiddenPlanning.app.hiddenRenderPending,
    renders: window.hiddenPlanning.renders.length,
  }));
  assert.match(shown.names, /Kurs Beta/);
  assert.match(shown.names, /Kurs Gamma/);
  assert.equal(shown.pending, false);
  assert.ok(shown.renders >= 1);
});
