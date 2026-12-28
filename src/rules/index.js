/**
 * Tax rules, one file per year. To add a year: copy the latest file, change what
 * the Budget changed, and add it to YEARS. The engine itself should not need edits.
 */
import fy2526 from './fy2025-26.js'
import fy2627 from './fy2026-27.js'

export const YEARS = [fy2627, fy2526] // newest first
export const DEFAULT_YEAR = YEARS[0].id

/** Throws on an unknown year: a wrong year must never fall back silently. */
export function getYear(id) {
  const year = YEARS.find(y => y.id === id)
  if (!year) throw new Error(`No tax rules for year "${id}"`)
  return year
}

/** "80C" → "Section 80C"; names such as "Finance Act 2026" stay as they are. */
export function sectionLabel(rule) {
  return /^\d/.test(rule.section) ? `Section ${rule.section}` : rule.section
}

export function oldSlabs(rules, ageGroup) {
  if (ageGroup === 'superSenior') return rules.slabsOldSuperSenior.value
  if (ageGroup === 'senior') return rules.slabsOldSenior.value
  return rules.slabsOldBelow60.value
}

/** Rules whose value differs between two years. */
export function changedRules(a, b) {
  return Object.keys(b.rules).filter(k =>
    JSON.stringify(a.rules[k]?.value) !== JSON.stringify(b.rules[k].value))
}

const day = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

/** Today's date in India, as YYYY-MM-DD. */
export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/** Has the year finished? While it is running, every result is a projection. */
export function yearEnded(year, today = todayInIndia()) {
  return today > year.ends
}

/** What to tell the user about filing, given today's date. */
export function filingAdvice(year, today = todayInIndia()) {
  const { due, belated } = year.filing
  if (!yearEnded(year, today)) return `This year is still running. File your return after it ends, by ${day(due)}.`
  if (today <= due) return `The last date to file is ${day(due)}.`
  if (today <= belated) return `The ${day(due)} due date has passed. You can still file a late return until ${day(belated)}; a late fee and interest may apply, and a late return can use only the new regime.`
  return `Both the due date and the late-return date (${day(belated)}) have passed. Ask a Chartered Accountant what options remain.`
}
