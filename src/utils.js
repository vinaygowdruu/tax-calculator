/**
 * Shared formatting utilities.
 */

/** Format a number as Indian rupees: ₹1,23,456 */
export function fmt(num) {
  if (num === null || num === undefined || isNaN(num)) return '₹0'
  return '₹' + Math.round(num).toLocaleString('en-IN')
}

/** Convert any input value to a number (empty string → 0) */
export function toNum(val) {
  const n = Number(val)
  return isNaN(n) ? 0 : n
}

/** Sum 80C investments from state */
export function calc80CTotal(data) {
  return data.has80CItems.reduce((sum, key) => sum + toNum(data.investments80C[key]), 0)
}

/** Split slab income across the slabs, one row per slab, for display. */
export function slabRows(income, slabs) {
  return slabs.map(({ upTo, rate }, i) => {
    const from = i ? slabs[i - 1].upTo : 0
    const inBand = Math.max(0, Math.min(income, upTo ?? Infinity) - from)
    return { from, upTo, rate: `${Math.round(rate * 100)}%`, inBand, tax: Math.round(inBand * rate), active: inBand > 0 && rate > 0 }
  })
}
