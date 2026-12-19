import { useState } from 'react'
import { getTheme, setTheme } from '../useNight.js'

// Round sun/moon button that flips light <-> dark.
export default function ThemeToggle({ className = '' }) {
  const [t, setT] = useState(getTheme())
  const flip = () => { const n = t === 'dark' ? 'light' : 'dark'; setTheme(n); setT(n) }
  const dark = t === 'dark'
  return (
    <button onClick={flip} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}
      className={`press w-12 h-12 rounded-full bg-surface border border-line flex items-center justify-center text-fg ${className}`}>
      {dark ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  )
}
