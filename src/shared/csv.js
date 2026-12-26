import { FILE_LIMITS } from './file-guards.js';

export function detectDelimiter(value, rowLimit = 8) {
  const candidates = [';', ',', '\t'];
  const scores = new Map(candidates.map((delimiter) => [delimiter, 0]));
  let inQuotes = false;
  let sampledRows = 0;
  for (const line of String(value || '').split(/\r?\n/)) {
    if (!inQuotes && (!line.trim() || /^sep\s*=/i.test(line.trim()))) continue;
    for (const character of line) {
      if (character === '"') inQuotes = !inQuotes;
      else if (!inQuotes && scores.has(character)) scores.set(character, scores.get(character) + 1);
    }
    if (!inQuotes && ++sampledRows === rowLimit) break;
  }
  return candidates.reduce((best, delimiter) => scores.get(delimiter) > scores.get(best) ? delimiter : best);
}

export function parseCSV(text, {
  delimiter = detectDelimiter(text),
  strictQuotes = false,
  maxRows = FILE_LIMITS.CSV_MAX_ROWS,
  maxColumns = FILE_LIMITS.CSV_MAX_COLUMNS,
} = {}) {
  const maxCellChars = FILE_LIMITS.CSV_MAX_CELL_CHARS;
  const rows = [];
  let i = 0, cur = '', inQ = false; const out = [];
  let quoteClosed = false;
  const invalidQuote = () => new Error(`CSV-Zeile ${rows.length + 1} enthält ein fehlerhaftes Anführungszeichen.`);
  const push = () => {
    if (cur.length > maxCellChars) throw new Error(`CSV-Zelle ist zu lang: maximal ${maxCellChars} Zeichen.`);
    if (out.length >= maxColumns) throw new Error(`CSV enthält zu viele Spalten: maximal ${maxColumns}.`);
    out.push(cur);
    cur = '';
    quoteClosed = false;
  };
  const flush = () => {
    if (rows.length >= maxRows) throw new Error(`CSV enthält zu viele Zeilen: maximal ${maxRows}.`);
    rows.push(out.slice());
    out.length = 0;
  };
  while (i < text.length) {
    const ch = text[i++];
    if (ch === '"') {
      if (inQ && text[i] == '"') { cur += '"'; i++; }
      else {
        if (strictQuotes && !inQ && (quoteClosed || cur.trim())) throw invalidQuote();
        inQ = !inQ;
        quoteClosed = !inQ;
      }
    } else if (ch === delimiter && !inQ) { push(); }
    else if ((ch === '\n') && !inQ) { push(); flush(); }
    else if ((ch === '\r') && !inQ) { }
    else {
      if (strictQuotes && quoteClosed && ch.trim()) throw invalidQuote();
      cur += ch;
      if (cur.length > maxCellChars) throw new Error(`CSV-Zelle ist zu lang: maximal ${maxCellChars} Zeichen.`);
    }
  }
  if (strictQuotes && inQ) throw invalidQuote();
  if (cur.length > 0 || out.length > 0 || (strictQuotes && quoteClosed)) { push(); flush(); }
  return { rows, delimiter };
}

export function normalizeCsvCell(value) {
  return String(value ?? '')
    .replace(/\uFEFF/g, '')
    .trim();
}

export function normalizeCsvHeader(value) {
  return normalizeCsvCell(value).toLocaleLowerCase('de');
}

const LAST_NAME_HEADER_WORDS = [
  'nachname', 'surname', 'last', 'lastname', 'familienname', 'familyname', 'zuname', 'langname',
];
const FIRST_NAME_HEADER_WORDS = ['vorname', 'firstname', 'first', 'givenname', 'rufname', 'vor'];
const FULL_NAME_HEADER_WORDS = [
  'name', 'namen', 'fullname', 'schüler', 'schueler', 'schülers', 'schuelers', 'schülerin', 'schuelerin',
  'schülerinnen', 'schuelerinnen', 'schülername', 'schuelername', 'student', 'lernende', 'lernender', 'lernenden',
];
const STUDENT_HEADER_WORDS = new Set([
  ...LAST_NAME_HEADER_WORDS, ...FIRST_NAME_HEADER_WORDS, ...FULL_NAME_HEADER_WORDS,
  'nr', 'nummer', 'lfd', 'id', 'klasse', 'kurs', 'geschlecht', 'geburtsdatum', 'email', 'mail',
]);
const STUDENT_HEADER_CONNECTORS = new Set([
  'und', 'in', 'innen', 'e', 'der', 'des', 'die', 'kindes', 'vollständiger', 'voller', 'full', 'given', 'family',
]);

function getHeaderWords(value) {
  return normalizeCsvHeader(value)
    .replace(/\b(first|last|given|family|full)[\s_-]+name\b/g, '$1name')
    .split(/[^\p{L}]+/u).filter(Boolean);
}

function isStudentHeaderCell(value) {
  const words = getHeaderWords(value);
  return words.some((word) => STUDENT_HEADER_WORDS.has(word))
    && words.every((word) => STUDENT_HEADER_WORDS.has(word) || STUDENT_HEADER_CONNECTORS.has(word));
}

function getNameHeaderKind(value) {
  if (!isStudentHeaderCell(value)) return '';
  const words = getHeaderWords(value);
  const mentions = (headerWords) => words.some((word) => headerWords.includes(word));
  const mentionsLastName = mentions(LAST_NAME_HEADER_WORDS);
  if (mentions(FIRST_NAME_HEADER_WORDS)) return mentionsLastName || mentions(['name', 'namen']) ? 'full' : 'first';
  if (mentionsLastName) return 'last';
  return mentions(FULL_NAME_HEADER_WORDS) ? 'full' : '';
}

export function splitStudentCsvRows(rows) {
  const findRowWithCells = (minimum) => rows.findIndex((row) => (
    Array.isArray(row) && row.filter((cell) => normalizeCsvCell(cell)).length >= minimum
  ));
  const firstRowIndex = findRowWithCells(1);
  if (firstRowIndex < 0) return { headers: [], layoutRow: [], dataRows: [] };
  const headerIndex = [findRowWithCells(2), firstRowIndex]
    .find((index) => index >= 0 && rows[index].some(isStudentHeaderCell));
  if (headerIndex === undefined) {
    return { headers: [], layoutRow: rows[firstRowIndex], dataRows: rows.slice(firstRowIndex) };
  }
  return { headers: rows[headerIndex], layoutRow: rows[headerIndex], dataRows: rows.slice(headerIndex + 1) };
}

function isSeparatorDeclaration(row) {
  return /^sep\s*=/i.test(row.map(normalizeCsvCell).join(''));
}

export function getCsvHeaderIndex(rows) {
  return rows.length > 0 && isSeparatorDeclaration(rows[0]) ? 1 : 0;
}

function findNameColumns(headerRow, dataRows) {
  const kinds = headerRow.map(getNameHeaderKind);
  const first = kinds.indexOf('first');
  const last = kinds.indexOf('last');
  const full = kinds.indexOf('full');
  if (first >= 0 && last < 0) return { last: full, first, full: -1 };
  if (first >= 0 || last >= 0 || full >= 0) return { last, first, full };
  const startsWithNumber = (row) => /^(?:\d+\.?)?$/.test(normalizeCsvCell(row[0]));
  const offset = startsWithNumber(headerRow) && (headerRow.length >= 3 || dataRows.every(startsWithNumber)) ? 1 : 0;
  const hasSecondColumn = dataRows.some((row) => normalizeCsvCell(row[offset + 1]));
  return hasSecondColumn ? { last: offset, first: offset + 1, full: -1 } : { last: -1, first: -1, full: offset };
}

function splitFullName(value) {
  if (value.includes(',')) {
    const [last, first] = value.split(',').map(normalizeCsvCell);
    return { first, last };
  }
  const [first = '', ...rest] = value.split(/\s+/).filter(Boolean);
  return { first, last: rest.join(' ') };
}

export function readStudentNames(rows) {
  const { headers, layoutRow, dataRows } = splitStudentCsvRows(rows.filter((row) => !isSeparatorDeclaration(row)));
  const columns = findNameColumns(layoutRow, dataRows);
  const names = dataRows.map((row) => {
    const last = normalizeCsvCell(row[columns.last]);
    const first = normalizeCsvCell(row[columns.first]);
    if (last && !first && last.includes(',')) return splitFullName(last);
    if (last || first || columns.full < 0) return { first, last };
    const continuesLastColumn = columns.full === layoutRow.length - 1;
    const cells = continuesLastColumn ? row.slice(columns.full) : [row[columns.full]];
    return splitFullName(cells.map(normalizeCsvCell).filter(Boolean).join(', '));
  }).filter(({ first, last }) => first || last);
  return { headers, names, isBlank: !layoutRow.length };
}
