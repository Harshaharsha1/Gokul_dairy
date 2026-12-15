import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCsvContent, formatCsvTimestamp } from '../src/utils/csvExport.js';

test('CSV export formats UTF-8 BOM, quoting, and reflects Approved status cleanly', () => {
  const csv = buildCsvContent(
    ['Customer', 'Status', 'Approved', 'Approved By'],
    [
      ['Sharma', 'Approved', 'Yes', 'Demo "Admin"'],
      ['Rao', 'Pending Approval', 'No', ''],
    ]
  );
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"Sharma","Approved","Yes","Demo ""Admin"""'));
  assert.ok(csv.includes('"Rao","Pending Approval","No",""'));
});

test('formatCsvTimestamp handles empty and valid ISO timestamps safely', () => {
  assert.equal(formatCsvTimestamp(''), '');
  assert.equal(formatCsvTimestamp(null), '');
  assert.ok(formatCsvTimestamp('2026-12-15T05:30:00.000Z').length > 0);
});
