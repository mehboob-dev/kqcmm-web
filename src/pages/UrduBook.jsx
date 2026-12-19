import SeoHead from '../components/SeoHead'
import { routeForPage } from '../config/pageRoutes'
import driveBooks from '../config/driveBooks.json'

/**
 * Turn a Google Drive share link (or a bare file ID) into an embeddable
 * preview URL. Returns '' for non-Drive values so the caller can decide.
 *   https://drive.google.com/file/d/<ID>/view?usp=sharing  → …/file/d/<ID>/preview
 *   https://drive.google.com/open?id=<ID>                  → …/file/d/<ID>/preview
 */
export function drivePreviewUrl(url) {
  if (!url) return ''
  const m =
    url.match(/\/file\/d\/([^/?#]+)/) ||
    url.match(/[?&]id=([^&#]+)/)
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`
  if (/^[\w-]{20,}$/.test(url)) return `https://drive.google.com/file/d/${url}/preview`
  return ''
}

/**
 * Urdu Book — shows the Urdu Book PDF hosted on Google Drive inside the app.
 * The URL is configured in src/config/driveBooks.json. There is no download or
 * open-externally link in the app UI; the Drive file itself should have
 * "viewers can download" disabled in its sharing settings.
 */
export default function UrduBook() {
  const raw = driveBooks.urduBook?.url || ''
  const driveUrl = drivePreviewUrl(raw)
  const src = driveUrl || (/^https?:\/\//i.test(raw) ? raw : '')

  return (
    <div className="content-page" style={{ paddingBottom: 0 }}>
      <SeoHead
        title="Urdu Book"
        path={routeForPage('urduBook')}
        description="Read the Urdu Book inside the KQCMM app."
      />
      <h2 className="page-title">Urdu Book</h2>
      {src ? (
        <iframe
          src={src}
          title="Urdu Book"
          loading="lazy"
          allow="autoplay; fullscreen"
          style={{
            width: '100%',
            height: 'calc(100dvh - 230px)',
            minHeight: 420,
            border: '1px solid var(--border)',
            borderRadius: 12,
            background: 'var(--bg-card)',
          }}
        />
      ) : (
        <div className="card">
          <div className="card-text">The Urdu Book will be available here soon.</div>
        </div>
      )}
    </div>
  )
}
