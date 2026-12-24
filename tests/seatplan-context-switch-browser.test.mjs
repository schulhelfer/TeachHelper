import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

async function reopenFromPlanning({ target, answer }) {
  const { page, courseId, otherCourseId } = window.contextSwitch;
  page.setTab('seatplan');
  await page.openCourse(courseId);
  if (page.openDialogs().includes('course-switch-dialog')) page.seatplan.querySelector('#course-switch-dialog-discard').click();
  await page.waitFor('Course plan was not loaded', () => page.seatName('1-1') === 'Lernperson A');
  const plansBefore = page.seatplan.querySelectorAll('.course-seatplan-item').length;
  await page.moveSeat('1-1', '1-3');
  page.setTab('planning');
  await page.wait(30);
  page.setTab('seatplan');
  await page.openCourse(target === 'own' ? courseId : otherCourseId);
  await page.wait(80);
  const question = page.openDialogs();
  if (answer) {
    page.seatplan.querySelector(`#course-switch-dialog-${answer}`).click();
    await page.wait(250);
  }
  const { gradeSeatPlans } = await page.operations.getGradeCourseStateSnapshot(courseId);
  const result = {
    question,
    shown: page.seatName('1-3') || page.seatplan.querySelector('#unseated').textContent.trim(),
    openDialogs: page.openDialogs(),
    savedPlans: gradeSeatPlans.length - plansBefore,
  };
  if (answer === 'cancel' || !answer) {
    page.seatplan.querySelector('#export-plan').click();
    page.seatplan.querySelector('#course-save-dialog-grades').click();
    await page.wait(250);
  }
  return result;
}

test('Ungespeicherte Sitzplanänderungen überstehen das Öffnen aus der Planung', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1400, height: 1000 } });
  await evaluate(openSeatplanGradesPage);
  await evaluate(async () => {
    const page = window.seatplanPage;
    window.contextSwitch = {
      page,
      courseId: await page.createCourse('Testkurs A', ['Lernperson A', 'Lernperson B'], ['1-1', '1-2', '1-3']),
      otherCourseId: await page.createCourse('Testkurs B', ['Lernperson C'], ['2-1']),
    };
  });
  const run = (options) => evaluate(reopenFromPlanning, options);

  assert.deepEqual(await run({ target: 'own' }), { question: [], shown: 'Lernperson A', openDialogs: [], savedPlans: 0 });
  assert.deepEqual(await run({ target: 'other', answer: 'cancel' }), {
    question: ['course-switch-dialog'], shown: 'Lernperson A', openDialogs: [], savedPlans: 0,
  });
  const discarded = await run({ target: 'other', answer: 'discard' });
  assert.deepEqual([discarded.question, discarded.savedPlans, discarded.openDialogs], [['course-switch-dialog'], 0, []]);
  assert.notEqual(discarded.shown, 'Lernperson A');
  const saved = await run({ target: 'other', answer: 'save' });
  assert.deepEqual([saved.question, saved.savedPlans, saved.openDialogs], [['course-switch-dialog'], 1, []]);
  assert.notEqual(saved.shown, 'Lernperson A');
});
