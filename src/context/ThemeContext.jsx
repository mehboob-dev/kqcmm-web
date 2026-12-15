import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { trackTheme } from '../utils/analytics'

// `swatch` is the two-tone preview shown in the Settings picker circle:
// `bg` is the theme's page background (so Light/Oled read instantly), and
// `accent` is the theme's accent dot. Taken from each theme's CSS variables
// so the choices match what you get.
const themes = [
  { id: 'light', label: 'Light', swatch: { bg: '#f5f5f5', accent: '#4a6cf7' } },
  { id: 'dark', label: 'Dark', swatch: { bg: '#0f0f1a', accent: '#7c5cfc' } },
  { id: 'sepia', label: 'Sepia', swatch: { bg: '#faf0e6', accent: '#b8860b' } },
  { id: 'green', label: 'Green', swatch: { bg: '#e8f5e9', accent: '#2e7d32' } },
  { id: 'rose', label: 'Rose', swatch: { bg: '#fdf0f2', accent: '#c2185b' } },
  { id: 'indigo', label: 'Indigo', swatch: { bg: '#eef1fb', accent: '#4f3fd1' } },
  { id: 'teal', label: 'Teal', swatch: { bg: '#e6f5f2', accent: '#0f766e' } },
  { id: 'gold', label: 'Gold', swatch: { bg: '#faf3dc', accent: '#9a7000' } },
  { id: 'silver', label: 'Silver', swatch: { bg: '#eef0f4', accent: '#5d6a7e' } },
  { id: 'beige', label: 'Beige', swatch: { bg: '#f4eddd', accent: '#a17a4a' } },
  { id: 'amber', label: 'Amber', swatch: { bg: '#fdf3e3', accent: '#d97706' } },
  { id: 'oled', label: 'OLED', swatch: { bg: '#000000', accent: '#10b981' } },
]

// Auto mode keeps the current theme for five minutes, then switches to a
// random other one. Stored as "auto" so the rotation resumes after a reload.
export const AUTO_THEME = 'auto'
export const AUTO_THEME_INTERVAL = 5 * 60 * 1000

function randomThemeId(exclude) {
  const pool = themes.filter(t => t.id !== exclude)
  return pool[Math.floor(Math.random() * pool.length)].id
}

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [auto, setAuto] = useState(() => localStorage.getItem('kqcmm_theme') === AUTO_THEME)
  const [theme, setTheme] = useState(() => {
    // Only accept a stored value that matches a known theme id. Anything else
    // (stale id from a removed theme, hand-edited garbage) falls back to the
    // default instead of setting an unknown `data-theme` that has no CSS block
    // — which would silently render an unstyled page with no matching swatch.
    const stored = localStorage.getItem('kqcmm_theme')
    if (themes.some(t => t.id === stored)) return stored
    if (stored === AUTO_THEME) return randomThemeId('green')
    return 'green'
  })

  const changeTheme = useCallback((id) => {
    if (id === AUTO_THEME) {
      setAuto(true)
      setTheme(prev => randomThemeId(prev))
      localStorage.setItem('kqcmm_theme', AUTO_THEME)
      trackTheme(AUTO_THEME)
      return
    }
    setAuto(false)
    setTheme(id)
    localStorage.setItem('kqcmm_theme', id)
    trackTheme(id)
  }, [])

  useEffect(() => {
    if (!auto) return
    const timer = setInterval(() => {
      setTheme(prev => randomThemeId(prev))
    }, AUTO_THEME_INTERVAL)
    return () => clearInterval(timer)
  }, [auto])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, themeSelection: auto ? AUTO_THEME : theme, changeTheme, themes }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider')
  return ctx
}
