import { breakEven, levers } from '../../planner'
import { fmt } from '../../utils'
import { getYear, sectionLabel, yearEnded } from '../../rules/index.js'

/** What would change the answer. */
export default function SectionG_Planner({ data }) {
  const year = getYear(data.fy)
  const point = breakEven(data)
  const { each, together } = levers(data)
  const useful = each.filter(x => x.saving > 0)

  return (
    <section className="border border-gray-200 rounded-xl p-4 bg-white space-y-3">
      <h3 className="text-base font-semibold text-gray-900">Plan ahead</h3>
      <p className="text-sm text-gray-700">
        {point.status === 'needs' && <>The old regime wins only if you add <strong>{fmt(point.amount)}</strong> more in deductions.</>}
        {point.status === 'cannot' && 'No amount of extra deductions can make the old regime cheaper for you.'}
        {point.status === 'old-wins' && 'The old regime already wins, so filling unused limits can save more tax.'}
      </p>
      {useful.length > 0 ? (
        <>
          <ul className="divide-y divide-gray-100">
            {useful.map(x => (
              <li key={x.id} className="py-2 flex justify-between gap-3 text-sm">
                <span className="text-gray-700">
                  {x.label}: {fmt(x.room)} more
                  <span className="block text-xs text-gray-400">{sectionLabel(year.rules[x.rule])}</span>
                </span>
                <span className="font-semibold text-green-700 whitespace-nowrap">saves {fmt(x.saving)}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">Doing all of them: {fmt(together.spend)} more, saves {fmt(together.saving)}.</p>
        </>
      ) : together.saving > 0 ? (
        <p className="text-sm text-gray-700">
          No single step saves tax, but filling every unused limit ({fmt(together.spend)} more) saves {fmt(together.saving)}.
        </p>
      ) : (
        <p className="text-sm text-gray-700">Filling your unused 80C, NPS and health insurance limits would not cut your tax.</p>
      )}
      {yearEnded(year) && <p className="text-xs text-amber-700">This year is over, so these ideas are for next year.</p>}
      <p className="text-xs text-gray-400">This shows tax only. It is not advice on where to put your money.</p>
    </section>
  )
}
