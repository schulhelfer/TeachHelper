import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('window controls overlay keeps the version clickable and the header draggable', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1440, height: 900 } });
  await evaluate(async () => {
    const html = await fetch('/index.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    const styles = await Promise.all([...fixture.querySelectorAll('link[rel="stylesheet"]')].map(async (link) => {
      const css = await fetch(new URL(link.getAttribute('href'), `${location.origin}/`)).then((response) => response.text());
      const style = document.createElement('style');
      style.textContent = css.replaceAll('(display-mode: window-controls-overlay)', 'all');
      return style;
    }));
    const instant = document.createElement('style');
    instant.textContent = '* { transition: none !important; animation: none !important; }';
    document.head.append(...styles, instant);
    document.body.replaceChildren(...fixture.body.childNodes);
    document.getElementById('app-header-version').textContent = '(v1)';
  });

  for (const width of [1440, 1000, 700]) {
    await evaluate.setViewport({ width, height: 900 });
    const result = await evaluate(() => {
      const regions = [...document.querySelectorAll('.app-header, .app-header *')]
        .map((element) => ({
          mode: getComputedStyle(element).getPropertyValue('-webkit-app-region'),
          rect: element.getBoundingClientRect(),
        }))
        .filter(({ mode }) => mode === 'drag' || mode === 'no-drag');
      const modeAt = (x, y) => regions.findLast(({ rect }) => (
        x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
      ))?.mode;
      const centerMode = (selector) => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return modeAt((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
      };
      const header = document.querySelector('.app-header').getBoundingClientRect();
      return {
        version: centerMode('#app-header-version'),
        planning: centerMode('#tab-planning'),
        emptyHeader: modeAt(header.right - 4, header.top + 4),
      };
    });
    assert.deepEqual(result, { version: 'no-drag', planning: 'no-drag', emptyHeader: 'drag' }, `width ${width}`);
  }
});
