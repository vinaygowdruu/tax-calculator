/**
 * Tax engine. All functions are pure: same input, same answer.
 *
 * It holds the method only. Every rate and limit comes from src/rules/, chosen by data.fy.
 * Each regime returns `trace`: the lines that add up to the answer. A line has a
 * label, how it was worked out, a signed amount and the key of the rule behind it.
 * The tests check that income lines add up to gross income, deductions take it to
 * taxable income, and tax lines add up to the total.
 */

import { getYear, oldSlabs } from './rules/index.js'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const n = val => Number(val) || 0
const sum = list => list.reduce((a, b) => a + b, 0)
const inr = num => '₹' + Math.round(num).toLocaleString('en-IN')
const pct = share => `${+(share * 100).toFixed(2)}%`

/** Extra income the user can tick, and the answers that belong to each. */
export const MORE_INCOME = {
  dividends: ['dividends'],
  rent: ['rentReceived', 'municipalTax', 'rentLoanInterest'],
  shares: ['equityShort', 'equityLong'],
  otherGains: ['otherShort', 'otherLong'],
  crypto: ['cryptoGains'],
  freelance: ['freelanceReceipts'],
}

/** Read an answer from a ticked income type. Unticked means zero. */
function more(data, field) {
  const type = Object.keys(MORE_INCOME).find(k => MORE_INCOME[k].includes(field))
  return data.moreIncome?.includes(type) ? n(data[field]) : 0
}

/** Progressive slab tax, before rebate, surcharge and cess. */
export function applySlabs(income, slabs) {
  let tax = 0
  let prev = 0
  for (const { upTo, rate } of slabs) {
    const top = upTo === null ? income : Math.min(income, upTo)
    if (top > prev) tax += (top - prev) * rate
    if (upTo === null || income <= upTo) break
    prev = upTo
  }
  return Math.round(tax)
}

// ─── HRA exemption ────────────────────────────────────────────────────────────

export function calculateHRAExemption(data, rules = getYear(data.fy).rules) {
  if (!data.paysRent || !data.hasHRA || n(data.hraMonthly) === 0) return 0
  if (data.hasHRAInSalary === false) return 0

  const basic = n(data.basicSalaryMonthly) * 12
  const share = rules.hraCityShare.value[data.cityType] ?? rules.hraCityShare.value.nonMetro
  // The exemption is the lowest of these three, and never below zero.
  return Math.round(Math.max(0, Math.min(
    n(data.hraMonthly) * 12,
    share * basic,
    n(data.monthlyRent) * 12 - 0.10 * basic,
  )))
}

// ─── Freelance income ─────────────────────────────────────────────────────────

export function freelanceLimit(data) {
  const { limit, digitalLimit } = getYear(data.fy).rules.freelance.value
  return data.freelanceDigital ? digitalLimit : limit
}

// ─── Gains taxed at their own rates ───────────────────────────────────────────

/**
 * `normal` is income taxed by slab. If it is below the tax-free slab, the unused
 * part first covers gains (never crypto), starting with the highest rate.
 */
function taxOnGains(normal, gains, slabs, rules) {
  let unused = Math.max(0, slabs[0].upTo - normal)
  const cover = amount => {
    const used = Math.min(unused, amount)
    unused -= used
    return amount - used
  }
  const { rate: longRate, exempt } = rules.gainsEquityLong.value
  const short = cover(gains.equityShort)
  const other = cover(gains.otherLong)
  const long  = cover(Math.max(0, gains.equityLong - exempt))
  return {
    equityShort: { on: short, tax: Math.round(short * rules.gainsEquityShort.value) },
    otherLong:   { on: other, tax: Math.round(other * rules.gainsOtherLong.value) },
    equityLong:  { on: long,  tax: Math.round(long * longRate) },
    crypto:      { on: gains.crypto, tax: Math.round(gains.crypto * rules.crypto.value) },
  }
}

// ─── Surcharge ────────────────────────────────────────────────────────────────

const rateAt = (income, bands) => bands.reduce((rate, b) => (income > b.above ? b.rate : rate), 0)

/** Tax and surcharge, before relief, for one mix of income. No rebate applies this high. */
function withSurcharge({ normal, gains, dividends }, slabs, bands, rules) {
  const slabTax = applySlabs(normal, slabs)
  const g = taxOnGains(normal, gains, slabs, rules)
  const tax = slabTax + sum(Object.values(g).map(x => x.tax))

  const total = normal + sum(Object.values(gains))
  const limited = Math.min(dividends, normal) + gains.equityShort + gains.otherLong + gains.equityLong
  const dividendTax = normal > 0 ? slabTax * Math.min(dividends, normal) / normal : 0
  const limitedTax = dividendTax + g.equityShort.tax + g.otherLong.tax + g.equityLong.tax

  // Dividends and capital gains never bear more than 15%. The higher rates apply to
  // the rest only when the rest is itself above the 2 crore and 5 crore limits.
  const cap = rules.surchargeCapOnGains.value
  const limitedRate = Math.min(cap, rateAt(total, bands))
  const rate = Math.max(limitedRate, rateAt(total - limited, bands))
  const surcharge = Math.round((tax - limitedTax) * rate + limitedTax * limitedRate)
  return { tax, surcharge, rate, total, limited }
}

/** The same income with `cut` rupees less, taken from slab income first. */
function reduceBy(income, cut) {
  const out = { ...income, gains: { ...income.gains } }
  const take = Math.min(cut, out.normal)
  out.normal -= take
  let left = cut - take
  for (const k of ['crypto', 'equityShort', 'otherLong', 'equityLong']) {
    const t = Math.min(left, out.gains[k])
    out.gains[k] -= t
    left -= t
  }
  return out
}

/**
 * Surcharge with marginal relief: crossing a limit can never cost more than the
 * income earned above it. Two things can cross a limit: total income, and income
 * other than dividends and capital gains.
 */
export function calculateSurcharge(income, slabs, bands, rules) {
  const now = withSurcharge(income, slabs, bands, rules)
  if (now.rate === 0) return { rate: 0, surcharge: 0, relief: 0 }

  let relief = 0
  for (const crossing of new Set([now.total, now.total - now.limited])) {
    for (const { above } of bands) {
      const excess = crossing - above
      if (excess <= 0) continue
      const at = withSurcharge(reduceBy(income, excess), slabs, bands, rules)
      relief = Math.max(relief, now.tax + now.surcharge - (at.tax + at.surcharge + excess))
    }
  }
  relief = Math.min(now.surcharge, Math.round(relief))
  return { rate: now.rate, surcharge: now.surcharge - relief, relief }
}

// ─── One regime, start to finish ──────────────────────────────────────────────

function computeRegime(data, regime) {
  const { rules } = getYear(data.fy)
  const isNew = regime === 'new'
  const slabs = isNew ? rules.slabsNew.value : oldSlabs(rules, data.ageGroup)
  const slabRule = isNew ? 'slabsNew'
    : { senior: 'slabsOldSenior', superSenior: 'slabsOldSuperSenior' }[data.ageGroup] ?? 'slabsOldBelow60'
  const trace = []
  const line = (group, id, label, amount, how, rule) => {
    if (amount !== 0) trace.push({ group, id, label, amount, how, rule })
    return amount
  }

  // ── Income ──
  const basic = n(data.basicSalaryMonthly) * 12
  const npsPaid = data.hasEmployerNPS ? n(data.employerNPS) : 0
  const hasInterest = data.hasOtherIncome !== false
  const fd = hasInterest ? n(data.fdInterest) : 0
  const savings = hasInterest ? n(data.savingsInterest) : 0

  const salary = line('income', 'salary', 'Gross salary', Math.round(n(data.grossSalaryMonthly) * 12), `${inr(n(data.grossSalaryMonthly))} × 12 months`)
    + line('income', 'bonus', 'Bonus and incentives', n(data.bonus), 'As entered')
    + line('income', 'npsIncome', 'Employer NPS contribution', npsPaid, 'Counts as salary first, then deducted below', 'employerNPSShare')

  const receipts = more(data, 'freelanceReceipts')
  if (receipts > freelanceLimit(data)) {
    throw new RangeError(`Freelance receipts are above the ${inr(freelanceLimit(data))} limit for the flat 50% method`)
  }
  const dividends = more(data, 'dividends')
  let normal = salary
    + line('income', 'fd', 'FD interest', fd, 'As entered')
    + line('income', 'savings', 'Savings account interest', savings, 'As entered')
    + line('income', 'dividends', 'Dividends', dividends, 'Taxed by slab')
    + line('income', 'freelance', 'Freelance income', Math.round(receipts * rules.freelance.value.share), `${pct(rules.freelance.value.share)} of ${inr(receipts)} received`, 'freelance')
    + line('income', 'otherShort', 'Other short-term gains', more(data, 'otherShort'), 'Taxed by slab')

  // Rent: less municipal tax, less a flat 30%, less loan interest.
  const net = Math.max(0, more(data, 'rentReceived') - more(data, 'municipalTax'))
  const letOut = Math.round(net * (1 - rules.rentShareAllowed.value)) - more(data, 'rentLoanInterest')
  const rentHow = `${inr(net)} after municipal tax, less ${pct(rules.rentShareAllowed.value)}, less ${inr(more(data, 'rentLoanInterest'))} loan interest`
  // New regime: a loss on a rented-out house cannot reduce other income.
  normal += line('income', 'rent', letOut < 0 ? 'Loss on rented-out house' : 'Rental income', isNew ? Math.max(0, letOut) : letOut, rentHow, 'rentShareAllowed')

  const gains = {
    equityShort: more(data, 'equityShort'),
    otherLong: more(data, 'otherLong'),
    equityLong: more(data, 'equityLong'),
    crypto: more(data, 'cryptoGains'),
  }
  line('income', 'equityShort', 'Short-term gains on shares', gains.equityShort, 'Taxed at its own rate', 'gainsEquityShort')
  line('income', 'equityLong', 'Long-term gains on shares', gains.equityLong, 'Taxed at its own rate', 'gainsEquityLong')
  line('income', 'otherLong', 'Other long-term gains', gains.otherLong, 'Taxed at its own rate', 'gainsOtherLong')
  line('income', 'crypto', 'Crypto gains', gains.crypto, 'Taxed at its own rate', 'crypto')
  const gainsTotal = sum(Object.values(gains))
  const grossIncome = normal + gainsTotal

  // ── Deductions ──
  const d = {}
  const deduct = (key, id, label, amount, how, rule) => {
    d[key] = amount
    line('deduction', id, label, -amount, how, rule)
  }
  const capped = (paid, cap) => paid > cap ? `${inr(paid)} entered, limit ${inr(cap)}` : `${inr(paid)} entered, within the ${inr(cap)} limit`

  const stdRule = isNew ? 'standardDeductionNew' : 'standardDeductionOld'
  deduct('standardDeduction', 'standard', 'Standard deduction', Math.min(salary, rules[stdRule].value), 'Automatic for salary', stdRule)

  const npsShare = rules.employerNPSShare.value
  const share = isNew ? npsShare.new : data.employerType === 'government' ? npsShare.oldGovernment : npsShare.oldPrivate
  deduct('employerNPSDeduction', 'npsDeduction', 'Employer NPS', Math.min(npsPaid, Math.round(share * basic)), `Up to ${pct(share)} of basic salary (${inr(share * basic)})`, 'employerNPSShare')

  let houseLossUnused = 0
  if (isNew) {
    Object.assign(d, { professionalTaxDeduction: 0 })
    houseLossUnused = Math.max(0, -letOut)
  } else {
    const older = data.ageGroup === 'senior' || data.ageGroup === 'superSenior'
    const health = rules.healthInsurance.value
    const pt = data.hasProfTax ? n(data.professionalTax) : 0
    deduct('professionalTaxDeduction', 'professionalTax', 'Professional tax', Math.min(pt, rules.professionalTaxCap.value), capped(pt, rules.professionalTaxCap.value), 'professionalTaxCap')
    deduct('hraExemption', 'hra', 'House rent allowance', calculateHRAExemption(data, rules), 'Lowest of HRA received, city share of basic, and rent less 10% of basic', 'hraCityShare')

    const invested = sum(data.has80CItems.map(k => n(data.investments80C[k])))
    deduct('deduction80C', '80c', 'Investments (80C)', Math.min(invested, rules.cap80C.value), capped(invested, rules.cap80C.value), 'cap80C')
    const ownNPS = data.hasPersonalNPS ? n(data.personalNPS) : 0
    deduct('deductionPersonalNPS', 'ownNPS', 'Your own NPS', Math.min(ownNPS, rules.capOwnNPS.value), capped(ownNPS, rules.capOwnNPS.value), 'capOwnNPS')

    const self = data.hasSelfInsurance ? n(data.selfInsurancePremium) : 0
    const selfCap = older ? health.senior : health.below60
    deduct('deduction80DSelf', 'healthSelf', 'Health insurance, you and family', Math.min(self, selfCap), capped(self, selfCap), 'healthInsurance')
    const parents = data.hasParentInsurance ? n(data.parentInsurancePremium) : 0
    const parentCap = data.parentsAbove60 ? health.senior : health.below60
    deduct('deduction80DParents', 'healthParents', 'Health insurance, parents', Math.min(parents, parentCap), capped(parents, parentCap), 'healthInsurance')
    d.deduction80D = d.deduction80DSelf + d.deduction80DParents

    const interestRule = older ? 'seniorInterest' : 'savingsInterest'
    const eligible = older ? fd + savings : savings
    deduct('deduction80TTA_TTB', 'interest', older ? 'Savings and FD interest' : 'Savings interest', Math.min(eligible, rules[interestRule].value), capped(eligible, rules[interestRule].value), interestRule)

    const loan = data.hasHomeLoan && data.loanOwnership !== 'other' ? n(data.homeLoanInterest) : 0
    deduct('deductionHomeLoanInterest', 'homeLoan', 'Home loan interest, own home', Math.min(loan, rules.homeLoanInterest.value), capped(loan, rules.homeLoanInterest.value), 'homeLoanInterest')
    // Both houses together can reduce other income by 2 lakh at most.
    houseLossUnused = Math.max(0, d.deductionHomeLoanInterest - letOut - rules.houseLossLimit.value)
    line('deduction', 'houseLossLimit', 'House loss above the yearly limit', houseLossUnused, `Only ${inr(rules.houseLossLimit.value)} can reduce other income this year`, 'houseLossLimit')

    if (n(data.whatIfDeduction)) deduct('whatIf', 'whatIf', 'Extra deduction being tried', n(data.whatIfDeduction), 'Planner')
  }

  // Deductions reduce slab income only. They can never reduce capital gains or crypto.
  const beforeFloor = normal + sum(trace.filter(l => l.group === 'deduction').map(l => l.amount))
  normal = Math.max(0, beforeFloor)
  line('deduction', 'floor', 'Deductions you cannot use', normal - beforeFloor, 'Slab income cannot go below zero')
  const taxableIncome = normal + gainsTotal

  // ── Tax ──
  const slabTax = line('tax', 'slab', 'Tax by slab', applySlabs(normal, slabs), `On ${inr(normal)}`, slabRule)
  const g = taxOnGains(normal, gains, slabs, rules)
  const gainsTax =
      line('tax', 'equityShortTax', 'Tax on short-term share gains', g.equityShort.tax, `${pct(rules.gainsEquityShort.value)} of ${inr(g.equityShort.on)}`, 'gainsEquityShort')
    + line('tax', 'equityLongTax', 'Tax on long-term share gains', g.equityLong.tax, `${pct(rules.gainsEquityLong.value.rate)} of ${inr(g.equityLong.on)}, after ${inr(rules.gainsEquityLong.value.exempt)} tax-free`, 'gainsEquityLong')
    + line('tax', 'otherLongTax', 'Tax on other long-term gains', g.otherLong.tax, `${pct(rules.gainsOtherLong.value)} of ${inr(g.otherLong.on)}`, 'gainsOtherLong')
    + line('tax', 'cryptoTax', 'Tax on crypto gains', g.crypto.tax, `${pct(rules.crypto.value)} of ${inr(g.crypto.on)}`, 'crypto')

  // Rebate. The income limit counts gains too. In the new regime the rebate covers slab
  // tax only; in the old regime it covers everything except long-term share gains.
  const rebateRule = isNew ? 'rebateNew' : 'rebateOld'
  const { incomeLimit, max } = rules[rebateRule].value
  const canCover = isNew ? slabTax : slabTax + gainsTax - g.equityLong.tax
  const rebate = taxableIncome <= incomeLimit ? Math.min(canCover, max) : 0
  line('tax', 'rebate', 'Rebate', -rebate, `Taxable income is within ${inr(incomeLimit)}`, rebateRule)

  // New regime only: just above the limit, slab tax cannot exceed the income above it.
  const marginalRelief = isNew && taxableIncome > incomeLimit
    ? Math.max(0, slabTax - (taxableIncome - incomeLimit)) : 0
  line('tax', 'relief', 'Marginal relief', -marginalRelief, `Slab tax cannot exceed the ${inr(taxableIncome - incomeLimit)} earned above ${inr(incomeLimit)}`, rebateRule)

  const surchargeRule = isNew ? 'surchargeNew' : 'surchargeOld'
  const sc = calculateSurcharge({ normal, gains, dividends }, slabs, rules[surchargeRule].value, rules)
  line('tax', 'surcharge', 'Surcharge', sc.surcharge, `${pct(sc.rate)}${gainsTotal + dividends > 0 ? `, at most ${pct(rules.surchargeCapOnGains.value)} on dividends and gains` : ''}${sc.relief ? `, less ${inr(sc.relief)} marginal relief` : ''}`, surchargeRule)

  const beforeCess = slabTax + gainsTax - rebate - marginalRelief + sc.surcharge
  const cess = line('tax', 'cess', 'Health and education cess', Math.round(beforeCess * rules.cess.value), `${pct(rules.cess.value)} of ${inr(beforeCess)}`, 'cess')

  return {
    regime, grossIncome, ...d,
    slabIncome: normal, taxableIncome,
    slabTax, gainsTax, rebate, marginalRelief,
    surcharge: sc.surcharge, surchargeRate: sc.rate, surchargeRelief: sc.relief,
    cess, totalTax: beforeCess + cess,
    houseLossUnused, trace,
  }
}

// ─── Compare, and set against tax already paid ────────────────────────────────

export function calculateTDSPosition(totalTax, tdsDeducted) {
  const diff = n(tdsDeducted) - totalTax
  if (diff > 0) return { type: 'refund', amount: diff }
  if (diff < 0) return { type: 'payable', amount: -diff }
  return { type: 'settled', amount: 0 }
}

export function computeTax(data) {
  const newRegime = computeRegime(data, 'new')
  const oldRegime = computeRegime(data, 'old')
  const recommended = newRegime.totalTax <= oldRegime.totalTax ? 'new' : 'old'
  const bestTax = Math.min(newRegime.totalTax, oldRegime.totalTax)
  const employerTDS = data.hasTDS ? n(data.tdsDeducted) : 0
  const bankTDS = n(data.bankTDS)

  return {
    newRegime, oldRegime, recommended, bestTax,
    savings: Math.abs(newRegime.totalTax - oldRegime.totalTax),
    tds: calculateTDSPosition(bestTax, employerTDS + bankTDS),
    tdsDeducted: employerTDS + bankTDS, employerTDS, bankTDS,
  }
}
