import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('im Vollbild füllen die Sitzplätze dauerhaft die Fläche unter der Notenleiste', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1200, height: 800 } });
  const result = await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.width = '1100';
    frame.height = '700';
    frame.src = '/src/modules/seatplan/app.html';
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;
    const { contentDocument: doc, contentWindow: view } = frame;
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const plan = {
      grid: { rows: 10, cols: 7 },
      csvName: 'Testgruppe',
      students: [{ id: '1', first: 'Lernperson A' }, { id: '2', first: 'Lernperson B' }],
      seats: { '2-1': '1', '2-2': '2' },
      activeSeats: ['2-1', '2-2'],
    };
    const transfer = new view.DataTransfer();
    transfer.items.add(new view.File([JSON.stringify(plan)], 'testgruppe.json'));
    const input = doc.querySelector('#import-plan-file');
    input.files = transfer.files;
    input.dispatchEvent(new view.Event('change'));
    for (let attempt = 0; attempt < 200 && doc.querySelectorAll('#grid .seat').length < 70; attempt += 1) await pause(16);
    doc.querySelector('#course-grade-overlay').hidden = false;

    const measure = () => {
      const grid = doc.querySelector('#grid').getBoundingClientRect();
      return {
        seatHeight: doc.querySelector('#grid .seat').getBoundingClientRect().height,
        freeSpace: view.innerHeight - grid.bottom,
      };
    };
    const setFullscreen = async (collapsed) => {
      view.postMessage({
        type: 'classroom:seatplan-shell-layout',
        detail: { collapsed, activeTab: 'seatplan' },
      }, window.location.origin);
      await pause(200);
      const first = measure();
      await pause(600);
      return { first, settled: measure() };
    };
    return { fullscreen: await setFullscreen(true), windowed: await setFullscreen(false), again: await setFullscreen(true) };
  });
  if (process.env.SEATPLAN_SCREENSHOT) {
    await writeFile(process.env.SEATPLAN_SCREENSHOT, Buffer.from(await evaluate.captureScreenshot(), 'base64'));
  }

  for (const [state, { first, settled }] of Object.entries(result)) {
    assert.ok(settled.seatHeight > 35, `${state}: ${JSON.stringify(settled)}`);
    assert.ok(Math.abs(settled.seatHeight - first.seatHeight) < 1, `${state}: ${JSON.stringify({ first, settled })}`);
    assert.ok(settled.freeSpace >= -1 && settled.freeSpace < 40, `${state}: ${JSON.stringify(settled)}`);
  }
});
