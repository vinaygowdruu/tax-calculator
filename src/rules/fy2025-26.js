import { SOURCES } from './sources.js'

// Limits marked deductions2627 are listed there beside their old section numbers.
// They did not change between the two years; that page is about 2026-27.

export default {
  id: '2025-26',
  label: 'FY 2025-26',
  period: 'April 2025 to March 2026',
  ends: '2026-03-31',
  act: 'Income-tax Act, 1961',
  salaryCertificate: 'Form 16',
  filing: { due: '2026-07-31', belated: '2026-12-31', source: SOURCES.filing2526 },

  rules: {
    // Rates. upTo: null means the highest slab.
    slabsNew: {
      name: 'New regime slabs',
      section: '115BAC',
      source: SOURCES.slabs2526,
      value: [
        { upTo: 4_00_000, rate: 0 },
        { upTo: 8_00_000, rate: 0.05 },
        { upTo: 12_00_000, rate: 0.10 },
        { upTo: 16_00_000, rate: 0.15 },
        { upTo: 20_00_000, rate: 0.20 },
        { upTo: 24_00_000, rate: 0.25 },
        { upTo: null, rate: 0.30 },
      ],
    },
    slabsOldBelow60: {
      name: 'Old regime slabs, below 60',
      section: 'Finance Act 2025',
      source: SOURCES.slabs2526,
      value: [
        { upTo: 2_50_000, rate: 0 },
        { upTo: 5_00_000, rate: 0.05 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    slabsOldSenior: {
      name: 'Old regime slabs, 60 to 79',
      section: 'Finance Act 2025',
      source: SOURCES.slabs2526,
      value: [
        { upTo: 3_00_000, rate: 0 },
        { upTo: 5_00_000, rate: 0.05 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    slabsOldSuperSenior: {
      name: 'Old regime slabs, 80 and above',
      section: 'Finance Act 2025',
      source: SOURCES.slabs2526,
      value: [
        { upTo: 5_00_000, rate: 0 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    surchargeNew: { name: 'Surcharge, new regime', value: [{ above: 50_00_000, rate: 0.10 }, { above: 1_00_00_000, rate: 0.15 }, { above: 2_00_00_000, rate: 0.25 }], section: 'Finance Act 2025', source: SOURCES.surcharge2526 },
    surchargeOld: { name: 'Surcharge, old regime', value: [{ above: 50_00_000, rate: 0.10 }, { above: 1_00_00_000, rate: 0.15 }, { above: 2_00_00_000, rate: 0.25 }, { above: 5_00_00_000, rate: 0.37 }], section: 'Finance Act 2025', source: SOURCES.surcharge2526 },
    cess: { name: 'Health and education cess', value: 0.04, section: 'Finance Act 2025', source: SOURCES.slabs2526 },
    rebateNew: { name: 'Rebate, new regime', value: { incomeLimit: 12_00_000, max: 60_000 }, section: '87A', source: SOURCES.slabs2526 },
    rebateOld: { name: 'Rebate, old regime', value: { incomeLimit: 5_00_000, max: 12_500 }, section: '87A', source: SOURCES.slabs2526 },

    // Salary
    standardDeductionNew: { name: 'Standard deduction, new regime', value: 75_000, section: '16(ia)', source: SOURCES.slabs2526 },
    standardDeductionOld: { name: 'Standard deduction, old regime', value: 50_000, section: '16(ia)', source: SOURCES.slabs2526 },
    professionalTaxCap: { name: 'Professional tax', value: 2_500, section: '16(iii)', source: SOURCES.deductions2627 },
    // Share of basic salary, by city group. newMetro = Bengaluru, Hyderabad, Pune, Ahmedabad.
    hraCityShare: { name: 'House rent allowance', value: { metro: 0.50, newMetro: 0.40, nonMetro: 0.40 }, section: '10(13A)', source: SOURCES.hra2627 },
    employerNPSShare: { name: 'Employer NPS', value: { new: 0.14, oldGovernment: 0.14, oldPrivate: 0.10 }, section: '80CCD(2)', source: SOURCES.nps2526 },

    // Old regime deductions
    cap80C: { name: 'Investments (80C)', value: 1_50_000, section: '80C', source: SOURCES.deductions2627 },
    capOwnNPS: { name: 'Your own NPS', value: 50_000, section: '80CCD(1B)', source: SOURCES.deductions2627 },
    healthInsurance: { name: 'Health insurance', value: { below60: 25_000, senior: 50_000 }, section: '80D', source: SOURCES.deductions2627 },
    homeLoanInterest: { name: 'Home loan interest', value: 2_00_000, section: '24(b)', source: SOURCES.deductions2627 },
    savingsInterest: { name: 'Savings interest, below 60', value: 10_000, section: '80TTA', source: SOURCES.deductions2627 },
    seniorInterest: { name: 'Savings and FD interest, 60 and above', value: 50_000, section: '80TTB', source: SOURCES.deductions2627 },

    // Rent, freelance work and gains
    rentShareAllowed: { name: 'Flat 30% deduction on rent', value: 0.30, section: '24(a)', source: SOURCES.house },
    houseLossLimit: { name: 'House loss usable against other income (old regime)', value: 2_00_000, section: '71', source: SOURCES.house },
    freelance: { name: 'Freelance income at a flat 50%', value: { share: 0.50, limit: 50_00_000, digitalLimit: 75_00_000 }, section: '44ADA', source: SOURCES.freelance },
    gainsEquityShort: { name: 'Short-term gains on listed shares and equity funds', value: 0.20, section: '111A', source: SOURCES.gains },
    gainsEquityLong: { name: 'Long-term gains on listed shares and equity funds', value: { rate: 0.125, exempt: 1_25_000 }, section: '112A', source: SOURCES.gains },
    gainsOtherLong: { name: 'Other long-term gains', value: 0.125, section: '112', source: SOURCES.gains },
    crypto: { name: 'Crypto gains', value: 0.30, section: '115BBH', source: SOURCES.crypto },
    surchargeCapOnGains: { name: 'Highest surcharge on dividends and capital gains', value: 0.15, section: 'Finance Act 2025', source: SOURCES.surcharge2526 },
  },
}
