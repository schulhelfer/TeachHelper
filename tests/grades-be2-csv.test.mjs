import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGradeBe2Csv } from '../src/modules/grades/be2-csv.js';

const tasks = [{ id: 'first', label: '1a', maxBe: 5 }, { id: 'second', label: '1b', maxBe: 4 }];
const parse = (text, participantIds = [1, 2]) => [...parseGradeBe2Csv(text, participantIds, tasks)]
  .map(([participantId, scores]) => [participantId, Object.fromEntries(scores)]);

test('BE2-CSV skips a separator declaration and counts it in line numbers', () => {
  const text = '1a;1b\n3;2\n4,5;1';
  const expected = [[1, { first: 3, second: 2 }], [2, { first: 4.5, second: 1 }]];
  assert.deepEqual(parse(text), expected);
  assert.deepEqual(parse(`sep=;\n${text}`), expected);
  assert.deepEqual(parse(`\uFEFFsep=;\r\n${text}`), expected);
  assert.deepEqual(parse('sep=,\n1a,1b\n3,2', [1]), [[1, { first: 3, second: 2 }]]);
  assert.throws(() => parse('1a;1b\n9;2', [1]), /CSV-Zeile 2/);
  assert.throws(() => parse('sep=;\n1a;1b\n9;2', [1]), /CSV-Zeile 3/);
  assert.throws(() => parse('sep=;', [1]), /Kopfzeile/);
});

test('BE2-CSV accepts a separator declaration for the largest possible selection', () => {
  const participantIds = Array.from({ length: 6000 }, (_, index) => index + 1);
  const text = `sep=;\n1a;1b\n${participantIds.map(() => '1;1').join('\n')}`;
  assert.equal(parse(text, participantIds).length, 6000);
});
