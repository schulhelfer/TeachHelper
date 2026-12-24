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

test('Archiv-PDFs enthalten lesbare Sonderzeichen und vollständige Zellen und Absätze', async (t) => {
  const evaluate = await openDomBrowser(t);
  const pages = await evaluate(async () => {
    const { buildWorkspaceArchivePdfBytes } = await import('/src/modules/workspace/archive-pdf.js');
    const { ensurePdfJsLoaded } = await import('/src/shared/pdf-vendor.js');
    const numbered = (label, count) => Array.from({ length: count }, (_value, index) => `${label}${index + 1}`);
    const bytes = await buildWorkspaceArchivePdfBytes({ name: 'Beispieljahr' }, [
      {
        type: 'table',
        title: 'Noten',
        columns: ['Name', 'Thema'],
        rows: [
          ['Şimşek Žaneta Łukaszčyk', 'Mu\u0308ller: „Zitat“ – 5 € • 10⁴ → ≠ Ende'],
          ['Kurz', numbered('Zeile', 7).join('\n')],
          ['Lang', numbered('Eintrag', 130).join('\n')],
          ['Wort', 'Silbe'.repeat(80)],
        ],
      },
      {
        type: 'richText',
        title: 'Detailplanung',
        blocks: [{ type: 'paragraph', children: [{ text: numbered('Absatz', 90).join('\n') }] }],
      },
    ]);
    const { getDocument } = await ensurePdfJsLoaded();
    const pdf = await getDocument({ data: bytes }).promise;
    return Promise.all(Array.from({ length: pdf.numPages }, async (_value, index) => {
      const page = await pdf.getPage(index + 1);
      const { items } = await page.getTextContent();
      return items.filter((item) => item.str.trim()).map((item) => ({
        text: item.str, left: item.transform[4], right: item.transform[4] + item.width, bottom: item.transform[5],
      }));
    }));
  });
  const items = pages.flat();
  const text = items.map((item) => item.text).join(' ');
  assert.match(text, /Simsek Žaneta Lukaszcyk/);
  assert.match(text, /Müller: „Zitat“ – 5 € • 10\? -> \? Ende/);
  for (const [label, count] of [['Zeile', 7], ['Eintrag', 130], ['Absatz', 90]]) {
    const found = items.filter((item) => item.text.startsWith(label)).map((item) => item.text);
    assert.deepEqual(found, Array.from({ length: count }, (_value, index) => `${label}${index + 1}`));
  }
  assert.equal(items.filter((item) => /^(Silbe|ilbe|lbe|be|e)/.test(item.text)).map((item) => item.text).join(''), 'Silbe'.repeat(80));
  assert.ok(items.every((item) => item.bottom >= 30 && item.left >= 30 && item.right <= 811.89));
  assert.ok(pages.filter((page) => page.some((item) => item.text === 'Thema')).length > 1);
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

test('erzeugte DOCX-Dateien behalten Leerzeichen und die Elementreihenfolge des Dateiformats', async (t) => {
  const evaluate = await openDomBrowser(t);
  const result = await evaluate(async () => {
    const { createDocxFromPreparedTemplate, prepareDocxTemplate } = await import('/src/shared/docx-template.js');
    const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const encode = (xml) => new TextEncoder().encode(xml);
    const paragraph = (texts, properties = '') => (
      `<w:p>${properties}${texts.map((text) => `<w:r><w:t>${text}</w:t></w:r>`).join('')}</w:p>`
    );
    const body = [
      paragraph(['Hallo &lt;&lt;Kla', 'sse&gt;&gt; und alle']),
      paragraph(['&lt;&lt;Liste&gt;&gt;'], '<w:pPr><w:keepNext/><w:ind w:left="100"/><w:jc w:val="left"/></w:pPr>'),
      paragraph(['&lt;&lt;Tabelle&gt;&gt;']),
      paragraph(['&lt;&lt;Formel&gt;&gt;']),
    ].join('');
    const output = await createDocxFromPreparedTemplate({
      entries: [
        { name: 'word/document.xml', data: encode(`<w:document xmlns:w="${namespace}"><w:body>${body}</w:body></w:document>`) },
        {
          name: 'word/numbering.xml',
          data: encode(`<w:numbering xmlns:w="${namespace}"><w:abstractNum w:abstractNumId="0"/><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:numIdMacAtCleanup w:val="1"/></w:numbering>`),
        },
      ],
    }, {
      '<<Klasse>>': '8a',
      '<<Liste>>': { runs: [{ text: 'Punkt A', list: 'hyphenBullet' }] },
      '<<Tabelle>>': { table: { rows: [['Note', '01']] } },
      '<<Formel>>': { runs: [{ text: '\\sqrt{x}+\\sqrt[3]{y}', math: true, paragraphBreak: true }] },
    });
    const { entries } = await prepareDocxTemplate(output);
    const parse = (name) => new DOMParser().parseFromString(
      new TextDecoder().decode(entries.find((entry) => entry.name === name).data), 'application/xml',
    );
    const documentXml = parse('word/document.xml');
    const numberingXml = parse('word/numbering.xml');
    const childNames = (node) => [...node.children].map((child) => child.localName).join(' ');
    const structure = (xml, name) => [...xml.getElementsByTagName('*')].filter((node) => node.localName === name).map(childNames);
    const firstParagraph = documentXml.getElementsByTagNameNS(namespace, 'p')[0];
    return {
      texts: [...firstParagraph.getElementsByTagNameNS(namespace, 't')].map((node) => [node.textContent, node.getAttribute('xml:space')]),
      list: structure(documentXml, 'pPr')[0],
      cellParagraphs: structure(documentXml, 'pPr').slice(1, 3),
      cells: structure(documentXml, 'tcPr'),
      table: structure(documentXml, 'tblPr'),
      roots: structure(documentXml, 'rad'),
      numbering: childNames(numberingXml.documentElement),
      levels: structure(numberingXml, 'lvl'),
    };
  });
  assert.deepEqual(result, {
    texts: [['Hallo 8a', null], [' und alle', 'preserve']],
    list: 'keepNext numPr spacing ind jc',
    cellParagraphs: ['spacing jc', 'spacing jc'],
    cells: ['tcW shd noWrap tcMar vAlign', 'tcW noWrap tcMar vAlign'],
    table: ['tblW jc tblBorders tblLayout'],
    roots: ['radPr deg e', 'deg e'],
    numbering: 'abstractNum abstractNum num num numIdMacAtCleanup',
    levels: Array(2).fill('start numFmt suff lvlText pPr'),
  });
});
