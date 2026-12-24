import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkspaceStore } from '../src/modules/workspace/store.js';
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

test('a simulated grade leads to the same totals as the same grade entered for real', () => {
  const store = new WorkspaceStore();
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  const categories = () => [
    { name: 'Bereich 1', weight: 60, subcategories: [] },
    { name: 'Bereich 2', weight: 40, subcategories: [{ name: 'Teil 1', weight: 1 }, { name: 'Teil 2', weight: 2 }] },
  ];
  store.saveGradeStructure(courseId, { h1: categories(), h2: categories() });
  store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Person', lastName: 'Test' }]);
  const [student] = store.listGradeStudents(courseId);
  const [written, oral] = store.getGradeStructure(courseId).periodCategories.h1;
  const addGrade = (title, categoryId, subcategoryId, value) => {
    store.createGradeAssessment(courseId, { title, halfYear: 'h1', mode: 'grade', weight: 1, categoryId, subcategoryId });
    const assessment = store.listGradeAssessments(courseId).find((item) => item.title === title);
    store.setGradeEntry(student.id, assessment.id, String(value));
  };
  addGrade('Leistung 1', written.id, null, 4);
  addGrade('Leistung 2', oral.id, oral.subcategories[0].id, 5);
  const simulation = {
    courseId, categoryId: oral.id, subcategoryId: oral.subcategories[1].id, halfYear: 'h1', value: 6,
  };
  const simulationApp = Object.assign(Object.create(GradesApp.prototype), { store });
  const simulated = ['h1', 'year'].map((period) => (
    simulationApp.calculateSimulatedGradeForStudentInCoursePeriod(student.id, courseId, period, simulation)
  ));
  addGrade('Leistung 3', simulation.categoryId, simulation.subcategoryId, simulation.value);

  assert.deepEqual(simulated, [4.666667, 4.666667]);
  assert.deepEqual(simulated, ['h1', 'year'].map((period) => (
    store.calculateGradeForStudentInCoursePeriod(student.id, courseId, period)
  )));
});
