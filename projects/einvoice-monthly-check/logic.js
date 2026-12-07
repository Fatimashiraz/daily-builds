/* Pure functions for the e-invoice monthly check. Money is kept in sen (integers). */
(function (root) {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Split CSV text into rows of cells. Handles quotes, BOM, CRLF and , ; tab separators.
  function parseCSV(text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    var firstLine = text.split(/\r?\n/)[0] || '';
    var sep = ',';
    var best = 0;
    [',', ';', '\t'].forEach(function (s) {
      var n = firstLine.split(s).length - 1;
      if (n > best) { best = n; sep = s; }
    });
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else { q = false; }
        } else { cell += c; }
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

  // "RM 1,234.50" -> 123450. Returns null when it is not a plain positive amount.
  function parseAmountToSen(s) {
    if (s == null) return null;
    var t = String(s).trim().replace(/^RM\s*/i, '').replace(/,/g, '').trim();
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    var parts = t.split('.');
    var sen = parseInt(parts[0], 10) * 100 + (parts[1] ? parseInt((parts[1] + '0').slice(0, 2), 10) : 0);
    return sen > 0 ? sen : null;
  }

  function daysIn(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  // Accepts YYYY-MM-DD or D/M/YYYY (day first). Returns YYYY-MM-DD or null for a wrong date.
  function parseDate(s) {
    var t = String(s == null ? '' : s).trim(), y, m, d, a;
    if ((a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { y = +a[1]; m = +a[2]; d = +a[3]; }
    else if ((a = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) { d = +a[1]; m = +a[2]; y = +a[3]; }
    else return null;
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > daysIn(y, m)) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function formatDate(iso) {
    var a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return a ? (+a[3]) + ' ' + MONTHS[+a[2] - 1] + ' ' + a[1] : '';
  }

  function formatMonth(ym) {
    var a = /^(\d{4})-(\d{2})$/.exec(ym || '');
    return a ? MONTHS[+a[2] - 1] + ' ' + a[1] : '';
  }

  function formatRM(sen) {
    var neg = sen < 0, v = Math.abs(sen), r = Math.floor(v / 100), c = v % 100;
    var whole = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + 'RM ' + whole + '.' + pad(c);
  }

  // Last day to issue the consolidated e-invoice: a set number of days after month end (default 7).
  function deadline(ym, days) {
    var a = /^(\d{4})-(\d{2})$/.exec(ym || '');
    if (!a) return null;
    var y = +a[1], m = +a[2];
    var dt = new Date(Date.UTC(y, m - 1, daysIn(y, m) + (days == null ? 7 : days)));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  function findCol(header, names) {
    for (var i = 0; i < header.length; i++) {
      var h = String(header[i]).trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (names.indexOf(h) !== -1) return i;
    }
    return -1;
  }

  function isYes(s) { return /^(y|yes|ya|true|1)$/i.test(String(s == null ? '' : s).trim()); }

  // text: CSV with a header row. opts.thresholdSen: sales ABOVE this need their own e-invoice.
  // Returns every good row with its group, plus problems (skipped rows with a clear reason).
  function classify(text, opts) {
    opts = opts || {};
    var threshold = opts.thresholdSen == null ? 1000000 : opts.thresholdSen;
    var out = { sales: [], problems: [], error: '' };
    var rows = parseCSV(text);
    if (!rows.length) { out.error = 'The list is empty. Paste or upload a sales list with a header row.'; return out; }
    var h = rows[0];
    var cDate = findCol(h, ['date', 'tarikh', 'sale date', 'invoice date', 'order date']);
    var cAmt = findCol(h, ['amount', 'total', 'jumlah', 'sales', 'sale amount', 'amount rm', 'total rm']);
    var cRef = findCol(h, ['ref', 'reference', 'invoice', 'invoice no', 'receipt', 'receipt no', 'order', 'order no', 'order id', 'no']);
    var cAsk = findCol(h, ['buyer asked', 'buyer asked einvoice', 'einvoice requested', 'e invoice requested', 'buyer requested', 'requested']);
    var missing = [];
    if (cDate < 0) missing.push('date');
    if (cAmt < 0) missing.push('amount');
    if (missing.length) {
      out.error = 'The header row needs a "' + missing.join('" and "') + '" column. Found: ' + h.map(function (x) { return String(x).trim(); }).join(', ') + '.';
      return out;
    }
    var seen = {}, i, r, line, date, sen, ref, ask, group, reason;
    if (rows.length < 2) { out.error = 'There is a header but no sales rows.'; return out; }
    for (i = 1; i < rows.length; i++) {
      r = rows[i]; line = i + 1;
      date = parseDate(r[cDate]);
      if (!date) { out.problems.push({ line: line, ref: cRef >= 0 ? String(r[cRef] || '').trim() : '', text: 'Wrong or missing date "' + String(r[cDate] == null ? '' : r[cDate]).trim() + '". Use 2026-12-06 or 6/12/2026.' }); continue; }
      sen = parseAmountToSen(r[cAmt]);
      if (sen == null) { out.problems.push({ line: line, ref: cRef >= 0 ? String(r[cRef] || '').trim() : '', text: 'Amount "' + String(r[cAmt] == null ? '' : r[cAmt]).trim() + '" is not a number above zero.' }); continue; }
      ref = cRef >= 0 ? String(r[cRef] == null ? '' : r[cRef]).trim() : '';
      if (ref) {
        var key = ref.toLowerCase();
        if (seen[key]) { out.problems.push({ line: line, ref: ref, text: 'Same reference as line ' + seen[key] + '. Counted once, this copy is left out.' }); continue; }
        seen[key] = line;
      }
      ask = cAsk >= 0 && isYes(r[cAsk]);
      if (ask) { group = 'own'; reason = 'Buyer asked for an e-invoice'; }
      else if (sen > threshold) { group = 'own'; reason = 'Above ' + formatRM(threshold); }
      else { group = 'consolidated'; reason = ''; }
      out.sales.push({ line: line, ref: ref, date: date, month: date.slice(0, 7), sen: sen, group: group, reason: reason });
    }
    return out;
  }

  function months(sales) {
    var m = {};
    sales.forEach(function (s) { m[s.month] = true; });
    return Object.keys(m).sort();
  }

  // Totals for one month ("YYYY-MM").
  function summarise(sales, ym) {
    var res = { month: ym, consolidated: { count: 0, sen: 0 }, own: { count: 0, sen: 0 }, total: { count: 0, sen: 0 }, ownList: [], consolidatedList: [] };
    sales.forEach(function (s) {
      if (s.month !== ym) return;
      var g = res[s.group];
      g.count++; g.sen += s.sen;
      res.total.count++; res.total.sen += s.sen;
      (s.group === 'own' ? res.ownList : res.consolidatedList).push(s);
    });
    return res;
  }

  var api = { parseCSV: parseCSV, parseAmountToSen: parseAmountToSen, parseDate: parseDate, formatDate: formatDate, formatMonth: formatMonth, formatRM: formatRM, deadline: deadline, classify: classify, months: months, summarise: summarise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EInvoiceLogic = api;
})(typeof self !== 'undefined' ? self : this);
