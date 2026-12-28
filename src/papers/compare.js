/**
 * Compares the user's answers with their papers and works out what each
 * difference does to the tax, by re-running the engine with the paper's figure.
 */
import { computeTax } from '../taxEngine.js'
import { DOCUMENTS, KINDS } from './parse.js'

const n = v => Number(v) || 0
const TOLERANCE = 100 // rupees; smaller differences are rounding
const tick = (d, type) => [...new Set([...(d.moreIncome ?? []), type])]
const ticked = (d, type, field) => (d.moreIncome?.includes(type) ? n(d[field]) : 0)
const interest = (d, field) => (d.hasOtherIncome === false ? 0 : n(d[field]))

/** For each kind: read the user's figure, and set it. */
const FIELDS = {
  salary: {
    get: d => Math.round(n(d.grossSalaryMonthly) * 12) + n(d.bonus),
    // Papers do not split out the bonus, so a paper total replaces both.
    set: (d, v) => ({ ...d, grossSalaryMonthly: v / 12, hasBonus: false, bonus: '' }),
  },
  fd_interest: {
    get: d => interest(d, 'fdInterest'),
    set: (d, v) => ({ ...d, hasOtherIncome: true, fdInterest: v, savingsInterest: interest(d, 'savingsInterest') }),
  },
  savings_interest: {
    get: d => interest(d, 'savingsInterest'),
    set: (d, v) => ({ ...d, hasOtherIncome: true, savingsInterest: v, fdInterest: interest(d, 'fdInterest') }),
  },
  dividend: { get: d => ticked(d, 'dividends', 'dividends'), set: (d, v) => ({ ...d, moreIncome: tick(d, 'dividends'), dividends: v }) },
  rent: { get: d => ticked(d, 'rent', 'rentReceived'), set: (d, v) => ({ ...d, moreIncome: tick(d, 'rent'), rentReceived: v }) },
  professional_fee: {
    get: d => ticked(d, 'freelance', 'freelanceReceipts'),
    set: (d, v) => ({ ...d, moreIncome: tick(d, 'freelance'), freelanceReceipts: v }),
  },
  investments_80c: {
    get: d => d.has80CItems.reduce((s, k) => s + n(d.investments80C[k]), 0),
    set: (d, v) => {
      const now = FIELDS.investments_80c.get(d)
      const epf = d.has80CItems.includes('epf') ? n(d.investments80C.epf) : 0
      return { ...d, has80CItems: [...new Set([...d.has80CItems, 'epf'])], investments80C: { ...d.investments80C, epf: epf + v - now } }
    },
  },
}

const total = rows => rows.reduce((s, r) => s + r.amount, 0)

/** Lines that repeat exactly. They may be real, so we ask instead of dropping them. */
export function repeatedRows(rows) {
  const seen = new Map()
  return rows.filter(r => {
    const key = [r.document, r.kind, r.payer.toLowerCase().replace(/[^a-z0-9]/g, ''), r.amount].join('|')
    const again = seen.has(key)
    seen.set(key, true)
    return again
  })
}

export function comparePapers(data, allRows, { ignoreRepeats = false } = {}) {
  const repeats = repeatedRows(allRows)
  const rows = ignoreRepeats ? allRows.filter(r => !repeats.includes(r)) : allRows
  const before = computeTax(data)
  const findings = []
  let fixed = data

  const effect = changed => {
    try { return computeTax(changed).bestTax - before.bestTax }
    catch { return null } // for example, receipts above the flat-rate limit
  }

  for (const [kind, field] of Object.entries(FIELDS)) {
    const byDoc = Object.keys(DOCUMENTS)
      .map(doc => ({ doc, rows: rows.filter(r => r.document === doc && r.kind === kind) }))
      .filter(x => x.rows.length)
      .map(x => ({ ...x, amount: total(x.rows) }))
    if (!byDoc.length) continue

    const yours = field.get(data)
    const name = KINDS[kind]
    const lines = byDoc.flatMap(x => x.rows.map(r => r.line))
    const amounts = byDoc.map(x => x.amount)

    if (Math.max(...amounts) - Math.min(...amounts) > TOLERANCE) {
      findings.push({ id: `${kind}-papers`, type: 'papers-disagree', name, lines, yours,
        papers: byDoc.map(x => ({ name: DOCUMENTS[x.doc], amount: x.amount })), taxEffect: null })
      continue // no single right figure, so nothing is corrected automatically
    }
    const paper = amounts[0]
    if (Math.abs(paper - yours) <= TOLERANCE) continue

    const investment = kind === 'investments_80c'
    const type = paper > yours ? (investment ? 'deduction-missed' : 'income-missing') : (investment ? 'deduction-unproven' : 'income-higher')
    // If you declared more income than the papers show, you may be right: papers can be incomplete.
    const correct = type !== 'income-higher'
    const taxEffect = effect(field.set(data, paper))
    if (correct && taxEffect !== null) fixed = field.set(fixed, paper)
    findings.push({ id: kind, type, name, lines, yours, taxEffect: correct ? taxEffect : null,
      papers: byDoc.map(x => ({ name: DOCUMENTS[x.doc], amount: x.amount })) })
  }

  // Tax already paid. Form 16 and AIS report the same salary TDS, so use one of them for each kind.
  const tdsByKind = doc => rows.filter(r => r.document === doc).reduce((m, r) => ({ ...m, [r.kind]: (m[r.kind] ?? 0) + r.tds }), {})
  const ais = tdsByKind('ais')
  const form16 = tdsByKind('form16')
  const kinds = new Set([...Object.keys(ais), ...Object.keys(form16)])
  const salaryTDS = Math.max(ais.salary ?? 0, form16.salary ?? 0)
  const otherTDS = [...kinds].filter(k => k !== 'salary').reduce((s, k) => s + Math.max(ais[k] ?? 0, form16[k] ?? 0), 0)
  const paperTDS = salaryTDS + otherTDS
  if (paperTDS > 0 && Math.abs(paperTDS - before.tdsDeducted) > TOLERANCE) {
    findings.push({ id: 'tds', type: paperTDS > before.tdsDeducted ? 'tds-unclaimed' : 'tds-unproven', name: 'Tax already deducted (TDS)',
      lines: rows.filter(r => r.tds > 0).map(r => r.line), yours: before.tdsDeducted, papers: [{ name: 'Your papers', amount: paperTDS }], taxEffect: null })
    fixed = { ...fixed, hasTDS: salaryTDS > 0, tdsDeducted: salaryTDS, bankTDS: otherTDS }
  }

  const after = computeTax(fixed)
  return { findings, repeats, fixed, before, after }
}
