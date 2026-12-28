import { useState } from 'react'
import { parsePapers } from '../../papers/parse'
import { comparePapers } from '../../papers/compare'
import { computeTax } from '../../taxEngine'
import { fmt } from '../../utils'
import sample from '../../../public/sample-papers.csv?raw'

const TEXT = {
  'income-missing': 'Your papers show more than you entered.',
  'income-higher': 'You entered more than your papers show. Papers can be incomplete, so we did not change it.',
  'deduction-missed': 'You can claim more than you entered (old regime).',
  'deduction-unproven': 'You entered more than your papers show. Keep proof, or claim less.',
  'papers-disagree': 'Your papers disagree with each other. Ask your employer or bank which is right.',
  'tds-unclaimed': 'More tax was already paid for you than you entered.',
  'tds-unproven': 'You entered more TDS than your papers show. The department may not allow the extra.',
}

/** Compare the answers with Form 16 and AIS figures. The file is read in the browser only. */
export default function SectionH_Papers({ data, onCorrect }) {
  const [file, setFile] = useState(null) // { name, rows, errors }
  const [ignoreRepeats, setIgnoreRepeats] = useState(false)
  const load = (name, text) => { setIgnoreRepeats(false); setFile({ name, ...parsePapers(text) }) }
  const result = file?.rows.length ? comparePapers(data, file.rows, { ignoreRepeats }) : null
  const change = result ? result.after.bestTax - computeTax(data).bestTax : 0
  const canCorrect = result?.findings.some(f => !['papers-disagree', 'income-higher'].includes(f.type))

  return (
    <section className="border border-gray-200 rounded-xl p-4 bg-white space-y-3">
      <div>
        <h3 className="text-base font-semibold text-gray-900">Check against your papers</h3>
        <p className="text-xs text-gray-500 mt-1">
          Add your Form 16 and AIS figures as a CSV file, and we list what does not match. The file never leaves your browser.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl px-4 py-2 cursor-pointer focus-within:ring-2 focus-within:ring-brand-500">
          Choose CSV file
          <input type="file" accept=".csv,text/csv" className="sr-only"
            onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (f) load(f.name, await f.text()) }} />
        </label>
        <button type="button" onClick={() => load('the made-up sample', sample)} className="text-sm font-medium text-brand-600 underline">
          Try a made-up sample
        </button>
        <a href="/sample-papers.csv" download className="text-sm font-medium text-brand-600 underline">Download the format</a>
      </div>

      {file && <p className="text-xs text-gray-500">Read {file.rows.length} lines from {file.name}.</p>}
      {file?.errors.length > 0 && (
        <ul role="alert" className="text-xs text-red-600 space-y-1">
          {file.errors.map(e => <li key={e}>{e}</li>)}
        </ul>
      )}
      {result && (
        <>
          {result.repeats.length > 0 && (
            <label className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
              <input type="checkbox" checked={ignoreRepeats} onChange={e => setIgnoreRepeats(e.target.checked)} className="mt-0.5" />
              <span>
                {result.repeats.map(r => `Line ${r.line} (${r.payer}, ${fmt(r.amount)})`).join('; ')} repeats an earlier line.
                Tick to count it once. Two real payments can also look the same.
              </span>
            </label>
          )}
          {result.findings.length === 0 && <p className="text-sm text-green-700 font-medium">Everything matches.</p>}
          <ul className="space-y-2">
            {result.findings.map(f => (
              <li key={f.id} className="p-3 bg-gray-50 border border-gray-100 rounded-lg text-sm">
                <p className="font-semibold text-gray-800">{f.name}</p>
                <p className="text-xs text-gray-600 mt-0.5">{TEXT[f.type]}</p>
                <p className="text-xs text-gray-600 mt-1">
                  You: {fmt(f.yours)}. {f.papers.map(p => `${p.name}: ${fmt(p.amount)}`).join('. ')}. (Line {f.lines.join(', ')})
                </p>
                {f.taxEffect !== null && (
                  <p className={`text-xs font-semibold mt-1 ${f.taxEffect > 0 ? 'text-red-700' : 'text-green-700'}`}>
                    {f.taxEffect === 0 ? 'No change to your tax' : f.taxEffect > 0 ? `Adds ${fmt(f.taxEffect)} tax` : `Cuts ${fmt(-f.taxEffect)} tax`}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {canCorrect && (
            <div className="space-y-2">
              <p className="text-sm text-gray-700">
                With all corrections: tax {change === 0 ? 'stays the same' : change > 0 ? `goes up by ${fmt(change)}` : `goes down by ${fmt(-change)}`}.
              </p>
              <button type="button" onClick={() => onCorrect(result.fixed)}
                className="text-sm font-semibold text-brand-700 border-2 border-brand-600 rounded-xl px-4 py-2 hover:bg-brand-50">
                Use these corrections
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
