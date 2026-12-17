import SeoHead from '../components/SeoHead'
import { Link, useOutletContext } from 'react-router-dom'
import Icon from '../components/FontAwesome'
import homeConfig from '../config/home.json'
import { pageById, routeForNavItem } from '../config/pageRoutes'

// Home page tiles are driven by src/config/home.json — editable from the admin
// panel (🏠 Home tab). Each tile references a registry pageId + a FontAwesome
// icon name; the label is derived per language from the page's titleKey in
// strings.drawer (so labels stay translated automatically).
const homePageRoutes = (homeConfig.tiles || []).map(tile => {
  const page = pageById(tile.pageId)
  return {
    to: routeForNavItem({ pageId: tile.pageId }),
    icon: tile.icon,
    labelKey: page?.titleKey || tile.pageId,
  }
})

/**
 * Geometric wallpaper for the hero's emblem panel: a repeating eight-pointed
 * star (two overlapping squares) with a ring and corner joints. `currentColor`
 * keeps it themed; the parent sets the colour and opacity.
 */
function HeroPattern() {
  return (
    <svg className="home-hero-pattern" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="home-geo" width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="18" y="18" width="36" height="36" />
            <rect x="18" y="18" width="36" height="36" transform="rotate(45 36 36)" />
            <circle cx="36" cy="36" r="5" />
            <path d="M36 0 V10 M36 62 V72 M0 36 H10 M62 36 H72" />
            <path d="M0 0 L10 10 M72 0 L62 10 M0 72 L10 62 M72 72 L62 62" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#home-geo)" />
    </svg>
  )
}

export default function Home() {
  const { strings } = useOutletContext()

  return (
    <>
      <SeoHead title="Home" path="" description="Khanqahe Qadriyah Chishtiya Musharrafiya Mahboobiya — Spiritual platform for followers of the Chishti Sufi order. Duas, khatm, fateha, kalam, sijrah nama and more." />
      <div className="home-container content-page">
        <section className="home-hero">
          <div className="home-hero-media">
            <HeroPattern />
            <div className="home-hero-figure">
              <img src={import.meta.env.BASE_URL + 'logo.png'} alt="KQCMM" className="home-hero-logo" />
            </div>
          </div>
          <div className="home-hero-body">
            <div className="home-hero-heading">
              <h1 className="home-title">KQCMM</h1>
              <p className="home-subtitle">{strings.tagline}</p>
            </div>
            <div className="home-ornament-row">
              <svg className="home-ornament" viewBox="0 0 220 12" aria-hidden="true" focusable="false">
                <g fill="none" stroke="currentColor" strokeWidth="1">
                  <path d="M0 6 H88" />
                  <path d="M132 6 H220" />
                  <path d="M88 6 L99 1 L110 6 L99 11 Z" />
                  <path d="M132 6 L121 1 L110 6 L121 11 Z" />
                  <circle cx="110" cy="6" r="2.2" />
                </g>
              </svg>
            </div>
            <p className="home-desc">{strings.home.welcome}</p>
          </div>
        </section>
        <div className="home-quick-links" data-tour="home-links">
          {homePageRoutes.map((link) => {
            const label = strings.drawer[link.labelKey] || link.labelKey
            return (
              <Link
                key={link.to}
                to={link.to}
                className="quick-link"
                data-tour={`home-link-${link.labelKey}`}
              >
                <span className="ql-icon"><Icon name={link.icon} /></span>
                <span className="ql-label">{label}</span>
              </Link>
            )
          })}
        </div>
      </div>
    </>
  )
}
