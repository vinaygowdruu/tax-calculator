/**
 * Reads the simple CSV described in the README. This is our own format, not the
 * official Form 16 or AIS file. Bad lines are reported, never guessed.
 */
export const DOCUMENTS = { form16: 'Form 16', ais: 'AIS' }
export const KINDS = {
  salary: 'Salary',
  fd_interest: 'FD interest',
  savings_interest: 'Savings interest',
  dividend: 'Dividends',
  rent: 'Rent received',
  professional_fee: 'Freelance receipts',
  investments_80c: 'Investments (80C)',
}
const COLUMNS = ['document', 'kind', 'payer', 'amount', 'tds']

function cells(line) {
  const out = ['']
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"' && quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++ }
    else if (c === '"') quoted = !quoted
    else if (c === ',' && !quoted) out.push('')
    else out[out.length - 1] += c
  }
  return { cells: out.map(c => c.trim()), open: quoted }
}

/** "₹18,00,000.40" → 1800000. Returns null when it is not a plain amount. */
export function rupees(text) {
  const t = text.replace(/[₹,\s]/g, '')
  return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t)) : null
}

export function parsePapers(text) {
  const rows = []
  const errors = []
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)
  const first = lines.findIndex(l => l.trim())
  const header = first < 0 ? [] : cells(lines[first]).cells.map(c => c.toLowerCase())
  if (COLUMNS.some((c, i) => header[i] !== c)) {
    return { rows, errors: [`The first line must be: ${COLUMNS.join(',')}`] }
  }
  lines.forEach((raw, i) => {
    if (i <= first || !raw.trim()) return
    const { cells: [document, kind, payer, amountText, tdsText = ''], open } = cells(raw)
    const amount = rupees(amountText ?? '')
    const tds = tdsText === '' ? 0 : rupees(tdsText)
    const at = `Line ${i + 1}`
    if (open) errors.push(`${at}: a quote mark is not closed`)
    else if (!Object.hasOwn(DOCUMENTS, document)) errors.push(`${at}: unknown document "${document}"`)
    else if (!Object.hasOwn(KINDS, kind)) errors.push(`${at}: unknown kind "${kind}"`)
    else if (amount === null || tds === null) errors.push(`${at}: amounts must be plain positive numbers`)
    else rows.push({ line: i + 1, document, kind, payer, amount, tds })
  })
  return { rows, errors }
}
