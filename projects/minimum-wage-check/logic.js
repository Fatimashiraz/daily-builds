/* Pure functions for the minimum wage check. Money is kept in sen (integers). */
(function (root) {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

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

  function formatRM(sen) {
    var neg = sen < 0; sen = Math.abs(sen);
    var r = Math.floor(sen / 100), c = sen % 100;
    return (neg ? '-' : '') + 'RM ' + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + pad(c);
  }

  function normName(s) { return String(s || '').trim().replace(/\s+/g, ' ').toUpperCase(); }

  function findCol(header, names) {
    for (var i = 0; i < header.length; i++) {
      var h = String(header[i]).trim().toLowerCase().replace(/[^a-z]/g, '');
      if (names.indexOf(h) >= 0) return i;
    }
    return -1;
  }

  // Shortfall in sen for one person: how much more to reach the minimum. 0 if at or above it.
  function shortfallSen(paySen, minSen) { return paySen < minSen ? minSen - paySen : 0; }

  // text: CSV with a header row (name, pay). opts: {minWage:'1700'}
  function analyse(text, opts) {
    opts = opts || {};
    var out = { ok: false, error: '', rows: [], totals: null };
    var minSen = parseAmountToSen(opts.minWage);
    if (minSen === null || minSen === 0) { out.error = 'Type the minimum wage you want to check against, for example 1700.'; return out; }
    var data = parseCSV(text);
    if (!data.length) { out.error = 'There is no staff list yet. Paste it or load the demo.'; return out; }
    var head = data[0];
    var cName = findCol(head, ['name', 'staff', 'employee', 'employeename', 'staffname', 'nama']);
    var cPay = findCol(head, ['pay', 'basicpay', 'basic', 'wage', 'wages', 'salary', 'monthlypay', 'gaji']);
    if (cName < 0 || cPay < 0) { out.error = 'The first row must have the headings name and pay.'; return out; }
    var seen = {}, rows = [], i;
    var t = { staff: 0, counted: 0, below: 0, flagged: 0, shortfallSen: 0 };
    for (i = 1; i < data.length; i++) {
      var r = data[i];
      var name = String(r[cName] == null ? '' : r[cName]).trim();
      var raw = String(r[cPay] == null ? '' : r[cPay]).trim();
      var pay = raw === '' ? null : parseAmountToSen(raw);
      var issues = [], counts = true, below = false, gap = 0;
      if (!name) issues.push('name is missing');
      if (raw === '') { issues.push('pay is missing'); counts = false; }
      else if (pay === null) { issues.push('pay "' + raw + '" is not an amount'); counts = false; }
      else if (pay === 0) { issues.push('pay is 0, check this line'); counts = false; }
      if (name && pay !== null) {
        var key = normName(name) + '|' + pay;
        if (seen[key]) { issues.push('same name and pay as line ' + seen[key] + ', counted once'); counts = false; }
        else seen[key] = i + 1;
      }
      if (counts) {
        gap = shortfallSen(pay, minSen);
        if (gap > 0) { below = true; t.below++; t.shortfallSen += gap; }
        t.counted++;
      }
      if (issues.length) t.flagged++;
      t.staff++;
      rows.push({ line: i + 1, name: name, paySen: pay, counted: counts, below: below, shortfallSen: gap, issues: issues });
    }
    if (!rows.length) { out.error = 'The list has headings but no staff rows.'; return out; }
    out.ok = true; out.rows = rows; out.totals = t; out.minSen = minSen;
    return out;
  }

  var api = { parseCSV: parseCSV, parseAmountToSen: parseAmountToSen, formatRM: formatRM, shortfallSen: shortfallSen, analyse: analyse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MW = api;
})(typeof window !== 'undefined' ? window : this);
