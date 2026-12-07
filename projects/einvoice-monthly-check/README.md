# E-invoice Monthly Check

## Who it is for
A small kedai, klinik, workshop or online seller in Malaysia that issues one consolidated e-invoice for small sales each month, and needs to know which sales must have their own e-invoice.

## The problem
At month end you have a long sales list. You must separate the sales for one consolidated e-invoice from the sales that need an e-invoice of their own, and add up each group. Doing it by hand in a spreadsheet is slow and easy to get wrong.

## How to use it
1. Upload a CSV file, or paste the list. The first row is the header.
2. Needed columns: `date` and `amount`. Optional: `ref` (receipt or order number, to find duplicates) and `buyer asked` (write `yes` if the customer asked for an e-invoice). Malay headers `tarikh` and `jumlah` also work.
3. Check the limit (default RM 10,000.00) and the number of days after month end (default 7). Change them if the rules change.
4. Press "Check the sales", or "Load demo data" to try it with made-up sales.

## How the numbers are worked out
- Amounts are kept in sen (whole numbers), so there are no rounding errors.
- A sale goes to "own e-invoice" if the buyer asked for one, or if the amount is **above** the limit. A sale exactly equal to the limit stays in the consolidated group.
- Every other sale goes to the consolidated group.
- The issue date is the last day of the month plus the number of days you set.
- Rows with a wrong date (for example 31 Nov), an amount that is not a number above zero, or the same reference as an earlier row are left out and listed. The first row with a reference is counted; later copies are not.

## Test result
`node logic.test.js` was run and printed "All tests passed". The expected totals were worked out by hand. The page was opened in a real browser (Chromium), the demo was loaded at 1280px and 390px width, in light and dark mode, with no console errors and no sideways scrolling.

## Limits
- This is not tax advice. Check the current LHDN rules yourself. The limit and the days are your own settings, not read from any official source.
- Refunds and negative amounts are not handled; they are listed as rows left out.
- Only dates in the forms 2026-11-30 and 30/11/2026 are read.
- It does not create or send any e-invoice. It only adds up what you give it.
- Everything runs in your browser. The demo data is made up.
