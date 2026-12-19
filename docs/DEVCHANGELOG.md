# Developer Changelog

**Holds EVERYTHING** — user-facing and internal (refactors, docs, build, admin internals, tooling). The public [`/changelog`](content.md#changelog) shows only user-facing changes; this file is the complete record.

Maintain both changelogs together when work lands. Latest version at the top.

## 5.25.15 — 2026-12-19

### User-facing
- **Urdu Book page** — a new menu entry opens the Urdu Book PDF inside the app (embedded Google Drive preview). There is no download or "open externally" option in the app UI.

### Internal / docs
- **`src/pages/UrduBook.jsx`** (new) + `src/config/driveBooks.json` (new) — `drivePreviewUrl()` normalizes a Drive share link / bare file ID / direct PDF URL into an embeddable URL; the page renders it in a lazy iframe sized to the viewport. With no URL configured it shows a friendly placeholder.
- **Registry & nav** — `urduBook` entry in `pageRoutes.json` (fixed, not renamable, no content file), `UrduBook` in `App.jsx`'s component map, and a drawer item in `navigation.json`. Label added to `strings/en.json` + `hinglish.json`.
- **Drive setup note** — for "no download", the Drive file's sharing must disable "Viewers and commenters can see the option to download, print, copy" (Drive UI, not app code).
- **Version bump** — `5.25.14` → `5.25.15`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.
- **Admin GA4 tab** (`📈 GA4` in `npm run edit`) — a wrapper around the GA4 console for the owner: Google OAuth sign-in (read-only Analytics scope, loopback redirect at `/api/analytics/oauth/callback`), a 28-day dashboard (users, page views, sessions, avg engagement, bounce rate, daily visitors chart, top pages/events, device/OS/browser, countries/cities, new vs returning) and a 30-minute realtime card (active users per minute, live countries/devices/pages). Tracking settings (measurement ID, analytics on/off, anonymize IP) are edited in the panel and written into `index.html` (sentinel-delimited gtag block; disabling removes the script entirely).
- **`scripts/admin/src/components/GA4Editor.jsx`** (new) — the tab UI: sign-in/sign-out, property-ID form, report dashboard with inline SVG charts, bar lists, realtime chips, tracking-settings form and the read-only event catalog.
- **`scripts/content-editor.mjs`** — GA4 endpoints (`/api/analytics/status|auth-url|oauth/callback|disconnect|config|settings|properties|report|realtime`) plus helpers: gtag snippet read/rewrite, OAuth token exchange/refresh, and batched GA4 Data API calls (chunked to GA4's 5-requests-per-batch limit). `properties` lists every property the account can see via the Admin API so the property ID can be picked from a dropdown. OAuth client, token and property ID live in local gitignored files (`scripts/admin/.ga4-oauth.json`, `.ga4-token.json`, `.ga4-settings.json`).
- **`scripts/admin/index.html`** — GA4 tab styles (stat tiles, bar lists, chips, switches, charts).
- **`scripts/admin/src/hooks/useApi.js` / `App.jsx`** — GA4 API methods; new sidebar tab; `/admin/?ga4=connected` after the OAuth redirect opens the tab automatically.
- **`.gitignore`** — local GA4 credentials/tokens (`*.ga4*.json`, service-account key) are never committed.
- **Docs** — `docs/scripts.md` (feature, endpoint table, architecture tree) and `docs/ga4-setup.md` (panel section).
- **No version bump** — admin-only tooling, invisible to end users.

---

## 5.25.14 — 2026-12-17

### User-facing
- **Hijri ↔ Gregorian converter on the Islamic Calendar page** — a tool card between the day grid and the event search: both sides are day/month/year pickers (Hijri and Gregorian), changing either converts the other instantly, with −1 Day / Today / +1 Day, Copy (both dates), month-length badges, a configured-window chip + day offset + progress bar, and Swap Focus to lead with either calendar. Out-of-window Gregorian picks show "Not yet configured" for the Hijri side instead of guessing.

### Internal / docs
- **`src/components/HijriConverter.jsx`** (new) — the converter card; all state is the selected civil date plus the last valid Hijri selection and the focused calendar.
- **`src/utils/hijriCalendar.js`** — new pure helpers `hijriMonthLength`, `hijriToGregorian`, `configuredHijriYears`, `configuredHijriMonths`, `configuredWindow` (month length proven by the next boundary, optimistic 30 for the last configured month; window end = last start + 29 days).
- **`src/pages/Calendar.jsx`** — renders the converter after the selected-day block, before the search box.
- **`src/styles.css`** — `.cal-conv*` styles built on the theme variables (works across all 12 themes).
- **Strings** — 17 new `calendar.*` labels in `en.json` and `hinglish.json`.
- **Tests** — `scripts/test-hijri-calendar.mjs` gains a converter-helper section (month lengths, day-30 rejection in a 29-day month, round trip, configured years/months/window): 144 → 161 checks.
- **Docs** — `docs/components.md` documents the new component.
- **Version bump** — `5.25.13` → `5.25.14`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.13 — 2026-12-17

### User-facing
- **Home hero on phones** — the framed emblem is 20% smaller, giving the title, tagline and welcome text more breathing room.

### Internal / docs
- **`src/styles.css`** — in the ≤40em block, `.home-hero-figure` width goes from `min(10.4em, 94%)` to `min(8.3em, 75%)`.
- **Version bump** — `5.25.12` → `5.25.13`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.12 — 2026-12-17

### User-facing
- **Home hero on phones** — the emblem now sits beside the KQCMM title and subtitle, and the ornamental divider and welcome paragraph span the full card width with hairline separators; the emblem is larger and its frame rings tighter.
- **Header date strip on phones** — a tidy two-row layout (Gregorian date, then Hijri date with the event count) with no event dots and no clipped text.

### Internal / docs
- **`src/pages/Home.jsx`** — the title/tagline are wrapped in `.home-hero-heading` and the ornament in `.home-ornament-row` so the phone grid can place them independently.
- **`src/components/HijriStrip.jsx`** — the two date items carry `.hijri-strip-greg-item` / `.hijri-strip-hijri-item` for grid placement.
- **`src/styles.css`** — the ≤40em hero block uses `display: contents` on the body with grid areas (emblem + heading in row 1, ornament row 2 full width, paragraph row 3) and hairline rules between them; the ≤30em strip block is a `greg / hijri + event` grid with `.hijri-strip-event-dot { display: none }`.
- **`docs/components.md`** updated. **Version bump** — `5.25.11` → `5.25.12`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.11 — 2026-12-17

### User-facing
- **Home hero on phones** — the split layout no longer collapses into a vertical stack below 40em; the emblem stays beside the text. The portrait frame is about 30% larger on mobile and its three borders sit closer together.

### Internal / docs
- **`src/styles.css`** — removed the stacking breakpoint (`grid-template-columns: 1fr`, border swap); the `max-width: 40em` block now only compacts paddings and typography and rebalances the columns (`0.95fr / 1.75fr`) so the emblem keeps more room. The frame's ring gaps tightened from `0.3/0.42/0.72/0.84em` to `0.18/0.3/0.48/0.6em` and its padding from `0.3em` to `0.2em`; the mobile figure width is `min(10.4em, 94%)`.
- **`docs/components.md`** updated. **Version bump** — `5.25.10` → `5.25.11`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.10 — 2026-12-17

### User-facing
- **Home hero** — redesigned as a split card: the emblem sits in a portrait-shaped frame with three layered borders on a geometric-pattern panel, and the title, full subtitle, ornamental divider and welcome message sit beside it. The frame's middle border uses a theme-contrasting tone.

### Internal / docs
- **`src/pages/Home.jsx`** — the hero is now `.home-hero` (grid: emblem panel + text column) with `HeroPattern` (inline SVG eight-pointed-star `<pattern>` in `currentColor`), a 3:4 emblem frame, an ornamental SVG divider and the localized tagline/welcome. Quick links unchanged.
- **`src/styles.css`** — the old centred logo/title block is replaced by the split-hero styles (stacking below 40em, logical properties for RTL). The emblem frame draws three concentric borders via `border` + layered `box-shadow` rings; a `--home-ring` variable is declared in `:root` (warm gold) with overrides for sepia, gold, silver, beige and amber so the middle ring always contrasts with the theme.
- **`docs/components.md`** updated. **Version bump** — `5.25.9` → `5.25.10`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.9 — 2026-12-17

### User-facing
- **Header date strip** — redesigned as a split dashboard bar: the Gregorian and Hijri dates pair up on the left (calendar icon, vertical divider, and a phase-shaped moon glyph beside the Hijri date), while today's events sit in a right-aligned pill with up to three dots plus the localized count ("9 events").

### Internal / docs
- **`src/components/HijriStrip.jsx`** now loads the calendar strings (`loadStrings`) and computes the moon phase from today's Hijri day (`moonPhase`) to render the shared `Moon` glyph; the old `+N` overflow marker is replaced by the badge text (`eventsShort` / `eventShort`) next to the dots (still capped at `MAX_DOTS`).
- **`src/components/Moon.jsx`** (new) and **`src/utils/moon.js`** (new) extract the hero's phase glyph (`moonLitPath`) and the `MOON_STRING_KEYS` / `MOON_FALLBACK` label maps out of `Calendar.jsx` so the hero and the strip share one implementation; the SVG parts are now `.moon-shadow` / `.moon-lit`, coloured per context.
- **`src/styles.css`** — the strip uses `space-between` with wrapping and a right-aligned event badge (moon glyph sizing/colour included), and the hero moon selectors are scoped under `.cal-moon`.
- **`docs/components.md`** updated. **Version bump** — `5.25.8` → `5.25.9`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.8 — 2026-12-17

### User-facing
- **Calendar grid on phones** — the flat table style now applies below 380px too; a leftover narrow-screen rule was re-adding gaps between the cells, which made the grid look like the old separated cards.

### Internal / docs
- **`src/styles.css`** — removed the `.cal-grid-weekdays / .cal-grid-week / .cal-grid-days { gap: 0.15em }` override from the `max-width: 380px` block (the flat table needs zero gaps at every width); the block keeps only the tighter cell padding/type sizes.
- **Version bump** — `5.25.7` → `5.25.8`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.7 — 2026-12-17

### User-facing
- **Calendar month grid** — switched to a flat table style: one continuous surface with hairline cell borders instead of a separate raised card per day. Today keeps its filled accent cell and event days keep an accent number + dot.

### Internal / docs
- **`src/styles.css`** — the weekday header and day grid share one table surface (`gap: 0`, outer border with rounded top/bottom corners); week rows carry the horizontal rules and cells the vertical ones; day cells are transparent with no radius, blank cells keep their borders (no `visibility: hidden`) so the table lines stay continuous; event days no longer paint an accent background (hover only); the narrow-phone block drops the old per-cell radius.
- **`docs/components.md`** updated. **Version bump** — `5.25.6` → `5.25.7`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.6 — 2026-12-17

### User-facing
- **Calendar month grid** — cleaner on phones: the event dots no longer overlap the date text, and narrow screens show just the day number with the other calendar's day and a single dot instead of truncated month text.
- **Events timeline** — the vertical rail now runs down the entire list instead of ending at the bottom of the five-row viewport.

### Internal / docs
- **`src/pages/Calendar.jsx`** — each grid cell's date lines are wrapped in `.cal-grid-main`; the secondary date is split into a day number and a `.cal-grid-greg-mon` month span; the timeline groups are wrapped in `.cal-tl-rail` inside the scroll container.
- **`src/styles.css`** — `.cal-grid-day` is now a `1fr / 0.65em` two-row grid (date lines, reserved dot row) so dots can never overlap text; `.cal-grid-dots` is in flow instead of absolutely positioned; below 30em the secondary month, extra dots and the `+N` marker are hidden; the narrow-phone block keeps a tighter cell at a consistent height. `.cal-tl-rail` is `position: relative` with the rail `::before` moved from the scroll container to it, so the rail spans the full scrollable content.
- **`docs/components.md`** updated (month grid, timeline). **Version bump** — `5.25.5` → `5.25.6`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.5 — 2026-12-15

### User-facing
- **Week strip** — fits without any horizontal scrolling: on phones (below 30em) the today card takes its own full-width row and the seven day pills stay wide underneath; on tablets/desktop the pills and today card share the full row proportionally.
- **Hero** — the star geometry now tiles across the whole card and the moon glyph is larger.
- **Share image** — the card is exported as a square 1080×1080 PNG.

### Internal / docs
- **`src/pages/Calendar.jsx`** — the pattern SVG uses a `<pattern>` tile (240 user units, no viewBox so units are CSS px) filling the card; the today card's weekday suffix is wrapped in `.cal-week-card-dow`.
- **`src/styles.css`** — `.cal-week` has no overflow/scroll; pills `flex: 1 1 0` (min 0), today `flex: 3.2 1 0`, no max caps, `justify-content: center`; below 30em the strip wraps with the today card on its own row; type scales up at 48em. `.cal-hero-pattern` is now `inset: 0` full-size; `.cal-moon` 3.2em (3.8em wide screens).
- **`src/utils/heroImage.js`** — square 540×540 logical canvas at 2x (1080×1080): tiled pattern, larger moon panel, 82px serif date, divider and larger footer pills.
- **Version bump** — `5.25.4` → `5.25.5`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.4 — 2026-12-15

### User-facing
- **Week strip on phones** — the today card takes its own full-width row (below 30em) and the seven day pills keep a comfortable width underneath.
- **Week strip on desktop** — the pills and today card fill the full row instead of stopping at a fixed cap, so there is no blank space on the right; type scales up above 48em.

### Internal / docs
- **`src/styles.css`** — wrap breakpoint `22em` → `30em`; removed the `max-width` caps on pills/card; `justify-content: center`; `.cal-week-day`/`.cal-week-card` font sizes bumped at `min-width: 48em`; the today card's weekday suffix is no longer hidden.
- **`docs/components.md`** updated. **Version bump** — `5.25.3` → `5.25.4`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.3 — 2026-12-15

### User-facing
- **Calendar week strip** — no horizontal scrolling anywhere: the seven pills share the available width, and on very narrow phones the today card moves to its own row above them.
- The today card shows just "Today" below 30em (the weekday is already implied by the pills), so the date and event count still fit.

### Internal / docs
- **`src/styles.css`** — removed `overflow-x`, momentum scrolling and snap from `.cal-week`; pills are `flex: 1 1 0` (no min-width) and the today card is `flex: 3.2 1 0`, so all seven items always fit. Below `22em` the strip wraps: today card `flex: 1 1 100%` first, seven pills on the next row. `.cal-week-card-dow` is hidden below `30em`.
- **`src/pages/Calendar.jsx`** — the weekday suffix in the today card is wrapped in `.cal-week-card-dow`.
- **Version bump** — `5.25.2` → `5.25.3`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.2 — 2026-12-15

### User-facing
- **Calendar week strip on phones** — the day pills keep a comfortable width (they no longer squeeze to fit) and the strip scrolls horizontally with momentum and snap.

### Internal / docs
- **`src/styles.css`** — day pills `min-width: 2.2em` (so the row always overflows on phones and scrolls instead of squeezing), `-webkit-overflow-scrolling: touch` and `scroll-snap-type: x proximity` with `scroll-snap-align` on each pill/card; hidden scrollbar kept.
- **Version bump** — `5.25.1` → `5.25.2`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.1 — 2026-12-15

### User-facing
- **Calendar week strip** — the today card no longer stretches across the whole row on wide screens; the days share the width proportionally with sensible caps and the strip scrolls on narrow screens.
- **Calendar hero** — on wide screens the date, moon panel and footer actions sit in one balanced row instead of a tall card with an empty middle; on phones the moon panel fills the date block's height.

### Internal / docs
- **`src/styles.css`** — week pills use `flex: 1 1 0` with `min/max-width` (today `flex: 3.2 1 6.9em`, capped at `12em`); the hero switches at `min-width: 58em` to a `date | moon | actions` grid (`display: contents` on `.cal-hero-top`), and `.cal-hero-moon` stretches to the date height at phone sizes.
- **Version bump** — `5.25.0` → `5.25.1`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.25.0 — 2026-12-15

### User-facing
- **Calendar week strip** — redesigned: the today pill expands into a filled card with the full Hijri date and event count, the other days show their weekday initial with both Gregorian and Hijri day numbers, and the strip scrolls sideways on narrow screens.
- **Calendar hero** — tightened the vertical spacing and stretched the moon panel to the date block's height so the card reads less empty.

### Internal / docs
- **`src/pages/Calendar.jsx`** — the week strip renders a `.cal-week-card` for today (Today · weekday, `formatDayMonth` badge, Hijri day + month, short event count from `eventsShort`/`eventShort` or the `inDays` countdown) and `.cal-week-day` pills for the rest; aria-labels carry both calendars.
- **`src/styles.css`** — new flex-based strip (horizontal overflow, hidden scrollbar), expanded today card, compact day pills, and the hero spacing/moon stretch adjustments.
- **`src/config/strings/{en,hinglish}.json`** — new `eventsShort` and `eventShort` strings.
- **`docs/components.md`** updated. **Version bump** — `5.24.0` → `5.25.0`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.24.0 — 2026-12-15

### User-facing
- **Calendar today card** — the card now follows the active theme colour, the moon panel is larger, and a share button sends the card as an image.
- **Calendar week strip** — each day shows the Gregorian day number with the Hijri day and short month beneath it.
- **Auto theme** — a new first option in the Settings theme picker switches to a random theme every five minutes.

### Internal / docs
- **`src/pages/Calendar.jsx`** — hero background is accent-driven; share-as-image handler renders the card to a canvas and shares a PNG through the Web Share API when files are supported, otherwise downloads it; the week strip now renders both calendars and a combined `aria-label`.
- **`src/utils/heroImage.js`** (new) — dependency-free canvas renderer for the share card (themed gradient, star pattern, chip/date/moon/footer), with text fitting and the live moon path.
- **`src/context/ThemeContext.jsx`** — auto mode: `AUTO_THEME`/`AUTO_THEME_INTERVAL` (5 min), random rotation that never repeats the current theme, `themeSelection` exposed for the picker, persisted as `auto` so it resumes after reload; manual picks stop it.
- **`src/components/SettingsPopup.jsx`** — Auto swatch (conic-gradient preview) prepended to the theme options.
- **`src/styles.css`** — hero colours derived from `var(--accent)` (so every theme recolours it), larger moon glyph, share button, week-strip Hijri line.
- **`src/config/strings/{en,hinglish}.json`** — new `shareImage` and `imageSaved` strings.
- **`docs/components.md`** updated. **Version bump** — `5.23.0` → `5.24.0`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.23.0 — 2026-12-15

### User-facing
- **Calendar today card** — redesigned: the Hijri date is set in large serif type with a cream Today chip and the Hijri year above it and the Gregorian date below; a translucent moon panel shows the phase name and illuminated percentage; the event count and View day action are pills at the bottom; a faint geometric star pattern sits behind the content.

### Internal / docs
- **`src/utils/hijriCalendar.js`** — `moonPhase` now also returns `illumination` (lit share of the disc: `(1 − cos(2π·fraction)) / 2`).
- **`src/pages/Calendar.jsx`** — the hero was restructured into `.cal-hero-top` (date block + moon panel) and `.cal-hero-foot` (events pill + View day button with an inline chevron); an inline SVG draws the eight-pointed star pattern.
- **`src/styles.css`** — rewritten hero block: olive-green gradient, cream/gold palette, serif date, glass moon panel, footer pills; ≤380px the moon panel wraps below the date block so the date column keeps its width.
- **`src/config/strings/{en,hinglish}.json`** — new `illuminated` string (`{n}% illum.` / `{n}% roshni`).
- **`scripts/test-hijri-calendar.mjs`** — 4 illumination assertions added.
- **`docs/components.md`** updated. **Version bump** — `5.22.0` → `5.23.0`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.22.0 — 2026-12-15

### User-facing
- **Calendar today card** — a moon-phase glyph and phase name for the Hijri day, and the Gregorian date moved from the corner into the main date block under the Hijri date.

### Internal / docs
- **`src/utils/hijriCalendar.js`** — new `SYNODIC_MONTH`, `MOON_PHASES` and `moonPhase(hijriDay)`: lunar age is `day + 1` (the crescent is ~2 days old on day 1), `fraction` runs 0 new → 0.25 first quarter → 0.5 full → 0.75 last quarter, and the phase name is the nearest eighth.
- **`src/pages/Calendar.jsx`** — `Moon` renders the lit fraction as an SVG path (`moonLitPath`: outer limb on the lit side + elliptical terminator); `MOON_STRING_KEYS`/`MOON_FALLBACK` map phase ids to localized names; the hero's main block pairs the Hijri date with the Gregorian date.
- **`src/styles.css`** — moon glyph, glow, float animation (reduced-motion aware) and the Gregorian line styles.
- **`src/config/strings/{en,hinglish}.json`** — new `moonPhase` and eight `moon*` phase names.
- **`scripts/test-hijri-calendar.mjs`** — 10 new assertions for `moonPhase` (crescent on day 1, quarters, full, new, monotonic fraction, null for NaN).
- **`docs/components.md`** updated. **Version bump** — `5.21.2` → `5.22.0`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.21.2 — 2026-12-15

### User-facing
- **Calendar lists** — the scroll viewport now ends exactly after five rows, so no sixth row peeks in.

### Internal / docs
- **`src/styles.css`** — `.cal-timeline` max-height `32em` → `28.9em` and `.cal-selected-list` `32em` → `27.2em`, chosen to fall between row 5 and row 6 (rows are 5em tall, 0.5em apart, plus a 1.65em month label in the timeline). Verified headlessly against the production build: 5 fully visible rows, 0 partial rows in both lists.
- **`docs/components.md`** updated. **Version bump** — `5.21.1` → `5.21.2`.

---

## 5.21.1 — 2026-12-15

### User-facing
- **Calendar lists** — the Upcoming/Past timeline and the selected-day list scroll inside a five-row box instead of paging with "Show more"; long event names/descriptions are clamped to one line (the detail sheet has the full text).

### Internal / docs
- **`src/pages/Calendar.jsx`** — `EventTimeline` renders every filtered item into the scroll container (no `limit`/Show more); the selected-day `selectedLimit` state and `AGENDA_PAGE` are gone; the timeline no longer takes a `moreLabel`.
- **`src/styles.css`** — `.cal-timeline` and `.cal-selected-list` are 32em scroll viewports (five event cards at the default font), card title/description clamp with ellipsis, and timeline items use `content-visibility: auto` since every past event is now mounted.
- **`docs/components.md`** updated. **Version bump** — `5.21.0` → `5.21.1`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.21.0 — 2026-12-15

### User-facing
- **Calendar redesign (Draft 4)** — a today hero card, a this-week strip, the month grid with its Hijri/Gregorian switch, and one Upcoming/Past timeline with search above it.

### Internal / docs
- **`src/pages/Calendar.jsx`**
  - Hero card derives today's Hijri date (`todayHijri`) and shows today's event count, else the next event with its `inDays` countdown; **View day** jumps to today (or the next occurrence) through the new `jumpToDay`.
  - Week strip builds Sunday-first dates with `addDays` + `gregorianToHijri`; pills select a day and move the grid.
  - `EventTimeline` replaces `EventAgenda` and `CollapsibleSection`: a month-grouped rail with per-item stagger, filter chips and 10-row paging; the Upcoming/Past segmented control (`range`) swaps the items.
  - Search results moved out of the grid card to sit above the timeline; the next-event strip and the Today's Events section were removed.
- **`src/styles.css`** — hero, week strip, timeline/rail and range-toggle styles; removed the next-strip, collapsible-header and agenda-group blocks.
- **`src/config/strings/{en,hinglish}.json`** — new strings: viewDay, eventsToday, eventToday, thisWeek, upcomingShort, pastShort, eventRange.
- **`docs/components.md`** updated for the new Calendar layout.
- **Version bump** — `5.20.2` → `5.21.0`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.20.2 — 2026-12-15

### User-facing
- **Calendar lists** — event lists show 10 rows at a time with a "Show more" button (Today, Upcoming, Past and the selected day), keeping the page short and easy to scroll on a phone.

### Internal / docs
- **`src/pages/Calendar.jsx`** — new `AGENDA_PAGE = 10`: `EventAgenda` pages every list (previously only Past, at 50) and resets to the first page when the filter changes; the selected-day list is capped the same way and resets when another day is picked.
- **`src/config/strings/{en,hinglish}.json`** — `showMore` now reads "(+10)".
- **`docs/components.md`** updated. **Version bump** — `5.20.1` → `5.20.2`; public changelogs, DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.20.1 — 2026-12-15

### User-facing
- **Calendar** — the month grid no longer shows the "Not yet configured" message for Hijri months whose start date isn't set (following the 5.18.0 hide of the unavailable-events section). Prev/next navigation and the Today button stay, so a configured month is one tap away.

### Internal / docs
- **`src/pages/Calendar.jsx`** — the weekdays/grid/legend block renders only when `grid.hasData`; the `cal-grid-empty` branch is gone. The `unavailable`/`unavailableHint` strings stay in en/hinglish for future use.
- **`src/styles.css`** — removed the now-unused `.cal-grid-empty` rule.
- **Version bump** — `5.20.0` → `5.20.1`; public changelogs (en/hinglish), DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.20.0 — 2026-12-15

### User-facing
- **Calendar loading & errors** — a loading placeholder while the calendar opens, and a proper error message with a "Try again" button if it fails.
- **Both dates in the header** — the month subtitle always shows the matching Hijri/Gregorian range.
- **Keyboard & screen-reader support** — the day grid is a real ARIA grid with arrow-key/Home/End navigation and month-change announcements.
- **Mobile-friendly sections** — Past Events starts collapsed, tapping a day scrolls its events into view, and the next-event strip opens its event.
- **Shareable days** — the selected day lives in the page URL (`?date=`) and Share includes that link.
- **Narrow-phone density** — the grid fits better on very small screens.

### Internal / docs
- **`src/config/content/index.js`** — `usePageContent` now returns `retry` (an attempt counter that re-runs the load effect) and clears `error` on each attempt.
- **`src/pages/Calendar.jsx`**
  - Loading renders a shimmering skeleton card (nav/toggle/35 cells) with the loading text as an `sr-only` status; the error state renders an alert block + retry.
  - The header subtitle computes the counterpart calendar span of the viewed month; the day grid fades in on month/view change (both reduced-motion aware).
  - ARIA grid: `role="grid"` labelled with the month, week rows rendered as 7-column grids, `role="gridcell"` days, `aria-current="date"` for today, `aria-selected` + counted labels for event days, and an `aria-live` region for month changes.
  - Roving tabindex with Arrow/Home/End navigation; the tab stop follows the grid (today or day 1) and the focused cell.
  - Today's/Upcoming/Past are collapsible (`CollapsibleSection`, Past collapsed by default); the selected-day row scrolls into view (`block: "nearest"`, smooth unless reduced motion); the next-event strip is keyboard-activatable and opens the detail sheet.
  - Event cards are a memoized `EventCard` fed by stable props (`openDetail` is a `useCallback` above the early return); search filtering runs on `useDeferredValue(search)`.
  - Selected day is mirrored to `?date=YYYY-MM-DD` via `useSearchParams` (replace mode) and restored on load, opening the containing month in the active view mode; Share sends that URL.
- **`src/styles.css`** — skeleton/error styles, flex-column week rows, agenda filter chips, collapsible headers, detail sheet, focus-visible ring group, `content-visibility` month groups, and the <=380px density pass.
- **`src/config/strings/{en,hinglish}.json`** — new strings: retry, eventsLabel, allEvents, filterEvents, noFilteredEvents.
- **Version bump** — `5.19.0` → `5.20.0`; public changelogs (en/hinglish), DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.19.0 — 2026-12-15

### User-facing
- **Calendar navigation** — tap the month header to jump to any month/year (with a year stepper), or swipe the month grid left/right.
- **Event search** — search every mapped event by name, Hijri month or Gregorian date; picking a result jumps to its month and selects its day.
- **Event details** — tapping any event opens a detail sheet with the full description, "Add to calendar" (.ics export) and Share.
- **Month-grouped agenda** — Upcoming and Past lists are grouped by Hijri month with All / Monthly / Other filter chips instead of four fixed-height columns.

### Internal / docs
- **`src/pages/Calendar.jsx`**
  - Month picker panel (`pickerOpen`/`pickerYear`) with Hijri min/max bounds, disabled out-of-range months and an active-month highlight; selections tracked as `calendar_nav` direction "pick".
  - Touch swipe handlers on the day grid (40px threshold, horizontal-dominant) for prev/next month.
  - Search index over all mapped occurrences (`searchIndex`) and upcoming-first ordering (`searchMatches`, capped at `SEARCH_LIMIT = 40`); Enter jumps to the first match, Escape clears. `goToOccurrence` switches the grid to the match's month and selects its day (`calendar_nav` direction "search").
  - The selected-day reset now keeps a selection that still belongs to the visible grid (so a search jump can select a day) and drops it when the grid changes away, instead of clearing on every view change.
  - Event detail sheet: `detail` occurrence state, Escape/backdrop close, all-day `.ics` builder (`icsDate`/`icsEscape`, exclusive DTEND, stable UID), Web Share with clipboard fallback.
  - Event cards are now real `<button>`s; `EventColumn` was replaced by the month-grouped `EventAgenda` (filter chips + per-filter 50-item past cap).
- **`src/utils/analytics.js`** — new `trackCalendarEvent(action, eventId)` (`calendar_event` with open/ics/share actions).
- **`src/config/strings/{en,hinglish}.json`** — new calendar strings: month picker + year labels, search placeholder/results, add-to-calendar, share, copied, all/filter labels.
- **`src/styles.css`** — month picker, search, agenda/filter-chip and detail-sheet styles; removed the old column/scroll styles.
- **`docs/components.md`** and **`docs/suggestions.md`** updated for the new Calendar behavior.
- **Version bump** — `5.18.0` → `5.19.0`; public changelogs (en/hinglish), DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.18.0 — 2026-12-15

### User-facing
- **Calendar page round-trip** — the month grid's event days are now tappable/clickable and expand the day's events below the grid; multi-day events show on every day they span; calendar labels/dates follow the selected language; the page no longer sticks on "Loading...", flashes "Not yet configured", or re-renders every minute.

### Internal / docs
- **`src/pages/Calendar.jsx`**
  - Consume `usePageContent`'s `error` and render a localized message instead of an endless loading state; default `content`/`title` when a language block is missing.
  - Guard the persisted `kqcmm_calendar_view` read/write against blocked `localStorage`.
  - Initialize the viewed month as soon as content loads (nearest configured month via `hijriViewFor`) and only render the grid empty state / Today bar once a view exists, removing the one-frame flash.
  - `goPrev`/`goNext` compute the target from `view` in the handler instead of mutating analytics inside a `setView` updater (StrictMode double-invoked it).
  - Days with events are `role="button"` cells (Enter/Space) that select a day; selection resets on month/view-mode change. Day cells carry `aria-label`s, dots are `aria-hidden`, and the Hijri/Gregorian toggles expose `aria-pressed`.
  - Weekday headers and the Gregorian month title come from `Intl` using a language→locale map (`en`/`hinglish`→`en-IN`/`urdu`→`ur`); event dates use the same locale instead of the browser default.
  - The 60s tick keeps the previous `today` object unless the civil date changed; `nextOccurrence`/`splitUpcomingPast` are memoized (hooks kept above the early return).
  - Countdown renders the full `inDays` template around the number ("in 5 days" instead of "5 days").
  - Strings loading is cancelled on language change and tolerates failure.
- **`src/utils/hijriCalendar.js`** — occurrences now carry `gregorianDays` (every covered civil date); new `occurrenceDays()` helper; `splitUpcomingPast` keeps a multi-day occurrence covering today out of the Past list; `hijriLabel` recognizes the app's `urdu` language code; removed unused month-index locals.
- **`src/config/strings/{en,hinglish}.json`** — new calendar strings: loading, load error, event, prev/next month, Hijri/Gregorian modes, events-on template, close.
- **`src/styles.css`** — calendar grid-day focus/selected styles and the selected-day event list. The `.cal-unavail*` styles for the "Not yet configured" details block remain in place even though the block was hidden at the user's request (see below).
- **Hidden "Not yet configured" section** — a details block listing unmappable occurrences (deduped by event + Hijri month) was implemented and then intentionally hidden in the same unreleased version at the user's request. `enumerateOccurrences` still returns the `available:false` records, the CSS remains, and `docs/components.md` records how to restore the UI; the implementation lives in commit `a7ab192` on `calendar-revamp`.
- **`scripts/test-hijri-calendar.mjs`** — 4 new assertions (multi-day `gregorianDays`, mid-span split behavior, Urdu label suffix). Calendar suite: 130 tests.
- **Version bump** — `5.17.0` → `5.18.0`, public changelogs (en/hinglish), DEVCHANGELOG, `package.json` and the About version card synchronized.

---

## 5.17.0 — 2026-09-02

### User-facing
- **Added new Dua** — *Khwaja, The Refuge of the Destitute* (*Ghareebon Ke Sahare, Khwaja*) added to `src/config/content/en/dua.json` and `src/config/content/hinglish/dua.json`.

### Internal / docs
- **CI / GitHub Pages workflow** — `.github/workflows/deploy.yml`: removed `sudo apt-get install chromium-browser` (which hung and failed due to Snap Store connection timeouts on Ubuntu runner images) and removed `PUPPETEER_SKIP_DOWNLOAD` / `PUPPETEER_EXECUTABLE_PATH`. Puppeteer now automatically downloads its tested Chrome binary during `npm ci`. Updated `docs/deployment.md` to reflect the self-contained workflow.
- **Version bump** — `5.16.1` → `5.17.0`, public and developer changelogs synchronized.

---

## 5.16.1 — 2026-08-10

### User-facing
- **Home tile icons now follow the theme accent** — `src/styles.css` `.quick-link .ql-icon` gains `color: var(--accent)`. Previously the tile icons inherited `--text` (near-black in light themes), so the theme visibly tinted the bottom nav but not the home tiles. Now every accent theme (Teal, Indigo, Gold, Amber, OLED, …) tints the tiles consistently with the active bottom-nav tab.
- **Reading font sizes bumped** — `src/context/FontContext.jsx` `fontSizes`: Small 14→16px, Medium 16→18px, Large 18→20px, X-Large 21→22px (X-Small 12px, XX-Large 24px unchanged).
- **Two home tiles re-iconed** — `src/config/home.json`: Duas tile `faHandsPraying`→`faMosque`, Khatm tile `faStarAndCrescent`→`faStar`.

### Internal / docs
- **`src/components/PwaSupport.jsx` + `src/App.jsx`** — `PwaSupport` now mounts **above** the splash gate so the service-worker registration (and therefore the update check) starts as soon as the site opens, during the splash, instead of only after the splash resolves at home. Toasts are gated on a new `ready` prop (false while the splash shows) so the offline banner / "updated" toast never cover the splash art. Also fixed a latent bug where the "✅ App updated" toast fired on **every** app mount (the `needRefresh`-effect ran with the initial `false` state) — now guarded by an `updatedOnce` ref so it only appears after a real update reload.
- **`src/styles.css`** — `.quick-link .ql-icon { font-size: 28px; color: var(--accent); }`; document the accent-tinted icon rule in `docs/styling.md` (*Theme-aware icons*).
- **Docs sync** — font-size tables corrected in `docs/styling.md` and `CLAUDE.md` (were still listing 14/16/18/21px).
- **Public changelog cleaned of dev-side content** — removed purely admin/internal entries from `src/config/content/{en,hinglish}/changelog.json`: the 5.16.0 "Unified Books & Pages Editor" entry and the 5.5.0 "Improved admin panel" entry (their user-facing content already lives in the corresponding dev entries; the removed versions no longer render on `/changelog`). Reworded 5.15.0 to drop the admin-panel mechanism, and stripped the admin-tooling bullets from 5.6.0 (Calendar editor) and 2.0.0 (Content Editor web UI). All of it remains in full in `docs/DEVCHANGELOG.md`.
- **Version bump** — `5.16.0` → `5.16.1`, changelogs (en/hinglish public + dev) synchronized.

---

## 5.16.0 — 2026-08-08

### User-facing
- **Books Editor unified with Pages Editor** in the Admin panel — books are now curated directly via the shared `ContentEditor` with dynamic language tabs (`English`, `Hinglish`, etc.), collapsible chapter management, chapter merging (`⊕`), cover color swatches, and live styled book previews.
- **Auto-expanding textareas** — text fields in the admin panel automatically expand and shrink with content, showing full paragraphs and multi-line text without internal scrollbars.

### Internal / docs
- **`scripts/admin/src/components/ContentEditor.jsx`** — unified editor handling both Pages and Books. Added support for collapsible chapter groups, cover color palette picker, boolean checkboxes, and chapter merge controls.
- **`scripts/admin/src/components/ui/AutoTextarea.jsx` (new)** — reusable auto-resizing textarea component driven by `useLayoutEffect` and `scrollHeight`.
- **`scripts/admin/src/components/BooksEditor.jsx`** — removed (replaced by `ContentEditor.jsx` integration in `App.jsx`).
- **`scripts/content-editor.mjs`** — `readBookMerged` dynamically serves translation templates for all active languages; `writeBookSplit` saves non-empty translations to disk without rigid chapter heading constraints.
- **Schema cleanup** — removed obsolete `isAuto` flag from books schema, import scripts, and admin logic.
- **Version bump** — `5.15.0` → `5.16.0`, docs and changelogs synchronized.

---

## 5.15.0 — 2026-08-08

### User-facing
- **Home page tiles are now editable** — the quick-link grid on `/` is no longer hardcoded. The admin panel's new **🏠 Home** tab lets you add, remove, reorder, and re-icon the tiles. Tile labels are **always auto-derived** from each target page's localized name (`strings.drawer[titleKey]`), so tiles stay translated automatically in every language with zero manual label editing.

### Internal / docs
- **`src/config/home.json` (new)** — the tiles config: `{ "tiles": [{ "pageId": "...", "icon": "fa..." }, ...] }`. Seeded with the 10 pre-existing quick links (`dua`, `hmk`, `sijrahNama`, `fatehaKhwani`, `khatm`, `salimPappa`, `roshni`, `abbajaan`, `calendar`, `about`). Statically imported by `Home.jsx` (same pattern as `navigation.json` → `SideDrawer`/`BottomNav`).
- **`src/pages/Home.jsx`** — the hardcoded `quickLinks` array is replaced by a map over `homeConfig.tiles`; each tile resolves its route via `routeForNavItem({ pageId })` and its label key via `pageById(tile.pageId)?.titleKey` (falling back to the pageId). Render JSX unchanged — `.quick-link` cards, `data-tour="home-links"` and `data-tour="home-link-*"` hooks intact.
- **`src/components/FontAwesome.jsx`** — `iconMap` grew with the tile icons: `faBookOpen`, `faStarAndCrescent`, `faUserTie`, `faHandHoldingHeart` (all free-solid).
- **Admin** — new **🏠 Home** tab (`HomeEditor.jsx`) mirroring `NavEditor`: reorderable tile rows (page dropdown from the route registry, FA icon picker restricted to icons present in the app's `iconMap` so tiles never render `?`, unknown-page warning tag, live preview strip), header Save + dirty status via `onStatusChange` + `useImperativeHandle`. New API: `GET/POST /api/home` (reads/writes `src/config/home.json`) and `GET /api/routes` (exposes `pageRoutes.json` so the editor's page dropdown includes non-content-file pages like `books`). `useApi.js` gains `getHome`/`saveHome`/`getRoutes`.
- Docs updated: `docs/scripts.md` (new `/api/home` + `/api/routes`), `docs/components.md` (HomeEditor + Home.jsx data source), `docs/architecture.md` route map note if present, `CLAUDE.md` tree, `README.md`, `MEMORY.md`. Version `5.14.0` → `5.15.0` (new feature), public changelog bumped en + hinglish.

---

## 5.14.0 — 2026-08-08

### User-facing
- **Four new warm-gradient themes** — **Gold** (warm gold header with a gradient sheen, deep-gold accent, cream page), **Silver** (steel-blue header, muted slate accent, light-grey page), **Beige** (taupe header, brown accent, warm sand page), and **Amber** (bright amber header with a gradient sheen, deep-amber accent, warm cream page) added to Settings. The theme picker now offers **12 themes** total (Light, Dark, Sepia, Green, Rose, Indigo, Teal, Gold, Silver, Beige, Amber, OLED; default remains Green).

### Internal / docs
- **`src/styles.css`**: four new `[data-theme]` blocks (gold, silver, beige, amber) defining the full 17-variable set each, including a new `--header-grad` (a `linear-gradient(...)`) used by the warm-gradient themes. `.app-header` background changed from `var(--bg-header)` to `var(--header-grad, var(--bg-header))` — the warm-gradient themes get the gradient sheen, every other theme falls back to its flat header color. The `--text-muted` variable (already present in the other themes) is now also defined on the four new blocks, keeping the theme comparison table in `docs/styling.md` uniform.
- **`src/context/ThemeContext.jsx`**: `themes` array grew 8 → 12; each new entry carries a `swatch: { bg, accent }` (taken from the theme's CSS variables) so the Settings picker shows matching circles. **Amber's** swatch accent is `#d97706` (matching `--accent`), and its header text is **dark** (`--header-text: #3d2f14`) — the only warm-gradient theme with dark header text, because its bright `#f59e0b` header needs it for contrast.
- Docs updated (`README.md`, `CLAUDE.md` theme table + tree, `MEMORY.md`, `docs/styling.md` theme count + comparison table + `--header-grad` behavior, `docs/components.md` ThemeContext table, `docs/new-developer-guide.md`); version `5.13.0` → `5.14.0` (new feature), public changelog bumped en + hinglish.

---

## 5.13.0 — 2026-08-06

### User-facing
- **Books section** — the written works of **Hajee Mahboob Kassim** are now readable in the app: a **Books index** (`/books`) with themed cover cards, and a dedicated **book reader** (`/books/:slug`) with **view modes** (list / slide, same as the rest of the app), chapters-as-cards reading, **QuickJump** chapter navigation, **reading progress** (persisted, with resume), and **share** (Web Share / copy link). 9 book JSON files are generated; the 3 legacy `.doc` works show as "coming soon" until converted (the registry `_index.json` controls their live vs coming-soon status, currently setting 2 as live and 10 as coming-soon).

### Internal / docs
- **Content model** — books live in `src/config/content/{en,hinglish}/books/`: `_index.json` is the book registry (slug, title, author, cover, description, status live/coming-soon, chapterCount); each `{slug}.json` holds `title`/`author`/`description`/`cover`/`chapters[]` where each chapter is `{ heading, paragraphs[] }`. Hinglish books have **no per-book file** — the loader falls back to `en/` when a file is missing.
- **Import pipeline** — `scripts/import-books.mjs` + `scripts/extract-pdf.py`:
  - `.docx` extracted via unzip → `word/document.xml` → `<w:t>` runs (native Node).
  - `.pdf` extracted via pymupdf (shells out to `python`, UTF-8 stdout; `maxBuffer` 64MB for large books).
  - **Auto-split** (v1): docx uses real heading detection (`isHeading`: short uppercase / known markers / colon / roman-numeral); pdfs chunk into ~800-word numbered sections (page-fragment noise filtered: page numbers, repeating headers/footers, TOC lines).
  - Emits en books + `_index.json` only — **no hinglish shell files** (empty `{}` shells trip a Vite dedup-chunk bug that breaks the glob loader's JSON import); idempotent.
- **Loader** — `src/config/content/index.js` glob widened `./*/*.json` → `./**/*.json` so nested `books/` files code-split correctly (without this the book JSONs were silently not bundled); `getContent` now falls back to `en/` for **empty** shells too, not just missing files.
- **Frontend** — `BooksIndex.jsx` (cover-card grid, live + coming-soon), `BookReader.jsx` (cover, header, chapters via `ContentView` list/slide + `QuickJump` chapter jump, IntersectionObserver-driven progress save, share, resume), `src/utils/bookProgress.js` (pure localStorage helpers). `ContentView` gained `showCounter` and `onIndexChange` props.
- **Routing** — `pageRoutes.json` adds `books` (`/books`) and `bookReader` (`/books/:slug`); `App.jsx` maps them; side drawer + Home quick-link added; `books` string in en/hinglish.
- **Prerender** — `scripts/prerender.mjs` expands `/books/:slug` into one static page per live book slug (reads `books/_index.json`).
- **Hydration fix** — `src/main.jsx` now always uses `createRoot`, never `hydrateRoot`. Every page loads its content async via `usePageContent`, so the client's first render is `Loading...` — mismatching the fully-rendered prerendered HTML and making React 18 hydration throw (#418/#423/#425). A clean `createRoot` render on top of the static HTML avoids the mismatch entirely; the prerendered markup is kept for SEO and simply replaced on boot.
- **Manifest fix** — removed the manual `<link rel="manifest">` from `index.html` (dev was double-basing to `/kqcmm-web/kqcmm-web/manifest.json`) and the stale `public/manifest.json`. The PWA plugin now owns manifest injection via `devOptions.enabled` + `webManifestUrl: /kqcmm-web/manifest.webmanifest`; `start_url` corrected to `/kqcmm-web/`. Single manifest link verified in dev and build.
- **Admin** — new **📚 Books** tab (`BooksEditor.jsx`): book list, editable title/author/cover/description, chapter reorder/merge/delete/rename, per-chapter paragraph editing, header Save + dirty status. API: `GET/POST /api/books`, `GET/POST /api/books/:slug` in `content-editor.mjs` with chapter validation.
- Docs: new `docs/books.md` (full design reference), `docs/index.md` + `README.md` linked, `docs/components.md`/`docs/scripts.md`/`CLAUDE.md` updated (in progress).
- Version `5.12.1` → `5.13.0` (new feature), public changelog bumped en + hinglish.
- **CI tooling** — `.github/workflows/deploy.yml` actions bumped to Node-20-native majors: `actions/checkout@v4 → v7`, `actions/setup-node@v4 → v7`, `actions/upload-pages-artifact@v3 → v5`, `actions/deploy-pages@v4 → v5`. The previous majors targeted Node.js 20 and were being force-run on Node 24, emitting deprecation warnings on every deploy; the new majors run natively on Node 24 and clear the warning. No user-visible change — **no public version bump** (stayed `5.13.0`).

---

## Dev (unreleased) — split-language content migration

> **No public version bump** — this is a pure internal refactor with no user-visible
> change (identical UI, content, and routes). Recorded here for the complete history;
> the public changelog was intentionally NOT bumped.

### Internal / docs
- **Calendar perf refactors** (no user-visible change, recorded here):
  - `src/pages/Calendar.jsx`: `eventByOrd` (day→occurrences index) and the month `grid` are now `useMemo`-derived. The grid memo maps each cell to a **fresh** object with its `events` — it no longer mutates the `buildMonthGrid` return (avoids corrupting cached state if the builder ever returns a shared grid). `available` sort comparator already returns `0` on ties.
  - `src/utils/hijriCalendar.js` `enumerateOccurrences`: pre-indexes `monthStarts` by Hijri month (`startsByMonth`) so `hijri-fixed` events look up only their own month's slots instead of scanning all slots; `hijri-monthly` still walks every slot. Behavior identical to the old loop (the map holds the same `{ms, nextMs}` pairs the old scan iterated); the last-configured-month handling is unchanged.
  - Docs updated (`docs/components.md` Calendar data/logic + `enumerateOccurrences` row).
- **Content split per language folder.** Moved `src/config/content/*.json` (flat,
  all-languages-in-one-file) → `src/config/content/{en,hinglish}/*.json` (one folder
  per live language, one file per page). Shared top-level metadata (`quickJump`,
  `schemaVersion`) stays at the top of each file; only that language's content lives
  under its key. One-shot `scripts/migrate-to-split-languages.mjs` performed the split
  (kept for the record; re-running errors since the flat files are gone).
- **New dynamic loader.** `src/config/content/index.js` now exposes
  `usePageContent(lang, file)` — a `import.meta.glob('./*/*.json')` loader that
  code-splits per language and falls back to `en/` when a page is missing in the active
  language. All 12 page components + HijriStrip + GenericContentPage + Layout now
  async-load content and render a `Loading...` state (no module-scope JSON imports).
  `hasContent(lang, file)` / `getContent(lang, file)` gained the language parameter.
- **Calendar special case.** `en/calendar.json` is the source of truth: `monthStarts`,
  its own `monthNames`/`monthNamesShort`, and `events` carrying a `translations`
  `{lang: {label, description}}` map. `hinglish/calendar.json` has inline Hinglish
  `label`/`description` per event. Admin Calendar editor flattens/rebuilds both via
  `mergeCalendarData` / `writeCalendarSplit` in `scripts/content-editor.mjs`.
- **Admin across languages.** `listPages` reads from `en/`; add/remove-language copies
  into every language folder; `page-rename.mjs` walks `getActiveLanguageDirs()` and
  moves the file in each, transactionally with rollback, keeping the old route as an
  alias. `generate-calendar-events.mjs` writes both en + hinglish calendar files.
- **Hydration gated to production** (`import.meta.env.PROD`) in `main.jsx` — local dev
  uses `createRoot` to avoid hydration mismatch on dynamic/localStorage content.
- **`hijriLabel`** gained a `lang` parameter (Urdu/Arabic year suffix `ھ`); all call
  sites (HijriStrip, Calendar) pass it.
- **Tests sandboxed.** `page-rename.mjs` exposes `overridePaths()` / `restorePaths()`;
  `test-page-rename.mjs` now writes to an `fs.mkdtempSync` temp dir instead of the repo
  — the old runs had left `apply-test-*` artifacts in `src/config/content/` that got
  bundled into production. Leftover artifacts deleted.
- Docs updated (`docs/content.md`, `docs/architecture.md` data flow, `CLAUDE.md` tree +
  content architecture, `README.md`, `MEMORY.md`, `docs/components.md`, `docs/scripts.md`,
  `docs/new-developer-guide.md`) for the split-language structure.

---

## 5.12.1 — 2026-08-05

### User-facing
- **Fixed: today's events no longer appear twice** — an event happening today was shown both in the new "Today's Events" section *and* again at the top of "Upcoming Events". Today's events now appear only in the Today's Events section.

### Internal / docs
- **`src/utils/hijriCalendar.js` `splitUpcomingPast`**: the upcoming boundary changed from `>= today` to `> today` (and the docstring updated), so events mapped to today are excluded from the upcoming list. Today's events already live in their own section on the Calendar page (`todayEvents` in `src/pages/Calendar.jsx`).
- **New tests** in `scripts/test-hijri-calendar.mjs` — a today-dated fixed event must be excluded from *both* the upcoming and past lists, while a strictly-future event stays in upcoming. Test count 123 → 126.
- Public changelog (en + hinglish) 5.12.1 entry; version 5.12.0 → 5.12.1 (bug-fix patch).

---

## 5.12.0 — 2026-08-05

### User-facing
- **Three new themes** — **Indigo** (deep indigo header, violet accent, light lavender page), **Teal** (deep teal header, teal accent, mint page), and **OLED** (true-black `#000000` page/cards, emerald accent — saves battery on OLED screens).
- **Theme swatches in Settings** — the theme picker now shows colored circle swatches (page background + accent dot, with the theme name beneath) instead of text buttons, so themes are recognizable at a glance.

### Internal / docs
- **`src/context/ThemeContext.jsx`**: `themes` array grew 5 → 8; each entry now carries `swatch: { bg, accent }` (taken from the theme's CSS variables) used by the Settings picker. 8 themes total (light, dark, sepia, green, rose, indigo, teal, oled). `ThemeProvider` also now **validates the stored theme against known ids** — a stale/garbage `kqcmm_theme` value (e.g. from a removed theme) falls back to `green` instead of setting an unknown `data-theme` with no CSS block, which previously rendered an unstyled page with no matching swatch selected.
- **`src/styles.css`**: three new `[data-theme]` blocks (indigo, teal, oled) defining the full 16-variable set each — all old themes' variables are covered, and the app's `--bg`-driven surfaces (body, shell) respond to OLED `#000000` automatically. Contrast verified: all new text/bg pairs ≥ 12:1; header-text on header ≥ 6.6:1; muted text on page ≥ 4.2:1 (consistent with existing light theme's muted legibility).
- **`src/components/SettingsPopup.jsx`**: `OptionRow` auto-detects swatch options via `options.some(opt => opt.swatch)` — theme row renders circular two-tone swatches with labels + `aria-pressed`/`aria-label`; all other rows (language/font/size) keep text buttons.
- Docs updated (`README.md`, `CLAUDE.md` theme table + tree, `MEMORY.md`, `docs/styling.md` theme system + comparison table + new "Theme Swatches" section + "Adding a New Theme" step, `docs/components.md` ThemeContext + SettingsPopup tables, `docs/architecture.md` settings diagram, `docs/new-developer-guide.md`); version 5.11.0 → 5.12.0, public changelog bumped (new feature) in en + hinglish.

---

## 5.11.0 — 2026-08-05

### User-facing
- **First-run onboarding walkthrough** — a friendly guided tour greets new visitors on the Home page. It offers a language chooser (English/Hinglish) when no language is saved, spotlights the home cards, demonstrates reading in slide mode with the counter, and guides the user through the menu, settings, and the Hijri date strip. The user drives every step (real guided taps on actual controls); Skip / Esc / Close dismiss it, and **Replay walkthrough** (top of the Settings popup) runs the full demonstration from any route. When the tour finishes, it returns the user to the Home page.

### Internal / docs
- **New `src/components/OnboardingTour.jsx`** — portal-based overlay (`createPortal` to `document.body`) with spotlight highlighting, guided-tap and route-choice step types, `inert`-based modal shell (with live pointer-transparent exceptions for guided taps), Tab focus trap, Esc to skip, focus restore to opener, and automatic drawer/settings close as steps move off those controls. Mounted in `Layout.jsx`; step plan captured per-run (`startPathRef`) so navigation never reorders it. **Finish** (`finish`), because the final `route-choice` step ends off Home, navigates back to `/` (`navigate('/')`) when the current path isn't Home.
- **New `src/utils/onboarding.js`** (pure helpers): versioned record `kqcmm_onboarding_v1` (`version:1, status:'completed'|'skipped'`, plus `completedAt`); storage-failure tolerance; `shouldStartOnboarding` (auto-run only with no record); `needsLanguageChoice` (no saved `kqcmm_lang`); deep-link-aware `onboardingStepsForPath` (Home = 18 steps, deep link = 5 shell steps); frozen `ONBOARDING_TARGETS` map of `data-tour` hooks shared by tests and UI.
- **`data-tour` hooks added** — BottomNav (`bottom-nav`, per-item `bottom-nav-<pageId>`, `bottom-home`), Home quick links (`home-links`, `home-link-<labelKey>`), Layout header (`header-menu`, `header-settings`, `header-share`), HijriStrip (`hijri-strip`), ContentView counter (`counter`, `counter-inc/dec/reset`) and slide nav (`slide-nav`, `slide-first/prev/next/last`); aria-labels added on the previously text-only ±/↺/nav buttons.
- **`ViewContext.jsx`**: added `setViewMode(mode, { track })` (persists + optional GA4 `select_view_mode`); OnboardingTour forces slide mode for the demonstration and restores the user's original value via `import.meta`-free `setViewMode`/`restoreViewMode`.
- **`SettingsPopup.jsx`**: optional `onReplayTour` prop renders a "Replay walkthrough" button at the **top** of the popup body (above Language); adds a `settings-open` class on `<body>` while open.
- **Analytics** (`src/utils/analytics.js`): `onboarding_start{source}`, `onboarding_step{step_id, step_index}`, `onboarding_complete`, `onboarding_skip{reason}`.
- **Strings**: `onboarding` block (lang safe, titles/bodies per step, `progress` "Step {current} of {total}", Next/Back/Skip/Finish/Replay) added to en + hinglish.
- **Styles** (`src/styles.css`): `.tour-*` classes (backdrop, spotlight, panel, buttons, lang chooser) at `z-index` 1000–1002 (above header/drawer/settings, below splash/PWA toasts).
- **Prerender** (`scripts/prerender.mjs`): seeds `kqcmm_onboarding_v1` as completed so the static HTML never captures the tour overlay, plus a smoke-check warning if the tour still appears in output.
- **New test** `scripts/test-onboarding.mjs` (pure, fake-storage; validates record parse, start/skip gate, step counts & target/order for home vs deep-link) — wired into `npm test`.
- Docs updated (`docs/components.md` new OnboardingTour section + Layout/ViewContext/SettingsPopup, CLAUDE.md project tree, README); version 5.10.1 → 5.11.0, public changelog bumped (new feature).

---

## 5.10.1 — 2026-08-04

### User-facing
- **Today's Events section on the calendar** — when events fall on today, all of them are listed (split into Monthly | Other columns, same as Upcoming/Past); otherwise the previous next-event countdown strip shows.
- **Fixed: bottom nav / counter bar gap** — the fixed counter and slide bars sat ~8px above the nav on devices with an 8px safe-area inset, and the nav itself was shifted 8px past the viewport bottom (UA body margin).
- **Fixed: Hijri grid month navigation** — the min/max nav bounds compared month keys as strings ("1447-11" < "1447-3"), disabling the prev arrow at 1447-12 so the first configured month was unreachable. Now a numeric key (year×100 + month).
- **Fixed: event list scroll jump** — the calendar's event list columns snapped to top mid-scroll because the sort comparator never returned 0 for equal dates and the occurrence lists were recomputed each render (60s today tick). Memoized + stable comparator.

### Internal / docs
- **Calendar.jsx**: `useMemo` on `occurrences`/`todayEvents`/`available`; stable sort (0 for equal, tie-break by `id`); consolidated duplicate `isMonthly`.
- **Layout geometry fixes** (`BottomNav.jsx`, `styles.css`): `--bottom-nav-height` now published as `window.innerHeight − nav.getBoundingClientRect().top` via a ResizeObserver (absorbs safe-area automatically); explicit `body { margin: 0 }`; `min-height: 0` on `.main-content`; `.bottom-nav { height: auto }` (the var must not drive the nav's own height — feedback loop).
- **Strings**: `calendar.todayEvents` added to en/hinglish.
- Docs updated (`docs/components.md`): Today's Events section, memoization/scroll-stability note.

---

## 5.10.0 — 2026-08-03

### User-facing
- **Islamic calendar ships 2,350 Blessed Days events** — Urs (passing) dates of Sufi awliya and scholars, plus birthdays and special nights, across all 12 Hijri months. Imported from the recovered thesunniway dataset via a deterministic generator (`npm run calendar:gen`); kept as individual `hijri-fixed` events alongside the original 14 admin-managed events (2,364 total).
- **New Rose theme** in Settings (Light/Dark/Sepia/Green/Rose).
- **Two more font sizes** — X-Small (12px) and XX-Large (24px), six sizes total.
- **Capped event dots** — calendar grid cells (max 3 dots + `+N`) and the Hijri strip (dot cluster, no event text) stay compact on busy dates.
- **Removed "Not yet configured" section** — unplaceable events are no longer listed as chips.

### Internal / docs
- **Day-30 rule changed** (`src/utils/hijriCalendar.js` `mapFixedEventToMonth`): day-30 events now default to valid — every month is treated as 30 days until a next-month boundary is set; once set, only the proven length renders (29-day months exclude day 30; the last boundary-less month keeps day 30).
- **Hijri grid bug fixed** (`buildMonthGrid`): grid hardcoded 30 cells, so a 29-day month rendered a phantom "30 Muharram" (= actually 1 Safar). Grid now caps at the proven length (fallback 30 only without a boundary), matching the Gregorian view.
- **New generator** `scripts/generate-calendar-events.mjs` (`npm run calendar:gen`) + committed source `scripts/data/events_merged.json` (2,350 records, filesystem-only, never Vite-bundled). Deterministic + idempotent: preserves existing events, id `thesunniway-<id>`, label = englishName + suffix, description = event type + wisal year, no translations.
- **Theme/font counts updated repo-wide** — 5 themes (Light/Dark/Sepia/Green/Rose), 6 font sizes (12–24px); docs (README, CLAUDE.md, `docs/styling.md`, `docs/components.md`, `docs/architecture.md`, `docs/new-developer-guide.md`, `docs/hijri-calendar-plan.md`, `docs/content.md`, `docs/scripts.md`) refreshed; `docs/hijri-calendar-plan.md` test count 46→123.

---

## 5.9.0 — 2026-08-03 (analytics)

### Internal / docs
- **Google Analytics 4 tracking added** (`index.html` gtag snippet + `src/utils/analytics.js`).
  - No public changelog/version bump — invisible to end users.
  - To activate: replace the `G-XXXXXXX` placeholder Measurement ID with the real GA4 property ID in `index.html`.
  - SPA page views tracked in `Layout.jsx` via `useLocation` (basename stripped). Custom events: `select_language`, `select_theme`, `select_view_mode`, `counter_use` (ContentView), `slide_view` (slide nav), `splash_skip`, `pwa_install` (appinstalled).
  - `gtag()` is a safe no-op until the ID is configured; never breaks the app.
- **GA4 error tracking** — `src/utils/analytics.js` adds `initErrorTracking()` (called in `main.jsx`) wiring global `error` / `unhandledrejection` to GA4 `exception` events. GA-script errors are skipped. No public bump.
- **More granular GA4 events** — `share_used` (Layout share), `quick_jump_open`/`quick_jump_select` (QuickJump, new `page` prop at its 4 call sites: Dua/FatehaKhwani/Khatm/Roshni), `adjust_font_size`/`select_font_family` (FontContext), `calendar_nav`/`calendar_toggle` (Calendar prev/next/today + Hijri↔Gregorian switch).
- **New docs** — `docs/ga4-setup.md` (GA console steps for conversions, own-traffic IP exclusion, custom dimensions + dashboard, enhanced measurement); linked from README, docs/index.md, docs/analytics.md, `analytics.md` events table + error tracking section updated. Internal — no public changelog/version bump.

---

## 5.9.0 — 2026-08-01

### User-facing
- Calendar event lists grouped into **Monthly** and **Other** sections, shown side by side (Upcoming and Past both always visible).
- Each Monthly/Other list **scrolls internally** within a fixed height — the page no longer grows endlessly with recurring events.
- Two-column layout **stacks to a single column on mobile** (<640px).

### Internal / docs
- **Custom pages now render publicly.** Admin-created/duplicated pages are registered in `pageRoutes.json` as `{ custom: true, renderer: 'generic' }` with a stable `custom-…` id, routed by `GenericContentPage.jsx`, and rendered by `GenericContentRenderer.jsx`. Supports `sections`/`duas`/`items`/`verses`/`lineage`/`paragraphs`, Fateha `|||`+`::` master-child blocks, and safe plain-text rendering of unknown fields (no raw HTML). Create/duplicate/delete/rename are transactional on content + registry (+ nav for delete). Deleting removes nav refs by `pageId`. NavEditor gained a page-picker and per-row `pageId` editing. Locale fallback lives in `src/config/content/locale.js` (requested → en → first, `quickJump` excluded). Prerender includes custom routes automatically. **Not a user-facing public change** — no version bump in `changelog.json`.
- Docs expanded for the custom-pages feature: `docs/components.md` documents `GenericContentPage`/`GenericContentRenderer`/`genericContent.js` (supported shapes, safety rules, bounds); `docs/content.md` adds a **Custom Pages** section (registry entry shape, active-languages-only templates via `generateTemplate`+`activeLanguages`, transactional CRUD, build-time glob) and nav `pageId`/`routeForNavItem` resolution; `docs/deployment.md` and `README.md` note routes are registry-driven. Docs-only — no public changelog/version bump.
- Admin panel: added ✏️ **Rename** for fixed pages (slug + route). Renames the content JSON file, updates the public route in the page-route registry, and keeps the old route as a redirect alias so existing links keep working. **Not a user-facing public change** — no version bump in `changelog.json`.
- New `src/config/pageRoutes.json` registry: stable `id`, `component`, `contentFile`, `route`, `titleKey`, `renamable`, `aliases`. `App.jsx` renders routes from it and adds `<Navigate>` redirects for aliases; `Layout.jsx` title map, `Home.jsx` quick links, `SideDrawer`/`BottomNav`, `HijriStrip`, and `SeoHead` paths all resolve routes from it.
- New content loader `src/config/content/index.js` (Vite eager glob) — fixed page components load content by basename instead of direct JSON imports, so a rename no longer breaks source imports.
- `navigation.json` entries gained a stable `pageId` (kept `to`/`key`/`icon` for NavEditor compatibility); nav components prefer the registry route.
- `scripts/page-rename.mjs`: shared `validateSlug` / `buildRename` / `applyRename` with atomic writes + rollback; CLI `node scripts/page-rename.mjs <pageId> <newSlug> [--dry-run]`.
- `scripts/content-editor.mjs`: new `POST /api/page/rename`; generic page GET/POST/DELETE/duplicate/create routes now validate names server-side (path-traversal hardening); `/api/pages` returns `pageId`/`route`/`canRename`.
- `scripts/prerender.mjs`: route list derived from the registry (canonical + aliases).
- New tests `scripts/test-page-rename.mjs` (slug validation, collision/reserved, rename-back, rollback); wired into `npm test`.
- `Calendar.jsx`: event lists split into monthly vs other (rule-based), `EventColumn` renders each as a scrollable vertical column; removed the earlier horizontal-strip/tab approach.
- `styles.css`: `.cal-col-grid`, `.cal-col`, `.cal-ev-scroll` + a `@media (max-width: 640px)` stack rule.
- Admin Translate page fixes (`LanguageEditor.jsx`): language list now derived from `/api/strings` (not object-key guessing — calendar's `monthNames`/`monthNamesShort` were showing as fake languages); removed detection race and hardcoded lang defaults; empty arrays show `[empty]` not `0/0`.
- `docs/scripts.md`: documented the translation-% formula (`countFields` in `LanguageEditor.jsx`, `CONTENT_KEYS` list) — raw fill, not translation parity. No public version bump (admin-internal only).
- `index.html`: removed the browser favicon link. PWA manifest icons (install app) kept.
- `strings` (en/hinglish): Monthly / Other Events labels.
- Docs updated (CLAUDE.md, docs/architecture.md, docs/scripts.md, docs/seo.md, docs/content.md, docs/components.md); version 5.8.0 → 5.9.0.

---

## 5.8.0 — 2026-08-01

### User-facing
- Tap the Hijri date strip (top of every page) to open the Islamic Calendar.
- Calendar events can repeat every month on a chosen Hijri date (`hijri-monthly` rule).
- Past calendar events listed newest-first (descending).

### Internal / docs
- `hijri-monthly` event rule: validator + enumeration (incl. last-configured-month pass); admin "Monthly" rule option.
- Past-list dedup fix: monthly events now show every past occurrence; extracted `splitUpcomingPast` (pure) returning past events descending.
- Admin: header save button + live saved/unsaved status across Calendar/Strings/Nav/Settings (forwardRef + onStatusChange); `useApi` memoized to stop edits being wiped by re-renders; hooks-order + TDZ bugs fixed.
- Admin: month-starts editor rebuilt as a compact free-form add/remove/sort table (scales to 100+ months).
- Clickable `HijriStrip` navigates to `/calendar`.
- Docs updated (components.md, content.md, CLAUDE.md, README.md, DEVCHANGELOG); version 5.7.0 → 5.8.0.

---

## 5.7.0 — 2026-08-01

### User-facing
- Calendar page rebuilt as a navigable month grid — switch between Hijri and Gregorian views, browse months, event days marked.
- Today's Hijri + Gregorian date shown in a thin strip below the header on every page (new `HijriStrip` component).
- Calendar view mode (Hijri/Gregorian) persisted in localStorage.
- 3-letter Hijri month abbreviations in compact grid spots.

### Internal / docs
- `buildMonthGrid` refactored to take an explicit target `{year, month}`; added `buildGregorianMonthGrid`, `hijriMonthOf`, `gregorianMonthOf`.
- Calendar CSS converted to em-based sizing so it inherits the app font-size setting.
- Contrast fix: accent-background elements use white text.
- Docs updated (components.md, content.md, CLAUDE.md, README.md); version 5.6.0 → 5.7.0.

---

## 5.6.0 — 2026-08-01

### User-facing
- Hijri Calendar: today's Islamic date, upcoming event countdown, events mapped automatically.
- Monthly recurring events — repeat on the same Hijri date every month (`hijri-monthly` rule).
- Admin panel: dedicated Calendar editor to set each Hijri month's start date and manage shared events.

### Internal / docs
- New `schemaVersion: 1` in `calendar.json`: top-level `monthStarts` (37 slots) + shared `events` + `monthNames`.
- New `src/utils/hijriCalendar.js`: DST-safe date arithmetic, `gregorianToHijri`, `enumerateOccurrences`, `nextOccurrence`, `validateCalendarConfig`, `splitUpcomingPast`.
- `hijri-monthly` rule: validation + enumeration incl. last-configured-month pass.
- Past-list dedup bug fix — monthly events now show every past occurrence.
- Admin: `/api/calendar` GET/POST with server-side validation; `calendar.json` hidden from generic Pages editor.
- Tooling: `fetch-content.mjs` / `translate-content.mjs` skip calendar (admin-managed).
- 95 unit tests (`npm test`); docs updated; version 5.5.0 → 5.6.0.

---

## 5.5.0 — 2026-07-29

### User-facing
- Improved admin panel: manage languages, translation status, navigation, and page content more easily.

### Internal / docs
- Admin panel features: language add/remove across all pages+strings, clickable translation %, reusable Modal, responsive sidebar, type-aware content editor, visual nav editor, global search.
- Sijrah Nama fixed to use ContentView with slide mode.
- `quickJump` moved from per-language to a shared top-level list; labels derived from source items.
- CI: docs-only pushes skip the GitHub Pages deploy (`paths-ignore`), `workflow_dispatch` + `concurrency` added.
- Doc-drift audit: Urdu marked "planned" (not live), corrected stale counts.
- `update-docs` skill now runs a drift audit every time.

---

## 5.4.0 — 2026-07-26

### User-facing
- Improved swipe sensitivity in slide mode — accidental touches no longer trigger navigation.
- Updated Roshni and Dua icons.

### Internal / docs
- Icons: Roshni `faFire → faLightbulb`, Dua `faHandsPraying → faMosque`.
- Swipe logic: higher threshold, ignores vertical scroll.

---

## 5.3.0 — 2026-07-24

### User-facing
- App auto-updates silently on deploy — no more refresh prompt.
- Urdu fonts now load properly from Google Fonts.

### Internal / docs
- Windows-compatible build script (`fs.copyFileSync` instead of `cp`).
- Cleaned up duplicate string files.
- Added 7 new suggestions (27 total), reorganized categories.

---

## 5.2.0 — 2026-07-23

### User-facing
- Swipe navigation (left/right) in slide mode.
- Install App button in bottom navigation.
- New About page with version info.
- New Changelog page.

### Internal / docs
- Added Suggestions document with future ideas.

---

## 5.1.0 — 2026-07-22

### User-facing
- Full SEO: unique titles and descriptions per page, social sharing previews.

### Internal / docs
- Open Graph + Twitter Card meta tags per page.
- OG image for social sharing.
- Fixed asset paths for direct sub-page access.

---

## 5.0.0 — 2026-07-22

### User-facing
- Full offline support — the app works without an internet connection.
- Installable as an app (PWA) with proper icons.
- Splash screen now skips on repeat visits.

### Internal / docs
- Service Worker with full offline caching; PWA manifest.

---

## 4.0.0 — 2026-07-22

### User-facing
- Faster page loads with pre-rendered content.
- New home page quick links (Roshni, Abbajaan).

### Internal / docs
- Pre-rendering for SEO performance.
- Counter bar width fix for desktop.

---

## 3.0.0 — 2026-07-21

### User-facing
- QuickJump navigation — jump to key sections of long pages.
- Khatm and Fateha Khwani content completed.

### Internal / docs
- All content fully translated (English, Hinglish, Urdu).
- `quickJump` introduced.

---

## 2.0.0 — 2026-07-20

### User-facing
- Content Editor web UI (`npm run edit`) — edit content without touching files.
- Master-child card layout for Fateha Khwani.
- Icons throughout the app.

### Internal / docs
- FontAwesome centralized icon component.

---

## 1.0.0 — 2026-07-10

### User-facing
- Initial release with all pages.
- 4 themes (Light, Dark, Sepia, Green).
- 3 languages (English, Hinglish, Urdu).
- 17 fonts with 4 sizes.
- List and Slide view modes.
- Splash screen.

### Internal / docs
- Initial codebase; content JSON structure.
