/**
 * Tax engine. All functions are pure: same input, same answer.
 * It holds the method only. Every rate and limit comes from src/rules/, chosen by data.fy.
 */

import { getYear, oldSlabs } from './rules/index.js'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Convert empty string or undefined to 0 */
function n(val) {
  const num = Number(val)
  return isNaN(num) ? 0 : num
}

/**
 * Apply progressive slab tax.
 * slabs: [{ upTo, rate }] ordered from lowest to highest.
 * Returns total tax (before rebate/cess).
 */
export function applySlabs(income, slabs) {
  if (income <= 0) return 0
  let tax = 0
  let prev = 0

  for (const { upTo, rate } of slabs) {
    if (upTo === null) {
      // Highest slab — tax the remainder
      tax += (income - prev) * rate
      break
    }
    if (income <= upTo) {
      tax += (income - prev) * rate
      break
    }
    tax += (upTo - prev) * rate
    prev = upTo
  }

  return Math.round(tax)
}

/**
 * Surcharge with marginal relief.
 * Relief: crossing a limit can never cost more than the income earned above it.
 * Returns { rate, surcharge (after relief), relief }.
 */
export function calculateSurcharge(taxableIncome, tax, slabs, bands) {
  let band = -1
  bands.forEach((b, i) => { if (taxableIncome > b.above) band = i })
  if (band < 0) return { rate: 0, surcharge: 0, relief: 0 }

  const { above, rate } = bands[band]
  const full = Math.round(tax * rate)
  const rateAtLimit = band > 0 ? bands[band - 1].rate : 0
  const maxTax = applySlabs(above, slabs) * (1 + rateAtLimit) + (taxableIncome - above)
  const relief = Math.max(0, Math.round(tax + full - maxTax))
  return { rate, surcharge: full - relief, relief }
}

// ─── Step 1: Gross Total Income ───────────────────────────────────────────────

export function calculateGrossIncome(data) {
  const salary = n(data.grossSalaryMonthly) * 12
  const bonus  = n(data.bonus)
  // Employer NPS is part of salary income. It is added here in full, then
  // deducted up to the limit under Section 80CCD(2).
  const employerNPS = data.hasEmployerNPS ? n(data.employerNPS) : 0
  const interest = data.hasOtherIncome === false
    ? 0
    : n(data.fdInterest) + n(data.savingsInterest)
  return salary + bonus + employerNPS + interest
}

// ─── HRA Exemption ────────────────────────────────────────────────────────────

export function calculateHRAExemption(data, rules = getYear(data.fy).rules) {
  // Only applicable if user pays rent AND has HRA in salary
  if (!data.paysRent || !data.hasHRA || n(data.hraMonthly) === 0) return 0
  if (data.hasHRAInSalary === false) return 0

  const annualHRAReceived = n(data.hraMonthly) * 12
  const annualBasic       = n(data.basicSalaryMonthly) * 12
  const annualRentPaid    = n(data.monthlyRent) * 12
  const hraPct = rules.hraCityShare.value[data.cityType] ?? rules.hraCityShare.value.nonMetro

  const condition1 = annualHRAReceived
  const condition2 = hraPct * annualBasic
  const condition3 = annualRentPaid - 0.10 * annualBasic

  // Exemption = min of all three; cannot be negative
  return Math.round(Math.max(0, Math.min(condition1, condition2, condition3)))
}

// ─── Step 2: New Regime ───────────────────────────────────────────────────────

export function calculateNewRegimeTax(data) {
  const { rules } = getYear(data.fy)
  const slabs  = rules.slabsNew.value
  const { incomeLimit, max: rebateMax } = rules.rebateNew.value
  const grossIncome        = calculateGrossIncome(data)
  const annualBasic        = n(data.basicSalaryMonthly) * 12
  // Professional tax Section 16(iii) is NOT allowed in the new regime.
  // Only standard deduction Section 16(ia) and employer NPS 80CCD(2) apply.
  const employerNPS        = data.hasEmployerNPS
    ? Math.min(n(data.employerNPS), rules.employerNPSShare.value.new * annualBasic)
    : 0

  const taxableIncome = Math.max(
    0,
    grossIncome - rules.standardDeductionNew.value - employerNPS
  )

  const slabTax = applySlabs(taxableIncome, slabs)

  // Section 87A rebate — new regime
  let rebate = 0
  if (taxableIncome <= incomeLimit) {
    rebate = Math.min(slabTax, rebateMax)
  }

  // Marginal relief: if taxable income just above 12L, tax cannot exceed income above 12L
  let marginalRelief = 0
  let taxAfterRebate = Math.max(0, slabTax - rebate)
  if (taxableIncome > incomeLimit && rebate === 0) {
    const excess = taxableIncome - incomeLimit
    if (taxAfterRebate > excess) {
      marginalRelief = taxAfterRebate - excess
      taxAfterRebate = excess
    }
  }

  const sc = calculateSurcharge(taxableIncome, taxAfterRebate, slabs, rules.surchargeNew.value)

  const cess     = Math.round((taxAfterRebate + sc.surcharge) * rules.cess.value)
  const totalTax = taxAfterRebate + sc.surcharge + cess

  return {
    grossIncome,
    taxableIncome,
    standardDeduction: rules.standardDeductionNew.value,
    professionalTaxDeduction: 0,   // not available in new regime
    employerNPSDeduction: employerNPS,
    slabTax,
    rebate,
    marginalRelief,
    surcharge: sc.surcharge,
    surchargeRate: sc.rate,
    surchargeRelief: sc.relief,
    cess,
    totalTax,
  }
}

// ─── Step 3: Old Regime ───────────────────────────────────────────────────────

export function calculateOldRegimeTax(data) {
  const { rules } = getYear(data.fy)
  const grossIncome     = calculateGrossIncome(data)
  const annualBasic     = n(data.basicSalaryMonthly) * 12
  const isAbove60       = data.ageGroup === 'senior' || data.ageGroup === 'superSenior'
  const isSuperSenior   = data.ageGroup === 'superSenior'

  // Deductions
  const professionalTax = data.hasProfTax
    ? Math.min(n(data.professionalTax), rules.professionalTaxCap.value)
    : 0
  const hraExemption    = calculateHRAExemption(data, rules)

  // 80C
  const total80C = data.has80CItems.reduce((sum, key) => sum + n(data.investments80C[key]), 0)
  const deduction80C = Math.min(total80C, rules.cap80C.value)

  // 80D
  const selfCap   = isAbove60 ? rules.healthInsurance.value.senior : rules.healthInsurance.value.below60
  const deduction80DSelf = data.hasSelfInsurance
    ? Math.min(n(data.selfInsurancePremium), selfCap)
    : 0

  const parentCap = data.parentsAbove60 ? rules.healthInsurance.value.senior : rules.healthInsurance.value.below60
  const deduction80DParents = data.hasParentInsurance
    ? Math.min(n(data.parentInsurancePremium), parentCap)
    : 0

  const deduction80D = deduction80DSelf + deduction80DParents

  // Home Loan Interest — Section 24(b)
  const deductionHomeLoanInterest = (data.hasHomeLoan && data.loanOwnership !== 'other')
    ? Math.min(n(data.homeLoanInterest), rules.homeLoanInterest.value)
    : 0

  // 80TTA / 80TTB
  let deduction80TTA_TTB = 0
  if (isAbove60) {
    // 80TTB: savings + FD interest combined, up to 50,000
    deduction80TTA_TTB = Math.min(n(data.savingsInterest) + n(data.fdInterest), rules.seniorInterest.value)
  } else {
    // 80TTA: savings interest only, up to 10,000
    deduction80TTA_TTB = Math.min(n(data.savingsInterest), rules.savingsInterest.value)
  }

  // Personal NPS 80CCD(1B)
  const deductionPersonalNPS = data.hasPersonalNPS
    ? Math.min(n(data.personalNPS), rules.capOwnNPS.value)
    : 0

  // Employer NPS 80CCD(2)
  const npsPct = data.employerType === 'government'
    ? rules.employerNPSShare.value.oldGovernment
    : rules.employerNPSShare.value.oldPrivate
  const employerNPS = data.hasEmployerNPS
    ? Math.min(n(data.employerNPS), npsPct * annualBasic)
    : 0

  const totalDeductions =
    rules.standardDeductionOld.value +
    professionalTax +
    hraExemption +
    deduction80C +
    deduction80D +
    deductionHomeLoanInterest +
    deduction80TTA_TTB +
    deductionPersonalNPS +
    employerNPS

  const taxableIncome = Math.max(0, grossIncome - totalDeductions)

  // Select slab table based on age
  const slabs = oldSlabs(rules, data.ageGroup)

  const slabTax = applySlabs(taxableIncome, slabs)

  // Section 87A rebate — old regime (not for super senior citizens)
  let rebate = 0
  if (!isSuperSenior && taxableIncome <= rules.rebateOld.value.incomeLimit) {
    rebate = Math.min(slabTax, rules.rebateOld.value.max)
  }

  const taxAfterRebate = Math.max(0, slabTax - rebate)
  const sc = calculateSurcharge(taxableIncome, taxAfterRebate, slabs, rules.surchargeOld.value)

  const cess    = Math.round((taxAfterRebate + sc.surcharge) * rules.cess.value)
  const totalTax = taxAfterRebate + sc.surcharge + cess

  return {
    grossIncome,
    taxableIncome,
    standardDeduction: rules.standardDeductionOld.value,
    professionalTaxDeduction: professionalTax,
    hraExemption,
    deduction80C,
    deduction80DSelf,
    deduction80DParents,
    deduction80D,
    deductionHomeLoanInterest,
    deduction80TTA_TTB,
    deductionPersonalNPS,
    employerNPSDeduction: employerNPS,
    slabTax,
    rebate,
    surcharge: sc.surcharge,
    surchargeRate: sc.rate,
    surchargeRelief: sc.relief,
    cess,
    totalTax,
  }
}

// ─── Step 4: Compare and Recommend ────────────────────────────────────────────

export function compareRegimes(newResult, oldResult) {
  if (newResult.totalTax <= oldResult.totalTax) {
    return {
      recommended: 'new',
      savings: oldResult.totalTax - newResult.totalTax,
    }
  }
  return {
    recommended: 'old',
    savings: newResult.totalTax - oldResult.totalTax,
  }
}

// ─── Step 5: TDS Position ─────────────────────────────────────────────────────

export function calculateTDSPosition(totalTax, tdsDeducted) {
  const tds = n(tdsDeducted)
  const diff = tds - totalTax
  if (diff > 0) return { type: 'refund',  amount: diff }
  if (diff < 0) return { type: 'payable', amount: -diff }
  return { type: 'settled', amount: 0 }
}

// ─── Master compute function ───────────────────────────────────────────────────

export function computeTax(data) {
  const newRegime = calculateNewRegimeTax(data)
  const oldRegime = calculateOldRegimeTax(data)
  const { recommended, savings } = compareRegimes(newRegime, oldRegime)
  const recommendedTax = recommended === 'new' ? newRegime.totalTax : oldRegime.totalTax
  const employerTDS = data.hasTDS ? n(data.tdsDeducted) : 0
  const bankTDS = n(data.bankTDS)
  const tdsAmount = employerTDS + bankTDS
  const tds = calculateTDSPosition(recommendedTax, tdsAmount)

  return {
    newRegime,
    oldRegime,
    recommended,
    savings,
    tds,
    tdsDeducted: tdsAmount,
    employerTDS,
    bankTDS,
  }
}
