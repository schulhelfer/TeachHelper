import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('the QR generator completes web addresses and rejects mail addresses', { timeout: 60000 }, async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const markup = await fetch('/src/modules/qr/app.html').then((response) => response.text());
    const fixture = new DOMParser().parseFromString(markup, 'text/html');
    fixture.querySelectorAll('script').forEach((script) => script.remove());
    document.body.replaceChildren(...fixture.body.childNodes);
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/src/modules/qr/vendor/qrcode.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    await import('/src/modules/qr/app.js');
    const byId = (id) => document.getElementById(id);
    const generate = async (input) => {
      byId('qrEncodedLink').textContent = '';
      byId('generatorLinkInput').value = input;
      byId('generateButton').click();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const rejected = byId('messageDialog').open;
      if (rejected) byId('messageCloseButton').click();
      return rejected ? 'rejected' : byId('qrEncodedLink').textContent;
    };
    const inputs = ['example.com/seite', 'example.com/@name', 'https://example.com/a', 'kontakt@example.com', 'mailto:kontakt@example.com'];
    const outputs = {};
    for (const input of inputs) outputs[input] = await generate(input);
    return outputs;
  });
  assert.deepEqual(result, {
    'example.com/seite': 'https://example.com/seite',
    'example.com/@name': 'https://example.com/@name',
    'https://example.com/a': 'https://example.com/a',
    'kontakt@example.com': 'rejected',
    'mailto:kontakt@example.com': 'rejected',
  });
});
