import StepWrapper from '../StepWrapper'
import { YEARS, yearEnded } from '../../rules/index.js'

export default function S02_FinancialYear({ data, update, goNext, goBack, reset, showProgress, progressStep, TOTAL_PROGRESS, step }) {
  return (
    <StepWrapper goBack={goBack} reset={reset} showProgress={showProgress} progressStep={progressStep} TOTAL_PROGRESS={TOTAL_PROGRESS} step={step} data={data} stepName="Financial Year">
      <div className="space-y-4">
        {/* Question */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-brand-100 text-sm">📅</span>
            <p className="text-xs font-medium text-brand-600 uppercase tracking-wide">Financial Year</p>
          </div>
          <h2 className="text-xl font-bold text-gray-900 leading-tight">
            Which financial year are you calculating tax for?
          </h2>
        </div>

        <fieldset>
          <legend className="sr-only">Year</legend>
          <div className="space-y-3">
            {YEARS.map(year => {
              const selected = data.fy === year.id
              return (
                <label
                  key={year.id}
                  className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all focus-within:ring-2 focus-within:ring-brand-500
                    ${selected ? 'border-brand-600 bg-brand-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                >
                  <input
                    type="radio"
                    name="fy"
                    value={year.id}
                    checked={selected}
                    onChange={() => update({ fy: year.id })}
                    className="sr-only"
                  />
                  <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0
                    ${selected ? 'border-brand-600 bg-brand-600' : 'border-gray-300 bg-white'}`} aria-hidden="true">
                    {selected && <div className="w-2 h-2 rounded-full bg-white" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{year.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {year.period} · {year.act}
                    </p>
                    <p className="text-xs text-brand-600 mt-0.5">
                      {yearEnded(year) ? 'Year completed: use your actual figures' : 'Running now: enter what you expect for the full year'}
                    </p>
                  </div>
                </label>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-gray-500 leading-relaxed">
            From April 2026 a new Income-tax Act applies. Most limits are the same, but section numbers changed.
            For example, 80C is now Section 123. We show both numbers.
          </p>
        </fieldset>

        {/* Continue */}
        <button
          type="button"
          onClick={goNext}
          className="w-full bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white font-bold py-3 px-6 rounded-xl text-sm transition-all shadow-sm shadow-brand-900/20 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
        >
          Continue →
        </button>
      </div>
    </StepWrapper>
  )
}
