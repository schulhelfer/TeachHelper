import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const { formatGradeAssessmentDisplayTitle } = await loadGradesInternals(['formatGradeAssessmentDisplayTitle']);

test('Leistungstitel werden nur gekürzt, wenn sie ausschließlich aus einem Datum bestehen', () => {
  const dates = ['12.05.26', '12.05.2026', '12.5.26', '12.05.', '2026-05-12', ' 12.05.26 '];
  for (const title of dates) assert.equal(formatGradeAssessmentDisplayTitle(title), '12.05.', title);
  assert.equal(formatGradeAssessmentDisplayTitle('29.02.'), '29.02.');

  const titles = [
    'Kapitel 3.2', 'Test 1.2 Teil B', 'Version 10.45', 'Kurztest 12.05.', 'Kurztest 12.05.26', 'Lektüre 2026-05-12',
    '3.2', '12.13.26', '31.02.26', '00.05.26', '2026-13-01', '1.2.3', 'Test 2', '',
  ];
  for (const title of titles) assert.equal(formatGradeAssessmentDisplayTitle(title), title);
});
