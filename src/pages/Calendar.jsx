import SeoHead from '../components/SeoHead'
import Icon from '../components/FontAwesome'
import { useSearchParams } from 'react-router-dom'
import { useState, useEffect, useMemo, useRef, useCallback, useDeferredValue, memo } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { trackCalendarNav, trackCalendarToggle, trackCalendarEvent } from '../utils/analytics'
import { drawHeroImage } from '../utils/heroImage'
import { loadStrings } from '../config/strings'
import { usePageContent } from '../config/content'
import { routeForPage } from '../config/pageRoutes'
import {
  todayLocal,
  todayHijri,
  moonPhase,
  enumerateOccurrences,
  nextOccurrence,
  localizedEvent,
  hijriLabel,
  formatISODate,
  parseISODate,
  buildMonthGrid,
  hijriMonthOf,
  buildGregorianMonthGrid,
  gregorianMonthOf,
  gregorianToHijri,
  splitUpcomingPast,
  occurrenceDays,
  addDays,
} from '../utils/hijriCalendar'

// App languages are en / hinglish / urdu; map them to Intl locales for date
// names. Hinglish uses Latin script, so English date names are correct for it.
function localeFor(lang) {
  if (lang === 'urdu') return 'ur'
  if (lang === 'hinglish') return 'en-IN'
  return 'en'
}

// Short weekday labels, Sunday-first. Generated from a known Sunday so the
// header follows the active language instead of a hardcoded English list.
function weekdayLabels(lang) {
  const fmt = new Intl.DateTimeFormat(localeFor(lang), { weekday: 'short' })
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2023, 0, 1 + i)))
}

function gregorianMonthName(year, month, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), { month: 'long' }).format(new Date(year, month - 1, 1))
}

// Maximum number of event dots shown on a single grid cell. Days can hold many
// events (up to ~27 from the recovered dataset), so cap the dots and show a
// "+N" marker instead of flooding the cell.
const GRID_MAX_DOTS = 3

// Search results are capped so a broad query never mounts thousands of rows.
const SEARCH_LIMIT = 40

function formatDisplayDate({ y, m, d }, lang) {
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString(localeFor(lang), { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })
}

function formatDayMonth({ y, m, d }, lang) {
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString(localeFor(lang), { month: 'short', day: 'numeric' })
}

// "Mon, July 5, 2026" for single-day occurrences, "start – end" for multi-day.
function formatOccurrenceDate(occ, lang) {
  if (!occ?.gregorianStart) return ''
  const start = formatDisplayDate(occ.gregorianStart, lang)
  if (!occ.gregorianEnd || formatISODate(occ.gregorianEnd) === formatISODate(occ.gregorianStart)) return start
  return `${start} – ${formatDisplayDate(occ.gregorianEnd, lang)}`
}

// Nearest configured Hijri month to a civil date: the containing month when
// known, else the first configured month when the date precedes the table and
// the last one when it follows it. Avoids jumping to the oldest month when
// today is outside the configured window.
function hijriViewFor(monthStarts, date) {
  const configured = (monthStarts || []).filter(ms => ms.gregorianStart)
  if (!configured.length) return null
  if (formatISODate(date) < configured[0].gregorianStart) {
    return { year: configured[0].hijriYear, month: configured[0].hijriMonth }
  }
  const cur = hijriMonthOf(monthStarts, date)
  if (cur) return cur
  const last = configured[configured.length - 1]
  return { year: last.hijriYear, month: last.hijriMonth }
}

// Grid-cell lookup key: an ISO date ("YYYY-MM-DD") shared by the event index
// and the selected-day state.
const dayOrdKey = (date) => formatISODate(date)

// Moon phase for the today card: the lit portion as an SVG path (outer limb on
// the lit side + elliptical terminator). `fraction` runs 0 (new) → 0.25 (first
// quarter) → 0.5 (full) → 0.75 (last quarter) → 1 (new again).
function moonLitPath(fraction) {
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
const MOON_STRING_KEYS = {
  new: 'moonNew',
  'waxing-crescent': 'moonWaxingCrescent',
  'first-quarter': 'moonFirstQuarter',
  'waxing-gibbous': 'moonWaxingGibbous',
  full: 'moonFull',
  'waning-gibbous': 'moonWaningGibbous',
  'last-quarter': 'moonLastQuarter',
  'waning-crescent': 'moonWaningCrescent',
}
const MOON_FALLBACK = {
  new: 'New Moon',
  'waxing-crescent': 'Waxing Crescent',
  'first-quarter': 'First Quarter',
  'waxing-gibbous': 'Waxing Gibbous',
  full: 'Full Moon',
  'waning-gibbous': 'Waning Gibbous',
  'last-quarter': 'Last Quarter',
  'waning-crescent': 'Waning Crescent',
}

function Moon({ fraction }) {
  return (
    <svg className="cal-moon" viewBox="-11 -11 22 22" aria-hidden="true" focusable="false">
      <circle className="cal-moon-shadow" r="10" />
      <path className="cal-moon-lit" d={moonLitPath(fraction)} />
    </svg>
  )
}

// .ics export helpers (RFC 5545): all-day dates are YYYYMMDD, and text values
// escape backslashes, semicolons, commas and newlines.
const icsDate = ({ y, m, d }) => `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`
const icsEscape = (s) => String(s || '')
  .replace(/\\/g, '\\\\')
  .replace(/;/g, '\\;')
  .replace(/,/g, '\\,')
  .replace(/\r?\n/g, '\\n')

// Event card, memoized: the occurrence objects come from memoized lists and the
// callbacks/arrays passed in are stable, so opening the detail sheet (or any
// other page re-render) does not re-render every card in a long agenda.
const EventCard = memo(function EventCard({ occ, past, event, lang, monthNames, monthNamesShort, onOpen }) {
  const loc = localizedEvent(event, lang, monthNames)
  const days = occ.hijriDays || []
  const dayBadge = days.length === 1 ? days[0] : `${days[0]}–${days[days.length - 1]}`
  return (
    <button
      type="button"
      className={'cal-ev' + (past ? ' cal-ev-past' : '')}
      onClick={() => onOpen(occ)}
    >
      <div className="cal-ev-date">
        <span className="cal-ev-day">{dayBadge}</span>
        <span className="cal-ev-mon">{monthNamesShort[occ.hijriMonth - 1] || occ.hijriMonth}</span>
      </div>
      <div className="cal-ev-body">
        <div className="cal-ev-title">{loc.label}</div>
        {loc.description && <div className="cal-ev-desc">{loc.description}</div>}
        <div className="cal-ev-greg">{formatOccurrenceDate(occ, lang)}</div>
      </div>
    </button>
  )
})

// Month-grouped event timeline (Upcoming / Past): one vertical rail with a
// Hijri month divider per group and Monthly/Other filter chips. The list
// scrolls inside a five-row viewport instead of paging with "Show more".
function EventTimeline({ items, past, renderEventCard, cal, monthNames }) {
  const [filter, setFilter] = useState('all')

  const monthly = items.filter(o => o.rule === 'hijri-monthly')
  const other = items.filter(o => o.rule !== 'hijri-monthly')
  const filtered = filter === 'monthly' ? monthly : filter === 'other' ? other : items

  // Group by Hijri month-year while preserving list order (upcoming ascending,
  // past descending as splitUpcomingPast returns them).
  const groups = []
  const byKey = new Map()
  for (const occ of filtered) {
    const key = `${occ.hijriYear}-${occ.hijriMonth}`
    let group = byKey.get(key)
    if (!group) {
      group = { key, year: occ.hijriYear, month: occ.hijriMonth, items: [] }
      byKey.set(key, group)
      groups.push(group)
    }
    group.items.push(occ)
  }

  const chips = [
    ['all', cal.allEvents || 'All', items.length],
    ['monthly', cal.monthlyEvents || 'Monthly', monthly.length],
    ['other', cal.otherEvents || 'Other', other.length],
  ]

  return (
    <div className="cal-timeline-wrap">
      <div className="cal-filter-chips" role="group" aria-label={cal.filterEvents || 'Filter events'}>
        {chips.map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            className={'cal-filter-chip' + (filter === id ? ' active' : '')}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label} <span className="cal-filter-count">{count}</span>
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <div className="cal-agenda-empty">
          {items.length ? (cal.noFilteredEvents || 'No events in this filter') : '—'}
        </div>
      ) : (
        <div className={'cal-timeline' + (past ? ' is-past' : '')}>
          <div className="cal-tl-rail">
            {groups.map((group, gi) => (
              <div key={group.key} className="cal-tl-group">
                <div className="cal-tl-month">{monthNames[group.month - 1] || group.month} {group.year}</div>
                {group.items.map((occ, i) => (
                  <div
                    key={occ.id + '-' + occ.hijriYear + '-' + occ.hijriMonth + '-' + (occ.gregorianStart ? formatISODate(occ.gregorianStart) : '')}
                    className="cal-tl-item"
                    style={{ '--i': Math.min(gi + i, 8) }}
                  >
                    <span className="cal-tl-node" aria-hidden="true" />
                    {renderEventCard(occ, past)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function Calendar() {
  const { lang } = useLanguage()
  const { data, loading, error, retry } = usePageContent(lang, 'calendar')
  // The selected day is mirrored into ?date=YYYY-MM-DD so a calendar view can
  // be shared/bookmarked; it is also read back on load (see below).
  const [searchParams, setSearchParams] = useSearchParams()
  const [strings, setStrings] = useState(null)
  const [today, setToday] = useState(() => todayLocal())
  // view mode: 'hijri' (Hijri month grid) or 'gregorian' (Gregorian month grid)
  // Persisted like app settings so the choice survives reloads.
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem('kqcmm_calendar_view')
      return saved === 'gregorian' ? 'gregorian' : 'hijri'
    } catch {
      return 'hijri'
    }
  })
  // viewed month { year, month } — init to the month containing today
  const [view, setView] = useState(null)
  // ISO date of the grid day whose events are expanded below the grid
  // (initialized from ?date= so shared links open on the right day).
  const [selectedDay, setSelectedDay] = useState(() => {
    const fromUrl = searchParams.get('date')
    return parseISODate(fromUrl) ? fromUrl : null
  })
  // month/year picker panel under the grid header (open state + browsed year)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(null)
  // free-text filter over every mapped occurrence
  const [search, setSearch] = useState('')
  // which timeline is shown below the grid: upcoming or past
  const [range, setRange] = useState('up')
  // occurrence open in the detail sheet (null = closed) + share feedback
  const [detail, setDetail] = useState(null)
  const [shareStatus, setShareStatus] = useState('')
  const [heroShareStatus, setHeroShareStatus] = useState('')
  // touch origin for horizontal swipe navigation on the day grid
  const touchStart = useRef(null)
  // roving tabindex: index (into grid.cells) of the single focusable day
  const [focusIdx, setFocusIdx] = useState(0)
  const dayRefs = useRef([])
  const selectedRowRef = useRef(null)

  useEffect(() => {
    let active = true
    loadStrings(lang)
      .then(s => { if (active) setStrings(s) })
      .catch(() => { if (active) setStrings(null) })
    return () => { active = false }
  }, [lang])

  useEffect(() => {
    // Only replace `today` when the civil date actually changed, so the
    // minute tick doesn't re-render the page (and rebuild the grid) needlessly.
    const id = setInterval(() => {
      setToday(prev => {
        const now = todayLocal()
        return formatISODate(now) === formatISODate(prev) ? prev : now
      })
    }, 60000)
    return () => clearInterval(id)
  }, [])

  // Initialize view to the current month (Hijri or Gregorian) based on viewMode.
  // A ?date= from a shared link wins: open the month containing that day.
  useEffect(() => {
    if (!data || view) return
    const linkedDate = selectedDay ? parseISODate(selectedDay) : null
    if (linkedDate) {
      if (viewMode === 'gregorian') { setView(gregorianMonthOf(linkedDate)); return }
      const linkedMonth = hijriMonthOf(data.monthStarts, linkedDate)
      if (linkedMonth) { setView(linkedMonth); return }
    }
    if (viewMode === 'gregorian') {
      setView(gregorianMonthOf(today))
      return
    }
    const target = hijriViewFor(data.monthStarts, today)
    if (target) setView(target)
  }, [view, viewMode, data, today, selectedDay])

  // Keep ?date= in step with the selection so the address bar is always
  // shareable (replace, not push, so back doesn't walk through every tap).
  useEffect(() => {
    const current = searchParams.get('date') || ''
    if (current === (selectedDay || '')) return
    const params = new URLSearchParams(searchParams)
    if (selectedDay) params.set('date', selectedDay)
    else params.delete('date')
    setSearchParams(params, { replace: true })
  }, [selectedDay, searchParams, setSearchParams])

  // Reset view when toggling modes so nav starts at the current month
  const switchMode = (mode) => {
    if (!data) return
    if (mode === viewMode) return
    setViewMode(mode)
    setPickerOpen(false)
    try { localStorage.setItem('kqcmm_calendar_view', mode) } catch { /* storage blocked — keep in-memory */ }
    trackCalendarToggle(mode)
    if (mode === 'gregorian') setView(gregorianMonthOf(today))
    else setView(hijriViewFor(data.monthStarts, today))
  }

  // Memoize occurrence derivation: enumerateOccurrences builds brand-new object
  // identities every render. Without memoization the 60s today-tick re-render
  // would recompute + re-sort the lists, and an inconsistent sort comparator
  // (ties returning 1 both ways) could reorder equal-date items — causing React
  // to move DOM nodes and snap scroll back to the top mid-scroll.
  const occurrences = useMemo(() => {
    if (!data) return []
    return enumerateOccurrences(data)
  }, [data])

  const todayStr = formatISODate(today)
  const todayEvents = useMemo(() => {
    return occurrences.filter(o => o.available && o.gregorianStart &&
      occurrenceDays(o).some(d => formatISODate(d) === todayStr))
  }, [occurrences, todayStr])

  // Available occurrences sorted by start date (ascending). The comparator must
  // return 0 for equal dates (and tie-break by id) so equal-date items keep a
  // deterministic order — an inconsistent comparator can reorder same-day events
  // on re-render, which remounts list rows and resets the scroll position.
  const available = useMemo(() => {
    return occurrences
      .filter(o => o.available && o.gregorianStart)
      .sort((a, b) => {
        const sa = formatISODate(a.gregorianStart), sb = formatISODate(b.gregorianStart)
        if (sa < sb) return -1
        if (sa > sb) return 1
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
      })
  }, [occurrences])

  // Map event ids -> Gregorian day ordinal for marking grid cells. Multi-day
  // occurrences are indexed under every day they cover, not just their start.
  const eventByOrd = useMemo(() => {
    const map = new Map()
    occurrences.filter(o => o.available && o.gregorianStart).forEach(o => {
      for (const day of occurrenceDays(o)) {
        const k = dayOrdKey(day)
        const existing = map.get(k)
        if (existing) {
          existing.push(o)
        } else {
          map.set(k, [o])
        }
      }
    })
    return map
  }, [occurrences])

  const grid = useMemo(() => {
    if (!view || !data) return { hasData: false }
    const g = viewMode === 'gregorian'
        ? buildGregorianMonthGrid(data.monthStarts, view, today)
        : buildMonthGrid(data.monthStarts, view, today)
    if (g.hasData) {
      const mappedCells = g.cells.map(cell => ({
        ...cell,
        events: eventByOrd.get(dayOrdKey(cell.gregorian)) || []
      }))
      return { ...g, cells: mappedCells }
    }
    return g
  }, [view, viewMode, data, today, eventByOrd])

  // Week rows (7 slots each, leading blanks included) carrying the cell index
  // so the grid can expose proper row/gridcell roles and arrow-key navigation.
  const gridWeeks = useMemo(() => {
    if (!grid.hasData) return []
    const slots = []
    for (let i = 0; i < grid.firstWeekday; i++) slots.push(null)
    grid.cells.forEach((cell, idx) => slots.push({ cell, idx }))
    while (slots.length % 7) slots.push(null)
    const weeks = []
    for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7))
    return weeks
  }, [grid])

  // The seven days of the current week (Sunday-first) for the date strip.
  // Each pill carries that day's Hijri date when it can be resolved.
  const weekDays = useMemo(() => {
    if (!data) return []
    const weekday = new Date(today.y, today.m - 1, today.d).getDay()
    const start = addDays(today, -weekday)
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i)
      const hijri = gregorianToHijri(date, data.monthStarts)
      return { date, iso: formatISODate(date), hijri: hijri.ok ? hijri : null }
    })
  }, [data, today])

  const eventMap = useMemo(() => {
    const map = new Map()
    if (!data?.events) return map
    for (const e of data.events) {
      if (e?.id) map.set(e.id, e)
    }
    return map
  }, [data])
  const eventById = (id) => eventMap.get(id)

  // Flat, lowercase search text per mapped occurrence: localized label +
  // description + Hijri month name + Hijri year + ISO Gregorian date, so a
  // query can match "Eid", "Shaban", "1448" or "2026-09".
  const searchIndex = useMemo(() => {
    if (!data) return []
    const names = data.monthNames || []
    return available.map(occ => {
      const loc = localizedEvent(eventMap.get(occ.id), lang, names)
      const monthName = names[occ.hijriMonth - 1] || ''
      const iso = occ.gregorianStart ? formatISODate(occ.gregorianStart) : ''
      return {
        occ,
        iso,
        haystack: `${loc.label} ${loc.description} ${monthName} ${occ.hijriYear} ${iso}`.toLowerCase(),
      }
    })
  }, [available, eventMap, data, lang])

  // Defer the filter so typing stays responsive with a large occurrence index.
  const deferredSearch = useDeferredValue(search)
  const searchQuery = deferredSearch.trim().toLowerCase()
  // Upcoming matches first (soonest first), then past ones (newest first), so
  // a monthly event's next occurrence leads instead of its oldest one.
  const searchMatches = useMemo(() => {
    if (!searchQuery) return []
    const todayIso = formatISODate(today)
    const upcoming = []
    const past = []
    for (const entry of searchIndex) {
      if (!entry.haystack.includes(searchQuery)) continue
      if (entry.iso >= todayIso) upcoming.push(entry)
      else past.push(entry)
    }
    upcoming.sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0))
    past.sort((a, b) => (a.iso > b.iso ? -1 : a.iso < b.iso ? 1 : 0))
    return [...upcoming, ...past]
  }, [searchIndex, searchQuery, today])

  // Stable callback so the memoized event cards don't re-render on every
  // page render (hook kept above the loading early-return).
  const openDetail = useCallback((occ) => {
    setShareStatus('')
    setDetail(occ)
    trackCalendarEvent('open', occ.id)
  }, [])

  // A selected day only makes sense in the month it was picked from. Keep it
  // when it still belongs to the visible grid (e.g. a search result jumping to
  // its month), drop it otherwise.
  useEffect(() => {
    setSelectedDay(prev => {
      if (!prev) return prev
      const inGrid = grid.hasData && grid.cells.some(c => dayOrdKey(c.gregorian) === prev)
      return inGrid ? prev : null
    })
  }, [grid])

  // Escape closes the event detail sheet.
  useEffect(() => {
    if (!detail) return
    const onKey = (e) => { if (e.key === 'Escape') setDetail(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [detail])

  // The roving tab stop follows the grid: today's cell when visible, else day 1.
  useEffect(() => {
    if (!grid.hasData) return
    const todayIdx = grid.cells.findIndex(c => c.isToday)
    setFocusIdx(todayIdx >= 0 ? todayIdx : 0)
  }, [grid])

  // Tapping a day on mobile expands the list BELOW the grid, which may be off
  // screen. Bring it into view without yanking the page when it already is.
  useEffect(() => {
    if (!selectedDay || !selectedRowRef.current) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    selectedRowRef.current.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [selectedDay])

  // Derived lists are memoized so re-renders that don't change the underlying
  // occurrences (e.g. opening a selected day) don't rescan all of them.
  const next = useMemo(() => nextOccurrence(occurrences, today), [occurrences, today])
  const { eventList, pastEvents } = useMemo(() => splitUpcomingPast(available, today), [available, today])

  if (loading) {
    return (
      <div className="content-page">
        <p className="sr-only" role="status">{strings?.calendar?.loading || 'Loading...'}</p>
        <div className="cal-grid-card cal-skeleton" aria-hidden="true">
          <div className="cal-skeleton-nav">
            <span className="cal-skeleton-block cal-skeleton-btn" />
            <span className="cal-skeleton-block cal-skeleton-title" />
            <span className="cal-skeleton-block cal-skeleton-btn" />
          </div>
          <div className="cal-skeleton-toggle">
            <span className="cal-skeleton-block" />
            <span className="cal-skeleton-block" />
          </div>
          <div className="cal-skeleton-grid">
            {Array.from({ length: 35 }).map((_, i) => <span key={i} className="cal-skeleton-cell" />)}
          </div>
        </div>
      </div>
    )
  }

  // Content failed to load (or resolved empty): show a message + retry instead
  // of spinning forever on the loading state.
  if (error || !data) {
    return (
      <div className="content-page">
        <div className="cal-error" role="alert">
          <p className="cal-error-text">
            {strings?.calendar?.loadError || 'Unable to load the calendar. Please try again later.'}
          </p>
          <button type="button" className="cal-today-btn" onClick={retry}>
            {strings?.calendar?.retry || 'Try again'}
          </button>
        </div>
      </div>
    )
  }

  const content = data[lang] || data.en || {}
  const title = content.title || ''

  const monthNames = data.monthNames || []
  const monthNamesShort = data.monthNamesShort || []

  // Subtitle under the month title: the same month span in the other calendar,
  // so both dates are always visible at a glance (no empty subtitle).
  const gridTitle = grid.hasData
    ? (viewMode === 'gregorian'
        ? `${gregorianMonthName(grid.year, grid.month, lang)} ${grid.year}`
        : `${monthNames[grid.month - 1] || grid.month} ${grid.year}`)
    : ''
  let gridSub = ''
  if (grid.hasData) {
    if (viewMode === 'gregorian') {
      const mapped = grid.cells.filter(c => c.hijriDay != null)
      if (mapped.length) {
        const first = mapped[0]
        const last = mapped[mapped.length - 1]
        const firstLabel = `${first.hijriDay} ${monthNames[first.hijriMonth - 1] || ''}`
        const lastLabel = `${last.hijriDay} ${monthNames[last.hijriMonth - 1] || ''} ${last.hijriYear}`
        gridSub = first.hijriYear === last.hijriYear
          ? `${firstLabel} – ${lastLabel}`
          : `${firstLabel} ${first.hijriYear} – ${lastLabel}`
      }
    } else {
      const first = grid.cells[0]?.gregorian
      const last = grid.cells[grid.cells.length - 1]?.gregorian
      if (first && last) {
        gridSub = first.y === last.y && first.m === last.m
          ? `${gregorianMonthName(first.y, first.m, lang)} ${first.y}`
          : `${formatDayMonth(first, lang)} – ${formatDayMonth(last, lang)} ${last.y}`
      }
    }
  }

  const cal = strings?.calendar || {}
  const selectedEvents = selectedDay ? (eventByOrd.get(selectedDay) || []) : []
  const selectedDate = selectedDay ? parseISODate(selectedDay) : null
  const todayH = todayHijri(data.monthStarts)
  const moon = todayH.ok ? moonPhase(todayH.hijriDay) : null
  const moonLabel = moon ? (cal[MOON_STRING_KEYS[moon.phase]] || MOON_FALLBACK[moon.phase]) : ''
  const moonIllum = moon ? Math.round(moon.illumination * 100) : 0
  const nextLabel = next ? localizedEvent(eventById(next.occurrence.id), lang, monthNames).label : ''
  const eventsText = todayEvents.length > 0
    ? (todayEvents.length === 1
        ? (cal.eventToday || '1 event today')
        : (cal.eventsToday || '{n} events today').replace('{n}', todayEvents.length))
    : next
      ? `${cal.nextEvent || 'Next Event'}: ${nextLabel} · ${(cal.inDays || 'in {n} days').replace('{n}', next.daysUntil)}`
      : (cal.noUpcoming || 'No upcoming events scheduled')
  const rangeItems = range === 'up' ? eventList : pastEvents

  const currentMonth = viewMode === 'gregorian'
    ? gregorianMonthOf(today)
    : hijriMonthOf(data.monthStarts, today)
  const isCurrentView = view && currentMonth && view.year === currentMonth.year && view.month === currentMonth.month

  // Configured min/max Hijri months (only slots with a set gregorianStart)
  const configured = (data.monthStarts || []).filter(ms => ms.gregorianStart)
  const minMonth = configured.length
    ? { year: configured[0].hijriYear, month: configured[0].hijriMonth }
    : null
  const maxMonth = configured.length
    ? { year: configured[configured.length - 1].hijriYear, month: configured[configured.length - 1].hijriMonth }
    : null
  // Numeric month key for chronological comparisons. A string like
  // `${year}-${month}` sorts incorrectly (e.g. "1447-11" < "1447-3"
  // lexicographically), which disabled backward navigation past month 12 of
  // 1447 — making the first configured month unreachable in the Hijri grid.
  const keyOf = (m) => m ? m.year * 100 + m.month : 0
  // Hijri mode: bound nav to configured min/max. Gregorian mode: unbounded.
  const canPrev = viewMode === 'gregorian' ? !!view : !!(minMonth && view && keyOf(view) > keyOf(minMonth))
  const canNext = viewMode === 'gregorian' ? !!view : !!(maxMonth && view && keyOf(view) < keyOf(maxMonth))

  const shiftMonth = (prev, delta) => {
    if (!prev) return prev
    if (delta === -1 && prev.month === 1) return { year: prev.year - 1, month: 12 }
    if (delta === 1 && prev.month === 12) return { year: prev.year + 1, month: 1 }
    return { ...prev, month: prev.month + delta }
  }
  const goPrev = () => {
    if (!view || !canPrev) return
    const target = shiftMonth(view, -1)
    trackCalendarNav('prev', target.year, target.month)
    setView(target)
  }
  const goNext = () => {
    if (!view || !canNext) return
    const target = shiftMonth(view, 1)
    trackCalendarNav('next', target.year, target.month)
    setView(target)
  }
  const goToday = () => { if (currentMonth) { trackCalendarNav('today', currentMonth.year, currentMonth.month); setView(currentMonth) } }

  // Open a specific day: move the grid to its month and select it (the
  // selection effect scrolls the expanded list into view). Used by the week
  // strip and the hero card.
  const jumpToDay = (date) => {
    if (viewMode === 'gregorian') setView(gregorianMonthOf(date))
    else {
      const hijriMonth = hijriMonthOf(data.monthStarts, date)
      if (hijriMonth) setView(hijriMonth)
    }
    setSelectedDay(formatISODate(date))
  }
  const heroAction = () => {
    if (todayEvents.length) jumpToDay(today)
    else if (next?.occurrence?.gregorianStart) jumpToDay(next.occurrence.gregorianStart)
  }

  // Share the today card as a PNG: native file share where supported,
  // otherwise download the image.
  const shareHeroImage = async () => {
    try {
      const heroStyle = getComputedStyle(document.querySelector('.cal-hero') || document.documentElement)
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2e7d32'
      const canvas = document.createElement('canvas')
      drawHeroImage(canvas, {
        accent,
        fontFamily: heroStyle.fontFamily,
        todayLabel: cal.todayLabel || 'Today',
        hijriDay: todayH.ok ? todayH.hijriDay : null,
        hijriMonthName: todayH.ok ? (monthNames[todayH.hijriMonth - 1] || '') : '',
        hijriYear: todayH.ok ? todayH.hijriYear : null,
        gregorianText: formatDisplayDate(today, lang),
        moonPath: moon ? moonLitPath(moon.fraction) : null,
        moonPhaseLabel: moonLabel,
        illumination: moon ? moonIllum : null,
        eventsText,
        viewDayText: cal.viewDay || 'View day',
      })
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Canvas export failed')
      const file = new File([blob], `kqcmm-${todayStr}.png`, { type: 'image/png' })
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title,
            text: todayH.ok
              ? `${todayH.hijriDay} ${monthNames[todayH.hijriMonth - 1] || ''} ${todayH.hijriYear} AH · ${formatDisplayDate(today, lang)}`
              : formatDisplayDate(today, lang),
          })
          trackCalendarEvent('share-image', 'today')
          return
        } catch (err) {
          if (err?.name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      trackCalendarEvent('share-image', 'today')
      setHeroShareStatus('saved')
      setTimeout(() => setHeroShareStatus(''), 2500)
    } catch {
      setHeroShareStatus('error')
      setTimeout(() => setHeroShareStatus(''), 2500)
    }
  }

  // Month picker: the header opens a 12-month panel with its own year stepper.
  // Hijri mode is bounded to the configured month starts; Gregorian is free.
  const togglePicker = () => {
    if (!view) return
    if (!pickerOpen) setPickerYear(view.year)
    setPickerOpen(!pickerOpen)
  }
  const canPickPrevYear = viewMode === 'gregorian' || !minMonth || !pickerYear || pickerYear > minMonth.year
  const canPickNextYear = viewMode === 'gregorian' || !maxMonth || !pickerYear || pickerYear < maxMonth.year
  const canPickMonth = (year, month) => {
    if (viewMode === 'gregorian' || !minMonth || !maxMonth) return true
    const key = year * 100 + month
    return key >= keyOf(minMonth) && key <= keyOf(maxMonth)
  }
  const selectMonth = (month) => {
    const target = { year: pickerYear, month }
    trackCalendarNav('pick', target.year, target.month)
    setView(target)
    setPickerOpen(false)
  }
  // Jump from a search result to its month and select the exact day.
  const goToOccurrence = (occ) => {
    if (!occ?.gregorianStart) return
    if (viewMode === 'gregorian') setView(gregorianMonthOf(occ.gregorianStart))
    else setView({ year: occ.hijriYear, month: occ.hijriMonth })
    setSelectedDay(formatISODate(occ.gregorianStart))
    setSearch('')
    trackCalendarNav('search', occ.hijriYear, occ.hijriMonth)
  }

  // Event detail sheet: export as .ics or share from the sheet below.
  const closeDetail = () => { setDetail(null); setShareStatus('') }

  const detailIcs = (occ) => {
    if (!occ?.gregorianStart) return null
    const loc = localizedEvent(eventById(occ.id), lang, monthNames)
    const start = occ.gregorianStart
    const endExclusive = addDays(occ.gregorianEnd || start, 1)
    const days = occ.hijriDays || []
    const hijriText = days.length > 1
      ? `${days[0]}–${days[days.length - 1]} ${monthNames[occ.hijriMonth - 1] || ''} ${occ.hijriYear}`
      : hijriLabel(occ.hijriYear, occ.hijriMonth, days[0] || 1, monthNames, lang)
    const description = [loc.description, hijriText].filter(Boolean).join(' — ')
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//KQCMM//Islamic Calendar//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${occ.id}-${icsDate(start)}@kqcmm`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(start)}`,
      `DTEND;VALUE=DATE:${icsDate(endExclusive)}`,
      `SUMMARY:${icsEscape(loc.label)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
  }

  const downloadIcs = () => {
    if (!detail) return
    const ics = detailIcs(detail)
    if (!ics) return
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kqcmm-${detail.id}-${icsDate(detail.gregorianStart)}.ics`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    trackCalendarEvent('ics', detail.id)
  }

  // Link that reopens the calendar on a specific day (?date=).
  const shareUrlFor = (occ) => {
    const url = new URL(window.location.href)
    if (occ?.gregorianStart) url.searchParams.set('date', formatISODate(occ.gregorianStart))
    return url.toString()
  }

  const shareDetail = async () => {
    if (!detail) return
    const loc = localizedEvent(eventById(detail.id), lang, monthNames)
    const days = detail.hijriDays || []
    const hijriText = days.length > 1
      ? `${days[0]}–${days[days.length - 1]} ${monthNames[detail.hijriMonth - 1] || ''} ${detail.hijriYear}`
      : hijriLabel(detail.hijriYear, detail.hijriMonth, days[0] || 1, monthNames, lang)
    const text = `${loc.label} · ${hijriText} · ${formatOccurrenceDate(detail, lang)}`
    trackCalendarEvent('share', detail.id)
    if (navigator.share) {
      try { await navigator.share({ title: loc.label, text, url: shareUrlFor(detail) }) } catch { /* user cancelled */ }
      return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${shareUrlFor(detail)}`)
      setShareStatus(cal.copied || 'Copied')
      setTimeout(() => setShareStatus(''), 2500)
    } catch {
      setShareStatus(cal.shareUnavailable || 'Sharing not available')
    }
  }
  const pickerMonthNames = viewMode === 'gregorian' && pickerYear
    ? Array.from({ length: 12 }, (_, i) => gregorianMonthName(pickerYear, i + 1, lang))
    : monthNames

  // Horizontal swipe on the day grid moves between months (touch devices).
  // Only a mostly-horizontal drag past the threshold counts, so tapping a day
  // and vertical page scrolling are unaffected.
  const onGridTouchStart = (e) => {
    const t = e.touches[0]
    touchStart.current = t ? { x: t.clientX, y: t.clientY } : null
  }
  const onGridTouchEnd = (e) => {
    const start = touchStart.current
    touchStart.current = null
    const t = e.changedTouches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return
    if (dx < 0) goNext()
    else goPrev()
  }

  // Roving-tabindex keyboard support for the day grid: arrows/Home/End move
  // between days, Enter/Space toggles the selected day's event list.
  const onDayKeyDown = (e, idx, hasEvents, toggleDay) => {
    let target = null
    if (e.key === 'ArrowRight') target = idx + 1
    else if (e.key === 'ArrowLeft') target = idx - 1
    else if (e.key === 'ArrowDown') target = idx + 7
    else if (e.key === 'ArrowUp') target = idx - 7
    else if (e.key === 'Home') target = 0
    else if (e.key === 'End') target = grid.cells.length - 1
    else if (e.key === 'Enter' || e.key === ' ') {
      if (hasEvents) { e.preventDefault(); toggleDay() }
      return
    }
    if (target == null) return
    e.preventDefault()
    const clamped = Math.max(0, Math.min(grid.cells.length - 1, target))
    setFocusIdx(clamped)
    dayRefs.current[clamped]?.focus()
  }

  const renderDay = (cell, idx) => {
    const iso = dayOrdKey(cell.gregorian)
    const hasEvents = cell.events.length > 0
    const isSelected = selectedDay === iso
    const dateLabel = formatDisplayDate(cell.gregorian, lang)
    const toggleDay = () => setSelectedDay(isSelected ? null : iso)
    const eventCountLabel = hasEvents
      ? `, ${cell.events.length} ${cell.events.length === 1 ? (cal.eventLabel || 'Event') : (cal.eventsLabel || 'Events')}`
      : ''
    const gregLabel = formatDayMonth(cell.gregorian, lang)
    const gregNum = gregLabel.match(/\d+/)?.[0] || gregLabel
    const gregMon = gregLabel.replace(gregNum, '').trim()
    return (
      <div
        key={iso}
        ref={el => { dayRefs.current[idx] = el }}
        className={'cal-grid-day' + (cell.isToday ? ' is-today' : '') + (hasEvents ? ' has-event' : '') + (isSelected ? ' is-selected' : '') + (viewMode === 'gregorian' && cell.hijriDay === null ? ' no-hijri' : '')}
        title={hasEvents ? `${cell.events.length} ${cal.eventLabel || 'Event'}` : ''}
        role="gridcell"
        aria-current={cell.isToday ? 'date' : undefined}
        aria-selected={hasEvents ? isSelected : undefined}
        tabIndex={idx === focusIdx ? 0 : -1}
        aria-label={dateLabel + eventCountLabel}
        onClick={hasEvents ? toggleDay : undefined}
        onFocus={() => setFocusIdx(idx)}
        onKeyDown={e => onDayKeyDown(e, idx, hasEvents, toggleDay)}
      >
        <span className="cal-grid-main">
          {viewMode === 'gregorian' ? (
            <>
              <span className="cal-grid-daynum">{cell.day}</span>
              <span className="cal-grid-greg">
                {cell.hijriDay != null ? cell.hijriDay : ''}
                {cell.hijriDay != null && monthNamesShort[cell.hijriMonth - 1] && (
                  <span className="cal-grid-greg-mon"> {monthNamesShort[cell.hijriMonth - 1]}</span>
                )}
              </span>
            </>
          ) : (
            <>
              <span className="cal-grid-daynum">{cell.hijriDay}</span>
              <span className="cal-grid-greg">
                {gregNum}
                {gregMon && <span className="cal-grid-greg-mon"> {gregMon}</span>}
              </span>
            </>
          )}
        </span>
        {hasEvents && (
          <span className="cal-grid-dots" aria-hidden="true">
            {Array.from({ length: Math.min(cell.events.length, GRID_MAX_DOTS) }).map((_, i) =>
              <span key={i} className="cal-grid-dot" />
            )}
            {cell.events.length > GRID_MAX_DOTS && (
              <span className="cal-grid-more">+{cell.events.length - GRID_MAX_DOTS}</span>
            )}
          </span>
        )}
      </div>
    )
  }

  const renderEventCard = (occ, past) => (
    <EventCard
      key={occ.id + '-' + occ.hijriYear + '-' + occ.hijriMonth + '-' + (occ.gregorianStart ? formatISODate(occ.gregorianStart) : '')}
      occ={occ}
      past={past}
      event={eventById(occ.id)}
      lang={lang}
      monthNames={monthNames}
      monthNamesShort={monthNamesShort}
      onOpen={openDetail}
    />
  )

  return (
    <div className="content-page">
      <SeoHead title="Islamic Calendar" path={routeForPage('calendar')} description="Upcoming Islamic events, important dates, and spiritual observances from the Chishti tradition." />
      <h2 className="page-title">{title}</h2>

      {/* TODAY CARD */}
      <section className="cal-hero" aria-label={cal.todayLabel || 'Today'}>
        <svg className="cal-hero-pattern" aria-hidden="true" focusable="false">
          <defs>
            <pattern id="cal-hero-star" width="240" height="240" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="currentColor" strokeWidth="1">
                <rect x="54" y="54" width="132" height="132" />
                <rect x="54" y="54" width="132" height="132" transform="rotate(45 120 120)" />
                <circle cx="120" cy="120" r="46" />
                <rect x="82" y="82" width="77" height="77" />
                <rect x="82" y="82" width="77" height="77" transform="rotate(45 120 120)" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#cal-hero-star)" />
        </svg>
        <div className="cal-hero-top">
          <div className="cal-hero-date">
            <div className="cal-hero-row">
              <span className="cal-hero-chip">{cal.todayLabel || 'Today'}</span>
              {todayH.ok && <span className="cal-hero-year">{todayH.hijriYear} AH</span>}
            </div>
            <div className="cal-hero-hijri">
              {todayH.ok
                ? <><span className="cal-hero-day">{todayH.hijriDay}</span>{monthNames[todayH.hijriMonth - 1] || todayH.hijriMonth}</>
                : <span className="cal-hero-day">—</span>}
            </div>
            <div className="cal-hero-greg">{formatDisplayDate(today, lang)}</div>
          </div>
          {moon && (
            <div
              className="cal-hero-moon"
              role="img"
              aria-label={`${cal.moonPhase || 'Moon phase'}: ${moonLabel}, ${moonIllum}%`}
            >
              <Moon fraction={moon.fraction} />
              <div className="cal-hero-moon-info">
                <span className="cal-hero-moon-name">{moonLabel}</span>
                <span className="cal-hero-moon-illum">
                  {(cal.illuminated || '{n}% illum.').replace('{n}', moonIllum)}
                </span>
              </div>
            </div>
          )}
        </div>
        <div className="cal-hero-foot">
          <span className="cal-hero-events">
            <span className="cal-hero-dot" aria-hidden="true" />
            <span className="cal-hero-count">{eventsText}</span>
          </span>
          <button
            type="button"
            className="cal-hero-share"
            onClick={shareHeroImage}
            aria-label={cal.shareImage || 'Share as image'}
            title={cal.shareImage || 'Share as image'}
          >
            <Icon name={heroShareStatus === 'saved' ? 'faCheck' : heroShareStatus === 'error' ? 'faXmark' : 'faShareNodes'} />
          </button>
          {(todayEvents.length > 0 || next) && (
            <button type="button" className="cal-hero-more" onClick={heroAction}>
              {cal.viewDay || 'View day'}
              <svg className="cal-hero-chevron" viewBox="0 0 8 12" aria-hidden="true" focusable="false">
                <path d="M1.5 1.5 6 6l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <span className="sr-only" role="status">
            {heroShareStatus === 'saved'
              ? (cal.imageSaved || 'Image saved')
              : heroShareStatus === 'error'
                ? (cal.shareUnavailable || 'Sharing not available')
                : ''}
          </span>
        </div>
      </section>

      {/* DATE STRIP — this week, Sunday-first; the today card expands, taps select that day */}
      {weekDays.length > 0 && (
        <section className="cal-week" aria-label={cal.thisWeek || 'This week'}>
          {weekDays.map((day, i) => {
            const isToday = day.iso === todayStr
            const isSelected = day.iso === selectedDay
            const dow = weekdayLabels(lang)[i] || ''
            const hijriText = day.hijri
              ? hijriLabel(day.hijri.hijriYear, day.hijri.hijriMonth, day.hijri.hijriDay, monthNames, lang)
              : ''
            const ariaLabel = `${formatDisplayDate(day.date, lang)}${hijriText ? ` · ${hijriText}` : ''}`
            if (isToday) {
              const stripEvents = todayEvents.length > 0
                ? (todayEvents.length === 1
                    ? (cal.eventShort || '1 event')
                    : (cal.eventsShort || '{n} events').replace('{n}', todayEvents.length))
                : next
                  ? (cal.inDays || 'in {n} days').replace('{n}', next.daysUntil)
                  : ''
              return (
                <button
                  key={day.iso}
                  type="button"
                  className="cal-week-card"
                  onClick={() => jumpToDay(day.date)}
                  aria-pressed={isSelected}
                  aria-current="date"
                  aria-label={ariaLabel}
                >
                  <span className="cal-week-card-top">
                    <span className="cal-week-card-today">
                      {cal.todayLabel || 'Today'}
                      <span className="cal-week-card-dow"> · {dow}</span>
                    </span>
                    <span className="cal-week-card-date">{formatDayMonth(day.date, lang)}</span>
                  </span>
                  <span className="cal-week-card-hijri">
                    {day.hijri
                      ? <><b>{day.hijri.hijriDay}</b><span>{monthNames[day.hijri.hijriMonth - 1] || ''}</span></>
                      : <b>{day.date.d}</b>}
                  </span>
                  {stripEvents && (
                    <span className="cal-week-card-events">
                      <span className="cal-week-card-dot" aria-hidden="true" />
                      {stripEvents}
                    </span>
                  )}
                </button>
              )
            }
            return (
              <button
                key={day.iso}
                type="button"
                className={'cal-week-day' + (isSelected ? ' is-selected' : '')}
                onClick={() => jumpToDay(day.date)}
                aria-pressed={isSelected}
                aria-label={ariaLabel}
              >
                <span className="cal-week-dow">{dow.charAt(0)}</span>
                <b>{day.date.d}</b>
                <span className="cal-week-hijri">{day.hijri ? day.hijri.hijriDay : ''}</span>
              </button>
            )
          })}
        </section>
      )}

      {/* MONTH GRID */}
      <div className="cal-grid-card">
        <div className="cal-grid-nav">
          <button className="cal-nav-btn" onClick={goPrev} disabled={!canPrev} aria-label={cal.prevMonth || 'Previous month'}>‹</button>
          <button
            type="button"
            className="cal-grid-title"
            onClick={togglePicker}
            disabled={!view}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
          >
            <span className="cal-grid-month">
              {gridTitle}
              <span className={'cal-grid-title-caret' + (pickerOpen ? ' is-open' : '')} aria-hidden="true">▾</span>
            </span>
            <span className="cal-grid-sub">{gridSub}</span>
          </button>
          <button className="cal-nav-btn" onClick={goNext} disabled={!canNext} aria-label={cal.nextMonth || 'Next month'}>›</button>
        </div>

        {/* Month changes are announced to screen readers */}
        <div className="sr-only" aria-live="polite">{gridTitle}</div>

        {/* Month/year picker */}
        {pickerOpen && view && (
          <div className="cal-picker" role="dialog" aria-label={cal.pickMonth || 'Choose month'}>
            <div className="cal-picker-head">
              <button type="button" className="cal-nav-btn" onClick={() => setPickerYear(y => y - 1)} disabled={!canPickPrevYear} aria-label={cal.prevYear || 'Previous year'}>‹</button>
              <span className="cal-picker-year">{pickerYear}</span>
              <button type="button" className="cal-nav-btn" onClick={() => setPickerYear(y => y + 1)} disabled={!canPickNextYear} aria-label={cal.nextYear || 'Next year'}>›</button>
            </div>
            <div className="cal-picker-months">
              {pickerMonthNames.map((name, i) => {
                const month = i + 1
                const isActive = view.year === pickerYear && view.month === month
                return (
                  <button
                    key={month}
                    type="button"
                    className={'cal-picker-month' + (isActive ? ' is-active' : '')}
                    onClick={() => selectMonth(month)}
                    disabled={!canPickMonth(pickerYear, month)}
                    title={name}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* View mode toggle */}
        <div className="cal-grid-toggle">
          <button
            className={'cal-toggle-btn' + (viewMode === 'hijri' ? ' active' : '')}
            aria-pressed={viewMode === 'hijri'}
            onClick={() => switchMode('hijri')}
          >{cal.hijriMode || 'Hijri'}</button>
          <button
            className={'cal-toggle-btn' + (viewMode === 'gregorian' ? ' active' : '')}
            aria-pressed={viewMode === 'gregorian'}
            onClick={() => switchMode('gregorian')}
          >{cal.gregorianMode || 'Gregorian'}</button>
        </div>

        {grid.hasData && (
          <>
            <div className="cal-grid-weekdays">
              {weekdayLabels(lang).map((w, i) => <div key={i} className="cal-grid-wd">{w}</div>)}
            </div>
            <div
              key={`${viewMode}-${grid.year}-${grid.month}`}
              className="cal-grid-days"
              role="grid"
              aria-label={gridTitle}
              onTouchStart={onGridTouchStart}
              onTouchEnd={onGridTouchEnd}
            >
              {gridWeeks.map((week, wi) => (
                <div key={wi} className="cal-grid-week" role="row">
                  {week.map((slot, si) => slot
                    ? renderDay(slot.cell, slot.idx)
                    : <div key={'b' + si} className="cal-grid-day cal-grid-blank" aria-hidden="true" />)}
                </div>
              ))}
            </div>
            <div className="cal-grid-legend">
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot-today" /> {cal.todayLabel || 'Today'}</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot-event" /> {cal.eventLabel || 'Event'}</span>
            </div>
          </>
        )}

        {view && !isCurrentView && (
          <div className="cal-grid-todaybar">
            <button className="cal-today-btn" onClick={goToday}>← {cal.todayLabel || 'Today'}</button>
          </div>
        )}
      </div>

      {/* SELECTED DAY — events for the tapped/clicked grid day */}
      {selectedDay && selectedEvents.length > 0 && (
        <div className="cal-row cal-selected-row" ref={selectedRowRef}>
          <div className="cal-sec-head">
            <h3 className="cal-sec-title">
              {(cal.eventsOn || 'Events on {date}').replace('{date}', formatDisplayDate(selectedDate, lang))}
            </h3>
            <span className="cal-sec-count">{selectedEvents.length}</span>
            <button type="button" className="cal-selected-close" onClick={() => setSelectedDay(null)} aria-label={cal.close || 'Close'}>×</button>
          </div>
          <div className="cal-ev-list cal-selected-list">
            {selectedEvents.map(occ => renderEventCard(occ, false))}
          </div>
        </div>
      )}

      {/* SEARCH ACROSS EVERY MAPPED OCCURRENCE */}
      <div className="cal-search">
        <input
          type="search"
          className="cal-search-input"
          value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && searchMatches.length) goToOccurrence(searchMatches[0].occ)
            if (e.key === 'Escape') setSearch('')
          }}
          placeholder={cal.searchPlaceholder || 'Search events...'}
          aria-label={cal.searchPlaceholder || 'Search events'}
        />
        {search && (
          <button type="button" className="cal-search-clear" onClick={() => setSearch('')} aria-label={cal.close || 'Close'}>×</button>
        )}
      </div>
      {searchQuery && (
        <div className="cal-search-results">
          {searchMatches.length === 0 ? (
            <div className="cal-search-empty">{cal.noSearchResults || 'No matching events'}</div>
          ) : (
            <>
              <div className="cal-search-count">
                {searchMatches.length > SEARCH_LIMIT
                  ? (cal.searchResultsMore || 'Showing first {n} of {total} matches').replace('{n}', SEARCH_LIMIT).replace('{total}', searchMatches.length)
                  : (cal.searchResults || '{n} matches').replace('{n}', searchMatches.length)}
              </div>
              <div className="cal-search-list">
                {searchMatches.slice(0, SEARCH_LIMIT).map(({ occ }) => {
                  const loc = localizedEvent(eventById(occ.id), lang, monthNames)
                  return (
                    <button
                      key={occ.id + '-' + occ.hijriYear + '-' + occ.hijriMonth + '-' + (occ.gregorianStart ? formatISODate(occ.gregorianStart) : '')}
                      type="button"
                      className="cal-search-item"
                      onClick={() => goToOccurrence(occ)}
                    >
                      <span className="cal-search-badge">
                        {occ.hijriDays?.[0]}{monthNamesShort[occ.hijriMonth - 1] ? ` ${monthNamesShort[occ.hijriMonth - 1]}` : ''}
                      </span>
                      <span className="cal-search-label">{loc.label}</span>
                      <span className="cal-search-date">{formatDayMonth(occ.gregorianStart, lang)} {occ.gregorianStart.y}</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* UPCOMING / PAST TOGGLE + TIMELINE */}
      {(eventList.length > 0 || pastEvents.length > 0) && (
        <div className="cal-row">
          <div className="cal-grid-toggle cal-range-toggle" role="group" aria-label={cal.eventRange || 'Events'}>
            <button
              type="button"
              className={'cal-toggle-btn' + (range === 'up' ? ' active' : '')}
              aria-pressed={range === 'up'}
              onClick={() => setRange('up')}
            >
              {cal.upcomingShort || 'Upcoming'} <span className="cal-range-count">{eventList.length}</span>
            </button>
            <button
              type="button"
              className={'cal-toggle-btn' + (range === 'past' ? ' active' : '')}
              aria-pressed={range === 'past'}
              onClick={() => setRange('past')}
            >
              {cal.pastShort || 'Past'} <span className="cal-range-count">{pastEvents.length}</span>
            </button>
          </div>
          <EventTimeline
            items={rangeItems}
            past={range === 'past'}
            renderEventCard={renderEventCard}
            cal={cal}
            monthNames={monthNames}
          />
        </div>
      )}

      {/* EVENT DETAIL SHEET */}
      {detail && (() => {
        const loc = localizedEvent(eventById(detail.id), lang, monthNames)
        const days = detail.hijriDays || []
        const hijriText = days.length > 1
          ? `${days[0]}–${days[days.length - 1]} ${monthNames[detail.hijriMonth - 1] || ''} ${detail.hijriYear}`
          : hijriLabel(detail.hijriYear, detail.hijriMonth, days[0] || 1, monthNames, lang)
        return (
          <div className="cal-sheet-backdrop" onClick={closeDetail} role="presentation">
            <div
              className="cal-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cal-sheet-title"
              onClick={e => e.stopPropagation()}
            >
              <div className="cal-sheet-head">
                <h3 id="cal-sheet-title" className="cal-sheet-title">{loc.label}</h3>
                <button type="button" className="cal-selected-close" onClick={closeDetail} aria-label={cal.close || 'Close'} autoFocus>×</button>
              </div>
              <div className="cal-sheet-meta">
                <span className="cal-sheet-chip">{hijriText}</span>
                <span className="cal-sheet-chip">{formatOccurrenceDate(detail, lang)}</span>
              </div>
              {loc.description && <p className="cal-sheet-desc">{loc.description}</p>}
              <div className="cal-sheet-actions">
                <button type="button" className="cal-sheet-btn cal-sheet-btn-primary" onClick={downloadIcs}>
                  {cal.addToCalendar || 'Add to calendar'}
                </button>
                <button type="button" className="cal-sheet-btn" onClick={shareDetail}>
                  {cal.shareEvent || 'Share'}
                </button>
              </div>
              {shareStatus && <div className="cal-sheet-status" role="status">{shareStatus}</div>}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
