import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

test('text dragged onto the seat plan keeps every learner in place', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate(openSeatplanGradesPage);
  const result = await evaluate(async () => {
    const page = window.seatplanPage;
    const courseId = await page.createCourse('Kurs A', ['Alma', 'Ben'], ['5-5', '5-6', '5-7']);
    page.setTab('seatplan');
    await page.openCourse(courseId);
    await page.waitFor('The plan is not shown', () => page.seatName('5-5') === 'Alma');
    const names = () => ['5-5', '5-6', '5-7'].map(page.seatName);
    const isActive = (id) => page.seat(id).classList.contains('active');
    const dropText = (id, text) => {
      const dataTransfer = new page.view.DataTransfer();
      dataTransfer.setData('text/plain', text);
      for (const type of ['dragover', 'drop']) {
        page.seat(id).dispatchEvent(new page.view.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
      }
    };
    dropText('5-5', 'Markierter Text');
    dropText('5-7', 'Markierter Text');
    dropText('6-6', 'SEAT:5-7');
    dropText('7-7', 'TABLE:5-5|5-6');
    const afterText = { names: names(), active: ['5-7', '6-6', '7-7'].map(isActive) };
    await page.moveSeat('5-5', '5-7');
    return { afterText, afterMove: names() };
  });
  assert.deepEqual(result, {
    afterText: { names: ['Alma', 'Ben', ''], active: [true, false, false] },
    afterMove: ['', 'Ben', 'Alma'],
  });
});
