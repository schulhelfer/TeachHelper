import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const [csvSource, fileGuardsSource] = await Promise.all([
  readFile(new URL('../src/shared/csv.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/shared/file-guards.js', import.meta.url), 'utf8'),
]);
const fileGuardsUrl = `data:text/javascript;base64,${Buffer.from(fileGuardsSource).toString('base64')}`;
const csvUrl = `data:text/javascript;base64,${Buffer.from(
  csvSource.replace("'./file-guards.js'", JSON.stringify(fileGuardsUrl)),
).toString('base64')}`;
const {
  detectDelimiter,
  normalizeCsvCell,
  normalizeCsvHeader,
  parseCSV,
  readStudentNames,
  splitStudentCsvRows,
} = await import(csvUrl);
const { FILE_LIMITS, readTextFileWithTimeout } = await import(fileGuardsUrl);

test('detectDelimiter recognizes semicolon, comma, and tab separated CSV', () => {
  assert.equal(detectDelimiter('Nachname;Vorname\nMuster;Mia'), ';');
  assert.equal(detectDelimiter('Nachname,Vorname\nMuster,Mia'), ',');
  assert.equal(detectDelimiter('Nachname\tVorname\nMuster\tMia'), '\t');
});

test('detectDelimiter ignores blank and separator declaration rows', () => {
  const text = '\nsep=;\nNachname,Vorname\nMuster,Mia';
  assert.equal(detectDelimiter(text), ',');
});

test('parseCSV returns rows and the detected delimiter without external state', () => {
  const result = parseCSV('\uFEFFNachname;Vorname\r\n"Mustermann";"Anna ""Anni"""');

  assert.deepEqual(result, {
    delimiter: ';',
    rows: [
      ['\uFEFFNachname', 'Vorname'],
      ['Mustermann', 'Anna "Anni"'],
    ],
  });
  assert.equal(normalizeCsvCell(result.rows[0][0]), 'Nachname');
  assert.equal(normalizeCsvHeader('  VORNAME  '), 'vorname');
});

test('parseCSV preserves embedded delimiters and line breaks in quoted cells', () => {
  const result = parseCSV('Nachname,Vorname\n"Muster, Beispiel","Mia\nMarie"');

  assert.deepEqual(result.rows, [
    ['Nachname', 'Vorname'],
    ['Muster, Beispiel', 'Mia\nMarie'],
  ]);
});

test('parseCSV preserves a final quoted empty record in strict mode', () => {
  const { rows } = parseCSV('3e.4\n0\n""', { strictQuotes: true });

  assert.deepEqual(rows, [['3e.4'], ['0'], ['']]);
});

test('parseCSV enforces the existing row limit and message', () => {
  const text = Array.from({ length: FILE_LIMITS.CSV_MAX_ROWS + 1 }, () => 'Wert').join('\n');
  assert.throws(
    () => parseCSV(text),
    new Error(`CSV enthält zu viele Zeilen: maximal ${FILE_LIMITS.CSV_MAX_ROWS}.`),
  );
});

test('parseCSV enforces the existing column limit and message', () => {
  const text = Array.from({ length: FILE_LIMITS.CSV_MAX_COLUMNS + 1 }, () => 'Wert').join(';');
  assert.throws(
    () => parseCSV(text),
    new Error(`CSV enthält zu viele Spalten: maximal ${FILE_LIMITS.CSV_MAX_COLUMNS}.`),
  );
});

test('parseCSV enforces the existing cell length limit and message', () => {
  const text = 'x'.repeat(FILE_LIMITS.CSV_MAX_CELL_CHARS + 1);
  assert.throws(
    () => parseCSV(text),
    new Error(`CSV-Zelle ist zu lang: maximal ${FILE_LIMITS.CSV_MAX_CELL_CHARS} Zeichen.`),
  );
});

test('splitStudentCsvRows only treats recognizable labels as a header row', () => {
  const rows = [['Beispiel', 'Person'], ['Muster', 'Kind']];
  for (const header of [['', 'Nachname', 'Vorname'], ['Schüler/in', 'Klasse'], ['Name, Vorname'], ['Nr.', 'Vor- und Nachname']]) {
    assert.deepEqual(splitStudentCsvRows([[''], header, ...rows]), { headers: header, layoutRow: header, dataRows: rows });
  }
  const header = ['Nachname', 'Vorname'];
  assert.deepEqual(splitStudentCsvRows([['Klasse 7a', ''], header, ...rows]), { headers: header, layoutRow: header, dataRows: rows });
  assert.deepEqual(splitStudentCsvRows([['Name des Kindes'], ['Kim Muster']]).dataRows, [['Kim Muster']]);
  assert.deepEqual(splitStudentCsvRows([['Muster'], ['Beispiel', 'Kim']]).dataRows, [['Muster'], ['Beispiel', 'Kim']]);
  assert.deepEqual(splitStudentCsvRows([['', ''], ...rows]), { headers: [], layoutRow: rows[0], dataRows: rows });
  assert.deepEqual(splitStudentCsvRows([['']]), { headers: [], layoutRow: [], dataRows: [] });
});

test('readStudentNames finds first and last names in common class list layouts', () => {
  const people = [['Muster', 'Mia'], ['Beispiel', 'Ben']];
  const layouts = {
    separateColumns: 'Nachname;Vorname\nMuster;Mia\nBeispiel;Ben',
    genericLastName: 'Klasse;Name;Vorname\n7a;Muster;Mia\n7a;Beispiel;Ben',
    describedColumns: 'Vorname der Schülerin;Name der Schülerin\nMia;Muster\nBen;Beispiel',
    englishColumns: 'First Name,Last Name\nMia,Muster\nBen,Beispiel',
    quotedFullName: 'Name\n"Muster, Mia"\n"Beispiel, Ben"',
    unquotedFullName: 'Name\nMuster, Mia\nBeispiel, Ben',
    fullNameWithClass: 'Schüler/in;Klasse\nMuster, Mia;7a\nBen Beispiel;7a',
    numberedFullName: 'Nr.;Vor- und Nachname\n1;Mia Muster\n2;Ben Beispiel',
    headerless: 'Muster;Mia\nBeispiel;Ben',
    headerlessNumbered: 'sep=;\n1;Muster;Mia\n2;Beispiel;Ben',
    headerlessFullName: 'Mia Muster\nBen Beispiel',
  };
  for (const [layout, text] of Object.entries(layouts)) {
    const { headers, names, isBlank } = readStudentNames(parseCSV(text).rows);
    assert.deepEqual(names.map(({ first, last }) => [last, first]), people, layout);
    assert.equal(headers.length === 0, layout.startsWith('headerless'), layout);
    assert.equal(isBlank, false);
  }
  assert.deepEqual(readStudentNames(parseCSV('Mia\nBen').rows).names, [{ first: 'Mia', last: '' }, { first: 'Ben', last: '' }]);
  assert.deepEqual(readStudentNames(parseCSV(';;\n;;').rows), { headers: [], names: [], isBlank: true });
});

test('text files are read as UTF-8 and fall back to the Windows encoding', async () => {
  const text = 'Nachname;Vorname\nMüßig;Zoë';
  assert.equal(await readTextFileWithTimeout(new Blob([text])), text);
  assert.equal(await readTextFileWithTimeout(new Blob([Buffer.from(text, 'latin1')])), text);
  assert.equal(await readTextFileWithTimeout(new Blob([Buffer.from([0x80, 0x35])])), '€5');
});
