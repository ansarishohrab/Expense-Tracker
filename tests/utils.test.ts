import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, buildExpensesCsv } from '../src/utils/csv';
import { validateExpenseInput, PAYMENT_METHODS, DEFAULT_PAYMENT_METHOD, MAX_AMOUNT } from '../src/utils/validation';
import { parseDateToYMD, formatLocalDateYMD, formatDisplayDate, extractYearMonth } from '../src/utils/date';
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

test('seed payment methods are selectable, without the GPay duplicate', () => {
  assert.ok(PAYMENT_METHODS.includes('UPI / Google Pay'));
  assert.equal(DEFAULT_PAYMENT_METHOD, 'UPI / Google Pay');
  assert.ok(PAYMENT_METHODS.includes('Amazon Pay / UPI'));
  assert.ok(!PAYMENT_METHODS.includes('UPI / GPay'));
  assert.equal(new Set(PAYMENT_METHODS).size, PAYMENT_METHODS.length);
});

test('date parsing handles YMD and Indian DMY without timezone slip', () => {
  assert.equal(parseDateToYMD('2026-12-28'), '2026-12-28');
  assert.equal(parseDateToYMD('2026/12/28'), '2026-12-28');
  assert.equal(parseDateToYMD('28/12/2026'), '2026-12-28');
  assert.equal(parseDateToYMD('28-12-2026'), '2026-12-28');
  assert.equal(parseDateToYMD('2026-12-28T10:30:00'), '2026-12-28');
  assert.equal(formatLocalDateYMD(new Date(2026, 11, 28, 23, 59)), '2026-12-28');
});

test('legacy bank-import dates normalize to YYYY-MM-DD (latest sorts first)', () => {
  // The exact rows from Sohrab's screenshot: Aug/Sep/Jun 2026 legacy
  // rows were rendering "26 Aug 9" etc. and sorting above December.
  assert.equal(parseDateToYMD('09-Aug-26'), '2026-08-09');
  assert.equal(parseDateToYMD('9 Aug 26'), '2026-08-09');
  assert.equal(parseDateToYMD('9-08-26'), '2026-08-09');
  assert.equal(parseDateToYMD('09-08-26'), '2026-08-09');
  assert.equal(parseDateToYMD('09/08/26'), '2026-08-09');
  assert.equal(parseDateToYMD('30-Sep-26'), '2026-09-30');
  assert.equal(parseDateToYMD('30-09-26'), '2026-09-30');
  assert.equal(parseDateToYMD('30 Jun 26'), '2026-06-30');
  assert.equal(parseDateToYMD('28-Dec-26'), '2026-12-28');
  assert.equal(parseDateToYMD('28 Dec 2026'), '2026-12-28');
  assert.equal(parseDateToYMD('09-August-2026'), '2026-08-09');
  assert.equal(parseDateToYMD('Aug 9, 2026'), '2026-08-09');
  assert.equal(parseDateToYMD('Dec 28 26'), '2026-12-28');
  assert.equal(parseDateToYMD('09-Aug-26 10:30'), '2026-08-09');
  assert.equal(parseDateToYMD('28/12/26, 2:30 PM'), '2026-12-28');
  assert.equal(parseDateToYMD('01-Jan-00'), '2000-01-01');
  assert.equal(parseDateToYMD('31-Dec-99'), '2099-12-31');

  // Normalized strings sort chronologically: Dec > Sep > Aug > Jun.
  const sorted = ['09-Aug-26', '2026-12-28', '30-06-26', '30-Sep-26']
    .map(parseDateToYMD)
    .sort((a, b) => b.localeCompare(a));
  assert.deepEqual(sorted, ['2026-12-28', '2026-09-30', '2026-08-09', '2026-06-30']);

  // Labels and month stats read the real date, not day-as-year.
  assert.equal(formatDisplayDate('9-08-26'), '09 Aug 2026');
  assert.equal(formatDisplayDate('2026-08-09'), '09 Aug 2026');
  assert.deepEqual(extractYearMonth('30-Sep-26'), { year: 2026, month: 8 });
});

test('invalid calendar dates are not silently rolled over', () => {
  assert.equal(parseDateToYMD('31-Feb-26'), '31-Feb-26');
  assert.equal(parseDateToYMD('29-02-26'), '29-02-26'); // 2026 not a leap year
  assert.equal(parseDateToYMD('29-Feb-28'), '2028-02-29'); // 2028 is
  assert.equal(parseDateToYMD('2026-13-01'), '2026-13-01');
  assert.equal(parseDateToYMD('32-01-26'), '32-01-26');
});

import { validateExpenseFields, CATEGORIES } from '../src/utils/validation';
import { pluralize } from '../src/utils/plural';

test('per-field validation gives a message for each invalid field', () => {
  const errors = validateExpenseFields(
    { title: ' ', amount: 0, category: 'Others', date: '2026-12-29', paymentMethod: 'Cash', notes: '' },
    '2026-12-28',
  );
  assert.match(errors.title!, /title/);
  assert.match(errors.amount!, /greater than ₹0/);
  assert.match(errors.date!, /cannot be in the future/);
  const neg = validateExpenseFields(
    { title: 'Chai', amount: -5, category: 'Others', date: '2026-12-28', paymentMethod: 'Cash' },
    '2026-12-28',
  );
  assert.match(neg.amount!, /greater than ₹0/);
  assert.equal(neg.title, undefined);
});

test('pluralize uses singular for 1', () => {
  assert.equal(pluralize(1, 'transaction'), '1 transaction');
  assert.equal(pluralize(2, 'transaction'), '2 transactions');
  assert.equal(pluralize(0, 'record'), '0 records');
  assert.equal(pluralize(1, 'record'), '1 record');
});

test('shared category list covers the form categories', () => {
  assert.ok(CATEGORIES.includes('Food & Dining'));
  assert.equal(CATEGORIES.length, 12);
});


import { groupExpensesByDate, dateGroupLabel } from '../src/utils/grouping';

test('expenses group by date with Today/Yesterday labels and totals', () => {
  const today = new Date(2026, 11, 28, 12, 0);
  const items: ExpenseItem[] = [
    { id: '1', title: 'Chai', amount: 60, category: 'Food & Dining', date: '2026-12-28' },
    { id: '2', title: 'Metro', amount: 120, category: 'Travel & Transport', date: '2026-12-28' },
    { id: '3', title: 'Groceries', amount: 500, category: 'Groceries', date: '2026-12-27' },
    { id: '4', title: 'Bill', amount: 900, category: 'Bills & Utilities', date: '2026-12-20' },
  ];
  const groups = groupExpensesByDate(items, today);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].label, 'Today');
  assert.equal(groups[0].total, 180);
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].label, 'Yesterday');
  assert.equal(groups[2].label, '20 Dec 2026');
  assert.equal(dateGroupLabel('2026-12-28', today), 'Today');
});
