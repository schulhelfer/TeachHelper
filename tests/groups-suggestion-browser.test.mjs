import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('der Gruppenvorschlag erhält Sperren, verteilt alle Lernenden und beachtet die Mindestgröße', { timeout: 90000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const html = await fetch('/index.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    document.body.replaceChildren(...fixture.body.childNodes);
    const { mountGroups } = await import('/src/modules/groups/app.js');
    const nativeSetTimeout = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => nativeSetTimeout(callback, Math.min(delay || 0, 1), ...args);
    window.requestAnimationFrame = (callback) => nativeSetTimeout(() => callback(performance.now()), 0);
    const pause = (delay) => new Promise((resolve) => nativeSetTimeout(resolve, delay));
    let students = [];
    const messages = [];
    const groups = mountGroups({
      doc: document,
      view: window,
      getStudents: () => students,
      showMessage: (message) => messages.push(message),
    });
    const studentId = (index) => String(index + 1).padStart(2, '0');
    const createStudents = (count, describe = () => ({})) => Array.from({ length: count }, (_, index) => ({
      id: studentId(index),
      first: `Vorname ${index + 1}`,
      last: `Nachname ${index + 1}`,
      buddies: [],
      foes: [],
      performanceFlair: '',
      ...describe(index),
    }));
    const fullGrid = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3'];
    const suggest = async (nextStudents, plan) => {
      students = nextStudents;
      messages.length = 0;
      groups.restorePlanState({
        grid: { rows: 3, cols: 3 },
        activeSeats: fullGrid,
        lockedSeats: [],
        seats: {},
        seatTopics: {},
        performanceFlairCount: 4,
        minGroupSize: 2,
        maxGroupSize: 4,
        ...plan,
      });
      document.getElementById('group-suggest').click();
      await pause(20);
      while (groups.isSuggesting()) await pause(10);
      const { seats, lockedSeats, seatTopics, activeSeats } = groups.getPlanState();
      return {
        seats,
        lockedSeats,
        seatTopics,
        activeSeats,
        placed: Object.values(seats).flat().sort(),
        sizes: Object.values(seats).map((members) => members.length),
        messages: [...messages],
      };
    };
    const locked = await suggest(createStudents(12), {
      lockedSeats: ['3-3'],
      seats: { '3-3': ['01', '02', '03'] },
      seatTopics: { '3-3': 'Festes Thema' },
    });
    const partial = await suggest(createStudents(8), {
      grid: { rows: 1, cols: 2 },
      activeSeats: ['1-1', '1-2'],
      lockedSeats: ['1-1'],
      seats: { '1-1': ['01', '02'] },
    });
    const complete = await suggest(createStudents(3), {
      lockedSeats: ['2-2'],
      seats: { '2-2': ['01', '02', '03'] },
    });
    const mixed = await suggest(createStudents(6, (index) => ({ performanceFlair: index % 2 ? 'A' : 'B' })), {
      lockedSeats: ['3-3'],
      seats: { '3-3': ['01', '02'], '3-1': ['03', '04'] },
    });
    const unclassified = await suggest(createStudents(8, (index) => ({ performanceFlair: index < 2 ? '' : 'A' })), {
      lockedSeats: ['3-3'],
      seats: { '3-3': ['01', '02'] },
    });
    const partnerRuns = [];
    for (let run = 0; run < 8; run += 1) {
      partnerRuns.push(await suggest(createStudents(10, (index) => ({
        buddies: index < 8 ? [index ^ 1, index ^ 2, index ^ 3].map(studentId) : [],
      })), { minGroupSize: 3 }));
    }
    const tooFew = await suggest(createStudents(5), {
      lockedSeats: ['1-1'],
      seats: { '1-1': ['01', '02', '03', '04'] },
    });
    return { locked, partial, complete, mixed, unclassified, partnerRuns, tooFew };
  });

  const ids = (count) => Array.from({ length: count }, (_, index) => String(index + 1).padStart(2, '0'));
  assert.deepEqual(result.locked.lockedSeats, ['3-3']);
  assert.deepEqual(result.locked.seats['3-3'], ['01', '02', '03']);
  assert.equal(result.locked.seatTopics['3-3'], 'Festes Thema');
  assert.deepEqual(result.locked.placed, ids(12));
  assert.equal(result.locked.activeSeats.length, 4);
  assert.ok(result.locked.sizes.every((size) => size >= 2 && size <= 4), result.locked.sizes.join('/'));

  assert.deepEqual(result.partial.seats['1-1'], ['01', '02']);
  assert.deepEqual(result.partial.placed, ids(8));
  assert.deepEqual(result.partial.messages, []);

  assert.deepEqual(result.complete.seats['2-2'], ['01', '02', '03']);
  assert.deepEqual(result.complete.messages, ['Alle Lernenden sind bereits in gesperrten Gruppen.']);

  assert.deepEqual(result.mixed.seats['3-1'], ['03', '04']);
  assert.equal(result.mixed.activeSeats.length, 9);
  assert.match(result.mixed.messages[0], /^Gruppe 9 mischt Leistungsstufen/);

  assert.deepEqual(result.unclassified.seats['3-3'], ['01', '02']);
  assert.deepEqual(result.unclassified.placed, ids(8));

  for (const run of result.partnerRuns) {
    assert.deepEqual(run.placed, ids(10));
    assert.ok(run.sizes.every((size) => size >= 3 && size <= 4), run.sizes.join('/'));
  }

  assert.deepEqual(result.tooFew.placed, ids(5));
  assert.deepEqual(result.tooFew.messages, ['Die Mindestgröße 2 lässt sich nicht für alle Gruppen einhalten.']);
});
