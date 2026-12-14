import SeoHead from '../components/SeoHead'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { trackCalendarNav, trackCalendarToggle } from '../utils/analytics'
import { loadStrings } from '../config/strings'
import { usePageContent } from '../config/content'
import { routeForPage } from '../config/pageRoutes'
import {
  todayLocal,
  todayHijri,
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
  splitUpcomingPast,
  occurrenceDays,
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

// A vertical column (Monthly / Other) that scrolls its list within a fixed
// height — keeps the page compact no matter how many events exist.
// Capped at 50 initially for past events to avoid mounting thousands of DOM elements.
function EventColumn({ title, count, items, past, renderEventCard, moreLabel }) {
  const [limit, setLimit] = useState(50)
  const isCapped = past && items.length > limit
  const visibleItems = isCapped ? items.slice(0, limit) : items

  return (
    <div className="cal-col">
      <div className="cal-col-head">{title} <span className="cal-sec-count">{count}</span></div>
      {items.length ? (
        <div className="cal-ev-scroll">
          <div className="cal-ev-list">
            {visibleItems.map(occ => renderEventCard(occ, past))}
          </div>
          {isCapped && (
            <button
              type="button"
              className="cal-more-btn"
              onClick={() => setLimit(prev => prev + 50)}
            >
              {moreLabel || 'Show more (+50)'}
            </button>
          )}
        </div>
      ) : (
        <div className="cal-col-empty">—</div>
      )}
    </div>
  )
}

export default function Calendar() {
  const { lang } = useLanguage()
  const { data, loading, error } = usePageContent(lang, 'calendar')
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
  const [selectedDay, setSelectedDay] = useState(null)
  // month/year picker panel under the grid header (open state + browsed year)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(null)
  // free-text filter over every mapped occurrence
  const [search, setSearch] = useState('')
  // touch origin for horizontal swipe navigation on the day grid
  const touchStart = useRef(null)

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

  // Initialize view to the current month (Hijri or Gregorian) based on viewMode
  useEffect(() => {
    if (!data || view) return
    if (viewMode === 'gregorian') {
      setView(gregorianMonthOf(today))
      return
    }
    const target = hijriViewFor(data.monthStarts, today)
    if (target) setView(target)
  }, [view, viewMode, data, today])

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

  const searchQuery = search.trim().toLowerCase()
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

  // Derived lists are memoized so re-renders that don't change the underlying
  // occurrences (e.g. opening a selected day) don't rescan all of them.
  const next = useMemo(() => nextOccurrence(occurrences, today), [occurrences, today])
  const { eventList, pastEvents } = useMemo(() => splitUpcomingPast(available, today), [available, today])

  if (loading) {
    return (
      <div className="content-page">
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 40 }}>
          {strings?.calendar?.loading || 'Loading...'}
        </p>
      </div>
    )
  }

  // Content failed to load (or resolved empty): show a message instead of
  // spinning forever on the loading state.
  if (error || !data) {
    return (
      <div className="content-page">
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 40 }}>
          {strings?.calendar?.loadError || 'Unable to load the calendar. Please try again later.'}
        </p>
      </div>
    )
  }

  const content = data[lang] || data.en || {}
  const title = content.title || ''

  const todayH = todayHijri(data.monthStarts)
  const monthNames = data.monthNames || []
  const monthNamesShort = data.monthNamesShort || []

  const cal = strings?.calendar || {}
  const selectedEvents = selectedDay ? (eventByOrd.get(selectedDay) || []) : []
  const selectedDate = selectedDay ? parseISODate(selectedDay) : null

  const isMonthly = (occ) => occ.rule === 'hijri-monthly'

  const todayMonthly = todayEvents.filter(isMonthly)
  const todayOther = todayEvents.filter(o => !isMonthly(o))

  const currentMonth = viewMode === 'gregorian'
    ? gregorianMonthOf(today)
    : hijriMonthOf(data.monthStarts, today)
  const isCurrentView = view && currentMonth && view.year === currentMonth.year && view.month === currentMonth.month

  // Split events by type: monthly (recurring every month) vs. other (one-off).
  const monthlyUpcoming = eventList.filter(isMonthly)
  const otherUpcoming = eventList.filter(o => !isMonthly(o))
  const monthlyPast = pastEvents.filter(isMonthly)
  const otherPast = pastEvents.filter(o => !isMonthly(o))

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

  const renderEventCard = (occ, past) => {
    const e = eventById(occ.id)
    const loc = localizedEvent(e, lang, monthNames)
    const days = occ.hijriDays || []
    const dayBadge = days.length === 1 ? days[0] : `${days[0]}–${days[days.length - 1]}`
    return (
      <div key={occ.id + '-' + occ.hijriYear + '-' + occ.hijriMonth + '-' + (occ.gregorianStart ? formatISODate(occ.gregorianStart) : '')} className={'cal-ev' + (past ? ' cal-ev-past' : '')}>
        <div className="cal-ev-date">
          <span className="cal-ev-day">{dayBadge}</span>
          <span className="cal-ev-mon">{monthNamesShort[occ.hijriMonth - 1] || occ.hijriMonth}</span>
        </div>
        <div className="cal-ev-body">
          <div className="cal-ev-title">{loc.label}</div>
          {loc.description && <div className="cal-ev-desc">{loc.description}</div>}
          <div className="cal-ev-greg">{formatOccurrenceDate(occ, lang)}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="content-page">
      <SeoHead title="Islamic Calendar" path={routeForPage('calendar')} description="Upcoming Islamic events, important dates, and spiritual observances from the Chishti tradition." />
      <h2 className="page-title">{title}</h2>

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
              {grid.hasData
                ? (viewMode === 'gregorian'
                    ? `${gregorianMonthName(grid.year, grid.month, lang)} ${grid.year}`
                    : `${monthNames[grid.month - 1] || grid.month} ${grid.year}`)
                : ''}
              <span className={'cal-grid-title-caret' + (pickerOpen ? ' is-open' : '')} aria-hidden="true">▾</span>
            </span>
            <span className="cal-grid-sub">
              {grid.hasData && isCurrentView && todayH.ok
                ? hijriLabel(todayH.hijriYear, todayH.hijriMonth, todayH.hijriDay, monthNames, lang)
                : ''}
            </span>
          </button>
          <button className="cal-nav-btn" onClick={goNext} disabled={!canNext} aria-label={cal.nextMonth || 'Next month'}>›</button>
        </div>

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

        {/* Event search across every mapped occurrence */}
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

        {grid.hasData ? (
          <>
            <div className="cal-grid-weekdays">
              {weekdayLabels(lang).map((w, i) => <div key={i} className="cal-grid-wd">{w}</div>)}
            </div>
            <div className="cal-grid-days" onTouchStart={onGridTouchStart} onTouchEnd={onGridTouchEnd}>
              {Array.from({ length: grid.firstWeekday }).map((_, i) => <div key={'b' + i} className="cal-grid-day cal-grid-blank" />)}
              {grid.cells.map(cell => {
                const iso = dayOrdKey(cell.gregorian)
                const hasEvents = cell.events.length > 0
                const isSelected = selectedDay === iso
                const dateLabel = formatDisplayDate(cell.gregorian, lang)
                const toggleDay = () => setSelectedDay(isSelected ? null : iso)
                return (
                  <div
                    key={viewMode === 'gregorian' ? cell.day : cell.hijriDay}
                    className={'cal-grid-day' + (cell.isToday ? ' is-today' : '') + (hasEvents ? ' has-event' : '') + (isSelected ? ' is-selected' : '') + (viewMode === 'gregorian' && cell.hijriDay === null ? ' no-hijri' : '')}
                    title={hasEvents ? `${cell.events.length} ${cal.eventLabel || 'Event'}` : ''}
                    role={hasEvents ? 'button' : undefined}
                    tabIndex={hasEvents ? 0 : undefined}
                    aria-pressed={hasEvents ? isSelected : undefined}
                    aria-label={hasEvents ? (cal.eventsOn || 'Events on {date}').replace('{date}', dateLabel) : dateLabel}
                    onClick={hasEvents ? toggleDay : undefined}
                    onKeyDown={hasEvents ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDay() }
                    } : undefined}
                  >
                    {viewMode === 'gregorian' ? (
                      <>
                        <span className="cal-grid-daynum">{cell.day}</span>
                        <span className="cal-grid-greg">{cell.hijriDay != null ? `${cell.hijriDay} ${monthNamesShort[cell.hijriMonth - 1] || ''}` : ''}</span>
                      </>
                    ) : (
                      <>
                        <span className="cal-grid-daynum">{cell.hijriDay}</span>
                        <span className="cal-grid-greg">{formatDayMonth(cell.gregorian, lang)}</span>
                      </>
                    )}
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
              })}
            </div>
            <div className="cal-grid-legend">
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot-today" /> {cal.todayLabel || 'Today'}</span>
              <span className="cal-legend-item"><span className="cal-legend-dot cal-legend-dot-event" /> {cal.eventLabel || 'Event'}</span>
            </div>
          </>
        ) : view ? (
          <div className="cal-grid-empty">{cal.unavailable || 'Not yet configured'}</div>
        ) : null}

        {view && !isCurrentView && (
          <div className="cal-grid-todaybar">
            <button className="cal-today-btn" onClick={goToday}>← {cal.todayLabel || 'Today'}</button>
          </div>
        )}
      </div>

      {/* SELECTED DAY — events for the tapped/clicked grid day */}
      {selectedDay && selectedEvents.length > 0 && (
        <div className="cal-row cal-selected-row">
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

      {/* TODAY'S EVENTS — all events mapped to today, split into
          Monthly | Other columns. When none are scheduled today, show the
          next upcoming event as a countdown strip instead. */}
      {todayEvents.length > 0 ? (
        <div className="cal-row">
          <div className="cal-sec-head">
            <h3 className="cal-sec-title">{cal.todayEvents || "Today's Events"}</h3>
            <span className="cal-sec-count">{todayEvents.length}</span>
          </div>
          <div className="cal-col-grid">
            <EventColumn title={cal.monthlyEvents || 'Monthly'} count={todayMonthly.length} items={todayMonthly} past={false} renderEventCard={renderEventCard} />
            <EventColumn title={cal.otherEvents || 'Other Events'} count={todayOther.length} items={todayOther} past={false} renderEventCard={renderEventCard} />
          </div>
        </div>
      ) : next ? (
        <div className="cal-nextstrip">
          <div className="cal-nextstrip-body">
            <div className="cal-nextstrip-label">{cal.nextEvent || 'Next Event'}</div>
            <div className="cal-nextstrip-title">
              {(() => { const e = eventById(next.occurrence.id); return localizedEvent(e, lang, monthNames).label })()}
            </div>
            <div className="cal-nextstrip-date">
              {hijriLabel(next.occurrence.hijriYear, next.occurrence.hijriMonth, next.occurrence.hijriDays[0], monthNames, lang)}
              <span className="cal-nextstrip-sep">·</span>
              {formatOccurrenceDate(next.occurrence, lang)}
            </div>
          </div>
          <div className="cal-nextstrip-count">
            {next.daysUntil === 0
              ? <span className="cal-nextstrip-num cal-nextstrip-now">{cal.todayLabel || 'Today'}</span>
              : (() => {
                // Render the whole template around the number ("in 5 days"),
                // not just the part after {n}.
                const [before = '', after = ''] = (cal.inDays || 'in {n} days').split('{n}')
                return (<>
                  {before.trim() && <span className="cal-nextstrip-unit">{before.trim()}</span>}
                  <span className="cal-nextstrip-num">{next.daysUntil}</span>
                  <span className="cal-nextstrip-unit">{after.trim() || 'days'}</span>
                </>)
              })()}
          </div>
        </div>
      ) : (
        <div className="cal-nextstrip cal-nextstrip-empty">
          <div className="cal-nextstrip-label">{cal.nextEvent || 'Next Event'}</div>
          <div className="cal-unavailable">{cal.noUpcoming || 'No upcoming events scheduled'}</div>
        </div>
      )}

      {/* UPCOMING + PAST — both always visible; each shows Monthly | Other
          as two side-by-side vertical columns */}
      {(eventList.length > 0 || pastEvents.length > 0) && (
        <>
          {/* Upcoming */}
          {eventList.length > 0 && (
            <div className="cal-row">
              <div className="cal-sec-head">
                <h3 className="cal-sec-title">{cal.eventList || 'Upcoming Events'}</h3>
                <span className="cal-sec-count">{eventList.length}</span>
              </div>
              <div className="cal-col-grid">
                <EventColumn title={cal.monthlyEvents || 'Monthly'} count={monthlyUpcoming.length} items={monthlyUpcoming} past={false} renderEventCard={renderEventCard} />
                <EventColumn title={cal.otherEvents || 'Other Events'} count={otherUpcoming.length} items={otherUpcoming} past={false} renderEventCard={renderEventCard} />
              </div>
            </div>
          )}

          {/* Past */}
          {pastEvents.length > 0 && (
            <div className="cal-row">
              <div className="cal-sec-head">
                <h3 className="cal-sec-title">{cal.pastEvents || 'Past Events'}</h3>
                <span className="cal-sec-count">{pastEvents.length}</span>
              </div>
              <div className="cal-col-grid">
                <EventColumn title={cal.monthlyEvents || 'Monthly'} count={monthlyPast.length} items={monthlyPast} past renderEventCard={renderEventCard} moreLabel={cal.showMore} />
                <EventColumn title={cal.otherEvents || 'Other Events'} count={otherPast.length} items={otherPast} past renderEventCard={renderEventCard} moreLabel={cal.showMore} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
