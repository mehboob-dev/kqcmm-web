import { moonLitPath } from '../utils/moon'

/**
 * Phase-aware moon disc: an SVG of the lit portion for a lunar `fraction`
 * (0 new → 0.25 first quarter → 0.5 full → 1 new again).
 *
 * `className` sets the size (and any animation): the calendar hero uses
 * `cal-moon`, the header date strip `hijri-strip-moon`. The shadow and lit
 * parts carry their own `.moon-shadow` / `.moon-lit` classes so each context
 * can colour them.
 */
export default function Moon({ fraction, className = 'cal-moon' }) {
  return (
    <svg className={className} viewBox="-11 -11 22 22" aria-hidden="true" focusable="false">
      <circle className="moon-shadow" r="10" />
      <path className="moon-lit" d={moonLitPath(fraction)} />
    </svg>
  )
}
