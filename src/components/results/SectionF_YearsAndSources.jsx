import { computeTax } from '../../taxEngine'
import { fmt } from '../../utils'
import { YEARS, changedRules, getYear, sectionLabel } from '../../rules/index.js'

/** The same answers under every year's rules, and where each rule comes from. */
export default function SectionF_YearsAndSources({ data }) {
  const year = getYear(data.fy)
  const [newest, previous] = YEARS
  const changed = changedRules(previous, newest).map(k => newest.rules[k].name.toLowerCase())

  return (
    <div className="space-y-4">
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <h3 className="text-sm font-semibold text-gray-800">Same answers, each year's rules</h3>
        <table className="w-full mt-2 text-xs">
          <thead>
            <tr className="text-gray-500">
              <th scope="col" className="text-left font-medium py-1">Year</th>
              <th scope="col" className="text-right font-medium py-1">New regime</th>
              <th scope="col" className="text-right font-medium py-1">Old regime</th>
            </tr>
          </thead>
          <tbody>
            {YEARS.map(y => {
              const r = computeTax({ ...data, fy: y.id })
              return (
                <tr key={y.id} className={y.id === year.id ? 'font-semibold text-brand-700' : 'text-gray-600'}>
                  <th scope="row" className="text-left font-[inherit] py-1">{y.label}</th>
                  <td className="text-right py-1">{fmt(r.newRegime.totalTax)}</td>
                  <td className="text-right py-1">{fmt(r.oldRegime.totalTax)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-gray-500">
          What changed for the items we ask about: {changed.join(', ') || 'nothing'}.
        </p>
      </div>

      <details className="border border-gray-200 rounded-xl overflow-hidden bg-white">
        <summary className="px-4 py-3 bg-gray-50 hover:bg-gray-100 cursor-pointer text-sm font-semibold text-gray-800">
          Rules and sources
        </summary>
        <div className="px-4 py-3">
          <p className="text-xs text-gray-500 mb-2">
            {year.act}. We checked these against published guides, not the Act itself. Confirm on incometax.gov.in before you file.
          </p>
          <ul className="divide-y divide-gray-100">
            {Object.entries(year.rules).map(([key, rule]) => (
              <li key={key} className="py-2 text-xs">
                <p className="font-medium text-gray-700">{rule.name}</p>
                <p className="text-gray-500">
                  {sectionLabel(rule)} ·{' '}
                  <a href={rule.source.url} target="_blank" rel="noreferrer" className="text-brand-600 underline">
                    {rule.source.title}
                  </a>{' '}
                  (checked {rule.source.checked})
                </p>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  )
}
