#!/usr/bin/env node

/**
 * KQCMM Content Editor + Admin Panel Server
 * ============================================
 * node scripts/content-editor.mjs  →  http://localhost:3030
 *
 * Serves:
 *  - The original single-page HTML editor at /
 *  - The new React admin panel at /admin/
 *  - REST API at /api/*
 */

import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { validateCalendarConfig } from '../src/utils/hijriCalendar.js'
import {
  buildRename,
  applyRename,
  buildCreateCustom,
  applyCreateCustom,
  buildDuplicateCustom,
  applyDuplicateCustom,
  buildDeleteCustom,
  applyDeleteCustom,
  loadRoutes,
  listPageFiles,
  isExistingPageName,
} from './page-rename.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CONTENT_DIR = path.resolve(ROOT, 'src/config/content')
const STRINGS_DIR = path.resolve(ROOT, 'src/config/strings')
const NAV_FILE = path.resolve(ROOT, 'src/config/navigation.json')
const HOME_FILE = path.resolve(ROOT, 'src/config/home.json')
const ROUTES_FILE = path.resolve(ROOT, 'src/config/pageRoutes.json')
const VIEW_FILE = path.resolve(ROOT, 'src/config/view.json')
const LANG_CTX_FILE = path.resolve(ROOT, 'src/context/LanguageContext.jsx')
const ADMIN_DIST = path.resolve(__dirname, 'admin/dist')
const PORT = Number(process.env.PORT) || 3030
const INDEX_HTML = path.resolve(ROOT, 'index.html')
const GA4_SETTINGS_FILE = path.resolve(__dirname, 'admin/.ga4-settings.json')
const GA4_OAUTH_FILE = path.resolve(__dirname, 'admin/.ga4-oauth.json')
const GA4_TOKEN_FILE = path.resolve(__dirname, 'admin/.ga4-token.json')
const GA4_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'
const GA4_REDIRECT = `http://localhost:${PORT}/api/analytics/oauth/callback`
const GA4_PLACEHOLDER_ID = 'G-XXXXXXX'

/* ── helpers ── */
const readJSON = (fp) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return null } }
const writeJSON = (fp, data) => fs.writeFileSync(fp, JSON.stringify(data, null, 2) + '\n')
const listPages = () => {
  const enDir = path.join(CONTENT_DIR, 'en')
  if (!fs.existsSync(enDir)) return []
  return fs.readdirSync(enDir).filter(f => f.endsWith('.json')).map(f => f.replace('.json', '')).sort()
}

/* ── GA4 analytics helpers ── */
const readBody = (req) => new Promise((resolve, reject) => {
  let body = ''
  req.on('data', c => body += c)
  req.on('end', () => resolve(body))
  req.on('error', reject)
})

function readGa4OAuth() {
  const raw = readJSON(GA4_OAUTH_FILE)
  if (!raw) return null
  const c = raw.web || raw.installed || raw
  if (!c.client_id || !c.client_secret) return null
  return { clientId: c.client_id, clientSecret: c.client_secret }
}

function readGa4Settings() {
  return readJSON(GA4_SETTINGS_FILE) || {}
}

function readGtagSnippet() {
  let raw = ''
  try { raw = fs.readFileSync(INDEX_HTML, 'utf8') } catch { /* no index.html */ }
  const srcMatch = raw.match(/googletagmanager\.com\/gtag\/js\?id=([A-Z0-9-]+)/)
  const configMatch = raw.match(/gtag\('config',\s*'([^']+)'(?:\s*,\s*\{([^}]*)\})?\)/)
  const id = configMatch?.[1] || srcMatch?.[1] || ''
  const real = id && id !== GA4_PLACEHOLDER_ID ? id : ''
  return {
    measurementId: real,
    anonymizeIp: /anonymize_ip\s*:\s*true/.test(configMatch?.[2] || ''),
    enabled: !!real && !!configMatch,
  }
}

function writeGtagSnippet({ measurementId, anonymizeIp, enabled }) {
  const raw = fs.readFileSync(INDEX_HTML, 'utf8')
  // Blocks written by this function carry BEGIN/END sentinels. The fallback
  // matches the legacy hand-written snippet (comment + external + inline script).
  const sentinelRe = /<!--\s*GA4:BEGIN[\s\S]*?<!--\s*GA4:END\s*-->/
  const legacyRe = /<!--\s*Google Analytics 4[\s\S]*?gtag\('config'[^)]*\)[\s\S]*?<\/script>/
  const re = sentinelRe.test(raw) ? sentinelRe : legacyRe
  if (!re.test(raw)) throw new Error('Could not find the GA4 snippet in index.html')
  const settings = readGa4Settings()
  const realId = measurementId || settings.measurementId || readGtagSnippet().measurementId || GA4_PLACEHOLDER_ID
  const id = enabled ? realId : GA4_PLACEHOLDER_ID
  const block = `<!-- GA4:BEGIN (managed from the admin panel) -->
    <!--
      Google Analytics 4 (gtag.js)
      ============================
      Managed from the admin panel (GA4 tab).
      Measurement ID: ${realId} (${enabled ? 'enabled' : 'disabled'})
    -->
    ${enabled ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){ dataLayer.push(arguments); }
      gtag('js', new Date());
      gtag('config', '${id}', { anonymize_ip: ${anonymizeIp ? 'true' : 'false'} });
    </script>` : `<script>
      /* Tracking is disabled from the admin panel (GA4 tab). */
    </script>`}
    <!-- GA4:END -->`
  fs.writeFileSync(INDEX_HTML, raw.replace(re, block))
  return { measurementId: realId, anonymizeIp: !!anonymizeIp, enabled: !!enabled }
}

async function ga4AccessToken() {
  const oauth = readGa4OAuth()
  if (!oauth) throw new Error('OAuth client not configured (scripts/admin/.ga4-oauth.json)')
  const token = readJSON(GA4_TOKEN_FILE)
  if (!token?.refresh_token) throw new Error('Not signed in to GA4')
  if (token.access_token && token.expiry && Date.now() < token.expiry - 60_000) return token.access_token
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      refresh_token: token.refresh_token,
      grant_type: 'refresh_token',
    }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error_description || j.error || 'GA4 token refresh failed')
  writeJSON(GA4_TOKEN_FILE, {
    ...token,
    access_token: j.access_token,
    expiry: Date.now() + (j.expires_in || 3600) * 1000,
  })
  return j.access_token
}

async function ga4Api(propertyId, methodName, payload) {
  const accessToken = await ga4AccessToken()
  const r = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:${methodName}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
  const j = await r.json()
  if (!r.ok) throw new Error(j.error?.message || `GA4 request failed (${r.status})`)
  return j
}

// GA4 caps a batch at 5 requests, so send them in chunks and flatten the reports.
async function ga4Batch(propertyId, methodName, requests) {
  const reports = []
  for (let i = 0; i < requests.length; i += 5) {
    const res = await ga4Api(propertyId, methodName, { requests: requests.slice(i, i + 5) })
    reports.push(...(res.reports || []))
  }
  return reports
}

const ga4Rows = (report) => (report?.rows || []).map(r => ({
  d: (r.dimensionValues || []).map(v => v.value),
  m: (r.metricValues || []).map(v => Number(v.value)),
}))

const GA4_RANGE = { startDate: '28daysAgo', endDate: 'today' }
const ga4Metric = (name) => ({ name })
const ga4Dim = (name) => ({ name })
const ga4Order = (name, kind = 'metric') => kind === 'metric'
  ? { metric: { metricName: name }, desc: true }
  : { dimension: { dimensionName: name } }

// Special Calendar merge/split helpers
function mergeCalendarData(activeLangs) {
  const enPath = path.join(CONTENT_DIR, 'en', 'calendar.json')
  if (!fs.existsSync(enPath)) return null
  const enCal = readJSON(enPath)
  if (!enCal) return null
  
  const merged = {
    schemaVersion: enCal.schemaVersion,
    monthStarts: enCal.monthStarts,
    monthNames: {},
    monthNamesShort: {},
    events: []
  }
  
  activeLangs.forEach(lang => {
    const lp = path.join(CONTENT_DIR, lang.code, 'calendar.json')
    if (fs.existsSync(lp)) {
      const lCal = readJSON(lp)
      if (lCal) {
        merged.monthNames[lang.code] = lCal.monthNames || []
        merged.monthNamesShort[lang.code] = lCal.monthNamesShort || []
        if (lCal[lang.code]) {
          merged[lang.code] = lCal[lang.code]
        }
      }
    }
  })
  
  const enEvents = enCal.events || []
  const otherLangs = activeLangs.filter(l => l.code !== 'en')
  
  const eventMap = new Map()
  enEvents.forEach(ev => {
    eventMap.set(ev.id, {
      ...ev,
      translations: {}
    })
  })
  
  otherLangs.forEach(lang => {
    const lp = path.join(CONTENT_DIR, lang.code, 'calendar.json')
    if (fs.existsSync(lp)) {
      const lCal = readJSON(lp)
      if (lCal && lCal.events) {
        lCal.events.forEach(ev => {
          const enEv = eventMap.get(ev.id)
          if (enEv) {
            enEv.translations[lang.code] = {
              label: ev.label,
              description: ev.description
            }
          }
        })
      }
    }
  })
  
  merged.events = Array.from(eventMap.values())
  return merged
}

function writeCalendarSplit(mergedData, activeLangs) {
  const enCal = {
    schemaVersion: mergedData.schemaVersion,
    monthStarts: mergedData.monthStarts,
    monthNames: mergedData.monthNames?.en || [],
    monthNamesShort: mergedData.monthNamesShort?.en || [],
    events: (mergedData.events || []).map(ev => {
      const copy = { ...ev }
      delete copy.translations
      return copy
    }),
    en: mergedData.en || { title: "Islamic Calendar" }
  }
  const enPath = path.join(CONTENT_DIR, 'en', 'calendar.json')
  const enDir = path.dirname(enPath)
  if (!fs.existsSync(enDir)) fs.mkdirSync(enDir, { recursive: true })
  writeJSON(enPath, enCal)
  
  const otherLangs = activeLangs.filter(l => l.code !== 'en')
  otherLangs.forEach(lang => {
    const lCal = {
      schemaVersion: mergedData.schemaVersion,
      monthStarts: mergedData.monthStarts,
      monthNames: mergedData.monthNames?.[lang.code] || [],
      monthNamesShort: mergedData.monthNamesShort?.[lang.code] || [],
      events: (mergedData.events || []).map(ev => {
        const trans = ev.translations?.[lang.code] || {}
        return {
          id: ev.id,
          rule: ev.rule,
          hijriMonth: ev.hijriMonth,
          hijriDays: ev.hijriDays,
          gregorianMonth: ev.gregorianMonth,
          label: trans.label || ev.label,
          description: trans.description || ev.description
        }
      }),
      [lang.code]: mergedData[lang.code] || { title: lang.code === 'hinglish' ? "Islami Calendar" : "Islamic Calendar" }
    }
    const lp = path.join(CONTENT_DIR, lang.code, 'calendar.json')
    const dir = path.dirname(lp)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    writeJSON(lp, lCal)
  })
}

function readPageMerged(name) {
  const activeLangs = activeLanguages()
  
  if (name === 'calendar') {
    return mergeCalendarData(activeLangs)
  }
  
  const enPath = path.join(CONTENT_DIR, 'en', name + '.json')
  if (!fs.existsSync(enPath)) return null
  const enData = readJSON(enPath)
  if (!enData) return null
  
  const merged = {}
  if (enData.quickJump) merged.quickJump = enData.quickJump
  if (enData.schemaVersion) merged.schemaVersion = enData.schemaVersion
  
  activeLangs.forEach(lang => {
    const lp = path.join(CONTENT_DIR, lang.code, name + '.json')
    if (fs.existsSync(lp)) {
      const lData = readJSON(lp)
      if (lData && lData[lang.code]) {
        merged[lang.code] = lData[lang.code]
      }
    }
  })
  
  return merged
}

function writePageSplit(name, mergedData) {
  const activeLangs = activeLanguages()
  
  if (name === 'calendar') {
    return writeCalendarSplit(mergedData, activeLangs)
  }
  
  activeLangs.forEach(lang => {
    const split = {}
    if (mergedData.quickJump) split.quickJump = mergedData.quickJump
    if (mergedData.schemaVersion) split.schemaVersion = mergedData.schemaVersion
    
    if (mergedData[lang.code]) {
      split[lang.code] = mergedData[lang.code]
    } else {
      split[lang.code] = { title: name, sections: [] }
    }
    
    const lp = path.join(CONTENT_DIR, lang.code, name + '.json')
    const dir = path.dirname(lp)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    writeJSON(lp, split)
  })
}

function readBookMerged(slug) {
  const activeLangs = activeLanguages()
  const enPath = path.join(CONTENT_DIR, 'en', 'books', slug + '.json')
  if (!fs.existsSync(enPath)) return null
  const enData = readJSON(enPath)
  if (!enData) return null

  const merged = {}
  if (enData.en) {
    merged.en = enData.en
  } else {
    merged.en = enData
  }

  activeLangs.forEach(lang => {
    if (lang.code === 'en') return
    const lp = path.join(CONTENT_DIR, lang.code, 'books', slug + '.json')
    if (fs.existsSync(lp)) {
      const lData = readJSON(lp)
      if (lData) {
        if (lData[lang.code]) {
          merged[lang.code] = lData[lang.code]
        } else {
          merged[lang.code] = lData
        }
      }
    }
    // Dynamically ensure every active language has an entry so language tabs render in the editor
    if (!merged[lang.code]) {
      merged[lang.code] = {
        title: '',
        author: merged.en?.author || 'Hajee Mahboob Kassim',
        description: '',
        cover: merged.en?.cover || '#4a6cf7',
        chapters: (merged.en?.chapters || []).map(ch => ({
          heading: '',
          paragraphs: (ch.paragraphs || []).map(() => '')
        }))
      }
    }
  })

  return merged
}

function writeBookSplit(slug, mergedData) {
  const activeLangs = activeLanguages()
  activeLangs.forEach(lang => {
    const lp = path.join(CONTENT_DIR, lang.code, 'books', slug + '.json')
    const dir = path.dirname(lp)

    const langContent = mergedData[lang.code]
    if (lang.code === 'en') {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      writeJSON(lp, { en: langContent || {} })
      return
    }

    // For non-English languages:
    // Only write a physical file if there is actual non-empty content
    const hasContent = langContent && (
      (langContent.title && langContent.title.trim() !== '') ||
      (Array.isArray(langContent.chapters) && langContent.chapters.some(ch =>
        (ch.heading && ch.heading.trim() !== '') ||
        (Array.isArray(ch.paragraphs) && ch.paragraphs.some(p => p && p.trim() !== ''))
      ))
    )

    if (hasContent) {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      writeJSON(lp, { [lang.code]: langContent })
    } else if (fs.existsSync(lp)) {
      try { fs.unlinkSync(lp) } catch {}
    }
  })
}

// Active languages come from LanguageContext.jsx (single source of truth).
// Returns [{ code, label, dir }] so callers can build future-proof, label-aware
// content without hardcoding language codes.
const activeLanguages = () => {
  try {
    const raw = fs.readFileSync(LANG_CTX_FILE, 'utf8')
    const m = raw.match(/const languages = \[([\s\S]*?)\]/)
    if (!m) return [{ code: 'en', label: 'English', dir: 'ltr' }, { code: 'hinglish', label: 'Hinglish', dir: 'ltr' }]
    const langs = [...m[1].matchAll(/\{ code:\s*'(\w+)',\s*label:\s*'([^']+)',\s*dir:\s*'(\w+)'\s*\}/g)]
      .map(x => ({ code: x[1], label: x[2], dir: x[3] }))
    return langs.length ? langs : [{ code: 'en', label: 'English', dir: 'ltr' }]
  } catch { return [{ code: 'en', label: 'English', dir: 'ltr' }] }
}

// Two distinct page-name validators:
//
// 1. safePageName — strict lowercase-kebab slug for NEW names (create, rename,
//    duplicate). New pages must be lowercase to form clean public routes.
// 2. isExistingPageName (shared from page-rename.mjs) — path-safe for EXISTING
//    files. Existing content files may be camelCase (e.g. fatehaKhwani.json,
//    salimPappa.json), so this allows letters/digits/hyphens while still
//    blocking path traversal. Used for read/edit/delete/info of existing pages.
const safePageName = (name) => {
  if (typeof name !== 'string' || !name) return false
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)
}
const safeExistingPageName = isExistingPageName
const safePagePath = (name) => {
  const fp = path.join(CONTENT_DIR, name + '.json')
  // Defense in depth against directory traversal even though both validators
  // already reject separators: the resolved path must stay inside CONTENT_DIR.
  if (!fp.startsWith(CONTENT_DIR + path.sep)) return null
  return fp
}
const contentType = (ext) => ({
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}[ext] || 'application/octet-stream')

/* ── TEMPLATES for new pages ──
   Generates content for the currently active languages only (from
   LanguageContext.jsx). Data-driven and future-proof: no hardcoded language
   codes or label maps — a new language added to LanguageContext.jsx
   automatically gets a locale in every new/duplicated page. */
function generateTemplate(template, name) {
  const title = name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ')
  const langs = activeLanguages()
  // Disambiguated title per language, derived from the language label so a new
  // language needs no code-specific branch.
  const langTitle = (lang) => `${title} (${lang.label})`

  const buildLocale = (lang) => {
    if (template === 'dua') {
      return { title: langTitle(lang), duas: [{ heading: '1st DUA', text: 'Dua text...' }] }
    }
    if (template === 'fateha') {
      return { title: langTitle(lang), sections: [{ title: 'Opening', text: 'Bismillah...\n|||\nSurah...::...\n|||\nDarood...::...' }] }
    }
    return { title: langTitle(lang), sections: [{ title: 'Section 1', text: 'Content here...' }] }
  }

  const out = {}
  langs.forEach(lang => { out[lang.code] = buildLocale(lang) })
  if (template === 'dua' || template === 'fateha') out.quickJump = [0]
  return out
}

/* ── STRINGS fallback for new lang ── */
function generateStrings(lang) {
  return {
    appName: 'KQCMM',
    tagline: 'Khanqahe Qadriyah Chishtiya Musharrafiya Mahboobiya',
    nav: { home: 'Home', khatmEKhwajagan: 'Khatm-e-Khwajagan', sijrah: 'Sijrah Nama', roshni: 'Roshni', duas: 'Duas' },
    drawer: { home: 'Home', duas: 'Duas', hmk: 'Hmk', sijrahNama: 'Sijrah Nama', fatehaKhwani: 'Fateha Khwani', khatm: 'Khatm', salimPappa: 'Salim Pappa', about: 'About', calendar: 'Calendar', roshni: 'Roshni', abbajaan: 'Abbajaan', changelog: 'Changelog' },
    home: { welcome: 'Welcome to KQCMM' },
    settings: { title: 'Settings', language: 'Language', theme: 'Theme', font: 'Font', fontSize: 'Font Size', fontFamily: 'Font Family' },
    notFound: { title: '404', msg: 'Page not found', goHome: '← Go Home' },
  }
}

/* ── SEARCH ── */
function searchContent(query) {
  const q = query.toLowerCase()
  const results = []
  listPages().forEach(name => {
    const d = readJSON(path.join(CONTENT_DIR, name + '.json'))
    if (!d) return
    const hits = []
    Object.entries(d).forEach(([lang, data]) => {
      const str = JSON.stringify(data).toLowerCase()
      if (str.includes(q)) {
        // count occurrences
        let count = 0, idx = 0
        while ((idx = str.indexOf(q, idx)) !== -1) { count++; idx += q.length }
        hits.push({ lang, count })
      }
    })
    if (hits.length) results.push({ name, hits: hits.sort((a, b) => b.count - a.count) })
  })
  return results.sort((a, b) => b.hits.reduce((s, h) => s + h.count, 0) - a.hits.reduce((s, h) => s + h.count, 0))
}

/* ── MIME TYPES for admin static files ── */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

/* ── SERVER ── */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost:' + PORT)
  const method = req.method
  const sendJSON = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  const sendError = (msg, status = 400) => sendJSON({ error: msg }, status)

  // ── API ROUTES ──
  if (u.pathname === '/api/pages' && method === 'GET') {
    // `calendar` is managed by the dedicated Calendar editor (schema-validated),
    // so it is hidden from the generic Pages list to avoid bypassing validation.
    const routes = loadRoutes()
    return sendJSON(listPageFiles()
      .filter(n => n !== 'calendar')
      .map(n => {
        const page = routes.find(p => p.contentFile === n)
        return {
          name: n,
          title: n,
          pageId: page ? page.id : null,
          route: page ? page.route : null,
          renderer: page ? page.renderer || 'generic' : null,
          custom: !!(page && page.custom),
          canRename: !!page && page.renamable === true,
          aliases: page ? (page.aliases || []) : [],
        }
      }))
  }

  // Search
  if (u.pathname === '/api/search' && method === 'GET') {
    const q = u.searchParams.get('q')
    if (!q) return sendJSON([])
    return sendJSON(searchContent(q))
  }

  // Get page info
  const pageInfoMatch = u.pathname.match(/^\/api\/page\/(.+)\.json\/info$/)
  if (pageInfoMatch && method === 'GET') {
    const name = pageInfoMatch[1]
    if (!safeExistingPageName(name)) return sendError('Invalid page name')
    const d = readPageMerged(name)
    if (!d) return sendError('Not found', 404)
    const langs = Object.keys(d).filter(k => typeof d[k] === 'object' && d[k] !== null && !Array.isArray(d[k]))
    return sendJSON({ name, langs, fields: Object.keys(d[langs[0]] || {}) })
  }

  // Get / save page
  const pageMatch = u.pathname.match(/^\/api\/page\/(.+)\.json$/)
  if (pageMatch && method === 'GET') {
    const name = pageMatch[1]
    if (!safeExistingPageName(name)) return sendError('Invalid page name')
    const d = readPageMerged(name)
    if (!d) return sendError('Not found', 404)
    return sendJSON(d)
  }
  if (pageMatch && method === 'POST') {
    const name = pageMatch[1]
    if (!safeExistingPageName(name)) return sendError('Invalid page name')
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        writePageSplit(name, JSON.parse(body))
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }
  if (pageMatch && method === 'DELETE') {
    const name = pageMatch[1]
    if (!safeExistingPageName(name)) return sendError('Invalid page name')
    const plan = buildDeleteCustom(name)
    if (!plan.ok) return sendError(plan.error)
    const result = applyDeleteCustom(plan)
    return sendJSON({ ok: true, removedNav: result.removedNav })
  }

  // Create page (custom generic page: content file + registry entry)
  if (u.pathname === '/api/page' && method === 'PUT') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const { name, template } = JSON.parse(body)
        if (!name) return sendError('Name required')
        if (!safePageName(name)) return sendError('Invalid page name')
        const content = generateTemplate(template || '', name)
        const plan = buildCreateCustom(name, content)
        if (!plan.ok) return sendError(plan.error)
        const result = applyCreateCustom(plan)
        sendJSON({
          ok: true,
          pageId: result.entry.id,
          name: result.contentFile,
          route: result.entry.route,
          renderer: result.entry.renderer,
          custom: true,
          canRename: true,
        })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // Duplicate page
  if (u.pathname === '/api/page/duplicate' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const { from, to } = JSON.parse(body)
        if (!from || !to) return sendError('from and to required')
        if (!safePageName(from) || !safePageName(to)) return sendError('Invalid page name')
        const plan = buildDuplicateCustom(from, to)
        if (!plan.ok) return sendError(plan.error)
        const result = applyDuplicateCustom(plan)
        sendJSON({
          ok: true,
          pageId: result.entry.id,
          name: result.contentFile,
          route: result.entry.route,
          renderer: result.entry.renderer,
          custom: true,
          canRename: true,
        })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // Rename a fixed page (slug + registry + navigation, transactional)
  if (u.pathname === '/api/page/rename' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const { pageId, newSlug } = JSON.parse(body)
        if (!pageId || !newSlug) return sendError('pageId and newSlug required')
        const plan = buildRename(pageId, newSlug)
        if (!plan.ok) return sendError(plan.error)
        const result = applyRename(plan)
        sendJSON({
          ok: true,
          pageId: result.pageId,
          oldFile: result.oldFile,
          newFile: result.newFile,
          oldRoute: result.oldRoute,
          newRoute: result.newRoute,
          alias: result.alias,
        })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // List templates
  if (u.pathname === '/api/templates' && method === 'GET') {
    return sendJSON([
      { id: '', name: 'Plain sections' },
      { id: 'dua', name: 'Duas layout (heading + text)' },
      { id: 'fateha', name: 'Fateha layout (master-child cards)' },
    ])
  }

  // ── CALENDAR ROUTES (dedicated editor, schema-validated) ──
  if (u.pathname === '/api/calendar' && method === 'GET') {
    const activeLangs = activeLanguages()
    const d = mergeCalendarData(activeLangs)
    if (!d) return sendError('Calendar not found', 404)
    return sendJSON(d)
  }
  if (u.pathname === '/api/calendar' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const d = JSON.parse(body)
        const v = validateCalendarConfig(d)
        if (!v.ok) return sendError('Invalid calendar data: ' + v.errors.join('; '))
        const activeLangs = activeLanguages()
        writeCalendarSplit(d, activeLangs)
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── BOOKS ROUTES ──
  // Books live in src/config/content/{lang}/books/. The en/ folder is the
  // editable source of truth. Hinglish has NO per-book files — the loader
  // falls back to en/ for a missing file. Empty {} shells are never written
  // (Vite dedupes identical empty JSON into a shared chunk that breaks the
  // glob loader's JSON import contract).
  const BOOKS_EN_DIR = path.join(CONTENT_DIR, 'en', 'books')

  // List all books (registry) — en index is source of truth.
  if (u.pathname === '/api/books' && method === 'GET') {
    const idx = readJSON(path.join(BOOKS_EN_DIR, '_index.json')) || { books: [] }
    return sendJSON(idx)
  }
  // GET one book's content: /api/books/:slug
  const booksMatch = u.pathname.match(/^\/api\/books\/([\w-]+)$/)
  if (booksMatch && method === 'GET') {
    const slug = booksMatch[1]
    const d = readBookMerged(slug)
    if (!d) return sendError('Book not found', 404)
    return sendJSON(d)
  }
  // POST save one book: /api/books/:slug
  if (booksMatch && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const slug = booksMatch[1]
        const mergedData = JSON.parse(body)
        if (!mergedData || typeof mergedData !== 'object') return sendError('Invalid book data')

        // Save book content split by language folders
        writeBookSplit(slug, mergedData)

        // Refresh the registry chapterCount (using en as source of truth for chapters count)
        const enData = mergedData.en || Object.values(mergedData)[0]
        const chapterCount = enData && Array.isArray(enData.chapters) ? enData.chapters.length : 0

        const idx = readJSON(path.join(BOOKS_EN_DIR, '_index.json')) || { books: [] }
        const entry = (idx.books || []).find(b => b.slug === slug)
        if (entry) {
          entry.chapterCount = chapterCount
          writeJSON(path.join(BOOKS_EN_DIR, '_index.json'), idx)
        }
        sendJSON({ ok: true, chapterCount })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── NAV ROUTES ──
  if (u.pathname === '/api/nav' && method === 'GET') {
    const d = readJSON(NAV_FILE) || { bottomNav: [], sideDrawer: [] }
    return sendJSON(d)
  }
  if (u.pathname === '/api/nav' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        writeJSON(NAV_FILE, JSON.parse(body))
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── ROUTE REGISTRY ──
  if (u.pathname === '/api/routes' && method === 'GET') {
    return sendJSON(readJSON(ROUTES_FILE) || [])
  }

  // ── HOME ROUTES ──
  if (u.pathname === '/api/home' && method === 'GET') {
    const d = readJSON(HOME_FILE) || { tiles: [] }
    return sendJSON(d)
  }
  if (u.pathname === '/api/home' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        writeJSON(HOME_FILE, JSON.parse(body))
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── STRINGS ROUTES ──
  // List lang codes
  if (u.pathname === '/api/strings' && method === 'GET') {
    const files = fs.readdirSync(STRINGS_DIR).filter(f => f.endsWith('.json'))
    return sendJSON(files.map(f => f.replace('.json', '')))
  }
  const stringsMatch = u.pathname.match(/^\/api\/strings\/(\w+)$/)
  if (stringsMatch && method === 'GET') {
    const d = readJSON(path.join(STRINGS_DIR, stringsMatch[1] + '.json'))
    if (!d) return sendError('Not found', 404)
    return sendJSON(d)
  }
  if (stringsMatch && method === 'PUT') {
    // Create new strings file
    const lang = stringsMatch[1]
    const fp = path.join(STRINGS_DIR, lang + '.json')
    if (fs.existsSync(fp)) return sendError('Already exists')
    writeJSON(fp, generateStrings(lang))
    // Update strings/index.js
    updateStringsIndex()
    return sendJSON({ ok: true })
  }
  if (stringsMatch && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        writeJSON(path.join(STRINGS_DIR, stringsMatch[1] + '.json'), JSON.parse(body))
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }
  if (stringsMatch && method === 'DELETE') {
    const fp = path.join(STRINGS_DIR, stringsMatch[1] + '.json')
    if (!fs.existsSync(fp)) return sendError('Not found', 404)
    fs.unlinkSync(fp)
    updateStringsIndex()
    return sendJSON({ ok: true })
  }

  // ── CONTENT LANGUAGE ROUTES ──
  // Add a lang to all content pages (clones from a source lang or creates empty)
  if (u.pathname === '/api/content-lang' && method === 'PUT') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const { lang, sourceLang } = JSON.parse(body)
        if (!lang) return sendError('Language code required')
        
        const langDir = path.join(CONTENT_DIR, lang)
        if (!fs.existsSync(langDir)) {
          fs.mkdirSync(langDir, { recursive: true })
        }
        
        let modified = 0
        listPages().forEach(name => {
          const srcL = sourceLang || 'en'
          const srcFp = path.join(CONTENT_DIR, srcL, name + '.json')
          const dstFp = path.join(CONTENT_DIR, lang, name + '.json')
          if (fs.existsSync(dstFp)) return // already exists
          
          const d = readJSON(srcFp)
          if (!d) return
          
          const newLangData = {}
          if (d.quickJump) newLangData.quickJump = d.quickJump
          if (d.schemaVersion) newLangData.schemaVersion = d.schemaVersion
          if (d.monthStarts) newLangData.monthStarts = d.monthStarts // for calendar
          
          if (name === 'calendar') {
            newLangData.monthNames = d.monthNames || []
            newLangData.monthNamesShort = d.monthNamesShort || []
            newLangData.events = (d.events || []).map(ev => ({
              id: ev.id,
              rule: ev.rule,
              hijriMonth: ev.hijriMonth,
              hijriDays: ev.hijriDays,
              gregorianMonth: ev.gregorianMonth,
              label: ev.label,
              description: ev.description
            }))
          } else {
            if (d[srcL]) {
              newLangData[lang] = JSON.parse(JSON.stringify(d[srcL]))
            } else {
              const firstKey = Object.keys(d).find(k => k !== 'quickJump' && typeof d[k] === 'object' && d[k] !== null)
              newLangData[lang] = firstKey ? JSON.parse(JSON.stringify(d[firstKey])) : { title: '', sections: [] }
            }
          }
          
          writeJSON(dstFp, newLangData)
          modified++
        })
        // Also create strings if not exists
        const stringsFp = path.join(STRINGS_DIR, lang + '.json')
        if (!fs.existsSync(stringsFp)) {
          writeJSON(stringsFp, generateStrings(lang))
          updateStringsIndex()
        }
        // Also add to LanguageContext.jsx
        addLangToContext(lang)
        sendJSON({ ok: true, modified })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // Remove a lang from all content pages
  if (u.pathname === '/api/content-lang' && method === 'DELETE') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const { lang } = JSON.parse(body)
        if (!lang) return sendError('Language code required')
        if (lang === 'en') return sendError('Cannot remove English')
        
        const langDir = path.join(CONTENT_DIR, lang)
        let modified = 0
        if (fs.existsSync(langDir)) {
          const files = fs.readdirSync(langDir)
          files.forEach(f => {
            fs.unlinkSync(path.join(langDir, f))
            modified++
          })
          fs.rmdirSync(langDir)
        }
        
        // Also remove strings
        const stringsFp = path.join(STRINGS_DIR, lang + '.json')
        if (fs.existsSync(stringsFp)) {
          fs.unlinkSync(stringsFp)
          updateStringsIndex()
        }
        // Also remove from LanguageContext.jsx
        removeLangFromContext(lang)
        sendJSON({ ok: true, modified })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── LANGUAGE CONFIG ──
  // Read the current language list from LanguageContext.jsx
  if (u.pathname === '/api/lang-config' && method === 'GET') {
    try {
      const raw = fs.readFileSync(LANG_CTX_FILE, 'utf8')
      const m = raw.match(/const languages = \[([\s\S]*?)\]/)
      if (!m) return sendJSON([])
      const langs = [...m[1].matchAll(/\{ code:\s*'(\w+)',\s*label:\s*'([^']+)',\s*dir:\s*'(\w+)'\s*\}/g)]
        .map(m => ({ code: m[1], label: m[2], dir: m[3] }))
      return sendJSON(langs)
    } catch (e) { return sendError(e.message) }
  }
  // Save updated language list to LanguageContext.jsx
  if (u.pathname === '/api/lang-config' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        const langs = JSON.parse(body)
        if (!Array.isArray(langs) || !langs.length) return sendError('Invalid language list')
        const entries = langs.map(l => `  { code: '${l.code}', label: '${l.label}', dir: '${l.dir}' }`)
        const raw = fs.readFileSync(LANG_CTX_FILE, 'utf8')
        const updated = raw.replace(/const languages = \[[\s\S]*?\]/, `const languages = [\n${entries.join(',\n')},\n]`)
        fs.writeFileSync(LANG_CTX_FILE, updated)
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── VIEW CONFIG ──
  if (u.pathname === '/api/view' && method === 'GET') {
    return sendJSON(readJSON(VIEW_FILE) || { defaultMode: 'list' })
  }
  if (u.pathname === '/api/view' && method === 'POST') {
    let body = ''
    req.on('data', c => body += c)
    req.on('end', () => {
      try {
        writeJSON(VIEW_FILE, JSON.parse(body))
        sendJSON({ ok: true })
      } catch (e) { sendError(e.message) }
    })
    return
  }

  // ── GA4 ANALYTICS ──
  if (u.pathname === '/api/analytics/status' && method === 'GET') {
    const oauth = readGa4OAuth()
    const token = readJSON(GA4_TOKEN_FILE)
    const settings = readGa4Settings()
    const gtag = readGtagSnippet()
    return sendJSON({
      oauthConfigured: !!oauth,
      signedIn: !!token?.refresh_token,
      propertyId: settings.propertyId || '',
      measurementId: settings.measurementId || gtag.measurementId,
      // While tracking is off the snippet has no config call, so fall back to
      // the last saved values instead of showing defaults.
      anonymizeIp: gtag.enabled ? gtag.anonymizeIp : !!settings.anonymizeIp,
      enabled: gtag.enabled,
    })
  }

  if (u.pathname === '/api/analytics/auth-url' && method === 'GET') {
    const oauth = readGa4OAuth()
    if (!oauth) return sendError('OAuth client not configured (scripts/admin/.ga4-oauth.json)', 400)
    const params = new URLSearchParams({
      client_id: oauth.clientId,
      redirect_uri: GA4_REDIRECT,
      response_type: 'code',
      scope: GA4_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
    })
    return sendJSON({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` })
  }

  // Google redirects the browser here after consent; exchange the code and
  // store the refresh token locally, then bounce back to the admin panel.
  if (u.pathname === '/api/analytics/oauth/callback' && method === 'GET') {
    const code = u.searchParams.get('code')
    if (!code) {
      res.writeHead(302, { Location: '/admin/?ga4=denied' })
      return res.end()
    }
    try {
      const oauth = readGa4OAuth()
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: oauth.clientId,
          client_secret: oauth.clientSecret,
          redirect_uri: GA4_REDIRECT,
          grant_type: 'authorization_code',
        }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error_description || j.error || 'Token exchange failed')
      writeJSON(GA4_TOKEN_FILE, {
        refresh_token: j.refresh_token,
        access_token: j.access_token,
        expiry: Date.now() + (j.expires_in || 3600) * 1000,
        scope: j.scope || '',
      })
      res.writeHead(302, { Location: '/admin/?ga4=connected' })
      return res.end()
    } catch (e) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(`<!doctype html><meta charset="utf-8"><title>GA4 sign-in failed</title><body style="font-family:system-ui;padding:40px;max-width:560px"><h2>GA4 sign-in failed</h2><p>${e.message}</p><p><a href="/admin/">← Back to admin panel</a></p></body>`)
    }
  }

  if (u.pathname === '/api/analytics/disconnect' && method === 'POST') {
    try { fs.unlinkSync(GA4_TOKEN_FILE) } catch { /* already gone */ }
    return sendJSON({ ok: true })
  }

  // List every GA4 property the signed-in account can see (Admin API),
  // so the property ID can be picked instead of typed.
  if (u.pathname === '/api/analytics/properties' && method === 'GET') {
    try {
      const accessToken = await ga4AccessToken()
      const r = await fetch('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200', {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error?.message || `Admin API failed (${r.status})`)
      const properties = []
      for (const acc of j.accountSummaries || []) {
        for (const p of acc.propertySummaries || []) {
          properties.push({
            id: (p.property || '').replace('properties/', ''),
            name: p.displayName || '(unnamed)',
            account: acc.displayName || '',
          })
        }
      }
      properties.sort((a, b) => a.name.localeCompare(b.name))
      return sendJSON({ properties })
    } catch (e) { return sendError(e.message, 502) }
  }

  // Save the gtag snippet settings (measurement ID / anonymize / enabled) into index.html.
  if (u.pathname === '/api/analytics/config' && method === 'POST') {
    try {
      const data = JSON.parse((await readBody(req)) || '{}')
      const saved = writeGtagSnippet({
        measurementId: data.measurementId,
        anonymizeIp: !!data.anonymizeIp,
        enabled: !!data.enabled,
      })
      writeJSON(GA4_SETTINGS_FILE, {
        ...readGa4Settings(),
        measurementId: saved.measurementId,
        anonymizeIp: saved.anonymizeIp,
        enabled: saved.enabled,
      })
      return sendJSON({ ok: true, ...saved })
    } catch (e) { return sendError(e.message) }
  }

  // Numeric GA4 property ID used for reports (kept out of the repo).
  if (u.pathname === '/api/analytics/settings' && method === 'POST') {
    try {
      const data = JSON.parse((await readBody(req)) || '{}')
      writeJSON(GA4_SETTINGS_FILE, {
        ...readGa4Settings(),
        propertyId: String(data.propertyId || '').trim(),
      })
      return sendJSON({ ok: true })
    } catch (e) { return sendError(e.message) }
  }

  if (u.pathname === '/api/analytics/report' && method === 'GET') {
    try {
      const { propertyId } = readGa4Settings()
      if (!propertyId) return sendError('Property ID not set', 400)
      const requests = [
        { metrics: ['activeUsers', 'screenPageViews', 'sessions', 'averageSessionDuration', 'bounceRate', 'engagedSessions'].map(ga4Metric) },
        { dateRanges: [{ startDate: 'today', endDate: 'today' }], metrics: [ga4Metric('activeUsers'), ga4Metric('screenPageViews')] },
        { dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }], metrics: [ga4Metric('activeUsers'), ga4Metric('screenPageViews')] },
        { dimensions: [ga4Dim('date')], metrics: [ga4Metric('activeUsers'), ga4Metric('screenPageViews')], orderBys: [ga4Order('date', 'dimension')] },
        { dimensions: [ga4Dim('pagePath')], metrics: [ga4Metric('screenPageViews')], orderBys: [ga4Order('screenPageViews')], limit: 8 },
        { dimensions: [ga4Dim('eventName')], metrics: [ga4Metric('eventCount')], orderBys: [ga4Order('eventCount')], limit: 10 },
        { dimensions: [ga4Dim('deviceCategory')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')] },
        { dimensions: [ga4Dim('operatingSystem')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
        { dimensions: [ga4Dim('browser')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
        { dimensions: [ga4Dim('country')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 8 },
        { dimensions: [ga4Dim('city')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 8 },
        { dimensions: [ga4Dim('newVsReturning')], metrics: [ga4Metric('activeUsers')] },
        { dimensions: [ga4Dim('mobileDeviceModel')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
        { dimensions: [ga4Dim('screenResolution')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
        { dimensions: [ga4Dim('language')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
      ].map(r => ({ dateRanges: [GA4_RANGE], ...r }))
      const reports = (await ga4Batch(propertyId, 'batchRunReports', requests)).map(ga4Rows)
      const summary = reports[0]?.[0]?.m || []
      return sendJSON({
        propertyId,
        summary: {
          users: summary[0] || 0, views: summary[1] || 0, sessions: summary[2] || 0,
          avgSession: summary[3] || 0, bounceRate: summary[4] || 0, engagedSessions: summary[5] || 0,
        },
        today: { users: reports[1]?.[0]?.m[0] || 0, views: reports[1]?.[0]?.m[1] || 0 },
        week: { users: reports[2]?.[0]?.m[0] || 0, views: reports[2]?.[0]?.m[1] || 0 },
        daily: (reports[3] || []).map(r => ({ date: r.d[0], users: r.m[0], views: r.m[1] })),
        topPages: (reports[4] || []).map(r => ({ path: r.d[0], views: r.m[0] })),
        topEvents: (reports[5] || []).map(r => ({ name: r.d[0], count: r.m[0] })),
        devices: (reports[6] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        os: (reports[7] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        browsers: (reports[8] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        countries: (reports[9] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        cities: (reports[10] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        newVsReturning: (reports[11] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        deviceModels: (reports[12] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        screens: (reports[13] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        languages: (reports[14] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
      })
    } catch (e) { return sendError(e.message, 502) }
  }

  if (u.pathname === '/api/analytics/realtime' && method === 'GET') {
    try {
      const { propertyId } = readGa4Settings()
      if (!propertyId) return sendError('Property ID not set', 400)
      // Realtime has no batch method, so run each request individually.
      const rtRequests = [
        { metrics: [ga4Metric('activeUsers')] },
        { dimensions: [ga4Dim('minutesAgo')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('minutesAgo', 'dimension')], limit: 60 },
        { dimensions: [ga4Dim('country')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
        { dimensions: [ga4Dim('deviceCategory')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')] },
        { dimensions: [ga4Dim('unifiedScreenName')], metrics: [ga4Metric('activeUsers')], orderBys: [ga4Order('activeUsers')], limit: 5 },
      ]
      const reports = []
      for (const request of rtRequests) {
        reports.push(ga4Rows(await ga4Api(propertyId, 'runRealtimeReport', request)))
      }
      return sendJSON({
        activeUsers: reports[0]?.[0]?.m[0] || 0,
        minutes: (reports[1] || []).map(r => ({ min: Number(r.d[0]), users: r.m[0] })).sort((a, b) => b.min - a.min),
        countries: (reports[2] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        devices: (reports[3] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
        pages: (reports[4] || []).map(r => ({ name: r.d[0], users: r.m[0] })),
      })
    } catch (e) { return sendError(e.message, 502) }
  }

  // ── ADMIN SPA ──
  if (u.pathname.startsWith('/admin/') || u.pathname === '/admin') {
    // Strip /admin prefix
    let filePath = u.pathname === '/admin' || u.pathname === '/admin/'
      ? '/index.html'
      : u.pathname.replace(/^\/admin/, '')
    const fullPath = path.join(ADMIN_DIST, filePath)
    // SPA fallback — serve index.html for any unknown path under /admin
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      const fallback = path.join(ADMIN_DIST, 'index.html')
      if (fs.existsSync(fallback)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        return res.end(fs.readFileSync(fallback))
      }
    }
    if (fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory()) {
      const ext = path.extname(fullPath).toLowerCase()
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
      return res.end(fs.readFileSync(fullPath))
    }
    res.writeHead(404)
    return res.end('Not found')
  }

  // ── ORIGINAL EDITOR (legacy) ──
  if (u.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(legacyHTML)
    return
  }

  res.writeHead(404)
  res.end('Not found')
})

function addLangToContext(code) {
  if (!fs.existsSync(LANG_CTX_FILE)) return
  let raw = fs.readFileSync(LANG_CTX_FILE, 'utf8')
  if (raw.includes(`code: '${code}'`)) return
  const langMatch = raw.match(/const languages = \[([\s\S]*?)\]/)
  if (!langMatch) return
  const existing = langMatch[1].trim()
  const lines = existing.split('\n').map(l => l.trim()).filter(Boolean)
  const cleaned = lines.map(l => l.replace(/,\s*$/, ''))
  const newEntry = `  { code: '${code}', label: '${code}', dir: 'ltr' },`
  const formatted = [...cleaned.map(l => `  ${l},`), newEntry]
  const updated = `const languages = [\n${formatted.join('\n')}\n]`
  raw = raw.replace(/const languages = \[[\s\S]*?\]/, updated)
  fs.writeFileSync(LANG_CTX_FILE, raw)
}

function removeLangFromContext(code) {
  if (!fs.existsSync(LANG_CTX_FILE)) return
  let raw = fs.readFileSync(LANG_CTX_FILE, 'utf8')
  const langMatch = raw.match(/const languages = \[([\s\S]*?)\]/)
  if (!langMatch) return
  const entries = langMatch[1].trim()
  const lines = entries.split('\n').map(l => l.trim()).filter(Boolean)
  const kept = lines.filter(l => !l.includes(`code: '${code}'`))
  if (kept.length === lines.length) return
  // Strip trailing commas from each line and rebuild with proper indentation + commas
  const cleaned = kept.map(l => l.replace(/,\s*$/, ''))
  const formatted = cleaned.map(l => `  ${l},`)
  const updated = `const languages = [\n${formatted.join('\n')}\n]`
  raw = raw.replace(/const languages = \[[\s\S]*?\]/, updated)
  fs.writeFileSync(LANG_CTX_FILE, raw)
}

function updateStringsIndex() {
  const files = fs.readdirSync(STRINGS_DIR).filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''))
  const imports = files.map(f => `import ${f} from './${f}.json'`).join('\n')
  const map = files.map(f => `  ${f},`).join('\n')
  const content = `${imports}\n\nconst all = {\n${map}}\nconst cache = {}\n\nexport function loadStrings(lang) {\n  if (cache[lang]) return Promise.resolve(cache[lang])\n  const data = all[lang] || all.en\n  cache[lang] = data\n  return Promise.resolve(data)\n}\n\nexport function getCachedStrings(lang) {\n  return cache[lang] || all[lang] || all.en\n}\n`
  fs.writeFileSync(path.join(STRINGS_DIR, 'index.js'), content)
}

/* ── LEGACY HTML (the original single-page editor) ── */
const legacyHTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>KQCMM Editor</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,system-ui,sans-serif;background:#f5f5f5;color:#333;height:100vh;overflow:hidden}
#app{display:flex;height:100vh}
.sidebar{width:200px;background:#fff;border-right:1px solid #e0e0e0;overflow-y:auto;flex-shrink:0}
.sidebar h2{padding:14px 16px;font-size:14px;color:#7c5cfc;border-bottom:1px solid #eee}
.pl{display:block;padding:9px 16px;color:#555;font-size:13px;cursor:pointer;border:none;background:none;width:100%;text-align:left;border-left:2px solid transparent}
.pl:hover{background:#f0f0f8}
.pl.a{color:#7c5cfc;background:rgba(124,92,252,.07);border-left-color:#7c5cfc;font-weight:600}
.main{flex:1;display:flex;flex-direction:column;overflow:hidden}
.tb{display:flex;align-items:center;gap:10px;padding:10px 16px;background:#fff;border-bottom:1px solid #e0e0e0;flex-shrink:0;flex-wrap:wrap}
.tb .t{font-weight:600;font-size:15px;color:#222;flex:1}
.lt{display:flex;gap:3px}
.ll{padding:3px 10px;border-radius:5px;font-size:12px;cursor:pointer;border:1px solid #e0e0e0;background:transparent;color:#888}
.ll.a{background:#7c5cfc;color:#fff;border-color:#7c5cfc}
button{font-family:inherit}
.bn{padding:5px 14px;border-radius:5px;border:none;cursor:pointer;font-size:13px;font-weight:600}
.bp{background:#7c5cfc;color:#fff}
.bp:hover{background:#6a4de6}
.ed{flex:1;overflow-y:auto;padding:16px;background:#fafafa}
.fg{margin-bottom:12px}
.fl{font-size:10px;color:#888;margin-bottom:3px;text-transform:uppercase;letter-spacing:.4px;font-weight:600}
.ta{width:100%;padding:8px 10px;border-radius:5px;border:1px solid #ddd;background:#fff;color:#333;font-size:14px;font-family:inherit;min-height:80px;resize:vertical;line-height:1.5}
.ta:focus{outline:none;border-color:#7c5cfc;box-shadow:0 0 0 2px rgba(124,92,252,.12)}
.tc{min-height:36px}
.ai{background:#fff;border-radius:8px;padding:10px;margin-bottom:10px;border:1px solid #e8e8e8}
.ah{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.an{font-size:10px;color:#999;font-weight:600}
.dx{background:none;border:none;color:#e74c3c;cursor:pointer;font-size:15px;padding:0 4px;border-radius:3px}
.dx:hover{background:#fef0ef}
.ad{padding:5px 10px;border-radius:5px;border:1px dashed #ccc;background:transparent;color:#7c5cfc;cursor:pointer;font-size:12px;width:100%;margin-bottom:10px}
.ad:hover{border-color:#7c5cfc;background:rgba(124,92,252,.04)}
.sb{padding:5px 16px;background:#fff;border-top:1px solid #e0e0e0;font-size:11px;color:#999;flex-shrink:0}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:8px 20px;border-radius:6px;font-size:13px;z-index:100;display:none;box-shadow:0 3px 10px rgba(0,0,0,.12)}
.toast.s{display:block;background:#2ecc71;color:#fff}
@media(max-width:700px){.sidebar{width:150px}}hint{display:block;padding:8px 16px;font-size:11px;color:#999;border-bottom:1px solid #eee}
hint a{color:#7c5cfc;text-decoration:none;font-weight:600}
</style></head><body>
<div id="app"><div class="sidebar" id="side"></div><div class="main">
<div class="tb"><span class="t" id="pt">Select a page</span><div class="lt" id="lt"></div><button class="bn bp" id="sv">Save</button></div>
<div class="ed" id="ed"></div><div class="sb" id="sb">Ready</div></div></div>
<div class="toast" id="toast"></div>
<hint>✨ New <a href="/admin/">Admin Panel</a> available — richer editor, preview, nav &amp; strings management</hint>
<script>
let P=null, L=null, D={}
async function load(){
  const side=document.getElementById('side')
  side.innerHTML='<h2>Content</h2>'
  try {
    const r=await fetch('/api/pages'), pages=await r.json()
    if(!pages.length){side.innerHTML+='<p style="padding:16px;color:#999;font-size:13px">No files</p>';return}
    pages.forEach(p=>{
      const b=document.createElement('button')
      b.className='pl', b.textContent=p.title, b.onclick=()=>openPage(p.name)
      side.appendChild(b)
    })
    document.getElementById('sb').textContent='Select a page'
  } catch(e){side.innerHTML+='<p style="padding:16px;color:red;font-size:13px">'+e.message+'</p>'}
}
async function openPage(name){
  P=name, D=await (await fetch('/api/page/'+name+'.json')).json(), L=Object.keys(D)[0]
  renderLangs(), render(), document.getElementById('pt').textContent=name
  document.querySelectorAll('.pl').forEach(e=>e.classList.remove('a'))
  document.querySelectorAll('.pl').forEach(e=>{if(e.textContent===name)e.classList.add('a')})
  status('Editing: '+name)
}
function renderLangs(){
  const c=document.getElementById('lt')
  c.innerHTML=Object.keys(D).map(l=>'<button class="ll'+(l===L?' a':'')+'" data-l="'+l+'">'+l+'</button>').join('')
}
document.getElementById('lt').onclick=e=>{
  if(e.target.dataset.l){L=e.target.dataset.l; document.querySelectorAll('.ll').forEach(b=>b.classList.toggle('a',b.dataset.l===L)); render()}
}
function render(){
  const c=document.getElementById('ed')
  if(!L||!D[L]){c.innerHTML='<p style="color:#999;padding:20px">No content</p>';return}
  c.innerHTML=build(D[L],'')
}
function build(o,p){
  if(typeof o==='string'){
    const d=o.replace(/\\\\\\\\n/g,'\\\\n').replace(/\\\\n/g,'\\\\n'), isL=o.length>50||o.indexOf('\\\\n')>-1
    return '<div class="fg"><div class="fl">'+esc(p)+'</div><textarea class="ta'+(isL?'':' tc')+'" data-p="'+esc(p)+'">'+esc(d)+'</textarea></div>'
  }
  if(Array.isArray(o)){
    let h=''
    o.forEach((_,i)=>{
      const cp=p?p+'.'+i:''+i
      h+='<div class="ai"><div class="ah"><span class="an">#'+(i+1)+'</span><div><button class="dx" data-u="'+esc(p)+'" data-ui="'+i+'">↑</button><button class="dx" data-dn="'+esc(p)+'" data-dni="'+i+'">↓</button><button class="dx" style="color:#e74c3c" data-r="'+esc(p)+'" data-ri="'+i+'">✕</button></div></div>'+build(o[i],cp)+'</div>'
    })
    h+='<button class="ad" data-a="'+esc(p)+'">+ Add item</button>'
    return h
  }
  if(typeof o==='object'&&o!==null){return Object.entries(o).map(([k,v])=>build(v,p?p+'.'+k:k)).join('')}
  return ''
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function gvp(path){
  const keys=String(path).split('.'); let v=D[L]
  for(const k of keys){if(v==null)return''; if(typeof v==='object'&&k in v)v=v[k]; else if(Array.isArray(v)&&/^\\\\d+$/.test(k))v=v[parseInt(k)]; else return''}
  return typeof v==='string'?String(v):''
}
function svp(path,val){
  const keys=String(path).split('.'); let v=D[L]
  for(let i=0;i<keys.length-1;i++){const k=keys[i]; if(/^\\\\d+$/.test(k))v=v[parseInt(k)]; else v=v[k]}
  const last=keys[keys.length-1]
  if(/^\\\\d+$/.test(last))v[parseInt(last)]=val; else v[last]=val
}
function autoGrow(ta){ta.style.height='auto'; ta.style.height=ta.scrollHeight+'px'}
document.getElementById('ed').onchange=e=>{
  if(e.target.tagName==='TEXTAREA'&&e.target.dataset.p){svp(e.target.dataset.p,e.target.value); status('Unsaved','#e67e22')}
}
document.getElementById('ed').oninput=e=>{
  if(e.target.tagName==='TEXTAREA')autoGrow(e.target)
}
document.getElementById('ed').onclick=e=>{
  if(e.target.dataset.r!==undefined){
    if(!confirm('Delete item '+(parseInt(e.target.dataset.ri)+1)+'?'))return
    const keys=String(e.target.dataset.r).split('.'); let v=D[L]
    for(const k of keys){if(/^\\\\d+$/.test(k))v=v[parseInt(k)]; else v=v[k]}
    v.splice(parseInt(e.target.dataset.ri),1); render(); status('Deleted, unsaved','#e67e22')
  }
  if(e.target.dataset.u!==undefined){
    const i=parseInt(e.target.dataset.ui); if(i===0)return
    const keys=String(e.target.dataset.u).split('.'); let v=D[L]
    for(const k of keys){if(/^\\\\d+$/.test(k))v=v[parseInt(k)]; else v=v[k]}
    const t=v.splice(i,1)[0]; v.splice(i-1,0,t); render(); status('Moved up, unsaved','#e67e22')
  }
  if(e.target.dataset.dn!==undefined){
    const keys=String(e.target.dataset.dn).split('.'); let v=D[L]
    for(const k of keys){if(/^\\\\d+$/.test(k))v=v[parseInt(k)]; else v=v[k]}
    const i=parseInt(e.target.dataset.dni); if(i>=v.length-1)return
    const t=v.splice(i,1)[0]; v.splice(i+1,0,t); render(); status('Moved down, unsaved','#e67e22')
  }
  if(e.target.dataset.a!==undefined){
    const keys=e.target.dataset.a?String(e.target.dataset.a).split('.'):[]; let v=D[L]
    for(const k of keys){if(/^\\\\d+$/.test(k))v=v[parseInt(k)]; else v=v[k]}
    if(v.length>0&&typeof v[0]==='object'){const t={};for(const k of Object.keys(v[0]))t[k]='';v.push(t)}
    else v.push('')
    render(); status('Added, unsaved','#e67e22')
  }
}
const origRender=render; render=function(){origRender();document.querySelectorAll('.ta').forEach(autoGrow)}
document.getElementById('sv').onclick=async()=>{
  if(!P||!D)return
  document.getElementById('sv').textContent='Saving...'
  try{
    const r=await fetch('/api/page/'+P+'.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(D)})
    if((await r.json()).ok){showToast('Saved!'); status('Saved '+new Date().toLocaleTimeString())}
  }catch(e){showToast('Error: '+e.message)}
  document.getElementById('sv').textContent='Save'
}
function showToast(m){const t=document.getElementById('toast'); t.textContent=m; t.className='toast s'; setTimeout(()=>t.classList.remove('s'),2500)}
function status(m,c){const e=document.getElementById('sb'); e.textContent=m; e.style.color=c||'#999'}
load()
</script></body></html>`

server.listen(PORT, () => {
  console.log('\n  KQCMM Editor → http://localhost:' + PORT)
  console.log('  Admin Panel    → http://localhost:' + PORT + '/admin/')
  console.log()
})
