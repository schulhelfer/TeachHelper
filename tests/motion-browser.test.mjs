import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const PAGES = {
  shell: '/index.html',
  planning: '/src/modules/planning/app.html',
  grades: '/src/modules/grades/app.html',
  seatplan: '/src/modules/seatplan/app.html',
  'name-learning': '/src/modules/name-learning/app.html',
  qr: '/src/modules/qr/app.html',
};

async function mountPage(evaluate, path) {
  await evaluate(async (pagePath) => {
    const source = await fetch(pagePath).then((response) => response.text());
    const page = new DOMParser().parseFromString(source, 'text/html');
    page.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...page.body.childNodes);
    document.head.querySelectorAll('link').forEach((link) => link.remove());
    const links = [...page.querySelectorAll('link[rel="stylesheet"]')].map((sourceLink) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL(sourceLink.getAttribute('href'), new URL(pagePath, location.origin)).href;
      return link;
    });
    const loaded = Promise.all(links.map((link) => new Promise((resolve, reject) => {
      link.onload = resolve;
      link.onerror = reject;
    })));
    document.head.append(...links);
    await loaded;
    window.motionPage = {
      frame: () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      settle: (element) => Promise.allSettled(element.getAnimations({ subtree: true }).map((animation) => animation.finished)),
      fades: (element) => element.getAnimations().some((animation) => animation.transitionProperty === 'opacity'),
      addDialog: () => {
        const dialog = document.createElement('dialog');
        dialog.className = 'app-dialog';
        dialog.innerHTML = '<form method="dialog"><h2 class="dialog-title">Titel</h2><button>Schließen</button></form>';
        document.body.append(dialog);
        return dialog;
      },
    };
  }, path);
}

test('dialogs, pulses and durations move alike in the shell and in every module', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1100, height: 760 } });
  await evaluate.setReducedMotion('no-preference');
  const durations = new Map();
  for (const [name, path] of Object.entries(PAGES)) {
    await mountPage(evaluate, path);
    const observed = await evaluate(async () => {
      const { frame, settle, fades, addDialog } = window.motionPage;
      const { readMotionDuration } = await import('/src/shared/motion.js');
      const dialog = addDialog();
      dialog.showModal();
      await frame();
      const fadesIn = fades(dialog);
      await settle(dialog);
      const open = dialog.getBoundingClientRect();
      const center = [open.x + open.width / 2, open.y + open.height / 2];
      const covers = dialog.contains(document.elementFromPoint(...center));
      const opacity = getComputedStyle(dialog).opacity;

      dialog.close();
      await frame();
      const closing = dialog.getBoundingClientRect();
      const fadesOut = fades(dialog) && getComputedStyle(dialog).display !== 'none';
      const staysInPlace = Math.abs(closing.x - open.x) < 1 && Math.abs(closing.y - open.y) < 8
        && Math.abs(closing.width - open.width) < 1 && Math.abs(closing.height - open.height) < 1;
      const releasesPage = !dialog.contains(document.elementFromPoint(...center));
      await settle(dialog);

      const button = document.createElement('button');
      button.className = 'attention-pulse';
      document.body.append(button);
      return {
        behavior: {
          fadesIn, covers, opacity, fadesOut, staysInPlace, releasesPage,
          closed: getComputedStyle(dialog).display,
          pulses: button.getAnimations().some((animation) => animation.playState === 'running'),
        },
        durations: ['fast', 'medium', 'slow', 'effect'].map((speed) => readMotionDuration(`--motion-${speed}`)),
      };
    });
    assert.deepEqual(observed.behavior, {
      fadesIn: true, covers: true, opacity: '1', fadesOut: true, staysInPlace: true, releasesPage: true,
      closed: 'none', pulses: true,
    }, name);
    assert.ok(observed.durations.every((duration, index) => duration > (observed.durations[index - 1] ?? 0)), name);
    durations.set(name, observed.durations);
  }
  for (const [name, values] of durations) assert.deepEqual(values, durations.get('shell'), name);
});

test('menus and tooltips fade in and menus disappear at once', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1100, height: 760 } });
  await evaluate.setReducedMotion('no-preference');
  await mountPage(evaluate, PAGES.planning);
  const observed = await evaluate(async () => {
    const { frame, settle, fades } = window.motionPage;
    const menu = document.getElementById('app-context-menu');
    menu.innerHTML = '<button type="button" class="context-item">Eintrag</button>';
    menu.hidden = false;
    await frame();
    const menuFadesIn = fades(menu);
    await settle(menu);
    const menuOpacity = getComputedStyle(menu).opacity;
    menu.hidden = true;
    const menuClosed = getComputedStyle(menu).display;

    const { installAppTooltips } = await import('/src/shared/app-tooltips.js');
    installAppTooltips(document);
    const anchor = document.createElement('button');
    anchor.dataset.appTooltip = 'Hinweis zum Knopf';
    document.body.append(anchor);
    anchor.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
    anchor.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    anchor.focus();
    const tooltip = document.querySelector('.app-tooltip-portal');
    const deadline = performance.now() + 5000;
    while (!tooltip.classList.contains('is-visible') && performance.now() < deadline) await frame();
    const tooltipFadesIn = fades(tooltip);
    await settle(tooltip);
    return { menuFadesIn, menuOpacity, menuClosed, tooltipFadesIn, tooltipOpacity: getComputedStyle(tooltip).opacity };
  });
  assert.deepEqual(observed, {
    menuFadesIn: true, menuOpacity: '1', menuClosed: 'none', tooltipFadesIn: true, tooltipOpacity: '1',
  });
});

test('reduced motion stops every animation and keeps hints and warnings visible', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1100, height: 760 } });
  await evaluate.setReducedMotion('reduce');
  await mountPage(evaluate, PAGES.shell);
  const observed = await evaluate(async () => {
    const { frame, addDialog } = window.motionPage;
    const dialog = addDialog();
    dialog.showModal();
    const opened = [getComputedStyle(dialog).opacity, dialog.getAnimations().length];
    dialog.close();
    const closed = getComputedStyle(dialog).display;

    const fixtures = document.createElement('div');
    fixtures.innerHTML = `
      <button class="attention-pulse">Speichern</button>
      <button class="tutorial-attention-pulse">Hilfe</button>
      <div class="student wiggle">Name</div>
      <section class="timer-shell timer-warning-end" style="display: block">Zeit</section>
      <div class="timer-warning-banner visible level-end">Zeit abgelaufen</div>
      <div class="random-picker-card is-final">Name</div>`;
    document.body.append(fixtures);
    const plain = document.createElement('section');
    plain.className = 'timer-shell';
    plain.style.display = 'block';
    document.body.append(plain);
    const isMoving = () => document.getAnimations().some((animation) => animation.playState === 'running');
    const deadline = performance.now() + 1500;
    do await frame(); while (isMoving() && performance.now() < deadline);
    const style = (selector) => getComputedStyle(fixtures.querySelector(selector));
    return {
      opened,
      closed,
      moving: isMoving(),
      pulseVisible: [style('.attention-pulse').boxShadow, style('.tutorial-attention-pulse').boxShadow]
        .every((shadow) => shadow.includes('4px')),
      warningVisible: style('.timer-shell').borderTopColor !== getComputedStyle(plain).borderTopColor,
      banner: style('.timer-warning-banner').opacity,
    };
  });
  assert.deepEqual(observed, {
    opened: ['1', 0], closed: 'none', moving: false, pulseVisible: true, warningVisible: true, banner: '1',
  });
});

test('messages leave the page only after they have faded out', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1100, height: 760 } });
  await evaluate.setReducedMotion('no-preference');
  await mountPage(evaluate, PAGES.shell);
  const observed = await evaluate(async () => {
    const { frame, settle } = window.motionPage;
    const { createMessageApi } = await import('/src/shared/messages.js');
    const { showMessage } = createMessageApi(document);
    const results = {};
    for (const [name, variant, presentation] of [['toast', 'success', 'toast'], ['notice', 'info', 'modal'], ['error', 'error', 'modal']]) {
      const node = showMessage('Meldung', variant, { presentation, durationMs: 60000 });
      await frame();
      await settle(node);
      node.querySelector('button').click();
      const animations = node.getAnimations({ subtree: true });
      animations.forEach((animation) => animation.pause());
      await new Promise((resolve) => setTimeout(resolve, 350));
      const waits = node.isConnected && animations.length > 0;
      animations.forEach((animation) => animation.finish());
      await frame();
      results[name] = [waits, node.isConnected];
    }
    return results;
  });
  assert.deepEqual(observed, { toast: [true, false], notice: [true, false], error: [true, false] });
});
