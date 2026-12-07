'use strict';
const assert = require('assert');
const L = require('./logic.js');

// Amounts, worked by hand
assert.strictEqual(L.parseAmountToSen('1,500.50'), 150050);
assert.strictEqual(L.parseAmountToSen('RM 1700'), 170000);
assert.strictEqual(L.parseAmountToSen('0'), 0);
assert.strictEqual(L.parseAmountToSen('abc'), null);
assert.strictEqual(L.parseAmountToSen('-5'), null);
assert.strictEqual(L.parseAmountToSen(''), null);
assert.strictEqual(L.parseAmountToSen(null), null);
assert.strictEqual(L.formatRM(170000), 'RM 1,700.00');
assert.strictEqual(L.formatRM(5), 'RM 0.05');

// Shortfall: 1700.00 - 1550.50 = 149.50
assert.strictEqual(L.shortfallSen(155050, 170000), 14950);
assert.strictEqual(L.shortfallSen(170000, 170000), 0);   // exactly at minimum is fine
assert.strictEqual(L.shortfallSen(250000, 170000), 0);
assert.strictEqual(L.shortfallSen(0, 170000), 170000);

// Whole list. Minimum RM 1,700.
const csv = 'name,pay\nA,1500\nB,"1,700.00"\nC,2000\nD,1650.50\n';
let r = L.analyse(csv, { minWage: '1700' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.staff, 4);
assert.strictEqual(r.totals.counted, 4);
assert.strictEqual(r.totals.below, 2);
// A short by 200.00, D short by 49.50 => 249.50
assert.strictEqual(r.totals.shortfallSen, 24950);
assert.strictEqual(r.rows[0].shortfallSen, 20000);
assert.strictEqual(r.rows[1].below, false);
assert.strictEqual(r.rows[3].shortfallSen, 4950);

// Bad minimum wage
assert.strictEqual(L.analyse(csv, { minWage: '' }).ok, false);
assert.strictEqual(L.analyse(csv, { minWage: '0' }).ok, false);
assert.strictEqual(L.analyse(csv, { minWage: 'abc' }).ok, false);
// Empty list, missing headings, headings only
assert.strictEqual(L.analyse('', { minWage: '1700' }).ok, false);
assert.strictEqual(L.analyse('x,y\n1,2', { minWage: '1700' }).ok, false);
assert.strictEqual(L.analyse('name,pay\n', { minWage: '1700' }).ok, false);

// Invalid lines are flagged and not counted; zero pay and missing name
r = L.analyse('name,pay\nA,abc\nB,\nC,0\n,1600\nD,1600', { minWage: '1700' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.staff, 5);
assert.strictEqual(r.totals.counted, 2);
assert.strictEqual(r.totals.flagged, 4);
assert.strictEqual(r.totals.below, 2);
assert.strictEqual(r.totals.shortfallSen, 20000);   // 100 + 100
assert.ok(r.rows[3].issues[0].indexOf('name is missing') >= 0);

// Duplicate (same name, same pay) counted once; same name, different pay both counted
r = L.analyse('name,pay\nSiti,1500\n siti ,1500\nSiti,1800', { minWage: '1700' });
assert.strictEqual(r.totals.counted, 2);
assert.strictEqual(r.totals.below, 1);
assert.strictEqual(r.totals.shortfallSen, 20000);
assert.strictEqual(r.rows[1].counted, false);

// Semicolon separator, BOM, CRLF
r = L.analyse('﻿nama;gaji\r\nAli;1600\r\n', { minWage: '1700' });
assert.strictEqual(r.ok, true);
assert.strictEqual(r.totals.shortfallSen, 10000);

console.log('All tests passed');
