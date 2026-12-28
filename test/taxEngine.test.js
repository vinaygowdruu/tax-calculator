import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeTax, calculateHRAExemption } from '../src/taxEngine.js'

const base = { fy: '2025-26', ageGroup: 'below60', has80CItems: [], investments80C: {} }
const annual = (gross, extra = {}) => computeTax({ ...base, grossSalaryMonthly: gross / 12, ...extra })

// ── Gross salary ─────────────────────────────────────────────
test('tax is charged on gross salary, and correct TDS leaves nothing to refund', () => {
  const r = annual(18_00_000, {
    has80CItems: ['epf'], investments80C: { epf: 86_400 },
    hasProfTax: true, professionalTax: 2_400, hasTDS: true, tdsDeducted: 1_50_800,
  })
  assert.equal(r.newRegime.grossIncome, 18_00_000)
  assert.equal(r.newRegime.totalTax, 1_50_800)
  assert.deepEqual(r.tds, { type: 'settled', amount: 0 })
})

// ── 87A rebate, and relief just above 12 lakh ────────────────
for (const [gross, tax] of [[12_75_000, 0], [12_80_000, 5_200], [13_35_000, 62_400], [13_46_000, 73_476]]) {
  test(`new regime at gross ${gross} is ${tax}`, () => assert.equal(annual(gross).newRegime.totalTax, tax))
}

test('old regime: zero at 5 lakh taxable, no rebate above it', () => {
  assert.equal(annual(5_50_000).oldRegime.totalTax, 0)
  assert.equal(annual(5_60_000).oldRegime.totalTax, 15_080)
})

test('old regime exemption rises with age', () => {
  const at = ageGroup => annual(10_50_000, { ageGroup }).oldRegime.slabTax
  assert.deepEqual([at('below60'), at('senior'), at('superSenior')], [1_12_500, 1_10_000, 1_00_000])
})

// ── Employer NPS ─────────────────────────────────────────────
const nps = (amount, employerType) => annual(18_00_000, {
  basicSalaryMonthly: 75_000, hasEmployerNPS: true, employerNPS: amount, employerType,
})

test('employer NPS within the limit does not change new-regime tax', () => {
  const r = nps(1_26_000, 'private') // exactly 14% of 9,00,000
  assert.equal(r.newRegime.grossIncome, 19_26_000)
  assert.equal(r.newRegime.totalTax, 1_50_800)
})

test('old-regime limit is 10% for private and 14% for government employees', () => {
  assert.equal(nps(1_26_000, 'private').oldRegime.employerNPSDeduction, 90_000)
  assert.equal(nps(1_26_000, 'government').oldRegime.employerNPSDeduction, 1_26_000)
})

test('employer NPS above the limit is taxed', () => {
  assert.equal(nps(2_00_000, 'private').newRegime.taxableIncome, 17_25_000 + 74_000)
})

// ── Surcharge (published worked examples, cleartax.in) ───────
test('no surcharge at exactly 50 lakh taxable', () => {
  const r = annual(50_75_000).newRegime
  assert.equal(r.surcharge, 0)
  assert.equal(r.totalTax, 11_23_200)
})

test('new regime at 51 lakh taxable: surcharge limited by marginal relief', () => {
  const r = annual(51_75_000).newRegime
  assert.equal(r.surchargeRelief, 41_000)
  assert.equal(r.totalTax, 12_27_200)
})

test('old regime at 1.01 crore taxable: relief of 75,125', () => {
  const r = annual(1_01_50_000).oldRegime
  assert.equal(r.surchargeRelief, 75_125)
  assert.equal(r.totalTax, 33_21_500)
})

test('full 10% surcharge at 60 lakh gross', () => {
  assert.equal(annual(60_00_000).newRegime.totalTax, 15_52_980)
})

test('surcharge above 5 crore is 25% in the new regime and 37% in the old', () => {
  const r = annual(10_00_00_000)
  assert.equal(r.newRegime.surchargeRate, 0.25)
  assert.equal(r.oldRegime.surchargeRate, 0.37)
})

test('earning more never leaves you with less after tax', () => {
  for (const regime of ['newRegime', 'oldRegime']) {
    for (const edge of [50_00_000, 1_00_00_000, 2_00_00_000, 5_00_00_000]) {
      const std = regime === 'newRegime' ? 75_000 : 50_000
      let prev = -Infinity
      for (let taxable = edge - 12_000; taxable <= edge + 60_00_000; taxable += 12_000) {
        const { totalTax, cess } = annual(taxable + std)[regime]
        const left = taxable - (totalTax - cess) // the law gives no relief on cess
        assert.ok(left >= prev - 1, `${regime} at ${taxable}`)
        prev = left
      }
    }
  }
})

// ── HRA ──────────────────────────────────────────────────────
const rent = {
  ...base, basicSalaryMonthly: 75_000, paysRent: true, hasHRA: true, hraMonthly: 30_000,
  hasHRAInSalary: true, monthlyRent: 30_000, cityType: 'nonMetro',
}
test('HRA exemption is the lowest of the three limits', () => {
  assert.equal(calculateHRAExemption(rent), 2_70_000)
})
test('answering "No" to HRA removes the exemption', () => {
  assert.equal(calculateHRAExemption({ ...rent, hasHRAInSalary: false }), 0)
})

// ── Answers the user has switched off ────────────────────────
test('unticked professional tax and other income are ignored', () => {
  const r = annual(18_00_000, {
    hasProfTax: false, professionalTax: 2_400, hasOtherIncome: false, fdInterest: 1_00_000,
  })
  assert.equal(r.oldRegime.professionalTaxDeduction, 0)
  assert.equal(r.newRegime.grossIncome, 18_00_000)
})
