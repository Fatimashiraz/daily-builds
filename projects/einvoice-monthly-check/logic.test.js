'use strict';
const assert = require('assert');
const L = require('./logic.js');

// Amounts
assert.strictEqual(L.parseAmountToSen('12.50'), 1250);
assert.strictEqual(L.parseAmountToSen('RM 1,234.5'), 123450);
assert.strictEqual(L.parseAmountToSen('10000'), 1000000);
assert.strictEqual(L.parseAmountToSen('0'), null);       // zero
assert.strictEqual(L.parseAmountToSen(''), null);        // empty
assert.strictEqual(L.parseAmountToSen('abc'), null);     // invalid
assert.strictEqual(L.parseAmountToSen('-5.00'), null);   // negative
assert.strictEqual(L.parseAmountToSen('1.234'), null);   // too many decimals

// Dates
assert.strictEqual(L.parseDate('2026-12-06'), '2026-12-06');
assert.strictEqual(L.parseDate('6/12/2026'), '2026-12-06');
assert.strictEqual(L.parseDate('2026-02-29'), null);     // 2026 is not a leap year
assert.strictEqual(L.parseDate('2028-02-29'), '2028-02-29');
assert.strictEqual(L.parseDate('31/04/2026'), null);     // April has 30 days
assert.strictEqual(L.parseDate('2026-13-01'), null);
assert.strictEqual(L.parseDate(''), null);
assert.strictEqual(L.formatDate('2026-12-06'), '6 Dec 2026');
assert.strictEqual(L.formatMonth('2026-11'), 'Nov 2026');
assert.strictEqual(L.formatRM(123450), 'RM 1,234.50');
assert.strictEqual(L.formatRM(5), 'RM 0.05');
assert.strictEqual(L.formatRM(0), 'RM 0.00');
assert.strictEqual(L.formatRM(100000000), 'RM 1,000,000.00');

// Deadline: 7 days after month end
assert.strictEqual(L.deadline('2026-11'), '2026-12-07');
assert.strictEqual(L.deadline('2026-12'), '2027-01-07');  // across the year
assert.strictEqual(L.deadline('2026-02'), '2026-03-07');
assert.strictEqual(L.deadline('2026-11', 10), '2026-12-10');
assert.strictEqual(L.deadline('bad'), null);

// CSV
assert.deepStrictEqual(L.parseCSV('a,b\n"x,1",2\r\n'), [['a', 'b'], ['x,1', '2']]);
assert.deepStrictEqual(L.parseCSV('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
assert.deepStrictEqual(L.parseCSV(''), []);

// Classify: worked by hand.
// 100.00 + 250.50 consolidated = 350.50; 10,000.00 is NOT above RM10,000 so consolidated: 10,350.50 total;
// 10,000.01 and 15,000.00 need own e-invoice = 25,000.01; buyer-asked 50.00 is own too.
const csv = [
  'date,ref,amount,buyer asked',
  '2026-11-01,A1,100.00,',
  '2026-11-02,A2,250.50,no',
  '2026-11-03,A3,10000.00,',
  '2026-11-04,A4,10000.01,',
  '2026-11-05,A5,"15,000.00",',
  '2026-11-06,A6,50.00,yes',
  '2026-12-01,B1,80.00,'
].join('\n');
const c = L.classify(csv);
assert.strictEqual(c.error, '');
assert.strictEqual(c.problems.length, 0);
assert.strictEqual(c.sales.length, 7);
assert.deepStrictEqual(L.months(c.sales), ['2026-11', '2026-12']);
const nov = L.summarise(c.sales, '2026-11');
assert.strictEqual(nov.consolidated.count, 3);
assert.strictEqual(nov.consolidated.sen, 1035050);
assert.strictEqual(nov.own.count, 3);
assert.strictEqual(nov.own.sen, 2500001 + 5000);
assert.strictEqual(nov.total.sen, 1035050 + 2505001);
assert.strictEqual(nov.ownList[2].reason, 'Buyer asked for an e-invoice');
const dec = L.summarise(c.sales, '2026-12');
assert.strictEqual(dec.total.count, 1);
assert.strictEqual(dec.own.count, 0);
assert.strictEqual(L.summarise(c.sales, '2027-01').total.count, 0); // month with no sales

// Custom threshold: above RM 100.00
const c2 = L.classify(csv, { thresholdSen: 10000 });
assert.strictEqual(L.summarise(c2.sales, '2026-11').consolidated.count, 1); // only 100.00 (not above)... and nothing else
assert.strictEqual(L.summarise(c2.sales, '2026-11').consolidated.sen, 10000);

// Bad rows and duplicates are listed and left out of totals
const bad = L.classify('Tarikh,No,Jumlah\n2026-11-02,X1,10.00\n2026-11-02,x1,10.00\n2026-02-30,X2,5.00\n2026-11-03,X3,abc\n2026-11-03,X4,0\n');
assert.strictEqual(bad.sales.length, 1);
assert.strictEqual(bad.problems.length, 4);
assert.strictEqual(bad.problems[0].line, 3);
assert.ok(/line 2/.test(bad.problems[0].text));
assert.ok(/date/i.test(bad.problems[1].text));
assert.ok(/not a number/.test(bad.problems[2].text));
assert.ok(/not a number/.test(bad.problems[3].text));
assert.strictEqual(L.summarise(bad.sales, '2026-11').total.sen, 1000);

// Whole-file errors
assert.ok(L.classify('').error);
assert.ok(L.classify('   \n  ').error);
assert.ok(/amount/.test(L.classify('date,ref\n2026-11-01,A').error));
assert.ok(L.classify('date,amount\n').error);

console.log('All tests passed');
