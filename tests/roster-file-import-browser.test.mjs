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

test('Namenslisten ohne Kopfzeile behalten die erste Person', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async (rosters) => {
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
    for (const [key, content] of Object.entries(rosters)) {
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

    const frame = document.createElement('iframe');
    frame.src = '/src/modules/seatplan/app.html';
    frame.style.cssText = 'width:1200px;height:800px';
    document.body.append(frame);
    const input = await waitFor(() => frame.contentDocument?.querySelector('#app #csv'), 'Seat plan did not load');
    await wait(300);
    selectFile(input, rosters.headerless, 'headerless.csv', 'text/csv');
    await waitFor(() => frame.contentDocument.querySelectorAll('#unseated [data-sid]').length > 0, 'Seat plan roster missing');
    const seatplanNames = [...frame.contentDocument.querySelectorAll('#unseated [data-sid]')].map((node) => node.textContent.trim());
    return { planStatus, imported, seatplanNames };
  }, ROSTERS);

  assert.equal(result.planStatus, 'Lerngruppe');
  assert.deepEqual(result.imported, {
    headerless: ['Anna Adler', 'Ben Berg', 'Cara Claus'],
    headerlessNumbered: ['Anna Adler', 'Ben Berg'],
    headerlessTemplate: ['Anna Adler', 'Ben Berg'],
    header: ['Anna Adler', 'Ben Berg'],
    combinedHeader: result.imported.combinedHeader,
  });
  assert.equal(result.imported.combinedHeader.length, 1);
  assert.equal(result.seatplanNames.length, 3);
  assert.ok(result.seatplanNames.some((name) => name.includes('Anna')), result.seatplanNames.join(' | '));
});
