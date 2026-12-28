import NumberInput from './NumberInput'
import { fmt } from '../utils'
import { freelanceLimit } from '../taxEngine'
import { getYear, sectionLabel } from '../rules/index.js'

const TYPES = [
  { id: 'freelance', label: 'Freelance or consulting', rule: 'freelance', fields: [
    { key: 'freelanceReceipts', label: 'Total received from clients, in India and abroad', hint: 'Convert foreign payments to rupees. We tax a flat 50% of this.' },
  ] },
  { id: 'rent', label: 'Rent from a house you own', rule: 'rentShareAllowed', fields: [
    { key: 'rentReceived', label: 'Rent received in the year' },
    { key: 'municipalTax', label: 'Property tax you paid on it' },
    { key: 'rentLoanInterest', label: 'Loan interest on that house', hint: 'Not the house you live in. We ask about that later.' },
  ] },
  { id: 'shares', label: 'Sold shares or equity mutual funds', rule: 'gainsEquityShort', fields: [
    { key: 'equityShort', label: 'Profit on those held 12 months or less' },
    { key: 'equityLong', label: 'Profit on those held longer', hint: 'Enter the full profit. We apply the ₹1,25,000 tax-free part.' },
  ] },
  { id: 'dividends', label: 'Dividends', fields: [{ key: 'dividends', label: 'Dividends received, before TDS' }] },
  { id: 'otherGains', label: 'Sold property, gold or other funds', rule: 'gainsOtherLong', fields: [
    { key: 'otherShort', label: 'Short-term profit', hint: 'Property or gold held 24 months or less, and debt funds bought from April 2023.' },
    { key: 'otherLong', label: 'Long-term profit' },
  ] },
  { id: 'crypto', label: 'Sold crypto', rule: 'crypto', fields: [{ key: 'cryptoGains', label: 'Total profit', hint: 'Do not subtract losses on other coins: the law does not allow it.' }] },
]

export function moreIncomeErrors(data) {
  const e = {}
  for (const type of TYPES) {
    if (!data.moreIncome.includes(type.id)) continue
    if (!type.fields.some(f => Number(data[f.key]) > 0)) e[type.id] = 'Enter an amount, or untick this.'
  }
  if (data.moreIncome.includes('freelance') && !e.freelance) {
    if (data.freelanceDigital === null) e.freelance = 'Please answer the question about cash.'
    else if (Number(data.freelanceReceipts) > freelanceLimit(data)) {
      e.freelance = `The flat 50% method stops at ${fmt(freelanceLimit(data))}. Above that you need full accounts, which this calculator does not do.`
    }
  }
  return e
}

export default function MoreIncome({ data, update, errors }) {
  const { rules } = getYear(data.fy)
  const toggle = id => update({
    moreIncome: data.moreIncome.includes(id) ? data.moreIncome.filter(x => x !== id) : [...data.moreIncome, id],
  })

  return (
    <fieldset className="space-y-3 pt-2 border-t border-gray-100">
      <legend className="text-sm font-medium text-gray-700 pt-2">Did you earn any of these too? Tick all that apply.</legend>
      {TYPES.map(type => {
        const checked = data.moreIncome.includes(type.id)
        return (
          <div key={type.id} className={`rounded-xl border-2 ${checked ? 'border-brand-600' : 'border-gray-200'}`}>
            <label className="flex items-center gap-3 p-3 cursor-pointer">
              <input type="checkbox" checked={checked} onChange={() => toggle(type.id)} className="w-4 h-4 accent-brand-600" />
              <span className="text-sm font-semibold text-gray-900">{type.label}</span>
              {type.rule && <span className="text-xs text-gray-400 ml-auto text-right">{sectionLabel(rules[type.rule])}</span>}
            </label>
            {checked && (
              <div className="px-3 pb-3 pt-3 space-y-3 bg-brand-50 border-t border-brand-100 rounded-b-xl">
                {type.fields.map(f => (
                  <NumberInput key={f.key} id={f.key} label={f.label} hint={f.hint} value={data[f.key]} onChange={v => update({ [f.key]: v })} />
                ))}
                {type.id === 'freelance' && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-2">Was cash 5% or less of this?</p>
                    <div className="flex gap-3">
                      {[[true, 'Yes, mostly bank or online'], [false, 'No, more in cash']].map(([val, label]) => (
                        <button key={label} type="button" aria-pressed={data.freelanceDigital === val} onClick={() => update({ freelanceDigital: val })}
                          className={`flex-1 py-2 px-2 rounded-xl border-2 text-sm font-semibold ${data.freelanceDigital === val ? 'border-brand-600 bg-white text-brand-700' : 'border-gray-200 bg-white text-gray-700'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      This method is only for listed professions, such as engineering, technical consulting, law, medicine and accounting. Check that yours is listed.
                    </p>
                  </div>
                )}
                {errors[type.id] && <p role="alert" className="text-xs text-red-600">{errors[type.id]}</p>}
              </div>
            )}
          </div>
        )
      })}
      <p className="text-xs text-gray-500">Losses on shares or property are not supported yet, so leave them out.</p>
    </fieldset>
  )
}
