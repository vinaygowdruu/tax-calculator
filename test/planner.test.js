import { test } from 'node:test'
import assert from 'node:assert/strict'
import { breakEven, levers } from '../src/planner.js'
import { computeTax } from '../src/taxEngine.js'

const base = { fy: '2026-27', ageGroup: 'below60', has80CItems: [], investments80C: {} }

test('break-even is the smallest extra deduction that makes the old regime win', () => {
  for (let grossSalaryMonthly = 1_20_000; grossSalaryMonthly < 4_00_000; grossSalaryMonthly += 7_321) {
    const p = { ...base, grossSalaryMonthly }
    const { status, amount } = breakEven(p)
    assert.equal(status, 'needs')
    const old = extra => computeTax({ ...p, whatIfDeduction: extra }).oldRegime.totalTax
    const target = computeTax(p).newRegime.totalTax
    assert.ok(old(amount) < target)
    assert.ok(old(amount - 1) >= target)
  }
})

test('break-even says "cannot" when new-regime tax is already zero', () => {
  assert.deepEqual(breakEven({ ...base, grossSalaryMonthly: 1_00_000 }), { status: 'cannot' })
})

const oldWins = {
  ...base, grossSalaryMonthly: 1_50_000, basicSalaryMonthly: 90_000, paysRent: true, hasHRA: true, hasHRAInSalary: true,
  hraMonthly: 45_000, monthlyRent: 60_000, cityType: 'metro', hasHomeLoan: true, loanOwnership: 'own', homeLoanInterest: 2_00_000,
  has80CItems: ['epf'], investments80C: { epf: 1_00_000 },
}
test('levers show the real saving, best first', () => {
  assert.equal(computeTax(oldWins).recommended, 'old')
  assert.deepEqual(breakEven(oldWins), { status: 'old-wins' })
  const { each, together } = levers(oldWins)
  const c = each.find(x => x.id === '80c')
  assert.equal(c.room, 50_000)
  const saved = computeTax(oldWins).bestTax - computeTax({ ...oldWins, investments80C: { epf: 1_50_000 } }).bestTax
  assert.equal(c.saving, saved)
  assert.ok(each.every((x, i) => i === 0 || each[i - 1].saving >= x.saving))
  assert.ok(together.saving >= each[0].saving)
})

test('no saving is claimed when the new regime still wins', () => {
  const { each } = levers({ ...base, grossSalaryMonthly: 1_50_000 })
  assert.ok(each.every(x => x.saving === 0))
})
