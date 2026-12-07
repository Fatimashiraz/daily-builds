# Foreign Worker EPF Check

## Who it is for
A small employer (kedai, workshop, restaurant, cleaning company) who pays foreign workers and has to send EPF every month.

## The problem
The wage list is often messy. A passport number is missing, a wage is blank, or the same worker is listed twice. Doing the EPF sums by hand is slow and easy to get wrong.

## How to use it
1. Choose the wage month. The EPF rate for each side starts at 2% and the minimum wage at RM 1,700.
2. Paste the wage list as CSV with the headings `name`, `passport` and `wage`, or upload a CSV file. Or press "Load demo data" to see an example with made-up workers.
3. Press "Check list". You see the employer share and the worker share for each worker, the total to pay to EPF, the date to pay by, and a note on every line that has a problem.

Everything runs in your browser. Nothing is uploaded anywhere.

## How the numbers are worked out
These follow the KWSP page "Contribution for Non-Malaysian Citizen Employees":
https://www.kwsp.gov.my/en/employer/responsibilities/non-malaysian-citizen-employees
- The employer pays 2% of the wage and the worker pays 2% (taken from the wage).
- Each share is rounded up to the next whole ringgit. KWSP's own example: RM 1,751 x 2% = RM 35.02, so RM 36 each side, RM 72 in total. The tests check this example.
- If a wage is below the minimum wage (RM 1,700 a month under the Minimum Wages Order 2024), the shares are worked out on the minimum wage, and the line is flagged.
- Pay by the 15th of the month after the wage month. The tool does not move this for weekends or public holidays.
- Money is handled in whole sen (integers), so there are no rounding errors.
- A line is not counted if the wage is missing, not a valid amount or zero, or if the passport number was already used on an earlier line (spaces, dashes and capital letters are ignored when comparing). A missing name or passport number is flagged but the line is still counted.

## Test result
`node logic.test.js` was run and printed "All tests passed". The expected answers were worked out by hand, including the KWSP example above. The demo list gives employer RM 187 + workers RM 187 = RM 374, also checked by hand.

## Limits
- Domestic workers (for example maids, cooks and drivers in a home) are not covered by this rule. Leave them out of the list.
- The list must contain only non-Malaysian workers with a passport and work pass. Malaysian staff use a different EPF table.
- If KWSP changes the rate or the minimum wage changes, type the new numbers in the boxes.
- Compare the total with the figure on the EPF system before you pay. This tool only does the sums. It is not legal advice.
- Demo data is fictional.
