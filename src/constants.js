// Page content only. Tax rates and limits live in src/rules/.

// ─── Latest Tax News (curated) ───────────────────────────────────────────────
// Hand-picked recent updates on Indian income-tax rules. Update manually when
// the tax landscape changes. `date` is ISO (YYYY-MM-DD); newest first.
// `tag` groups items: 'Budget' | 'Regime' | 'Deadline' | 'Update'.
export const TAX_NEWS = [
  {
    date: '2025-07-31',
    tag: 'Deadline',
    title: 'ITR filing deadline for FY 2024-25 extended to 15 September 2025',
    summary:
      'The CBDT extended the due date for non-audit taxpayers to file returns for AY 2025-26, giving salaried individuals extra time.',
  },
  {
    date: '2025-04-01',
    tag: 'Regime',
    title: 'New tax regime is now the default from FY 2025-26',
    summary:
      'Unless you actively opt for the old regime, the new regime applies by default — with a ₹75,000 standard deduction and higher slab thresholds.',
  },
  {
    date: '2025-02-01',
    tag: 'Budget',
    title: 'Budget 2025: No income tax up to ₹12 lakh under the new regime',
    summary:
      'The enhanced Section 87A rebate means individuals with taxable income up to ₹12,00,000 pay zero tax under the new regime (₹12.75L with standard deduction).',
  },
  {
    date: '2025-02-01',
    tag: 'Budget',
    title: 'Revised new-regime slabs announced for FY 2025-26',
    summary:
      'Budget 2025 restructured the new-regime slabs, widening the 0% band and lowering effective rates for middle-income salaried taxpayers.',
  },
]

// ─── Wealth & Savings Quotes (curated) ───────────────────────────────────────
// Shown once per page. Picked deterministically by step number so each page has
// a stable quote that differs from its neighbours.
export const WEALTH_QUOTES = [
  { text: 'Do not save what is left after spending, but spend what is left after saving.', author: 'Warren Buffett' },
  { text: 'A penny saved is a penny earned.', author: 'Benjamin Franklin' },
  { text: 'The habit of saving is itself an education; it fosters every virtue, teaches self-denial, and cultivates the sense of order.', author: 'T. T. Munger' },
  { text: 'Never spend your money before you have earned it.', author: 'Thomas Jefferson' },
  { text: 'It is not how much money you make, but how much money you keep.', author: 'Robert Kiyosaki' },
  { text: 'Wealth consists not in having great possessions, but in having few wants.', author: 'Epictetus' },
  { text: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
  { text: 'The individual investor should act consistently as an investor and not as a speculator.', author: 'Benjamin Graham' },
  { text: 'Money is a terrible master but an excellent servant.', author: 'P. T. Barnum' },
  { text: 'The stock market is a device for transferring money from the impatient to the patient.', author: 'Warren Buffett' },
  { text: 'Beware of little expenses; a small leak will sink a great ship.', author: 'Benjamin Franklin' },
  { text: 'Rule No. 1: Never lose money. Rule No. 2: Never forget rule No. 1.', author: 'Warren Buffett' },
  { text: 'Financial peace isn’t the acquisition of stuff. It’s learning to live on less than you make.', author: 'Dave Ramsey' },
  { text: 'The goal isn’t more money. The goal is living life on your terms.', author: 'Chris Brogan' },
]
