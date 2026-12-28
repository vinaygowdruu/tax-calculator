import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MORE_INCOME, applySlabs, computeTax } from '../src/taxEngine.js'
import { YEARS, getYear } from '../src/rules/index.js'

const base = { fy: '2026-27', ageGroup: 'below60', has80CItems: [], investments80C: {} }
const at = (gross, extra = {}) => computeTax({ ...base, grossSalaryMonthly: gross / 12, ...extra })

test('share gains: 20% short term; 12.5% long term above 1.25 lakh', () => {
  const r = at(18_00_000, { moreIncome: ['shares'], equityShort: 1_00_000, equityLong: 3_25_000 }).newRegime
  assert.equal(r.gainsTax, 20_000 + 25_000)
  assert.equal(r.totalTax, 1_50_800 + 46_800)
})

test('crypto is 30%, and unused tax-free slab does not cover it', () => {
  const r = at(75_000, { moreIncome: ['crypto'], cryptoGains: 1_00_000 }).newRegime
  assert.equal(r.gainsTax, 30_000)
  assert.equal(r.totalTax, 31_200)
})

test('unused tax-free slab covers short-term share gains', () => {
  // Salary 2,75,000 less 75,000 leaves 2,00,000. The other 2,00,000 of the 4 lakh slab covers gains.
  const r = at(2_75_000, { moreIncome: ['shares'], equityShort: 2_50_000 }).newRegime
  assert.equal(r.gainsTax, 10_000)
})

test('new regime rebate never covers tax on gains', () => {
  const r = at(10_75_000, { moreIncome: ['shares'], equityShort: 1_00_000 }).newRegime
  assert.equal(r.rebate, r.slabTax)
  assert.equal(r.totalTax, 20_800)
})

test('gains count towards the 12 lakh rebate limit (our stricter reading)', () => {
  const r = at(12_75_000, { moreIncome: ['shares'], equityShort: 5_000 }).newRegime
  assert.equal(r.rebate, 0)
  assert.equal(r.slabTax - r.marginalRelief, 5_000)
})

test('old regime rebate covers short-term but not long-term share gains', () => {
  const old = extra => at(4_00_000, { ageGroup: 'senior', moreIncome: ['shares'], ...extra }).oldRegime
  // Slab tax 2,500 + 20,000 on gains, less the full 12,500 rebate, plus cess.
  assert.equal(old({ equityShort: 1_00_000 }).totalTax, 10_400)
  // Slab tax 2,500 is covered; 12.5% of 25,000 is not.
  assert.equal(old({ equityLong: 1_50_000 }).totalTax, 3_250)
})

test('rent: 30% off, then loan interest', () => {
  const rent = { moreIncome: ['rent'], rentReceived: 3_10_000, municipalTax: 10_000, rentLoanInterest: 60_000 }
  const r = at(18_00_000, rent)
  assert.equal(r.newRegime.taxableIncome, 17_25_000 + 1_50_000)
  assert.equal(r.oldRegime.taxableIncome, 17_50_000 + 1_50_000)
})

test('a rented-out house loss helps only the old regime, up to 2 lakh with your own home loan', () => {
  const r = at(18_00_000, {
    moreIncome: ['rent'], rentReceived: 2_00_000, rentLoanInterest: 3_00_000,
    hasHomeLoan: true, loanOwnership: 'own', homeLoanInterest: 1_50_000,
  })
  assert.equal(r.newRegime.taxableIncome, 17_25_000)
  assert.equal(r.oldRegime.taxableIncome, 17_50_000 - 2_00_000)
  assert.equal(r.oldRegime.houseLossUnused, 1_10_000) // 1,60,000 + 1,50,000 - 2,00,000
})

test('freelance: half of receipts is taxed, and the limit depends on cash', () => {
  const f = { moreIncome: ['freelance'], freelanceReceipts: 60_00_000 }
  assert.equal(at(0, { ...f, freelanceDigital: true }).newRegime.taxableIncome, 30_00_000)
  assert.throws(() => at(0, { ...f, freelanceDigital: false }), RangeError)
})

test('no standard deduction without salary', () => {
  assert.equal(at(0, { moreIncome: ['freelance'], freelanceReceipts: 20_00_000 }).newRegime.standardDeduction, 0)
})

test('unticking an income type removes it', () => {
  assert.equal(at(18_00_000, { moreIncome: [], cryptoGains: 5_00_000 }).newRegime.totalTax, 1_50_800)
})

test('deductions cannot reduce gains', () => {
  const r = at(1_00_000, { moreIncome: ['otherGains'], otherLong: 10_00_000, has80CItems: ['ppf'], investments80C: { ppf: 1_50_000 } }).oldRegime
  assert.equal(r.slabIncome, 0)
  assert.equal(r.taxableIncome, 10_00_000)
})

test('surcharge on gains stops at 15% when other income is below 2 crore', () => {
  const r = at(60_75_000, { moreIncome: ['otherGains'], otherLong: 5_00_00_000 }).newRegime
  assert.equal(r.surchargeRate, 0.15)
})

test('crypto does not get the 15% surcharge limit', () => {
  const r = at(75_000, { moreIncome: ['crypto'], cryptoGains: 3_00_00_000 }).newRegime
  assert.equal(r.surchargeRate, 0.25)
})

test('the unused tax-free slab is used once, not once per gain', () => {
  const r = at(2_75_000, { moreIncome: ['shares', 'otherGains'], equityShort: 2_50_000, otherLong: 2_00_000 }).newRegime
  assert.equal(r.gainsTax, 10_000 + 25_000)
})

test('other income crossing 2 crore, with large gains, gets marginal relief', () => {
  const left = extra => {
    const r = at(2_00_75_000 + extra, { moreIncome: ['otherGains'], otherLong: 3_00_00_000 }).newRegime
    return extra - (r.totalTax - r.cess)
  }
  assert.ok(left(12_000) >= left(0) - 2)
  assert.ok(at(2_00_87_000, { moreIncome: ['otherGains'], otherLong: 3_00_00_000 }).newRegime.surchargeRelief > 0)
})

// ── Thousands of made-up people ──────────────────────────────
function random(seed) { // mulberry32: the same seed gives the same people
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function person(rnd) {
  const maybe = p => rnd() < p
  const upTo = max => Math.round(rnd() ** 3 * max)
  const pick = list => list[Math.floor(rnd() * list.length)]
  const monthly = upTo(60_00_000)
  const basic = Math.round(monthly * (0.3 + rnd() * 0.3))
  return {
    fy: pick(YEARS).id, ageGroup: pick(['below60', 'senior', 'superSenior']),
    grossSalaryMonthly: monthly, basicSalaryMonthly: basic, bonus: maybe(0.4) ? upTo(20_00_000) : '',
    hasEmployerNPS: maybe(0.3), employerNPS: upTo(5_00_000), employerType: pick(['private', 'government']),
    hasProfTax: maybe(0.5), professionalTax: 2_400,
    hasOtherIncome: maybe(0.6), fdInterest: upTo(10_00_000), savingsInterest: upTo(1_00_000),
    moreIncome: Object.keys(MORE_INCOME).filter(() => maybe(0.3)),
    dividends: upTo(1_00_00_000), rentReceived: upTo(50_00_000), municipalTax: upTo(1_00_000), rentLoanInterest: upTo(40_00_000),
    equityShort: upTo(3_00_00_000), equityLong: upTo(3_00_00_000), otherShort: upTo(1_00_00_000), otherLong: upTo(6_00_00_000),
    cryptoGains: upTo(3_00_00_000), freelanceReceipts: upTo(75_00_000), freelanceDigital: true,
    paysRent: maybe(0.5), hasHRA: maybe(0.7), hasHRAInSalary: true, hraMonthly: Math.round(basic * 0.4), monthlyRent: upTo(2_00_000), cityType: pick(['metro', 'newMetro', 'nonMetro']),
    has80CItems: maybe(0.6) ? ['epf', 'ppf'] : [], investments80C: { epf: upTo(2_00_000), ppf: upTo(1_50_000) },
    hasPersonalNPS: maybe(0.3), personalNPS: upTo(1_00_000), hasSelfInsurance: maybe(0.5), selfInsurancePremium: upTo(60_000),
    hasParentInsurance: maybe(0.3), parentInsurancePremium: upTo(60_000), parentsAbove60: maybe(0.5),
    hasHomeLoan: maybe(0.3), loanOwnership: 'own', homeLoanInterest: upTo(6_00_000),
  }
}
const add = (r, group) => r.trace.filter(l => l.group === group).reduce((s, l) => s + l.amount, 0)

test('5,000 people: every rupee in the working adds up, and every rule exists', () => {
  const rnd = random(20261228)
  for (let i = 0; i < 5000; i++) {
    const p = person(rnd)
    const result = computeTax(p)
    for (const r of [result.newRegime, result.oldRegime]) {
      const who = `person ${i}, ${r.regime}`
      assert.equal(add(r, 'income'), r.grossIncome, who)
      assert.equal(r.grossIncome + add(r, 'deduction'), r.taxableIncome, who)
      assert.equal(add(r, 'tax'), r.totalTax, who)
      assert.ok(r.totalTax >= 0 && r.taxableIncome >= 0 && Number.isInteger(r.totalTax), who)
      for (const l of r.trace) assert.ok(l.how && (!l.rule || getYear(p.fy).rules[l.rule]), `${who}: ${l.id}`)
    }
  }
})

test('2,000 people: ₹1,000 more salary never leaves you with less in the new regime', () => {
  const rnd = random(7)
  for (let i = 0; i < 2000; i++) {
    const p = { ...person(rnd), hasEmployerNPS: false }
    const left = extra => {
      const r = computeTax({ ...p, bonus: Number(p.bonus) + extra }).newRegime
      return extra - (r.totalTax - r.cess)
    }
    assert.ok(left(1000) >= left(0) - 2, `person ${i}: ${left(1000)} < ${left(0)}`)
  }
})

test('slab tax matches a second, simpler method on 5,000 incomes', () => {
  const rnd = random(99)
  const slow = (income, slabs) => Math.round(slabs.reduce((tax, s, i) =>
    tax + Math.max(0, income - (i ? slabs[i - 1].upTo : 0)) * (s.rate - (i ? slabs[i - 1].rate : 0)), 0))
  for (let i = 0; i < 5000; i++) {
    const income = Math.round(rnd() * 80_00_000)
    for (const y of YEARS) for (const k of ['slabsNew', 'slabsOldBelow60', 'slabsOldSenior', 'slabsOldSuperSenior']) {
      assert.equal(applySlabs(income, y.rules[k].value), slow(income, y.rules[k].value), `${k} ${income}`)
    }
  }
})
