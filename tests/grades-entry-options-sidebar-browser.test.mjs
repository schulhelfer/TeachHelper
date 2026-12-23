import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

const compact = { width: 1000, height: 700 };
const wide = { width: 1400, height: 800 };

function readLayout() {
  const find = (selector) => document.querySelector(`#grades-entry-content ${selector}`);
  const rect = (selector) => {
    const { left, right, top, bottom, width } = find(selector).getBoundingClientRect();
    return { left, right, top, bottom, width };
  };
  return {
    optionsVisible: find('.grades-entry-config').checkVisibility(),
    expanded: find('[data-grades-entry-options-toggle]').getAttribute('aria-expanded'),
    toolbar: rect('.grades-entry-toolbar'),
    save: rect('[data-grades-entry-save]'),
    wrap: rect('.grades-entry-table-wrap'),
    table: rect('table'),
    options: rect('.grades-entry-config'),
    viewport: { width: innerWidth, height: innerHeight },
  };
}

test('the entry table comes first in every mode of a compact window', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage);
  for (const mode of ['grade', 'homework', 'test']) {
    await evaluate((value) => window.gradesEntryPage.showMode(value), mode);
    const layout = await evaluate(readLayout);
    assert.equal(layout.optionsVisible, false, mode);
    assert.equal(layout.expanded, 'false', mode);
    assert.ok(layout.table.top - layout.toolbar.bottom < 24, mode);
    assert.ok(layout.save.right <= layout.viewport.width, mode);
    assert.ok(layout.wrap.bottom <= layout.viewport.height, mode);
  }
});

test('floating options overlay the table and close with Escape or a table click', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage, { mode: 'test', taskCount: 8 });
  const toggle = () => evaluate(() => document.querySelector('[data-grades-entry-options-toggle]').click());
  const closed = await evaluate(readLayout);
  await toggle();
  const open = await evaluate(readLayout);
  assert.equal(open.optionsVisible, true);
  assert.equal(open.wrap.width, closed.wrap.width);
  assert.ok(open.options.left < open.wrap.right);
  assert.equal(open.options.right, open.viewport.width);
  const focusAfterEscape = await evaluate(() => {
    const select = document.querySelector('[data-grades-entry-course]');
    select.focus();
    select.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return document.activeElement.hasAttribute('data-grades-entry-options-toggle');
  });
  assert.equal(focusAfterEscape, true);
  assert.equal((await evaluate(readLayout)).optionsVisible, false);
  await toggle();
  const coveredInputVisible = await evaluate(() => {
    const { app } = window.gradesEntryPage;
    const input = document.querySelector('[data-grade-test-score][data-task-id="task-4"]');
    app.scrollGradeInputIntoView(input);
    return input.getBoundingClientRect().right
      <= document.querySelector('.grades-entry-config').getBoundingClientRect().left;
  });
  assert.equal(coveredInputVisible, true);
  await evaluate(() => document.querySelector('[data-grade-test-score]').click());
  assert.equal((await evaluate(readLayout)).optionsVisible, false);
});

test('docked options sit beside the table and free their space when hidden', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: wide });
  await evaluate(openGradesEntryPage, { mode: 'test', taskCount: 14 });
  const open = await evaluate(readLayout);
  assert.equal(open.optionsVisible, true);
  assert.ok(open.options.left >= open.wrap.right - 1);
  assert.equal(open.options.right, open.viewport.width);
  const scrollRange = () => evaluate(() => {
    const table = document.querySelector('.grades-entry-table-wrap');
    const bar = document.getElementById('grades-entry-table-sticky-scrollbar');
    return { table: table.scrollWidth - table.clientWidth, bar: bar.scrollWidth - bar.clientWidth };
  });
  const range = await scrollRange();
  assert.ok(range.table > 0);
  assert.ok(Math.abs(range.table - range.bar) <= 1);
  await evaluate(() => document.querySelector('[data-grade-test-score]').click());
  assert.equal((await evaluate(readLayout)).optionsVisible, true);
  await evaluate(() => document.querySelector('[data-grades-entry-options-toggle]').click());
  const closed = await evaluate(readLayout);
  assert.equal(closed.optionsVisible, false);
  assert.ok(closed.wrap.width > open.wrap.width + 250);
  await evaluate.setViewport(compact);
  await evaluate(() => new Promise((done) => setTimeout(done, 100)));
  await evaluate(() => document.querySelector('[data-grades-entry-options-toggle]').click());
  assert.equal((await evaluate(readLayout)).optionsVisible, true);
  await evaluate.setViewport(wide);
  await evaluate(() => new Promise((done) => setTimeout(done, 100)));
  assert.equal((await evaluate(readLayout)).optionsVisible, false);
});

test('toggling and rebuilding keep values, scroll position and visibility', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage, { mode: 'test', taskCount: 14, studentCount: 40 });
  const result = await evaluate(() => {
    const { app } = window.gradesEntryPage;
    const find = (selector) => document.querySelector(selector);
    find('[data-grades-entry-title]').value = 'Testleistung';
    find('[data-grade-test-score]').value = '3';
    find('[data-grades-entry-options-toggle]').click();
    const afterToggle = [find('[data-grades-entry-title]').value, find('[data-grade-test-score]').value];
    const wrap = find('.grades-entry-table-wrap');
    wrap.scrollTop = 200;
    wrap.scrollLeft = 150;
    app.commitVisibleGradeInputs();
    app.renderGradesView();
    const rebuilt = find('.grades-entry-table-wrap');
    return {
      afterToggle,
      replaced: rebuilt !== wrap,
      scroll: [rebuilt.scrollTop, rebuilt.scrollLeft],
      optionsVisible: find('.grades-entry-config').checkVisibility(),
      values: [find('[data-grades-entry-title]').value, find('[data-grade-test-score]').value],
    };
  });
  assert.deepEqual(result, {
    afterToggle: ['Testleistung', '3'], replaced: true, scroll: [200, 150], optionsVisible: true, values: ['Testleistung', '3'],
  });
});

test('saving with hidden options keeps every option', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage, { mode: 'grade' });
  const result = await evaluate(async () => {
    const { app, store, courseId } = window.gradesEntryPage;
    const find = (selector) => document.querySelector(selector);
    find('[data-grades-entry-options-toggle]').click();
    find('[data-grades-entry-halfyear][value="h2"]').click();
    find('[data-grades-entry-weight]').value = '3';
    find('[data-grades-entry-weight]').dispatchEvent(new Event('input', { bubbles: true }));
    find('[data-grades-entry-title]').value = 'Testleistung';
    find('[data-grades-entry-options-toggle]').click();
    const visible = find('.grades-entry-config').checkVisibility();
    app.saveGradeVaultChanges = async () => true;
    await app.saveCurrentGradesEntry();
    const [saved] = store.listGradeAssessments(courseId);
    return { visible, title: saved?.title, halfYear: saved?.halfYear, weight: saved?.weight, mode: saved?.mode };
  });
  assert.deepEqual(result, { visible: false, title: 'Testleistung', halfYear: 'h2', weight: 3, mode: 'grade' });
});

test('the course name in the table head opens the options at the course field', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage);
  const result = await evaluate(() => {
    HTMLSelectElement.prototype.showPicker = () => {};
    document.querySelector('[data-grades-entry-course-toggle]').click();
    return {
      visible: document.querySelector('.grades-entry-config').checkVisibility(),
      focused: document.activeElement.hasAttribute('data-grades-entry-course'),
    };
  });
  assert.deepEqual(result, { visible: true, focused: true });
});

test('the entry view stays within the window when the shell is collapsed', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(() => { document.documentElement.dataset.shellCollapsed = 'true'; });
  await evaluate(openGradesEntryPage, { mode: 'test', taskCount: 14, studentCount: 40 });
  const layout = await evaluate(readLayout);
  assert.ok(layout.wrap.bottom <= layout.viewport.height);
  assert.equal(await evaluate(() => document.documentElement.scrollHeight), compact.height);
});

test('the tutorial shows the options only for its option steps and restores the previous state', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage, { mode: 'grade' });
  const result = await evaluate(async () => {
    const { app } = window.gradesEntryPage;
    const visible = () => document.querySelector('.grades-entry-config').checkVisibility();
    const states = [visible()];
    for (const surface of ['gradesEntryOptions', 'gradesEntry', 'gradesEntryOptions']) {
      await app.showGradesTutorialSurface(surface);
      states.push(visible());
    }
    app.cleanupGradesTutorial();
    return [...states, visible()];
  });
  assert.deepEqual(result, [false, true, false, true, false]);
});

test('a missing title opens the hidden options at the title field', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: compact });
  await evaluate(openGradesEntryPage, { mode: 'grade' });
  const result = await evaluate(async () => {
    const { app, store, courseId } = window.gradesEntryPage;
    const title = document.querySelector('.grades-entry-config [data-grades-entry-title]');
    title.value = '';
    app.showInfoMessage = async () => {};
    const saved = await app.saveCurrentGradesEntry();
    return {
      saved,
      count: store.listGradeAssessments(courseId).length,
      visible: document.querySelector('.grades-entry-config').checkVisibility(),
      focused: document.activeElement.hasAttribute('data-grades-entry-title'),
    };
  });
  assert.deepEqual(result, { saved: false, count: 0, visible: true, focused: true });
});
