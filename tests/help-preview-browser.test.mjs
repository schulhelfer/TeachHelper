import assert from 'node:assert/strict';
import test from 'node:test';
import { HELP_PREVIEW_CONFIGS } from '../src/app/help-preview.js';
import { openDomBrowser } from './helpers/dom-browser.mjs';

const ARTICLE_IDS_BY_MODULE = {
  grades: 'grades-start',
  planning: 'planning-week',
  seatplan: 'seatplan-create',
  qr: 'qr-not-recognized',
  nameLearning: 'name-learning-selection-progress',
  picker: 'picker-conditions',
  nachschreiber: 'nachschreiber-find',
};

async function collectPreviewStates(evaluate, articleId) {
  return evaluate(async ({ id, stepTitles }) => {
    const {
      createModuleFrame,
      postToModule,
      isTrustedModuleMessage,
      HELP_PREVIEW_FRAME_SANDBOX,
    } = await import('/src/shared/module-frame-bridge.js');
    const states = [];
    const frame = createModuleFrame({
      src: new URL(`/index.html?help-preview=${id}`, location.href),
      loading: 'eager',
      sandbox: HELP_PREVIEW_FRAME_SANDBOX,
    });
    frame.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px;border:0';
    const collect = (event) => {
      if (isTrustedModuleMessage(event, frame) && event.data.type === 'classroom:help-preview-state') {
        states.push(event.data.detail);
      }
    };
    const waitFor = async (matches) => {
      const deadline = performance.now() + 6000;
      while (performance.now() < deadline) {
        const state = states.find(matches);
        if (state) return state;
        await new Promise((done) => setTimeout(done, 40));
      }
      return null;
    };
    addEventListener('message', collect);
    document.body.replaceChildren(frame);
    const results = [(await waitFor(({ state }) => state === 'ready'))?.state || 'not-ready'];
    for (const stepTitle of stepTitles) {
      if (results[0] !== 'ready') break;
      postToModule(frame, { type: 'classroom:help-preview-command', detail: { action: 'show-frame', stepTitle } });
      const shown = await waitFor((state) => state.stepTitle === stepTitle);
      results.push(shown?.state === 'frame' && shown.rect.width > 0 && shown.rect.height > 0 ? 'visible' : `missing: ${stepTitle}`);
    }
    removeEventListener('message', collect);
    return results;
  }, {
    id: articleId,
    stepTitles: HELP_PREVIEW_CONFIGS[articleId].frames.map(({ stepTitle }) => stepTitle),
  });
}

Object.entries(ARTICLE_IDS_BY_MODULE).forEach(([moduleName, articleId]) => {
  test(`isolated help preview shows every target: ${moduleName}`, { timeout: 60000 }, async (t) => {
    const evaluate = await openDomBrowser(t, { viewport: { width: 1280, height: 720 } });
    assert.deepEqual(await collectPreviewStates(evaluate, articleId), ['ready', 'visible', 'visible', 'visible']);
  });
});
