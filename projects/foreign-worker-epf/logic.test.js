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

// Each share (employer, employee) = wage x rate, cents rounded UP to the next ringgit (KWSP rule).
// KWSP's own example: RM 1,751 x 2% = RM 35.02 -> RM 36 each side, RM 72 in total.
assert.strictEqual(L.shareSen(175100, 200), 3600);
assert.strictEqual(L.shareSen(170000, 200), 3400);   // 34.00 exactly, no rounding
assert.strictEqual(L.shareSen(180050, 200), 3700);   // 36.01 -> 37
assert.strictEqual(L.shareSen(200000, 250), 5000);   // 50.00
assert.strictEqual(L.shareSen(0, 200), 0);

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

// Normal list: 1700 -> 34 + 34; 1800.50 -> 37 + 37; 1751 -> 36 + 36. Each side 107, total 214.
const good = 'name,passport,wage\nWorker A,X1111111,1700\nWorker B,X2222222,"1,800.50"\nWorker C,X3333333,1751\n';
let r = L.analyse(good, { month: '2026-11', rate: '2', minWage: '1700' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.employerSen, 10700);
assert.strictEqual(r.totals.employeeSen, 10700);
assert.strictEqual(r.totals.totalSen, 21400);
assert.strictEqual(r.totals.wageSen, 170000 + 180050 + 175100);
assert.strictEqual(r.totals.counted, 3);
assert.strictEqual(r.totals.flagged, 0);
assert.strictEqual(r.rows[2].totalSen, 7200);  // KWSP example worker
assert.strictEqual(r.due, '2026-12-15');

// Below the minimum wage: worked out on RM 1,700 (34 + 34) and flagged
r = L.analyse('name,passport,wage\nAli,Z1,1500\n', { month: '2026-11', rate: '2', minWage: '1700' });
assert.strictEqual(r.rows[0].baseSen, 170000);
assert.strictEqual(r.rows[0].totalSen, 6800);
assert.strictEqual(r.rows[0].counted, true);
assert.ok(/below the minimum wage of RM 1,700.00/.test(r.rows[0].issues.join('')));
// default minimum wage is 1700 when not given
assert.strictEqual(L.analyse('name,passport,wage\nAli,Z1,1500\n', { month: '2026-11', rate: '2' }).rows[0].baseSen, 170000);

// Problems: missing name, missing passport, missing wage, invalid wage, zero wage, duplicate (with spaces and case)
const bad = 'name,passport,wage\n,P1,1800\nB,,1800\nC,P3,\nD,P4,abc\nE,P5,0\nF,P6,1800\nG,p 6,1800\n';
r = L.analyse(bad, { month: '2026-11', rate: '2', minWage: '1700' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.workers, 7);
assert.strictEqual(r.totals.flagged, 6);   // every line except F (line 7)
assert.strictEqual(r.totals.counted, 3);   // lines 2, 3 and 7
assert.strictEqual(r.totals.employerSen, 3 * 3600);
assert.strictEqual(r.totals.totalSen, 6 * 3600);
assert.ok(r.rows[2].issues[0].indexOf('Wage is missing') === 0);
assert.strictEqual(r.rows[4].counted, false);  // zero wage
assert.ok(/Same passport number as line 7/.test(r.rows[6].issues.join('')));
assert.strictEqual(r.rows[6].counted, false);

// Errors
assert.strictEqual(L.analyse('', { month: '2026-11', rate: '2' }).ok, false);
assert.strictEqual(L.analyse(good, { month: '2026-11', rate: '0' }).ok, false);
assert.strictEqual(L.analyse(good, { month: '2026-11', rate: '2', minWage: 'x' }).ok, false);
assert.strictEqual(L.analyse(good, { month: '2026-15', rate: '2' }).ok, false);
assert.strictEqual(L.analyse('a,b,c\n1,2,3', { month: '2026-11', rate: '2' }).ok, false);
assert.strictEqual(L.analyse('name,passport,wage\n', { month: '2026-11', rate: '2' }).ok, false);

// Different headings, separator and rate: 2000 x 2.5% = 50.00 each side
r = L.analyse('Nama;Passport No;Gaji\nAli;Z9;2000', { month: '2026-12', rate: '2.5', minWage: '1700' });
assert.strictEqual(r.totals.employerSen, 5000);
assert.strictEqual(r.totals.totalSen, 10000);
assert.strictEqual(r.due, '2027-01-15');

console.log('All tests passed');
