# Foreign Worker EPF Check

## Who it is for
A small employer (kedai, workshop, restaurant, cleaning company) who pays foreign workers and has to send EPF every month.

## The problem
The wage list is often messy. A passport number is missing, a wage is blank, or the same worker is listed twice. Doing the EPF sums by hand is slow and easy to get wrong.

## How to use it
1. Choose the wage month and check the EPF rate (it starts at 2%).
2. Paste the wage list as CSV with the headings `name`, `passport` and `wage`, or upload a CSV file. Or press "Load demo data" to see an example with made-up workers.
3. Press "Check list". You see the EPF for each worker, the total, the due date, and a note on every line that has a problem.

Everything runs in your browser. Nothing is uploaded anywhere.

## How the numbers are worked out
- EPF for a worker = wage x rate, rounded to the nearest sen (half up). Money is handled in whole sen to avoid rounding errors.
- Total = the sum of the EPF of all counted workers.
- Due date = the 15th of the month after the wage month. The tool does not move it for weekends or public holidays.
- A line is not counted if the wage is missing or not a valid amount, or if the passport number was already used on an earlier line (spaces, dashes and capital letters are ignored when comparing). A missing name, a missing passport number or a zero wage is flagged but the line is still counted.

## Test result
`node logic.test.js` was run and printed "All tests passed". The expected answers were worked out by hand (for example RM 1,500.00 at 2% is RM 30.00, and RM 1,234.56 at 2% is RM 24.69).

## Limits
- It does not know which workers must contribute, or what rate applies to your workers. You enter the rate. Check with KWSP (EPF).
- It works out one rate for all workers. It does not work out the employee share separately.
- EPF may round amounts in its own way when you pay. Compare with the figure on the EPF system.
- The 15th due date is a simple rule in this tool. Confirm it with KWSP.
- Demo data is fictional.
