import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

async function openSeatplan() {
  const frame = document.createElement('iframe');
  frame.width = '1200';
  frame.height = '900';
  frame.src = '/src/modules/seatplan/app.html';
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const { contentDocument: seatplan, contentWindow: view } = frame;
  const realNow = view.performance.now.bind(view.performance);
  view.performance.now = () => realNow() * 8;
  window.suggestFor = async (plan) => {
    const input = seatplan.querySelector('#import-plan-file');
    const transfer = new view.DataTransfer();
    transfer.items.add(new view.File([JSON.stringify(plan)], 'plan.json'));
    input.files = transfer.files;
    input.dispatchEvent(new view.Event('change'));
    while (input.files.length) await new Promise((resolve) => setTimeout(resolve, 16));
    const progress = seatplan.querySelector('#suggest-progress');
    seatplan.querySelector('#suggest').click();
    const started = progress.classList.contains('active');
    while (progress.classList.contains('active') && !progress.classList.contains('fade-out')) {
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
    return {
      started,
      seats: Object.fromEntries([...seatplan.querySelectorAll('#grid .seat.active')]
        .map((seat) => [seat.dataset.seat, seat.querySelector('[data-sid]')?.dataset.sid ?? null])),
      messages: seatplan.body.innerText,
    };
  };
}

const grid = { rows: 4, cols: 6 };

async function suggest(t, plan) {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1300, height: 1000 } });
  await evaluate(openSeatplan);
  return evaluate((value) => window.suggestFor(value), { grid, ...plan });
}

test('Vorschlag ohne freien Platz behält den voll besetzten Plan', { timeout: 60000 }, async (t) => {
  const result = await suggest(t, {
    students: [{ id: 'a', first: 'Person A' }, { id: 'b', first: 'Person B' }, { id: 'c', first: 'Person C' }],
    seats: { '4-1': 'TEACHER', '1-1': 'a', '1-2': 'b' },
    activeSeats: [],
  });
  assert.deepEqual(result.seats, { '1-1': 'a', '1-2': 'b', '4-1': 'TEACHER' });
  assert.match(result.messages, /Keine freien aktiven Plätze verfügbar\./);
  assert.equal(result.started, false);
});

test('Vorschlag verschiebt keine Personen, die schon einen Platz haben', { timeout: 60000 }, async (t) => {
  const result = await suggest(t, {
    students: [{ id: 'a', first: 'Person A', foes: ['b'] }, { id: 'b', first: 'Person B', foes: ['a'] }, { id: 'c', first: 'Person C' }],
    seats: { '1-1': 'a', '1-2': 'b' },
    activeSeats: ['1-6', '4-1', '4-6'],
  });
  assert.equal(result.started, true);
  assert.deepEqual([result.seats['1-1'], result.seats['1-2']], ['a', 'b']);
  assert.deepEqual(['1-6', '4-1', '4-6'].map((id) => result.seats[id]).filter(Boolean), ['c']);
});
