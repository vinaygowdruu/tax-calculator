import { useState } from 'react'
import { fmt } from '../../utils'
import { getYear, oldSlabs, sectionLabel } from '../../rules/index.js'

// ─── Slab helpers ──────────────────────────────────────────────────────────────

function fmtN(n) {
  return Number(n).toLocaleString('en-IN')
}

function fmtL(n) {
  if (n >= 100000) return `${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L`
  return fmtN(n)
}

function slabLabel(prev, upTo) {
  if (prev === 0) return upTo === null ? 'All' : `0 – ${fmtL(upTo)}`
  return upTo === null
    ? `${fmtL(prev)}+`
    : `${fmtL(prev)} – ${fmtL(upTo)}`
}

function computeSlabRows(taxableIncome, slabs) {
  const rows = []
  let prev = 0
  for (const slab of slabs) {
    const upper = slab.upTo === null ? Math.max(taxableIncome, prev) : slab.upTo
    const taxableInBand = Math.max(0, Math.min(taxableIncome, upper) - prev)
    const tax = Math.round(taxableInBand * slab.rate)
    rows.push({
      label: slabLabel(prev, slab.upTo),
      rate: `${Math.round(slab.rate * 100)}%`,
      tax,
      active: taxableInBand > 0 && slab.rate > 0,
    })
    prev = slab.upTo === null ? upper : slab.upTo
  }
  return rows
}

// ─── Mini slab table (one regime) ──────────────────────────────────────────────

function SlabTable({ label, slabRows, totalTax, isWinner }) {
  return (
    <div className={`rounded-lg border overflow-hidden flex flex-col ${isWinner ? 'border-brand-200 bg-brand-50/30' : 'border-gray-200 bg-gray-50/50'}`}>
      <div className={`px-2 py-1.5 border-b ${isWinner ? 'border-brand-200 bg-brand-50' : 'border-gray-200 bg-gray-100'}`}>
        <p className={`text-xs font-semibold ${isWinner ? 'text-brand-700' : 'text-gray-600'}`}>
          {label} {isWinner && <span className="text-green-600">✓</span>}
        </p>
      </div>
      {/* Slab rows */}
      <div className="flex-1 divide-y divide-gray-100">
        {slabRows.map((row, i) => (
          <div
            key={i}
            className={`flex items-center px-2 py-1 text-xs gap-1
              ${row.active ? 'bg-brand-50/60 text-brand-700 font-medium' : 'text-gray-400'}`}
          >
            <span className="flex-1 whitespace-nowrap">{row.label}</span>
            <span className="w-8 text-center shrink-0">{row.rate}</span>
            <span className="w-16 text-right shrink-0">₹{fmtN(row.tax)}</span>
          </div>
        ))}
      </div>
      {/* Total — pinned at bottom */}
      <div className={`px-2 py-2 border-t-2 ${isWinner ? 'border-brand-300 bg-brand-50' : 'border-gray-300 bg-gray-100'} flex justify-between items-center`}>
        <span className={`text-xs font-bold ${isWinner ? 'text-brand-700' : 'text-gray-700'}`}>Total</span>
        <span className={`text-sm font-bold ${isWinner ? 'text-brand-800' : 'text-gray-800'}`}>₹{fmtN(totalTax)}</span>
      </div>
    </div>
  )
}

// ─── Every line, both regimes, with its working ───────────────────────────────

const signed = (l, plus) => (l ? `${l.amount < 0 ? '− ' : plus ? '+ ' : ''}${fmt(Math.abs(l.amount))}` : '—')

function Lines({ group, n, o, rules, plus }) {
  const ids = [...new Set([...n.trace, ...o.trace].filter(l => l.group === group).map(l => l.id))]
  const find = (r, id) => r.trace.find(l => l.group === group && l.id === id)
  return ids.map(id => {
    const a = find(n, id)
    const b = find(o, id)
    const rule = [...new Set([a?.rule, b?.rule].filter(Boolean))].map(k => rules[k])
    const notes = a && b && a.how !== b.how ? [`New: ${a.how}`, `Old: ${b.how}`] : [(a ?? b).how]
    return (
      <tr key={id} className="align-top border-t border-gray-100">
        <td className="py-1.5 pr-2">
          <details>
            <summary className="cursor-pointer text-xs text-gray-700">{(a ?? b).label}</summary>
            <div className="text-[11px] text-gray-500 mt-1 space-y-0.5">
              {notes.map(t => <p key={t}>{t}</p>)}
              {rule.map(r => (
                <p key={r.name}>
                  {sectionLabel(r)},{' '}
                  <a href={r.source.url} target="_blank" rel="noreferrer" className="text-brand-600 underline">source</a>
                </p>
              ))}
            </div>
          </details>
        </td>
        <td className="py-1.5 px-1 text-xs text-right whitespace-nowrap">{signed(a, plus)}</td>
        <td className="py-1.5 pl-1 text-xs text-right whitespace-nowrap">{signed(b, plus)}</td>
      </tr>
    )
  })
}

function Total({ label, a, b }) {
  return (
    <tr className="border-t border-gray-200 bg-brand-50 text-brand-900 text-xs font-semibold">
      <th scope="row" className="text-left py-2 px-2">{label}</th>
      <td className="text-right py-2 px-1 whitespace-nowrap">{fmt(a)}</td>
      <td className="text-right py-2 pl-1 whitespace-nowrap">{fmt(b)}</td>
    </tr>
  )
}

export default function SectionC_DetailedBreakdown({ results, data }) {
  const [open, setOpen] = useState(false)
  const { newRegime: n, oldRegime: o, recommended } = results
  const { rules } = getYear(data.fy)
  const isNewWinner = recommended === 'new'

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      <button
        type="button"
        onClick={() => setOpen(x => !x)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-semibold text-gray-800">See the working for every rupee</span>
        <span className="text-gray-400" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4">
          <p className="text-xs text-gray-500 my-2">Open any line to see how it was worked out and the rule behind it.</p>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-500">
                <th scope="col" className="text-left font-medium py-1">Item</th>
                <th scope="col" className="text-right font-medium py-1">New {isNewWinner && '✓'}</th>
                <th scope="col" className="text-right font-medium py-1">Old {!isNewWinner && '✓'}</th>
              </tr>
            </thead>
            <tbody>
              <Lines group="income" n={n} o={o} rules={rules} />
              <Total label="Total income" a={n.grossIncome} b={o.grossIncome} />
              <Lines group="deduction" n={n} o={o} rules={rules} plus />
              <Total label="Taxable income" a={n.taxableIncome} b={o.taxableIncome} />
              <Lines group="tax" n={n} o={o} rules={rules} plus />
              <Total label="Total tax" a={n.totalTax} b={o.totalTax} />
            </tbody>
          </table>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
            <SlabTable label="New regime slabs" slabRows={computeSlabRows(n.slabIncome, rules.slabsNew.value)} totalTax={n.slabTax} isWinner={isNewWinner} />
            <SlabTable label="Old regime slabs" slabRows={computeSlabRows(o.slabIncome, oldSlabs(rules, data.ageGroup))} totalTax={o.slabTax} isWinner={!isNewWinner} />
          </div>
        </div>
      )}
    </div>
  )
}
