# Minimum Wage Check

## Who it is for
A small employer (kedai, klinik, tuition centre, workshop) who keeps a staff list with monthly basic pay and wants to see quickly who is below the minimum wage.

## The problem
When the minimum wage changes, checking every person by hand is slow and easy to get wrong.

## How to use it
1. Type the minimum wage in RM a month. The tool does not fill it in for you.
2. Paste the staff list as CSV with the headings `name` and `pay` (or upload a CSV file). Press "Check list".
3. Read the summary and the table. Rows with a note need your attention.
4. "Load demo data" shows a made-up example. The names are fictional and the RM 1,700.00 in the demo is only an example.

## How the numbers are worked out
- The minimum wage is the value you type. No rate is built in, so the tool is never out of date. Find the current amount and who is covered on the Ministry of Human Resources website (https://www.mohr.gov.my).
- Pay is compared in sen (whole numbers), so there are no rounding errors.
- If pay is below the minimum, the difference is minimum minus pay. Pay equal to the minimum is fine.
- The total is the sum of those differences for lines that are counted.
- Lines with a missing, zero or invalid pay are flagged and not counted. A second line with the same name and the same pay is flagged and counted once. A line with no name is flagged but still counted.

## Test result
`node logic.test.js` prints "All tests passed". The expected answers were worked out by hand (for example RM 1,550.50 against RM 1,700.00 needs RM 149.50 more). They cover normal input, pay exactly at the minimum, zero, empty input, invalid amounts, missing headings, duplicates and a missing name.

## Limits
- It checks monthly basic pay only. It does not work out hourly or daily pay, overtime, part-time staff or allowances.
- It does not know which workers the law covers. It is not legal advice.
