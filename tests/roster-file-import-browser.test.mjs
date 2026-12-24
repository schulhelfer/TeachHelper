import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const ROSTERS = {
  headerless: 'Adler;Anna\nBerg;Ben\nClaus;Cara',
  headerlessNumbered: '1;Adler;Anna\n2;Berg;Ben',
  headerlessTemplate: ';Adler;Anna\n;Berg;Ben',
  header: 'Nachname;Vorname\nAdler;Anna\nBerg;Ben',
  combinedHeader: 'Schüler/in;Klasse\nAdler, Anna;7a',
};
const WINDOWS_ROSTER = [...Buffer.from('Nachname;Vorname\nMüßig;Jörg', 'latin1')];

test('Namenslisten behalten alle Personen und Umlaute und lassen sich erneut importieren', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async ({ rosters, windowsRoster }) => {
    const wait = (delay) => new Promise((resolve) => window.setTimeout(resolve, delay));
    const waitFor = async (read, label) => {
      const deadline = performance.now() + 10000;
      while (!read()) {
        if (performance.now() > deadline) throw new Error(label);
        await wait(20);
      }
      return read();
    };
    const html = await fetch('/index.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    document.body.replaceChildren(...fixture.body.childNodes);
    await import('/src/main.js?roster-file-import');
    document.getElementById('tab-groups').click();
    await wait(450);
    const selectFile = (input, content, name, type) => {
      const transfer = new input.ownerDocument.defaultView.DataTransfer();
      transfer.items.add(new input.ownerDocument.defaultView.File([content], name, { type }));
      input.files = transfer.files;
      input.dispatchEvent(new input.ownerDocument.defaultView.Event('change', { bubbles: true }));
    };
    const toasts = () => [...document.querySelectorAll('#toast-stack .toast-body')].map((node) => node.textContent);
    const status = () => document.getElementById('csv-status').textContent;

    selectFile(document.getElementById('import-plan-file'), JSON.stringify({
      version: 1,
      grid: { rows: 1, cols: 1 },
      activeSeats: ['1-1'],
      students: [{ id: '01', first: 'Anna', last: 'Adler' }],
    }), 'Lerngruppe.json', 'application/json');
    await waitFor(() => document.querySelectorAll('#unseated [data-sid]').length === 1, 'Plan was not imported');
    await wait(50);
    const planStatus = status();

    const imported = {};
    const contents = Object.entries({ ...rosters, windows: new Uint8Array(windowsRoster) });
    for (const [key, content] of contents) {
      const previousToasts = toasts().length;
      selectFile(document.getElementById('csv'), content, `${key}.csv`, 'text/csv');
      await waitFor(() => status() === key, `CSV was not imported: ${key}`);
      await waitFor(() => toasts().length !== previousToasts || toasts().length > 0, `No message: ${key}`);
      await wait(30);
      document.getElementById('group-seat-preferences').click();
      await wait(0);
      imported[key] = [...document.querySelectorAll('#preferences-tbody .name-cell')].map((node) => node.textContent);
      document.getElementById('preferences-cancel').click();
    }
    const shellFileCanBeChosenAgain = document.getElementById('csv').value === '';

    const frame = document.createElement('iframe');
    frame.src = '/src/modules/seatplan/app.html';
    frame.style.cssText = 'width:1200px;height:800px';
    document.body.append(frame);
    const input = await waitFor(() => frame.contentDocument?.querySelector('#app #csv'), 'Seat plan did not load');
    await wait(300);
    const readSeatplanRoster = async (content, expectedCount) => {
      selectFile(input, content, 'Sitzplanliste.csv', 'text/csv');
      const nodes = () => [...frame.contentDocument.querySelectorAll('#unseated [data-sid]')];
      await waitFor(() => nodes().length === expectedCount, 'Seat plan roster missing');
      await wait(30);
      return nodes().map((node) => node.textContent.trim());
    };
    const seatplanNames = await readSeatplanRoster(rosters.headerless, 3);
    const seatplanLabel = frame.contentDocument.getElementById('csv-status').textContent;
    const seatplanWindowsNames = await readSeatplanRoster(new Uint8Array(windowsRoster), 1);
    return {
      planStatus, imported, shellFileCanBeChosenAgain, seatplanNames, seatplanLabel, seatplanWindowsNames,
      seatplanFileCanBeChosenAgain: input.value === '',
    };
  }, { rosters: ROSTERS, windowsRoster: WINDOWS_ROSTER });

  assert.equal(result.planStatus, 'Lerngruppe');
  assert.deepEqual(result.imported, {
    headerless: ['Anna Adler', 'Ben Berg', 'Cara Claus'],
    headerlessNumbered: ['Anna Adler', 'Ben Berg'],
    headerlessTemplate: ['Anna Adler', 'Ben Berg'],
    header: ['Anna Adler', 'Ben Berg'],
    combinedHeader: ['Anna Adler'],
    windows: ['Jörg Müßig'],
  });
  assert.equal(result.seatplanNames.length, 3);
  assert.ok(result.seatplanNames.some((name) => name.includes('Anna')), result.seatplanNames.join(' | '));
  assert.equal(result.seatplanLabel, 'Sitzplanliste');
  assert.match(result.seatplanWindowsNames[0], /Jörg/);
  assert.ok(result.shellFileCanBeChosenAgain && result.seatplanFileCanBeChosenAgain);
});
