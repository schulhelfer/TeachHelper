import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const { GradesApp } = await loadGradesInternals(['GradesApp']);
const app = Object.create(GradesApp.prototype);

test('the simulated grade change shows improvements and deteriorations with their size and sign', () => {
  for (const [delta, expected] of [
    [3, '+3'], [0.5, '+0,5'], [15, '+15'],
    [-2, '-2'], [-0.5, '-0,5'], [-15, '-15'],
    [0, '0'], [-0.04, '0'], [null, '—'], [undefined, '—'],
  ]) {
    assert.equal(app.formatGradeSimulationDelta(delta), expected, `delta ${delta}`);
  }
});
