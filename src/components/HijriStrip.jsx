import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from './FontAwesome'
import Moon from './Moon'
import { usePageContent } from '../config/content'
import { routeForPage } from '../config/pageRoutes'
import { loadStrings } from '../config/strings'
import { MOON_STRING_KEYS, MOON_FALLBACK } from '../utils/moon'

import {
  todayLocal,
  todayHijri,
  moonPhase,
  enumerateOccurrences,
  hijriLabel,
  formatISODate,
} from '../utils/hijriCalendar'

// Maximum number of event dots shown in the strip. When there are more events
// than this, the badge text still carries the full count.
const MAX_DOTS = 3

/**
 * Thin, app-wide strip rendered below the header on every page.
 * Split dashboard layout: the Gregorian and Hijri dates pair up on the left
 * (with a moon glyph showing the current phase beside the Hijri date), and a
 * status badge on the right summarizes today's events.
 */
export default function HijriStrip({ lang }) {
  const navigate = useNavigate()
  const [today, setToday] = useState(() => todayLocal())
  const [strings, setStrings] = useState(null)
  const { data, loading } = usePageContent(lang, 'calendar')

  // Refresh across midnight
  useEffect(() => {
    const id = setInterval(() => setToday(todayLocal()), 60000)
    return () => clearInterval(id)
  }, [])

  // Calendar UI labels (moon phase names, event counts)
  useEffect(() => {
    let active = true
    loadStrings(lang)
      .then(s => { if (active) setStrings(s) })
      .catch(() => { if (active) setStrings(null) })
    return () => { active = false }
  }, [lang])

  if (loading || !data) {
    return (
      <div className="hijri-strip" style={{ opacity: 0.5, pointerEvents: 'none' }}>
        <span className="hijri-strip-hijri">—</span>
      </div>
    )
  }

  const cal = strings?.calendar || {}
  const monthNames = data.monthNames || []
  const todayH = todayHijri(data.monthStarts)
  const todayStr = formatISODate(today)

  const todayEvents = enumerateOccurrences(data)
    .filter(o => o.available && o.gregorianStart && formatISODate(o.gregorianStart) === todayStr)

  const eventCount = todayEvents.length
  const shownDots = Math.min(eventCount, MAX_DOTS)
  const eventsLabel = eventCount === 1
    ? (cal.eventShort || '1 event')
    : (cal.eventsShort || '{n} events').replace('{n}', eventCount)

  const gregLabel = new Date(today.y, today.m - 1, today.d)
    .toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  const moon = todayH.ok ? moonPhase(todayH.hijriDay) : null
  const moonLabel = moon ? (cal[MOON_STRING_KEYS[moon.phase]] || MOON_FALLBACK[moon.phase]) : ''
  const moonIllum = moon ? Math.round(moon.illumination * 100) : 0
  const moonTitle = moon
    ? `${cal.moonPhase || 'Moon phase'}: ${moonLabel} · ${(cal.illuminated || '{n}% illum.').replace('{n}', moonIllum)}`
    : ''

  return (
    <button
      className="hijri-strip"
      data-tour="hijri-strip"
      onClick={() => navigate(routeForPage('calendar'))}
      aria-label="Open Islamic calendar"
      title="Open Islamic calendar"
    >
      <span className="hijri-strip-dates">
        <span className="hijri-strip-item hijri-strip-greg-item">
          <Icon name="faCalendar" className="hijri-strip-icon" />
          <span className="hijri-strip-greg">{gregLabel}</span>
        </span>
        <span className="hijri-strip-divider" aria-hidden="true" />
        <span className="hijri-strip-item hijri-strip-hijri-item" title={moonTitle}>
          {moon && <Moon fraction={moon.fraction} className="hijri-strip-moon" />}
          {todayH.ok ? (
            <span className="hijri-strip-hijri">{hijriLabel(todayH.hijriYear, todayH.hijriMonth, todayH.hijriDay, monthNames, lang)}</span>
          ) : (
            <span className="hijri-strip-hijri hijri-strip-na">—</span>
          )}
        </span>
      </span>
      {eventCount > 0 && (
        <span className="hijri-strip-event">
          {Array.from({ length: shownDots }).map((_, i) => (
            <span key={i} className="hijri-strip-event-dot" />
          ))}
          <span className="hijri-strip-event-text">{eventsLabel}</span>
        </span>
      )}
    </button>
  )
}
