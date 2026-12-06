import { useEffect, useState } from 'react'

const STORAGE_KEY = 'cinemastar:color-theme'
const DARK_PREFERENCE = '(prefers-color-scheme: dark)'

function readTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

export default function useCinemaTheme() {
  const [theme, setTheme] = useState(readTheme)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_PREFERENCE).matches)
  const resolvedTheme = theme ?? (systemDark ? 'dark' : 'light')

  useEffect(() => {
    const preference = window.matchMedia(DARK_PREFERENCE)
    const onChange = (event) => setSystemDark(event.matches)
    preference.addEventListener('change', onChange)
    return () => preference.removeEventListener('change', onChange)
  }, [])

  function toggleTheme() {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // The toggle still works while the page is open if storage is unavailable.
    }
  }

  return { value: resolvedTheme, onToggle: toggleTheme }
}
