/** Planner: what would change the answer. Everything is found by re-running the engine. */
import { computeTax } from './taxEngine.js'
import { getYear } from './rules/index.js'

const n = v => Number(v) || 0

/**
 * How much more the user must deduct for the old regime to win.
 * { status: 'old-wins' } | { status: 'needs', amount } | { status: 'cannot' }
 */
export function breakEven(data) {
  const { newRegime, oldRegime, recommended } = computeTax(data)
  if (recommended === 'old') return { status: 'old-wins' }
  const wins = extra => computeTax({ ...data, whatIfDeduction: extra }).oldRegime.totalTax < newRegime.totalTax
  let high = oldRegime.slabIncome
  if (!wins(high)) return { status: 'cannot' }
  let low = 0 // old regime does not win here
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (wins(mid)) high = mid
    else low = mid
  }
  return { status: 'needs', amount: high }
}

/** Unused deductions, each with the tax it would save if filled. Best saving first. */
export function levers(data) {
  const { rules } = getYear(data.fy)
  const older = data.ageGroup === 'senior' || data.ageGroup === 'superSenior'
  const health = rules.healthInsurance.value
  const used80C = data.has80CItems.reduce((s, k) => s + n(data.investments80C[k]), 0)
  const ownNPS = data.hasPersonalNPS ? n(data.personalNPS) : 0
  const self = data.hasSelfInsurance ? n(data.selfInsurancePremium) : 0
  const parents = data.hasParentInsurance ? n(data.parentInsurancePremium) : 0
  const parentCap = data.parentsAbove60 ? health.senior : health.below60

  const options = [
    { id: '80c', label: 'Fill your 80C limit', rule: 'cap80C', room: rules.cap80C.value - used80C,
      apply: (d, room) => ({ ...d, has80CItems: [...new Set([...d.has80CItems, 'ppf'])], investments80C: { ...d.investments80C, ppf: (d.has80CItems.includes('ppf') ? n(d.investments80C.ppf) : 0) + room } }) },
    { id: 'nps', label: 'Put money in your own NPS', rule: 'capOwnNPS', room: rules.capOwnNPS.value - ownNPS,
      apply: d => ({ ...d, hasPersonalNPS: true, personalNPS: rules.capOwnNPS.value }) },
    { id: 'self', label: 'Health insurance for you and family', rule: 'healthInsurance', room: (older ? health.senior : health.below60) - self,
      apply: d => ({ ...d, hasSelfInsurance: true, selfInsurancePremium: older ? health.senior : health.below60 }) },
    { id: 'parents', label: 'Health insurance for your parents', rule: 'healthInsurance', room: parentCap - parents,
      apply: d => ({ ...d, hasParentInsurance: true, parentInsurancePremium: parentCap }) },
  ].filter(o => o.room > 0)

  const before = computeTax(data).bestTax
  const saving = d => before - computeTax(d).bestTax
  const each = options.map(({ apply, ...o }) => ({ ...o, saving: saving(apply(data, o.room)) }))
    .sort((a, b) => b.saving - a.saving)
  const all = options.reduce((d, o) => o.apply(d, o.room), data)
  return { each, together: { spend: options.reduce((s, o) => s + o.room, 0), saving: saving(all) } }
}
