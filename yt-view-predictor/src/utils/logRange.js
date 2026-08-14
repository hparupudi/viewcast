// A "log-scale bracket" is the order-of-magnitude range a prediction falls
// into — e.g. exponent 5 means the video is predicted to land somewhere in
// 100,000–999,999 views. This is what the model actually outputs (a log
// score), so the UI shows the bracket rather than a falsely-precise number.

/**
 * @typedef {Object} LogRange
 * @property {number} exponent
 * @property {number} lower
 * @property {number} upper
 * @property {string} label       // e.g. "10^5"
 * @property {string} rangeText   // e.g. "100,000 – 999,999"
 * @property {string} compactRangeText // e.g. "100K – 999K"
 */

/** @returns {LogRange} */
export function logRangeFromExponent(exponent) {
  const safeExponent = Math.max(0, Math.round(exponent))
  const lower = Math.pow(10, safeExponent)
  const upper = Math.pow(10, safeExponent + 1) - 1
  const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 0 })

  return {
    exponent: safeExponent,
    lower,
    upper,
    label: `10^${safeExponent}`,
    rangeText: `${lower.toLocaleString('en-US')} – ${upper.toLocaleString('en-US')}`,
    compactRangeText: `${compactFormatter.format(lower)} – ${compactFormatter.format(upper)}`,
  }
}

/** @returns {LogRange} */
export function logRangeFromViews(views) {
  const exponent = Math.floor(Math.log10(Math.max(views, 1)))
  return logRangeFromExponent(exponent)
}

/** @returns {LogRange} */
export function logRangeFromScore(logScore) {
  return logRangeFromExponent(Math.floor(logScore))
}
