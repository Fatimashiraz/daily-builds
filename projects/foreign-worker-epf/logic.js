/* Pure functions for the foreign worker EPF check. Money is kept in sen (integers). */
(function (root) {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Split CSV text into rows of cells. Handles quotes, BOM, CRLF and , ; tab separators.
  function parseCSV(text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    var firstLine = text.split(/\r?\n/)[0] || '';
    var sep = ',', best = 0;
    [',', ';', '\t'].forEach(function (s) {
      var n = firstLine.split(s).length - 1;
      if (n > best) { best = n; sep = s; }
    });
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { q = false; } }
        else { cell += c; }
      } else if (c === '"') { q = true; }
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else { cell += c; }
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  // "RM 1,234.50" -> 123450. 0 is allowed (returns 0). Anything else invalid returns null.
  function parseAmountToSen(s) {
    if (s == null) return null;
    var t = String(s).trim().replace(/^RM\s*/i, '').replace(/,/g, '').trim();
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    var p = t.split('.');
    return parseInt(p[0], 10) * 100 + (p[1] ? parseInt((p[1] + '0').slice(0, 2), 10) : 0);
  }

  // "2" or "2.5" or "2%" -> basis points (200, 250). Must be above 0 and at most 100.
  function parseRateToBp(s) {
    var t = String(s == null ? '' : s).trim().replace(/%$/, '').trim();
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    var p = t.split('.');
    var bp = parseInt(p[0], 10) * 100 + (p[1] ? parseInt((p[1] + '0').slice(0, 2), 10) : 0);
    return bp > 0 && bp <= 10000 ? bp : null;
  }

  // Contribution in sen, rounded to the nearest sen (half up), integer maths only.
  function contributionSen(wageSen, bp) {
    return Math.floor((wageSen * bp + 5000) / 10000);
  }

  // Wage month "YYYY-MM" -> due date YYYY-MM-DD: the 15th of the next month. Wrong month -> null.
  function dueDate(month) {
    var a = /^(\d{4})-(\d{2})$/.exec(String(month || '').trim());
    if (!a) return null;
    var y = +a[1], m = +a[2];
    if (y < 2000 || y > 2100 || m < 1 || m > 12) return null;
    if (m === 12) { y += 1; m = 1; } else { m += 1; }
    return y + '-' + pad(m) + '-15';
  }

  function formatDate(iso) {
    var a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return a ? (+a[3]) + ' ' + MONTHS[+a[2] - 1] + ' ' + a[1] : '';
  }

  function formatRM(sen) {
    var neg = sen < 0; sen = Math.abs(sen);
    var r = Math.floor(sen / 100), c = sen % 100;
    return (neg ? '-' : '') + 'RM ' + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + pad(c);
  }

  function normId(s) { return String(s || '').toUpperCase().replace(/[\s-]+/g, ''); }

  function findCol(header, names) {
    for (var i = 0; i < header.length; i++) {
      var h = String(header[i]).trim().toLowerCase().replace(/[^a-z]/g, '');
      if (names.indexOf(h) >= 0) return i;
    }
    return -1;
  }

  // text: CSV with a header row (name, passport, wage). opts: {month:'YYYY-MM', rate:'2'}
  function analyse(text, opts) {
    opts = opts || {};
    var out = { ok: false, error: '', rows: [], totals: null, due: null };
    var bp = parseRateToBp(opts.rate);
    if (bp === null) { out.error = 'The EPF rate must be a number above 0, for example 2.'; return out; }
    var due = dueDate(opts.month);
    if (!due) { out.error = 'Choose the wage month, for example 2026-11.'; return out; }
    var data = parseCSV(text);
    if (!data.length) { out.error = 'There is no wage list yet. Paste it or load the demo.'; return out; }
    var head = data[0];
    var cName = findCol(head, ['name', 'workername', 'employee', 'employeename', 'nama']);
    var cId = findCol(head, ['passport', 'passportno', 'passportnumber', 'id', 'idno', 'workpass', 'passno']);
    var cWage = findCol(head, ['wage', 'wages', 'salary', 'pay', 'monthlywage', 'gaji']);
    if (cName < 0 || cId < 0 || cWage < 0) {
      out.error = 'The first row must have the headings name, passport and wage.';
      return out;
    }
    var seen = {}, rows = [], counted = 0, total = 0, wageTotal = 0, flagged = 0, i;
    for (i = 1; i < data.length; i++) {
      var r = data[i];
      var name = String(r[cName] == null ? '' : r[cName]).trim();
      var id = String(r[cId] == null ? '' : r[cId]).trim();
      var rawWage = String(r[cWage] == null ? '' : r[cWage]).trim();
      var wage = rawWage === '' ? null : parseAmountToSen(rawWage);
      var issues = [], counts = true;
      if (!name) issues.push('Name is missing');
      if (!id) issues.push('Passport number is missing');
      if (rawWage === '') { issues.push('Wage is missing'); counts = false; }
      else if (wage === null) { issues.push('Wage is not a valid amount'); counts = false; }
      else if (wage === 0) { issues.push('Wage is zero'); }
      if (id) {
        var k = normId(id);
        if (seen[k]) { issues.push('Same passport number as line ' + seen[k] + ' (not counted again)'); counts = false; }
        else { seen[k] = i + 1; }
      }
      var epf = counts && wage !== null ? contributionSen(wage, bp) : 0;
      if (counts && wage !== null) { counted++; total += epf; wageTotal += wage; }
      if (issues.length) flagged++;
      rows.push({ line: i + 1, name: name, passport: id, wageSen: wage, epfSen: epf, counted: counts && wage !== null, issues: issues });
    }
    if (!rows.length) { out.error = 'The list has headings but no workers.'; return out; }
    out.ok = true; out.rows = rows; out.due = due; out.bp = bp;
    out.totals = { workers: rows.length, counted: counted, flagged: flagged, wageSen: wageTotal, epfSen: total };
    return out;
  }

  var api = { parseCSV: parseCSV, parseAmountToSen: parseAmountToSen, parseRateToBp: parseRateToBp,
    contributionSen: contributionSen, dueDate: dueDate, formatDate: formatDate, formatRM: formatRM, analyse: analyse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EPF = api;
})(typeof self !== 'undefined' ? self : this);
