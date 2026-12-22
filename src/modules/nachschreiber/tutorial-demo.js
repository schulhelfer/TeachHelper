import { getIsoWeek, localCalendarDate } from '../../shared/school-data/nachschreiber-draft.js';
import { getUsableLessonTimes, rankExamSuggestions } from './schedule.js';

const DEMO_LESSON_TIMES = Object.freeze([
  { lesson: 1, start: '08:00', end: '08:45' },
  { lesson: 2, start: '08:50', end: '09:35' },
  { lesson: 3, start: '09:55', end: '10:40' },
  { lesson: 4, start: '10:45', end: '11:30' },
  { lesson: 5, start: '11:50', end: '12:35' },
  { lesson: 6, start: '12:40', end: '13:25' },
]);

const DEMO_EXAMS = Object.freeze([
  { week: 0, weekday: 1, lessons: [1, 2], title: 'Deutsch', groups: '8b', teacher: 'Kim Beispiel' },
  { week: 0, weekday: 2, lessons: [3, 4], title: 'Mathematik', groups: '9a', teacher: 'Robin Muster' },
  { week: 0, weekday: 4, lessons: [1, 2], title: 'Englisch', groups: '10c', teacher: 'Sascha Vorlage' },
  { week: 1, weekday: 1, lessons: [3, 4], title: 'Mathematik', groups: '8b', teacher: 'Robin Muster' },
  { week: 1, weekday: 3, lessons: [5, 6], title: 'Biologie', groups: '7a', teacher: 'Kim Beispiel' },
  { week: 1, weekday: 5, lessons: [1, 2], title: 'Englisch', groups: '8b', teacher: 'Sascha Vorlage' },
  { week: 2, weekday: 1, lessons: [1, 2], title: 'Französisch', groups: '8b', teacher: 'Kim Beispiel' },
  { week: 2, weekday: 2, lessons: [3, 4], title: 'Deutsch', groups: '9c', teacher: 'Robin Muster' },
  { week: 2, weekday: 3, lessons: [3, 4], title: 'Physik', groups: '8b', teacher: 'Sascha Vorlage' },
  { week: 2, weekday: 5, lessons: [5, 6], title: 'Geschichte', groups: '8b', teacher: 'Robin Muster' },
]);

const DEMO_STUDENT = Object.freeze({ name: 'Alex Muster', year: '8', classLetter: 'b' });
const DEMO_FREE_PERIODS = Object.freeze([{ weekday: 2, lesson: 3 }, { weekday: 2, lesson: 4 }]);
const DEMO_DURATION = '2';

function addCalendarDays(date, days) {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function getNextMonday(date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  return addCalendarDays(date, 8 - weekday);
}

export function createNachschreiberTutorialDemo(today = localCalendarDate()) {
  const firstMonday = getNextMonday(today);
  const lessonTimes = DEMO_LESSON_TIMES.map((entry) => ({ ...entry }));
  const timesByLesson = new Map(getUsableLessonTimes(lessonTimes).map((entry) => [entry.lesson, entry]));
  const exams = DEMO_EXAMS.map(({ week, weekday, lessons, ...exam }) => {
    const date = addCalendarDays(firstMonday, week * 7 + weekday - 1);
    return {
      ...exam,
      date,
      ...getIsoWeek(date),
      startTime: timesByLesson.get(lessons[0]).start,
      endTime: timesByLesson.get(lessons.at(-1)).end,
    };
  });
  const students = [{ ...DEMO_STUDENT }];
  const freePeriods = DEMO_FREE_PERIODS.map((period) => ({ ...period }));
  const startDate = firstMonday;
  const endDate = addCalendarDays(firstMonday, 18);
  return {
    lessonTimes,
    draft: {
      students,
      freePeriods,
      examSources: [{ type: 'csv', fileName: 'Klausurenplan-Beispiel.csv', importedOn: today, exams, hasTimingNotes: false }],
      duration: DEMO_DURATION,
      startDate,
      endDate,
      iservPrefix: 'mein-iserv',
      sender: { firstName: 'Kim', lastName: 'Beispiel' },
      result: {
        suggestions: rankExamSuggestions(exams, {
          studentGroups: students,
          startDate,
          endDate,
          requiredLessons: Number(DEMO_DURATION),
          freePeriods,
          lessonTimes,
        }),
        missingPdfLessonTimes: false,
        hasPdfTimingNotes: false,
      },
    },
  };
}
