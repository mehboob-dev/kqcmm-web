# Component Reference

Detailed documentation for every React component in the application.

---

## Layout.jsx (App Shell)

The root layout component that wraps all pages.

### Responsibilities
- Renders the header with hamburger menu and settings gear
- Renders the main content area (React Router Outlet)
- Renders the bottom navigation bar
- Manages the side drawer (open/close state)
- Manages the settings popup (open/close state)
- Loads language strings on language change
- Scrolls to top on page navigation
- Applies font family and font size via inline styles
- Mounts the **OnboardingTour** walkthrough (see [OnboardingTour.jsx](#onboardingtourjsx-first-run-walkthrough)) after strings load; auto-starts only on `/`, and exposes a `Replay walkthrough` action through SettingsPopup (`onReplayTour` → bump `replayToken`)
- Auto-closes the side drawer / settings popup when a tour step moves off their controls (MutationObserver on `data-tour-step` on `<body>`)

### State
| Variable | Type | Purpose |
|---|---|---|
| `drawerOpen` | boolean | Controls side drawer visibility |
| `settingsOpen` | boolean | Controls settings modal visibility |
| `strings` | object/null | Loaded language strings |
| `replayToken` | number | Incremented each time the walkthrough is replayed, forcing a fresh OnboardingTour run |

### Page Title Lookup
Uses a `pageTitleMap` object to translate route paths to display titles from the current language's strings. Includes routes for all 12 pages plus settings.

### Effects
```jsx
// Load strings when language changes
useEffect(() => { loadStrings(lang).then(setStrings) }, [lang])

// Reset scroll position on page navigation
useEffect(() => { mainRef.current.scrollTop = 0 }, [location.pathname])
```

---

## ContentView.jsx (Content Display)

Handles rendering of content items in either **list** or **slide** mode.

### Props
| Prop | Type | Description |
|---|---|---|
| `items` | array | Array of content items to display |
| `renderItem` | `(item, index) => JSX` | Render function for each item |
| `mode` | 'list' \| 'slide' | Override view mode |
| `pageKey` | string | Key for view.json config lookup |
| `jumpTo` | number | Index to scroll/slide to (e.g. set by QuickJump selection or resume) |
| `onIndexChange` | `(idx) => void` | Called with the active item index — in slide mode the current slide; in list mode the section crossing the viewport band (IntersectionObserver, `rootMargin: '-40% 0px -55% 0px'` over `[data-section-index]`). Used for book reading-progress tracking |
| `showCounter` | bool (default `true`) | Show the +/−/↺ counter bar. Set `false` for content that isn't zikr-countable (e.g. books) |

### Slide Mode Navigation
```
⏮  ◀  3/30  ▶  ⏭
First | Prev | Position | Next | Last
```

### Counter (Global)
```
[−]  0  [+]  [↺]
   Decrease | Count | Increase | Reset
```

### Swipe Navigation (Slide Mode)
In slide mode, swipe left/right directly on the card area to go to the next/previous item.
- Threshold: 80px horizontal movement (requires a deliberate drag)
- Vertical scrolling is ignored — swipe only triggers when horizontal movement clearly exceeds vertical movement (ratio > 1.5×)
- `touchAction: pan-y` on the container lets the browser handle vertical scrolling natively
- Works alongside the ◀▶ button navigation
- Implemented via `onTouchStart` / `onTouchMove` / `onTouchEnd` handlers
- Accidental touches (taps, scrolls) do not trigger navigation

### Component Architecture
```jsx
<ContentView>
  ┌─────────────────────────────────────────┐
  │  {isSlide ?                           │
  │    <SlideContainer>                   │
  │      <ScrollableCard />               │  ← flex: 1
  │      <FixedBar>                       │  ← one fixed bottom bar:
  │        <SlideNav /><Counter />        │    slide nav left, counter right
  │      </FixedBar>                      │
  │    </SlideContainer>                  │
  │  :                                    │
  │    <ListContainer>                    │
  │      {items.map(renderItem)}          │  ← stacked cards
  │      <FixedBar><Counter /></FixedBar> │  ← fixed bottom (centered counter)
  │    </ListContainer>                   │
  │  }                                    │
  └─────────────────────────────────────────┘
</ContentView>
```

Slide mode renders a **single** fixed bar (slide nav on the left, counter on the
right), not two separate bars — see the combined bar in `ContentView.jsx`
(`/* One fixed bar: nav left, counter right */`).

---

## BottomNav.jsx

5-tab navigation bar at the bottom of the screen.

- Reads items from `src/config/navigation.json`
- Uses FontAwesome icons
- Highlights active tab with accent color + top indicator bar
- Reports its height to CSS var `--bottom-nav-height` for counter bar positioning

### Install App Button (6th slot)
When the browser fires `beforeinstallprompt`, a 6th tab with 📲 icon appears automatically.
- Uses native browser install prompt
- Tracks install state via `display-mode: standalone` media query
- Hidden once app is installed or if browser doesn't support it

### Note: Swipe Gesture Location
Swipe navigation in slide mode is handled entirely in `ContentView.jsx` via `onTouchStart`/`onTouchMove`/`onTouchEnd` on the slide container. BottomNav does not participate in gesture handling.

---

## SideDrawer.jsx

Slide-in navigation drawer with header image.

- Reads items from `src/config/navigation.json`
- Background image with gradient overlay in header
- Closes on route change
- Locks body scroll when open
- RTL support (slides from right — wired up for the planned Urdu/Arabic languages)

---

## SettingsPopup.jsx

Modal popup for user preferences.

### Controls
| Section | Options | Persistence |
|---|---|---|
| Replay walkthrough (top, when `onReplayTour` provided) | — | — |
| Language | English, Hinglish (Urdu: planned) | localStorage |
| Theme | Light, Dark, Sepia, Green, Rose, Indigo, Teal, Gold, Silver, Beige, Amber, OLED (shown as color swatches) | localStorage |
| Font Family | 17 options | localStorage |
| Font Size | X-Small → XX-Large (6 sizes, 12–24px) | localStorage |
| View Mode | List / Slide | localStorage |

The **Replay walkthrough** button sits at the **top** of the popup body, above the
Language section. It calls `onReplayTour` (rendered only when that prop is
provided, i.e. from Layout), which closes the popup and bumps Layout's
`replayToken` to start a fresh full tour run.

---

## SplashScreen.jsx

Full-screen splash with countdown and tap-to-skip.

- Duration: configured in `src/config/splash.json`
- Shows countdown (3...2...1...)
- Image fills screen with object-fit
- Tap anywhere to skip immediately
- Fade-out transition on completion
- Skips automatically on repeat visits (sessionStorage)

---

## PwaSupport.jsx

Manages offline/update notifications for the PWA experience.

**File:** `src/components/PwaSupport.jsx`

### Behaviour
| Toast | When | Description |
|---|---|---|
| ✅ App updated to latest version | SW auto-update triggers | Auto-dismiss after 500ms (brief green toast) |
| 📡 You're offline | Browser goes offline | Fixed red banner at top, hides on reconnect |

### Integration
`PwaSupport` is mounted **above** the splash gate in `App.jsx` — it renders from the
very first paint (so the service-worker registration / update check starts during
the splash, not only at home), but returns `null` while `ready` is false so its
toasts never cover the splash art.

```jsx
// In App.jsx — top level, outside the splash gate; toasts gated on `ready`
<>
  <PwaSupport ready={splashDone} />
  {!splashDone ? <SplashScreen ... /> : (
    <ThemeProvider>
      <LanguageProvider>
        <Routes>...</Routes>
      </LanguageProvider>
    </ThemeProvider>
  )}
</>
```

Props: `ready` (bool) — set to `splashDone`; while `false` the offline banner and
"updated" toast are hidden (registration still runs).

### How It Works
- Uses `useRegisterSW()` from `virtual:pwa-register/react` (vite-plugin-pwa's React integration) with `onNeedRefresh` calling `updateServiceWorker(true)` immediately
- Listens to `navigator.onLine` events for offline detection
- On update available, new SW activates and page reloads automatically
- Shows brief "✅ App updated" toast (500ms) after auto-update — no user interaction needed

---

## SeoHead.jsx

Sets per-page meta tags for SEO and social sharing.

**File:** `src/components/SeoHead.jsx`

### Props
| Prop | Type | Required | Example |
|---|---|---|---|
| `title` | string | Yes | `"Duas"` → renders `<title>KQCMM - Duas</title>` |
| `description` | string | Yes | `"Collection of sacred supplications..."` |
| `image` | string | No | Custom OG image URL |
| `path` | string | Yes | `"/dua"` → used for `og:url` |

### Tags Generated
```html
<title>KQCMM - {title}</title>
<meta name="description" content="..." />
<meta property="og:title" content="..." />
<meta property="og:description" content="..." />
<meta property="og:image" content="..." />
<meta property="og:url" content="https://mehboob-dev.github.io/kqcmm-web/{path}" />
<meta property="og:site_name" content="KQCMM" />
<meta name="twitter:card" content="summary_large_image" />
```

### Usage in Pages
```jsx
import SeoHead from '../components/SeoHead'

export default function Dua() {
  return (
    <>
      <SeoHead title="Duas" path="/dua" description="..." />
      <div className="content-page">...</div>
    </>
  )
}
```

Uses `react-helmet-async` to inject tags into `<head>`. During build, Puppeteer prerenders these as static HTML.

---

## FontAwesome.jsx

Centralized icon component.

```jsx
import Icon from './FontAwesome'
<Icon name="faHouse" className="nav-icon" />
```

### Adding a New Icon
1. Import it from `@fortawesome/free-solid-svg-icons`
2. Add it to `iconMap` object
3. Use it in navigation.json or anywhere with `name={iconName}`

---

## QuickJump.jsx

Floating-book FAB that opens a bottom-sheet list of jump targets for long content pages (Duas, Roshni, Fateha Khwani, Khatm).

**File:** `src/components/QuickJump.jsx`

### Props
| Prop | Type | Description |
|---|---|---|
| `indices` | array of number | **Shared, language-independent** list of selection indices (from the top-level `quickJump` in the page's content JSON) |
| `sourceItems` | array | The page's content array the indices point into (`sections`, `duas`, `items`, `verses`) |
| `labelKey` | string | Which field on each source item is the label — `"title"` for sections, `"heading"` for duas |
| `onJump` | `(idx) => void` | Called with the selected index; pages pass this to `ContentView`'s `jumpTo` |

### Language-Independent Labels
Labels are **not stored** in the content JSON. Each list entry is just a selection index; the label is derived at render time from the *active language's* source item, so each language automatically shows its own `title`/`heading`. Missing items fall back to `#N` (`#` + index + 1).

```jsx
<QuickJump
  indices={data.quickJump}                 // top-level, shared across languages
  sourceItems={content.sections}           // active language's sections
  labelKey="title"
  onJump={setJumpToIdx}
/>
```

### Layout
- FAB: fixed, bottom-right above the bottom nav (`--bottom-nav-height`), accent circle with a 📖 icon
- Backdrop: semi-transparent overlay, tap to close
- Bottom sheet: slides up (max 60vh, scrollable), sticky header with ✕ close, one button per jump target

---

## GenericContentPage.jsx + GenericContentRenderer.jsx (custom pages)

Custom pages created/duplicated in the Admin Panel have no dedicated React
component — they are rendered at their `/slug` route by the generic renderer.
`pageRoutes.json` marks them with `renderer: "generic"`, and `App.jsx` maps
those entries to `GenericContentPage` (never a dynamic import from user JSON).

**Files:**
- `src/pages/GenericContentPage.jsx` — route component: resolves the registry
  entry for the current path, loads the `contentFile` via `usePageContent(lang, file)`,
  picks the locale via `resolveLocale`, and renders `GenericContentRenderer`.
- `src/components/GenericContentRenderer.jsx` — renders the localized payload.
- `src/components/genericContent.js` — **pure, testable** helpers:
  `parseBlock`, `parseMasterChild`, `pickField`, `normalizeGenericContent`,
  `toPlainNodes`, `cardForItem`.

### Supported content shapes
The renderer recognizes, in priority order: `sections`, `duas`, `items`,
`verses`, `lineage`, `paragraphs` (see `COLLECTIONS` in `genericContent.js`).
- **Plain cards** — `title`/`heading`/`label` as the card title, `text`/`body`/
  `translation`/`arabic` as the body, newlines preserved (`white-space: pre-line`).
- **Master-child** — a `text` field containing `|||` splits into blocks; the first
  `::` in each block separates child title from child text (extra `::` preserved
  in the body). Master card is `.card`, children are `.card.card-accent`.
- **Quick Jump** — top-level `quickJump` indices are bounds-filtered against the
  primary collection and deduped; labels come from `title` (or `heading` for duas).

### Safety rules (important)
- **No `dangerouslySetInnerHTML`.** User-authored JSON is rendered as plain text.
  HTML-looking strings (`<script>…</script>`) stay visible as text, never markup.
- Unknown nested values render as safe text groups with bounded depth (`MAX_DEPTH 6`),
  item count (`MAX_ARRAY_ITEMS 200`), and string length (`MAX_STRING_LEN 20000`).
- Missing/empty content shows the standard "No content yet." state — never throws.

### Example custom page content
```json
{
  "quickJump": [0],
  "en":    { "title": "Retreat", "sections": [{ "title": "Day 1", "text": "…" }] },
  "hinglish": { "title": "Retreat", "sections": [{ "title": "Day 1", "text": "…" }] }
}
```

---

## Calendar.jsx

Hijri Islamic calendar page — a full navigable calendar, not a static list.

**File:** `src/pages/Calendar.jsx`

### Behaviour
- **Today hero card:** the serif Hijri day + month, a cream **Today** chip with the Hijri year, and the Gregorian date beneath them. A translucent moon panel on the right shows the moon-phase glyph for the Hijri day (`moonPhase`: lit fraction drawn as an SVG path, phase name from `calendar.moon*` strings) with the illuminated percentage (`calendar.illuminated`). The footer pairs today's event count in a pill (or, when nothing falls today, the next event's label with its "in N days" countdown, or the no-upcoming message) with a **share-as-image** button and a cream **View day** action that jumps the grid to today (or to the next occurrence's day) and selects it. Sharing redraws the card on a canvas (`src/utils/heroImage.js`, themed with the active accent), then uses the Web Share API with a square 1080×1080 PNG file where supported and downloads the image otherwise. `todayHijri` supplies the date; the countdown reuses `nextOccurrence`.
- **This-week strip:** seven Sunday-first pills under the hero; the today pill expands into a filled accent card (Today · weekday, a day/month badge, the large Hijri day + month and the event count or "in N days" countdown), while the other pills show the weekday initial, the Gregorian day number and the Hijri day. Everything always fits the width (no scrolling) and on very narrow screens (below 30em) the today card moves to its own row above the seven pills. Tapping a pill moves the grid to that day's month in the active view mode and selects the day (`jumpToDay`).
- **Month grid card:** a weekday-aligned grid of the current month drawn as a flat table (one continuous surface with hairline cell borders, no per-day raised cards) with event dots on event days and today's cell highlighted. Each cell shows the primary day number plus a mapped sub-date (Hijri day + Gregorian date in Hijri view; Gregorian day + short Hijri month/day in Gregorian view). The cell is a two-row grid (date lines, then a reserved dot row), so event dots can never overlap the text; on phones (below 30em) the secondary month is hidden and only one dot is shown so the cells stay legible at every font size. Event dots are capped at `GRID_MAX_DOTS = 3` per cell with a `+N` marker (busy days can hold ~27 events). Days with events are **interactive**: selecting one expands that day's events below the grid (with a close control); the selection is dropped when it leaves the visible grid. Every cell carries an `aria-label` with its full date (plus an event count when it has events), and the dot markers are `aria-hidden`. The grid is an **ARIA grid** (`role="grid"` labelled with the month, real week `role="row"` elements, `role="gridcell"` days) with a **roving tabindex**: Arrow keys move by day/week, Home/End jump to the first/last day, Enter/Space toggles an event day, and today is `aria-current="date"`. Month changes are announced through an `sr-only` `aria-live` region.
- **Loading & errors:** initial load renders a shimmering skeleton card (nav, toggle, 35 cells) with the loading text as a screen-reader status; a failed load renders an alert with a **Try again** button backed by `usePageContent`'s `retry`. Both the skeleton shimmer and the grid fade-in respect `prefers-reduced-motion`.
- **Deep links:** the selected day is mirrored into `?date=YYYY-MM-DD` (`useSearchParams`, replace mode) and restored on load, opening the containing month in the active view; Share sends that URL.
- **View toggle:** switch between **Hijri** and **Gregorian** month views. The choice is persisted to `localStorage['kqcmm_calendar_view']` (guarded against blocked storage). Both buttons expose `aria-pressed`.
- **Month navigation:** prev/next arrows plus a **month/year picker** (tap the month header) with its own year stepper. In Hijri mode the range is bounded to the configured min/max months (out-of-range months/years disabled); Gregorian mode is unbounded. **Horizontal swipe** on the day grid also moves between months on touch devices (40px threshold, must be mostly horizontal). Buttons are disabled at the limits. A "Today" button returns to the current month. Opening the page (or switching modes) lands on the nearest configured month to today.
- **Search:** a search box (below the grid, above the timeline) filters **every mapped occurrence** (not just the visible month) by localized label, description, Hijri month name, Hijri year or ISO Gregorian date. Results are upcoming-first (soonest first) then past (newest first), capped at `SEARCH_LIMIT = 40` with a "showing first N of M" counter. Selecting a result (or Enter on the first match) jumps the grid to that month in the active view mode and selects the day; Escape clears the query.
- **Event detail sheet:** every event card is a button that opens a sheet (bottom sheet on mobile, centered dialog on desktop) with the localized label, Hijri date/range, Gregorian date/range and full description. Actions: **Add to calendar** (downloads a standards-compliant all-day `.ics` VEVENT, multi-day aware) and **Share** (Web Share API, else clipboard copy with a status message). Escape or the backdrop closes it.
- **Upcoming / Past timeline:** one segmented toggle switches a single timeline between **Upcoming** (earliest future occurrence per event, ascending) and **Past** (latest past occurrence per event, **descending — newest first**, dimmed). The timeline is a month-grouped rail (Hijri month divider per group, node per event) with **All / Monthly / Other filter chips**, live counts and a **five-row scrollable viewport** (sized to end exactly after the fifth card; card text is clamped to one line, the sheet shows the full text). The rail line lives on an inner wrapper that spans the whole scrollable content, so it reaches the last event instead of stopping at the viewport edge. The selected-day list uses the same five-row viewport. An event only appears when its **own** Hijri month's start is set. Tapping a day scrolls its expanded list into view (`block: "nearest"`).
- **"Not yet configured" section is intentionally hidden** (5.18.0, at the user's request). Unmappable occurrences (day 30 of a proven 29-day month, or a month with no start) are still returned by `enumerateOccurrences` with `available: false` and their `hijriYear`/`hijriMonth`/`hijriDays`, so they can be listed again later: dedupe by `id` + Hijri month, then render a `<details className="cal-unavail">` block with a `<summary>` count, `cal.unavailableHint`, and a `<ul className="cal-unavail-list">` of `localizedEvent(...)` labels. The `.cal-unavail*` styles remain in `src/styles.css`; the previous implementation is commit `a7ab192` on the `calendar-revamp` branch.

### Data & logic
- Reads the language-split calendar data from `src/config/content/{lang}/calendar.json` (schema v1) via `usePageContent`; `en/calendar.json` is the source of truth for `monthStarts` and carries a `translations` map on each event.
- Uses `src/utils/hijriCalendar.js` for all conversion/mapping.
- 3-letter Hijri month abbreviations come from `monthNamesShort` in the calendar file.
- UI labels from `strings.calendar` in `src/config/strings/*.json`.
- **Derived data is memoized** (`occurrences`, `todayEvents`, sorted `available`, the `eventByOrd` day→occurrences index, the `grid`, the `gridWeeks`, the `weekDays` strip, the `searchIndex`/`searchMatches`, `nextOccurrence`, `splitUpcomingPast`, and the unavailable-event list) with `useMemo` (hooks stay above the loading early-return). Search filtering runs on `useDeferredValue(search)` and event cards are a memoized `EventCard` with stable props (`openDetail` is a `useCallback`), so long timelines don't re-render on unrelated state changes. Timeline items animate in with a per-item stagger (`--i`). The grid memo maps each cell to a **fresh** object carrying its `events` (it never mutates the `buildMonthGrid` return), and the sort comparator returns `0` for equal dates (tie-breaking by `id`). This keeps list identities/order stable across re-renders. The 60s clock tick keeps the previous `today` object unless the civil date actually changed, so the page doesn't re-render every minute.

---

## HijriConverter.jsx (calendar tool card)

Hijri ↔ Gregorian date converter rendered on the Calendar page between the day grid and the event search.

**File:** `src/components/HijriConverter.jsx` · **Props:** `monthStarts`, `monthNames`, `cal` (`strings.calendar`), `lang`, `today`

### Behaviour
- **Two pickers, both day/month/year selects** (never free text): the Hijri picker's months/years come from the configured table and its day list is capped at the real month length; the Gregorian picker's day list is capped at the real month length (leap years included). Changing either side converts the other instantly.
- **Result card:** the focused calendar's date is primary (large), the other secondary (accent), separated by an `=` divider. Each block shows a short line plus its detail line (Hijri numeric `YYYY-MM-DD`, Gregorian full weekday date).
- **Window strip:** a chip reads *Within configured window* / *Outside configured window* (`configuredWindow`), the right side shows the signed day offset from today, and a progress bar places the selected date inside the configured span (`25 Aug 2025 – 9 Jan 2027`, with the percentage in the middle).
- **Quick actions:** `−1 Day`, `Today`, `+1 Day` shift the selected date; `Copy` copies both dates (clipboard API, `execCommand` fallback) and flashes *Copied* / *Sharing not available*.
- **Month-length badges:** each picker header shows `{n}-day month` for its selected month (`hijriMonthLength` / real Gregorian length).
- **Swap Focus:** toggles which calendar leads — the primary/secondary blocks swap and the matching picker card moves to the top.
- Out-of-window Gregorian picks show *Not yet configured* for the Hijri side (the Hijri picker keeps its last valid value) and turn the chip amber; nothing is guessed.

### Data & logic
- All conversion comes from `src/utils/hijriCalendar.js`: `gregorianToHijri`, `hijriToGregorian`, `hijriMonthLength`, `configuredHijriYears`, `configuredHijriMonths`, `configuredWindow`, plus `addDays`/`dayOrdinal`/`ordinalToDate`.
- Gregorian month/weekday names use `Intl.DateTimeFormat` with the app's language mapped to a locale (Hinglish → `en-IN`).

---

## HijriStrip.jsx (app-wide date strip)

Thin bar rendered below the app header on **every page** in a split dashboard layout: dual dates on the left, a status badge on the right.

**File:** `src/components/HijriStrip.jsx`

### Behaviour
- Accent-colored strip with white text (readable across themes).
- **Left side** — the Gregorian date (with a calendar icon) and the Hijri date (with a phase-shaped moon glyph) pair up behind a vertical divider.
- **Right side** — when events map to today, a pill shows up to `MAX_DOTS = 3` dots plus the localized count (`calendar.eventsShort` / `eventShort`); with no events the badge is omitted and the dates stay left-aligned.
- **Clickable** — tapping the strip navigates to `/calendar` (`useNavigate`). Aria-label/title: "Open Islamic calendar".
- Auto-refreshes across midnight (60s interval).
- If today's Hijri isn't configured, shows `—`.
- `em`-sized so it scales with the app's font-size setting. On phones (≤30em) it becomes a two-row grid — the Gregorian date on its own line, then the Hijri date with the event count on the right — and the event dots are dropped in favour of the plain "X events" text, so nothing overflows.

---

## Moon.jsx (phase glyph)

**File:** `src/components/Moon.jsx` — a small SVG disc for a lunar `fraction` (0 new → 0.25 first quarter → 0.5 full → 1 new again). The lit portion comes from `moonLitPath` (`src/utils/moon.js`, shared with the calendar page) and the two parts carry `.moon-shadow` / `.moon-lit` classes so each context colours them (the hero's `.cal-moon` in cream, the header strip's `.hijri-strip-moon` in white). `className` sets the size/animation; the SVG is decorative (`aria-hidden`).

`src/utils/moon.js` also exports `MOON_STRING_KEYS` and `MOON_FALLBACK` (phase → strings key / English label) used by the hero card and the strip tooltip.

---

## BooksIndex.jsx (library index)

**File:** `src/pages/BooksIndex.jsx` — route `/books`. A cover-card grid of the
Hajee Mahboob Kassim library.

- Reads `books/_index.json` (the book registry) via `usePageContent(lang, 'books/_index')` — en-fallback means hinglish users see the same list.
- **Live books** render as `<Link to="/books/{slug}">` cards: a themed cover block (`coverGradient(book.cover)` — a CSS gradient, no image asset), title, author, chapter count.
- **Coming-soon books** (the 3 legacy `.doc` works) render as dimmed, non-link cards with a "🔒 Coming soon" label.
- Exports `coverGradient(cover)` (shared with `BookReader`).

## BookReader.jsx (per-book reading experience)

**File:** `src/pages/BookReader.jsx` — route `/books/:slug`. Resolves its own
content from the slug: `usePageContent(lang, 'books/{slug}')`.

- **Cover + header** — themed gradient cover block, book title, author, description.
- **Chapters via `ContentView`** — each chapter is a `<section>` of `paragraphs[]` as `.card`s (like Hmk), rendered in **list or slide mode** per the global view-mode setting. `showCounter={false}` hides the counter bar (books aren't zikr-countable).
- **QuickJump chapter navigation** — a floating `📖` FAB (shared `QuickJump` component) lists `chapters[].heading`; tapping jumps via `jumpTo` → `ContentView`. Replaces an earlier TOC-dropdown plan.
- **Reading progress** — `ContentView`'s `onIndexChange` reports the active chapter (slide index, or the list-mode viewport band via IntersectionObserver with `rootMargin: '-40% 0px -55% 0px'`) and calls `saveProgress(slug, idx)` (see `bookProgress.js`); a progress bar shows `progressPct`. On load it **resumes** to the saved chapter (`didResume` ref guards the one-time jump).
- **Share** — Web Share API (`navigator.share`) with title/text/url; clipboard copy-link fallback.

## UrduBook.jsx (Urdu Book PDF)

**File:** `src/pages/UrduBook.jsx` — route `/urdu-book`. Embeds the Urdu Book PDF
(hosted on Google Drive) inside the app.

- The URL lives in `src/config/driveBooks.json` (`urduBook.driveUrl`) and is
  language-independent.
- `drivePreviewUrl(url)` normalizes a Drive share link (`/file/d/<id>/view`,
  `open?id=<id>`) or a bare file ID into `https://drive.google.com/file/d/<id>/preview`;
  any other URL (e.g. a direct `.pdf`) is used as-is.
- Renders a lazy `<iframe>` sized to the viewport. **No download or
  open-externally link** in the app UI; the Drive file's sharing settings should
  disable downloads for viewers.
- With no URL configured it shows a friendly placeholder card.

## bookProgress.js (pure reading-progress helpers)

**File:** `src/utils/bookProgress.js` — pure, storage-failure-tolerant.

- `readProgressMap` / `readProgress(slug)` / `saveProgress(slug, chapterIndex)` — localStorage under `kqcmm_book_progress` (one JSON object keyed by slug).
- `progressPct(slug, totalChapters)` → 0–100 (`(lastIndex+1)/total`).
- Same `storageAvailable` guard pattern as `onboarding.js` — private-mode/blocked storage never breaks reading.

---

## OnboardingTour.jsx (first-run walkthrough)

**File:** `src/components/OnboardingTour.jsx` — mounted from `Layout.jsx`. A guided,
accessibility-aware walkthrough of the app. On first visit it opens on the home
route (and an optional language chooser if no language is saved); it can be replayed
from SettingsPopup ("Replay walkthrough"). This is a purely user-facing feature — a
route-independent overlay that focuses the app shell, never a page in the router.

### Run lifecycle & persistence
- Persistence/step logic live in the pure helper `src/utils/onboarding.js`
  (testable without a browser — see `scripts/test-onboarding.mjs`).
- Storage record: localStorage key `kqcmm_onboarding_v1`,
  `{ version: 1, status: 'completed'|'skipped', completedAt: ISO }`.
  `readOnboardingState` returns `null` on any malformed/blocked storage, so a
  broken localStorage never crashes or mis-triggers the tour.
- `shouldStartOnboarding(state)` → auto-start only when **no** record exists
  (so both `completed` and `skipped` suppress the automatic run).
- `needsLanguageChoice()` shows the lang chooser only when `kqcmm_lang` is
  unset. The chooser's English/Hinglish button calls `onFinish(lang)` →
  `changeLang()` in Layout; Close/Skip dismisses without saving a language.
- Replay is a distinct run: `replayToken > 0` always starts from `/` regardless
  of the current route; a fresh token resets `startPathRef` synchronously.

### Step types (`onboardingStepsForPath(pathname, ONBOARDING_TARGETS)`)
| Type | Behaviour |
|---|---|
| `info` | Centered card (welcome, page-explainer, finish); no target |
| `spotlight` | Highlight a persistent shell target without requiring a tap |
| `nav` | **Legacy** programmatic route change — **not used by the home flow** |
| `guided-tap` | Highlight a real control; advance **only** when the user taps it (real click handler still runs; `setTimeout(advance, 0)` lets its React state update first) |
| `route-choice` | Highlight a real home link/bottom-nav button; the *user's* click navigates, and the tour advances once `pathname === step.to`. One guaranteed fallback: if the target is missing, the plain Next button becomes available so the user can't be trapped |

- **Home route (`/`)** → 18 steps: welcome → home-links spotlight → choose-fateha
  (route-choice) → content-reading → slide-next/prev/end, counter-inc/dec/reset
  (guided-taps, forces slide mode via `setViewMode('slide')`) → return-home-sijrah
  (guided bottom-home) → choose-sijrah / choose-roshni / choose-dua (route-choice) →
  header-menu / header-settings / hijri-strip (guided-taps) → finish.
  **On finish (Finish/Done):** the tour marks itself completed and, because the
  final route-choice step leaves the user off Home (on `/dua`/`/roshni` etc.),
  navigates back to `/` so the user lands on the home page.
- **Deep link (any other path)** → 5 shell steps only: welcome, header-menu,
  header-settings, hijri-strip, finish. Never navigates and never auto-runs (auto
  start is still gated to `/`).

### Target hooks
Steps locate real controls via `data-tour` attributes added in each component
(the map is `ONBOARDING_TARGETS` in `onboarding.js`): `home-links` & `home-link-*`
(Home quick links), `bottom-home` / `bottom-nav-*` (BottomNav), `header-menu` /
`header-settings` (Layout header), `hijri-strip` (HijriStrip), `slide-*` and
`counter-*` (ContentView). Targets must be present to show — MutationObserver /
ResizeObserver track late-mounted and off-screen elements, and `scrollIntoView`
brings off-screen targets into view.

### Accessibility & modal behaviour
- The shell becomes modal (`inert` attribute on `#root`) for `info`/`spotlight`/
  `nav` steps; `guided-tap` steps are pointer-transparent (`tour-backdrop-live`)
  so the real control stays reachable.
- `Esc` dismisses with reason `escape`; Tab focus is trapped inside the panel;
  the panel receives focus on step change and returns focus to the opener on
  finish/skip.
- Strings under `strings.onboarding` (en + hinglish) — titles/bodies per step id,
  `progress` = `"Step {current} of {total}"`, and actions (Next/Back/Skip/Finish/
  Replay).

### CSS
All `.tour-*` classes live in `src/styles.css` (backdrop, spotlight, panel,
buttons, lang chooser). `z-index: 1000–1002` — above header(100)/drawer(201)/
settings(301), below splash/PWA toasts(9999).

### Analytics
`src/utils/analytics.js` adds `onboarding_start{source: automatic|replay}`,
`onboarding_step{step_id, step_index}`, `onboarding_complete`,
`onboarding_skip{reason}`.

### Pre-render integration
`scripts/prerender.mjs` seeds `localStorage.setItem('kqcmm_onboarding_v1', …status: completed…)` so the static HTML never captures the tour overlay, and logs a warning if the tour still appears in prerendered output.

---

## hijriCalendar.js (pure date/logic util)

**File:** `src/utils/hijriCalendar.js` — dependency-free, timezone-safe.

| Export | Purpose |
|---|---|
| `parseISODate`, `formatISODate` | Strict `YYYY-MM-DD` local civil-date parsing/formatting (never `new Date('YYYY-MM-DD')`) |
| `todayLocal`, `dayOrdinal`, `ordinalToDate`, `daysBetween`, `addDays`, `compareDates` | DST-safe day arithmetic via UTC ordinals |
| `validateCalendarConfig` | Validates month starts (ordering, 29–30 day lengths, duplicate slots) and event rules |
| `gregorianToHijri`, `todayHijri` | Convert a civil date to Hijri; needs only the containing month's start (day capped at 30) |
| `moonPhase`, `MOON_PHASES`, `SYNODIC_MONTH` | Lunar-cycle position of a Hijri day: `fraction` (0 new moon → 0.25 first quarter → 0.5 full → 0.75 last quarter), a named `phase` from the eight MOON_PHASES and `illumination` (lit share of the disc, 0.5 at the quarters, 1 at full). Day 1 sits at lunar age 2 (the visible crescent) |
| `enumerateOccurrences` | All event occurrences across the covered window (available + unavailable records). Available records carry `gregorianDays` (every covered civil date) alongside start/end. Pre-indexes `monthStarts` by Hijri month (`startsByMonth`) so `hijri-fixed` events look up only their own month's slots instead of scanning all slots; `hijri-monthly` still walks every slot |
| `localizedEvent`, `hijriLabel` | Label resolution (language override → default → id) and `"10 Muharram 1448"` formatting (Urdu suffix for `urdu`/`ur`/`ar`) |
| `nextOccurrence` | Earliest occurrence at/after a date + days-until |
| `occurrenceDays` | Every Gregorian day an occurrence covers (falls back to its start date) |
| `buildMonthGrid` | Weekday-aligned Hijri month grid for a target `{year, month}` (cells carry Hijri day, Gregorian date, today flag) |
| `buildGregorianMonthGrid` | Gregorian month grid with each cell's mapped Hijri day/month (null when unconfigured) |
| `hijriMonthOf` | The Hijri `{year, month}` containing a civil date |
| `gregorianMonthOf` | The Gregorian `{year, month}` containing a civil date |
| `splitUpcomingPast` | Splits occurrences into upcoming (ascending) and past (**descending**, newest-first) with the right dedup: fixed events by id, monthly events per `id#year-month` in the past list. A multi-day occurrence covering today is excluded from both lists (it belongs to Today's Events) |

### Boundary rules (important)
- **Today's date** needs only the current month's start. `start + (day−1)`, day capped at 30.
- **Event days 1–29** map from the month's own start alone (`start + (day−1)`) — every Hijri month has at least 29 days.
- **Event day 30 defaults to valid** — every month is treated as 30 days long until a next-month boundary is set. Once the boundary is set, only the proven length renders: a 29-day month excludes day 30 (that date doesn't exist that year); the last configured month with no boundary still shows day 30.
- **Fixed events map only against their own `hijriMonth` slot** — never a different month (prevents "27 Safar" for a Rajab-27 event).
- The next month's boundary also validates 29/30-day month lengths and caps the Hijri grid at the proven length (no phantom "30 Muharram" spilling into Safar 1).

Tested by `scripts/test-hijri-calendar.mjs` (`npm test`, 126 cases).

---

## Home.jsx

**File:** `src/pages/Home.jsx` — the landing page: a split hero card above the quick-link tile grid.

### Hero (split layout)
A two-column card (`.home-hero`): the emblem panel on the left, brand text on the right. The panel (`.home-hero-media`) carries a repeating eight-pointed-star wallpaper (`HeroPattern`, an inline SVG `<pattern>` drawn in `currentColor`) and a portrait-shaped frame (`.home-hero-figure`, 3:4 with rounded corners) around `logo.png`. The frame has **three concentric borders** — the element border and the outer box-shadow ring use `--accent`, the middle ring uses `--home-ring` (declared in `:root` as a warm gold and overridden for the warm themes so it always contrasts with the applied theme). The text column holds the serif `KQCMM` title, the localized tagline, an ornamental SVG divider and the welcome message. Below 40em the card keeps the split layout (it never stacks vertically): the emblem sits beside the heading, and the ornament and welcome text span the full card width, separated by hairline rules like a small dashboard. Uses logical properties (`border-inline-end`) so it flips for RTL languages.

### Quick links
The tiles are **not hardcoded** — they come from `src/config/home.json`
(`{ "tiles": [{ "pageId": "...", "icon": "fa..." }, ...] }`), editable from the
admin panel's **🏠 Home** tab. `Home.jsx` maps each config tile through the page
registry:

- **route** = `routeForNavItem({ pageId })` — resolves the registry id → canonical route
- **labelKey** = `pageById(tile.pageId)?.titleKey` (falls back to the raw `pageId`)
- **label** = `strings.drawer[labelKey] || labelKey` — per-language, so tiles stay
  translated automatically; there is **no label field** in `home.json`

Render JSX keeps `.quick-link` cards plus the onboarding hooks
`data-tour="home-links"` and `data-tour="home-link-<labelKey>"` (see OnboardingTour).

---

## Page Components

All fixed pages follow the same pattern. Content is loaded via the **dynamic**
`usePageContent(lang, file)` hook (`src/config/content/index.js`) rather than a
direct JSON import, so the page keeps working if its content file is renamed and
each language's data is code-split. The route comes from the page-route registry.
**Custom admin-created pages** have no fixed component — they render through
`GenericContentPage.jsx` (see the section above).

```jsx
import { useLanguage } from '../context/LanguageContext'
import ContentView from '../components/ContentView'
import SeoHead from '../components/SeoHead'
import { usePageContent } from '../config/content'
import { routeForPage } from '../config/pageRoutes'

export default function MyPage() {
  const { lang } = useLanguage()
  const { data, loading } = usePageContent(lang, 'myPage')

  if (loading || !data) {
    return <div className="content-page"><p style={{ textAlign: 'center', padding: 40 }}>Loading...</p></div>
  }
  const content = data[lang] || data.en || {}

  return (
    <div className="content-page">
      <h2 className="page-title">{content.title}</h2>
      {content.intro && <div className="page-section"><p>{content.intro}</p></div>}
      <ContentView
        items={content.sections || content.duas || content.items}
        pageKey="myPage"
        renderItem={(item, i) => (
          <div className="card">
            <div className="card-title">{item.title}</div>
            <div className="card-text" style={{ whiteSpace: 'pre-line' }}>{item.text}</div>
          </div>
        )}
      />
    </div>
  )
}
```

### Special Page: FatehaKhwani.jsx
Handles **master-child card sections** where content is split into sub-cards using the `|||` separator:

```jsx
// Section with sub-cards has text format:
// "Bismillah::\n|||\nSurah Al-Ahzab 33:56::verse text\n|||\n..."

// Rendering logic detects ||| and renders:
// 1. Master card (plain .card)
// 2. Child cards (.card.card-accent) for each block
```

---

## Context Providers

### ThemeContext.jsx
- State: `theme` (applied theme), `themeSelection` (`auto` while auto-rotating, otherwise the applied id), `changeTheme`, `themes`
- Persistence: localStorage key `kqcmm_theme` (`auto` is stored while auto-rotating)
- Default: `green`
- Sets `data-theme` attribute on `<html>`
- Themes: light, dark, sepia, green, rose, indigo, teal, gold, silver, beige, amber, oled
- Each theme entry carries a `swatch: { bg, accent }` used by the Settings picker circles
- **Auto** (first picker option): keeps the current theme for five minutes (`AUTO_THEME_INTERVAL`), then switches to a random other theme; the rotation resumes after a reload and stops as soon as a specific theme is chosen

### LanguageContext.jsx
- State: `lang`, `changeLang`, `languages`, `current`
- Persistence: localStorage key `kqcmm_lang`
- Default: `hinglish`
- Languages: `en`, `hinglish` (Urdu: planned — plumbing exists but no content yet)
- Sets `dir` and `lang` attributes on `<html>`
- RTL support wired up for Urdu (`dir="rtl"`), ready when Urdu content ships

### FontContext.jsx
- State: `fontFamily`, `fontSize`, `changeFontFamily`, `changeFontSize`, `fontFamilies`, `fontSizes`
- Persistence: localStorage keys `kqcmm_font_family`, `kqcmm_font_size`
- 17 font families, 6 sizes (12–24px)
- Font size applied as base on `<main>`, children use em

### ViewContext.jsx
- State: `slideMode`, `setSlideMode`, `setViewMode`, `toggleSlideMode`, `getPageMode`
- Persistence: localStorage key `kqcmm_view_mode`
- Reads the global default from `src/config/view.json` (currently just
  `{"defaultMode": "slide"}`; a per-page `pages` map is supported by
  `getPageMode` but not currently populated)
- `setViewMode(mode, { track })` persists the choice and optionally fires the
  `select_view_mode` GA4 event — used by OnboardingTour to force slide mode
  during the demonstration and restore the user's original value after
- Global toggle / saved preference overrides the default
