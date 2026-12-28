# TaxClarity

Indian income tax for salaried people and freelancers. It compares the old and new regimes, shows the working behind every rupee, and checks your answers against your papers.

It runs entirely in the browser. There is no server for tax data, no AI model, and no need for an internet connection.

> This is a learning project, not tax advice. Rules were checked against published guides, not the Act itself. Confirm on [incometax.gov.in](https://www.incometax.gov.in) before you file.

## What it does

| Feature | Where |
|---|---|
| Two years: FY 2025-26 and Tax year 2026-27 | `src/rules/` |
| Salary, bonus, interest, dividends, rent, freelance (flat 50%), shares, property, gold, crypto | `src/taxEngine.js` |
| Working for every rupee, with the rule and its source | `trace` in each result |
| Planner: break-even between regimes, and what each unused limit would save | `src/planner.js` |
| Mismatch finder: your answers against Form 16 and AIS figures, with the tax effect | `src/papers/` |

## Run it

```bash
npm ci
npm run dev      # open the address it prints
npm test         # needs only Node 20 or later, no packages
npm run build
```

## How it is put together

- **Rules are data.** Each year is one file. Every rule has a value, section number, source and date checked. The engine contains no rates, and an unknown year is refused.
- **The working is the calculation.** Each result carries the lines that add up to it.
- **The planner and mismatch finder have no tax formulas.** They change an input and run the engine again.

## Tests

- 5,000 made-up people: income, deductions and tax lines must each add up exactly, in both regimes.
- 2,000 made-up people: earning ₹1,000 more must never leave you with less, before cess, in the new regime.
- Slab tax is compared with a second, simpler method.
- Published worked examples for surcharge and marginal relief.

These tests prove the engine agrees with itself and with a few published examples. It has **not** been compared with the Income Tax Department's own calculator.

## Papers file

The mismatch finder reads our own simple CSV, not the official files:

```csv
document,kind,payer,amount,tds
form16,salary,Demo Pvt Ltd,1800000,150800
ais,fd_interest,Demo Bank,42000,4200
```

- `document`: `form16` or `ais`
- `kind`: `salary`, `fd_interest`, `savings_interest`, `dividend`, `rent`, `professional_fee`, `investments_80c`

If two papers disagree, it says so and corrects nothing.

## Known limits

- **Papers:** it cannot read real Form 16 PDFs, AIS files or broker statements. Repeats are found only when the payer's name, apart from punctuation and capitals, and the amount are the same.
- **Losses:** no losses on shares or property, and nothing carried between years.
- **Rebate:** sources disagree on whether gains count towards the ₹12 lakh limit. We count them, which is the stricter reading.
- **Freelance:** only the flat 50% method. No full accounts.
- **Foreign income:** no credit for tax paid abroad.
- **Late payment:** no interest or fees.
- Resident individuals only.

## Licence

MIT. See [LICENSE](LICENSE).
