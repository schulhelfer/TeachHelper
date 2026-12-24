import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openGradesEntryPage } from './helpers/grades-entry-page.mjs';

const appSource = await readFile(new URL('../src/modules/grades/app.js', import.meta.url), 'utf8');

function extractClassMethod(name, nextName) {
  const start = appSource.indexOf(`\n  ${name}(`);
  const end = appSource.indexOf(`\n  ${nextName}(`, start);
  assert.ok(start >= 0 && end > start, `${name} must exist before ${nextName}`);
  return appSource.slice(start, end);
}

test('setGradesOverviewEmptyState always reveals the overview panel and empty-state box, so every caller (including the "course still loading" placeholder) shows something instead of a blank screen', () => {
  const method = extractClassMethod('setGradesOverviewEmptyState', 'renderGradesOverview');
  const setGradesOverviewEmptyState = Function(`"use strict"; return ({${method}}).setGradesOverviewEmptyState;`)();

  function makeEl(initialHidden) {
    return {
      hidden: initialHidden,
      dataset: {},
      classList: { toggle() {}, add() {}, remove() {} },
      setAttribute() {},
      querySelector(selector) {
        if (selector === 'h3') return this._h3 || (this._h3 = { textContent: '' });
        if (selector === 'p') return this._p || (this._p = { textContent: '' });
        if (selector === '.button-row') return this._buttonRow || (this._buttonRow = makeEl(false));
        return null;
      },
    };
  }

  const gradesEmptyState = makeEl(true);
  const gradesOverviewPanel = makeEl(false);
  const gradesBookPanel = makeEl(true);
  const gradesEmptyOpenDialog = makeEl(true);
  const gradesEmptyUnlock = makeEl(true);

  const harness = {
    refs: { gradesEmptyState, gradesOverviewPanel, gradesBookPanel, gradesEmptyOpenDialog, gradesEmptyUnlock },
    locked: false,
    hasGradeVaultUnlockConfig() { return true; },
  };

  setGradesOverviewEmptyState.call(harness, 'Notenkurs wird geladen', '');

  assert.equal(gradesEmptyState.hidden, false, 'the empty-state box must become visible');
  assert.equal(gradesOverviewPanel.hidden, false, 'the overview panel must become visible');
  assert.equal(gradesBookPanel.hidden, true, 'the (empty) book panel must stay hidden');
});

test('the grade entry of a course without participants offers to add them', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openGradesEntryPage, { studentCount: 0 });
  const result = await evaluate(async () => {
    const { app } = window.gradesEntryPage;
    const content = app.refs.gradesEntryContent;
    const title = content.querySelector('.empty-state-title').textContent;
    const copy = content.querySelector('.empty-state-copy').textContent;
    const action = content.querySelector('.empty-state-actions button');
    const label = action?.getAttribute('aria-label');
    action?.click();
    await new Promise((done) => setTimeout(done, 80));
    return { title, copy, label, dialogOpen: app.refs.courseStudentsDialog.open };
  });
  assert.deepEqual(result, {
    title: 'Noch keine Teilnehmenden eingetragen', copy: '', label: 'Teilnehmende verwalten', dialogOpen: true,
  });
});
