import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('der Vollbildmodus blendet individuelle Scores aus und erhält die manuelle Einstellung', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1200, height: 800 } });
  const result = await evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.width = '1100';
    frame.height = '700';
    frame.src = '/src/modules/seatplan/app.html';
    const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;
    const { contentDocument: doc, contentWindow: view } = frame;
    const waitFor = async (message, condition) => {
      const deadline = performance.now() + 5000;
      while (!condition()) {
        if (performance.now() > deadline) throw new Error(message);
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    };

    const plan = {
      grid: { rows: 3, cols: 3 },
      csvName: 'Testgruppe',
      students: [
        { id: '1', first: 'Lernperson A', buddies: ['2'] },
        { id: '2', first: 'Lernperson B' },
      ],
      seats: { '2-1': '1', '2-2': '2', '1-1': 'TEACHER' },
      activeSeats: ['2-1', '2-2'],
    };
    const transfer = new view.DataTransfer();
    transfer.items.add(new view.File([JSON.stringify(plan)], 'testgruppe.json'));
    const input = doc.querySelector('#import-plan-file');
    input.files = transfer.files;
    input.dispatchEvent(new view.Event('change'));
    await waitFor('Scores wurden nicht erzeugt', () => doc.querySelectorAll('#grid .seat-score').length === 2);

    const isVisible = element => element.getClientRects().length > 0;
    const readVisibility = () => ({
      seats: [...doc.querySelectorAll('#grid .seat-score')].map(isVisible),
      total: isVisible(doc.querySelector('#sidebar-score')),
    });
    const setFullscreen = async (collapsed) => {
      view.postMessage({
        type: 'classroom:seatplan-shell-layout',
        detail: { collapsed, activeTab: 'seatplan' },
      }, window.location.origin);
      await waitFor('Layout wurde nicht übernommen', () =>
        doc.documentElement.dataset.shellCollapsed === String(collapsed));
      return readVisibility();
    };

    const initial = readVisibility();
    const fullscreen = await setFullscreen(true);
    const restored = await setFullscreen(false);
    doc.querySelector('#toggle-seat-scores').click();
    const manuallyHidden = readVisibility();
    await setFullscreen(true);
    const stillHidden = await setFullscreen(false);
    return { initial, fullscreen, restored, manuallyHidden, stillHidden };
  });

  const visible = { seats: [true, true], total: true };
  const hidden = { seats: [false, false], total: true };
  assert.deepEqual(result, {
    initial: visible,
    fullscreen: hidden,
    restored: visible,
    manuallyHidden: hidden,
    stillHidden: hidden,
  });
});
