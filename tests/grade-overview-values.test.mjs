import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspacePublicApi } from '../src/modules/workspace/public-api.js';
import { WorkspaceStore } from '../src/modules/workspace/store.js';
import { calculateWeightedGrade, combineGradePeriods } from '../src/shared/school-data/grades.js';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const FLAIR = 'P1';
const PERIODS = ['h1', 'h2', 'year'];

function seedCourse(store) {
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  const categories = () => [
    { name: 'Bereich 1', weight: 2, subcategories: [{ name: 'Teil 1', weight: 1 }, { name: 'Teil 2', weight: 3 }] },
    { name: 'Bereich 2', weight: 1, subcategories: [] },
  ];
  store.saveGradeStructure(courseId, { h1: categories(), h2: categories() });
  store.replaceGradeStudentsForCourse(courseId, Array.from({ length: 4 }, (_, index) => ({
    firstName: `Person ${index + 1}`, lastName: 'Test', performanceFlair: index === 1 ? FLAIR : '',
  })));
  const structure = store.getGradeStructure(courseId);
  const [first] = structure.periodCategories.h1;
  store.saveGradeStructure(courseId, structure.periodCategories, {
    [FLAIR]: { h1: { categories: { [first.id]: 7 }, subcategories: { [first.subcategories[0].id]: 9 } } },
  });
  const students = store.listGradeStudents(courseId);
  let step = 0;
  for (const halfYear of ['h1', 'h2']) {
    for (const category of structure.periodCategories[halfYear]) {
      for (const subcategoryId of category.subcategories.length ? category.subcategories.map(({ id }) => id) : [null]) {
        for (const mode of ['grade', 'grade', 'homework']) {
          store.createGradeAssessment(courseId, {
            categoryId: category.id, subcategoryId, halfYear, title: `Leistung ${step}`, mode, weight: 1 + (step % 3),
            occurrenceCategoryId: 1 + (step % 2),
          });
          const assessment = store.listGradeAssessments(courseId).find(({ title }) => title === `Leistung ${step}`);
          students.slice(0, 3).forEach((student, index) => {
            if ((step + index) % 4 !== 0) {
              store.setGradeEntry(student.id, assessment.id, mode === 'homework' ? true : String((step * 5 + index * 3) % 16));
            }
          });
          step += 1;
        }
      }
    }
  }
  const [category] = structure.periodCategories.h1;
  assert.equal(store.setGradeOverride(students[0].id, courseId, 'course', '11', null, null, 'h1'), true);
  assert.equal(store.setGradeOverride(students[1].id, courseId, 'category', '0', category.id, null, 'h2'), true);
  assert.equal(store.setGradeOverride(students[2].id, courseId, 'subcategory', '14', category.id, category.subcategories[1].id, 'h1'), true);
  assert.equal(store.setGradeOverride(students[2].id, courseId, 'course', '3', null, null, 'year'), true);
  return { courseId, students };
}

function buildColumns(store, courseId) {
  const columns = PERIODS.map((period) => ({ kind: 'course', period }));
  for (const category of store.getGradeStructure(courseId).periodCategories.h1) {
    for (const period of PERIODS) {
      columns.push({ kind: 'category', period, categoryId: category.id });
      for (const occurrenceCategoryId of [null, 1, 2]) {
        columns.push({ kind: 'homework', period, categoryId: category.id, subcategoryId: null, occurrenceCategoryId });
      }
      for (const { id: subcategoryId } of category.subcategories) {
        columns.push({ kind: 'subcategory', period, categoryId: category.id, subcategoryId });
        for (const occurrenceCategoryId of [null, 1, 2]) {
          columns.push({ kind: 'homework', period, categoryId: category.id, subcategoryId, occurrenceCategoryId });
        }
      }
    }
  }
  return columns.concat(store.listGradeAssessments(courseId).map(({ id }) => ({ kind: 'entry', assessmentId: id })), { kind: '' });
}

function calculateSingly(store, courseId, studentId, column) {
  const { categoryId, subcategoryId, period } = column;
  if (column.kind === 'course') return store.calculateGradeForStudentInCoursePeriod(studentId, courseId, period);
  if (column.kind === 'category') return store.calculateGradeForStudentInCategoryPeriod(studentId, courseId, categoryId, period);
  if (column.kind === 'subcategory') {
    return store.calculateGradeForStudentInSubcategoryPeriod(studentId, courseId, categoryId, subcategoryId, period);
  }
  if (column.kind === 'homework') {
    return store.calculateHomeworkSummaryForStudentInSubcategoryPeriod(
      studentId, courseId, categoryId, subcategoryId, period, column.occurrenceCategoryId,
    );
  }
  return column.kind === 'entry' ? store.getGradeEntry(studentId, column.assessmentId) : null;
}

function setup() {
  const store = new WorkspaceStore();
  const access = { allowed: true };
  const { data } = createWorkspacePublicApi({
    getStore: () => store,
    getRuntime: () => ({ canAccessGradeVault: () => access.allowed }),
    scope: 'grades',
  });
  return { store, access, data, ...seedCourse(store) };
}

test('overview values equal the single calculations for overrides, flairs, periods and subcategories', () => {
  const { store, data, courseId, students } = setup();
  const columns = buildColumns(store, courseId);
  const studentIds = [...students.map(({ id }) => id), 999999];
  const expected = () => studentIds.map((studentId) => columns.map((column) => calculateSingly(store, courseId, studentId, column)));
  const values = data.calculateGradeOverviewValues(courseId, studentIds, columns);
  assert.deepEqual(values, expected());
  assert.ok(values.flat().filter((value) => typeof value === 'number').length > 40);
  assert.ok(values.flat().some((value) => value?.total > 0 && value.checked > 0));

  const flairColumn = [{ kind: 'category', period: 'h1', categoryId: columns.find(({ kind }) => kind === 'category').categoryId }];
  const flairValue = data.calculateGradeOverviewValues(courseId, [students[1].id], flairColumn)[0][0];
  store.gradeVaultState.gradeStudents.find(({ id }) => id === students[1].id).performanceFlair = '';
  assert.notEqual(data.calculateGradeOverviewValues(courseId, [students[1].id], flairColumn)[0][0], flairValue);
  assert.deepEqual(data.calculateGradeOverviewValues(courseId, studentIds, columns), expected());
});

test('overview overrides equal the single lookups for every scope and period', () => {
  const { store, access, data, courseId, students } = setup();
  const columns = buildColumns(store, courseId);
  const studentIds = [...students.map(({ id }) => id), 999999];
  const single = (studentId, { kind, categoryId, subcategoryId, period }) => (
    ['course', 'category', 'subcategory'].includes(kind)
      && Boolean(store.getGradeOverride(studentId, courseId, kind, categoryId, subcategoryId, period))
  );
  const expected = () => studentIds.map((studentId) => columns.map((column) => single(studentId, column)));
  const overrides = data.calculateGradeOverviewOverrides(courseId, studentIds, columns);
  assert.deepEqual(overrides, expected());
  assert.equal(overrides.flat().filter(Boolean).length, 4);
  store.setGradeOverride(students[0].id, courseId, 'course', '', null, null, 'h1');
  assert.deepEqual(data.calculateGradeOverviewOverrides(courseId, studentIds, columns), expected());
  assert.equal(expected().flat().filter(Boolean).length, 3);
  access.allowed = false;
  assert.ok(data.calculateGradeOverviewOverrides(courseId, studentIds, columns).flat().every((value) => value === false));
});

test('overview values reflect every change immediately and are detached from the workspace', () => {
  const { store, data, courseId, students } = setup();
  const columns = buildColumns(store, courseId);
  const studentIds = students.map(({ id }) => id);
  const entryIndex = columns.findIndex(({ kind }) => kind === 'entry');
  const before = data.calculateGradeOverviewValues(courseId, studentIds, columns);
  before[1][entryIndex].value = 99;
  const { assessmentId } = columns[entryIndex];
  store.setGradeEntry(students[1].id, assessmentId, '15');
  store.setGradeOverride(students[0].id, courseId, 'course', '', null, null, 'h1');
  const after = data.calculateGradeOverviewValues(courseId, studentIds, columns);
  assert.equal(after[1][entryIndex].value, 15);
  assert.deepEqual(after, studentIds.map((studentId) => columns.map((column) => calculateSingly(store, courseId, studentId, column))));
});

test('a locked grade area exposes no overview values', () => {
  const { store, access, data, courseId, students } = setup();
  const columns = buildColumns(store, courseId);
  access.allowed = false;
  const values = data.calculateGradeOverviewValues(courseId, students.map(({ id }) => id), columns);
  assert.ok(values.flat().every((value) => value === null || value.total === 0));
});

test('course totals keep their exact value so that only the display rounds to whole points', () => {
  const store = new WorkspaceStore();
  const courseId = store.createCourse(store.getActiveSchoolYear().id, 'Testkurs');
  const categories = () => [
    { name: 'Bereich 1', weight: 60, subcategories: [] },
    { name: 'Bereich 2', weight: 40, subcategories: [] },
  ];
  store.saveGradeStructure(courseId, { h1: categories(), h2: categories() });
  store.replaceGradeStudentsForCourse(courseId, [{ firstName: 'Person', lastName: 'Test' }]);
  const [student] = store.listGradeStudents(courseId);
  const addGrades = (halfYear, categoryIndex, values) => values.forEach((value, index) => {
    const title = `${halfYear}-${categoryIndex}-${index}`;
    store.createGradeAssessment(courseId, {
      title, halfYear, mode: 'grade', weight: 1, subcategoryId: null,
      categoryId: store.getGradeStructure(courseId).periodCategories[halfYear][categoryIndex].id,
    });
    const assessment = store.listGradeAssessments(courseId).find((item) => item.title === title);
    store.setGradeEntry(student.id, assessment.id, String(value));
  });
  addGrades('h1', 0, [4]);
  addGrades('h1', 1, [5, 5, 5, 5, 6]);
  addGrades('h2', 0, [4]);
  addGrades('h2', 1, [5]);

  const total = (period) => store.calculateGradeForStudentInCoursePeriod(student.id, courseId, period);
  assert.equal(total('h1'), 4.48);
  assert.equal(total('h2'), 4.4);
  assert.equal(total('year'), 4.44);
});

test('the calculated value next to a grade never rounds to a different grade', async () => {
  const { formatGradeTooltipDecimal, formatGradeDisplayForSystem } = await loadGradesInternals([
    'formatGradeTooltipDecimal', 'formatGradeDisplayForSystem',
  ]);
  assert.deepEqual(
    [4.44, 4.46, 1.45, 4.499999, 4.5, 7.35, 12, null].map((value) => formatGradeTooltipDecimal(value)),
    ['4,4', '4,46', '1,45', '4,49', '4,5', '7,4', '12,0', '—'],
  );
  for (let hundredths = 0; hundredths <= 1500; hundredths += 1) {
    const shown = formatGradeTooltipDecimal(hundredths / 100);
    assert.equal(Math.round(Number(shown.replace(',', '.'))), Number(formatGradeDisplayForSystem(hundredths / 100)), shown);
  }
});

test('fractional weights do not push a mean below its exact half point', () => {
  assert.equal(calculateWeightedGrade([{ value: 2, weight: 2.2 }, { value: 11, weight: 1.4 }]), 5.5);
  assert.equal(combineGradePeriods(4 + 1 / 7, 4 + 6 / 7), 4.5);
});
