import { useCallback, useEffect, useState } from 'react'

/* Catalog of what the app sends (mirrors src/utils/analytics.js). Read-only. */
const EVENT_CATALOG = [
  { name: 'select_theme', desc: 'User switches visual theme', params: 'theme' },
  { name: 'counter_use', desc: 'User taps the −/+ counter or reset', params: 'counter_action, count' },
  { name: 'slide_view', desc: 'User navigates a slide', params: 'section, slide_index' },
  { name: 'select_language', desc: 'User switches language', params: 'language' },
  { name: 'select_view_mode', desc: 'User toggles list/slide view', params: 'view_mode' },
  { name: 'share_used', desc: 'User taps Share', params: 'share_method' },
  { name: 'quick_jump_open', desc: 'User opens the quick-jump sheet', params: '—' },
  { name: 'quick_jump_select', desc: 'User jumps to a section', params: 'page, section_index' },
  { name: 'adjust_font_size', desc: 'User changes font size', params: 'font_size' },
  { name: 'select_font_family', desc: 'User changes font family', params: 'font_family' },
  { name: 'calendar_nav', desc: 'User navigates the Hijri calendar', params: 'calendar_direction, year, month' },
  { name: 'calendar_toggle', desc: 'User switches Hijri/Gregorian view', params: 'calendar_view' },
  { name: 'calendar_event', desc: 'User opens/exports/shares a calendar event', params: 'calendar_action, event_id' },
  { name: 'pwa_install', desc: 'App added to the home screen', params: '—' },
  { name: 'splash_skip', desc: 'User skips the splash screen', params: '—' },
  { name: 'onboarding_*', desc: 'Walkthrough start / step / complete / skip', params: 'source, step_id, step_index, reason' },
  { name: 'exception', desc: 'Uncaught JS error or promise rejection', params: 'description, source, lineno' },
]

/* Raw GA4 event names → plain language for the "What people do" card. */
const EVENT_LABELS = {
  page_view: 'Opened a page',
  select_theme: 'Changed theme',
  counter_use: 'Used the counter',
  slide_view: 'Browsed verses',
  select_language: 'Changed language',
  select_view_mode: 'Switched view',
  share_used: 'Shared',
  quick_jump_open: 'Opened quick jump',
  quick_jump_select: 'Jumped to a section',
  adjust_font_size: 'Changed font size',
  select_font_family: 'Changed font',
  calendar_nav: 'Browsed the calendar',
  calendar_toggle: 'Toggled calendar view',
  calendar_event: 'Opened a calendar event',
  pwa_install: 'Installed the app',
  splash_skip: 'Skipped the splash',
  onboarding_start: 'Started the tour',
  onboarding_step: 'Tour step',
  onboarding_complete: 'Finished the tour',
  onboarding_skip: 'Skipped the tour',
  exception: 'Error',
  user_engagement: 'Stayed on a page',
  scroll: 'Scrolled a page',
}

const FLAGS = {
  India: '🇮🇳', 'United Arab Emirates': '🇦🇪', 'Saudi Arabia': '🇸🇦', 'United Kingdom': '🇬🇧',
  'United States': '🇺🇸', Pakistan: '🇵🇰', Qatar: '🇶🇦', Kuwait: '🇰🇼', Oman: '🇴🇲',
  Bahrain: '🇧🇭', Canada: '🇨🇦', Australia: '🇦🇺', Germany: '🇩🇪', France: '🇫🇷',
  Netherlands: '🇳🇱', Singapore: '🇸🇬', Malaysia: '🇲🇾', 'South Africa': '🇿🇦', Kenya: '🇰🇪',
}

const num = (n) => new Intl.NumberFormat('en-IN').format(Math.round(Number(n) || 0))
const dur = (s) => { const v = Math.round(Number(s) || 0); return `${Math.floor(v / 60)}m ${v % 60}s` }
const pct = (n) => `${Math.round((Number(n) || 0) * 100)}%`
const deviceIcon = (name) => name === 'mobile' ? '📱' : name === 'desktop' ? '🖥' : '📟'
const fmtDate = (d) => (d && d.length === 8 ? `${d.slice(6, 8)}/${d.slice(4, 6)}` : d || '')
const pageLabel = (p) => {
  if (!p) return 'Home'
  const clean = p.replace(/^\/kqcmm-web(?=\/|$)/, '') || '/'
  return clean === '/' ? 'Home' : clean.replace(/^\//, '')
}

function BarList({ rows, valueKey = 'users', label }) {
  const max = Math.max(1, ...rows.map(r => r[valueKey]))
  if (!rows.length) return <p className="ga4-mini-sub">No data yet.</p>
  return rows.map(r => (
    <div className="ga4-bar-row" key={r.name}>
      <div className="ga4-bar-name" title={r.name}>{label ? label(r.name) : (r.name || '(not set)')}</div>
      <div className="ga4-bar-track"><div className="ga4-bar-fill" style={{ width: `${Math.max(2, (r[valueKey] / max) * 100)}%` }} /></div>
      <div className="ga4-bar-value">{num(r[valueKey])}</div>
    </div>
  ))
}

function Stat({ label, value, sub }) {
  return (
    <div className="ga4-stat">
      <div className="ga4-stat-label">{label}</div>
      <div className="ga4-stat-value">{value}</div>
      {sub && <div className="ga4-stat-sub">{sub}</div>}
    </div>
  )
}

function LineChart({ rows }) {
  if (!rows.length) return <p className="ga4-mini-sub">No data yet.</p>
  const w = 900, h = 140
  const max = Math.max(1, ...rows.map(r => r.users))
  const step = rows.length > 1 ? w / (rows.length - 1) : w
  const pts = rows.map((r, i) => `${Math.round(i * step)},${Math.round(h - 6 - (r.users / max) * (h - 16))}`)
  const line = pts.join(' ')
  const area = `0,${h} ${line} ${w},${h}`
  return (
    <>
      <svg className="ga4-chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Daily visitors">
        <defs>
          <linearGradient id="ga4fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c5cfc" stopOpacity=".28" />
            <stop offset="100%" stopColor="#7c5cfc" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#ga4fill)" />
        <polyline points={line} fill="none" stroke="#7c5cfc" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <div className="ga4-axis"><span>{fmtDate(rows[0]?.date)}</span><span>{fmtDate(rows[rows.length - 1]?.date)}</span></div>
    </>
  )
}

function MinuteChart({ rows }) {
  const data = [...rows].reverse() // oldest → newest
  const w = 900, h = 56
  const max = Math.max(1, ...data.map(r => r.users))
  const bw = data.length ? w / data.length : w
  return (
    <svg className="ga4-chart" style={{ height: 56 }} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Active users per minute, last 30 minutes">
      {data.map((r, i) => {
        const bh = Math.max(2, (r.users / max) * (h - 4))
        return <rect key={r.min} x={i * bw + 1} y={h - bh} width={Math.max(1, bw - 2)} height={bh} rx="1.5" fill="#7c5cfc" opacity=".6" />
      })}
    </svg>
  )
}

export default function GA4Editor({ api, show }) {
  const [status, setStatus] = useState(null)
  const [report, setReport] = useState(null)
  const [realtime, setRealtime] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reportError, setReportError] = useState('')
  const [propertyId, setPropertyId] = useState('')
  const [properties, setProperties] = useState([])
  const [propError, setPropError] = useState('')
  const [form, setForm] = useState({ measurementId: '', anonymizeIp: false, enabled: true })

  const loadStatus = useCallback(async () => {
    try {
      const s = await api.getGa4Status()
      setStatus(s)
      setPropertyId(s.propertyId || '')
      setForm({ measurementId: s.measurementId || '', anonymizeIp: s.anonymizeIp, enabled: s.enabled })
      return s
    } catch (e) {
      show('GA4 status: ' + e.message, 'error')
      return null
    }
  }, [api, show])

  const loadReports = useCallback(async () => {
    setReportError('')
    setBusy(true)
    try {
      const [r, rt] = await Promise.all([api.getGa4Report(), api.getGa4Realtime()])
      setReport(r)
      setRealtime(rt)
    } catch (e) {
      setReportError(e.message)
    } finally {
      setBusy(false)
    }
  }, [api])

  const loadProperties = useCallback(async () => {
    try {
      const res = await api.getGa4Properties()
      setProperties(res.properties || [])
      setPropError('')
    } catch (e) {
      setProperties([])
      setPropError(e.message)
    }
  }, [api])

  useEffect(() => {
    (async () => {
      const s = await loadStatus()
      if (s?.signedIn) {
        await loadProperties()
        if (s?.propertyId) await loadReports()
      }
      setLoading(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the realtime numbers fresh (1 request/min, only while visible).
  const ready = !!(status?.signedIn && status?.propertyId)
  useEffect(() => {
    if (!ready) return
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api.getGa4Realtime().then(setRealtime).catch(() => {})
      }
    }, 60_000)
    return () => clearInterval(id)
  }, [ready, api])

  const signIn = async () => {
    try {
      const { url } = await api.getGa4AuthUrl()
      window.location.href = url
    } catch (e) { show(e.message, 'error') }
  }

  const signOut = async () => {
    try {
      await api.disconnectGa4()
      setReport(null); setRealtime(null); setProperties([]); setPropError('')
      await loadStatus()
      show('Signed out of GA4')
    } catch (e) { show(e.message, 'error') }
  }

  const pickProperty = async (id) => {
    setPropertyId(id)
    if (!id) return
    try {
      await api.saveGa4Property(id)
      await loadStatus()
      await loadReports()
    } catch (e) { show(e.message, 'error') }
  }

  const saveProperty = async () => {
    try {
      await api.saveGa4Property(propertyId.trim())
      await loadStatus()
      if (propertyId.trim()) await loadReports()
      show('Property saved!')
    } catch (e) { show(e.message, 'error') }
  }

  const saveConfig = async () => {
    try {
      await api.saveGa4Config(form)
      await loadStatus()
      show('Tracking settings saved!')
    } catch (e) { show(e.message, 'error') }
  }

  if (loading) return <div className="section-card"><p style={{ color: 'var(--text-muted)' }}>Loading GA4…</p></div>
  if (!status) return <div className="section-card"><p style={{ color: 'var(--danger)' }}>Could not load GA4 status.</p></div>

  const signedIn = status.signedIn
  const summary = report?.summary || {}
  const current = properties.find(p => p.id === status.propertyId)

  return (
    <div style={{ maxWidth: 1000 }}>

      {/* Not signed in: hero */}
      {!signedIn && (
        <div className="section-card">
          <div className="ga4-hero">
            <div className="ga4-hero-icon">📈</div>
            <div className="ga4-hero-title">Connect your GA4 account</div>
            <div className="ga4-hero-sub">
              Use the same Google account you use for analytics.google.com. You may see an
              “unverified app” warning once — click <strong>Advanced → Go to KQCMM Admin → Continue</strong>.
            </div>
            <button className="btn btn-primary" onClick={signIn} disabled={!status.oauthConfigured}>Sign in with Google</button>
            {!status.oauthConfigured && (
              <div className="ga4-note">⚠️ OAuth client not found. Expected <code>scripts/admin/.ga4-oauth.json</code>.</div>
            )}
          </div>
        </div>
      )}

      {/* Signed in: property bar */}
      {signedIn && (
        <div className="section-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 0 3px #ecfdf5', flexShrink: 0 }} />
            {properties.length > 0 ? (
              <select
                className="field-select" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}
                value={properties.some(p => p.id === propertyId) ? propertyId : ''}
                onChange={e => pickProperty(e.target.value)}
                aria-label="GA4 property"
              >
                <option value="">Pick a property…</option>
                {properties.map(p => (
                  <option key={p.id} value={p.id}>{p.name} · {p.id}{p.account ? ` — ${p.account}` : ''}</option>
                ))}
              </select>
            ) : (
              <>
                <input
                  className="field-input" style={{ flex: 1, minWidth: 180, maxWidth: 260 }}
                  value={propertyId} onChange={e => setPropertyId(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Property ID (e.g. 548074736)" inputMode="numeric" aria-label="GA4 property ID"
                />
                <button className="btn btn-primary" onClick={saveProperty} disabled={!propertyId.trim()}>Save</button>
              </>
            )}
            {status.propertyId && <button className="btn btn-ghost" onClick={loadReports} disabled={busy}>{busy ? 'Loading…' : '↻ Refresh'}</button>}
            <span style={{ flex: 1 }} />
            <button className="btn btn-ghost" onClick={signOut}>Sign out</button>
          </div>
          {current && (
            <div className="ga4-mini-sub" style={{ marginTop: 6 }}>Connected to {current.name} ({current.id}){current.account ? ` · ${current.account}` : ''}</div>
          )}
          {propError && (
            <div className="ga4-note" style={{ flexWrap: 'wrap' }}>
              <span>⚠️ Couldn't list your properties automatically ({propError}). Type the ID manually.</span>
              <a className="ga4-link" style={{ marginTop: 8 }} href="https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com?project=kqcmm-analytics" target="_blank" rel="noreferrer">Enable Admin API ↗</a>
            </div>
          )}
        </div>
      )}

      {/* No property yet */}
      {signedIn && !status.propertyId && !propError && (
        <div className="section-card"><p className="ga4-mini-sub">Pick your property above to load the numbers.</p></div>
      )}

      {/* Report error */}
      {signedIn && status.propertyId && reportError && (
        <div className="section-card">
          <p style={{ color: 'var(--danger)', fontSize: 12 }}>Couldn't load reports: {reportError}</p>
          <button className="btn btn-ghost" onClick={loadReports} style={{ marginTop: 8 }}>Retry</button>
        </div>
      )}

      {/* Dashboard */}
      {signedIn && status.propertyId && (
        <>
          <div className="ga4-stat-grid" style={{ marginBottom: 12 }}>
            <Stat label="Today" value={num(report?.today?.users)} sub={`${num(report?.today?.views)} page opens`} />
            <Stat label="Last 7 days" value={num(report?.week?.users)} sub={`${num(report?.week?.views)} page opens`} />
            <Stat label="Last 28 days" value={num(summary.users)} sub={`${num(summary.views)} page opens`} />
            <Stat label="Active now" value={num(realtime?.activeUsers)} sub="last 30 min" />
          </div>

          <div className="section-card">
            <div className="section-header">
              <div className="section-title">Visitors · last 28 days</div>
              <span className="tag">auto-refreshes</span>
            </div>
            <LineChart rows={report?.daily || []} />
          </div>

          <div className="ga4-split" style={{ marginBottom: 12 }}>
            <div className="section-card" style={{ marginBottom: 0 }}>
              <div className="section-header">
                <div className="section-title">Most read pages</div>
                <span className="tag">opens</span>
              </div>
              {(report?.topPages || []).length ? (report?.topPages || []).map(p => (
                <div className="ga4-bar-row" key={p.path}>
                  <div className="ga4-bar-name" style={{ width: 130 }} title={p.path}>{pageLabel(p.path)}</div>
                  <div className="ga4-bar-track"><div className="ga4-bar-fill" style={{ width: `${Math.max(2, (p.views / Math.max(1, report.topPages[0].views)) * 100)}%` }} /></div>
                  <div className="ga4-bar-value">{num(p.views)}</div>
                </div>
              )) : <p className="ga4-mini-sub">No data yet.</p>}
            </div>
            <div className="section-card" style={{ marginBottom: 0 }}>
              <div className="section-header">
                <div className="section-title">What people do</div>
                <span className="tag">event count</span>
              </div>
              {(report?.topEvents || []).length ? (report?.topEvents || []).map(e => (
                <div className="ga4-bar-row" key={e.name}>
                  <div className="ga4-bar-name" style={{ width: 130 }} title={e.name}>{EVENT_LABELS[e.name] || e.name}</div>
                  <div className="ga4-bar-track"><div className="ga4-bar-fill" style={{ width: `${Math.max(2, (e.count / Math.max(1, report.topEvents[0].count)) * 100)}%` }} /></div>
                  <div className="ga4-bar-value">{num(e.count)}</div>
                </div>
              )) : <p className="ga4-mini-sub">No data yet.</p>}
            </div>
          </div>

          <div className="section-card">
            <div className="section-header">
              <div className="section-title">Where people come from</div>
              <span className="tag">last 28 days</span>
            </div>
            <div className="ga4-split">
              <div>
                <div className="section-group">Countries</div>
                <BarList rows={report?.countries || []} label={n => `${FLAGS[n] || '🌍'} ${n}`} />
              </div>
              <div>
                <div className="section-group">Cities</div>
                <BarList rows={report?.cities || []} />
              </div>
            </div>
            <small className="field-help" style={{ marginTop: 10 }}>
              GA4 only shows totals by place (from IP address) — never individual visitors.
            </small>
          </div>

          <div className="section-card">
            <div className="section-header">
              <div className="section-title">Their devices</div>
              <span className="tag">last 28 days</span>
            </div>
            <div className="ga4-split-3">
              <div><div className="section-group">Device</div><BarList rows={report?.devices || []} label={n => `${deviceIcon(n)} ${n}`} /></div>
              <div><div className="section-group">Operating system</div><BarList rows={report?.os || []} /></div>
              <div><div className="section-group">Browser</div><BarList rows={report?.browsers || []} /></div>
            </div>
            <div className="ga4-divider" />
            <div className="ga4-split-3">
              <div><div className="section-group">Phone model</div><BarList rows={report?.deviceModels || []} /></div>
              <div><div className="section-group">Screen</div><BarList rows={report?.screens || []} /></div>
              <div><div className="section-group">Language</div><BarList rows={report?.languages || []} /></div>
            </div>
          </div>

          <div className="section-card">
            <div className="section-header">
              <div className="section-title">Reading habits</div>
              <span className="tag">last 28 days</span>
            </div>
            <div className="ga4-mini-stats">
              {(report?.newVsReturning || []).map(n => (
                <div key={n.name}>
                  <div className="ga4-mini-label">{n.name === 'new' ? 'New people' : n.name === 'returning' ? 'Returning' : (n.name || 'Unknown')}</div>
                  <div className="ga4-mini-value">{num(n.users)}</div>
                </div>
              ))}
              <div><div className="ga4-mini-label">Sessions</div><div className="ga4-mini-value">{num(summary.sessions)}</div></div>
              <div><div className="ga4-mini-label">Engaged sessions</div><div className="ga4-mini-value">{num(summary.engagedSessions)}</div></div>
              <div><div className="ga4-mini-label">Avg. time</div><div className="ga4-mini-value">{dur(summary.avgSession)}</div></div>
              <div><div className="ga4-mini-label">Left quickly</div><div className="ga4-mini-value">{pct(summary.bounceRate)}</div></div>
            </div>
          </div>

          <div className="section-card">
            <div className="section-header">
              <div className="section-title">Right now</div>
              <span className="ga4-realtime"><span className="ga4-pulse" />{num(realtime?.activeUsers)} active · last 30 min</span>
            </div>
            <MinuteChart rows={realtime?.minutes || []} />
            <div className="ga4-chips">
              {(realtime?.countries || []).map(c => (
                <span className="ga4-chip" key={'c' + c.name}>{FLAGS[c.name] || '🌍'} {c.name} <strong>{num(c.users)}</strong></span>
              ))}
              {(realtime?.devices || []).map(d => (
                <span className="ga4-chip" key={'d' + d.name}>{deviceIcon(d.name)} {d.name} <strong>{num(d.users)}</strong></span>
              ))}
              {(realtime?.pages || []).slice(0, 3).map(p => (
                <span className="ga4-chip" key={'p' + p.name}>📄 {p.name} <strong>{num(p.users)}</strong></span>
              ))}
            </div>
            <div className="ga4-note ga4-info">ℹ️ GA4's realtime data covers the last 30 minutes (a GA4 limit, not the panel's).</div>
          </div>
        </>
      )}

      {/* Advanced: technical settings, hidden by default */}
      <details className="section-card" open={false}>
        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>⚙️ Advanced (tracking code, events, shortcuts)</summary>

        <div className="section-header" style={{ marginTop: 16 }}>
          <div className="section-title">Tracking settings</div>
          <span className={'tag ' + (status.enabled ? 'success' : 'warning')}>{status.enabled ? 'gtag active' : 'tracking off'}</span>
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="ga4-mid">Measurement ID</label>
          <input
            id="ga4-mid" className="field-input" value={form.measurementId}
            onChange={e => setForm({ ...form, measurementId: e.target.value })}
            placeholder="G-XXXXXXXXXX"
          />
          <small className="field-help">GA4 → Admin → Data streams → your web stream. Saved into index.html.</small>
        </div>
        <div className="ga4-toggle-row">
          <div className="ga4-toggle-text">
            <div className="ga4-toggle-title">Analytics enabled</div>
            <div className="ga4-toggle-sub">Master switch. Off removes the gtag script from the site.</div>
          </div>
          <label className="ga4-switch"><input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} /><span className="ga4-switch-track" /></label>
        </div>
        <div className="ga4-toggle-row">
          <div className="ga4-toggle-text">
            <div className="ga4-toggle-title">Anonymize IP</div>
            <div className="ga4-toggle-sub">Currently {status.anonymizeIp ? 'on' : 'off'} in the built site. Turn on for stricter privacy.</div>
          </div>
          <label className="ga4-switch"><input type="checkbox" checked={form.anonymizeIp} onChange={e => setForm({ ...form, anonymizeIp: e.target.checked })} /><span className="ga4-switch-track" /></label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <button className="btn btn-primary" onClick={saveConfig}>💾 Save tracking settings</button>
        </div>

        <div className="ga4-divider" />

        <div className="section-header">
          <div className="section-title">What the app sends</div>
          <span className="tag">read-only</span>
        </div>
        {EVENT_CATALOG.map(ev => (
          <div className="ga4-event-row" key={ev.name}>
            <div className="ga4-event-name">{ev.name}</div>
            <div className="ga4-event-desc">{ev.desc}</div>
            <div className="ga4-event-params">{ev.params}</div>
          </div>
        ))}

        <div className="ga4-divider" />

        <div className="ga4-links">
          <a className="ga4-link" href="https://analytics.google.com/" target="_blank" rel="noreferrer">📊 GA4 Reports</a>
          <a className="ga4-link" href="https://analytics.google.com/analytics/web/#/realtime/overview" target="_blank" rel="noreferrer">⚡ Realtime</a>
          <a className="ga4-link" href="https://analytics.google.com/analytics/web/#/admin/events" target="_blank" rel="noreferrer">🎯 Events</a>
          <a className="ga4-link" href="https://analytics.google.com/analytics/web/#/admin" target="_blank" rel="noreferrer">🔧 Admin settings</a>
        </div>
        <div className="ga4-note">
          ⚠️ Marking conversions, registering custom dimensions and enhanced measurement can only be done in the GA4 console.
        </div>
      </details>

    </div>
  )
}
