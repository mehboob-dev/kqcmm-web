// Moon rendering helpers shared by the calendar hero card and the header
// date strip.

/**
 * The lit portion of the moon as an SVG path (outer limb on the lit side +
 * elliptical terminator). `fraction` runs 0 (new) → 0.25 (first quarter) →
 * 0.5 (full) → 0.75 (last quarter) → 1 (new again).
 */
export function moonLitPath(fraction) {
  const r = 10
  const angle = fraction * 2 * Math.PI
  const waxing = fraction < 0.5
  const rx = Math.abs(Math.cos(angle)) * r
  const termX = Math.cos(angle) * r * (waxing ? 1 : -1)
  const outerSweep = waxing ? 1 : 0
  const termSweep = waxing ? (termX >= 0 ? 0 : 1) : (termX <= 0 ? 1 : 0)
  return `M 0 ${-r} A ${r} ${r} 0 0 ${outerSweep} 0 ${r} A ${rx.toFixed(2)} ${r} 0 0 ${termSweep} 0 ${-r} Z`
}

// Phase names: strings keys per language, English fallbacks.
export const MOON_STRING_KEYS = {
  new: 'moonNew',
  'waxing-crescent': 'moonWaxingCrescent',
  'first-quarter': 'moonFirstQuarter',
  'waxing-gibbous': 'moonWaxingGibbous',
  full: 'moonFull',
  'waning-gibbous': 'moonWaningGibbous',
  'last-quarter': 'moonLastQuarter',
  'waning-crescent': 'moonWaningCrescent',
}
export const MOON_FALLBACK = {
  new: 'New Moon',
  'waxing-crescent': 'Waxing Crescent',
  'first-quarter': 'First Quarter',
  'waxing-gibbous': 'Waxing Gibbous',
  full: 'Full Moon',
  'waning-gibbous': 'Waning Gibbous',
  'last-quarter': 'Last Quarter',
  'waning-crescent': 'Waning Crescent',
}
