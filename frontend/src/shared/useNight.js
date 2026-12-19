import { useEffect } from 'react'

// Theme = 'dark' (default, body.night) or 'light'. Saved in localStorage `saaya_theme`.
export const getTheme = () => localStorage.getItem('saaya_theme') || 'dark'

export function applyTheme(t) {
  document.body.classList.toggle('night', t === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0d0d11' : '#f5f2ff')
}

export function setTheme(t) {
  localStorage.setItem('saaya_theme', t)
  applyTheme(t)
}

// Applies the saved theme while a family screen is mounted; elder/public pages stay light.
export default function useNight() {
  useEffect(() => {
    applyTheme(getTheme())
    return () => {
      document.body.classList.remove('night')
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0f766e')
    }
  }, [])
}
