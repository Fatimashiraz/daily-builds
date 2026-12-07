'use strict';
const assert = require('assert');
const L = require('./logic.js');

// Amounts
assert.strictEqual(L.parseAmountToSen('1,500.50'), 150050);
assert.strictEqual(L.parseAmountToSen('RM 1500'), 150000);
assert.strictEqual(L.parseAmountToSen('0'), 0);
assert.strictEqual(L.parseAmountToSen('abc'), null);
assert.strictEqual(L.parseAmountToSen('-5'), null);
assert.strictEqual(L.parseAmountToSen(''), null);
assert.strictEqual(L.parseAmountToSen('1.234'), null);

// Rate
assert.strictEqual(L.parseRateToBp('2'), 200);
assert.strictEqual(L.parseRateToBp('2.5%'), 250);
assert.strictEqual(L.parseRateToBp('0'), null);
assert.strictEqual(L.parseRateToBp('101'), null);
assert.strictEqual(L.parseRateToBp('x'), null);

// Contribution by hand: 1500.00 x 2% = 30.00; 1234.56 x 2% = 24.6912 -> 24.69; 1000.25 x 2% = 20.005 -> 20.01 (half up)
assert.strictEqual(L.contributionSen(150000, 200), 3000);
assert.strictEqual(L.contributionSen(123456, 200), 2469);
assert.strictEqual(L.contributionSen(100025, 200), 2001);
assert.strictEqual(L.contributionSen(0, 200), 0);

// Due date: 15th of next month
assert.strictEqual(L.dueDate('2026-11'), '2026-12-15');
assert.strictEqual(L.dueDate('2026-12'), '2027-01-15');
assert.strictEqual(L.dueDate('2026-13'), null);
assert.strictEqual(L.dueDate('2026-00'), null);
assert.strictEqual(L.dueDate(''), null);
assert.strictEqual(L.dueDate('Nov 2026'), null);

// Formatting
assert.strictEqual(L.formatDate('2026-12-15'), '15 Dec 2026');
assert.strictEqual(L.formatDate('bad'), '');
assert.strictEqual(L.formatRM(123456), 'RM 1,234.56');
assert.strictEqual(L.formatRM(5), 'RM 0.05');
assert.strictEqual(L.formatRM(0), 'RM 0.00');

// CSV
assert.deepStrictEqual(L.parseCSV('a;b\n"x;y";2\n'), [['a', 'b'], ['x;y', '2']]);
assert.deepStrictEqual(L.parseCSV(''), []);

// Normal list: 1500 -> 30.00, 1800.50 -> 36.01 (36.01 exactly), 1234.56 -> 24.69. Total 90.70
const good = 'name,passport,wage\nWorker A,X1111111,1500\nWorker B,X2222222,"1,800.50"\nWorker C,X3333333,1234.56\n';
let r = L.analyse(good, { month: '2026-11', rate: '2' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.epfSen, 3000 + 3601 + 2469);
assert.strictEqual(r.totals.wageSen, 150000 + 180050 + 123456);
assert.strictEqual(r.totals.counted, 3);
assert.strictEqual(r.totals.flagged, 0);
assert.strictEqual(r.due, '2026-12-15');

// Problems: missing name, missing passport, missing wage, invalid wage, zero wage, duplicate (with spaces and case)
const bad = 'name,passport,wage\n,P1,1000\nB,,1000\nC,P3,\nD,P4,abc\nE,P5,0\nF,P6,1000\nG,p 6,1000\n';
r = L.analyse(bad, { month: '2026-11', rate: '2' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.workers, 7);
assert.strictEqual(r.totals.flagged, 6);
assert.strictEqual(r.totals.counted, 4); // lines 2,3,6,7 (P1, no passport, zero wage, first P6)
assert.strictEqual(r.totals.epfSen, 2000 + 2000 + 0 + 2000);
assert.ok(r.rows[2].issues[0].indexOf('Wage is missing') === 0);
assert.ok(/Same passport number as line 7/.test(r.rows[6].issues.join('')));
assert.strictEqual(r.rows[6].counted, false);

// Errors
assert.strictEqual(L.analyse('', { month: '2026-11', rate: '2' }).ok, false);
assert.strictEqual(L.analyse(good, { month: '2026-11', rate: '0' }).ok, false);
assert.strictEqual(L.analyse(good, { month: '2026-15', rate: '2' }).ok, false);
assert.strictEqual(L.analyse('a,b,c\n1,2,3', { month: '2026-11', rate: '2' }).ok, false);
assert.strictEqual(L.analyse('name,passport,wage\n', { month: '2026-11', rate: '2' }).ok, false);

// Different headings and rate
r = L.analyse('Nama;Passport No;Gaji\nAli;Z9;2000', { month: '2026-12', rate: '2.5' });
assert.strictEqual(r.totals.epfSen, 5000);
assert.strictEqual(r.due, '2027-01-15');

console.log('All tests passed');
