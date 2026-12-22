import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

test('Archiv-PDFs lassen sich mit den verbleibenden Bibliotheken erzeugen und für die OCR rendern', async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { buildWorkspaceArchivePdfBytes } = await import('/src/modules/workspace/archive-pdf.js');
    const { createOcrPdfSession } = await import('/src/modules/grades/roster-ocr-pdf.js');
    const bytes = await buildWorkspaceArchivePdfBytes({ name: 'Beispieljahr' }, [
      { type: 'note', title: 'Beispielabschnitt', text: 'Material für die Archivprüfung.' },
    ]);
    const session = createOcrPdfSession({ createCanvas: () => document.createElement('canvas') });
    let canvas;
    try {
      const pageCount = await session.load(new File([bytes], 'archiv.pdf', { type: 'application/pdf' }));
      canvas = await session.render(1);
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      const outcome = {
        signature: new TextDecoder().decode(bytes.slice(0, 5)),
        pageCount,
        width: canvas.width,
        height: canvas.height,
        containsContent: pixels.some((value, index) => index % 4 !== 3 && value < 240),
      };
      session.destroy();
      return { ...outcome, released: canvas.width === 0 && canvas.height === 0 };
    } finally {
      session.destroy();
    }
  });
  assert.equal(result.signature, '%PDF-');
  assert.equal(result.pageCount, 1);
  assert.ok(result.width > result.height && result.height > 0);
  assert.equal(result.containsContent, true);
  assert.equal(result.released, true);
});

test('der gemeinsame Worker verarbeitet DOCX-Vorlagen und liefert ein gültiges Dokument', async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { prepareDocxTemplateInWorker } = await import('/src/shared/docx-worker-client.js');
    const { createDocxFromPreparedTemplate } = await import('/src/shared/docx-template.js');
    const template = new Uint8Array(await fetch('/src/modules/grades/expectation-horizon-template.docx').then((response) => response.arrayBuffer()));
    const prepared = await prepareDocxTemplateInWorker(template);
    const output = await createDocxFromPreparedTemplate(prepared, { '<<Kommentar>>': 'Beispielkommentar' });
    const exported = await prepareDocxTemplateInWorker(output);
    const xml = new TextDecoder().decode(exported.entries.find((entry) => entry.name === 'word/document.xml').data);
    const documentXml = new DOMParser().parseFromString(xml, 'application/xml');
    const text = [...documentXml.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 't')]
      .map((node) => node.textContent).join('');
    return {
      outputSignature: [...output.slice(0, 2)],
      replaced: text.includes('Beispielkommentar') && !text.includes('<<Kommentar>>'),
    };
  });
  assert.deepEqual(result.outputSignature, [80, 75]);
  assert.equal(result.replaced, true);
});
