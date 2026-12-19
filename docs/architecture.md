# KQCMM Web App — Full Documentation

## Khanqahe Qadriyah Chishtiya Musharrafiya Mahboobiya

A spiritual web platform serving followers of the Chishti Sufi order. Displays devotional content — duas, khatm, fateha, kalam, sijrah nama, calendar events, and more — in **English** and **Hinglish** (Urdu is planned — see [Languages](#languages)).

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                          BROWSER (SPA)                               │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                      SPLASH SCREEN                            │   │
│  │              (3s countdown / tap to skip / fade out)          │   │
│  └──────────────────────────┬───────────────────────────────────┘   │
│                             ▼                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                     APP SHELL (Layout.jsx)                     │   │
│  │                                                                │   │
│  │  ┌────────────────────────────────────────────────────────┐   │   │
│  │  │  HEADER                                                │   │   │
│  │  │  ┌──────────┐  ┌──────────────────┐  ┌────────────┐   │   │   │
│  │  │  │ ☰ Menu   │  │  Page Title      │  │ ⚙ Settings │   │   │   │
│  │  │  └──────────┘  └──────────────────┘  └────────────┘   │   │   │
│  │  └────────────────────────────────────────────────────────┘   │   │
│  │                                                                │   │
│  │  ┌────────────────────────────────────────────────────────┐   │   │
│  │  │  MAIN CONTENT (overflow-y: auto, flex: 1)              │   │   │
│  │  │                                                        │   │   │
│  │  │  ┌──────────────────────────────────────────────────┐  │   │   │
│  │  │  │  ContentView (manages list/slide mode + counter) │  │   │   │
│  │  │  │                                                    │  │   │   │
│  │  │  │  ┌────────────┐  ┌──────────────────────────┐    │  │   │   │
│  │  │  │  │ LIST MODE   │  │  SLIDE MODE              │    │  │   │   │
│  │  │  │  │ all cards   │  │  one card + nav + counter│    │  │   │   │
│  │  │  │  │ stacked     │  │  ⏮ ◀ 1/30 ▶ ⏭   - 0 + ↺ │    │  │   │   │
│  │  │  │  └────────────┘  └──────────────────────────┘    │  │   │   │
│  │  │  └──────────────────────────────────────────────────┘  │   │   │
│  │  └────────────────────────────────────────────────────────┘   │   │
│  │                                                                │   │
│  │  ┌────────────────────────────────────────────────────────┐   │   │
│  │  │  FIXED BARS (when content requires)                    │   │   │
│  │  │  ┌─────────────────────────────────────────────────┐   │   │   │
│  │  │  │  Counter bar:  −  0  +  ↺                       │   │   │   │
│  │  │  │  Slide nav:    ⏮ ◀ 3/30 ▶ ⏭                    │   │   │   │
│  │  │  │  (position: fixed, bottom: var(--bottom-nav-    │   │   │   │
│  │  │  │   height))                                      │   │   │   │
│  │  │  └─────────────────────────────────────────────────┘   │   │   │
│  │  └────────────────────────────────────────────────────────┘   │   │
│  │                                                                │   │
│  │  ┌────────────────────────────────────────────────────────┐   │   │
│  │  │  BOTTOM NAV (5 tabs, configurable order)               │   │   │
│  │  │  ┌─────┬─────┬─────┬─────┬─────┐                       │   │   │
│  │  │  │ 🏠  │ ✨  │ 📖  │ 💡  │ 🕌  │                       │   │   │
│  │  │  │Home │Khatm│Sijr.│Rosh.│ Dua │                       │   │   │
│  │  │  └─────┴─────┴─────┴─────┴─────┘                       │   │   │
│  │  └────────────────────────────────────────────────────────┘   │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │  SIDE DRAWER (slide-in overlay)                              │   │
│  │  ┌────────────────┐                                          │   │
│  │  │  KQCMM logo    │  ← drawer-bg.jpg with gradient           │   │
│  │  │  tagline       │                                          │   │
│  │  ├────────────────┤                                          │   │
│  │  │  🏠 Home       │                                          │   │
│  │  │  🕌 Duas       │                                          │   │
│  │  │  📜 Hmk        │                                          │   │
│  │  │  📖 Sijrah     │                                          │   │
│  │  │  🕌 Fateha     │                                          │   │
│  │  │  ✨ Khatm      │                                          │   │
│  │  │  ...           │                                          │   │
│  │  └────────────────┘                                          │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │  SETTINGS POPUP (modal, triggered by ⚙ gear icon)             │   │
│  │  ┌────────────────────┐                                       │   │
│  │  │  Settings     [✕]  │                                       │   │
│  │  ├────────────────────┤                                       │   │
│  │  │  🌐 Language      │                                       │   │
│  │  │  [English][Hinglish]  (Urdu: planned)                      │   │   │
│  │  │  🎨 Theme         │                                       │   │
│  │  │  ●●●●●●●●  (8 color swatches)                             │   │   │
│  │  │  🔤 Font          │                                       │   │
│  │  │  [System][Serif]...                                        │   │   │
│  │  │  📐 Font Size     │                                       │   │
│  │  │  [S][M][L][XL]    │                                       │   │
│  │  │  📖 View Mode     │                                       │   │
│  │  │  [List][Slide]    │                                       │   │
│  │  └────────────────────┘                                       │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                     CONTEXT PROVIDERS                         │   │
│  │                                                                │   │
│  │  ┌────────────┐ ┌──────────────┐ ┌──────────┐ ┌──────────┐  │   │
│  │  │  Theme     │ │  Language    │ │  Font    │ │  View    │  │   │
│  │  │  Provider  │ │  Provider    │ │  Provider│ │  Provider│  │   │
│  │  └────────────┘ └──────────────┘ └──────────┘ └──────────┘  │   │
│  │                                                                │   │
│  │  ┌──────────────────────────────────────────────────────┐    │   │
│  │  │  PwaSupport (toast notifications for offline/update)  │    │   │
│  │  └──────────────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Route Map

Routes are **registry-driven** from `src/config/pageRoutes.json` (canonical route,
stable `id`, content-file basename, localized `titleKey`, `renamable`, and legacy
`aliases`). `src/App.jsx` renders a component per registered page and adds a
`<Navigate>` redirect for each alias. Page components load content through the
dynamic `usePageContent(lang, file)` loader in `src/config/content/index.js`, so
renaming a page means editing the registry + moving the JSON file (in every language
folder) — no source import rewrites.

```
/               → Home page (logo, tagline, quick-link tiles from `src/config/home.json`)
/dua            → Duas / Supplications (7 duas in slide mode)
/hmk            → Hajee Mahboob Kassim biography
/sijrah-nama    → Sijrah Nama (verses, slide mode)
/fateha-khwani  → Fateha Khwani (32 sections, master-child cards)
/khatm          → Khatm-e-Khwajagan (32 steps, slide mode)
/salim-pappa    → Salim Pappa
/about          → About KQCMM (with version)
/calendar       → Islamic Calendar (Hijri date + mapped events, admin-maintained)
/roshni         → Roshni / Chirag Raushan
/abbajaan       → Abbajaan
/changelog      → Version history
/books          → Books library (cover-card grid)
/books/:slug    → Book reader (dynamic: resolves content from the URL slug)
/urdu-book      → Urdu Book (embedded Google Drive PDF preview)
```

The `/books/:slug` route is **dynamic** — `BookReader` reads the slug via
`useParams()` and loads `books/{slug}` content; prerender expands one static page
per live book slug from `en/books/_index.json`.

Renaming a registered page (admin Pages tab → ✏️ Rename, or
`node scripts/page-rename.mjs <pageId> <newSlug>`) moves the content file, updates
the registry route, and preserves the old route as a redirect alias so existing
links and bookmarks keep working.

**Custom pages** created/duplicated in the Admin Panel are registered as
`{ custom: true, renderer: 'generic' }` and rendered at `/slug` by
`GenericContentPage.jsx` (via `GenericContentRenderer.jsx`). They support the
common collection shapes and Fateha master-child blocks, render unknown fields
as safe plain text, and follow locale fallback (requested → en → first).
Custom pages are fully renameable; deleting one removes its registry entry and
navigation references. Admin CRUD edits source files + registry only — a
rebuild/deploy is required for the public bundle (Vite eager glob).

---

## Data Flow

```
                  ┌─────────────────────────────┐
                  │     src/config/strings/       │
                  │  en.json / hinglish.json      │
                  │  (urdu.json: planned)         │
                  │  (UI labels, navigation)      │
                  └──────────┬──────────────────┘  │
                             │ import
                             ▼
                  ┌─────────────────────────────┐
                  │     LanguageContext.jsx       │
                  │  loadStrings(lang) → strings  │
                  └──────────┬──────────────────┘  │
                             │ strings ready        ▼ OnboardingTour
                             │          ┌────────────────────────────┐
                             │          │  Layout mounts the first-run│
                             │          │  walkthrough after strings  │
                             │          │  load (auto-starts on '/';  │
                             │          │  Replay from Settings)      │
                             │          └────────────────────────────┘
                             │ props via Outlet
                             ▼
                  ┌─────────────────────────────┐
                  │     Page Component            │
                  │  (Dua.jsx, Khatm.jsx, ...)    │
                  │                               │
                  │  usePageContent(lang, file)   │
                  │  → async loads                 │
                  │  src/config/content/{lang}/   │
                  │    dua.json (en/ or hinglish/) │
                  │  data[lang] || data.en         │
                  └──────────┬──────────────────┘  │
                             │
                             ▼
                  ┌─────────────────────────────┐
                  │     ContentView.jsx           │
                  │  - List mode (stack cards)    │
                  │  - Slide mode (one + nav)     │
                  │  - Counter (+/-/↺)            │
                  └─────────────────────────────┘
```

---

## Technologies

| Technology | Version | Purpose |
|---|---|---|
| **React** | 18.x | UI framework |
| **React DOM** | 18.x | DOM rendering |
| **React Router** | 6.x | Client-side routing |
| **Vite** | 5.x | Build tool / dev server |
| **FontAwesome** | 7.x | Icons (solid only) |
| **react-helmet-async** | 3.x | Dynamic meta tags per page |
| **vite-plugin-pwa** | 1.x | Service worker + PWA manifest |
| **Puppeteer** | 25.x | Pre-rendering (build only) |
| **sharp** | 0.35.x | Image processing (icons) |
| **Google Fonts** | — | Web fonts (Noto Nastaliq Urdu, Noto Naskh Arabic, EB Garamond) |
| **Node.js** | ≥18 | Build / scripts |

No state management library — React Context is sufficient for this app's complexity.

### Google Fonts
The app loads 3 font families from Google Fonts in `index.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700&family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet" />
```

This ensures the Urdu script fonts (Nastaliq, Naskh — preloaded for the planned Urdu language) and the Garamond serif font are available even on devices that don't have them installed.


---

## Browser Support

Targets modern browsers (Chrome, Firefox, Safari, Edge — last 2 major versions).
PWA features require HTTPS (served by GitHub Pages).
