import { test } from 'node:test'
import assert from 'node:assert/strict'
import { YEARS, changedRules, filingAdvice, getYear, sectionLabel, todayInIndia, yearEnded } from '../src/rules/index.js'
import { computeTax } from '../src/taxEngine.js'

const [y2627, y2526] = YEARS

test('every rule in every year has a name, section and dated source', () => {
  for (const y of YEARS) {
    assert.deepEqual(Object.keys(y.rules).sort(), Object.keys(y2526.rules).sort(), `${y.id} has the same rules`)
    for (const [k, r] of Object.entries(y.rules)) {
      assert.ok(r.name && r.section && r.value !== undefined, `${y.id} ${k}`)
      assert.match(r.source.url, /^https:\/\//, `${y.id} ${k}`)
      assert.match(r.source.checked, /^\d{4}-\d\d-\d\d$/, `${y.id} ${k}`)
    }
  }
})

test('slabs rise in order and end with an open slab', () => {
  for (const y of YEARS) for (const [k, r] of Object.entries(y.rules)) {
    if (!k.startsWith('slabs')) continue
    r.value.slice(1).forEach((s, i) => {
      assert.ok(s.rate > r.value[i].rate, k)
      assert.ok(s.upTo === null || s.upTo > r.value[i].upTo, k)
    })
    assert.equal(r.value.at(-1).upTo, null)
  }
})

test('an unknown or missing year is refused', () => {
  assert.throws(() => getYear('2030-31'), /No tax rules/)
  assert.throws(() => computeTax({ grossSalaryMonthly: 1_00_000, has80CItems: [], investments80C: {} }), /No tax rules/)
})

test('only the HRA city list changed between the two years', () => {
  assert.deepEqual(changedRules(y2526, y2627), ['hraCityShare'])
})

const rent = {
  ageGroup: 'below60', has80CItems: [], investments80C: {}, grossSalaryMonthly: 1_50_000,
  basicSalaryMonthly: 75_000, paysRent: true, hasHRA: true, hasHRAInSalary: true, hraMonthly: 37_500, monthlyRent: 45_000,
}
for (const [city, before, after] of [['metro', 4_50_000, 4_50_000], ['newMetro', 3_60_000, 4_50_000], ['nonMetro', 3_60_000, 3_60_000]]) {
  test(`HRA for ${city}: ${before} in 2025-26, ${after} in 2026-27`, () => {
    const hra = fy => computeTax({ ...rent, fy, cityType: city }).oldRegime.hraExemption
    assert.deepEqual([hra('2025-26'), hra('2026-27')], [before, after])
  })
}

test('section names show the old number for 2026-27', () => {
  assert.equal(sectionLabel(y2526.rules.cap80C), 'Section 80C')
  assert.equal(sectionLabel(y2627.rules.cap80C), 'Section 123 (earlier 80C)')
  assert.equal(sectionLabel(y2627.rules.cess), 'Finance Act 2026')
})

test('filing advice follows the calendar', () => {
  assert.match(filingAdvice(y2627, '2026-12-28'), /still running.*31 July 2027/)
  assert.match(filingAdvice(y2526, '2026-07-31'), /last date to file is 31 July 2026/)
  assert.match(filingAdvice(y2526, '2026-08-01'), /late return until 31 December 2026.*only the new regime/)
  assert.match(filingAdvice(y2526, '2026-12-31'), /late return until 31 December 2026.*only the new regime/)
  assert.match(filingAdvice(y2526, '2027-01-01'), /have passed/)
  assert.equal(yearEnded(y2627, '2027-03-31'), false)
  assert.equal(yearEnded(y2627, '2027-04-01'), true)
})

test('the date is taken in Indian time', () => {
  assert.equal(todayInIndia(new Date('2026-12-31T19:00:00Z')), '2027-01-01')
})
