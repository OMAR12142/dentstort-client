import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCsvCell } from '../src/utils/exportReport.js';

test('formatCsvCell quotes values and escapes embedded quotes', () => {
  assert.equal(formatCsvCell('Normal Clinic'), '"Normal Clinic"');
  assert.equal(formatCsvCell('Clinic "Alpha", Cairo'), '"Clinic ""Alpha"", Cairo"');
  assert.equal(formatCsvCell(null), '""');
  assert.equal(formatCsvCell(1250), '"1250"');
});

test('formatCsvCell neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(formatCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(formatCsvCell('+123'), '"\'+123"');
  assert.equal(formatCsvCell('-500'), '"\'-500"');
  assert.equal(formatCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(formatCsvCell('\tIndented'), '"\'\tIndented"');
});
