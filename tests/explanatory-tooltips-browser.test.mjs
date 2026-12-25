import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('week buttons keep tooltips when their labels disappear or overflow', async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { installAppTooltips } = await import('/src/shared/app-tooltips.js');
    document.body.innerHTML = `
      <button title="Vorherige Woche"><span>Vorherige Woche</span></button>
      <button title="Zur aktuellen Woche"><span>Zur aktuellen Woche</span></button>
      <button title="Nächste Woche anzeigen…"><span>Nächste Woche</span></button>`;
    installAppTooltips(document);
    const portal = document.querySelector('[role="tooltip"]');
    const shown = () => portal.classList.contains('is-visible') ? portal.textContent : null;
    return Array.from(document.querySelectorAll('button'), button => {
      button.focus();
      const focused = shown();
      button.blur();
      const hover = () => {
        button.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
        const value = shown();
        button.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
        return value;
      };
      const full = hover();
      button.firstElementChild.style.display = 'none';
      const hidden = hover();
      button.firstElementChild.style.cssText = 'display:block;width:20px;overflow:hidden;white-space:nowrap';
      const clipped = hover();
      button.firstElementChild.removeAttribute('style');
      button.title += ' (Alt+P)';
      return [focused, full, hidden, clipped, hover()];
    });
  });
  assert.deepEqual(result, ['Vorherige Woche', 'Zur aktuellen Woche', 'Nächste Woche anzeigen…'].map(title =>
    [null, null, title, title, title + ' (Alt+P)']
  ));
});

test('the preference hides explanatory tooltips and keeps informational ones', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { installAppTooltips } = await import('/src/shared/app-tooltips.js');
    const { writeExplanatoryTooltipsEnabled } = await import('/src/shared/tooltip-preference.js');
    document.body.innerHTML = `
      <button id="help" title="Funktion">A</button>
      <button id="named" data-tooltip="Knopfname">B</button>
      <button id="grade" data-grade-tooltip="4,5">C</button>
      <button id="reason" title="Sperrgrund" data-app-tooltip-kind="info">D</button>
      <button id="tone" data-tooltip="Hinweis" data-app-tooltip-tone="near-better">E</button>`;
    const tooltips = installAppTooltips(document);
    const portal = document.querySelector('[role="tooltip"]');
    const node = (id) => document.getElementById(id);
    const enter = (id) => node(id).dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    const leave = (id) => node(id).dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    const shown = () => (portal.classList.contains('is-visible') ? portal.textContent : null);
    const settle = () => new Promise((done) => setTimeout(done, 30));
    const hover = (id) => {
      enter(id);
      const text = shown();
      leave(id);
      return text;
    };
    const ids = ['help', 'named', 'grade', 'reason', 'tone'];
    const enabled = ids.map(hover);

    writeExplanatoryTooltipsEnabled(false);
    const disabled = ids.map(hover);

    enter('help');
    const suppressed = {
      nativeTitle: node('help').getAttribute('title'),
      describedBy: node('help').getAttribute('aria-describedby'),
    };
    leave('help');
    const restoredTitle = node('help').getAttribute('title');

    enter('help');
    node('help').dataset.appTooltipKind = 'info';
    await settle();
    const becameInfo = shown();
    node('help').dataset.appTooltipKind = 'help';
    await settle();
    const becameHelp = shown();
    writeExplanatoryTooltipsEnabled(true);
    const reenabledWhileHovering = shown();
    writeExplanatoryTooltipsEnabled(false);
    const disabledWhileHovering = shown();
    leave('help');

    tooltips.show(node('help'), { persistUntilInteraction: true });
    const persistent = shown();
    tooltips.hide();
    return {
      enabled, disabled, suppressed, restoredTitle, becameInfo, becameHelp,
      reenabledWhileHovering, disabledWhileHovering, persistent,
      describedByAfterwards: ids.map((id) => node(id).getAttribute('aria-describedby')),
    };
  });
  assert.deepEqual(result, {
    enabled: ['Funktion', 'Knopfname', '4,5', 'Sperrgrund', 'Hinweis'],
    disabled: [null, null, '4,5', 'Sperrgrund', 'Hinweis'],
    suppressed: { nativeTitle: null, describedBy: null },
    restoredTitle: 'Funktion',
    becameInfo: 'Funktion',
    becameHelp: null,
    reenabledWhileHovering: 'Funktion',
    disabledWhileHovering: null,
    persistent: 'Funktion',
    describedByAfterwards: [null, null, null, null, null],
  });
});

test('opaque module frames follow the preference only through trusted parent messages', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const received = await evaluate(async () => {
    const { createModuleFrame, ISOLATED_MODULE_SANDBOX, postToModule } = await import('/src/shared/module-frame-bridge.js');
    const { EXPLANATORY_TOOLTIPS_APPLY_EVENT: type } = await import('/src/shared/tooltip-preference.js');
    const source = `<script type="module">
      import { subscribeToExplanatoryTooltips } from '${location.origin}/src/shared/tooltip-preference.js';
      subscribeToExplanatoryTooltips((enabled) => parent.postMessage({ enabled }, '*'));
      parent.postMessage({ ready: true }, '*');
    </script>`;
    const frame = createModuleFrame({
      src: `data:text/html,${encodeURIComponent(source)}`, sandbox: ISOLATED_MODULE_SANDBOX, loading: 'eager',
    });
    const messages = [];
    const waitFor = (count) => new Promise((done) => {
      const check = () => (messages.length >= count ? done() : setTimeout(check, 10));
      check();
    });
    window.addEventListener('message', (event) => {
      if (event.source === frame.contentWindow) messages.push(event.data);
    });
    document.body.append(frame);
    await waitFor(1);
    frame.contentWindow.postMessage({ type, detail: { enabled: true }, frameNonce: 'wrong' }, '*');
    postToModule(frame, { type, detail: { enabled: false } });
    await waitFor(2);
    postToModule(frame, { type, detail: { enabled: true } });
    await waitFor(3);
    return messages;
  });
  assert.deepEqual(received, [{ ready: true }, { enabled: false }, { enabled: true }]);
});

test('the settings switch stays in sync between planning and grades', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { installWorkspaceController } = await import('/src/modules/workspace/index.js');
    const { createModuleFrame } = await import('/src/shared/module-frame-bridge.js');
    const { readExplanatoryTooltipsEnabled } = await import('/src/shared/tooltip-preference.js');
    installWorkspaceController(window, { ephemeral: true });
    const mount = async (module) => {
      const frame = createModuleFrame({ src: `/src/modules/${module}/app.html`, loading: 'eager' });
      const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
      document.body.append(frame);
      await loaded;
      return frame.contentDocument.querySelector('#show-explanatory-tooltips');
    };
    const planning = await mount('planning');
    const grades = await mount('grades');
    const waitUntil = async (condition) => {
      for (let attempt = 0; attempt < 200 && !condition(); attempt += 1) {
        await new Promise((done) => setTimeout(done, 20));
      }
    };
    const snapshot = () => [planning.checked, grades.checked, readExplanatoryTooltipsEnabled()];
    await waitUntil(() => planning.checked && grades.checked);
    const initial = snapshot();
    planning.click();
    await waitUntil(() => !grades.checked);
    const disabled = snapshot();
    grades.click();
    await waitUntil(() => planning.checked);
    return { initial, disabled, enabled: snapshot() };
  });
  assert.deepEqual(result, {
    initial: [true, true, true],
    disabled: [false, false, false],
    enabled: [true, true, true],
  });
});
