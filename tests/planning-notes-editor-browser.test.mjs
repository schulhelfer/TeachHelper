import assert from 'node:assert/strict';
import test from 'node:test';
import { openDomBrowser } from './helpers/dom-browser.mjs';

async function openNotesEditor() {
  const html = await fetch('/src/modules/planning/app.html').then((response) => response.text());
  const fixture = new DOMParser().parseFromString(html, 'text/html');
  fixture.querySelectorAll('script').forEach((script) => script.remove());
  document.body.replaceChildren(...fixture.body.childNodes);
  await import('/src/modules/planning/app.js');
  const app = window.__teachhelperPlannerApp;
  app.getWorkspacePersistenceStatus = () => ({ presentationSupported: true, connected: true, backupConnected: true });
  app.persistExplicitDatabaseSave = async () => true;
  const { store, refs } = app;
  const year = store.listSchoolYears().find((item) => item.startDate === '2026-08-01') || store.createSchoolYear(2026);
  store.setActiveSchoolYear(year.id);
  const courseId = store.createCourse(year.id, 'Testkurs');
  const date = '2026-09-14';
  store.createSlot(courseId, 1, 2, 1, date, date, 0, 'lesson', year.id);
  const [lesson] = store.listLessonsForWeek(year.id, date, date, courseId);
  const errors = [];
  window.addEventListener('error', (event) => errors.push(event.message));
  const editor = refs.topicDialogNotes;
  const structure = (block) => {
    const text = (inline) => [
      inline.text.replaceAll('\u00a0', ' '), ...['bold', 'italic', 'underline'].filter((mark) => inline[mark]), ...(inline.color ? [inline.color] : []),
    ].join('#');
    if (block.type === 'paragraph') return block.children.map(text).join('|');
    if (block.type === 'list') return { [block.ordered ? 'ol' : 'ul']: block.items.map((item) => item.map(structure)) };
    return { table: block.rows.map((row) => row.map((cell) => cell.map(structure))) };
  };
  window.notesEditor = {
    editor,
    errors,
    open(blocks = []) {
      if (refs.topicDialog.open) app.closeTopicDialog();
      const paragraphs = blocks.map((text) => ({ type: 'paragraph', children: text ? [{ text }] : [] }));
      store.updateLessonBlock(lesson.id, { topic: 'Thema', notes: blocks.join('\n'), notesRichText: { version: 1, blocks: paragraphs } });
      app.openTopicDialog(lesson.id);
      editor.focus();
    },
    select(startText, start, endText = startText, end = start) {
      const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      const find = (text) => nodes.find((node) => node.data === text);
      getSelection().setBaseAndExtent(find(startText), start, find(endText), end);
      app.rememberTopicDialogNotesSelection();
    },
    paste(text, htmlText = '') {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      if (htmlText) clipboardData.setData('text/html', htmlText);
      editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
    },
    click: (selector) => refs.topicDialogRichTextToolbar.querySelector(selector).click(),
    leave() {
      editor.dispatchEvent(new FocusEvent('blur'));
      return app.getTopicDialogNotesRichText().blocks.map(structure);
    },
  };
}

async function openEditor(t) {
  const evaluate = await openDomBrowser(t, { viewport: { width: 1200, height: 900 } });
  await evaluate(openNotesEditor);
  return evaluate;
}

test('Einfügen in die Detailplanung behält Zeilen, Formatierungen und die Schreibposition', { timeout: 60000 }, async (t) => {
  const evaluate = await openEditor(t);
  const result = await evaluate(() => {
    const { open, select, paste, leave } = window.notesEditor;
    const type = (text) => document.execCommand('insertText', false, text);
    const results = {};

    open(['VorNach']);
    select('VorNach', 3);
    paste('Erste Zeile\nZweite Zeile\nDritte Zeile');
    type('!');
    results.plain = leave();

    open(['Ein Wort']);
    select('Ein Wort', 4);
    paste('neues ');
    type('!');
    results.word = leave();

    open(['Anfang', 'Mitte', 'Ende']);
    select('Anfang', 2, 'Ende', 2);
    paste('A\nB');
    results.replaced = leave();

    open();
    paste('Reiner Text', [
      '<html><head><meta charset="utf-8"><title>Dokument</title><style>p { margin: 0 }</style></head><body>',
      '<p class="Absatz"><b>Erste</b> Zeile, im\r\nQuelltext umbrochen</p>', '',
      '<p>Zweite Zeile</p>', '</body></html>',
    ].join('\r\n'));
    results.document = leave();

    open();
    paste('Reiner Text', '<meta charset="utf-8"><b style="font-weight:normal"><p><span style="font-weight:400">Normal </span>'
      + '<span style="font-weight:700">fett</span></p><br><ul><li><p>Punkt</p></li><ul><li><p>Unterpunkt</p></li></ul></ul></b>');
    results.wrapped = leave();

    open(['Siehe ']);
    select('Siehe ', 6);
    paste('https://example.com/pfad');
    type(' und weiter');
    results.link = leave();
    results.href = window.notesEditor.editor.querySelector('a').getAttribute('href');
    return results;
  });

  assert.deepEqual(result.plain, ['VorErste Zeile', 'Zweite Zeile', 'Dritte Zeile!Nach']);
  assert.deepEqual(result.word, ['Ein neues !Wort']);
  assert.deepEqual(result.replaced, ['AnA', 'Bde']);
  assert.deepEqual(result.document, ['Erste#bold| Zeile, im Quelltext umbrochen', 'Zweite Zeile']);
  assert.deepEqual(result.wrapped, ['Normal |fett#bold', '', { ul: [['Punkt', { ul: [['Unterpunkt']] }]] }]);
  assert.deepEqual(result.link, ['Siehe |https://example.com/pfad| und weiter']);
  assert.equal(result.href, 'https://example.com/pfad');
});

test('Leerzeilen, Zeilenumbrüche und Formatierungen überstehen das Verlassen des Notizfelds', { timeout: 60000 }, async (t) => {
  const evaluate = await openEditor(t);
  const result = await evaluate(() => {
    const { open, select, leave, click, editor, errors } = window.notesEditor;
    const results = {};

    open(['Anfang']);
    select('Anfang', 6);
    document.execCommand('insertParagraph');
    document.execCommand('insertParagraph');
    document.execCommand('insertText', false, 'Oben');
    document.execCommand('insertLineBreak');
    document.execCommand('insertText', false, 'Unten');
    results.lines = leave();
    results.unchanged = leave();
    results.blankLineHeight = editor.children[1].getBoundingClientRect().height;
    results.lineBreaks = editor.children[2].querySelectorAll('br').length;

    open(['Vorher']);
    editor.innerHTML = '<table><tbody><tr><td>Ein <b>wichtiges</b> Wort</td><td><br></td></tr></tbody></table>';
    results.cell = leave();

    open(['Erste', 'Zweite']);
    select('Erste', 2, 'Zweite', 4);
    click('[data-rich-text-color="blue"]');
    results.colored = leave();

    open();
    getSelection().removeAllRanges();
    click('[data-rich-text-command="insertUnorderedList"]');
    results.list = leave();
    results.errors = [...errors];
    return results;
  });

  assert.deepEqual(result.lines, ['Anfang', '', 'Oben\nUnten']);
  assert.deepEqual(result.unchanged, result.lines);
  assert.ok(result.blankLineHeight > 10, `Leerzeile ist ${result.blankLineHeight}px hoch`);
  assert.equal(result.lineBreaks, 1);
  assert.deepEqual(result.cell, [{ table: [[['Ein |wichtiges#bold| Wort'], ['']]] }]);
  assert.deepEqual(result.colored, ['Er|ste#blue', 'Zwei#blue|te']);
  assert.deepEqual(result.list, [{ ul: [['']] }]);
  assert.deepEqual(result.errors, []);
});
