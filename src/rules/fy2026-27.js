import { SOURCES } from './sources.js'

export default {
  id: '2026-27',
  label: 'Tax year 2026-27',
  period: 'April 2026 to March 2027',
  ends: '2027-03-31',
  act: 'Income-tax Act, 2025',
  salaryCertificate: 'Form 130 (earlier Form 16)',
  filing: { due: '2027-07-31', belated: '2027-12-31', source: SOURCES.filing2627 },

  rules: {
    // Rates. upTo: null means the highest slab.
    slabsNew: {
      name: 'New regime slabs',
      section: '202 (earlier 115BAC)',
      source: SOURCES.slabs2627,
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
      section: 'Finance Act 2026',
      source: SOURCES.slabs2627,
      value: [
        { upTo: 2_50_000, rate: 0 },
        { upTo: 5_00_000, rate: 0.05 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    slabsOldSenior: {
      name: 'Old regime slabs, 60 to 79',
      section: 'Finance Act 2026',
      source: SOURCES.slabs2627,
      value: [
        { upTo: 3_00_000, rate: 0 },
        { upTo: 5_00_000, rate: 0.05 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    slabsOldSuperSenior: {
      name: 'Old regime slabs, 80 and above',
      section: 'Finance Act 2026',
      source: SOURCES.slabs2627,
      value: [
        { upTo: 5_00_000, rate: 0 },
        { upTo: 10_00_000, rate: 0.20 },
        { upTo: null, rate: 0.30 },
      ],
    },
    surchargeNew: { name: 'Surcharge, new regime', value: [{ above: 50_00_000, rate: 0.10 }, { above: 1_00_00_000, rate: 0.15 }, { above: 2_00_00_000, rate: 0.25 }], section: 'Finance Act 2026', source: SOURCES.slabs2627 },
    surchargeOld: { name: 'Surcharge, old regime', value: [{ above: 50_00_000, rate: 0.10 }, { above: 1_00_00_000, rate: 0.15 }, { above: 2_00_00_000, rate: 0.25 }, { above: 5_00_00_000, rate: 0.37 }], section: 'Finance Act 2026', source: SOURCES.slabs2627 },
    cess: { name: 'Health and education cess', value: 0.04, section: 'Finance Act 2026', source: SOURCES.slabs2627 },
    rebateNew: { name: 'Rebate, new regime', value: { incomeLimit: 12_00_000, max: 60_000 }, section: '156 (earlier 87A)', source: SOURCES.slabs2627 },
    rebateOld: { name: 'Rebate, old regime', value: { incomeLimit: 5_00_000, max: 12_500 }, section: '156 (earlier 87A)', source: SOURCES.slabs2627 },

    // Salary
    standardDeductionNew: { name: 'Standard deduction, new regime', value: 75_000, section: '19 (earlier 16)', source: SOURCES.deductions2627 },
    standardDeductionOld: { name: 'Standard deduction, old regime', value: 50_000, section: '19 (earlier 16)', source: SOURCES.deductions2627 },
    professionalTaxCap: { name: 'Professional tax', value: 2_500, section: '19 (earlier 16)', source: SOURCES.deductions2627 },
    // Share of basic salary, by city group. newMetro = Bengaluru, Hyderabad, Pune, Ahmedabad.
    hraCityShare: { name: 'House rent allowance', value: { metro: 0.50, newMetro: 0.50, nonMetro: 0.40 }, section: 'Schedule III, rule 279 (earlier 10(13A))', source: SOURCES.hra2627 },
    employerNPSShare: { name: 'Employer NPS', value: { new: 0.14, oldGovernment: 0.14, oldPrivate: 0.10 }, section: '124 (earlier 80CCD(2))', source: SOURCES.deductions2627 },

    // Old regime deductions
    cap80C: { name: 'Investments (80C)', value: 1_50_000, section: '123 (earlier 80C)', source: SOURCES.deductions2627 },
    capOwnNPS: { name: 'Your own NPS', value: 50_000, section: '124 (earlier 80CCD(1B))', source: SOURCES.deductions2627 },
    healthInsurance: { name: 'Health insurance', value: { below60: 25_000, senior: 50_000 }, section: '126 (earlier 80D)', source: SOURCES.deductions2627 },
    homeLoanInterest: { name: 'Home loan interest', value: 2_00_000, section: '22 (earlier 24(b))', source: SOURCES.deductions2627 },
    savingsInterest: { name: 'Savings interest, below 60', value: 10_000, section: '153 (earlier 80TTA)', source: SOURCES.deductions2627 },
    seniorInterest: { name: 'Savings and FD interest, 60 and above', value: 50_000, section: '153 (earlier 80TTB)', source: SOURCES.deductions2627 },

    // Rent, freelance work and gains
    rentShareAllowed: { name: 'Flat 30% deduction on rent', value: 0.30, section: '22 (earlier 24(a))', source: SOURCES.house },
    houseLossLimit: { name: 'House loss usable against other income (old regime)', value: 2_00_000, section: '109 (earlier 71)', source: SOURCES.house },
    freelance: { name: 'Freelance income at a flat 50%', value: { share: 0.50, limit: 50_00_000, digitalLimit: 75_00_000 }, section: '58 (earlier 44ADA)', source: SOURCES.freelance },
    gainsEquityShort: { name: 'Short-term gains on listed shares and equity funds', value: 0.20, section: '196 (earlier 111A)', source: SOURCES.gains },
    gainsEquityLong: { name: 'Long-term gains on listed shares and equity funds', value: { rate: 0.125, exempt: 1_25_000 }, section: '198 (earlier 112A)', source: SOURCES.gains },
    gainsOtherLong: { name: 'Other long-term gains', value: 0.125, section: '197 (earlier 112)', source: SOURCES.gains },
    crypto: { name: 'Crypto gains', value: 0.30, section: '194 (earlier 115BBH)', source: SOURCES.crypto },
    surchargeCapOnGains: { name: 'Highest surcharge on dividends and capital gains', value: 0.15, section: 'Finance Act 2026', source: SOURCES.slabs2627 },
  },
}
