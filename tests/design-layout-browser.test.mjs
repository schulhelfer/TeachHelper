import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';
import { openSeatplanGradesPage } from './helpers/seatplan-grades-page.mjs';

async function openPreview(t, articleId, stepTitle, viewport) {
  const evaluate = await openDomBrowser(t, { viewport });
  await evaluate(async ({ id, step }) => {
    const waitFor = async (check) => {
      const deadline = performance.now() + 15000;
      while (performance.now() < deadline) {
        if (check()) return;
        await new Promise((done) => setTimeout(done, 50));
      }
      throw new Error('Preview did not become ready');
    };
    const states = [];
    addEventListener('message', ({ data }) => {
      if (data?.type === 'classroom:help-preview-state') states.push(data.detail);
    });
    const shell = document.createElement('iframe');
    shell.id = 'shell';
    shell.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0';
    shell.src = `/index.html?help-preview=${id}`;
    document.body.replaceChildren(shell);
    await waitFor(() => states.some(({ state }) => state === 'ready'));
    shell.contentWindow.postMessage({
      type: 'classroom:help-preview-command',
      detail: { action: 'show-frame', stepTitle: step },
    }, location.origin);
    await waitFor(() => states.some(({ state, stepTitle }) => state === 'frame' && stepTitle === step));
    window.shellDocument = shell.contentDocument;
    window.moduleDocument = (name) => [...shell.contentDocument.querySelectorAll('iframe')]
      .find((frame) => frame.src.includes(`/${name}/`) && frame.getBoundingClientRect().width > 0)?.contentDocument;
    window.waitForLayout = waitFor;
  }, { id: articleId, step: stepTitle });
  return evaluate;
}

describe('module layouts keep their content visible', { concurrency: 4 }, () => {
  test('the work phase countdown fits its card in regular and presentation layout', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'work-phase', 'Arbeitsauftrag eingeben', { width: 1024, height: 768 });
    const measure = () => evaluate(async () => {
      await new Promise((done) => setTimeout(done, 700));
      const value = shellDocument.querySelector('.timer-main-clock .clock-value');
      const range = shellDocument.createRange();
      range.selectNodeContents(value);
      const shell = shellDocument.querySelector('.timer-shell');
      return {
        text: value.textContent.trim(),
        fitsWidth: range.getBoundingClientRect().width <= value.parentElement.clientWidth,
        overflow: shell.scrollHeight - shell.clientHeight,
      };
    });
    for (const [width, height] of [[1024, 768], [1280, 800], [1366, 768], [1440, 900], [1920, 1080]]) {
      await evaluate.setViewport({ width, height });
      assert.deepEqual(await measure(), { text: '00:20:00', fitsWidth: true, overflow: 0 }, `${width}x${height}`);
    }
    await evaluate(() => {
      const app = shellDocument.getElementById('app');
      app.classList.remove('work-order-timer-inactive');
      app.classList.add('chrome-collapsed');
    });
    for (const [width, height] of [[1024, 768], [1366, 768], [1920, 1080]]) {
      await evaluate.setViewport({ width, height });
      assert.deepEqual(await measure(), { text: '00:20:00', fitsWidth: true, overflow: 0 }, `presentation ${width}x${height}`);
    }
  });

  test('timer warnings appear inside the card without covering the countdown', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'work-phase', 'Arbeitsauftrag eingeben', { width: 1280, height: 800 });
    const measure = () => evaluate(async () => {
      await new Promise((done) => setTimeout(done, 700));
      const shell = shellDocument.querySelector('.timer-shell');
      const value = shellDocument.querySelector('.timer-main-clock .clock-value');
      const banner = shellDocument.getElementById('timer-warning-banner');
      banner.className = 'timer-warning-banner';
      banner.hidden = true;
      const heightBefore = shell.scrollHeight;
      banner.hidden = false;
      banner.textContent = 'Zeit abgelaufen';
      banner.className = 'timer-warning-banner visible level-end';
      banner.getAnimations().forEach((animation) => animation.cancel());
      const range = shellDocument.createRange();
      range.selectNodeContents(value);
      const digits = range.getBoundingClientRect();
      const box = banner.getBoundingClientRect();
      const card = shell.getBoundingClientRect();
      return {
        insideCard: box.top >= card.top && box.bottom <= card.bottom && box.left >= card.left && box.right <= card.right,
        coversCountdown: box.top < digits.bottom && box.bottom > digits.top && box.left < digits.right && box.right > digits.left,
        layoutShift: shell.scrollHeight - heightBefore,
      };
    });
    const expected = { insideCard: true, coversCountdown: false, layoutShift: 0 };
    for (const [width, height] of [[1024, 768], [1280, 800], [1366, 768], [1920, 1080]]) {
      await evaluate.setViewport({ width, height });
      assert.deepEqual(await measure(), expected, `${width}x${height}`);
    }
    await evaluate(() => {
      const app = shellDocument.getElementById('app');
      app.classList.remove('work-order-timer-inactive');
      app.classList.add('chrome-collapsed');
    });
    for (const [width, height] of [[1024, 768], [1366, 768], [1920, 1080]]) {
      await evaluate.setViewport({ width, height });
      assert.deepEqual(await measure(), expected, `presentation ${width}x${height}`);
    }
  });

  test('exam suggestion columns never split words', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'nachschreiber-find', 'Vorschläge anzeigen', { width: 1280, height: 800 });
    for (const width of [1000, 1280, 1440]) {
      await evaluate.setViewport({ width, height: 800 });
      const splitWords = await evaluate(async () => {
        await waitForLayout(() => shellDocument.querySelector('.nachschreiber-results tbody tr'));
        const walker = shellDocument.createTreeWalker(shellDocument.querySelector('.nachschreiber-results'), 4);
        const split = [];
        while (walker.nextNode()) {
          for (const match of walker.currentNode.data.matchAll(/\p{L}+/gu)) {
            const range = shellDocument.createRange();
            range.setStart(walker.currentNode, match.index);
            range.setEnd(walker.currentNode, match.index + match[0].length);
            if (new Set([...range.getClientRects()].map(({ top }) => top)).size > 1) split.push(match[0]);
          }
        }
        return split;
      });
      assert.deepEqual(splitWords, [], `${width}px`);
    }
  });

  test('grade structure weights show the unit beside the input', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'grades-structure', 'Notenstruktur festlegen', { width: 1280, height: 800 });
    const fields = await evaluate(async () => {
      const visibleFields = () => [...moduleDocument('grades').querySelectorAll('.course-dialog-weight-field')]
        .filter((field) => field.getBoundingClientRect().width > 0);
      await waitForLayout(() => visibleFields().length > 0);
      return visibleFields().map((field) => {
        const input = field.querySelector('input').getBoundingClientRect();
        const unit = field.querySelector('.course-dialog-weight-unit').getBoundingClientRect();
        return unit.left >= input.right && unit.top < input.bottom && unit.bottom > input.top;
      });
    });
    assert.ok(fields.length > 0);
    assert.ok(fields.every(Boolean));
  });

  test('participant class selects contain their label and arrow', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'grades-start', 'Teilnehmende verwalten', { width: 1280, height: 800 });
    const overflows = await evaluate(async () => {
      const visibleSelects = () => [...moduleDocument('grades').querySelectorAll('.course-dialog-student-class-select')]
        .filter((select) => select.getBoundingClientRect().width > 0);
      await waitForLayout(() => visibleSelects().length > 0);
      return visibleSelects().map((select) => select.scrollWidth - select.clientWidth);
    });
    assert.ok(overflows.length > 0);
    assert.ok(overflows.every((overflow) => overflow <= 0), JSON.stringify(overflows));
  });

  test('the grade entry sidebar reaches the window edge', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'grades-entry', 'Ergebnisse erfassen', { width: 1280, height: 800 });
    const gap = await evaluate(async () => {
      const doc = moduleDocument('grades');
      await waitForLayout(() => doc.querySelector('.grades-entry-config')?.getBoundingClientRect().width > 0);
      return doc.defaultView.innerHeight - doc.querySelector('.grades-entry-config').getBoundingClientRect().bottom;
    });
    assert.ok(Math.abs(gap) < 1, `gap: ${gap}`);
  });

  test('long course names and grading actions fit the narrow seating plan', { timeout: 60000 }, async (t) => {
    const evaluate = await openDomBrowser(t, { viewport: { width: 768, height: 900 } });
    await evaluate(openSeatplanGradesPage);
    const result = await evaluate(async () => {
      const page = window.seatplanPage;
      const name = 'Biologie 8a – Naturwissenschaftlicher Schwerpunkt mit Exkursionen und Laborübungen';
      const courseId = await page.createCourse(name, ['Lea', 'Tom'], ['1-1', '1-2']);
      page.planning.createSlot(courseId, 1, 1, 1);
      const lesson = page.planning.listLessons().find((item) => item.courseId === courseId && !item.canceled);
      page.setTab('seatplan');
      page.view.frameElement.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0';
      await page.openCourse(courseId, lesson);
      const doc = page.seatplan;
      const bar = doc.querySelector('#course-grade-overlay');
      await page.waitFor('Grade entry did not open', () => !bar.hidden);
      const label = doc.querySelector('#bound-course .course-name');
      const actions = [...bar.querySelectorAll('button:not([hidden])')];
      const rect = bar.getBoundingClientRect();
      return {
        course: label.textContent === name && label.clientWidth > 0 && label.scrollWidth > label.clientWidth,
        fits: actions.length > 0 && actions.every((action) => {
          const bounds = action.getBoundingClientRect();
          return bounds.width > 0 && bounds.left >= rect.left && bounds.right <= Math.min(rect.right, page.view.innerWidth);
        }),
      };
    });
    assert.deepEqual(result, { course: true, fits: true });
  });

  test('seat names fit their seats and the narrow layout stays flush', { timeout: 60000 }, async (t) => {
    const evaluate = await openPreview(t, 'seatplan-create', 'Raumform auswählen', { width: 1280, height: 800 });
    for (const width of [900, 1100, 1280]) {
      await evaluate.setViewport({ width, height: 800 });
      const result = await evaluate(async () => {
        await new Promise((done) => setTimeout(done, 700));
        const lines = [...moduleDocument('seatplan').querySelectorAll('.seat-name-line')];
        const main = shellDocument.querySelector('.main');
        return {
          hasNames: lines.length > 0,
          clipped: lines.filter((line) => line.scrollWidth > line.clientWidth).length,
          radius: shellDocument.defaultView.getComputedStyle(main).borderTopLeftRadius,
        };
      });
      assert.deepEqual(result, { hasNames: true, clipped: 0, radius: '0px' }, `${width}px`);
    }
  });
});
