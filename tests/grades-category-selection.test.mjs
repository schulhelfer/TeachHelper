import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const { GradesApp } = await loadGradesInternals(['GradesApp']);

function createHarness(categories, assessments = []) {
  const app = Object.create(GradesApp.prototype);
  app.selectedCourseId = 1;
  app.getGradesEntryStructureCategories = () => categories;
  app.store = { listGradeAssessments: () => assessments };
  return app;
}

test('equally frequent selections favor the last category and first subcategory in the structure', () => {
  const categories = [
    { id: 8, subcategories: [] },
    { id: 2, subcategories: [{ id: 7 }, { id: 3 }] },
  ];
  const assessments = [
    { categoryId: 8, halfYear: 'h1' },
    { categoryId: 2, subcategoryId: 7, halfYear: 'h1' },
    { categoryId: 2, subcategoryId: 3, halfYear: 'h1' },
    { categoryId: 8, halfYear: 'h2' },
  ];
  const app = createHarness(categories, assessments);
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, null, 'h1'), { categoryId: 2, subcategoryId: 7 });
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, 2, 'h1'), { categoryId: 2, subcategoryId: 7 });
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, null, 'h2'), { categoryId: 8, subcategoryId: null });
  assessments.push({ categoryId: 2, subcategoryId: 3, halfYear: 'h1' });
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, null, 'h1'), { categoryId: 2, subcategoryId: 3 });
});

test('courses without assessments use the last category and its first subcategory', () => {
  const categories = [
    { id: 8, subcategories: [{ id: 7 }, { id: 3 }] },
    { id: 2, subcategories: [] },
  ];
  const app = createHarness(categories);
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, null, 'h1'), { categoryId: 2, subcategoryId: null });
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, 8, 'h1'), { categoryId: 8, subcategoryId: 7 });
  categories.reverse();
  assert.deepEqual(app.getMostUsedGradeAssessmentSelection(1, null, 'h1'), { categoryId: 8, subcategoryId: 7 });
});
