import assert from 'node:assert/strict';
import test from 'node:test';
import { WorkspaceStore } from '../src/modules/workspace/store.js';
import { createWorkspacePublicApi } from '../src/modules/workspace/public-api.js';

const SERIES_START = '2025-09-02';
const SERIES_END = '2025-12-19';
const TUESDAY = 2;
const WEDNESDAY = 3;

function setup() {
  const store = new WorkspaceStore();
  const year = store.createSchoolYear(2025)
    || store.state.schoolYears.find((item) => item.startDate.startsWith('2025'));
  store.setActiveSchoolYear(year.id);
  store.state.freeRanges = [];
  store.state.specialDays = [];
  const courseId = store.createCourse(year.id, 'Kurs A');
  return { store, yearId: year.id, courseId };
}

function createSeries({ store, yearId, courseId }, options = {}) {
  const { hour = 3, duration = 1, start = SERIES_START, end = SERIES_END, parity = 0 } = options;
  return store.createSlot(courseId, TUESDAY, hour, duration, start, end, parity, 'lesson', yearId);
}

function slotDates(store, slotId) {
  return [...new Set(
    store.state.lessons.filter((lesson) => lesson.slotId === slotId).map((lesson) => lesson.lessonDate),
  )].sort();
}

function plan(store, slotId, lessonDate, patch) {
  const lesson = store.state.lessons.find((item) => item.slotId === slotId && item.lessonDate === lessonDate);
  assert.ok(lesson, `Termin ${lessonDate} muss existieren`);
  store.updateLessonBlock(lesson.id, patch);
}

function planTopics(store, slotId, dates, topics) {
  topics.forEach((topic, index) => plan(store, slotId, dates[index], { topic, notes: `Notiz ${topic}` }));
}

function plannedRows(store) {
  return store.state.lessons
    .filter((lesson) => lesson.topic)
    .sort((a, b) => a.lessonDate.localeCompare(b.lessonDate) || a.hour - b.hour)
    .map((lesson) => `${lesson.lessonDate}/${lesson.hour}:${lesson.topic}`);
}

test('eine andere Stunde ab dem ersten Termin behält Themen, Notizen und Kennzeichen', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context);
  const dates = slotDates(store, slotId);
  planTopics(store, slotId, dates, ['T1', 'T2']);
  plan(store, slotId, dates[2], { topic: 'Arbeit', isWrittenExam: true });
  const examTopic = store.state.lessons.find((lesson) => lesson.isWrittenExam).topic;

  const result = store.splitSlotFromDate(yearId, slotId, dates[0], courseId, TUESDAY, 5, 1, SERIES_END, 0);

  assert.equal(result.ok, true);
  assert.deepEqual(plannedRows(store), [
    `${dates[0]}/5:T1`, `${dates[1]}/5:T2`, `${dates[2]}/5:${examTopic}`,
  ]);
  const moved = store.state.lessons.filter((lesson) => lesson.slotId === slotId);
  assert.equal(moved.find((lesson) => lesson.lessonDate === dates[0]).notes, 'Notiz T1');
  assert.equal(moved.find((lesson) => lesson.lessonDate === dates[2]).isWrittenExam, true);
});

test('ein Einzeltermin behält seine Planung bei neuer Stunde und neuem Datum', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const date = '2025-09-16';
  const slotId = createSeries(context, { start: date, end: date });
  planTopics(store, slotId, [date], ['Einzel']);

  store.updateSlot(slotId, courseId, TUESDAY, 4, 1, date, date, 0, 'lesson', yearId);
  assert.deepEqual(plannedRows(store), [`${date}/4:Einzel`]);

  store.updateSlot(slotId, courseId, TUESDAY, 4, 1, '2025-09-23', '2025-09-23', 0, 'lesson', yearId);
  assert.deepEqual(plannedRows(store), ['2025-09-23/4:Einzel']);
});

test('ein anderer Wochentag für die ganze Reihe nimmt die Planung in Reihenfolge mit', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context);
  planTopics(store, slotId, slotDates(store, slotId), ['T1', 'T2', 'T3']);

  store.updateSlot(slotId, courseId, WEDNESDAY, 3, 1, SERIES_START, SERIES_END, 0, 'lesson', yearId);

  assert.deepEqual(plannedRows(store), ['2025-09-03/3:T1', '2025-09-10/3:T2', '2025-09-17/3:T3']);
});

test('eine Reihe im Zweiwochentakt behält passende Termine und verdichtet nur bei Bedarf', () => {
  for (const [plannedIndexes, expectedIndexes] of [[[0, 2], [0, 2]], [[0, 1], [0, 2]]]) {
    const context = setup();
    const { store, yearId, courseId } = context;
    const slotId = createSeries(context);
    const dates = slotDates(store, slotId);
    const parity = [1, 2].find((value) => store._slotParityMatches(value, dates[0]));
    plannedIndexes.forEach((dateIndex, index) => plan(store, slotId, dates[dateIndex], { topic: `T${index + 1}` }));

    store.updateSlot(slotId, courseId, TUESDAY, 3, 1, SERIES_START, SERIES_END, parity, 'lesson', yearId);

    assert.deepEqual(
      plannedRows(store),
      expectedIndexes.map((dateIndex, index) => `${dates[dateIndex]}/3:T${index + 1}`),
    );
  }
});

test('eine kürzere Reihe behält je Termin genau ein Thema', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context, { duration: 2 });
  const dates = slotDates(store, slotId);
  planTopics(store, slotId, dates.slice(1), ['T1', 'T2', 'T3']);

  const result = store.splitSlotFromDate(yearId, slotId, dates[1], courseId, TUESDAY, 3, 1, SERIES_END, 0);

  assert.equal(result.mode, 'split');
  assert.deepEqual(plannedRows(store), [`${dates[1]}/3:T1`, `${dates[2]}/3:T2`, `${dates[3]}/3:T3`]);
});

test('eine längere Reihe füllt beide Stunden eines Termins mit demselben Thema', () => {
  for (const fromIndex of [0, 1]) {
    const context = setup();
    const { store, yearId, courseId } = context;
    const slotId = createSeries(context);
    const dates = slotDates(store, slotId).slice(fromIndex);
    planTopics(store, slotId, dates, ['T1', 'T2']);

    store.splitSlotFromDate(yearId, slotId, dates[0], courseId, TUESDAY, 3, 2, SERIES_END, 0);

    assert.deepEqual(plannedRows(store), [
      `${dates[0]}/3:T1`, `${dates[0]}/4:T1`, `${dates[1]}/3:T2`, `${dates[1]}/4:T2`,
    ]);
  }
});

test('Planung auf einem freien Tag bleibt beim Ändern der Reihe erhalten', () => {
  for (const nextDay of [TUESDAY, WEDNESDAY]) {
    const context = setup();
    const { store, yearId, courseId } = context;
    const slotId = createSeries(context);
    const dates = slotDates(store, slotId);
    planTopics(store, slotId, dates.slice(1), ['T1', 'T2']);
    store.upsertFreeRange(null, yearId, 'Projektwoche', '2025-09-08', '2025-09-12');

    store.splitSlotFromDate(yearId, slotId, dates[1], courseId, nextDay, 5, 1, SERIES_END, 0);

    assert.deepEqual(plannedRows(store).map((row) => row.split(':')[1]), ['T1', 'T2']);
    assert.equal(store.state.lessons.find((lesson) => lesson.topic === 'T1').canceled, true);
  }
});

test('Sommerferien mit nur einem Datum gelten bis zu ihrem Ende oder ab ihrem Anfang', () => {
  const canceledDates = (firstRange, lastRange) => {
    const context = setup();
    const { store, yearId } = context;
    createSeries(context, { start: '2025-08-05', end: '2026-07-28' });
    store.upsertFreeRange(null, yearId, 'Sommerferien', ...firstRange);
    store.upsertFreeRange(null, yearId, 'Sommerferien', ...lastRange);
    return store.state.lessons.filter((lesson) => lesson.canceled).map((lesson) => lesson.lessonDate).sort();
  };

  assert.deepEqual(
    canceledDates(['', '2025-08-13'], ['2026-07-16', '']),
    ['2025-08-05', '2025-08-12', '2026-07-21', '2026-07-28'],
  );
  assert.deepEqual(canceledDates(['2025-08-04', ''], ['', '2026-08-12']), []);
});

test('nicht mehr passende Planung wird vorab gezählt, ohne etwas zu verändern', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context, { duration: 2 });
  const dates = slotDates(store, slotId);
  planTopics(store, slotId, dates, ['T1', 'T2', 'T3']);
  let saves = 0;
  store.onAfterPublicSave = () => { saves += 1; };
  const before = JSON.stringify(store.state);
  const { data } = createWorkspacePublicApi({
    getStore: () => store,
    getRuntime: () => ({}),
    scope: 'planning',
  });
  const shortened = [slotId, courseId, TUESDAY, 3, 2, SERIES_START, dates[1], 0, 'lesson', yearId];
  const moved = [yearId, slotId, dates[0], courseId, TUESDAY, 5, 1, SERIES_END, 0];

  assert.equal(data.countPlanningLossForSlotChange('updateSlot', shortened), 1);
  assert.equal(data.countPlanningLossForSlotChange('splitSlotFromDate', moved), 0);
  assert.throws(() => data.countPlanningLossForSlotChange('deleteCourse', [courseId]));
  assert.equal(JSON.stringify(store.state), before);
  assert.equal(saves, 0);
});

test('weniger Stunden pro Tag blenden späte Planung aus und bringen sie beim Erhöhen zurück', () => {
  const context = setup();
  const { store, yearId } = context;
  const lateSlotId = createSeries(context, { hour: 8 });
  const doubleSlotId = createSeries(context, { hour: 6, duration: 2 });
  const [date] = slotDates(store, lateSlotId);
  planTopics(store, lateSlotId, [date], ['Spät']);
  planTopics(store, doubleSlotId, [date], ['Doppel']);
  const previousHours = store.getHoursPerDay();
  const weekHours = () => store.listLessonsForWeek(yearId, date, date).map((lesson) => lesson.hour);

  store.setHoursPerDay(6);
  assert.deepEqual(weekHours(), [6]);
  assert.equal(store.listLessons().some((lesson) => lesson.hour > 6), false);
  const visibleLesson = store.listLessonsForWeek(yearId, date, date)[0];
  assert.deepEqual(store.getLessonBlock(visibleLesson.id).map((lesson) => lesson.hour), [6]);
  store.updateLessonBlock(visibleLesson.id, { topic: 'Doppel neu' });

  const reloaded = new WorkspaceStore();
  reloaded.importDatabaseState(JSON.parse(JSON.stringify(store.exportPublicStateSnapshot())), null, {});
  reloaded.setHoursPerDay(previousHours);

  assert.deepEqual(plannedRows(reloaded), [
    `${date}/6:Doppel neu`, `${date}/7:Doppel neu`, `${date}/8:Spät`,
  ]);
});

test('mehr Stunden pro Tag bringen späte Stunden in jedem Schuljahr zurück', () => {
  const context = setup();
  const { store, yearId } = context;
  const nextYear = store.createSchoolYear(2026)
    || store.state.schoolYears.find((item) => item.startDate.startsWith('2026'));
  const slotId = createSeries(context, { hour: 9, duration: 2 });
  store.setHoursPerDay(10);
  const lateLessons = () => store.state.lessons
    .filter((lesson) => lesson.slotId === slotId)
    .map((lesson) => `${lesson.lessonDate}/${lesson.hour}`)
    .sort();
  const expected = lateLessons();
  assert.ok(expected.length > 0);

  store.setHoursPerDay(8);
  assert.deepEqual(lateLessons(), []);
  store.setActiveSchoolYear(nextYear.id);
  store.setHoursPerDay(10);
  store.setActiveSchoolYear(yearId);
  assert.deepEqual(lateLessons(), expected);

  store.setActiveSchoolYear(nextYear.id);
  store.setHoursPerDay(8);
  assert.deepEqual(lateLessons(), []);
});

test('Verschieben erhält verschiedene Themen direkt aufeinanderfolgender Stunden', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const firstSlotId = createSeries(context, { hour: 3 });
  const secondSlotId = createSeries(context, { hour: 4 });
  const dates = slotDates(store, firstSlotId);
  plan(store, firstSlotId, dates[1], { topic: 'Erste' });
  plan(store, secondSlotId, dates[1], { topic: 'Zweite', notes: 'Notiz Zwei' });
  const lessonAt = (date, hour) => store.state.lessons.find((lesson) => lesson.lessonDate === date && lesson.hour === hour);

  assert.equal(store.shiftCourseTopicsForward(yearId, courseId, lessonAt(dates[1], 3).id).success, true);
  assert.deepEqual(plannedRows(store), [
    `${dates[1]}/4:Erste`, `${dates[2]}/3:Zweite`, `${dates[2]}/4:Zweite`,
  ]);
  assert.equal(lessonAt(dates[1], 4).notes, '');
  assert.equal(lessonAt(dates[2], 3).notes, 'Notiz Zwei');

  assert.equal(store.shiftCourseTopicsBackward(yearId, courseId, lessonAt(dates[2], 3).id).success, true);
  assert.deepEqual(plannedRows(store), [
    `${dates[0]}/3:Erste`, `${dates[0]}/4:Erste`, `${dates[1]}/3:Zweite`, `${dates[1]}/4:Zweite`,
  ]);
});

test('Verschieben bewegt eine einheitlich geplante Doppelstunde weiterhin als Ganzes', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context, { duration: 2 });
  const dates = slotDates(store, slotId);
  planTopics(store, slotId, dates.slice(1), ['T1', 'T2']);
  const startAt = (date) => store.state.lessons.find((lesson) => lesson.lessonDate === date).id;

  store.shiftCourseTopicsForward(yearId, courseId, startAt(dates[1]));
  assert.deepEqual(plannedRows(store), [
    `${dates[2]}/3:T1`, `${dates[2]}/4:T1`, `${dates[3]}/3:T2`, `${dates[3]}/4:T2`,
  ]);

  store.shiftCourseTopicsBackward(yearId, courseId, startAt(dates[2]));
  assert.deepEqual(plannedRows(store), [
    `${dates[1]}/3:T1`, `${dates[1]}/4:T1`, `${dates[3]}/3:T2`, `${dates[3]}/4:T2`,
  ]);
});

test('Verschieben nutzt die freie Stunde neben einer Entfall-Stunde', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const firstSlotId = createSeries(context);
  const secondSlotId = createSeries(context, { hour: 4 });
  const dates = slotDates(store, firstSlotId);
  planTopics(store, firstSlotId, [dates[0]], ['T1']);
  plan(store, secondSlotId, dates[1], { topic: 'Entfall', isEntfall: true });
  const [startLesson] = store.listLessonsForWeek(yearId, dates[0], dates[0], courseId);

  assert.equal(store.shiftCourseTopicsForward(yearId, courseId, startLesson.id).success, true);
  assert.deepEqual(plannedRows(store), [`${dates[1]}/3:T1`, `${dates[1]}/4:Entfall`]);
});

test('Änderungen an einer Kurszeile erreichen auch ausgeblendete Stunden', () => {
  const context = setup();
  const { store, courseId, yearId } = context;
  createSeries(context, { hour: 5 });
  const longSlotId = createSeries(context, { hour: 6, duration: 2 });
  const [date] = slotDates(store, longSlotId);
  const previousHours = store.getHoursPerDay();

  store.setHoursPerDay(6);
  const row = store.listCourseLessonRows(yearId, courseId)[0];
  assert.deepEqual(row.map((lesson) => lesson.hour), [5, 6]);
  store.updateCourseLessonRow(row[1].id, { topic: 'T1' });
  store.setHoursPerDay(previousHours);

  assert.deepEqual(plannedRows(store), [`${date}/5:T1`, `${date}/6:T1`, `${date}/7:T1`]);
});

test('Verschieben nimmt den ausgeblendeten Teil einer Doppelstunde mit', () => {
  const context = setup();
  const { store, yearId, courseId } = context;
  const slotId = createSeries(context, { hour: 6, duration: 2 });
  const dates = slotDates(store, slotId);
  planTopics(store, slotId, dates, ['T1', 'T2']);
  const previousHours = store.getHoursPerDay();

  store.setHoursPerDay(6);
  const [startLesson] = store.listLessonsForWeek(yearId, dates[0], dates[0], courseId);
  assert.equal(store.shiftCourseTopicsForward(yearId, courseId, startLesson.id).success, true);
  store.setHoursPerDay(previousHours);

  assert.deepEqual(plannedRows(store), [
    `${dates[1]}/6:T1`, `${dates[1]}/7:T1`, `${dates[2]}/6:T2`, `${dates[2]}/7:T2`,
  ]);
});

test('Standardwerte für freie Tage behalten eigene Einträge', () => {
  const { store } = setup();
  store.resetSpecialDays(2025);
  const defaults = store.listSpecialDays().map(({ name, dayDate }) => ({ name, dayDate }));
  const changed = store.listSpecialDays()[0];
  store.upsertSpecialDay(changed.id, changed.name, '2025-11-11');
  store.upsertSpecialDay(null, 'Schulinterner Termin', '2025-11-10');

  store.resetSpecialDays(2025);

  const days = store.listSpecialDays().map(({ name, dayDate }) => ({ name, dayDate }));
  assert.deepEqual(days.filter((day) => day.name !== 'Schulinterner Termin'), defaults);
  assert.deepEqual(
    days.filter((day) => day.name === 'Schulinterner Termin'),
    [{ name: 'Schulinterner Termin', dayDate: '2025-11-10' }],
  );
});

test('ein Moduswechsel löscht nur Einträge der geänderten Leistung', () => {
  const { store, courseId } = setup();
  const [student] = store.replaceGradeStudentsForCourse(courseId, [{ lastName: 'Muster', firstName: 'Person' }]);
  const categories = [{ id: 0, name: 'Bereich', weight: 100, subcategories: [] }];
  store.saveGradeStructure(courseId, { h1: categories, h2: categories });
  const categoryId = store.getGradeStructure(courseId).categories[0].id;
  const testTasks = [{ id: 'aufgabe-1', title: 'Aufgabe', maxBe: 10 }];
  const createTest = (title) => store.createGradeAssessment(courseId, { title, mode: 'test', categoryId, testTasks });
  const untouchedId = createTest('Test A');
  const changedId = createTest('Test B');
  store.setGradeTestEntry(student.id, untouchedId, {}, { expectationHorizonComment: 'Kommentar A' });
  store.setGradeTestEntry(student.id, changedId, {}, { expectationHorizonComment: 'Kommentar B' });

  store.updateGradeAssessment(changedId, { mode: 'grade' });

  assert.deepEqual(
    store.gradeVaultState.gradeEntries.map((entry) => [entry.assessmentId, entry.expectationHorizonComment]),
    [[untouchedId, 'Kommentar A']],
  );
});
