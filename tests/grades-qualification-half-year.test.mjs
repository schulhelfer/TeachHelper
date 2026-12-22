import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGradesInternals } from './helpers/grades-module.mjs';

const { GradesApp, formatShortDateLabel } = await loadGradesInternals(['GradesApp', 'formatShortDateLabel']);

function createHarness() {
  const year = {
    id: 1, startDate: '2030-08-01', endDate: '2031-07-31',
    qualificationPhaseFirstHalfYearEndDate: '2030-12-20',
    qualificationPhaseThirdHalfYearEndDate: '2031-01-20',
    qualificationPhaseFourthHalfYearEndDate: '2031-04-15',
  };
  const otherYear = {
    id: 2, startDate: '2029-08-01', endDate: '2030-07-31',
    qualificationPhaseFirstHalfYearEndDate: '2030-01-10',
  };
  const courses = [
    { id: 1, schoolYearId: 1, gradeLevel: 12 },
    { id: 2, schoolYearId: 1, gradeLevel: 13 },
    { id: 3, schoolYearId: 1, gradeLevel: 11 },
    { id: 4, schoolYearId: 1, gradeLevel: null },
    { id: 5, schoolYearId: 2, gradeLevel: 12 },
  ];
  const freeRanges = [{ label: 'Halbjahresferien', startDate: '2031-02-04', endDate: '2031-02-05' }];
  const assessments = [];
  const app = Object.create(GradesApp.prototype);
  Object.assign(app, {
    selectedCourseId: 3,
    gradeCollapsedPeriodKeys: new Set(),
    gradePeriodDefaultHalfYears: new Map(),
    workspaceClient: { operations: {} },
    isGradeCourseLoaded: () => true,
    canAccessGradeVault: () => true,
    store: {
      getActiveSchoolYear: () => year,
      setActiveSchoolYear() {},
      getCourse: (id) => courses.find((course) => course.id === Number(id)),
      listSchoolYears: () => [otherYear, year],
      listCourses: (yearId) => courses.filter((course) => course.schoolYearId === yearId),
      listFreeRanges: (yearId) => yearId === year.id ? freeRanges : [],
      listGradeAssessments: (courseId) => assessments.filter((assessment) => assessment.courseId === courseId),
      getGradeStructureForPeriod: (courseId, period) => ({
        categories: [{ id: period === 'h1' ? 10 : 20, name: 'Leistungen', weight: 100 }],
      }),
      listGradeStudents: () => [],
    },
  });
  return { app, year, freeRanges, assessments };
}

test('qualification phase uses the inclusive end date for each course and its own school year', () => {
  const { app } = createHarness();
  for (const [courseId, before, boundary, after] of [
    [1, '2030-12-19', '2030-12-20', '2030-12-21'],
    [2, '2031-01-19', '2031-01-20', '2031-01-21'],
    [5, '2030-01-09', '2030-01-10', '2030-01-11'],
  ]) {
    assert.equal(app.getDefaultGradeAssessmentHalfYear(courseId, before), 'h1');
    assert.equal(app.getDefaultGradeAssessmentHalfYear(courseId, boundary), 'h1');
    assert.equal(app.getDefaultGradeAssessmentHalfYear(courseId, after), 'h2');
  }
  assert.equal(app.getDefaultGradeAssessmentHalfYear(2, '2031-04-16'), 'h2');
  assert.equal(app.getDefaultGradeAssessmentHalfYear(3, '2031-01-21'), 'h1');
  assert.equal(app.getDefaultGradeAssessmentHalfYear(4, '2031-02-05'), 'h1');
  assert.equal(app.getDefaultGradeAssessmentHalfYear(4, '2031-02-06'), 'h2');
});

test('missing or out-of-year qualification dates use the regular half-year break', () => {
  const { app, year, freeRanges } = createHarness();
  year.qualificationPhaseFirstHalfYearEndDate = '';
  year.qualificationPhaseThirdHalfYearEndDate = '2030-07-31';
  for (const courseId of [1, 2]) {
    assert.equal(app.getDefaultGradeAssessmentHalfYear(courseId, '2031-02-05'), 'h1');
    assert.equal(app.getDefaultGradeAssessmentHalfYear(courseId, '2031-02-06'), 'h2');
  }
  freeRanges[0].endDate = '';
  assert.equal(app.getDefaultGradeAssessmentHalfYear(1, '2031-02-04'), 'h2');
  freeRanges.length = 0;
  assert.equal(app.getDefaultGradeAssessmentHalfYear(1, '2031-02-06'), 'h1');
});

test('course table preserves manual expansion until the calculated half-year changes', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2031, 0, 10) });
  const { app, year } = createHarness();
  const expanded = (courseId) => ['h1', 'h2'].map((period) => app.isGradePeriodExpanded(courseId, period));
  app.ensureGradePeriodDefaultCollapsed(1);
  app.ensureGradePeriodDefaultCollapsed(2);
  assert.deepEqual(expanded(1), [false, true]);
  assert.deepEqual(expanded(2), [true, false]);
  app.toggleGradePeriodExpanded(1, 'h1');
  app.ensureGradePeriodDefaultCollapsed(1);
  assert.deepEqual(expanded(1), [true, true]);
  year.qualificationPhaseFirstHalfYearEndDate = '2031-01-15';
  app.ensureGradePeriodDefaultCollapsed(1);
  assert.deepEqual(expanded(1), [true, false]);
  year.qualificationPhaseFirstHalfYearEndDate = '2030-12-20';
  app.ensureGradePeriodDefaultCollapsed(1);
  assert.deepEqual(expanded(1), [false, true]);
  assert.deepEqual(expanded(2), [true, false]);
});

test('drafts, simulations and seatplan entry use the course default and lesson date', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2031, 0, 10) });
  const { app } = createHarness();
  const draft = app.getGradesEntryDraft(1);
  assert.equal(draft.halfYear, 'h2');
  assert.equal(draft.categoryId, 20);
  const earlierLesson = app.getGradesEntryDraft(1, '2030-12-20');
  assert.equal(earlierLesson.halfYear, 'h1');
  assert.equal(earlierLesson.categoryId, 10);
  assert.equal(app.getGradesEntryDraft(1).halfYear, 'h1');
  assert.equal(app.getGradesEntryDraft(2).halfYear, 'h1');
  const simulation = app.buildDefaultGradeSimulationState(1);
  assert.equal(simulation.halfYear, 'h2');
  assert.equal(simulation.categoryId, 20);
  assert.equal(app.buildCourseSeatplanGradeConfig(1, '2030-12-20', []).halfYear, 'h1');
  const config = app.buildCourseSeatplanGradeConfig(1, '2030-12-21', []);
  assert.equal(config.halfYear, 'h2');
  assert.equal(config.categoryId, 20);
  assert.equal(app.buildCourseSeatplanGradeConfig(2, '2030-12-21', []).halfYear, 'h1');
});

test('lesson assessment lookup prefers the applicable half-year and retains existing assignments', () => {
  const { app, assessments } = createHarness();
  const date = '2030-12-21';
  const title = formatShortDateLabel(date);
  assessments.push(
    { id: 1, courseId: 1, title, mode: 'grade', halfYear: 'h1', categoryId: 10 },
    { id: 2, courseId: 1, title, mode: 'grade', halfYear: 'h2', categoryId: 20 },
  );
  assert.equal(app.findGradeAssessmentForLessonDate(1, date).id, 2);
  assert.equal(app.findCourseSeatplanGradeAssessmentByLessonDate(1, date).id, 2);
  assert.equal(app.buildCourseSeatplanGradeConfig(1, date, []).assessmentId, 2);
  assessments.pop();
  const config = app.buildCourseSeatplanGradeConfig(1, date, []);
  assert.equal(config.assessmentId, 1);
  assert.equal(config.halfYear, 'h1');
  assert.equal(assessments[0].halfYear, 'h1');
  assessments.push(
    { id: 3, courseId: 1, title, mode: 'homework', halfYear: 'h1', categoryId: 10, occurrenceCategoryId: 1 },
    { id: 4, courseId: 1, title, mode: 'homework', halfYear: 'h2', categoryId: 20, occurrenceCategoryId: 1 },
  );
  assert.equal(app.findCourseSeatplanOccurrenceAssessmentByLessonDate(1, date, 1).id, 4);
  assert.equal(app.buildCourseSeatplanGradeConfig(1, date, [], {
    entryMode: 'occurrence', occurrenceCategoryId: 1,
  }).assessmentId, 4);
});
