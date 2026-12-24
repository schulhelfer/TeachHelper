import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('der Stundendialog erhält Planung und fragt vor dem Löschen nach', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const html = await fetch('/src/modules/planning/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/modules/planning/app.js');
    const app = window.__teachhelperPlannerApp;
    app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
    app.persistExplicitDatabaseSave = async () => true;
    const questions = [];
    let answer = true;
    app.showConfirmMessage = async (message) => {
      questions.push(message);
      return answer;
    };
    const year = app.store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || app.store.createSchoolYear(2026);
    app.store.setActiveSchoolYear(year.id);
    const courseId = app.store.createCourse(year.id, 'Kurs A');
    const dates = ['2026-09-14', '2026-09-21', '2026-09-28'];
    const slotId = app.store.createSlot(courseId, 1, 2, 1, dates[0], dates[2], 0, 'lesson', year.id);
    const lessons = () => app.store.listLessonsForWeek(year.id, dates[0], dates[2], courseId);
    lessons().forEach((lesson, index) => app.store.updateLessonBlock(lesson.id, { topic: `T${index + 1}` }));
    const planned = () => lessons().map((lesson) => `${lesson.lessonDate}/${lesson.hour}:${lesson.topic}`);
    const edit = async (change) => {
      questions.length = 0;
      await app.openSlotDialogForEdit(app.store.getSlot(slotId), dates[0]);
      change(app.refs);
      await app.submitSlotDialog();
      const outcome = { questions: [...questions], open: app.refs.slotDialog.open, planned: planned() };
      app.closeSlotDialog();
      return outcome;
    };
    const moved = await edit((refs) => {
      refs.slotDialogHour.value = '4';
      refs.slotDialogEndHour.value = '4';
    });
    const shorten = (refs) => { refs.slotDialogEnd.value = dates[1]; };
    answer = false;
    const declined = await edit(shorten);
    answer = true;
    const accepted = await edit(shorten);
    return { moved, declined, accepted };
  });

  const movedPlan = ['2026-09-14/4:T1', '2026-09-21/4:T2', '2026-09-28/4:T3'];
  const question = 'Ein geplanter Termin passt nicht mehr in die geänderte Reihe. '
    + 'Thema und Notizen dieses Termins werden gelöscht. Trotzdem speichern?';
  assert.deepEqual(result.moved, { questions: [], open: false, planned: movedPlan });
  assert.deepEqual(result.declined, { questions: [question], open: true, planned: movedPlan });
  assert.deepEqual(result.accepted, { questions: [question], open: false, planned: movedPlan.slice(0, 2) });
});
