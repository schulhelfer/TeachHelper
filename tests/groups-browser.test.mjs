import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

async function bootGroups(evaluate, suffix, { touch = false } = {}) {
  return evaluate(async ({ token, touchEnabled }) => {
    if (touchEnabled) {
      Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 1 });
    }
    const html = await fetch('/index.html').then(response => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    document.body.replaceChildren(...fixture.body.childNodes);
    await import(`/src/main.js?groups-browser=${token}`);
    document.getElementById('tab-groups').click();
    await new Promise(done => window.setTimeout(done, 450));
    return document.getElementById('app').classList.contains('app-tab-groups');
  }, { token: suffix, touchEnabled: touch });
}

test('Groups preserves CSV sharing, sizing, group metadata, and drag interactions', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  assert.equal(await bootGroups(evaluate, `interaction-${Date.now()}`), true);
  const result = await evaluate(async () => {
    const wait = (delay = 0) => new Promise(done => window.setTimeout(done, delay));
    const csv = [
      ';Nachname;Vorname',
      ';Adler;Anna',
      ';Berg;Ben',
      ';Claus;Cara',
      ';Dorf;Dino',
    ].join('\n');
    const input = document.getElementById('csv');
    const transfer = new DataTransfer();
    transfer.items.add(new File([csv], 'Klasse 7a.csv', { type: 'text/csv' }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(80);

    const max = document.getElementById('max-group-size');
    max.value = '2';
    max.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(80);

    const initialGroupCount = document.querySelectorAll('#groups-grid .seat').length;
    document.querySelector('#groups-grid .seat-placeholder').dispatchEvent(new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'Enter',
    }));
    await wait(50);
    const addedGroupCount = document.querySelectorAll('#groups-grid .seat').length;
    [...document.querySelectorAll('#groups-grid .seat')].at(-1).querySelector('.seat-delete-button').click();
    await wait(280);
    const deletedGroupCount = document.querySelectorAll('#groups-grid .seat').length;

    const firstSeat = document.querySelector('#groups-grid .seat');
    const secondSeat = document.querySelectorAll('#groups-grid .seat')[1];
    const drag = async (source, target) => {
      const dragData = new DataTransfer();
      source.dispatchEvent(new DragEvent('dragstart', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dragData,
      }));
      target.dispatchEvent(new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer: dragData,
      }));
      await wait(40);
    };
    await drag(document.querySelector('#unseated [data-sid="01"]'), firstSeat);
    await drag(document.querySelector('#unseated [data-sid="02"]'), firstSeat);
    await drag(document.querySelector('#unseated [data-sid="03"]'), firstSeat);
    const capacityRejected = [...firstSeat.querySelectorAll('.seat-chip')].map(node => node.dataset.sid);
    await drag(document.querySelector('#unseated [data-sid="03"]'), secondSeat);
    await drag(firstSeat.querySelector('[data-sid="01"]'), secondSeat.querySelector('[data-sid="03"]'));

    const topic = firstSeat.querySelector('.seat-topic');
    topic.value = 'Recherche';
    topic.dispatchEvent(new Event('input', { bubbles: true }));
    firstSeat.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await wait(30);

    const beforePicker = {
      status: document.getElementById('csv-status').textContent,
      groups: document.querySelectorAll('#groups-grid .seat').length,
      unseated: document.querySelectorAll('#unseated .student').length,
      seatMembers: [...document.querySelectorAll('#groups-grid .seat')].map(seat => (
        [...seat.querySelectorAll('.seat-chip')].map(node => node.dataset.sid)
      )),
      topic: topic.value,
      locked: firstSeat.classList.contains('locked'),
      layoutScale: document.getElementById('groups-grid').style.getPropertyValue('--group-fit-scale'),
      initialGroupCount,
      addedGroupCount,
      deletedGroupCount,
      capacityRejected,
    };

    document.getElementById('tab-random-picker').click();
    await wait(450);
    document.getElementById('group-seat-preferences').click();
    await Promise.resolve();
    const pickerRows = document.querySelectorAll('#preferences-tbody tr').length;
    document.getElementById('preferences-cancel').click();
    return {
      beforePicker,
      pickerRows,
      pickerNames: [...document.querySelectorAll('[data-random-slot]')].map(node => node.textContent),
    };
  });

  assert.deepEqual(result.beforePicker, {
    status: 'Klasse 7a',
    groups: 2,
    unseated: 1,
    seatMembers: [['03', '02'], ['01']],
    topic: 'Recherche',
    locked: true,
    layoutScale: result.beforePicker.layoutScale,
    initialGroupCount: 2,
    addedGroupCount: 3,
    deletedGroupCount: 2,
    capacityRejected: ['01', '02'],
  });
  assert.ok(Number.parseFloat(result.beforePicker.layoutScale) > 0);
  assert.equal(result.pickerRows, 4);
  assert.ok(result.pickerNames.includes('Anna Adler'));
});

test('main parses quoted CSV names with BOM, CRLF, delimiters, and escaped quotes', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  assert.equal(await bootGroups(evaluate, `csv-parser-${Date.now()}`), true);
  const result = await evaluate(async () => {
    const csv = [
      '\uFEFFsep=;',
      'Nachname;Vorname',
      '"Meyer;Schmidt";Anna',
      '"O""Neil";Bob',
    ].join('\r\n');
    const input = document.getElementById('csv');
    const transfer = new DataTransfer();
    transfer.items.add(new File([csv], 'Parser-Fall.csv', { type: 'text/csv' }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(done => window.setTimeout(done, 80));
    document.getElementById('group-seat-preferences').click();
    await Promise.resolve();
    return {
      status: document.getElementById('csv-status').textContent,
      names: [...document.querySelectorAll('#preferences-tbody .name-cell')].map(node => node.textContent),
      rows: document.querySelectorAll('#preferences-tbody tr').length,
    };
  });

  assert.deepEqual(result, {
    status: 'Parser-Fall',
    names: ['Anna Meyer;Schmidt', 'Bob O"Neil'],
    rows: 2,
  });
});

test('Groups preserves preferences and the complete shared plan payload', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const saved = [];
    let resolveExport;
    const exportCompleted = new Promise(resolve => { resolveExport = resolve; });
    window.showSaveFilePicker = async () => ({
      async createWritable() {
        return {
          async write(blob) {
            await new Promise(done => window.setTimeout(done, 160));
            saved.push(await blob.text());
          },
          async close() { resolveExport(saved[0]); },
        };
      },
    });
    const html = await fetch('/index.html').then(response => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    document.body.replaceChildren(...fixture.body.childNodes);
    await import(`/src/main.js?groups-browser=roundtrip-${Date.now()}`);
    document.getElementById('tab-groups').click();
    await new Promise(done => window.setTimeout(done, 450));

    const plan = {
      version: 1,
      grid: { rows: 1, cols: 2 },
      activeSeats: ['1-1', '1-2'],
      lockedSeats: ['1-1'],
      seats: { '1-1': ['01', '02'], '1-2': ['03', '04'] },
      seatTopics: { '1-1': 'Quellen', '1-2': 'Präsentation' },
      students: [
        { id: '01', first: 'Anna', last: 'Adler', performanceFlair: 'A', buddies: ['02'], foes: [], randomWeight: 1 },
        { id: '02', first: 'Ben', last: 'Berg', performanceFlair: 'A', buddies: ['01'], foes: [], randomWeight: 2 },
        { id: '03', first: 'Cara', last: 'Claus', performanceFlair: 'B', buddies: [], foes: ['04'], randomWeight: 3 },
        { id: '04', first: 'Dino', last: 'Dorf', performanceFlair: 'B', buddies: [], foes: ['03'], randomWeight: 1 },
      ],
      performanceFlairCount: 4,
      randomPickerAutoDisableSelected: true,
      headers: ['', 'Nachname', 'Vorname'],
      delim: ';',
      csvName: 'Klasse 7a',
      minGroupSize: 2,
      maxGroupSize: 2,
      workOrder: 'Erstellt ein Plakat.',
      workOrderDurationMinutes: 15,
      workOrderStartISO: null,
    };
    const transfer = new DataTransfer();
    transfer.items.add(new File([JSON.stringify(plan)], 'plan.json', { type: 'application/json' }));
    const input = document.getElementById('import-plan-file');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(done => window.setTimeout(done, 120));

    document.getElementById('group-seat-preferences').click();
    await Promise.resolve();
    const preferences = {
      rows: document.querySelectorAll('#preferences-tbody tr').length,
      buddy: document.querySelector('select[data-student-id="01"][data-pref-type="buddy"]')?.value,
      flair: document.querySelector('select[data-student-id="03"][data-preference="performance-flair"]')?.value,
    };
    document.getElementById('preferences-cancel').click();

    document.getElementById('group-export-plan').click();
    await Promise.resolve();
    document.getElementById('shell-action-dialog-confirm').click();
    const exportedText = await new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Groups plan export did not finish within 5 seconds.')), 5000);
      exportCompleted.then(text => {
        window.clearTimeout(timeout);
        resolve(text);
      });
    });
    const exported = JSON.parse(exportedText);

    document.getElementById('tab-work-phase').click();
    await new Promise(done => window.setTimeout(done, 450));
    return {
      inputPlan: plan,
      preferences,
      topics: [...document.querySelectorAll('#groups-grid .seat-topic')].map(node => node.value),
      locked: document.querySelector('#groups-grid .seat')?.classList.contains('locked'),
      exported,
      workOrder: document.getElementById('work-order-text').value,
      duration: document.getElementById('work-order-duration').value,
    };
  });

  assert.deepEqual(result.preferences, { rows: 4, buddy: '02', flair: 'B' });
  assert.deepEqual(result.topics, ['Quellen', 'Präsentation']);
  assert.equal(result.locked, true);
  assert.ok(Number.isFinite(Date.parse(result.exported.generatedAt)));
  assert.deepEqual(
    { ...result.exported, generatedAt: '<generated>' },
    { ...result.inputPlan, randomPickerSpinDurationMs: 1000, generatedAt: '<generated>' },
  );
  assert.equal(result.workOrder, 'Erstellt ein Plakat.');
  assert.equal(result.duration, '15');
});

test('Groups preserves touch movement, suggestion rules, locked assignments, and responsive layout', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  assert.equal(await bootGroups(evaluate, `touch-suggest-${Date.now()}`, { touch: true }), true);
  const result = await evaluate(async () => {
    const wait = (delay = 0) => new Promise(done => window.setTimeout(done, delay));
    const waitFor = async (condition, message) => {
      const deadline = performance.now() + 15000;
      while (!condition()) {
        if (performance.now() >= deadline) throw new Error(message);
        await wait(25);
      }
    };
    const importPlan = async (plan) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(plan)], 'plan.json', { type: 'application/json' }));
      const input = document.getElementById('import-plan-file');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await waitFor(() => input.files.length === 0, 'Group plan import did not finish');
    };

    await importPlan({
      version: 1,
      grid: { rows: 1, cols: 2 },
      activeSeats: ['1-1', '1-2'],
      lockedSeats: [],
      seats: { '1-1': ['01'], '1-2': [] },
      seatTopics: {},
      students: [
        { id: '01', first: 'Anna', last: 'Adler', buddies: [], foes: [], performanceFlair: '', randomWeight: 1 },
        { id: '02', first: 'Ben', last: 'Berg', buddies: [], foes: [], performanceFlair: '', randomWeight: 1 },
      ],
      minGroupSize: 1,
      maxGroupSize: 2,
    });

    const touchSource = document.querySelector('#unseated [data-sid="02"]');
    const touchTarget = document.querySelectorAll('#groups-grid .seat')[1];
    const touch = { identifier: 7, clientX: 20, clientY: 20 };
    const touchList = [touch];
    touchList.item = index => touchList[index] || null;
    const originalElementFromPoint = document.elementFromPoint.bind(document);
    document.elementFromPoint = () => touchTarget;
    const start = new Event('touchstart', { bubbles: true, cancelable: true });
    Object.defineProperty(start, 'touches', { value: touchList });
    touchSource.dispatchEvent(start);
    await wait(120);
    const end = new Event('touchend', { bubbles: true, cancelable: true });
    Object.defineProperty(end, 'changedTouches', { value: touchList });
    touchSource.dispatchEvent(end);
    document.elementFromPoint = originalElementFromPoint;
    await wait(80);
    const touchSeatMembers = [...touchTarget.querySelectorAll('.seat-chip')].map(node => node.dataset.sid);

    await importPlan({
      version: 1,
      grid: { rows: 1, cols: 3 },
      activeSeats: ['1-1', '1-2', '1-3'],
      lockedSeats: ['1-1'],
      seats: { '1-1': ['01', '02'], '1-2': [], '1-3': [] },
      seatTopics: { '1-1': 'Fixiert' },
      students: [
        { id: '01', first: 'Anna', last: 'Adler', performanceFlair: 'A', buddies: ['02'], foes: [], randomWeight: 1 },
        { id: '02', first: 'Ben', last: 'Berg', performanceFlair: 'A', buddies: ['01'], foes: [], randomWeight: 1 },
        { id: '03', first: 'Cara', last: 'Claus', performanceFlair: 'B', buddies: ['04'], foes: ['05'], randomWeight: 1 },
        { id: '04', first: 'Dino', last: 'Dorf', performanceFlair: 'B', buddies: ['03'], foes: ['06'], randomWeight: 1 },
        { id: '05', first: 'Eva', last: 'Eich', performanceFlair: 'C', buddies: ['06'], foes: ['03'], randomWeight: 1 },
        { id: '06', first: 'Finn', last: 'Feld', performanceFlair: 'C', buddies: ['05'], foes: ['04'], randomWeight: 1 },
      ],
      performanceFlairCount: 3,
      minGroupSize: 2,
      maxGroupSize: 2,
    });

    const suggest = document.getElementById('group-suggest');
    suggest.click();
    if (!suggest.hasAttribute('aria-busy')) {
      const message = document.querySelector('#message-stack .message-body, #toast-stack .toast-body')?.textContent;
      throw new Error(message || 'Group suggestion did not start');
    }
    await waitFor(() => !suggest.hasAttribute('aria-busy'), 'Group suggestion did not finish');
    const suggested = [...document.querySelectorAll('#groups-grid .seat')].map(seat => ({
      locked: seat.classList.contains('locked'),
      members: [...seat.querySelectorAll('.seat-chip')].map(node => node.dataset.sid),
    }));
    const suggestionMessage = document.querySelector('#message-stack .message-body')?.textContent;
    const expandedScale = document.getElementById('groups-grid').style.getPropertyValue('--group-fit-scale');
    document.getElementById('toggle-chrome').click();
    await wait(700);
    window.dispatchEvent(new Event('resize'));
    await wait(120);
    const collapsedScale = document.getElementById('groups-grid').style.getPropertyValue('--group-fit-scale');

    return {
      touchSeatMembers,
      suggested,
      suggestionMessage,
      expandedScale,
      collapsedScale,
      collapsed: document.getElementById('app').classList.contains('chrome-collapsed'),
    };
  });

  assert.deepEqual(result.touchSeatMembers, ['02']);
  assert.deepEqual(result.suggested[0], { locked: true, members: ['01', '02'] });
  const freeGroups = result.suggested.slice(1).map(group => group.members.slice().sort()).sort();
  assert.deepEqual(freeGroups, [['03', '04'], ['05', '06']], result.suggestionMessage);
  assert.equal(result.collapsed, true);
  assert.ok(Number.parseFloat(result.expandedScale) > 0);
  assert.ok(Number.parseFloat(result.collapsedScale) > 0);
});

test('Groups keeps performance classes until the conditions are saved and restores saved sizes and members', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  assert.equal(await bootGroups(evaluate, `conditions-${Date.now()}`), true);
  const result = await evaluate(async () => {
    const wait = (delay = 0) => new Promise(done => window.setTimeout(done, delay));
    const importPlan = async (sizes) => {
      const plan = {
        version: 1,
        grid: { rows: 1, cols: 2 },
        activeSeats: ['1-1', '1-2'],
        lockedSeats: [],
        seats: { '1-1': ['01', '02'], '1-2': ['unknown'] },
        seatTopics: {},
        students: ['A', 'D', 'B', 'C', 'A', 'B'].map((performanceFlair, index) => ({
          id: `0${index + 1}`, first: 'Person', last: String(index + 1), performanceFlair, buddies: [], foes: [], randomWeight: 1,
        })),
        performanceFlairCount: 4,
        ...sizes,
      };
      const transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(plan)], 'plan.json', { type: 'application/json' }));
      const input = document.getElementById('import-plan-file');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      while (input.files.length) await wait(10);
      await wait(30);
      return [document.getElementById('min-group-size').value, document.getElementById('max-group-size').value];
    };
    const smallerSizes = await importPlan({ minGroupSize: 1, maxGroupSize: 2 });
    const largerSizes = await importPlan({ minGroupSize: 4, maxGroupSize: 6 });
    const loadedMembers = [...document.querySelectorAll('#groups-grid .seat-chip')].map(node => node.dataset.sid);

    const conditions = () => ({
      count: document.getElementById('performance-flair-count-input').value,
      second: document.querySelector('select[data-student-id="02"][data-preference="performance-flair"]').value,
    });
    const cardClasses = () => [...document.querySelectorAll('#groups-grid .seat-chip-flair')].map(node => node.textContent);
    const change = (node, value) => {
      node.value = value;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const open = () => document.getElementById('group-seat-preferences').click();
    const save = () => document.getElementById('preferences-form').requestSubmit();

    open();
    change(document.getElementById('performance-flair-count-input'), '2');
    const reduced = conditions();
    document.getElementById('preferences-cancel').click();
    open();
    const afterCancel = { ...conditions(), cards: cardClasses() };
    change(document.querySelector('select[data-student-id="02"][data-preference="performance-flair"]'), 'C');
    save();
    const afterSave = cardClasses();
    open();
    change(document.getElementById('performance-flair-count-input'), '2');
    save();
    const afterReducing = cardClasses();
    open();
    return { smallerSizes, largerSizes, loadedMembers, reduced, afterCancel, afterSave, afterReducing, reopened: conditions() };
  });

  assert.deepEqual(result, {
    smallerSizes: ['1', '2'],
    largerSizes: ['4', '6'],
    loadedMembers: ['01', '02'],
    reduced: { count: '2', second: '' },
    afterCancel: { count: '4', second: 'D', cards: ['A', 'D'] },
    afterSave: ['A', 'C'],
    afterReducing: ['A'],
    reopened: { count: '2', second: '' },
  });
});

const mountGroupsFixture = (evaluate) => evaluate(async () => {
  const html = await fetch('/index.html').then(response => response.text());
  const fixture = new DOMParser().parseFromString(html, 'text/html');
  document.body.replaceChildren(...fixture.body.childNodes);
  const { mountGroups } = await import('/src/modules/groups/app.js');
  let students = Array.from({ length: 6 }, (_, index) => ({
    id: `0${index + 1}`, first: `Vorname ${index + 1}`, last: 'Test', buddies: [], foes: [], performanceFlair: '',
  }));
  const groups = mountGroups({ doc: document, view: window, getStudents: () => students });
  window.groupsFixture = {
    groups,
    setStudents: (next) => { students = next; },
    wait: (delay) => new Promise(done => window.setTimeout(done, delay)),
    restore: (seats) => groups.restorePlanState({
      grid: { rows: 2, cols: 2 }, activeSeats: Object.keys(seats), seats, minGroupSize: 2, maxGroupSize: 3,
    }),
    members: () => [...document.querySelectorAll('#groups-grid .seat')].map(seat => (
      [...seat.querySelectorAll('.seat-chip')].map(node => node.dataset.sid)
    )),
    unseated: () => [...document.querySelectorAll('#unseated .student')].map(node => node.dataset.sid),
  };
});

test('dropping a learner on a member of the same group swaps both places', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await mountGroupsFixture(evaluate);
  const result = await evaluate(() => {
    const { restore, members, unseated } = window.groupsFixture;
    restore({ '1-1': ['01', '02', '03'], '1-2': ['04', '05', '06'] });
    const dataTransfer = new DataTransfer();
    const fire = (node, type) => node.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
    fire(document.querySelector('.seat-chip[data-sid="01"]'), 'dragstart');
    fire(document.querySelector('.seat-chip[data-sid="03"]'), 'drop');
    return { members: members(), unseated: unseated() };
  });
  assert.deepEqual(result, { members: [['03', '02', '01'], ['04', '05', '06']], unseated: [] });
});

test('text dragged onto a group never becomes a member', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await mountGroupsFixture(evaluate);
  const result = await evaluate(() => {
    const { restore, members, unseated } = window.groupsFixture;
    restore({ '1-1': ['01', '02'], '1-2': ['04', '05'] });
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'Markierter Text');
    const target = document.querySelector('#groups-grid .seat');
    for (const type of ['dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
    }
    return { members: members(), unseated: unseated(), highlighted: target.classList.contains('drag-over') };
  });
  assert.deepEqual(result, { members: [['01', '02'], ['04', '05']], unseated: ['03', '06'], highlighted: false });
});

test('all groups can be deleted and a suggestion creates new ones', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await mountGroupsFixture(evaluate);
  const result = await evaluate(async () => {
    const { groups, restore, members, unseated, wait } = window.groupsFixture;
    restore({ '1-1': ['01', '02'], '1-2': ['03'] });
    const states = [];
    for (let index = 0; index < 2; index += 1) {
      document.querySelector('#groups-grid .seat-delete-button').click();
      await wait(280);
      states.push([members(), unseated().length]);
    }
    groups.render();
    const afterRender = members();
    document.querySelector('#groups-grid .seat-placeholder').click();
    const added = members();
    document.querySelector('#groups-grid .seat-delete-button').click();
    document.getElementById('group-suggest').click();
    while (groups.isSuggesting()) await wait(20);
    return { states, afterRender, added, suggested: members().flat().sort() };
  });
  assert.deepEqual(result, {
    states: [[[['03']], 5], [[], 6]],
    afterRender: [],
    added: [[]],
    suggested: ['01', '02', '03', '04', '05', '06'],
  });
});

test('a deleted group stays until its animation has ended', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await evaluate.setReducedMotion('no-preference');
  await mountGroupsFixture(evaluate);
  const result = await evaluate(async () => {
    const { restore, members, wait } = window.groupsFixture;
    for (const name of ['shared/controls', 'app/shell', 'shared/theme']) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `/src/${name}.css`;
      document.head.append(link);
      await new Promise((resolve) => { link.onload = resolve; });
    }
    document.getElementById('app').className = 'app app-tab-groups';
    document.getElementById('groups-main-host').hidden = false;
    restore({ '1-1': ['01', '02'], '1-2': ['03'] });
    const seat = document.querySelector('#groups-grid .seat');
    seat.querySelector('.seat-delete-button').click();
    const animations = seat.getAnimations();
    animations.forEach((animation) => animation.pause());
    await wait(400);
    const waits = animations.length > 0 && seat.isConnected;
    animations.forEach((animation) => animation.finish());
    await wait(50);
    return { waits, seatRemoved: !seat.isConnected, members: members() };
  });
  assert.deepEqual(result, { waits: true, seatRemoved: true, members: [['03']] });
});

test('a running suggestion locks the groups and yields to a new roster', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  await mountGroupsFixture(evaluate);
  const result = await evaluate(async () => {
    const { groups, restore, setStudents, members, unseated, wait } = window.groupsFixture;
    document.getElementById('groups-main-host').hidden = false;
    restore({ '1-1': [], '1-2': [] });
    const suggest = document.getElementById('group-suggest');
    const reset = document.getElementById('group-reset-learners');
    const isReachable = () => {
      const button = document.querySelector('#groups-grid .seat-delete-button');
      button.scrollIntoView();
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    };
    const before = [isReachable(), reset.disabled];
    suggest.click();
    await wait(300);
    const during = [isReachable(), reset.disabled, groups.isSuggesting()];
    setStudents([{ id: '91', first: 'Neu', last: 'Eins' }, { id: '92', first: 'Neu', last: 'Zwei' }]);
    groups.handleRosterReplacement({ rebuildCapacity: true });
    const cancelled = [isReachable(), reset.disabled, suggest.disabled, groups.isSuggesting()];
    await wait(700);
    return { before, during, cancelled, members: members().flat(), unseated: unseated() };
  });
  assert.deepEqual(result, {
    before: [true, false],
    during: [false, true, true],
    cancelled: [true, false, false, false],
    members: [],
    unseated: ['91', '92'],
  });
});

test('roster imports keep the running work order and group files reach the seat plan', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  assert.equal(await bootGroups(evaluate, `roster-flow-${Date.now()}`), true);
  const result = await evaluate(async () => {
    const wait = (delay) => new Promise(done => window.setTimeout(done, delay));
    const waitFor = async (condition) => {
      for (let attempt = 0; attempt < 300 && !condition(); attempt += 1) await wait(20);
    };
    const upload = async (id, name, text) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], name));
      const input = document.getElementById(id);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(150);
    };
    const text = document.getElementById('work-order-text');
    text.value = 'Lest Seite 12';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    const duration = document.getElementById('work-order-duration');
    duration.value = '20';
    duration.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('timer-work-order-start').click();
    await upload('csv', '8b.csv', ';Nachname;Vorname\n;Neu;Drei\n;Neu;Vier');
    const workOrder = [text.value, document.getElementById('timer-work-order-start').disabled];

    document.getElementById('tab-seatplan').click();
    const seatplanNames = () => {
      const seatplan = [...document.querySelectorAll('iframe')]
        .map(frame => frame.contentDocument).find(doc => doc?.querySelector('#seatplan-grid, #export-plan') && doc.querySelector('#unseated'));
      return [...(seatplan?.querySelectorAll('#unseated .student') || [])].map(node => node.textContent.trim().split('\n')[0].trim());
    };
    await waitFor(() => seatplanNames().length === 2);
    const imported = seatplanNames();
    await upload('import-plan-file', '7a.json', JSON.stringify({
      version: 1,
      students: ['Eins', 'Zwei', 'Drei'].map((first, index) => ({ id: `0${index + 1}`, first, last: 'Alt' })),
      activeSeats: ['1-1'],
      seats: { '1-1': ['01'] },
      grid: { rows: 1, cols: 1 },
      minGroupSize: 1,
      maxGroupSize: 4,
    }));
    await waitFor(() => seatplanNames().length === 3);
    return {
      workOrder,
      imported,
      loaded: seatplanNames(),
      label: document.getElementById('csv-status').textContent,
      members: [...document.querySelectorAll('#groups-grid .seat-chip')].map(node => node.dataset.sid),
      unseated: [...document.querySelectorAll('#unseated .student')].map(node => node.dataset.sid),
    };
  });
  assert.deepEqual(result, {
    workOrder: ['Lest Seite 12', true],
    imported: ['Drei Neu', 'Vier Neu'],
    loaded: ['Drei Alt', 'Eins Alt', 'Zwei Alt'],
    label: '7a',
    members: ['01'],
    unseated: ['02', '03'],
  });
});
