import { useMemo, useState } from 'react'
import {
  addDays,
  configuredHijriMonths,
  configuredHijriYears,
  configuredWindow,
  dayOrdinal,
  gregorianToHijri,
  hijriMonthLength,
  hijriToGregorian,
  todayLocal,
} from '../utils/hijriCalendar'

// Same locale mapping as Calendar.jsx: Hinglish is Latin script so English
// date names are correct; Urdu gets the Urdu locale.
const localeFor = (lang) => (lang === 'urdu' ? 'ur' : lang === 'hinglish' ? 'en-IN' : 'en')

const pad2 = (n) => String(n).padStart(2, '0')
const daysInGregMonth = (y, m) => new Date(y, m, 0).getDate()
const gregDate = ({ y, m, d }) => new Date(y, m - 1, d)

/**
 * Hijri ↔ Gregorian converter tool card for the Calendar page.
 *
 * Both sides are day/month/year pickers backed by the app's month-start table:
 * changing either side converts the other. The day lists are constrained to
 * real month lengths, and dates outside the configured window are reported as
 * "not configured" instead of guessed.
 */
export default function HijriConverter({ monthStarts, monthNames = [], cal = {}, lang = 'en', today = null }) {
  const loc = localeFor(lang)
  const now = useMemo(() => today || todayLocal(), [today])
  const win = useMemo(() => configuredWindow(monthStarts), [monthStarts])
  const years = useMemo(() => configuredHijriYears(monthStarts), [monthStarts])

  const startOrd = win ? dayOrdinal(win.start) : 0
  const endOrd = win ? dayOrdinal(win.end) : 0

  // The selected civil date is the source of truth; the Hijri selection is its
  // last successful conversion (so the picker keeps a value when the civil date
  // falls outside the configured window).
  const [greg, setGreg] = useState(now)
  const [hSel, setHSel] = useState(() => {
    const h = gregorianToHijri(now, monthStarts)
    if (h.ok) return { y: h.hijriYear, m: h.hijriMonth, d: h.hijriDay }
    const firstYear = years[0]
    const firstMonths = configuredHijriMonths(monthStarts, firstYear)
    return { y: firstYear, m: firstMonths[0] || 1, d: 1 }
  })
  // Which calendar leads the result card (and its picker comes first).
  const [focus, setFocus] = useState('hijri')
  const [copyStatus, setCopyStatus] = useState('')

  const hijri = useMemo(() => {
    const h = gregorianToHijri(greg, monthStarts)
    return h.ok ? h : null
  }, [greg, monthStarts])

  const gregYearOptions = useMemo(() => {
    const list = []
    if (win) {
      for (let y = win.start.y; y <= win.end.y; y++) list.push(y)
    }
    if (!list.includes(greg.y)) {
      list.push(greg.y)
      list.sort((a, b) => a - b)
    }
    return list
  }, [win, greg.y])

  const gregMonthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(loc, { month: 'long' }).format(new Date(2023, i, 1))),
    [loc]
  )

  const hMonths = configuredHijriMonths(monthStarts, hSel.y)
  const hLen = hijriMonthLength(monthStarts, hSel.y, hSel.m) || 30
  const gLen = daysInGregMonth(greg.y, greg.m)

  const within = win ? dayOrdinal(greg) >= startOrd && dayOrdinal(greg) <= endOrd : false
  const pct = win
    ? Math.max(0, Math.min(100, Math.round(((dayOrdinal(greg) - startOrd) / (endOrd - startOrd)) * 100)))
    : 0
  const offset = dayOrdinal(greg) - dayOrdinal(now)

  const gShort = gregDate(greg).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })
  const gLong = gregDate(greg).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const hBig = hijri
    ? `${hijri.hijriDay} ${monthNames[hijri.hijriMonth - 1] || hijri.hijriMonth} ${hijri.hijriYear} AH`
    : (cal.unavailable || 'Not yet configured')
  const hSmall = hijri
    ? `${hijri.hijriYear}-${pad2(hijri.hijriMonth)}-${pad2(hijri.hijriDay)}`
    : ''

  const offsetText = offset === 0
    ? (cal.todayLabel || 'Today')
    : offset > 0
      ? (cal.inDays || 'in {n} days').replace('{n}', offset)
      : (cal.converterDaysAgo || '{n} days ago').replace('{n}', -offset)

  const winShort = (date) => gregDate(date).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })

  /* Both sides funnel through applyGreg so the Hijri picker never drifts. */
  const applyGreg = (next) => {
    setGreg(next)
    const h = gregorianToHijri(next, monthStarts)
    if (h.ok) setHSel({ y: h.hijriYear, m: h.hijriMonth, d: h.hijriDay })
  }

  const changeGreg = (part, raw) => {
    const next = { ...greg, [part]: Number(raw) }
    next.d = Math.min(next.d, daysInGregMonth(next.y, next.m))
    applyGreg(next)
  }

  const changeHijri = (part, raw) => {
    const next = { ...hSel, [part]: Number(raw) }
    if (part === 'y') {
      const months = configuredHijriMonths(monthStarts, next.y)
      if (!months.includes(next.m)) next.m = months[0]
    }
    next.d = Math.min(next.d, hijriMonthLength(monthStarts, next.y, next.m) || 30)
    const g = hijriToGregorian(monthStarts, next.y, next.m, next.d)
    if (!g.ok) return
    setHSel(next)
    setGreg(g.gregorian)
  }

  const copy = async () => {
    const text = [hijri ? hBig : null, gLong].filter(Boolean).join('\n')
    let ok = false
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        ok = true
      }
    } catch {
      ok = false
    }
    if (!ok) {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try { ok = document.execCommand('copy') } catch { ok = false }
      ta.remove()
    }
    setCopyStatus(ok ? 'ok' : 'fail')
    setTimeout(() => setCopyStatus(''), 2000)
  }

  const blocks = {
    hijri: { key: 'hijri', label: cal.hijriDate || 'Hijri Date', big: hBig, small: hSmall },
    gregorian: { key: 'gregorian', label: cal.gregorianDate || 'Gregorian Date', big: gShort, small: gLong },
  }
  const order = focus === 'hijri' ? [blocks.hijri, blocks.gregorian] : [blocks.gregorian, blocks.hijri]

  const hijriPicker = (
    <div className="cal-conv-picker" key="hijri">
      <div className="cal-conv-picker-head">
        <span className="cal-conv-picker-title">{cal.pickHijri || 'Pick Hijri date'}</span>
        <span className="cal-conv-badge">{(cal.monthLength || '{n}-day month').replace('{n}', hLen)}</span>
      </div>
      <div className="cal-conv-row" role="group" aria-label={cal.pickHijri || 'Pick Hijri date'}>
        <select className="cal-conv-select is-day" value={hSel.d} onChange={(e) => changeHijri('d', e.target.value)} aria-label={cal.convDay || 'Day'}>
          {Array.from({ length: hLen }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="cal-conv-select" value={hSel.m} onChange={(e) => changeHijri('m', e.target.value)} aria-label={cal.convMonth || 'Month'}>
          {hMonths.map(m => <option key={m} value={m}>{monthNames[m - 1] || m}</option>)}
        </select>
        <select className="cal-conv-select is-year" value={hSel.y} onChange={(e) => changeHijri('y', e.target.value)} aria-label={cal.convYear || 'Year'}>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </div>
  )

  const gregPicker = (
    <div className="cal-conv-picker" key="gregorian">
      <div className="cal-conv-picker-head">
        <span className="cal-conv-picker-title">{cal.pickGregorian || 'Pick Gregorian date'}</span>
        <span className="cal-conv-badge">{(cal.monthLength || '{n}-day month').replace('{n}', gLen)}</span>
      </div>
      <div className="cal-conv-row" role="group" aria-label={cal.pickGregorian || 'Pick Gregorian date'}>
        <select className="cal-conv-select is-day" value={greg.d} onChange={(e) => changeGreg('d', e.target.value)} aria-label={cal.convDay || 'Day'}>
          {Array.from({ length: gLen }, (_, i) => i + 1).map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="cal-conv-select" value={greg.m} onChange={(e) => changeGreg('m', e.target.value)} aria-label={cal.convMonth || 'Month'}>
          {gregMonthNames.map((name, i) => <option key={i + 1} value={i + 1}>{name}</option>)}
        </select>
        <select className="cal-conv-select is-year" value={greg.y} onChange={(e) => changeGreg('y', e.target.value)} aria-label={cal.convYear || 'Year'}>
          {gregYearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </div>
  )

  const copyLabel = copyStatus === 'ok'
    ? (cal.copied || 'Copied')
    : copyStatus === 'fail'
      ? (cal.shareUnavailable || 'Sharing not available')
      : (cal.copyDate || 'Copy')

  return (
    <section className="cal-conv" aria-label={cal.converterTitle || 'Hijri ↔ Gregorian Converter'}>
      <div className="cal-conv-topbar">
        <span className={'cal-conv-chip' + (within ? '' : ' is-out')}>
          <span className="dot" aria-hidden="true" />
          {within ? (cal.converterWithinWindow || 'Within configured window') : (cal.converterOutsideWindow || 'Outside configured window')}
        </span>
        <span className="cal-conv-offset">{offsetText}</span>
      </div>

      <div className="cal-conv-result">
        {order.map((b, i) => (
          <div key={b.key}>
            <div className={'cal-conv-block ' + (i === 0 ? 'is-primary' : 'is-secondary')}>
              <div className="cal-conv-label">{b.label}</div>
              <div className="cal-conv-big">{b.big}</div>
              <div className="cal-conv-small">{b.small || '\u00a0'}</div>
            </div>
            {i === 0 && (
              <div className="cal-conv-divider" aria-hidden="true"><span className="cal-conv-eq">=</span></div>
            )}
          </div>
        ))}
        <div className="cal-conv-progress">
          <div className="cal-conv-bar"><span className={within ? '' : 'is-out'} style={{ width: pct + '%' }} /></div>
          <div className="cal-conv-scale">
            <span>{win ? winShort(win.start) : ''}</span>
            <span>{pct}%</span>
            <span>{win ? winShort(win.end) : ''}</span>
          </div>
        </div>
      </div>

      <div className="cal-conv-actions">
        <button type="button" className="cal-conv-btn" onClick={() => applyGreg(addDays(greg, -1))}>{cal.minusDay || '−1 Day'}</button>
        <button type="button" className="cal-conv-btn is-today" onClick={() => applyGreg(now)}>{cal.todayLabel || 'Today'}</button>
        <button type="button" className="cal-conv-btn" onClick={() => applyGreg(addDays(greg, 1))}>{cal.plusDay || '+1 Day'}</button>
        <button type="button" className="cal-conv-btn is-copy" onClick={copy}>{copyLabel}</button>
      </div>

      <div className="cal-conv-pickers">
        {focus === 'hijri' ? [hijriPicker, gregPicker] : [gregPicker, hijriPicker]}
      </div>

      <div className="cal-conv-footer">
        <div>
          <div className="cal-conv-footer-label">{cal.configuredWindow || 'Configured window'} <span aria-hidden="true">ⓘ</span></div>
          <div className="cal-conv-footer-window">{win ? `${winShort(win.start)} – ${winShort(win.end)}` : '—'}</div>
        </div>
        <button
          type="button"
          className="cal-conv-swap"
          onClick={() => setFocus(f => (f === 'hijri' ? 'gregorian' : 'hijri'))}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 4 3 8l4 4" /><path d="M3 8h14" /><path d="m17 20 4-4-4-4" /><path d="M21 16H7" />
          </svg>
          {cal.swapFocus || 'Swap Focus'}
        </button>
      </div>
    </section>
  )
}
