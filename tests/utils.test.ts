import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, buildExpensesCsv } from '../src/utils/csv';
import { validateExpenseInput, PAYMENT_METHODS, MAX_AMOUNT } from '../src/utils/validation';
import { parseDateToYMD, formatLocalDateYMD } from '../src/utils/date';
import type { ExpenseItem } from '../src/types';

test('CSV cells escape quotes and neutralise formulas', () => {
  assert.equal(escapeCsvCell('a"b'), '"a""b"');
  assert.equal(escapeCsvCell('=2+5'), '"\'=2+5"');
  assert.equal(escapeCsvCell('+cmd'), '"\'+cmd"');
  assert.equal(escapeCsvCell('-cmd'), '"\'-cmd"');
  assert.equal(escapeCsvCell('@cmd'), '"\'@cmd"');
  assert.equal(escapeCsvCell('Swiggy #42?x=1'), '"Swiggy #42?x=1"');
});

test('buildExpensesCsv keeps # and ? in titles intact', () => {
  const items: ExpenseItem[] = [
    {
      id: 'abc',
      title: 'Bill #9? paid',
      amount: 100.5,
      category: 'Bills & Utilities',
      date: '2026-12-01',
      paymentMethod: 'UPI / GPay',
      notes: '=note',
    },
  ];
  const csv = buildExpensesCsv(items);
  assert.match(csv, /"Bill #9\? paid"/);
  assert.match(csv, /"'=note"/);
  assert.match(csv, /100\.50/);
});

const base = {
  title: 'Chai',
  amount: 140,
  category: 'Food & Dining',
  date: '2026-12-28',
  paymentMethod: 'Cash',
  notes: '',
};

test('validateExpenseInput accepts a normal expense', () => {
  assert.equal(validateExpenseInput(base, '2026-12-28'), null);
});

test('validateExpenseInput rejects bad amounts, future dates, long text', () => {
  assert.match(validateExpenseInput({ ...base, amount: -5 }, '2026-12-28')!, /greater than/);
  assert.match(validateExpenseInput({ ...base, amount: 0 }, '2026-12-28')!, /greater than/);
  assert.match(
    validateExpenseInput({ ...base, amount: MAX_AMOUNT + 1 }, '2026-12-28')!,
    /or less/,
  );
  assert.match(validateExpenseInput({ ...base, date: '2026-12-29' }, '2026-12-28')!, /future/);
  assert.match(validateExpenseInput({ ...base, date: '2026-02-31' }, '2026-12-28')!, /valid date/);
  assert.match(
    validateExpenseInput({ ...base, title: 'x'.repeat(121) }, '2026-12-28')!,
    /120 characters/,
  );
  assert.match(
    validateExpenseInput({ ...base, notes: 'x'.repeat(501) }, '2026-12-28')!,
    /500 characters/,
  );
  assert.match(validateExpenseInput({ ...base, title: '  ' }, '2026-12-28')!, /title/);
});

test('seed payment methods are selectable in the form', () => {
  assert.ok(PAYMENT_METHODS.includes('UPI / GPay'));
  assert.ok(PAYMENT_METHODS.includes('Amazon Pay / UPI'));
});

test('date parsing handles YMD and Indian DMY without timezone slip', () => {
  assert.equal(parseDateToYMD('2026-12-28'), '2026-12-28');
  assert.equal(parseDateToYMD('28/12/2026'), '2026-12-28');
  assert.equal(formatLocalDateYMD(new Date(2026, 11, 28, 23, 59)), '2026-12-28');
});
