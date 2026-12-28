import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parsePapers, rupees } from '../src/papers/parse.js'
import { comparePapers } from '../src/papers/compare.js'
import { computeTax } from '../src/taxEngine.js'

const you = {
  fy: '2026-27', ageGroup: 'below60', has80CItems: [], investments80C: {}, moreIncome: [],
  grossSalaryMonthly: 1_50_000, hasOtherIncome: false, hasTDS: true, tdsDeducted: 1_50_800, bankTDS: '',
}
const head = 'document,kind,payer,amount,tds\n'
const check = (csv, data = you, opts) => comparePapers(data, parsePapers(head + csv).rows, opts)

test('amounts in Indian format', () => {
  assert.equal(rupees('₹18,00,000.40'), 18_00_000)
  for (const bad of ['', '-5', '1.2.3', '12k', '1e5']) assert.equal(rupees(bad), null, bad)
})

test('bad lines are reported with their line number, never guessed', () => {
  const { rows, errors } = parsePapers(`${head}ais,salary,"Demo, Ltd","18,00,000",0\nais,lottery,X,5,0\nform99,salary,X,5,0\nais,rent,X,-5,0\nais,rent,"X,5,0\nconstructor,salary,X,5,0`)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].payer, 'Demo, Ltd')
  assert.deepEqual(errors.map(e => e.slice(0, 6)), ['Line 3', 'Line 4', 'Line 5', 'Line 6', 'Line 7'])
  assert.match(parsePapers('a,b,c').errors[0], /first line/)
  assert.match(parsePapers('').errors[0], /first line/)
})

test('missing FD interest: finds it and the exact tax effect', () => {
  const { findings, after } = check('ais,fd_interest,Demo Bank,42000,4200')
  const f = findings.find(x => x.id === 'fd_interest')
  assert.equal(f.type, 'income-missing')
  assert.equal(f.taxEffect, 8_736)
  assert.deepEqual(f.lines, [2])
  assert.equal(after.bestTax, 1_50_800 + 8_736)
})

test('papers that agree with you produce no findings', () => {
  assert.deepEqual(check('form16,salary,X,1800000,150800\nais,salary,X,1800000,150800').findings, [])
})

test('when two papers disagree, we say so and correct nothing', () => {
  const { findings, after, before } = check('form16,salary,X,1800000,150800\nais,salary,X,1950000,150800')
  assert.deepEqual(findings.map(f => f.type), ['papers-disagree'])
  assert.equal(after.bestTax, before.bestTax)
})

test('income you declared beyond the papers is never removed', () => {
  const { findings, after, before } = check('ais,salary,X,1500000,150800')
  assert.equal(findings[0].type, 'income-higher')
  assert.equal(after.bestTax, before.bestTax)
})

test('unclaimed TDS is found once even when both papers show it', () => {
  const { findings, after } = check('form16,salary,X,1800000,170000\nais,salary,X,1800000,170000\nais,fd_interest,B,0,1000')
  assert.equal(findings.find(f => f.id === 'tds').type, 'tds-unclaimed')
  assert.equal(after.tdsDeducted, 1_71_000)
})

test('an exact repeat is flagged, and dropped only when you say so', () => {
  const csv = 'ais,dividend,Demo Motors Ltd,8500,0\nais,dividend,DEMO MOTORS LTD.,8500,0'
  const kept = check(csv)
  assert.equal(kept.repeats.length, 1)
  assert.equal(kept.fixed.dividends, 17_000)
  assert.equal(check(csv, you, { ignoreRepeats: true }).fixed.dividends, 8_500)
})

test('correcting salary does not count the bonus twice', () => {
  const { fixed } = check('form16,salary,X,2100000,0', { ...you, hasBonus: true, bonus: 2_00_000 })
  assert.equal(computeTax(fixed).newRegime.grossIncome, 21_00_000)
})

test('applying the corrections leaves nothing more to correct', () => {
  const csv = readFileSync(new URL('../public/sample-papers.csv', import.meta.url), 'utf8')
  const { rows, errors } = parsePapers(csv)
  assert.deepEqual(errors, [])
  const first = comparePapers(you, rows, { ignoreRepeats: true })
  assert.ok(first.findings.length >= 4)
  assert.deepEqual(comparePapers(first.fixed, rows, { ignoreRepeats: true }).findings, [])
})
